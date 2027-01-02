/**
 * Host half of the git capsule.
 *
 * It owns exactly one job: read the Session workspace's git facts with the local
 * `git` executable and answer them as JSON from a private route family. The
 * browser half (client.js) renders the capsule in the Session header and calls
 * these routes. Mapping a Session to its directory stays in the Host services
 * that already own it (`workingDirectory`), so no path policy is duplicated
 * here and the browser never names a directory.
 */
import { execFile, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { constants as fsConstants } from 'node:fs'
import { readFile, mkdtemp, writeFile, rm as rmPath, chmod, mkdir, readdir, stat, access } from 'node:fs/promises'
import { request as httpRequest } from 'node:http'
import { Agent as HttpsAgent, request as httpsRequest } from 'node:https'
import { tmpdir, homedir } from 'node:os'
import { isAbsolute, join, resolve as resolvePath, dirname } from 'node:path'
import { connect as tlsConnect } from 'node:tls'

/**
 * Every route this plugin owns. The route table matches a prefix either
 * exactly or followed by `/`, so the registered prefix must carry no trailing
 * slash — `/dsh-git-bar/` would match nothing but itself.
 */
const PREFIX = '/dsh-git-bar'
/** Cap on one diff body; the browser renders text, not megabytes. */
const MAX_DIFF_CHARS = 400_000
/** Cap on a synthetic diff built for an untracked file. */
const MAX_UNTRACKED_CHARS = 60_000
/** Recent commits listed under the changes. */
const COMMIT_LIMIT = 12

/** Candidate executables, in order; the app process may not inherit the shell PATH. */
const GIT_CANDIDATES = [
  process.env.DSH_GIT_BIN,
  'git',
  'C:\\Program Files\\Git\\cmd\\git.exe',
  'C:\\Program Files (x86)\\Git\\cmd\\git.exe',
  '/usr/bin/git',
  '/usr/local/bin/git',
].filter((value) => typeof value === 'string' && value.length > 0)

let gitExecutable = null

/** Probe one candidate for a usable git, resolving to its path or null. */
function usableGit(candidate) {
  return new Promise((done) => {
    execFile(candidate, ['--version'], { timeout: 5000, windowsHide: true, encoding: 'utf8' }, (error) => {
      done(error ? null : candidate)
    })
  })
}

/** Resolve the git executable once, then reuse it for every call. */
async function resolveGit() {
  if (gitExecutable !== null) return gitExecutable
  for (const candidate of GIT_CANDIDATES) {
    const usable = await usableGit(candidate)
    if (usable !== null) {
      gitExecutable = usable
      return usable
    }
  }
  gitExecutable = 'git'
  return gitExecutable
}

/**
 * Environment for a git child process.
 *
 * A parent that injects config through `GIT_CONFIG_COUNT` + `GIT_CONFIG_KEY_n`
 * can leave the set half-populated (observed in the Harness desktop process),
 * and git then refuses every command with "missing config key". This plugin
 * never relies on those variables, so drop them and keep everything else.
 */
export function sanitizeGitEnv(base = process.env) {
  const env = { ...base }
  for (const key of Object.keys(env)) {
    if (key === 'GIT_CONFIG_COUNT' || /^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(key)) delete env[key]
  }
  return env
}

/**
 * Run git without a shell and always resolve with a stable shape. `extraEnv`
 * is merged over the inherited environment; network commands use it to make
 * git fail fast instead of blocking on a credential prompt.
 */
function git(cwd, args, timeoutMs = 20_000, extraEnv = null) {
  return new Promise((done) => {
    resolveGit()
      .then((executable) => {
        execFile(
          executable,
          args,
          {
            cwd,
            encoding: 'utf8',
            timeout: timeoutMs,
            windowsHide: true,
            maxBuffer: 32 * 1024 * 1024,
            env: extraEnv ? { ...sanitizeGitEnv(), ...extraEnv } : sanitizeGitEnv(),
          },
          (error, stdout, stderr) => {
            const code = error ? (typeof error.code === 'number' ? error.code : 1) : 0
            const timedOut = Boolean(error && error.killed)
            done({
              code,
              failed: code !== 0,
              timedOut,
              out: typeof stdout === 'string' ? stdout : '',
              err: typeof stderr === 'string' ? stderr : '',
            })
          },
        )
      })
      .catch((error) => {
        done({ code: 1, failed: true, timedOut: false, out: '', err: String(error && error.message ? error.message : error) })
      })
  })
}

/** Parse `git status --porcelain=v1 -z` into plain file records. */
function parseStatus(raw) {
  const files = []
  const parts = raw.split('\0')
  for (let at = 0; at < parts.length; at += 1) {
    const entry = parts[at]
    if (!entry || entry.length < 4) continue
    const index = entry[0]
    const worktree = entry[1]
    const path = entry.slice(3)
    let originalPath = null
    if (index === 'R' || index === 'C' || worktree === 'R' || worktree === 'C') {
      originalPath = parts[at + 1] ?? null
      at += 1
    }
    const untracked = index === '?' && worktree === '?'
    const conflicted = index === 'U' || worktree === 'U' || `${index}${worktree}` === 'AA' || `${index}${worktree}` === 'DD'
    files.push({
      path,
      originalPath,
      index: index === ' ' ? null : index,
      worktree: worktree === ' ' ? null : worktree,
      untracked,
      conflicted,
      // A file never staged and only touched in the working tree.
      staged: !untracked && !conflicted && index !== ' ',
      unstaged: !untracked && !conflicted && worktree !== ' ',
    })
  }
  return files
}

/** Parse `git diff --numstat` (one line per file) into a path-keyed map. */
function parseNumstat(raw) {
  const stats = new Map()
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    const cells = line.split('\t')
    if (cells.length < 3) continue
    const path = cells.slice(2).join('\t')
    stats.set(path, {
      additions: cells[0] === '-' ? null : Number(cells[0]) || 0,
      deletions: cells[1] === '-' ? null : Number(cells[1]) || 0,
    })
  }
  return stats
}

/**
 * Parse `git log` output in the `%H %h %an %ar %aI %s` unit-separator format.
 * `iso` lets the client localise the relative time instead of printing git's
 * English "2 hours ago"; `when` stays as the fallback.
 */
function parseLog(raw) {
  const commits = []
  for (const line of raw.split('\n')) {
    if (!line) continue
    const cells = line.split('\u001f')
    if (cells.length < 5) continue
    if (cells.length >= 6) {
      commits.push({
        full: cells[0],
        hash: cells[1],
        author: cells[2],
        when: cells[3],
        iso: cells[4],
        subject: cells.slice(5).join('\u001f'),
      })
      continue
    }
    commits.push({
      full: cells[0],
      hash: cells[1],
      author: cells[2],
      when: cells[3],
      iso: '',
      subject: cells.slice(4).join('\u001f'),
    })
  }
  return commits
}

/** Count status entries per group; shared by the full and brief state paths. */
function countFiles(files) {
  const counts = { all: files.length, staged: 0, unstaged: 0, untracked: 0, conflicted: 0 }
  for (const file of files) {
    if (file.conflicted) counts.conflicted += 1
    else if (file.untracked) counts.untracked += 1
    else {
      if (file.staged) counts.staged += 1
      if (file.unstaged) counts.unstaged += 1
    }
  }
  return counts
}

/** Parse `for-each-ref` output for local branches. */
function parseBranches(raw) {
  const branches = []
  for (const line of raw.split('\n')) {
    if (!line) continue
    const cells = line.split('\u001f')
    if (cells.length < 5) continue
    branches.push({
      name: cells[0],
      head: cells[1],
      when: cells[2],
      upstream: cells[3],
      subject: cells.slice(4).join('\u001f'),
    })
  }
  return branches
}

/**
 * Resolve the directory whose git facts this request asks about, and say when
 * the Session is not ready yet: at startup the Session or its workspace can be
 * unresolved, and reporting that as `not-a-repository` would be wrong.
 */
function resolveWorkspace(ctx, url) {
  const sessionId = url.searchParams.get('session')
  const workingDirectory = ctx.get('workingDirectory')
  const fallback =
    workingDirectory && typeof workingDirectory.defaultDirectory === 'string'
      ? workingDirectory.defaultDirectory
      : process.cwd()
  if (!sessionId) return { cwd: fallback, pending: false }
  const sessions = ctx.get('sessions')
  if (!sessions || !workingDirectory) return { cwd: fallback, pending: false }
  try {
    const session = sessions.get(sessionId)
    if (!session) return { cwd: fallback, pending: true }
    const cwd = workingDirectory.get(session)
    if (typeof cwd !== 'string' || cwd.trim() === '') return { cwd: fallback, pending: true }
    return { cwd, pending: false }
  } catch {
    return { cwd: fallback, pending: true }
  }
}

/** Resolve the directory whose git facts this request asks about. */
function resolveCwd(ctx, url) {
  return resolveWorkspace(ctx, url).cwd
}

/** One comparable spelling: forward slashes, no trailing separator. */
function comparablePath(value) {
  return value.replace(/\\/g, '/').replace(/\/+$/, '')
}

/** Reject any path that is absolute or escapes the repository root. */
function relativePath(requested, root) {
  if (typeof requested !== 'string' || requested.length === 0) return null
  const normalized = requested.replace(/\\/g, '/')
  if (isAbsolute(requested) || /^[a-zA-Z]:/.test(requested)) return null
  if (normalized.split('/').some((segment) => segment === '..')) return null
  const absolute = comparablePath(resolvePath(comparablePath(root), normalized))
  const boundary = comparablePath(root)
  if (absolute !== boundary && !absolute.toLowerCase().startsWith(`${boundary.toLowerCase()}/`)) return null
  return normalized
}

/** Best-effort upstream for a branch that has no configured tracking ref. */
async function guessUpstream(root, branch) {
  const remotes = await git(root, ['remote'])
  if (remotes.failed) return ''
  const names = remotes.out
    .split('\n')
    .map((value) => value.trim())
    .filter(Boolean)
  if (names.length === 0) return ''
  names.sort((left, right) => (left === 'origin' ? -1 : right === 'origin' ? 1 : 0))
  for (const remote of names) {
    const ref = `refs/remotes/${remote}/${branch}`
    const exists = await git(root, ['rev-parse', '--verify', '--quiet', ref])
    if (!exists.failed && exists.out.trim() !== '') return `${remote}/${branch}`
  }
  return ''
}

/** Read the complete state the capsule shows in one round trip. */
async function collectState(cwd, options = {}) {
  const inside = await git(cwd, ['rev-parse', '--is-inside-work-tree'])
  if (inside.failed || inside.out.trim() !== 'true') {
    return {
      ok: false,
      reason: 'not-a-repository',
      detail: (inside.err || inside.out).trim().split('\n')[0] ?? '',
      cwd,
      generatedAt: Date.now(),
    }
  }

  const root = (await git(cwd, ['rev-parse', '--show-toplevel'])).out.trim() || cwd
  const [refResult, headResult, upstreamResult] = await Promise.all([
    git(root, ['symbolic-ref', '--short', '-q', 'HEAD']),
    git(root, ['rev-parse', '--short', 'HEAD']),
    git(root, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}']),
  ])
  const detached = refResult.failed || refResult.out.trim() === ''
  const branch = detached ? '' : refResult.out.trim()
  const head = headResult.out.trim()
  let upstream = upstreamResult.failed ? '' : upstreamResult.out.trim()
  // A branch without a configured upstream often still has a same-named
  // remote-tracking ref (fresh clones, re-initialised repositories). Showing
  // that keeps the ahead/behind counters meaningful instead of blank.
  if (upstream === '' && !detached && branch !== '') {
    upstream = await guessUpstream(root, branch)
  }

  let ahead = 0
  let behind = 0
  if (upstream !== '' && !upstream.startsWith('-') && /^[A-Za-z0-9._/-]+$/.test(upstream)) {
    const counts = await git(root, ['rev-list', '--left-right', '--count', `HEAD...${upstream}`])
    if (!counts.failed) {
      const [left, right] = counts.out.trim().split(/\s+/)
      ahead = Number(left) || 0
      behind = Number(right) || 0
    }
  }

  // The collapsed capsule only needs branch/upstream/counters, so `brief`
  // skips the two numstat diffs and the commit log (3 of the 4 subprocesses).
  if (options.brief === true) {
    const statusOnly = await git(root, ['status', '--porcelain=v1', '-z', '-uall'])
    const briefFiles = parseStatus(statusOnly.out)
    const briefCounts = countFiles(briefFiles)
    return {
      ok: true,
      cwd,
      root,
      branch,
      detached,
      head,
      upstream,
      ahead,
      behind,
      brief: true,
      files: [],
      counts: briefCounts,
      commits: [],
      generatedAt: Date.now(),
    }
  }

  const [statusResult, unstagedStats, stagedStats, logResult] = await Promise.all([
    git(root, ['status', '--porcelain=v1', '-z', '-uall']),
    git(root, ['diff', '--numstat']),
    git(root, ['diff', '--cached', '--numstat']),
    git(root, ['log', '-n', String(COMMIT_LIMIT), '--pretty=format:%H\u001f%h\u001f%an\u001f%ar\u001f%aI\u001f%s']),
  ])

  const files = parseStatus(statusResult.out)
  const unstagedMap = parseNumstat(unstagedStats.out)
  const stagedMap = parseNumstat(stagedStats.out)
  for (const file of files) {
    const stats = (file.staged && stagedMap.get(file.path)) || unstagedMap.get(file.path) || null
    file.additions = stats ? stats.additions : null
    file.deletions = stats ? stats.deletions : null
  }

  return {
    ok: true,
    cwd,
    root,
    branch,
    detached,
    head,
    upstream,
    ahead,
    behind,
    brief: false,
    files,
    counts: countFiles(files),
    commits: parseLog(logResult.out),
    generatedAt: Date.now(),
  }
}

/** Read one file's diff, or synthesize one for an untracked file. */
async function collectDiff(root, requestedPath, staged) {
  const relative = relativePath(requestedPath, root)
  if (relative === null) return { ok: false, reason: 'invalid-path' }
  const absolute = resolvePath(root, relative)

  const probe = await git(root, ['ls-files', '--error-unmatch', '--', relative])
  const tracked = !probe.failed

  if (!tracked) {
    try {
      const content = await readFile(absolute, 'utf8')
      const truncatedFile = content.length > MAX_UNTRACKED_CHARS
      const body = truncatedFile ? content.slice(0, MAX_UNTRACKED_CHARS) : content
      const lines = body.split('\n')
      const synthetic = [
        `diff --git a/${relative} b/${relative}`,
        'new file mode 100644',
        '--- /dev/null',
        `+++ b/${relative}`,
        `@@ -0,0 +1,${lines.length} @@`,
        ...lines.map((line) => `+${line}`),
      ].join('\n')
      return {
        ok: true,
        path: relative,
        staged: false,
        untracked: true,
        diff: synthetic,
        truncated: truncatedFile,
        additions: lines.length,
        deletions: 0,
      }
    } catch (error) {
      return { ok: false, reason: 'unreadable-file', detail: String(error && error.message ? error.message : error) }
    }
  }

  const args = ['diff', '--no-color']
  if (staged) args.push('--cached')
  args.push('--', relative)
  const result = await git(root, args)
  let diff = result.out
  let truncated = false
  if (diff.length > MAX_DIFF_CHARS) {
    diff = diff.slice(0, MAX_DIFF_CHARS)
    truncated = true
  }
  return { ok: true, path: relative, staged, untracked: false, diff, truncated }
}

/** Read the repository root of `cwd`, or null when it is not a work tree. */
async function repositoryRoot(cwd) {
  const inside = await git(cwd, ['rev-parse', '--is-inside-work-tree'])
  if (inside.failed || inside.out.trim() !== 'true') return null
  const top = await git(cwd, ['rev-parse', '--show-toplevel'])
  return top.failed ? null : top.out.trim() || cwd
}

/** The primary checkout of the repository, which `git worktree list` puts first. */
async function primaryWorktreePath(cwd) {
  const listing = await git(cwd, ['worktree', 'list', '--porcelain'])
  if (listing.failed) return null
  const entries = parseWorktrees(listing.out)
  return entries.length > 0 ? resolvePath(entries[0].path) : null
}

/** Local branches, newest commit first, with the current one flagged. */
async function collectBranches(root) {
  const [currentResult, listResult] = await Promise.all([
    git(root, ['symbolic-ref', '--short', '-q', 'HEAD']),
    git(root, [
      'for-each-ref',
      'refs/heads',
      '--sort=-committerdate',
      '--count',
      '60',
      '--format=%(refname:short)\u001f%(objectname:short)\u001f%(committerdate:relative)\u001f%(upstream:short)\u001f%(contents:subject)',
    ]),
  ])
  const current = currentResult.failed ? '' : currentResult.out.trim()
  const branches = parseBranches(listResult.out).map((branch) => ({
    ...branch,
    current: branch.name === current,
  }))
  return { ok: true, root, current, detached: current === '', branches }
}

/** Tags of one checkout (name + short hash), newest first. */
async function collectTags(root) {
  const result = await git(root, [
    'for-each-ref',
    'refs/tags',
    '--sort=-creatordate',
    '--count',
    '300',
    '--format=%(refname:short)\u001f%(objectname:short)',
  ])
  if (result.failed) return []
  const tags = []
  for (const line of result.out.split('\n')) {
    if (!line.trim()) continue
    const cells = line.split('\u001f')
    if (cells[0]) tags.push({ name: cells[0], hash: cells[1] ?? '' })
  }
  return tags
}

// ── worktrees ────────────────────────────────────────────────────────────
/** Directory under the repository root where plugin-created worktrees live. */
const WORKTREE_DIR = '.agents/worktrees'

/**
 * Parse one `git worktree list --porcelain` document. Pure, so the offline
 * tests can pin the wire format: stanzas are separated by blank lines and each
 * one carries `worktree`, `HEAD` and either `branch` or `detached`, plus the
 * optional `bare`/`locked`/`prunable` markers.
 */
export function parseWorktrees(raw) {
  const list = []
  let current = null
  const flush = () => {
    if (current !== null) list.push(current)
    current = null
  }
  for (const line of String(raw ?? '').split('\n')) {
    if (line === '') {
      flush()
      continue
    }
    const space = line.indexOf(' ')
    const key = space === -1 ? line : line.slice(0, space)
    const value = space === -1 ? '' : line.slice(space + 1)
    if (key === 'worktree') {
      flush()
      current = {
        path: value,
        head: '',
        branch: '',
        detached: false,
        bare: false,
        locked: false,
        lockReason: '',
        prunable: false,
        pruneReason: '',
      }
      continue
    }
    if (current === null) continue
    if (key === 'HEAD') current.head = value
    else if (key === 'branch') current.branch = value.replace(/^refs\/heads\//, '')
    else if (key === 'detached') current.detached = true
    else if (key === 'bare') current.bare = true
    else if (key === 'locked') {
      current.locked = true
      current.lockReason = value
    } else if (key === 'prunable') {
      current.prunable = true
      current.pruneReason = value
    }
  }
  flush()
  return list
}

/**
 * Whether DSH's own worktree capability is mounted. The forge bundle registers
 * its `worktrees` service; when it is present the panel only complements it
 * (no create form), otherwise the panel carries the whole feature set.
 */
export function worktreeServiceAvailable(ctx) {
  try {
    return Boolean(ctx && typeof ctx.get === 'function' && ctx.get('worktrees'))
  } catch {
    return false
  }
}

/** Every worktree of the repository, with which one is the main checkout. */
async function collectWorktrees(ctx, cwd) {
  const top = await repositoryRoot(cwd)
  if (top === null) return { ok: false, reason: 'not-a-repository' }
  // `git worktree list` puts the primary checkout first; a Session can live in
  // any checkout, so "main" and the default new-worktree directory follow the
  // primary one rather than the Session's current directory. One listing is
  // enough for both the primary path and the rows.
  const listing = await git(top, ['worktree', 'list', '--porcelain'])
  if (listing.failed) return { ok: false, reason: 'git-error', detail: clipText(listing.err || listing.out) }
  const entries = parseWorktrees(listing.out)
  const primary = entries.length > 0 ? resolvePath(entries[0].path) : top
  const primaryKey = comparablePath(primary).toLowerCase()
  const currentKey = comparablePath(top).toLowerCase()
  // One quiet migration per repository per process: old `dsh-*` worktrees get
  // registered so archive cleanup can find them without a manual button.
  if (!legacyWorktreeScan.has(primaryKey)) {
    legacyWorktreeScan.add(primaryKey)
    try {
      const registered = await registerLegacyWorktrees(primary, entries)
      if (registered.length > 0) {
        ctx.logger?.info?.(`dsh-git-bar: registered ${registered.length} legacy worktree(s)`)
      }
    } catch {
      /* best effort; the Worktree panel's manual action still covers it */
    }
  }
  const [branchResult, headResult] = await Promise.all([
    git(top, ['symbolic-ref', '--short', '-q', 'HEAD']),
    git(top, ['rev-parse', '--short', 'HEAD']),
  ])
  const currentBranch = branchResult.failed ? '' : branchResult.out.trim()
  const currentHead = headResult.failed ? '' : headResult.out.trim()
  // Stat every checkout in parallel: a repo with many worktrees otherwise
  // pays one round-trip per entry just for the existence flag.
  const worktrees = await Promise.all(entries.map(async (row) => {
    const absolute = resolvePath(row.path)
    const exists = await stat(absolute).then(() => true, () => false)
    const key = comparablePath(absolute).toLowerCase()
    return {
      path: absolute,
      branch: row.branch,
      head: row.head,
      shortHead: row.head.slice(0, 7),
      detached: row.detached,
      bare: row.bare,
      locked: row.locked,
      lockReason: row.lockReason,
      prunable: row.prunable || !exists,
      pruneReason: row.pruneReason,
      main: key === primaryKey,
      current: key === currentKey,
      exists,
    }
  }))
  return {
    ok: true,
    root: primary,
    worktreeDir: join(primary, WORKTREE_DIR),
    currentBranch,
    currentHead,
    detached: currentBranch === '',
    official: worktreeServiceAvailable(ctx),
    worktrees,
  }
}

/** Create a new branch + worktree from a local commit; never touches the main checkout. */
async function addWorktree(cwd, payload = {}) {
  const top = await repositoryRoot(cwd)
  if (top === null) return { ok: false, reason: 'not-a-repository' }
  const root = (await primaryWorktreePath(top)) || top
  const branch = String(payload.branch ?? '').trim()
  if (branch === '' || branch.startsWith('-')) return { ok: false, reason: 'bad-branch' }
  const valid = await git(root, ['check-ref-format', '--branch', branch])
  if (valid.failed) return { ok: false, reason: 'bad-branch', detail: clipText(valid.err || valid.out) }
  const taken = await git(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`])
  if (!taken.failed) return { ok: false, reason: 'branch-exists', detail: branch }
  const from = String(payload.from ?? '').trim() || 'HEAD'
  if (from.startsWith('-')) return { ok: false, reason: 'unknown-from', detail: from }
  const base = await git(root, ['rev-parse', '--verify', '--quiet', `${from}^{commit}`])
  if (base.failed) return { ok: false, reason: 'unknown-from', detail: from }
  const baseCommit = base.out.trim()

  const custom = String(payload.path ?? '').trim()
  if (custom.startsWith('-')) return { ok: false, reason: 'bad-path', detail: custom }
  const folder = sanitizeCloneFolder(branch) || 'worktree'
  const target = custom !== '' ? resolvePath(custom) : join(root, WORKTREE_DIR, folder)
  if (comparablePath(target).toLowerCase() === comparablePath(root).toLowerCase()) {
    return { ok: false, reason: 'path-exists', detail: target }
  }
  if ((await stat(target).catch(() => null)) !== null) return { ok: false, reason: 'path-exists', detail: target }

  const parent = dirname(target)
  const parentExisted = await stat(parent).then(() => true, () => false)
  try {
    await mkdir(parent, { recursive: true })
    // Mirror DSH's own worktree directory: a fresh `.agents/worktrees` keeps
    // its checkouts out of `git status`.
    if (!parentExisted && comparablePath(parent).toLowerCase() === comparablePath(join(root, WORKTREE_DIR)).toLowerCase()) {
      await writeFile(join(parent, '.gitignore'), '*\n', 'utf8').catch(() => {})
    }
  } catch (error) {
    return { ok: false, reason: 'mkdir-failed', detail: clipText(error && error.message ? error.message : error) }
  }

  const added = await git(root, ['worktree', 'add', '-b', branch, target, baseCommit], 120_000)
  if (added.failed) return { ok: false, reason: 'git-error', detail: clipText(added.err || added.out) }
  return { ok: true, path: target, branch, baseCommit, shortBase: baseCommit.slice(0, 7), root }
}

/** Remove one registered worktree; refuses the main checkout, locked and dirty ones. */
async function removeWorktree(cwd, payload = {}) {
  const top = await repositoryRoot(cwd)
  if (top === null) return { ok: false, reason: 'not-a-repository' }
  const root = (await primaryWorktreePath(top)) || top
  const requested = String(payload.path ?? '').trim()
  if (requested === '') return { ok: false, reason: 'missing-path' }
  const target = resolvePath(requested)
  const listing = await git(root, ['worktree', 'list', '--porcelain'])
  if (listing.failed) return { ok: false, reason: 'git-error', detail: clipText(listing.err || listing.out) }
  const key = comparablePath(target).toLowerCase()
  const entry = parseWorktrees(listing.out).find(
    (row) => comparablePath(resolvePath(row.path)).toLowerCase() === key,
  )
  if (!entry) return { ok: false, reason: 'not-listed', detail: target }
  const registered = resolvePath(entry.path)
  if (comparablePath(registered).toLowerCase() === comparablePath(root).toLowerCase()) {
    return { ok: false, reason: 'main-worktree', detail: registered }
  }
  if (entry.locked) return { ok: false, reason: 'locked', detail: entry.lockReason }
  const removed = await git(root, ['worktree', 'remove', registered], 120_000)
  if (removed.failed) {
    const detail = clipText(removed.err || removed.out)
    return {
      ok: false,
      reason: /modified or untracked|contains modified|is not empty/i.test(detail) ? 'dirty' : 'git-error',
      detail,
    }
  }
  // A manually removed checkout no longer needs archive cleanup.
  await forgetWorktreeByPath(registered).catch(() => {})
  return { ok: true, path: registered }
}

/** Forget registrations whose directories no longer exist. */
async function pruneWorktrees(cwd) {
  const top = await repositoryRoot(cwd)
  if (top === null) return { ok: false, reason: 'not-a-repository' }
  const root = (await primaryWorktreePath(top)) || top
  const result = await git(root, ['worktree', 'prune', '-v'])
  if (result.failed) return { ok: false, reason: 'git-error', detail: clipText(result.err || result.out) }
  const pruned = `${result.out}\n${result.err}`
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
  return { ok: true, pruned }
}

/** Re-create the checkout of a registered worktree whose directory is gone. */
async function restoreWorktree(cwd, payload = {}) {
  const top = await repositoryRoot(cwd)
  if (top === null) return { ok: false, reason: 'not-a-repository' }
  const root = (await primaryWorktreePath(top)) || top
  const requested = String(payload.path ?? '').trim()
  if (requested === '') return { ok: false, reason: 'missing-path' }
  const target = resolvePath(requested)
  const listing = await git(root, ['worktree', 'list', '--porcelain'])
  if (listing.failed) return { ok: false, reason: 'git-error', detail: clipText(listing.err || listing.out) }
  const entry = parseWorktrees(listing.out).find(
    (row) => comparablePath(resolvePath(row.path)).toLowerCase() === comparablePath(target).toLowerCase(),
  )
  if (!entry) return { ok: false, reason: 'not-listed', detail: target }
  const registered = resolvePath(entry.path)
  if (comparablePath(registered).toLowerCase() === comparablePath(root).toLowerCase()) {
    return { ok: false, reason: 'main-worktree', detail: registered }
  }
  if (entry.locked) return { ok: false, reason: 'locked', detail: entry.lockReason }
  if ((await stat(registered).catch(() => null)) !== null) return { ok: false, reason: 'path-exists', detail: registered }
  const branch = String(entry.branch ?? '').trim()
  const head = String(entry.head ?? '').trim()
  if (branch === '' && head === '') return { ok: false, reason: 'no-commit', detail: registered }
  // A missing directory leaves a stale registration that refuses `worktree add`;
  // prune only forgets missing checkouts, then recreate this one.
  await git(root, ['worktree', 'prune', '-v'])
  try {
    await mkdir(dirname(registered), { recursive: true })
  } catch (error) {
    return { ok: false, reason: 'mkdir-failed', detail: clipText(error && error.message ? error.message : error) }
  }
  const added = await git(
    root,
    branch === '' ? ['worktree', 'add', '--detach', registered, head] : ['worktree', 'add', registered, branch],
    120_000,
  )
  if (added.failed) {
    const detail = clipText(added.err || added.out)
    return {
      ok: false,
      reason: /invalid reference|not a valid object name|unknown revision/i.test(detail)
        ? 'branch-missing'
        : /already exists/i.test(detail) ? 'path-exists' : 'git-error',
      detail,
    }
  }
  return { ok: true, path: registered, branch, detached: branch === '' }
}

// ── worktree on the first message ────────────────────────────────────────
// The New Session row can ask for a worktree before the Session starts. The
// request lives in memory until the first message enters the Agent's inbox,
// then the worktree is created as Agent maintenance: the maintenance latches
// the delivery's wake, so the first turn already runs in the new checkout.

/** Requests made from the New Session row, keyed by Session id. */
const worktreeRequests = new Map()

/** The branch DSH generates for an automatic worktree: `dsh-<session>-<4 hex>`. */
function generatedWorktreeBranch(sessionId) {
  const clean = String(sessionId || '')
    .replace(/^session-/, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 8) || 'session'
  const suffix = Math.random().toString(16).slice(2, 6).padEnd(4, '0')
  return `dsh-${clean}-${suffix}`
}

/** Remember the worktree a fresh Session should start in. */
export function requestSessionWorktree(sessionId, from) {
  const id = String(sessionId ?? '').trim()
  if (id === '') return { ok: false, reason: 'missing-session' }
  const base = String(from ?? '').trim()
  if (base.startsWith('-')) return { ok: false, reason: 'unknown-from', detail: base }
  worktreeRequests.set(id, {
    from: base === '' ? null : base,
    pending: true,
    creating: false,
    failed: false,
    phase: '',
    branch: '',
    created: null,
    error: '',
  })
  return { ok: true, from: base === '' ? null : base }
}

/** Withdraw the worktree request of a Session. */
export function cancelSessionWorktree(sessionId) {
  worktreeRequests.delete(String(sessionId ?? '').trim())
  return { ok: true }
}

/** Read the request of a Session for the New Session row and the progress bar. */
export function sessionWorktreeState(sessionId) {
  const request = worktreeRequests.get(String(sessionId ?? '').trim())
  if (!request) {
    return {
      ok: true,
      pending: false,
      creating: false,
      failed: false,
      phase: '',
      branch: '',
      from: null,
      created: null,
      error: '',
    }
  }
  return {
    ok: true,
    pending: request.pending === true,
    creating: request.creating === true,
    failed: request.failed === true,
    phase: request.phase,
    branch: request.branch,
    from: request.from,
    created: request.created,
    error: request.error,
  }
}

// ── created-worktree registry (archive cleanup) ──────────────────────────
// Only the worktrees this plugin created for a Session are recorded; removing
// an archived Session then removes exactly those, never a checkout the user
// made by hand.

function worktreeRegistryPath() {
  return join(githubDataDir(), 'worktrees.json')
}

async function readWorktreeRegistry() {
  try {
    const parsed = JSON.parse(await readFile(worktreeRegistryPath(), 'utf8'))
    if (parsed && typeof parsed === 'object' && parsed.sessions && typeof parsed.sessions === 'object') {
      if (!parsed.backfilled || typeof parsed.backfilled !== 'object') parsed.backfilled = {}
      return parsed
    }
  } catch {
    /* first run or an unreadable file */
  }
  return { sessions: {}, backfilled: {} }
}

async function writeWorktreeRegistry(registry) {
  try {
    await mkdir(githubDataDir(), { recursive: true })
    await writeFile(worktreeRegistryPath(), `${JSON.stringify(registry, null, 2)}\n`, 'utf8')
  } catch {
    /* best effort: a failed record only loses archive cleanup */
  }
}

async function recordCreatedWorktree(sessionId, created) {
  if (!created || typeof created.path !== 'string') return
  const registry = await readWorktreeRegistry()
  registry.sessions[sessionId] = {
    path: created.path,
    branch: created.branch,
    from: created.from ?? null,
    root: created.root ?? '',
    createdAt: new Date().toISOString(),
  }
  await writeWorktreeRegistry(registry)
}

async function forgetWorktreeRecord(sessionId) {
  const registry = await readWorktreeRegistry()
  if (!(sessionId in registry.sessions)) return
  delete registry.sessions[sessionId]
  await writeWorktreeRegistry(registry)
}

async function forgetWorktreeByPath(path) {
  const wanted = comparablePath(resolvePath(path)).toLowerCase()
  const registry = await readWorktreeRegistry()
  let changed = false
  for (const [sessionId, record] of Object.entries(registry.sessions)) {
    if (record && typeof record.path === 'string' && comparablePath(resolvePath(record.path)).toLowerCase() === wanted) {
      delete registry.sessions[sessionId]
      changed = true
    }
  }
  for (const [key, record] of Object.entries(registry.backfilled ?? {})) {
    if (record && typeof record.path === 'string' && comparablePath(resolvePath(record.path)).toLowerCase() === wanted) {
      delete registry.backfilled[key]
      changed = true
    }
  }
  if (changed) await writeWorktreeRegistry(registry)
}

/** The eight-character Session prefix embedded in a generated worktree branch. */
function worktreeSessionPrefix(sessionId) {
  return String(sessionId ?? '')
    .replace(/^session-/, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 8)
    .toLowerCase()
}

/**
 * Register worktrees this plugin created before the registry existed. Only
 * checkouts under `<root>/.agents/worktrees` whose branch matches the
 * generated `dsh-<session8>-<4hex>` shape are admitted; archive cleanup then
 * matches them by that Session prefix.
 */
/** Repositories whose legacy worktrees were already scanned in this process. */
const legacyWorktreeScan = new Set()

/**
 * Register worktrees created before the registry existed. Only checkouts under
 * `<root>/.agents/worktrees` whose branch matches the generated
 * `dsh-<session8>-<4hex>` shape are admitted; archive cleanup then matches them
 * by that Session prefix.
 */
async function registerLegacyWorktrees(primary, entries) {
  const registry = await readWorktreeRegistry()
  const dir = join(primary, WORKTREE_DIR)
  const dirKey = comparablePath(dir).toLowerCase()
  const known = new Set()
  for (const record of Object.values(registry.sessions)) {
    if (record && typeof record.path === 'string') known.add(comparablePath(resolvePath(record.path)).toLowerCase())
  }
  for (const record of Object.values(registry.backfilled)) {
    if (record && typeof record.path === 'string') known.add(comparablePath(resolvePath(record.path)).toLowerCase())
  }
  const paths = []
  for (const entry of entries) {
    const absolute = resolvePath(entry.path)
    const key = comparablePath(absolute).toLowerCase()
    if (key === dirKey || !key.startsWith(`${dirKey}/`)) continue
    if (known.has(key)) continue
    const match = /^dsh-([A-Za-z0-9]{8})-[0-9a-f]{4}$/i.exec(String(entry.branch ?? ''))
    if (!match) continue
    registry.backfilled[key] = {
      path: absolute,
      branch: entry.branch,
      root: primary,
      prefix: match[1].toLowerCase(),
      createdAt: new Date().toISOString(),
    }
    known.add(key)
    paths.push(absolute)
  }
  if (paths.length > 0) await writeWorktreeRegistry(registry)
  return paths
}

export async function backfillWorktrees(ctx, sessionId) {
  const id = String(sessionId ?? '').trim()
  if (id === '') return { ok: false, reason: 'missing-session' }
  const sessions = ctx.get('sessions')
  const workingDirectory = ctx.get('workingDirectory')
  const session = sessions && typeof sessions.get === 'function' ? sessions.get(id) : null
  if (!session || !workingDirectory) return { ok: false, reason: 'session-busy' }
  const cwd = workingDirectory.get(session)
  const top = await repositoryRoot(cwd)
  if (top === null) return { ok: false, reason: 'not-a-repository' }
  const primary = (await primaryWorktreePath(top)) || top
  const listing = await git(primary, ['worktree', 'list', '--porcelain'])
  if (listing.failed) return { ok: false, reason: 'git-error', detail: clipText(listing.err || listing.out) }
  const paths = await registerLegacyWorktrees(primary, parseWorktrees(listing.out))
  legacyWorktreeScan.add(comparablePath(primary).toLowerCase())
  return { ok: true, registered: paths.length, paths }
}

/** Remove one registered checkout when it is clean and unlocked. */
async function removeWorktreeIfClean(root, path) {
  const listing = await git(root, ['worktree', 'list', '--porcelain'])
  if (listing.failed) return { removed: false, reason: 'git-error' }
  const entry = parseWorktrees(listing.out).find(
    (row) => comparablePath(resolvePath(row.path)).toLowerCase() === comparablePath(resolvePath(path)).toLowerCase(),
  )
  if (!entry) return { removed: false, reason: 'not-listed' }
  if (entry.locked) return { removed: false, reason: 'locked' }
  const removed = await git(root, ['worktree', 'remove', resolvePath(entry.path)], 120_000)
  if (removed.failed) {
    return {
      removed: false,
      reason: /modified or untracked|contains modified|is not empty/i.test(removed.err || removed.out) ? 'dirty' : 'git-error',
    }
  }
  return { removed: true, path: entry.path }
}

/**
 * Remove the worktree a Session created when that Session is archived. Dirty,
 * locked and already-missing checkouts are left alone; the record survives a
 * failure so a later run can still clean up.
 */
export async function cleanupArchivedWorktree(sessionId) {
  const id = String(sessionId ?? '').trim()
  if (id === '') return { cleaned: false, reason: 'missing-session' }
  // The Session is gone; a half-consumed first-message request must not linger.
  worktreeRequests.delete(id)
  const registry = await readWorktreeRegistry()
  const prefix = worktreeSessionPrefix(id)
  const cleaned = []
  let reason = ''
  let touched = false

  const record = registry.sessions[id]
  if (record && typeof record.path === 'string') {
    const root = typeof record.root === 'string' && record.root !== ''
      ? record.root
      : (await primaryWorktreePath(record.path)) || ''
    if (root === '') {
      delete registry.sessions[id]
      touched = true
      reason = 'not-listed'
    } else {
      const result = await removeWorktreeIfClean(root, record.path)
      if (result.removed) {
        cleaned.push(result.path)
        delete registry.sessions[id]
        touched = true
      } else {
        reason = result.reason
        if (result.reason === 'not-listed') {
          delete registry.sessions[id]
          touched = true
        }
      }
    }
  }

  if (prefix !== '') {
    for (const [key, entry] of Object.entries(registry.backfilled)) {
      if (!entry || entry.prefix !== prefix) continue
      if (typeof entry.path !== 'string' || typeof entry.root !== 'string' || entry.root === '') {
        delete registry.backfilled[key]
        touched = true
        continue
      }
      const result = await removeWorktreeIfClean(entry.root, entry.path)
      if (result.removed) {
        cleaned.push(result.path)
        delete registry.backfilled[key]
        touched = true
      } else if (result.reason === 'not-listed') {
        delete registry.backfilled[key]
        touched = true
      } else {
        reason = result.reason
      }
    }
  }

  if (touched) await writeWorktreeRegistry(registry)
  if (cleaned.length > 0) return { cleaned: true, paths: cleaned, path: cleaned[0] }
  return { cleaned: false, reason: reason || 'not-recorded' }
}

/** Read the Session id of an Agent. */
function agentSessionId(agent) {
  try {
    const id = agent && agent.session && agent.session.id
    return typeof id === 'string' ? id : ''
  } catch {
    return ''
  }
}

/**
 * Create the requested worktree and enter it. The request records its phase
 * while it runs and keeps a failed attempt so the progress bar can offer a
 * retry; the message itself goes on in the original checkout.
 */
async function createSessionWorktree(ctx, agent, request, signal) {
  const session = agent && agent.session ? agent.session : null
  const sessionId = session && typeof session.id === 'string' ? session.id : ''
  // Claim the request before any await or validation throw. The inbox hook
  // calls this inside runMaintenance; without the eager claim a pre-step can
  // slip in and start a second addWorktree for the same Session.
  request.creating = true
  request.failed = false
  request.error = ''
  request.phase = 'prepare'
  try {
    const workingDirectory = ctx.get('workingDirectory')
    if (!workingDirectory || typeof workingDirectory.set !== 'function') {
      throw new Error('the working-directory service is not mounted')
    }
    const cwd = session ? workingDirectory.get(session) : ''
    if (typeof cwd !== 'string' || cwd.trim() === '') throw new Error('the Session working directory is unknown')
    let created = null
    let failure = 'git-error'
    for (let attempt = 0; attempt < 3 && created === null; attempt += 1) {
      const branch = generatedWorktreeBranch(session.id)
      request.branch = branch
      request.phase = 'checkout'
      const result = await addWorktree(cwd, request.from === null ? { branch } : { branch, from: request.from })
      if (result.ok === true) {
        created = result
        break
      }
      failure = result.reason || 'git-error'
      // A name collision is worth another name; anything else is final.
      if (result.reason !== 'branch-exists' && result.reason !== 'path-exists') break
    }
    if (created === null) {
      request.failed = true
      request.pending = false
      request.error = failure
      request.phase = ''
      return
    }
    request.phase = 'enter'
    await workingDirectory.set(agent, created.path, signal)
    request.created = created
    request.phase = 'done'
    // Record before clearing `pending`: a caller that waits for pending=false
    // must find the archive record already on disk.
    await recordCreatedWorktree(session.id, { ...created, from: request.from }).catch(() => {})
    request.pending = false
    worktreeRequests.delete(session.id)
  } catch (error) {
    if (signal && signal.aborted) {
      if (sessionId !== '') worktreeRequests.delete(sessionId)
      return
    }
    request.failed = true
    request.pending = false
    request.error = clipText(error && error.message ? error.message : error)
    request.phase = ''
  } finally {
    request.creating = false
  }
}

/**
 * Create the pending worktree now, for the progress bar's retry button. The
 * Session must be idle; a running turn reports `session-busy`.
 */
export async function createSessionWorktreeNow(ctx, sessionId) {
  const id = String(sessionId ?? '').trim()
  const request = worktreeRequests.get(id)
  if (!request) return { ok: false, reason: 'no-request' }
  if (request.creating) return { ok: false, reason: 'session-busy' }
  const agents = ctx.get('agents')
  const agent = agents && typeof agents.get === 'function' ? agents.get(id) : undefined
  if (!agent || typeof agent.runMaintenance !== 'function') return { ok: false, reason: 'session-busy' }
  try {
    await agent.runMaintenance(async (signal) => {
      await createSessionWorktree(ctx, agent, request, signal)
    })
  } catch {
    return { ok: false, reason: 'session-busy' }
  }
  if (request.failed) return { ok: false, reason: request.error || 'git-error', detail: request.error }
  return { ok: true, path: request.created && request.created.path, branch: request.created && request.created.branch }
}

/**
 * Hold the message's turn while the requested worktree is created: the
 * maintenance starts while the message enters the inbox, before the delivery
 * wakes the Agent.
 */
function holdSessionWorktree(ctx, agent) {
  const id = agentSessionId(agent)
  if (id === '') return
  const request = worktreeRequests.get(id)
  if (!request || request.creating || request.created || request.pending !== true || request.failed === true) return
  if (typeof agent.runMaintenance !== 'function') return
  // Claim synchronously so a pre-step that arrives before the maintenance
  // callback starts cannot launch a second worktree creation.
  request.creating = true
  let task
  try {
    task = agent.runMaintenance(async (signal) => {
      // Leave the inbox mutation that announced the message before touching the Session.
      await Promise.resolve()
      await createSessionWorktree(ctx, agent, request, signal)
    })
  } catch {
    request.creating = false
    return
  }
  Promise.resolve(task)
    .catch(() => {})
    .finally(() => {
      request.creating = false
    })
}

/** First-step fallback for a message no inbox hold took. */
async function ensureSessionWorktree(ctx, agent, signal) {
  const id = agentSessionId(agent)
  const request = worktreeRequests.get(id)
  if (!request || request.creating || request.created || request.pending !== true || request.failed === true) return
  try {
    await createSessionWorktree(ctx, agent, request, signal)
  } catch (error) {
    request.failed = true
    request.pending = false
    request.error = clipText(error && error.message ? error.message : error)
  }
}

/**
 * Move a Session from the worktree it works in back to the repository's primary
 * checkout; the worktree and its branch stay in place.
 */
export async function continueSessionWorktree(ctx, sessionId) {
  const id = String(sessionId ?? '').trim()
  if (id === '') return { ok: false, reason: 'missing-session' }
  const workingDirectory = ctx.get('workingDirectory')
  const sessions = ctx.get('sessions')
  const agents = ctx.get('agents')
  if (!workingDirectory || !sessions) return { ok: false, reason: 'not-a-repository' }
  const session = sessions.get(id)
  if (!session) return { ok: false, reason: 'session-busy' }
  const cwd = workingDirectory.get(session)
  const top = await repositoryRoot(cwd)
  if (top === null) return { ok: false, reason: 'not-a-repository' }
  const primary = (await primaryWorktreePath(top)) || top
  if (comparablePath(top).toLowerCase() === comparablePath(primary).toLowerCase()) {
    return { ok: false, reason: 'already-main', detail: primary }
  }
  // Only a checkout Git actually registers may move; never rewrite an unknown directory.
  const listing = await git(primary, ['worktree', 'list', '--porcelain'])
  const entry = listing.failed
    ? null
    : parseWorktrees(listing.out).find(
      (row) => comparablePath(resolvePath(row.path)).toLowerCase() === comparablePath(top).toLowerCase(),
    )
  if (!entry) return { ok: false, reason: 'not-listed', detail: top }
  const agent = agents && typeof agents.get === 'function' ? agents.get(id) : undefined
  if (!agent || typeof agent.runMaintenance !== 'function' || typeof workingDirectory.set !== 'function') {
    return { ok: false, reason: 'session-busy' }
  }
  try {
    await agent.runMaintenance(async (signal) => {
      await workingDirectory.set(agent, primary, signal)
    })
  } catch {
    return { ok: false, reason: 'session-busy' }
  }
  return { ok: true, path: primary, from: top }
}

/**
 * Move a Session into one of the repository's registered worktrees; the
 * worktree must already exist and the Session must be idle.
 */
export async function enterSessionWorktree(ctx, sessionId, requested) {
  const id = String(sessionId ?? '').trim()
  if (id === '') return { ok: false, reason: 'missing-session' }
  const target = String(requested ?? '').trim()
  if (target === '') return { ok: false, reason: 'missing-path' }
  const workingDirectory = ctx.get('workingDirectory')
  const sessions = ctx.get('sessions')
  const agents = ctx.get('agents')
  if (!workingDirectory || !sessions) return { ok: false, reason: 'not-a-repository' }
  const session = sessions.get(id)
  if (!session) return { ok: false, reason: 'session-busy' }
  const cwd = workingDirectory.get(session)
  const top = await repositoryRoot(cwd)
  if (top === null) return { ok: false, reason: 'not-a-repository' }
  const primary = (await primaryWorktreePath(top)) || top
  const listing = await git(primary, ['worktree', 'list', '--porcelain'])
  if (listing.failed) return { ok: false, reason: 'git-error', detail: clipText(listing.err || listing.out) }
  const wanted = resolvePath(target)
  const entry = parseWorktrees(listing.out).find(
    (row) => comparablePath(resolvePath(row.path)).toLowerCase() === comparablePath(wanted).toLowerCase(),
  )
  if (!entry) return { ok: false, reason: 'not-listed', detail: wanted }
  const registered = resolvePath(entry.path)
  if ((await stat(registered).catch(() => null)) === null) return { ok: false, reason: 'path-missing', detail: registered }
  if (comparablePath(registered).toLowerCase() === comparablePath(top).toLowerCase()) {
    return { ok: false, reason: 'already-current', detail: registered }
  }
  const agent = agents && typeof agents.get === 'function' ? agents.get(id) : undefined
  if (!agent || typeof agent.runMaintenance !== 'function' || typeof workingDirectory.set !== 'function') {
    return { ok: false, reason: 'session-busy' }
  }
  try {
    await agent.runMaintenance(async (signal) => {
      await workingDirectory.set(agent, registered, signal)
    })
  } catch {
    return { ok: false, reason: 'session-busy' }
  }
  return { ok: true, path: registered }
}

/** Register the Session hooks that create a requested worktree before the first turn. */
export function installWorktreeHooks(ctx) {
  if (!ctx || typeof ctx.on !== 'function') return
  ctx.on('agent/inbox/inserted', (event) => {
    try {
      holdSessionWorktree(ctx, event && event.agent)
    } catch {
      // A worktree request must never break message delivery.
    }
  })
  ctx.on('agent/pre-step', async (event, next) => {
    try {
      await ensureSessionWorktree(ctx, event && event.agent, event && event.signal)
    } catch {
      // Never block a step because a worktree request could not be prepared.
    }
    return typeof next === 'function' ? next() : undefined
  })
  // DSH 0.4: archiving a Session dispatches workspace/session-archived with
  // `{ sessionId }`. Register the cleanup and return immediately so the
  // registry's write queue is not held; cleanup itself is best effort.
  ctx.on('workspace/session-archived', (request) => {
    try {
      const sessionId = request && typeof request === 'object' ? request.sessionId : request
      const task = cleanupArchivedWorktree(sessionId)
      if (task && typeof task.catch === 'function') task.catch(() => {})
    } catch {
      /* cleanup is best effort */
    }
  })
}

/** Outgoing/incoming commits between HEAD and its upstream. */
async function collectSync(root) {
  const head = await git(root, ['rev-parse', '--abbrev-ref', 'HEAD'])
  if (head.failed) return { ok: false, reason: 'git-error', detail: clipText(head.err || head.out) }
  const branch = head.out.trim()
  if (branch === 'HEAD') return { ok: false, reason: 'detached' }
  const upstream = await git(root, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'])
  const upstreamName = upstream.failed ? '' : upstream.out.trim()
  if (upstreamName === '') return { ok: false, reason: 'no-upstream' }
  const outgoing = await git(root, ['log', '--oneline', '--no-decorate', '-n', '20', `${upstreamName}..HEAD`])
  const incoming = await git(root, ['log', '--oneline', '--no-decorate', '-n', '20', `HEAD..${upstreamName}`])
  const aheadCount = await git(root, ['rev-list', '--count', `${upstreamName}..HEAD`])
  const behindCount = await git(root, ['rev-list', '--count', `HEAD..${upstreamName}`])
  const parse = (out) =>
    String(out || '')
      .split(String.fromCharCode(10))
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .map((line) => {
        const match = /^([0-9a-f]{7,40})\s+(.*)$/i.exec(line)
        return match ? { shortSha: match[1].slice(0, 7), subject: clipText(match[2]) } : null
      })
      .filter((item) => item !== null)
  return {
    ok: true,
    branch,
    upstream: upstreamName,
    ahead: Math.max(0, Number(aheadCount.out.trim()) || 0),
    behind: Math.max(0, Number(behindCount.out.trim()) || 0),
    outgoing: parse(outgoing.out),
    incoming: parse(incoming.out),
  }
}

/** Merge one local branch into the current one; conflicts stay in the tree. */
async function mergeBranch(root, payload = {}) {
  const raw = typeof payload.branch === 'string' ? payload.branch.trim() : ''
  if (raw === '') return { ok: false, reason: 'missing-branch' }
  if (raw.startsWith('-') || raw.length > 255 || /[\s~^:?*\[\\]/.test(raw)) return { ok: false, reason: 'invalid-branch' }
  const head = await git(root, ['rev-parse', '--abbrev-ref', 'HEAD'])
  if (head.failed) return { ok: false, reason: 'git-error', detail: clipText(head.err || head.out) }
  const current = head.out.trim()
  if (current === 'HEAD') return { ok: false, reason: 'detached' }
  if (current === raw) return { ok: false, reason: 'already-current', detail: current }
  const exists = await git(root, ['show-ref', '--verify', '--quiet', `refs/heads/${raw}`])
  if (exists.failed) return { ok: false, reason: 'unknown-branch' }
  const status = await git(root, ['status', '--porcelain=v1', '-z', '-uall'])
  if (parseStatus(status.out).some((file) => file.conflicted)) return { ok: false, reason: 'conflicts' }
  const merged = await git(root, ['merge', '--no-edit', raw])
  if (merged.failed) {
    const after = await git(root, ['status', '--porcelain=v1', '-z', '-uall'])
    const conflicted = parseStatus(after.out).filter((file) => file.conflicted).map((file) => file.path)
    if (conflicted.length > 0) return { ok: false, reason: 'conflicts', files: conflicted.slice(0, 50), detail: clipText(merged.out || merged.err) }
    return { ok: false, reason: 'merge-failed', detail: clipText(merged.err || merged.out) }
  }
  const summary = String(merged.out || '').trim().split('\n').filter(Boolean)
  return { ok: true, branch: raw, current, fastForward: /Fast-forward/i.test(merged.out || ''), summary: clipText(summary[0] || '') }
}

/** Switch the work tree to a local branch; every refusal carries its reason. */
async function switchBranch(root, requested, options = {}) {
  if (typeof requested !== 'string' || requested.length === 0) return { ok: false, reason: 'missing-branch' }
  if (requested.startsWith('-')) return { ok: false, reason: 'invalid-branch' }

  const listing = await collectBranches(root)
  const known = listing.branches.some((branch) => branch.name === requested)
  if (!known) return { ok: false, reason: 'unknown-branch' }
  if (listing.branches.some((branch) => branch.current && branch.name === requested)) {
    return { ok: true, branch: requested, unchanged: true }
  }

  const status = await git(root, ['status', '--porcelain=v1', '-z', '-uall'])
  const files = parseStatus(status.out)
  if (files.some((file) => file.conflicted)) {
    return { ok: false, reason: 'conflicts' }
  }
  const mode = typeof options.mode === 'string' ? options.mode : ''
  const dirty = files.length > 0
  // `ask` lets the client offer "stash first" before anything moves; a plain
  // switch keeps Git's own carry/refuse behavior for older callers.
  if (dirty && mode === 'ask') {
    return { ok: false, reason: 'dirty', branch: requested, files: files.length }
  }
  if (dirty && mode === 'stash' && options.confirmStash !== true) {
    // Stashing is destructive enough to need an explicit second confirmation.
    return { ok: false, reason: 'confirm-required', branch: requested, files: files.length }
  }
  let stashed = false
  if (dirty && mode === 'stash') {
    const stash = await git(root, ['stash', 'push', '-u', '-m', `dsh: switch to ${requested}`], 60_000)
    if (stash.failed) return { ok: false, reason: 'stash-failed', detail: clipText(stash.err || stash.out) }
    stashed = true
  }

  const switched = await git(root, ['switch', requested], 60_000)
  if (switched.failed) {
    const detail = `${switched.err}\n${switched.out}`.trim().split('\n').filter(Boolean).slice(0, 6).join('\n')
    return {
      ok: false,
      reason: 'switch-failed',
      detail,
      stashed,
      stashRef: stashed ? 'stash@{0}' : '',
    }
  }
  return { ok: true, branch: requested, stashed, stashRef: stashed ? 'stash@{0}' : '' }
}

/** Create a local branch from a commit-ish, optionally switching to it. */
async function createBranch(root, payload = {}) {
  const name = String(payload.name ?? '').trim()
  if (name === '' || name.startsWith('-')) return { ok: false, reason: 'bad-branch' }
  const valid = await git(root, ['check-ref-format', '--branch', name])
  if (valid.failed) return { ok: false, reason: 'bad-branch', detail: clipText(valid.err || valid.out) }
  const exists = await git(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${name}`])
  if (!exists.failed) return { ok: false, reason: 'branch-exists', detail: name }
  const from = String(payload.from ?? '').trim() || 'HEAD'
  if (from.startsWith('-')) return { ok: false, reason: 'unknown-from', detail: from }
  const base = await git(root, ['rev-parse', '--verify', '--quiet', `${from}^{commit}`])
  if (base.failed) return { ok: false, reason: 'unknown-from', detail: from }
  const wantsSwitch = payload.switch === true
  const mode = typeof payload.mode === 'string' ? payload.mode : ''
  let dirty = false
  let stashed = false
  if (wantsSwitch) {
    const status = await git(root, ['status', '--porcelain=v1', '-z', '-uall'])
    const files = parseStatus(status.out)
    if (files.some((file) => file.conflicted)) return { ok: false, reason: 'conflicts' }
    dirty = files.length > 0
    if (dirty && mode === 'ask') return { ok: false, reason: 'dirty', branch: name, files: files.length }
    if (dirty && mode === 'stash' && payload.confirmStash !== true) {
      return { ok: false, reason: 'confirm-required', branch: name, files: files.length }
    }
  }
  const created = await git(root, ['branch', name, base.out.trim()])
  if (created.failed) return { ok: false, reason: 'git-error', detail: clipText(created.err || created.out) }
  // Stash only after the branch exists, so a failed creation never hides changes.
  if (wantsSwitch && dirty && mode === 'stash') {
    const stash = await git(root, ['stash', 'push', '-u', '-m', `dsh: switch to ${name}`], 60_000)
    if (stash.failed) {
      return { ok: false, reason: 'stash-failed', detail: clipText(stash.err || stash.out), created: true }
    }
    stashed = true
  }
  if (wantsSwitch) {
    const switched = await git(root, ['switch', name], 60_000)
    if (switched.failed) {
      return {
        ok: false,
        reason: 'switch-failed',
        detail: clipText(switched.err || switched.out),
        stashed,
        stashRef: stashed ? 'stash@{0}' : '',
      }
    }
  }
  return {
    ok: true,
    name,
    from,
    switched: wantsSwitch,
    stashed,
    stashRef: stashed ? 'stash@{0}' : '',
  }
}

/** Delete a local branch; unmerged branches need `force`, the current one is refused. */
async function deleteBranch(root, payload = {}) {
  const name = String(payload.name ?? '').trim()
  if (name === '' || name.startsWith('-')) return { ok: false, reason: 'bad-branch' }
  const current = await git(root, ['symbolic-ref', '--short', '-q', 'HEAD'])
  if (!current.failed && current.out.trim() === name) return { ok: false, reason: 'current-branch', detail: name }
  const exists = await git(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${name}`])
  if (exists.failed) return { ok: false, reason: 'unknown-branch', detail: name }
  const force = payload.force === true
  const deleted = await git(root, ['branch', force ? '-D' : '-d', name])
  if (deleted.failed) {
    const detail = clipText(deleted.err || deleted.out)
    return {
      ok: false,
      reason: /not fully merged/i.test(detail)
        ? 'unmerged'
        : /checked out at|used by worktree/i.test(detail) ? 'checked-out' : 'git-error',
      detail,
    }
  }
  return { ok: true, name, force }
}

/** Rename a local branch. */
async function renameBranch(root, payload = {}) {
  const from = String(payload.from ?? '').trim()
  const to = String(payload.to ?? '').trim()
  if (from === '' || to === '' || from.startsWith('-') || to.startsWith('-')) return { ok: false, reason: 'bad-branch' }
  const valid = await git(root, ['check-ref-format', '--branch', to])
  if (valid.failed) return { ok: false, reason: 'bad-branch', detail: clipText(valid.err || valid.out) }
  const exists = await git(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${to}`])
  if (!exists.failed) return { ok: false, reason: 'branch-exists', detail: to }
  const source = await git(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${from}`])
  if (source.failed) return { ok: false, reason: 'unknown-branch', detail: from }
  const renamed = await git(root, ['branch', '-m', from, to])
  if (renamed.failed) return { ok: false, reason: 'git-error', detail: clipText(renamed.err || renamed.out) }
  return { ok: true, from, to }
}

/** The stash list, newest first. */
async function collectStashes(root) {
  const result = await git(root, ['stash', 'list', '--format=%gd\u001f%ci\u001f%s'])
  if (result.failed) return { ok: false, reason: 'git-error', detail: clipText(result.err || result.out) }
  const stashes = []
  for (const line of result.out.split('\n')) {
    if (!line.trim()) continue
    const cells = line.split('\u001f')
    if (cells[0]) stashes.push({ ref: cells[0], when: cells[1] ?? '', subject: cells.slice(2).join('\u001f') })
  }
  return { ok: true, stashes }
}

/** Save the working tree to a new stash. */
async function pushStash(root, payload = {}) {
  const message = String(payload.message ?? '').trim()
  if (message.startsWith('-')) return { ok: false, reason: 'bad-message', detail: message }
  const args = ['stash', 'push']
  if (payload.includeUntracked === true) args.push('--include-untracked')
  if (message !== '') args.push('-m', message)
  const result = await git(root, args, 60_000)
  if (result.failed) return { ok: false, reason: 'git-error', detail: clipText(result.err || result.out) }
  const output = `${result.out}\n${result.err}`.trim()
  if (/No local changes to save/i.test(output)) return { ok: true, created: false }
  return { ok: true, created: true, detail: clipText(output) }
}

/** Apply or pop one stash; conflicts leave the stash in place. */
async function applyStash(root, payload = {}) {
  const ref = String(payload.ref ?? 'stash@{0}').trim()
  if (!/^stash@\{\d+\}$/.test(ref)) return { ok: false, reason: 'bad-ref', detail: ref }
  const pop = payload.pop === true
  const result = await git(root, ['stash', pop ? 'pop' : 'apply', ref], 60_000)
  if (result.failed) {
    const detail = clipText(result.err || result.out)
    return {
      ok: false,
      reason: /conflict/i.test(detail)
        ? 'conflict'
        : /not a stash|does not exist|no stash/i.test(detail) ? 'unknown-stash' : 'git-error',
      detail,
    }
  }
  return { ok: true, ref, pop }
}

/** Drop one stash. */
async function dropStash(root, payload = {}) {
  const ref = String(payload.ref ?? 'stash@{0}').trim()
  if (!/^stash@\{\d+\}$/.test(ref)) return { ok: false, reason: 'bad-ref', detail: ref }
  const result = await git(root, ['stash', 'drop', ref])
  if (result.failed) {
    const detail = clipText(result.err || result.out)
    return { ok: false, reason: /not a stash|does not exist|no stash/i.test(detail) ? 'unknown-stash' : 'git-error', detail }
  }
  return { ok: true, ref }
}

/** Create a lightweight or annotated tag at a commit-ish. */
async function createTag(root, payload = {}) {
  const name = String(payload.name ?? '').trim()
  if (name === '' || name.startsWith('-')) return { ok: false, reason: 'bad-tag' }
  const valid = await git(root, ['check-ref-format', `refs/tags/${name}`])
  if (valid.failed) return { ok: false, reason: 'bad-tag', detail: clipText(valid.err || valid.out) }
  const exists = await git(root, ['rev-parse', '--verify', '--quiet', `refs/tags/${name}`])
  if (!exists.failed) return { ok: false, reason: 'tag-exists', detail: name }
  const target = String(payload.target ?? '').trim() || 'HEAD'
  if (target.startsWith('-')) return { ok: false, reason: 'unknown-target', detail: target }
  const base = await git(root, ['rev-parse', '--verify', '--quiet', `${target}^{commit}`])
  if (base.failed) return { ok: false, reason: 'unknown-target', detail: target }
  const message = String(payload.message ?? '').trim()
  const args = message === ''
    ? ['tag', name, base.out.trim()]
    : ['tag', '-a', name, '-m', message, base.out.trim()]
  const created = await git(root, args)
  if (created.failed) return { ok: false, reason: 'git-error', detail: clipText(created.err || created.out) }
  return { ok: true, name, target, annotated: message !== '' }
}

/** Cherry-pick or revert one commit; a conflict leaves the working tree for the user. */
async function replayCommit(root, action, requested) {
  const hash = String(requested ?? '').trim()
  if (!/^[0-9a-fA-F]{4,64}$/.test(hash)) return { ok: false, reason: 'invalid-hash' }
  const verify = await git(root, ['rev-parse', '--verify', '--quiet', `${hash}^{commit}`])
  if (verify.failed) return { ok: false, reason: 'unknown-commit' }
  const args = action === 'revert' ? ['revert', '--no-edit', hash] : ['cherry-pick', hash]
  const result = await git(root, args, 60_000)
  if (result.failed) {
    const detail = clipText(result.err || result.out)
    return { ok: false, reason: /conflict/i.test(detail) ? 'conflict' : 'git-error', detail }
  }
  return { ok: true, action, hash }
}
/** One commit: metadata, per-file stats, and its patch. */
async function collectCommit(root, requested) {
  const hash = typeof requested === 'string' ? requested.trim() : ''
  if (!/^[0-9a-fA-F]{4,64}$/.test(hash)) return { ok: false, reason: 'invalid-hash' }
  const verify = await git(root, ['rev-parse', '--verify', '--quiet', `${hash}^{commit}`])
  if (verify.failed) return { ok: false, reason: 'unknown-commit' }

  const [metaResult, numstatResult, patchResult] = await Promise.all([
    git(root, ['show', '-s', '--format=%H\u001f%h\u001f%an\u001f%ae\u001f%aI\u001f%ar\u001f%s\u001f%b', `${hash}^{commit}`]),
    git(root, ['show', '--numstat', '--format=', `${hash}^{commit}`]),
    git(root, ['show', '--format=', '--patch', '--no-color', '--unified=3', `${hash}^{commit}`], 30_000),
  ])
  if (metaResult.failed) return { ok: false, reason: 'unknown-commit' }

  const cells = metaResult.out.split('\u001f')
  const stats = parseNumstat(numstatResult.out)
  const files = [...stats.entries()].map(([path, stat]) => ({
    path,
    additions: stat.additions,
    deletions: stat.deletions,
  }))

  let diff = patchResult.out
  let truncated = false
  if (diff.length > MAX_DIFF_CHARS) {
    diff = diff.slice(0, MAX_DIFF_CHARS)
    truncated = true
  }

  return {
    ok: true,
    commit: {
      full: cells[0] || '',
      hash: cells[1] || '',
      author: cells[2] || '',
      email: cells[3] || '',
      iso: cells[4] || '',
      when: cells[5] || '',
      subject: cells[6] || '',
      body: (cells[7] || '').trim(),
    },
    files,
    additions: files.reduce((sum, file) => sum + (file.additions ?? 0), 0),
    deletions: files.reduce((sum, file) => sum + (file.deletions ?? 0), 0),
    diff,
    truncated,
  }
}

/** One file's patch inside one commit. */
async function collectCommitDiff(root, requestedHash, requestedPath) {
  const hash = typeof requestedHash === 'string' ? requestedHash.trim() : ''
  if (!/^[0-9a-fA-F]{4,64}$/.test(hash)) return { ok: false, reason: 'invalid-hash' }
  const relative = relativePath(requestedPath, root)
  if (relative === null) return { ok: false, reason: 'invalid-path' }

  const verify = await git(root, ['rev-parse', '--verify', '--quiet', `${hash}^{commit}`])
  if (verify.failed) return { ok: false, reason: 'unknown-commit' }

  const [patchResult, numstatResult] = await Promise.all([
    git(root, ['show', '--format=', '--patch', '--no-color', '--unified=3', `${hash}^{commit}`, '--', relative], 30_000),
    git(root, ['show', '--numstat', '--format=', `${hash}^{commit}`, '--', relative]),
  ])
  const stat = parseNumstat(numstatResult.out).get(relative)
  let diff = patchResult.out
  let truncated = false
  if (diff.length > MAX_DIFF_CHARS) {
    diff = diff.slice(0, MAX_DIFF_CHARS)
    truncated = true
  }
  return {
    ok: true,
    path: relative,
    hash,
    additions: stat ? stat.additions : null,
    deletions: stat ? stat.deletions : null,
    diff,
    truncated,
  }
}

/** Commits drawn by one graph request. */
const GRAPH_LIMIT = 120
/** Upper bound for one page when the browser asks for more. */
const GRAPH_MAX_LIMIT = 500
/** How many recent commits a search scans (message / author / hash). */
const GRAPH_SEARCH_WINDOW = 1000
/** Lanes beyond this are folded so a wide history cannot squeeze the rows. */
const MAX_GRAPH_COLUMNS = 8

/**
 * Assign a lane to every commit in display order: a commit lands on the lane
 * already waiting for it, otherwise on the first free lane, and its parents
 * then claim lanes of their own (the first parent keeps the child's lane).
 */
function assignLanes(rows) {
  const lanes = []
  for (const row of rows) {
    const waiting = lanes.indexOf(row.full)
    let lane
    if (waiting === -1) {
      const free = lanes.indexOf(null)
      if (free === -1) {
        lane = lanes.length
        lanes.push(null)
      } else {
        lane = free
      }
    } else {
      lane = waiting
    }
    // The commit leaves its lane before its parents claim one, so a linear
    // history keeps every commit on the same lane.
    lanes[lane] = null
    row.lane = lane
    for (let at = 0; at < row.parents.length; at += 1) {
      const parent = row.parents[at]
      if (lanes.indexOf(parent) !== -1) continue
      if (at === 0 && lanes[lane] === null) {
        lanes[lane] = parent
        continue
      }
      const free = lanes.indexOf(null)
      if (free === -1) lanes.push(parent)
      else lanes[free] = parent
    }
  }
  let columns = 1
  for (const row of rows) columns = Math.max(columns, row.lane + 1)
  return Math.min(columns, MAX_GRAPH_COLUMNS)
}

/** Parse `for-each-ref` rows into commit keyed decorations. */
function parseRefs(raw) {
  const byCommit = new Map()
  for (const line of raw.split('\n')) {
    if (!line) continue
    const cells = line.split('\u001f')
    const refname = cells[0] ?? ''
    const objectname = cells[1] ?? ''
    const short = cells[2] ?? ''
    const peeled = cells[3] ?? ''
    const refHead = cells[4] ?? ''
    if (!refname || !short) continue
    let kind = ''
    if (refname.startsWith('refs/heads/')) kind = 'branch'
    else if (refname.startsWith('refs/remotes/')) kind = 'remote'
    else if (refname.startsWith('refs/tags/')) kind = 'tag'
    else continue
    if (kind === 'remote' && (refname.endsWith('/HEAD') || short.endsWith('/HEAD'))) continue
    const target = peeled || objectname
    if (!target) continue
    const list = byCommit.get(target) ?? []
    list.push({ name: short, kind, current: refHead === '*' })
    byCommit.set(target, list)
  }
  return byCommit
}

/** The commit graph the Sidebar's graph tab draws. */
/**
 * Read the commit graph. `options.skip` paginates (the browser appends pages),
 * and `options.q` switches to search over the most recent GRAPH_SEARCH_WINDOW
 * commits (message / author / hash, case-insensitive); search results carry no
 * meaningful lanes, so the caller renders them as a flat list.
 */
async function collectGraph(root, requestedLimit, options = {}) {
  const limit = Math.min(Math.max(Number(requestedLimit) || GRAPH_LIMIT, 10), GRAPH_MAX_LIMIT)
  const skip = Math.max(Number(options.skip) || 0, 0)
  const query = typeof options.q === 'string' ? options.q.replace(/\s+/g, ' ').trim().slice(0, 120) : ''
  const filtered = query !== ''
  const fetchCount = filtered ? Math.min(GRAPH_SEARCH_WINDOW, Math.max(limit + skip + 200, 400)) : limit
  const logArgs = ['log', '--all', '--topo-order', '-n', String(fetchCount + 1)]
  if (!filtered && skip > 0) logArgs.push('--skip', String(skip))
  // `%aI` is a strict ISO timestamp so the browser can localise it. `%ad` with
  // a custom --date format would leave "11/22 10:56" year-less, which
  // Date.parse() reads as 2001.
  logArgs.push('--pretty=format:%H\u001f%h\u001f%P\u001f%an\u001f%aI\u001f%ar\u001f%s')

  const [logResult, refsResult, headResult, shortHeadResult] = await Promise.all([
    git(root, logArgs),
    git(root, [
      'for-each-ref',
      'refs/heads',
      'refs/remotes',
      'refs/tags',
      '--format=%(refname)\u001f%(objectname)\u001f%(refname:short)\u001f%(*objectname)\u001f%(HEAD)',
    ]),
    git(root, ['symbolic-ref', '--short', '-q', 'HEAD']),
    git(root, ['rev-parse', '--short', 'HEAD']),
  ])

  if (logResult.failed && logResult.out.trim() === '') {
    return {
      ok: true,
      root,
      current: '',
      detached: true,
      head: '',
      columns: 1,
      commits: [],
      empty: true,
      filtered,
      query,
      skip,
      limit,
      hasMore: false,
    }
  }

  const current = headResult.failed ? '' : headResult.out.trim()
  const refsByCommit = parseRefs(refsResult.out)
  const fetched = []
  for (const line of logResult.out.split('\n')) {
    if (!line) continue
    const cells = line.split('\u001f')
    if (cells.length < 7) continue
    const full = cells[0]
    fetched.push({
      full,
      hash: cells[1],
      parents: (cells[2] ?? '').trim() ? cells[2].trim().split(' ') : [],
      author: cells[3],
      iso: cells[4],
      when: cells[5],
      subject: cells.slice(6).join('\u001f'),
      lane: 0,
      refs: [],
    })
  }

  const windowTruncated = fetched.length > fetchCount
  const inWindow = windowTruncated ? fetched.slice(0, fetchCount) : fetched
  let rows = inWindow
  let total
  if (filtered) {
    const needle = query.toLowerCase()
    const matched = inWindow.filter((row) =>
      `${row.subject}\n${row.author}\n${row.full}\n${row.hash}`.toLowerCase().includes(needle),
    )
    total = matched.length
    rows = matched.slice(skip, skip + limit)
  }

  for (const row of rows) {
    const refs = refsByCommit.get(row.full) ?? []
    const decorated = refs.slice(0, 6)
    const isCurrent = decorated.some((ref) => ref.kind === 'branch' && ref.current)
    if (isCurrent) decorated.unshift({ name: 'HEAD', kind: 'head', current: true })
    row.refs = decorated
  }
  // Lanes only make sense over contiguous history; a filtered list is flat.
  const columns = filtered ? 1 : assignLanes(rows)
  const shortHead = shortHeadResult.failed ? '' : shortHeadResult.out.trim()
  const headFullResult = await git(root, ['rev-parse', 'HEAD'])
  const headFull = headFullResult.failed ? '' : headFullResult.out.trim()
  for (const row of rows) {
    // `head` marks the commit the work tree is on, detached or not, so the
    // browser can highlight it and refuse to "check out" the same commit.
    row.isHead = headFull !== '' && row.full === headFull
  }

  // A detached HEAD has no branch of its own, so offer the one the user came
  // from: the last reflog entry names it ("checkout: moving from main to …").
  let previousBranch = current
  if (current === '') {
    const reflog = await git(root, ['reflog', '-n', '1', '--format=%gs'])
    const moved = /moving from (\S+) to /.exec(reflog.out.trim())
    const candidate = moved ? moved[1] : ''
    const localNames = new Set()
    for (const line of refsResult.out.split('\n')) {
      const cells = line.split('\u001f')
      if ((cells[0] ?? '').startsWith('refs/heads/') && cells[2]) localNames.add(cells[2])
    }
    if (localNames.has(candidate)) previousBranch = candidate
  }

  return {
    ok: true,
    root,
    current,
    detached: current === '',
    head: shortHead || (rows.length > 0 ? rows[0].hash : ''),
    headFull,
    previousBranch,
    columns,
    commits: rows,
    filtered,
    query,
    skip,
    limit,
    hasMore: filtered
      ? total > skip + rows.length || windowTruncated
      : windowTruncated || inWindow.length > rows.length,
    total,
  }
}

/** Check out one commit or ref, detached; the working tree is protected first. */
async function detachTo(root, requested) {
  const target = typeof requested === 'string' ? requested.trim() : ''
  if (target.startsWith('-')) return { ok: false, reason: 'invalid-target' }
  if (!/^([0-9a-fA-F]{4,64}|[A-Za-z0-9._/-]{1,200})$/.test(target)) return { ok: false, reason: 'invalid-target' }

  let rev = target
  if (!/^[0-9a-fA-F]{4,64}$/.test(target)) {
    const refs = await git(root, ['for-each-ref', 'refs/tags', 'refs/remotes', '--format=%(refname:short)\u001f%(objectname)\u001f%(*objectname)'])
    const line = refs.out.split('\n').find((entry) => entry.startsWith(`${target}\u001f`))
    if (!line) return { ok: false, reason: 'unknown-target' }
    const cells = line.split('\u001f')
    rev = cells[2] || cells[1] || ''
    if (!rev) return { ok: false, reason: 'unknown-target' }
  }

  const verify = await git(root, ['rev-parse', '--verify', '--quiet', `${rev}^{commit}`])
  if (verify.failed) return { ok: false, reason: 'unknown-target' }
  const full = verify.out.trim()

  const status = await git(root, ['status', '--porcelain=v1', '-z', '-uall'])
  if (parseStatus(status.out).some((file) => file.conflicted)) {
    return { ok: false, reason: 'conflicts' }
  }

  const detached = await git(root, ['switch', '--detach', full], 60_000)
  if (detached.failed) {
    const detail = `${detached.err}\n${detached.out}`.trim().split('\n').filter(Boolean).slice(0, 6).join('\n')
    return { ok: false, reason: 'switch-failed', detail }
  }
  return { ok: true, detach: full, hash: full.slice(0, 7) }
}

/** Parse a POST body; a body over the transport limit is reported explicitly. */
async function readPrPayload(req) {
  const payload = await readPayload(req)
  if (req && req.dshGitBarTooLarge === true) return { __tooLarge: true }
  return payload
}

/** Whether a mutating browser request came from this same origin. */
function requestSameOrigin(req) {
  try {
    const headers = req && req.headers && typeof req.headers === 'object' ? req.headers : {}
    const site = typeof headers['sec-fetch-site'] === 'string' ? headers['sec-fetch-site'].toLowerCase() : ''
    if (site === 'cross-site') return false
    const origin = typeof headers.origin === 'string' ? headers.origin : ''
    // Non-browser/internal callers may omit Origin entirely; browsers send it
    // on every non-GET request. If it is present it must be a real http(s)
    // origin whose host matches Host; "null" (sandboxed/file documents) and
    // unparsable origins are rejected instead of failing open.
    if (origin === '') return true
    if (origin === 'null') return false
    const parsed = new URL(origin)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    const host = typeof headers.host === 'string' ? headers.host : ''
    if (host === '') return false
    return parsed.host.toLowerCase() === host.toLowerCase()
  } catch {
    return false
  }
}

/** Collect one request body as UTF-8 text, bounded. */
function readBody(req, limit = 512 * 1024) {
  return new Promise((done) => {
    const chunks = []
    let size = 0
    let settled = false
    const finish = (text) => {
      if (settled) return
      settled = true
      done(text)
    }
    req.on('data', (chunk) => {
      size += chunk.length
      if (size <= limit) chunks.push(chunk)
      else if (req) req.dshGitBarTooLarge = true
    })
    req.on('end', () => finish(Buffer.concat(chunks).toString('utf8')))
    req.on('error', () => finish(''))
    // A disconnected upload used to leave the route awaiting forever.
    req.on('aborted', () => finish(''))
  })
}

/** Keep an error message useful in one line without echoing a whole log. */
function clipText(text, limit = 400) {
  const value = String(text ?? '')
    .replace(/\r/g, '')
    .trim()
  if (value.length <= limit) return value
  return `${value.slice(0, limit)}…`
}

/** Conventional-Commit type derived from the paths being committed. */
function commitType(paths) {
  if (paths.length === 0) return 'chore'
  const list = paths.map((value) => value.toLowerCase().replace(/\\/g, '/'))
  const isDoc = (path) => /\.(md|mdx|txt|rst|adoc)$/.test(path) || /(^|\/)docs?\//.test(path)
  const isTest = (path) => /(^|\/)(test|tests|__tests__|spec)\//.test(path) || /\.(test|spec)\.[^/]+$/.test(path)
  if (list.every(isDoc)) return 'docs'
  if (list.every(isTest)) return 'test'
  return 'chore'
}

/**
 * Commit every working-tree change, optionally pushing afterwards. Deliberately
 * user-triggered only: no background timer ever calls this, it never amends or
 * rewrites history, and a detached HEAD is only committed after the caller
 * names the branch that will hold the commit.
 */
async function autoCommit(root, state, options = {}) {
  const wantedMessage = typeof options.message === 'string' ? options.message.replace(/\r/g, '').trim() : ''
  const wantedPush = options.push === true
  const credentials = normaliseCredentials(options)
  let createdBranch = ''

  const conflicted = (state.files ?? []).filter((file) => file.conflicted).map((file) => file.path)
  const paths = (state.files ?? []).map((file) => file.path).filter(Boolean)
  const hasChanges = paths.length > 0
  const ahead = Number.isFinite(Number(state.ahead)) ? Number(state.ahead) : 0
  const upstream = typeof state.upstream === 'string' ? state.upstream : ''

  // Nothing to commit: "push" degrades to pushing whatever is already ahead,
  // and reports plainly when there is nothing to push either.
  if (!hasChanges) {
    if (!wantedPush) return { ok: false, reason: 'nothing-to-commit' }
    if (state.detached) {
      return { ok: false, reason: 'detached', detail: 'HEAD is detached; nothing can be pushed' }
    }
    if (upstream !== '' && ahead <= 0) {
      return { ok: false, reason: 'nothing-to-push', upstream, ahead }
    }
    const pushOnly = await pushCommitted(root, state.branch, credentials, {
      token: options.token,
      forceWithLease: options.forceWithLease === true,
      followTags: options.followTags === true,
    })
    return {
      ok: true,
      committed: false,
      root,
      short: '',
      hash: '',
      subject: '',
      message: '',
      files: 0,
      branch: state.branch,
      createdBranch: '',
      ahead,
      pushed: pushOnly.pushed === true,
      skipped: false,
      pushReason: pushOnly.pushReason ?? '',
      pushDetail: pushOnly.pushDetail ?? '',
      upstream: pushOnly.upstream ?? upstream,
      needsCredentials: pushOnly.needsCredentials === true,
    }
  }

  if (conflicted.length > 0) {
    return { ok: false, reason: 'conflicted', detail: clipText(conflicted.slice(0, 20).join(', ')) }
  }

  if (state.detached) {
    const branchName = typeof options.branch === 'string' ? options.branch.trim() : ''
    if (branchName === '') {
      return {
        ok: false,
        reason: 'detached',
        needsBranch: true,
        detail: 'HEAD is detached; name a branch to hold the commit',
      }
    }
    if (branchName.startsWith('-') || branchName.length > 200) {
      return { ok: false, reason: 'invalid-branch', detail: clipText(branchName) }
    }
    const valid = await git(root, ['check-ref-format', '--branch', branchName])
    if (valid.failed) return { ok: false, reason: 'invalid-branch', detail: clipText(valid.err || branchName) }
    const exists = await git(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${branchName}`])
    if (!exists.failed && exists.out.trim() !== '') {
      return { ok: false, reason: 'branch-exists', detail: branchName }
    }
  }

  if (state.detached) {
    const branchName = options.branch.trim()
    const created = await git(root, ['switch', '-c', branchName])
    if (created.failed) return { ok: false, reason: 'git-error', detail: clipText(created.err || created.out) }
    createdBranch = branchName
  }

  let commitPaths = paths
  if (options.stagedOnly === true) {
    // Commit only what the index already holds; unstaged changes stay behind.
    const cached = await git(root, ['diff', '--cached', '--name-only'])
    commitPaths = cached.out
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '')
    if (commitPaths.length === 0) return { ok: false, reason: 'nothing-staged' }
  }

  const generatedSubject = `${commitType(commitPaths)}: auto-commit ${commitPaths.length} file${commitPaths.length === 1 ? '' : 's'}`
  const listed = commitPaths.slice(0, 25).join('\n')
  const generatedBody = commitPaths.length > 25 ? `${listed}\n... and ${commitPaths.length - 25} more` : listed
  let subject = generatedSubject
  let body = generatedBody
  if (wantedMessage !== '') {
    const lines = wantedMessage.split('\n')
    subject = (lines.shift() ?? '').trim().slice(0, 200)
    if (subject === '') subject = generatedSubject
    body = lines.join('\n').trim()
  }

  if (options.stagedOnly !== true) {
    const staged = await git(root, ['add', '-A'])
    if (staged.failed) {
      return { ok: false, reason: 'git-error', detail: clipText(staged.err || staged.out) }
    }
  }

  const commitArgs = [...(Array.isArray(options.identity) ? options.identity : []), 'commit', '-m', subject]
  if (body !== '') commitArgs.push('-m', body)
  const committed = await git(root, commitArgs, 60_000)
  if (committed.failed) {
    const detail = clipText(committed.err || committed.out)
    if (/nothing to commit|no changes added to commit/i.test(detail)) {
      return { ok: false, reason: 'nothing-to-commit', detail }
    }
    return { ok: false, reason: 'git-error', detail }
  }

  const [shortResult, fullResult, branchResult] = await Promise.all([
    git(root, ['rev-parse', '--short', 'HEAD']),
    git(root, ['rev-parse', 'HEAD']),
    git(root, ['symbolic-ref', '--short', '-q', 'HEAD']),
  ])
  const branch = branchResult.failed ? createdBranch : branchResult.out.trim() || createdBranch
  const push = wantedPush
    ? await pushCommitted(root, branch, credentials, {
      token: options.token,
      forceWithLease: options.forceWithLease === true,
      followTags: options.followTags === true,
    })
    : { pushed: false, skipped: true }

  return {
    ok: true,
    committed: true,
    root,
    short: shortResult.out.trim(),
    hash: fullResult.out.trim(),
    subject,
    message: body === '' ? subject : `${subject}\n\n${body}`,
    files: commitPaths.length,
    branch,
    createdBranch,
    pushed: push.pushed === true,
    skipped: push.skipped === true,
    pushReason: push.pushReason ?? '',
    pushDetail: push.pushDetail ?? '',
    upstream: push.upstream ?? '',
    needsCredentials: push.needsCredentials === true,
  }
}

/** Username/password pair from a request body, or null when absent. */
function normaliseCredentials(options) {
  const password = typeof options.password === 'string' ? options.password : ''
  if (password === '') return null
  const username = typeof options.username === 'string' && options.username.trim() !== '' ? options.username.trim() : 'git'
  return { username, password }
}

/** Environment that makes network git fail fast instead of prompting. */
const NETWORK_ENV = Object.freeze({
  GIT_TERMINAL_PROMPT: '0',
  GIT_ASKPASS: 'echo',
  SSH_ASKPASS: 'echo',
  GCM_INTERACTIVE: 'never',
})

/** True when a failed push most likely only needs credentials. */
function isAuthFailure(detail) {
  return /could not read Username|terminal prompts disabled|Authentication failed|Invalid username or password|Permission denied \(publickey\)|Support for password authentication was removed|fatal: Authentication|403 Forbidden|401 Unauthorized/i.test(
    detail,
  )
}

/**
 * Write a throw-away askpass helper (plus the two answers it echoes) so a single
 * push can use a one-shot password. The secret reaches git through a helper
 * process and never through argv; the directory is deleted by the caller.
 *
 * Exported for the self-tests only; the plugin itself never calls it directly.
 */
export async function createAskpass(credentials) {
  // The pid keeps concurrent test processes (and parallel pushes) from counting
  // each other's helper directories.
  const dir = await mkdtemp(join(tmpdir(), `dsh-git-bar-askpass-${process.pid}-`))
  try {
    await writeFile(join(dir, 'username.txt'), credentials.username, 'utf8')
    await writeFile(join(dir, 'password.txt'), credentials.password, 'utf8')
    if (process.platform === 'win32') {
      const script = [
        '@echo off',
        'echo %~1 | findstr /I "username" >nul',
        'if errorlevel 1 (',
        '  type "%~dp0password.txt"',
        ') else (',
        '  type "%~dp0username.txt"',
        ')',
        '',
      ].join('\r\n')
      const path = join(dir, 'askpass.cmd')
      await writeFile(path, script, 'utf8')
      return { dir, path }
    }
    const path = join(dir, 'askpass.sh')
    await writeFile(
      path,
      ['#!/bin/sh', 'case "$1" in', '  *[Uu]sername*) cat "$(dirname "$0")/username.txt" ;;', '  *) cat "$(dirname "$0")/password.txt" ;;', 'esac', ''].join('\n'),
      'utf8',
    )
    await chmod(path, 0o755)
    return { dir, path }
  } catch (error) {
    await rmPath(dir, { recursive: true, force: true }).catch(() => {})
    throw error
  }
}

/** Where a push would go: the configured upstream, else origin/first remote. */
async function pushTarget(root, branch) {
  const upstreamResult = await git(root, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}'])
  const configured = upstreamResult.failed ? '' : upstreamResult.out.trim()
  if (configured !== '' && !configured.startsWith('-')) {
    return { upstream: configured, remote: '', branch, setTracking: false }
  }
  const remotes = await git(root, ['remote'])
  const names = remotes.failed
    ? []
    : remotes.out
        .split('\n')
        .map((value) => value.trim())
        .filter((value) => value !== '' && !value.startsWith('-'))
  if (names.length === 0) return { upstream: '', remote: '', branch, setTracking: false, reason: 'no-remote' }
  const remote = names.includes('origin') ? 'origin' : names[0]
  return { upstream: `${remote}/${branch}`, remote, branch, setTracking: true }
}

/** Read a JSON object body; an empty or broken body becomes `{}`. */
async function readPayload(req) {
  try {
    const raw = await readBody(req)
    const parsed = raw.trim() === '' ? {} : JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

/** Validate the `paths` array of a file-operation request against the repo. */
function requestPaths(root, payload, limit = 500) {
  const raw = Array.isArray(payload?.paths) ? payload.paths : []
  if (raw.length === 0 || raw.length > limit) return null
  const paths = []
  for (const entry of raw) {
    const safe = relativePath(entry, root)
    if (!safe || safe.startsWith('-')) return null
    if (!paths.includes(safe)) paths.push(safe)
  }
  return paths
}

/** Current status keyed by path, for validating file operations. */
async function statusByPath(root) {
  const result = await git(root, ['status', '--porcelain=v1', '-z', '-uall'])
  const files = parseStatus(result.out)
  return { files, map: new Map(files.map((file) => [file.path, file])) }
}

/** Stage the given paths (or everything with `all: true`). */
async function stagePaths(root, payload) {
  if (payload?.all === true) {
    const added = await git(root, ['add', '-A'])
    if (added.failed) return { ok: false, reason: 'git-error', detail: clipText(added.err || added.out) }
    const state = await statusByPath(root)
    return { ok: true, staged: state.files.filter((file) => file.staged).map((file) => file.path), all: true }
  }
  const paths = requestPaths(root, payload)
  if (!paths) return { ok: false, reason: 'missing-paths' }
  const added = await git(root, ['add', '--', ...paths])
  if (added.failed) return { ok: false, reason: 'git-error', detail: clipText(added.err || added.out) }
  return { ok: true, staged: paths }
}

/** Move the given paths back out of the index. */
async function unstagePaths(root, payload) {
  if (payload?.all === true) {
    const reset = await git(root, ['reset', '-q', 'HEAD', '--', '.'])
    if (reset.failed) return { ok: false, reason: 'git-error', detail: clipText(reset.err || reset.out) }
    return { ok: true, unstaged: [], all: true }
  }
  const paths = requestPaths(root, payload)
  if (!paths) return { ok: false, reason: 'missing-paths' }
  const reset = await git(root, ['restore', '--staged', '--', ...paths])
  if (reset.failed) return { ok: false, reason: 'git-error', detail: clipText(reset.err || reset.out) }
  return { ok: true, unstaged: paths }
}

/**
 * Throw away working-tree changes of tracked paths (restores both index and
 * worktree from HEAD, so an added-then-edited file goes back to its committed
 * content). Untracked files are refused here — they need `clean`, which the
 * client only offers after its own confirmation.
 */
async function discardPaths(root, payload) {
  const paths = requestPaths(root, payload)
  if (!paths) return { ok: false, reason: 'missing-paths' }
  const state = await statusByPath(root)
  const untracked = paths.filter((path) => state.map.get(path)?.untracked)
  if (untracked.length > 0) {
    return { ok: false, reason: 'untracked-needs-clean', detail: clipText(untracked.join(', ')) }
  }
  const conflicted = paths.filter((path) => state.map.get(path)?.conflicted)
  if (conflicted.length > 0) {
    return { ok: false, reason: 'conflicted-needs-resolve', detail: clipText(conflicted.join(', ')) }
  }
  const restored = await git(root, ['restore', '--source=HEAD', '--staged', '--worktree', '--', ...paths])
  if (restored.failed) {
    return { ok: false, reason: 'git-error', detail: clipText(restored.err || restored.out) }
  }
  return { ok: true, discarded: paths }
}

/** Delete untracked paths from disk (git clean, files only). */
async function cleanPaths(root, payload) {
  const paths = requestPaths(root, payload)
  if (!paths) return { ok: false, reason: 'missing-paths' }
  const state = await statusByPath(root)
  const tracked = paths.filter((path) => !state.map.get(path)?.untracked)
  if (tracked.length > 0) {
    return { ok: false, reason: 'tracked-needs-discard', detail: clipText(tracked.join(', ')) }
  }
  const cleaned = await git(root, ['clean', '-f', '--', ...paths])
  if (cleaned.failed) return { ok: false, reason: 'git-error', detail: clipText(cleaned.err || cleaned.out) }
  return { ok: true, cleaned: paths }
}

/** Resolve conflicted paths by taking one side wholesale. */
async function resolvePaths(root, payload) {
  const side = payload?.side === 'ours' ? 'ours' : payload?.side === 'theirs' ? 'theirs' : ''
  if (side === '') return { ok: false, reason: 'missing-side' }
  const paths = requestPaths(root, payload)
  if (!paths) return { ok: false, reason: 'missing-paths' }
  const state = await statusByPath(root)
  const notConflicted = paths.filter((path) => !state.map.get(path)?.conflicted)
  if (notConflicted.length > 0) {
    return { ok: false, reason: 'not-conflicted', detail: clipText(notConflicted.join(', ')) }
  }
  const checkout = await git(root, ['checkout', `--${side}`, '--', ...paths])
  if (checkout.failed) {
    return { ok: false, reason: 'git-error', detail: clipText(checkout.err || checkout.out) }
  }
  const added = await git(root, ['add', '--', ...paths])
  if (added.failed) return { ok: false, reason: 'git-error', detail: clipText(added.err || added.out) }
  return { ok: true, resolved: paths, side }
}

/** Undo the last commit, keeping its changes staged (`reset --soft`). */
async function undoCommit(root) {
  const previous = await git(root, ['rev-parse', '--verify', '--quiet', 'HEAD~1'])
  if (previous.failed || previous.out.trim() === '') {
    return { ok: false, reason: 'no-previous-commit' }
  }
  const subject = await git(root, ['log', '-1', '--pretty=%s'])
  const reset = await git(root, ['reset', '--soft', 'HEAD~1'])
  if (reset.failed) return { ok: false, reason: 'git-error', detail: clipText(reset.err || reset.out) }
  const head = await git(root, ['rev-parse', '--short', 'HEAD'])
  return { ok: true, undone: clipText(subject.out.trim(), 200), short: head.out.trim() }
}

/** Why a push was refused, from git's own message. Pure so tests can cover it. */
export function classifyPushFailure(detail) {
  const text = String(detail ?? '')
  if (/refusing to allow an OAuth App|workflow scope|create or update workflow/i.test(text)) return 'workflow-scope'
  if (/non-fast-forward|fetch first|! \[rejected\]/i.test(text)) return 'out-of-date'
  return 'push-failed'
}

/**
 * Push a branch. Never force-pushes. Without credentials git is told to fail
 * instead of prompting; with a one-shot password a temporary askpass helper
 * answers the prompt, and the directory is removed before returning.
 */
async function pushCommitted(root, branch, credentials = null, options = {}) {
  const target = await pushTarget(root, branch)
  if (target.reason === 'no-remote') {
    return { pushed: false, pushReason: 'no-remote', pushDetail: 'no git remote is configured' }
  }
  const token = typeof options.token === 'string' ? options.token : ''
  const effective = credentials ?? (token !== '' ? { username: 'x-access-token', password: token } : null)
  const transport = token === '' ? [] : await githubTransportArgs(root, target)
  const attempts = gitTransportAttempts(await detectProxy())
  const extra = []
  if (options.forceWithLease === true) extra.push('--force-with-lease')
  if (options.followTags === true) extra.push('--follow-tags')
  const pushArgs = target.setTracking
    ? ['push', '--set-upstream', ...extra, target.remote, branch]
    : ['push', ...extra]

  let helper = null
  try {
    if (effective) {
      helper = await createAskpass(effective)
    }
    const env = helper
      ? {
          ...sanitizeGitEnv(),
          ...NETWORK_ENV,
          GIT_TERMINAL_PROMPT: '0',
          GIT_ASKPASS: helper.path,
          GCM_INTERACTIVE: 'never',
          SSH_ASKPASS: helper.path,
          SSH_ASKPASS_REQUIRE: 'force',
        }
      : { ...sanitizeGitEnv(), ...NETWORK_ENV }
    let pushed = null
    let lastDetail = ''
    for (const attempt of attempts) {
      pushed = await git(root, [...attempt, ...transport, ...pushArgs], 120_000, env)
      if (!pushed.failed) break
      lastDetail = clipText(pushed.err || pushed.out)
      // Retry only when the transport itself looks broken; auth/ref conflicts are final.
      if (!isTransportFailure(lastDetail) || attempt === attempts[attempts.length - 1]) break
    }
    if (pushed && pushed.failed) {
      const detail = lastDetail
      return {
        pushed: false,
        pushReason: classifyPushFailure(detail),
        pushDetail: detail,
        upstream: target.upstream,
        needsCredentials: effective === null && isAuthFailure(detail),
      }
    }
    return { pushed: true, upstream: target.upstream, needsCredentials: false }
  } catch (error) {
    return {
      pushed: false,
      pushReason: 'push-failed',
      pushDetail: clipText(error && error.message ? error.message : error),
      upstream: target.upstream,
    }
  } finally {
    if (helper) await rmPath(helper.dir, { recursive: true, force: true }).catch(() => {})
  }
}

// ─────────────────────────────── GitHub ───────────────────────────────
/**
 * GitHub support inside the Host half.
 *
 * Three jobs: keep a user token (DSH credential store first, an owner-only file
 * as fallback), answer the profile and repository questions the browser half
 * needs, and make the existing commit/push paths run as that account. The token
 * never reaches the browser, argv, the repository config or a log line: it
 * travels through a throw-away askpass helper (deleted before returning) and
 * through an `Authorization` header only.
 */
const GITHUB_API = 'https://api.github.com'
const GITHUB_WEB = 'https://github.com'
const GITHUB_USER_AGENT = 'dsh-git-bar'
/**
 * Scopes the browser sign-in asks for. `workflow` is included because a push
 * that touches `.github/workflows/*` is refused by GitHub without it, and this
 * plugin is used to push exactly those files.
 */
const GITHUB_DEVICE_SCOPE = 'repo read:user workflow read:org'
const GITHUB_TOKEN_KEY = 'dsh-git-bar/github-token'
const GITHUB_TIMEOUT_MS = 20_000
const GITHUB_DEVICE_TTL_MS = 15 * 60_000
const GITHUB_REPO_LIMIT = 100
const GITHUB_CLONE_TIMEOUT_MS = 300_000
/**
 * Client id of the OAuth App this project ships for device-flow sign-in.
 *
 * A device-flow client id is public by design: the flow exchanges it for a
 * user code and never uses a client secret, so baking one into a distributed
 * plugin is how every desktop tool offers "sign in with GitHub". Users can
 * still point the plugin at their own OAuth App through `deviceClientId`.
 * Keep this empty until the project-owned app exists; `missing-client-id`
 * then tells the panel to explain the two options instead of failing silently.
 */
const DEFAULT_DEVICE_CLIENT_ID = 'Ov23liMkw1wzdh9gZdHU'
/** Host-held device-flow attempts, keyed by an opaque id handed to the browser. */
const deviceFlows = new Map()

/**
 * Which OAuth App a device-flow attempt uses. Pure so the self-tests can cover
 * the whole priority chain without rewriting the shipped constant.
 * @param configClientId - the profile's own app from `github.json`
 * @param envClientId - the operator/test override
 * @param shippedClientId - the app baked into this release
 * @returns the client id, or '' when no app is available at all
 */
export function resolveDeviceClientId(configClientId, envClientId, shippedClientId = DEFAULT_DEVICE_CLIENT_ID) {
  const own = typeof configClientId === 'string' ? configClientId.trim() : ''
  if (own !== '') return own
  const env = typeof envClientId === 'string' ? envClientId.trim() : ''
  if (env !== '') return env
  return typeof shippedClientId === 'string' ? shippedClientId.trim() : ''
}

/** The client id a device-flow attempt uses: the profile's own app, else the shipped one. */
function effectiveDeviceClientId(config) {
  return resolveDeviceClientId(config && config.deviceClientId, process.env.DSH_GIT_BAR_OAUTH_CLIENT_ID)
}

/** Directory this plugin owns for its own small state files. */
function githubDataDir() {
  const override = process.env.DSH_GIT_BAR_DATA_DIR
  if (typeof override === 'string' && override.trim() !== '') return override.trim()
  const profile = process.env.DSH_PROFILE_DIR
  if (typeof profile === 'string' && profile.trim() !== '') return join(profile.trim(), 'data', 'dsh-git-bar')
  return join(homedir(), '.dsh-git-bar')
}

/**
 * Client diagnostics channel: the browser half posts one JSON blob when the
 * clone panel opens, so a rendering problem can be inspected from disk instead
 * of guessed at. Capped so a runaway client cannot fill the disk.
 */
const CLIENT_LOG_MAX_BYTES = 256 * 1024

async function appendClientLog(entry) {
  const dir = githubDataDir()
  await mkdir(dir, { recursive: true, mode: 0o700 }).catch(() => {})
  const file = join(dir, 'client-log.jsonl')
  const line = `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`
  const existing = await readFile(file, 'utf8').catch(() => '')
  const next = existing.length + line.length > CLIENT_LOG_MAX_BYTES ? line : existing + line
  await writeFile(file, next, { encoding: 'utf8', mode: 0o600 })
  return file
}

async function readClientLog() {
  const file = join(githubDataDir(), 'client-log.jsonl')
  const text = await readFile(file, 'utf8').catch(() => '')
  const lines = text.trim() === '' ? [] : text.trim().split('\n').slice(-20)
  return { ok: true, file, entries: lines.map((line) => { try { return JSON.parse(line) } catch { return { raw: line } } }) }
}

/** Settings the browser half may read and patch. */
function githubDefaultConfig() {
  return {
    cloneRoot: join(homedir(), 'dsh-workspaces'),
    deviceClientId: '',
    useGithubIdentity: true,
    /** Which panel the single sidebar entry opens: the GitHub account page or the local scan. */
    uiMode: 'github',
    /** Extra roots the local repository scan walks. */
    localScanRoots: [],
    /** Local repositories pinned to the top of the local panel (absolute paths). */
    localFavorites: [],
  }
}

function normaliseGithubConfig(raw) {
  const config = githubDefaultConfig()
  if (!raw || typeof raw !== 'object') return config
  if (typeof raw.cloneRoot === 'string' && raw.cloneRoot.trim() !== '') config.cloneRoot = normaliseCloneRoot(raw.cloneRoot, config.cloneRoot)
  if (typeof raw.deviceClientId === 'string') config.deviceClientId = raw.deviceClientId.trim()
  if (typeof raw.useGithubIdentity === 'boolean') config.useGithubIdentity = raw.useGithubIdentity
  if (raw.uiMode === 'local' || raw.uiMode === 'github') config.uiMode = raw.uiMode
  if (Array.isArray(raw.localScanRoots)) {
    config.localScanRoots = raw.localScanRoots
      .filter((value) => typeof value === 'string' && value.trim() !== '')
      .map((value) => value.trim())
      .slice(0, 12)
  }
  if (Array.isArray(raw.localFavorites)) {
    config.localFavorites = raw.localFavorites
      .filter((value) => typeof value === 'string' && value.trim() !== '')
      .map((value) => value.trim())
      .slice(0, 200)
  }
  return config
}

async function readGithubConfig() {
  try {
    return normaliseGithubConfig(JSON.parse(await readFile(join(githubDataDir(), 'github.json'), 'utf8')))
  } catch {
    return normaliseGithubConfig(null)
  }
}

async function writeGithubConfig(patch) {
  const current = await readGithubConfig()
  const next = normaliseGithubConfig({ ...current, ...(patch && typeof patch === 'object' ? patch : {}) })
  if (next.deviceClientId !== '' && !/^[A-Za-z0-9_-]{8,80}$/.test(next.deviceClientId)) {
    throw new Error('deviceClientId must look like a GitHub OAuth App client id')
  }
  if (patch && typeof patch.cloneRoot === 'string' && patch.cloneRoot.trim() !== '') {
    // Reject an unusable root at save time instead of failing a later clone
    // with a raw EPERM/EACCES: the panel can then explain what is allowed.
    const state = await inspectCloneRoot(next.cloneRoot)
    if (!state.ok) {
      const labels = {
        'root-unwritable': 'clone root is not writable',
        'root-not-directory': 'clone root is not a directory',
        'invalid-root': 'clone root is not a valid local path',
      }
      throw new Error(`${labels[state.reason] || 'clone root is unusable'}: ${state.detail || next.cloneRoot}`)
    }
  }
  await mkdir(githubDataDir(), { recursive: true })
  await writeFile(join(githubDataDir(), 'github.json'), `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  return next
}

/** The Node fetch captured before anything could replace it (the self-tests do). */
const nodeFetch = typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null
let electronFetchPromise = null

/**
 * fetch that honours the desktop app's network stack.
 *
 * Node's fetch dials directly: behind a system proxy (the common Windows setup,
 * and the only way to reach `github.com` on many networks) every request times
 * out. Electron's `net.fetch` runs on Chromium's stack, which reads the system
 * proxy settings, so the Host half prefers it and falls back to Node fetch when
 * the module or the API is unavailable (CLI runs, tests).
 */
function electronFetch() {
  if (electronFetchPromise) return electronFetchPromise
  electronFetchPromise = (async () => {
    try {
      const mod = await import('electron')
      const net = (mod && mod.net) ?? (mod && mod.default && mod.default.net)
      if (net && typeof net.fetch === 'function') return (url, init) => net.fetch(url, init)
    } catch {
      // Not running inside Electron, or `net` is not exposed: use Node fetch.
    }
    return null
  })()
  return electronFetchPromise
}

/** One HTTP call for the GitHub integration, proxy-aware and abortable. */
async function githubFetch(url, init) {
  // A replaced global fetch means a test harness owns the network.
  if (typeof globalThis.fetch === 'function' && globalThis.fetch !== nodeFetch) return globalThis.fetch(url, init)
  const viaElectron = await electronFetch()
  if (viaElectron) return viaElectron(url, init)
  if (nodeFetch) return nodeFetch(url, init)
  throw new Error('no fetch implementation is available')
}
function credentialsService(ctx) {
  try {
    return ctx.get('credentials')
  } catch {
    return undefined
  }
}

/**
 * The stored grant: `{ token, tokenKind, account, scopes, connectedAt }`.
 * The credential store keeps it as a `grant` record; without that service the
 * same document lives in an owner-only file inside this plugin's data dir.
 */
async function readGithubGrant(ctx) {
  const store = credentialsService(ctx)
  if (store && typeof store.readRecord === 'function') {
    try {
      const record = await store.readRecord(GITHUB_TOKEN_KEY)
      const payload = record && record.kind === 'grant' ? record.payload : null
      if (payload && typeof payload.token === 'string' && payload.token !== '') return payload
      return null
    } catch {
      // Fall through to the file store rather than reporting "signed out" on a
      // store hiccup that a working fallback can cover.
    }
  }
  try {
    const parsed = JSON.parse(await readFile(join(githubDataDir(), 'github-token.json'), 'utf8'))
    return parsed && typeof parsed.token === 'string' && parsed.token !== '' ? parsed : null
  } catch {
    return null
  }
}

let githubAuthGeneration = 0
let githubRefreshInflight = null

async function writeGithubGrant(ctx, payload, fromRefresh = false) {
  githubAuthGeneration += 1
  if (!fromRefresh) githubRefreshInflight = null
  const store = credentialsService(ctx)
  if (store && typeof store.modifyRecord === 'function') {
    await store.modifyRecord(GITHUB_TOKEN_KEY, () => ({ kind: 'grant', payload }))
    return
  }
  await mkdir(githubDataDir(), { recursive: true })
  const file = join(githubDataDir(), 'github-token.json')
  await writeFile(file, `${JSON.stringify(payload, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  await chmod(file, 0o600).catch(() => {})
}

async function clearGithubGrant(ctx) {
  githubAuthGeneration += 1
  githubRefreshInflight = null
  const store = credentialsService(ctx)
  if (store && typeof store.deleteRecord === 'function') {
    try {
      await store.deleteRecord(GITHUB_TOKEN_KEY)
    } catch {
      // A store that cannot delete still gets the file fallback removed.
    }
  }
  await rmPath(join(githubDataDir(), 'github-token.json'), { force: true }).catch(() => {})
}

/** Plain string field from an untrusted API object. */
function asText(value) {
  return typeof value === 'string' ? value : ''
}

/** Trim a GitHub user document down to what the browser half may see. */
function githubAccountOf(user) {
  if (!user || typeof user !== 'object') return null
  const login = asText(user.login)
  if (login === '') return null
  const id = Number(user.id)
  return {
    login,
    name: asText(user.name),
    id: Number.isFinite(id) ? id : 0,
    avatarUrl: asText(user.avatar_url),
    htmlUrl: asText(user.html_url),
    email: asText(user.email),
  }
}

/**
 * `-c` arguments that make a plugin-created commit author *and* committer the
 * signed-in account, using the address GitHub keeps stable across account
 * renames. Empty when no account is known.
 */
export function githubIdentityArgs(account) {
  if (!account || typeof account.login !== 'string' || account.login === '') return []
  const login = account.login.replace(/[<>\s]/g, '')
  const name = (typeof account.name === 'string' && account.name.trim() !== '' ? account.name : login)
    .replace(/[<>\n]/g, '')
    .trim()
  const email = account.id > 0 ? `${account.id}+${login}@users.noreply.github.com` : `${login}@users.noreply.github.com`
  return ['-c', `user.name=${name === '' ? login : name}`, '-c', `user.email=${email}`]
}

/** GitHub URL shapes that still name an owner and a repository. */
const GITHUB_URL_PATTERNS = [
  /^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/i,
  /^git@github\.com:([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/i,
  /^ssh:\/\/git@github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/i,
]

/**
 * Accept `owner/name`, `github.com/owner/name`, a GitHub URL (https, `git@`,
 * `ssh://`), or any other concrete git URL. GitHub shapes keep owner and name so
 * the target folder and metadata stay meaningful; everything else is passed
 * through untouched, which lets users clone a repository they do not own.
 */
export function parseGithubRepo(spec) {
  const text = String(spec ?? '').trim()
  if (text === '') return null
  for (const pattern of GITHUB_URL_PATTERNS) {
    const found = text.match(pattern)
    if (found) return { kind: 'github', owner: found[1], name: found[2] }
  }
  if (/^(?:file:|git@|ssh:|git:|https?:|[A-Za-z]:[\\/]|\/)/.test(text)) return { kind: 'url', url: text }
  const match = text.replace(/^github\.com\//i, '').match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/)
  if (!match) return null
  const owner = match[1]
  const name = match[2]
  if (owner === '.' || name === '.' || name === '..') return null
  return { kind: 'github', owner, name }
}

/** Target folder name for a parsed repository spec: the bare repository name. */
export function cloneFolderFor(parsed) {
  if (parsed.kind === 'github') return sanitizeCloneFolder(parsed.name) || 'repository'
  const tail = String(parsed.url).replace(/[/\\]+$/, '').replace(/\.git$/, '')
  const base = tail.split(/[/:]/).filter(Boolean).pop() ?? ''
  return sanitizeCloneFolder(base) || 'repository'
}

/** A folder name the filesystem accepts, or '' when nothing usable is left. */
export function sanitizeCloneFolder(raw) {
  const text = String(raw ?? '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/^\.+/, '')
    .replace(/\.+$/, '')
    .trim()
  if (text === '' || text === '.' || text === '..') return ''
  return text.slice(0, 80)
}

/** First free `<base>`, `<base>-2`, `<base>-3`, … under `root`. */
async function uniqueCloneFolder(root, base) {
  const start = sanitizeCloneFolder(base) || 'repository'
  for (let attempt = 1; attempt <= 99; attempt += 1) {
    const name = attempt === 1 ? start : `${start}-${attempt}`
    const listing = await readdir(join(root, name)).catch(() => null)
    if (listing === null || listing.length === 0) return name
  }
  return `${start}-${Date.now().toString(36)}`
}

/**
 * Absolute clone root: the request's, else the profile's, else the default.
 * The user may name a drive root (`E:\`) or even just `E:`; both mean the same
 * parent directory, so normalise before anything touches the filesystem.
 */
export function normaliseCloneRoot(raw, fallback = join(homedir(), 'dsh-workspaces')) {
  let text = String(raw ?? '').trim()
  if (text.length >= 2) {
    const first = text.charAt(0)
    const last = text.charAt(text.length - 1)
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) text = text.slice(1, -1).trim()
  }
  if (text === '') text = String(fallback ?? '').trim()
  if (text === '') text = join(homedir(), 'dsh-workspaces')
  // Windows: "E:" is drive-relative ("current directory on E:"), never what the
  // user means here — they mean the drive root.
  if (/^[A-Za-z]:$/.test(text)) text += '\\'
  if (text === '~') return homedir()
  if (text.startsWith('~/') || text.startsWith('~\\')) return join(homedir(), text.slice(2))
  return isAbsolute(text) ? resolvePath(text) : join(homedir(), text)
}

function cloneRootFor(payload, config) {
  const requested =
    typeof payload.root === 'string' && payload.root.trim() !== '' ? payload.root : config.cloneRoot
  return normaliseCloneRoot(requested, config.cloneRoot)
}

/**
 * Read-only check of where a clone would go. It never creates anything, so the
 * preview can call it before the user confirms. A root that does not exist yet
 * is fine when its nearest existing ancestor is a writable directory; an
 * existing root must itself be a directory. This is also what makes drive
 * roots (`E:\`) legal: the earlier code called `mkdir` on them unconditionally
 * and Windows answers EPERM even though the drive exists.
 */
export async function inspectCloneRoot(root) {
  const target = normaliseCloneRoot(root, '')
  if (target === '') return { ok: false, reason: 'invalid-root', detail: String(root ?? '') }
  let current = target
  for (let depth = 0; depth < 64; depth += 1) {
    let info = null
    try {
      info = await stat(current)
    } catch (error) {
      if (!error || error.code !== 'ENOENT') {
        return { ok: false, reason: 'root-unwritable', detail: `${current}: ${(error && (error.code || error.message)) || 'stat failed'}` }
      }
    }
    if (info !== null) {
      if (typeof info.isDirectory === 'function' && !info.isDirectory()) {
        return { ok: false, reason: 'root-not-directory', detail: current }
      }
      const writable = await access(current, fsConstants.W_OK).then(() => true, () => false)
      if (!writable) return { ok: false, reason: 'root-unwritable', detail: current }
      return { ok: true, exists: current === target, existing: current }
    }
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  return { ok: false, reason: 'invalid-root', detail: target }
}

/**
 * Make sure the clone root exists before git writes into it. Existing
 * directories are used as-is (never `mkdir`-ed — see {@link inspectCloneRoot});
 * only a missing root is created, recursively.
 */
export async function prepareCloneRoot(root) {
  const target = normaliseCloneRoot(root, '')
  const inspection = await inspectCloneRoot(target)
  if (!inspection.ok) return inspection
  if (inspection.exists) return { ok: true, created: false, root: target }
  try {
    await mkdir(target, { recursive: true })
  } catch (error) {
    return {
      ok: false,
      reason: 'root-unwritable',
      detail: `${target}: ${(error && (error.code || error.message)) || 'mkdir failed'}`,
    }
  }
  return { ok: true, created: true, root: target }
}

/**
 * Where a clone would land, without cloning. The panel shows this before the
 * user confirms: the folder name is editable, so a requested one wins, and an
 * occupied destination gets a free `-2` suffix instead of failing the preview.
 */
async function githubClonePreview(ctx, payload = {}) {
  const parsed = parseGithubRepo(payload.repo)
  if (!parsed) return { ok: false, reason: 'bad-repo' }
  const config = await readGithubConfig()
  const root = cloneRootFor(payload, config)
  const rootState = await inspectCloneRoot(root)
  if (!rootState.ok) return { ok: false, reason: rootState.reason, detail: rootState.detail }
  const requested = sanitizeCloneFolder(payload.folder)
  const suggested = cloneFolderFor(parsed)
  const folder = requested !== '' ? requested : await uniqueCloneFolder(root, suggested)
  const target = join(root, folder)
  const existing = await readdir(target).catch(() => null)
  const access = await githubAccessToken(ctx)
  return {
    ok: true,
    repo: parsed.kind === 'github' ? `${parsed.owner}/${parsed.name}` : parsed.url,
    kind: parsed.kind,
    root,
    rootExists: rootState.exists,
    folder,
    suggested,
    folderIsCustom: requested !== '',
    path: target,
    exists: existing !== null && existing.length > 0,
    signedIn: Boolean(access.token),
  }
}

/** One GitHub REST call; failures become `{ ok: false, reason }` rather than throwing. */
async function githubRequest(path, options = {}) {
  const headers = {
    accept: 'application/vnd.github+json',
    'user-agent': 'dsh-git-bar',
    'x-github-api-version': '2022-11-28',
  }
  if (typeof options.token === 'string' && options.token !== '') headers.authorization = `Bearer ${options.token}`
  const init = { method: options.method ?? 'GET', headers, signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS) }
  if (options.body !== undefined) {
    headers['content-type'] = 'application/json'
    init.body = JSON.stringify(options.body)
  }
  let response
  try {
    response = await githubFetch(`${GITHUB_API}${path}`, init)
  } catch (error) {
    return { ok: false, reason: 'network', detail: clipText(error && error.message ? error.message : error) }
  }
  const scopes = (response.headers.get('x-oauth-scopes') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value !== '')
  // Expiring personal access tokens report their deadline through this header.
  const tokenExpiration = response.headers.get('github-authentication-token-expiration') ?? ''
  let text = ''
  try {
    text = await response.text()
  } catch (error) {
    return {
      ok: false,
      reason: 'network',
      status: response.status,
      detail: clipText(error && error.message ? error.message : error),
    }
  }
  let data = null
  let parsed = false
  if (text !== '') {
    try {
      data = JSON.parse(text)
      parsed = true
    } catch {
      data = null
    }
  }
  if (!response.ok) {
    const remaining = response.headers.get('x-ratelimit-remaining') ?? ''
    const retryAfter = response.headers.get('retry-after') ?? ''
    const resetAt = response.headers.get('x-ratelimit-reset') ?? ''
    const message = (data && data.message) ?? text
    const rateLimited =
      response.status === 429
      || (response.status === 403 && (remaining === '0' || /rate limit|secondary rate/i.test(String(message))))
    const reason = rateLimited
      ? 'rate-limit'
      : response.status === 401
        ? 'bad-credentials'
        : response.status === 404
          ? 'not-found'
          : response.status === 403
            ? 'forbidden'
            : 'http-error'
    return {
      ok: false,
      reason,
      status: response.status,
      detail: clipText(message),
      scopes,
      retryAfter,
      rateLimitRemaining: remaining,
      rateLimitReset: resetAt,
    }
  }
  if (text !== '' && !parsed) {
    return { ok: false, reason: 'bad-response', status: response.status, detail: clipText(text), scopes, tokenExpiration }
  }
  return { ok: true, data, scopes, tokenExpiration }
}

/** Whether a stored grant is close enough to its deadline to refresh first. */
function githubGrantExpiring(grant) {
  if (!grant || typeof grant.expiresAt !== 'number' || !Number.isFinite(grant.expiresAt)) return false
  return grant.expiresAt - Date.now() < 60_000
}

/**
 * Trade a stored refresh token for a fresh access token. GitHub rotates the
 * refresh token on every use, so the new pair replaces the whole grant.
 */
async function githubRefreshGrant(ctx, grant) {
  const generation = githubAuthGeneration
  const config = await readGithubConfig()
  const clientId = effectiveDeviceClientId(config)
  if (!grant || typeof grant.refreshToken !== 'string' || grant.refreshToken === '' || clientId === '') {
    return { ok: false, reason: 'reauth-required' }
  }
  let response
  try {
    response = await githubFetch(`${GITHUB_WEB}/login/oauth/access_token`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: 'refresh_token',
        refresh_token: grant.refreshToken,
      }).toString(),
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    })
  } catch (error) {
    return { ok: false, reason: 'network', detail: clipText(error && error.message ? error.message : error) }
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || !data || typeof data.access_token !== 'string' || data.access_token === '') {
    return { ok: false, reason: 'reauth-required', detail: clipText((data && data.error_description) ?? `HTTP ${response.status}`) }
  }
  const next = {
    ...grant,
    token: data.access_token,
    tokenKind: 'device',
    refreshToken: typeof data.refresh_token === 'string' && data.refresh_token !== '' ? data.refresh_token : grant.refreshToken,
    expiresAt: Number.isFinite(Number(data.expires_in)) ? Date.now() + Number(data.expires_in) * 1000 : grant.expiresAt,
    scopes: data.scope ? String(data.scope).split(',').map((value) => value.trim()).filter(Boolean) : grant.scopes,
    refreshedAt: Date.now(),
  }
  // A logout/login that happened while the refresh request was in flight wins;
  // never write the rotated grant back over the newer auth state.
  if (generation !== githubAuthGeneration) return { ok: false, reason: 'reauth-required' }
  await writeGithubGrant(ctx, next, true)
  // writeGithubGrant bumps the generation by exactly one for our own write. Any
  // further change means a logout/login raced with us; drop our grant if it is
  // still the stored one (never delete a newer login's token).
  if (githubAuthGeneration !== generation + 1) {
    try {
      const current = await readGithubGrant(ctx)
      if (current && current.token === next.token) await clearGithubGrant(ctx)
    } catch {
      /* best effort */
    }
    return { ok: false, reason: 'reauth-required' }
  }
  await cleanupGithubEnvToken()
  // A rotated token invalidates the mounted MCP Authorization header.
  githubMcpRuntime.token = ''
  return { ok: true, grant: next }
}

/**
 * The access token for one API call, refreshed when the grant is near its
 * deadline. Concurrent callers share one refresh because GitHub rotates the
 * refresh token on every use. The shared task is installed synchronously
 * before any further await so two cold callers cannot both start a refresh.
 */
async function githubAccessToken(ctx) {
  const grant = await readGithubGrant(ctx)
  if (!grant) return { reason: 'not-signed-in' }
  if (!githubGrantExpiring(grant)) return { grant, token: grant.token }
  if (!githubRefreshInflight) {
    const expectedToken = grant.token
    const task = (async () => {
      // Another process may have rotated the grant while our read resolved.
      const latest = await readGithubGrant(ctx)
      if (!latest) return { ok: false, reason: 'not-signed-in' }
      if (latest.token && latest.token !== expectedToken && !githubGrantExpiring(latest)) {
        return { ok: true, grant: latest }
      }
      return githubRefreshGrant(ctx, latest)
    })()
    githubRefreshInflight = task
    task.finally(function () {
      if (githubRefreshInflight === task) githubRefreshInflight = null
    }).catch(function () {
      /* handled by awaiting callers */
    })
  }
  const shared = githubRefreshInflight
  const refreshed = await shared
  if (!refreshed || !refreshed.ok) {
    return { reason: (refreshed && refreshed.reason) || 'reauth-required', detail: (refreshed && refreshed.detail) || '' }
  }
  return { grant: refreshed.grant, token: refreshed.grant.token }
}

/**
 * Environment name the shipped MCP row reads. The row itself stays disabled
 * until the variable exists, so a signed-out profile never tries to connect.
 */
const GITHUB_MCP_ENV = 'DSH_GIT_BAR_GITHUB_TOKEN'

/** GitHub's remote MCP endpoint (Streamable HTTP). */
const GITHUB_MCP_URL = 'https://api.githubcopilot.com/mcp/'

/**
 * The MCP client mounted by this plugin at runtime. Its presence — not an
 * environment variable — is what the panel reports, so a freshly installed
 * profile gets GitHub tools without any manual setup.
 */
const githubMcpRuntime = { fiber: null, token: '' }

/** What the browser half may know about MCP availability. */
function githubMcpStatus() {
  const fromEnv = Boolean(process.env[GITHUB_MCP_ENV])
  return {
    configured: githubMcpRuntime.fiber !== null || fromEnv,
    source: githubMcpRuntime.fiber !== null ? 'runtime' : fromEnv ? 'env' : 'none',
    envName: GITHUB_MCP_ENV,
  }
}

/** Tear the runtime MCP client down; safe to call when nothing is mounted. */
function disposeGithubMcp() {
  const fiber = githubMcpRuntime.fiber
  githubMcpRuntime.fiber = null
  githubMcpRuntime.token = ''
  if (!fiber) return
  try {
    if (typeof fiber.dispose === 'function') fiber.dispose()
  } catch {
    /* disposal is best effort */
  }
}

/**
 * GitHub CLI bridge.
 *
 * The change-request panel (`@deepseek-ai/dsh-experimental-forge-github`) reads
 * pull requests through `gh` on the host, while this plugin keeps its own OAuth
 * grant. Without a bridge the two sign-ins are unrelated: this plugin is signed
 * in and the panel still reports "not signed in". These helpers locate `gh`,
 * report what it knows, and hand it this plugin's token over stdin — never
 * argv, a file this plugin owns, or a log line — so one sign-in serves both.
 */
const GITHUB_HOST = 'github.com'
const GITHUB_CLI_CACHE_MS = 15_000
const githubCliCache = { at: 0, value: null }
/** Variables that would make `gh` ignore its own credential store. */
const GITHUB_CLI_SECRET_ENV = ['GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN']

/** Environment for one `gh` run: non-interactive, colourless, no inherited token. */
function githubCliEnv() {
  const env = sanitizeGitEnv()
  for (const key of GITHUB_CLI_SECRET_ENV) delete env[key]
  return { ...env, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1', GH_PAGER: '', NO_COLOR: '1', CLICOLOR: '0' }
}

/** Where `gh` keeps its own credentials, for the diagnostics line. */
function githubCliConfigDir() {
  const explicit = process.env.GH_CONFIG_DIR
  if (typeof explicit === 'string' && explicit.trim() !== '') return explicit.trim()
  const xdg = process.env.XDG_CONFIG_HOME
  if (process.platform === 'win32') return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'GitHub CLI')
  if (typeof xdg === 'string' && xdg.trim() !== '') return join(xdg.trim(), 'gh')
  return join(homedir(), '.config', 'gh')
}

/**
 * Run one `gh` invocation without a shell. `input` is written to stdin and then
 * closed, which is how `gh auth login --with-token` consumes a token.
 */
function runGithubCli(executable, args, input = null, timeoutMs = 10_000) {
  return new Promise((done) => {
    let child = null
    try {
      child = spawn(executable, args, {
        env: githubCliEnv(),
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      })
    } catch (error) {
      done({ code: -1, failed: true, timedOut: false, out: '', err: String(error && error.message ? error.message : error) })
      return
    }
    let out = ''
    let err = ''
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      done(value)
    }
    const timer = setTimeout(() => {
      try {
        child.kill()
      } catch {
        /* the process may already be gone */
      }
      finish({ code: -1, failed: true, timedOut: true, out, err })
    }, timeoutMs)
    if (child.stdout) {
      child.stdout.setEncoding('utf8')
      child.stdout.on('data', (chunk) => {
        out += chunk
      })
    }
    if (child.stderr) {
      child.stderr.setEncoding('utf8')
      child.stderr.on('data', (chunk) => {
        err += chunk
      })
    }
    child.on('error', (error) => finish({ code: -1, failed: true, timedOut: false, out, err: String(error && error.message ? error.message : error) }))
    child.on('close', (code) => finish({ code: typeof code === 'number' ? code : -1, failed: code !== 0, timedOut: false, out, err }))
    if (child.stdin) {
      child.stdin.on('error', () => {})
      child.stdin.end(input === null ? '' : input)
    }
  })
}

/**
 * Locate a usable `gh`: the operator override, then PATH, then the copy the
 * Copilot desktop app ships (the only one on some machines).
 */
async function resolveGithubCli() {
  if (githubCliCache.at !== 0 && Date.now() - githubCliCache.at < GITHUB_CLI_CACHE_MS) return githubCliCache.value
  const candidates = []
  const explicit = process.env.DSH_GIT_BAR_GH
  if (typeof explicit === 'string' && explicit.trim() !== '') candidates.push(explicit.trim())
  candidates.push('gh')
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA
    if (typeof local === 'string' && local !== '') {
      try {
        for (const name of await readdir(local)) {
          if (/^copilot-desktop-gh-/i.test(name)) candidates.push(join(local, name, 'gh.exe'))
        }
      } catch {
        // An unreadable %LOCALAPPDATA% only removes one candidate.
      }
      candidates.push(join(local, 'GitHubCLI', 'gh.exe'))
    }
    candidates.push('C:\\Program Files\\GitHub CLI\\gh.exe')
  } else {
    candidates.push('/usr/local/bin/gh', '/opt/homebrew/bin/gh', '/usr/bin/gh')
  }
  let resolved = null
  for (const candidate of candidates) {
    const probe = await runGithubCli(candidate, ['--version'], null, 5_000)
    if (probe.failed) continue
    const version = String(probe.out).split('\n')[0].trim()
    resolved = { path: candidate, version }
    break
  }
  githubCliCache.at = Date.now()
  githubCliCache.value = resolved
  return resolved
}

/** What `gh` currently knows about github.com, without ever echoing the token. */
async function githubCliStatus() {
  const cli = await resolveGithubCli()
  const base = {
    ok: true,
    available: cli !== null,
    path: cli ? cli.path : '',
    version: cli ? cli.version : '',
    host: GITHUB_HOST,
    configDir: githubCliConfigDir(),
    signedIn: false,
    login: '',
    scopes: [],
    tokenSource: '',
    gitProtocol: '',
  }
  if (cli === null) return base
  let probe = await runGithubCli(cli.path, ['auth', 'status', '--hostname', GITHUB_HOST, '--json', 'hosts'], null, 10_000)
  if (!probe.failed) {
    try {
      const parsed = JSON.parse(String(probe.out))
      const accounts = parsed && parsed.hosts && Array.isArray(parsed.hosts[GITHUB_HOST]) ? parsed.hosts[GITHUB_HOST] : []
      const active = accounts.find((entry) => entry && entry.active === true) ?? accounts[0] ?? null
      if (active && active.state === 'success') {
        return {
          ...base,
          signedIn: true,
          login: asText(active.login),
          scopes: asText(active.scopes)
            .split(/[\s,]+/)
            .filter((entry) => entry !== ''),
          tokenSource: asText(active.tokenSource),
          gitProtocol: asText(active.gitProtocol),
        }
      }
      return base
    } catch {
      // An older `gh` without `--json` falls through to the plain probe.
    }
  }
  probe = await runGithubCli(cli.path, ['auth', 'status', '--hostname', GITHUB_HOST], null, 10_000)
  if (probe.failed) return base
  const login = String(probe.out).match(/account\s+([A-Za-z0-9-]+)/)
  return { ...base, signedIn: true, login: login ? login[1] : '' }
}

/**
 * Hand this plugin's stored token to `gh` so the change-request panel and this
 * plugin share one GitHub sign-in. The token travels over stdin only.
 */
async function githubCliSync(ctx) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const cli = await resolveGithubCli()
  if (cli === null) return { ok: false, reason: 'gh-missing' }
  const result = await runGithubCli(
    cli.path,
    ['auth', 'login', '--hostname', GITHUB_HOST, '--git-protocol', 'https', '--with-token'],
    `${access.token}\n`,
    20_000,
  )
  githubCliCache.at = 0
  if (result.failed) {
    return { ok: false, reason: result.timedOut ? 'gh-timeout' : 'gh-login-failed', detail: clipText(result.err || result.out) }
  }
  const status = await githubCliStatus()
  return { ...status, ok: true, synced: true }
}

/** Harness home, where the boot-time `.env` layer lives. */
function dshHome() {
  const explicit = process.env.DSH_HOME
  if (typeof explicit === 'string' && explicit.trim() !== '') return explicit.trim()
  return join(homedir(), '.dsh')
}

/**
 * Remove a token line this plugin wrote into the Harness-home `.env` in older
 * versions. The Harness refuses to boot when its boot-time `.env` carries a
 * field it only accepts from the process environment, and this plugin is never
 * allowed to patch that file — the login token lives in the credential store
 * alone.
 */
export async function cleanupGithubEnvToken() {
  const file = join(dshHome(), '.env')
  let lines = []
  try {
    lines = (await readFile(file, 'utf8')).split('\n')
  } catch {
    return { removed: false }
  }
  const prefix = `${GITHUB_MCP_ENV}=`
  if (!lines.some((line) => line.startsWith(prefix))) return { removed: false }
  const kept = lines.filter((line) => !line.startsWith(prefix))
  try {
    await writeFile(file, `${kept.join('\n').replace(/\n+$/, '')}\n`, { encoding: 'utf8', mode: 0o600 })
    await chmod(file, 0o600).catch(() => {})
    return { removed: true }
  } catch {
    return { removed: false }
  }
}

/**
 * Connectivity for pushes and clones.
 *
 * `git` does not read the desktop app's network stack, so behind a system proxy
 * every https remote times out while the GitHub REST calls (which go through
 * Electron's fetch) work fine. These helpers detect the proxy once, hand it to
 * git as `-c http.proxy=… -c https.proxy=…` for one command, and answer a
 * reachability probe the panel can show.
 */
const PROXY_CACHE_MS = 60_000
const REACHABILITY_CACHE_MS = 15_000
const proxyCache = { at: 0, value: null }
const reachabilityCache = { at: 0, value: null }

/** Turn one proxy specifier into a URL git accepts. */
export function normalizeProxyUrl(raw) {
  const text = String(raw ?? '').trim()
  if (text === '') return ''
  if (/^[a-z0-9+.-]+:\/\//i.test(text)) return text
  return `http://${text}`
}

/**
 * Parse Electron's `resolveProxy` answer ("PROXY host:port; DIRECT") or a bare
 * host:port into `{ mode, url }`. Pure so the self-tests cover every shape.
 */
export function parseProxyResult(raw) {
  const text = String(raw ?? '').trim()
  if (text === '') return { mode: 'unknown', url: '' }
  const parts = text
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part !== '')
  // A concrete proxy outranks the trailing DIRECT fallback in Electron's answer.
  for (const part of parts) {
    const match = part.match(/^(PROXY|HTTPS|SOCKS|SOCKS4|SOCKS5)\s+([^\s]+)$/i)
    if (!match) continue
    const scheme = /^socks/i.test(match[1]) ? match[1].toLowerCase() : 'http'
    return { mode: 'proxy', url: `${scheme}://${match[2]}` }
  }
  for (const part of parts) {
    if (/^direct$/i.test(part)) return { mode: 'direct', url: '' }
  }
  if (/^[^\s/;]+:\d+$/.test(text)) return { mode: 'proxy', url: `http://${text}` }
  return { mode: 'unknown', url: '' }
}

/** `-c` arguments that make one git command honour the detected proxy. */
export function gitProxyArgs(proxy) {
  if (!proxy || proxy.mode !== 'proxy' || typeof proxy.url !== 'string' || proxy.url === '') return []
  return ['-c', `http.proxy=${proxy.url}`, '-c', `https.proxy=${proxy.url}`]
}

/**
 * Argument sets to try, in order. A detected proxy is not always right: with a
 * TUN-mode client git reaches GitHub directly while forcing the proxy breaks the
 * TLS handshake, so the direct attempt goes first and the proxy is the fallback.
 */
export function gitTransportAttempts(proxy) {
  const proxied = gitProxyArgs(proxy)
  return proxied.length === 0 ? [[]] : [[], proxied]
}

/** Failures worth retrying through the other transport. */
export function isTransportFailure(detail) {
  const text = String(detail ?? '')
  if (text === '') return false
  return /unable to access|Could not resolve|timed out|timed? ?out|TLS|handshake|SSL|Connection (refused|reset|closed)|Failed to connect|network/i.test(text)
}

/** Windows registry proxy, used when the Electron network service is absent. */
async function readWindowsProxy() {
  if (process.platform !== 'win32') return null
  try {
    const enabled = await new Promise((done) => {
      execFile(
        'reg.exe',
        ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings', '/v', 'ProxyEnable'],
        { timeout: 4000, windowsHide: true, encoding: 'utf8' },
        (error, stdout) => done(error ? '' : String(stdout)),
      )
    })
    if (!/ProxyEnable\s+REG_DWORD\s+0x1/i.test(enabled)) return null
    const server = await new Promise((done) => {
      execFile(
        'reg.exe',
        ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings', '/v', 'ProxyServer'],
        { timeout: 4000, windowsHide: true, encoding: 'utf8' },
        (error, stdout) => done(error ? '' : String(stdout)),
      )
    })
    const match = server.match(/ProxyServer\s+REG_SZ\s+(\S+)/i)
    if (!match) return null
    // "host:port" or "http=host:port;https=host:port"
    const perScheme = match[1].match(/https?=([^;]+)/i)
    const candidate = perScheme ? perScheme[1] : match[1].split(';')[0]
    const url = normalizeProxyUrl(candidate)
    return url === '' ? null : { mode: 'proxy', url }
  } catch {
    return null
  }
}

/** Electron's Chromium-stack proxy resolution, matching what `net.fetch` uses. */
async function readElectronProxy() {
  try {
    const mod = await import('electron')
    const session = (mod && mod.session) || (mod && mod.default && mod.default.session)
    const target = session && session.defaultSession
    if (!target || typeof target.resolveProxy !== 'function') return null
    const resolved = await target.resolveProxy('https://github.com')
    const parsed = parseProxyResult(resolved)
    return parsed.mode === 'unknown' ? null : parsed
  } catch {
    return null
  }
}

/** The proxy git should use; `none` in DSH_GIT_BAR_HTTP_PROXY forces direct. */
async function detectProxy() {
  const override = process.env.DSH_GIT_BAR_HTTP_PROXY
  if (typeof override === 'string' && override.trim() !== '') {
    const text = override.trim()
    if (/^(none|direct|off)$/i.test(text)) return { mode: 'direct', url: '' }
    return { mode: 'proxy', url: normalizeProxyUrl(text) }
  }
  if (proxyCache.value && Date.now() - proxyCache.at < PROXY_CACHE_MS) return proxyCache.value
  const electron = await readElectronProxy()
  const registry = electron ? null : await readWindowsProxy()
  const envProxy = process.env.https_proxy ?? process.env.HTTPS_PROXY ?? process.env.http_proxy ?? process.env.HTTP_PROXY
  const value = electron ?? registry ?? (envProxy ? { mode: 'proxy', url: normalizeProxyUrl(envProxy) } : { mode: 'unknown', url: '' })
  proxyCache.at = Date.now()
  proxyCache.value = value
  return value
}

/** Probe GitHub once per 15s; clone requests should not depend on it. */
async function probeGithubReachability() {
  if (reachabilityCache.value && Date.now() - reachabilityCache.at < REACHABILITY_CACHE_MS) return reachabilityCache.value
  const started = Date.now()
  // The API endpoint answers in one small GET and needs a User-Agent; the HTML
  // endpoint is the fallback for networks that filter api.github.com.
  const targets = [
    { url: `${GITHUB_API}/rate_limit`, via: 'api' },
    { url: GITHUB_WEB, via: 'html' },
  ]
  let value = { reachable: false, status: 0, latencyMs: 0, via: '' }
  let detail = ''
  for (const target of targets) {
    try {
      const response = await githubFetch(target.url, {
        method: 'GET',
        headers: { 'User-Agent': GITHUB_USER_AGENT, Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(8000),
      })
      // Any HTTP answer below 500 proves the network path works; 401/403 just
      // means the probe is not authenticated.
      value = { reachable: response.status < 500, status: response.status, latencyMs: Date.now() - started, via: target.via }
      break
    } catch (error) {
      detail = clipText(error && error.message ? error.message : error)
      value = { reachable: false, status: 0, latencyMs: Date.now() - started, via: target.via }
    }
  }
  if (!value.reachable && detail !== '') value.detail = detail
  reachabilityCache.at = Date.now()
  reachabilityCache.value = value
  return value
}

/** How this workspace would push right now (transport + remote URL). */
async function pushTransportOf(root) {
  const remote = await git(root, ['remote', 'get-url', 'origin'])
  const url = remote.failed ? '' : remote.out.trim()
  if (url === '') return { transport: 'none', remote: '', url: '' }
  return { transport: /^https?:\/\//i.test(url) ? 'https' : 'ssh', remote: 'origin', url }
}

/** Everything the panel needs to show connectivity honestly. */
async function githubNetwork(ctx, url) {
  const proxy = await detectProxy()
  const [github, root] = await Promise.all([
    probeGithubReachability(),
    (async () => {
      try {
        return await repositoryRoot(resolveCwd(ctx, url))
      } catch {
        return null
      }
    })(),
  ])
  const push = root ? await pushTransportOf(root) : { transport: 'none', remote: '', url: '' }
  return {
    ok: true,
    proxy,
    github,
    git: { usesProxyForPush: proxy.mode === 'proxy' },
    push,
  }
}

/** Everything the browser half may know about the current sign-in. */
async function githubStatus(ctx) {
  const [config, grant] = await Promise.all([readGithubConfig(), readGithubGrant(ctx)])
  const shipped = DEFAULT_DEVICE_CLIENT_ID.trim()
  return {
    ok: true,
    signedIn: Boolean(grant && grant.token),
    account: (grant && grant.account) || null,
    tokenKind: (grant && grant.tokenKind) || null,
    connectedAt: grant && typeof grant.connectedAt === 'number' ? grant.connectedAt : null,
    scopes: grant && Array.isArray(grant.scopes) ? grant.scopes : null,
    expiresAt: grant && typeof grant.expiresAt === 'number' ? grant.expiresAt : null,
    expired: Boolean(grant && typeof grant.expiresAt === 'number' && grant.expiresAt <= Date.now()),
    refreshable: Boolean(grant && typeof grant.refreshToken === 'string' && grant.refreshToken !== ''),
    mcp: githubMcpStatus(),
    device: {
      ready: effectiveDeviceClientId(config) !== '',
      custom: config.deviceClientId !== '',
      shipped: shipped !== '',
    },
    config,
  }
}

/** Verify a token and persist it as a personal access token grant. */
async function githubLogin(ctx, token) {
  const verified = await githubRequest('/user', { token })
  if (!verified.ok) {
    return { ok: false, reason: verified.reason === 'network' ? 'network' : 'bad-credentials', detail: verified.detail ?? '' }
  }
  const account = githubAccountOf(verified.data)
  if (!account) return { ok: false, reason: 'bad-credentials' }
  const expiresAt = Date.parse(verified.tokenExpiration ?? '')
  await writeGithubGrant(ctx, {
    token,
    tokenKind: 'pat',
    account,
    scopes: verified.scopes,
    connectedAt: Date.now(),
    ...(Number.isFinite(expiresAt) ? { expiresAt } : {}),
  })
  await cleanupGithubEnvToken()
  return githubStatus(ctx)
}

/**
 * Open a URL in the user's default browser. Electron's shell is the proper way;
 * the per-platform launchers are the fallback for a plain Node host. Only the
 * device-verification page is ever allowed through here.
 */
export async function openExternalUrl(rawUrl) {
  let parsed = null
  try {
    parsed = new URL(String(rawUrl ?? ''))
  } catch {
    return { ok: false, reason: 'bad-url' }
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com' || !parsed.pathname.startsWith('/login/device')) {
    return { ok: false, reason: 'bad-url' }
  }
  const url = parsed.toString()
  try {
    const mod = await import('electron')
    const shell = (mod && mod.shell) || (mod && mod.default && mod.default.shell)
    if (shell && typeof shell.openExternal === 'function') {
      await shell.openExternal(url)
      return { ok: true, opened: 'electron', url }
    }
  } catch {
    // Fall through to the platform launcher.
  }
  try {
    if (process.platform === 'win32') {
      spawn('rundll32', ['url.dll,FileProtocolHandler', url], { windowsHide: true, detached: true, stdio: 'ignore' }).unref()
      return { ok: true, opened: 'rundll32', url }
    }
    if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref()
      return { ok: true, opened: 'open', url }
    }
    spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref()
    return { ok: true, opened: 'xdg-open', url }
  } catch (error) {
    return { ok: false, reason: 'open-failed', detail: clipText(error && error.message ? error.message : error) }
  }
}

/** Decode an HTTP/1.1 chunked body (the OAuth endpoints answer chunked). */
export function dechunkBody(raw) {
  const text = String(raw ?? '')
  let index = 0
  let out = ''
  while (index < text.length) {
    const lineEnd = text.indexOf('\r\n', index)
    if (lineEnd < 0) break
    const size = Number.parseInt(text.slice(index, lineEnd).trim().split(';')[0], 16)
    if (!Number.isFinite(size) || size < 0) break
    if (size === 0) break
    out += text.slice(lineEnd + 2, lineEnd + 2 + size)
    index = lineEnd + 2 + size + 2
  }
  return out
}

/**
 * Public GitHub web IPs used only as a DNS fallback. A poisoned or broken
 * system DNS answer for `github.com` is common on some Windows networks even
 * when `api.github.com` is fine; connecting to a known edge with SNI
 * `github.com` keeps the OAuth device flow on a working route.
 */
const GITHUB_WEB_IPS = ['20.205.243.166', '20.205.243.168', '140.82.112.3', '140.82.113.3']
/** Reuse the TLS connection across device start → poll → token exchange. */
const githubWebAgent = new HttpsAgent({ keepAlive: true, keepAliveMsecs: 30_000, maxSockets: 2 })

/** Node `lookup` hook that pins one hostname to a known IP. */
function githubWebLookup(ip) {
  return (_hostname, options, callback) => {
    if (options && options.all) return callback(null, [{ address: ip, family: 4 }])
    callback(null, ip, 4)
  }
}

/**
 * Direct HTTPS request to `github.com` with a known-IP DNS fallback.
 * Returns null when no IP answers, so callers can try the proxy/Electron path.
 */
async function directGithubWebRequest(urlString, options = {}) {
  let target = null
  try {
    target = new URL(urlString)
  } catch {
    return null
  }
  if (target.protocol !== 'https:' || target.hostname !== 'github.com') return null
  const method = options.method ?? 'GET'
  const body = options.body ?? ''
  const timeoutMs = options.timeoutMs ?? 3_000
  const headers = { host: target.hostname, 'user-agent': GITHUB_USER_AGENT, ...(options.headers ?? {}) }
  if (body !== '') headers['content-length'] = String(Buffer.byteLength(body))
  for (const ip of GITHUB_WEB_IPS) {
    const result = await new Promise((resolve) => {
      let settled = false
      const finish = (value) => {
        if (settled) return
        settled = true
        resolve(value)
      }
      const request = httpsRequest(
        {
          host: target.hostname,
          port: 443,
          path: `${target.pathname}${target.search}`,
          method,
          servername: target.hostname,
          headers,
          lookup: githubWebLookup(ip),
          agent: githubWebAgent,
          timeout: timeoutMs,
        },
        (response) => {
          let text = ''
          response.setEncoding('utf8')
          response.on('data', (chunk) => {
            text += chunk
          })
          response.on('end', () => {
            const responseHeaders = {}
            for (const [key, value] of Object.entries(response.headers)) {
              responseHeaders[key.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value ?? '')
            }
            finish({ status: response.statusCode || 0, headers: responseHeaders, text })
          })
        },
      )
      request.on('timeout', () => {
        request.destroy()
        finish(null)
      })
      request.on('error', () => finish(null))
      if (body !== '') request.write(body)
      request.end()
    })
    if (result) return result
  }
  return null
}

/**
 * One HTTPS request through the system proxy's CONNECT tunnel, hand-rolled on
 * node:http + node:tls.
 *
 * Electron's fetch shares Chromium's network stack with the app; through this
 * machine's proxy it drops the connection to github.com's OAuth endpoints every
 * few calls ("fetch failed"), which used to break the browser sign-in. A private
 * tunnel is deterministic, cheap, and keeps the token request off that stack.
 */
async function proxyTunnelRequest(urlString, options = {}) {
  const proxy = await detectProxy()
  if (!proxy || proxy.mode !== 'proxy' || proxy.url === '') return null
  let proxyUrl = null
  try {
    proxyUrl = new URL(proxy.url)
  } catch {
    return null
  }
  if (!/^https?:$/.test(proxyUrl.protocol)) return null
  const target = new URL(urlString)
  const method = options.method ?? 'GET'
  const body = options.body ?? ''
  const timeoutMs = options.timeoutMs ?? 12_000
  const headers = { host: target.hostname, 'user-agent': GITHUB_USER_AGENT, ...(options.headers ?? {}) }
  if (body !== '') headers['content-length'] = String(Buffer.byteLength(body))
  headers.connection = 'close'

  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (fn, value) => {
      if (settled) return
      settled = true
      fn(value)
    }
    const tunnel = httpRequest({
      host: proxyUrl.hostname,
      port: Number(proxyUrl.port) || 80,
      method: 'CONNECT',
      path: `${target.hostname}:443`,
      timeout: timeoutMs,
      headers: { host: `${target.hostname}:443` },
    })
    tunnel.setTimeout(timeoutMs, () => {
      tunnel.destroy()
      finish(reject, new Error('proxy connect timeout'))
    })
    tunnel.on('error', (error) => finish(reject, error))
    tunnel.on('connect', (response, socket) => {
      if (response.statusCode !== 200) {
        socket.destroy()
        finish(reject, new Error(`proxy CONNECT ${response.statusCode}`))
        return
      }
      const secure = tlsConnect({ socket, servername: target.hostname })
      const timer = setTimeout(() => {
        secure.destroy()
        finish(reject, new Error('tls timeout'))
      }, timeoutMs)
      secure.on('error', (error) => {
        clearTimeout(timer)
        finish(reject, error)
      })
      secure.on('close', () => clearTimeout(timer))
      secure.once('secureConnect', () => {
        const requestLine = `${method} ${target.pathname}${target.search} HTTP/1.1`
        const head = [requestLine, ...Object.entries(headers).map(([key, value]) => `${key}: ${value}`)]
        secure.write(`${head.join('\r\n')}\r\n\r\n${body}`)
      })
      let raw = ''
      secure.setEncoding('latin1')
      secure.on('data', (chunk) => {
        raw += chunk
      })
      secure.on('end', () => {
        clearTimeout(timer)
        const split = raw.indexOf('\r\n\r\n')
        if (split < 0) {
          finish(reject, new Error('malformed response'))
          return
        }
        const headLines = raw.slice(0, split).split('\r\n')
        const status = Number.parseInt(headLines[0].split(' ')[1] ?? '', 10) || 0
        const responseHeaders = {}
        for (const line of headLines.slice(1)) {
          const colon = line.indexOf(':')
          if (colon > 0) responseHeaders[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim()
        }
        let text = Buffer.from(raw.slice(split + 4), 'latin1').toString('utf8')
        if (/chunked/i.test(responseHeaders['transfer-encoding'] ?? '')) text = dechunkBody(text)
        finish(resolve, { status, headers: responseHeaders, text })
      })
    })
    tunnel.end()
  })
}

/** POST to a github.com OAuth endpoint: direct IP fallback, proxy tunnel, Electron fetch. */
export async function githubOauthPost(path, params) {
  const body = new URLSearchParams(params).toString()
  const headers = { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' }
  // Direct first: a broken system proxy or a poisoned DNS answer must not make
  // the browser sign-in wait for the 10s proxy timeout and the 12s fetch timeout.
  // Tests replace globalThis.fetch with an offline queue; skip real sockets there.
  const direct =
    typeof globalThis.fetch === 'function' && globalThis.fetch !== nodeFetch
      ? null
      : await directGithubWebRequest(`${GITHUB_WEB}${path}`, { method: 'POST', headers, body, timeoutMs: 3_000 })
  if (direct) return { ok: true, status: direct.status, text: direct.text }
  try {
    const tunneled = await proxyTunnelRequest(`${GITHUB_WEB}${path}`, { method: 'POST', headers, body, timeoutMs: 6_000 })
    if (tunneled) return { ok: true, status: tunneled.status, text: tunneled.text }
  } catch {
    // Fall through to the app's own fetch.
  }
  try {
    const response = await githubFetch(`${GITHUB_WEB}${path}`, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(10_000),
    })
    return { ok: true, status: response.status, text: await response.text() }
  } catch (error) {
    return { ok: false, reason: 'network', detail: clipText(error && error.message ? error.message : error) }
  }
}

/** Begin an OAuth device-flow attempt; the device code never leaves the Host. */
async function githubDeviceStart() {
  const config = await readGithubConfig()
  const clientId = effectiveDeviceClientId(config)
  if (clientId === '') return { ok: false, reason: 'missing-client-id' }
  const response = await githubOauthPost('/login/device/code', { client_id: clientId, scope: GITHUB_DEVICE_SCOPE })
  if (response.ok !== true) return { ok: false, reason: 'network', detail: response.detail ?? '' }
  let data = null
  try {
    data = JSON.parse(response.text)
  } catch {
    data = null
  }
  if (response.status >= 400 || !data || typeof data.device_code !== 'string') {
    return { ok: false, reason: 'device-start-failed', detail: clipText((data && data.error_description) ?? `HTTP ${response.status}`) }
  }
  const id = randomBytes(12).toString('hex')
  const interval = Math.max(1, Number(data.interval) || 5)
  const expiresAt = Date.now() + (Number(data.expires_in) || 900) * 1000
  // Keep the client id with the attempt so a later config edit cannot make the
  // token exchange disagree with the code request that produced it.
  deviceFlows.set(id, { clientId, deviceCode: data.device_code, interval, expiresAt, nextPollAt: Date.now() + interval * 1000 })
  const userCode = asText(data.user_code)
  const verificationUri = asText(data.verification_uri) || `${GITHUB_WEB}/login/device`
  // GitHub only returns `verification_uri_complete` for some app types; the
  // device page accepts the same code as a query parameter, so build the
  // pre-filled link when it is missing.
  const completeFromServer = asText(data.verification_uri_complete)
  const verificationUriComplete =
    completeFromServer !== ''
      ? completeFromServer
      : userCode === ''
        ? ''
        : `${verificationUri}${verificationUri.includes('?') ? '&' : '?'}user_code=${encodeURIComponent(userCode)}`
  return {
    ok: true,
    id,
    userCode,
    verificationUri,
    verificationUriComplete,
    interval,
    expiresAt,
  }
}

/** Poll one device-flow attempt; resolves to `pending` until the user approves. */
async function githubDevicePoll(ctx, id) {
  const flow = deviceFlows.get(id)
  if (!flow) return { ok: false, reason: 'unknown-flow' }
  if (Date.now() > flow.expiresAt) {
    deviceFlows.delete(id)
    return { ok: false, reason: 'expired' }
  }
  if (Date.now() < flow.nextPollAt) {
    return { ok: true, state: 'pending', retryAfter: Math.max(1, Math.ceil((flow.nextPollAt - Date.now()) / 1000)) }
  }
  flow.nextPollAt = Date.now() + flow.interval * 1000
  let response = await githubOauthPost('/login/oauth/access_token', {
    client_id: flow.clientId,
    device_code: flow.deviceCode,
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
  })
  if (response.ok !== true) {
    // Retry once immediately: a dropped tunnel here must not end the sign-in.
    await new Promise((done) => setTimeout(done, 500))
    response = await githubOauthPost('/login/oauth/access_token', {
      client_id: flow.clientId,
      device_code: flow.deviceCode,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    })
  }
  if (response.ok !== true) {
    flow.nextPollAt = Date.now()
    return { ok: false, reason: 'network', detail: response.detail ?? '' }
  }
  let data = null
  try {
    data = JSON.parse(response.text)
  } catch {
    data = null
  }
  const error = asText(data && data.error)
  if (error === 'authorization_pending') return { ok: true, state: 'pending', retryAfter: flow.interval }
  if (error === 'slow_down') {
    flow.interval = Math.max(flow.interval + 5, Number(data && data.interval) || 0)
    return { ok: true, state: 'slow-down', retryAfter: flow.interval }
  }
  if (error === 'expired_token') {
    deviceFlows.delete(id)
    return { ok: false, reason: 'expired' }
  }
  if (error === 'access_denied') {
    deviceFlows.delete(id)
    return { ok: false, reason: 'denied' }
  }
  if (error !== '' || !data || typeof data.access_token !== 'string' || data.access_token === '') {
    deviceFlows.delete(id)
    return { ok: false, reason: 'device-failed', detail: clipText(error || `HTTP ${response.status}`) }
  }
  const verified = await githubRequest('/user', { token: data.access_token })
  const account = verified.ok ? githubAccountOf(verified.data) : null
  if (!account) {
    deviceFlows.delete(id)
    return { ok: false, reason: 'bad-credentials' }
  }
  // The token response's own `scope` field is the authoritative grant list; the
  // /user header can lag behind right after a re-authorization, which used to
  // show "no workflow scope" until the next refresh.
  const grantedScopes =
    typeof data.scope === 'string' && data.scope.trim() !== ''
      ? data.scope.split(',').map((value) => value.trim()).filter(Boolean)
      : verified.scopes
  await writeGithubGrant(ctx, {
    token: data.access_token,
    tokenKind: 'device',
    account,
    scopes: grantedScopes,
    connectedAt: Date.now(),
    ...(typeof data.refresh_token === 'string' && data.refresh_token !== '' ? { refreshToken: data.refresh_token } : {}),
    ...(Number.isFinite(Number(data.expires_in)) ? { expiresAt: Date.now() + Number(data.expires_in) * 1000 } : {}),
  })
  await cleanupGithubEnvToken()
  deviceFlows.delete(id)
  // A completed device flow changes the token, so the MCP client re-registers.
  configureGithubMcp(ctx).catch(() => {})
  // Hand the caller the complete fresh status so the panel never has to merge a
  // partial response and render a stale scope set.
  return { ok: true, state: 'done', account, scopes: grantedScopes, status: await githubStatus(ctx) }
}

/**
 * The signed-in account's public profile, for the account page header.
 *
 * Organisations need `read:org` for the private list; without it the public
 * `/users/{login}/orgs` endpoint still answers, so the block stays useful.
 */
async function githubProfile(ctx) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const grant = access.grant ?? (await readGithubGrant(ctx))
  const login = grant && grant.account && typeof grant.account.login === 'string' ? grant.account.login : ''
  const result = await githubRequest('/user', { token: access.token })
  if (!result.ok) return { ok: false, reason: result.reason, detail: result.detail ?? '' }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  const scopes = Array.isArray(result.scopes) ? result.scopes : []
  let orgs = []
  let orgsSource = 'none'
  const memberOrgs = await githubRequest('/user/orgs?per_page=30', { token: access.token })
  if (memberOrgs.ok && Array.isArray(memberOrgs.data) && memberOrgs.data.length > 0) {
    orgs = memberOrgs.data.map((org) => asText(org && org.login)).filter(Boolean)
    orgsSource = 'member'
  } else if (login !== '') {
    // Empty (or refused) private list: the public endpoint still answers.
    const publicOrgs = await githubRequest(`/users/${encodeURIComponent(login)}/orgs?per_page=30`, { token: access.token })
    if (publicOrgs.ok && Array.isArray(publicOrgs.data)) {
      orgs = publicOrgs.data.map((org) => asText(org && org.login)).filter(Boolean)
      orgsSource = orgs.length > 0 ? 'public' : 'none'
    }
  }
  return {
    ok: true,
    scopes,
    orgsSource,
    canReadOrgs: scopes.includes('read:org') || scopes.includes('user') || scopes.includes('admin:org'),
    profile: {
      login: asText(data.login),
      name: asText(data.name),
      email: asText(data.email),
      bio: asText(data.bio),
      company: asText(data.company),
      location: asText(data.location),
      blog: asText(data.blog),
      twitter: asText(data.twitter_username),
      followers: Number(data.followers) || 0,
      following: Number(data.following) || 0,
      publicRepos: Number(data.public_repos) || 0,
      privateRepos: Number(data.total_private_repos) || 0,
      publicGists: Number(data.public_gists) || 0,
      createdAt: asText(data.created_at),
      updatedAt: asText(data.updated_at),
      avatarUrl: asText(data.avatar_url),
      htmlUrl: asText(data.html_url),
      hireable: data.hireable === true,
      orgs: orgs.slice(0, 30),
    },
  }
}

/**
 * Parse GitHub's public contribution calendar (the profile page HTML) into day
 * cells. GitHub renders one `<td data-date data-level id>` per day plus a
 * tool-tip carrying the count, and this reads both without a GraphQL token.
 */
export function parseContributionsHtml(html) {
  const text = String(html ?? '')
  const cells = []
  const tagRe = /<td\b[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g
  let match
  while ((match = tagRe.exec(text)) !== null) {
    const tag = match[0]
    const id = (tag.match(/\bid="([^"]+)"/) ?? [])[1] ?? ''
    const level = Number((tag.match(/data-level="(\d)"/) ?? [])[1] ?? 0)
    cells.push({ date: match[1], level: Number.isFinite(level) ? level : 0, id })
  }
  const counts = new Map()
  const tipRe = /<tool-tip\b[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g
  while ((match = tipRe.exec(text)) !== null) {
    const body = match[2].replace(/<[^>]+>/g, ' ').trim()
    const parsed = body.match(/([\d,]+)\s+contributions?/i)
    counts.set(match[1], parsed ? Number(parsed[1].replace(/,/g, '')) : 0)
  }
  const days = cells.map((cell) => ({ date: cell.date, level: cell.level, count: counts.get(cell.id) ?? 0 }))
  days.sort((left, right) => (left.date < right.date ? -1 : left.date > right.date ? 1 : 0))
  const total = days.reduce((sum, day) => sum + day.count, 0)
  const heading = text.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i)
  return { total: heading ? Number(heading[1].replace(/,/g, '')) : total, days }
}

const contributionsCache = { at: 0, login: '', value: null }

/** Last year of public contributions for the signed-in login. */
async function githubContributions(ctx) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const grant = access.grant ?? (await readGithubGrant(ctx))
  const login = grant && grant.account && typeof grant.account.login === 'string' ? grant.account.login : ''
  if (login === '') return { ok: false, reason: 'not-signed-in' }
  if (contributionsCache.value && contributionsCache.login === login && Date.now() - contributionsCache.at < 5 * 60_000) {
    return contributionsCache.value
  }
  let html = ''
  // github.com HTML is flaky on Electron's stack through this machine's proxy, so
  // the private tunnel comes first and Electron's fetch is the fallback.
  try {
    const tunneled = await proxyTunnelRequest(`https://github.com/users/${encodeURIComponent(login)}/contributions`, {
      method: 'GET',
      headers: { 'user-agent': GITHUB_USER_AGENT, accept: 'text/html' },
      timeoutMs: 15_000,
    })
    if (tunneled && tunneled.status > 0) {
      if (tunneled.status >= 400) return { ok: false, reason: 'fetch-failed', detail: `HTTP ${tunneled.status}` }
      html = tunneled.text
    }
  } catch {
    html = ''
  }
  if (html === '') {
    let response
    try {
      response = await githubFetch(`https://github.com/users/${encodeURIComponent(login)}/contributions`, {
        headers: { 'user-agent': GITHUB_USER_AGENT, accept: 'text/html' },
        signal: AbortSignal.timeout(15_000),
      })
    } catch (error) {
      return { ok: false, reason: 'network', detail: clipText(error && error.message ? error.message : error) }
    }
    if (response.status >= 400) return { ok: false, reason: 'fetch-failed', detail: `HTTP ${response.status}` }
    html = await response.text().catch(() => '')
  }
  const parsed = parseContributionsHtml(html)
  if (parsed.days.length === 0) return { ok: false, reason: 'parse-failed' }
  const value = { ok: true, login, total: parsed.total, days: parsed.days, source: 'html' }
  contributionsCache.at = Date.now()
  contributionsCache.login = login
  contributionsCache.value = value
  return value
}

/**
 * The account's recent public activity, for the account page timeline. Uses the
 * public events feed of the signed-in login, so no extra scopes are needed.
 */
async function githubActivity(ctx) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const grant = access.grant ?? (await readGithubGrant(ctx))
  const login = grant && grant.account && typeof grant.account.login === 'string' ? grant.account.login : ''
  if (login === '') return { ok: false, reason: 'not-signed-in' }
  const result = await githubRequest(`/users/${encodeURIComponent(login)}/events/public?per_page=30`, { token: access.token })
  if (!result.ok) return { ok: false, reason: result.reason, detail: result.detail ?? '' }
  const items = (Array.isArray(result.data) ? result.data : [])
    .map((event) => ({
      id: asText(event.id),
      type: asText(event.type),
      repo: asText(event.repo && event.repo.name),
      createdAt: asText(event.created_at),
      action: asText(event.payload && event.payload.action),
      ref: asText(event.payload && (event.payload.ref ?? event.payload.ref_type)),
      commits: Number(event.payload && event.payload.size) || 0,
    }))
    .filter((item) => item.repo !== '')
  const counts = {}
  for (const item of items) counts[item.type] = (counts[item.type] || 0) + 1
  return { ok: true, login, total: items.length, counts, items: items.slice(0, 20) }
}

/**
 * One repository's details for the account page: metadata, the newest commits and
 * a README excerpt. Read-only; every call is scoped to the signed-in grant.
 */
async function githubRepoDetail(ctx, fullName) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = String(fullName ?? '').trim()
  if (githubRepoSlug(name) === '') return { ok: false, reason: 'bad-repo' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const [repoResult, commitsResult, readmeResult, branchesResult, tagsResult, starredResult] = await Promise.all([
    githubRequest(`/repos/${encoded}`, { token: access.token }),
    githubRequest(`/repos/${encoded}/commits?per_page=6`, { token: access.token }),
    githubRequest(`/repos/${encoded}/readme`, { token: access.token }),
    githubRequest(`/repos/${encoded}/branches?per_page=30`, { token: access.token }),
    githubRequest(`/repos/${encoded}/tags?per_page=30`, { token: access.token }),
    githubRequest(`/user/starred/${encoded}`, { token: access.token }),
  ])
  if (!repoResult.ok) {
    return { ok: false, reason: repoResult.reason ?? 'http-error', detail: repoResult.detail ?? '' }
  }
  const repo = repoResult.data && typeof repoResult.data === 'object' ? repoResult.data : {}
  const commits = (commitsResult.ok && Array.isArray(commitsResult.data) ? commitsResult.data : []).map((commit) => {
    const sha = asText(commit && commit.sha)
    const info = commit && commit.commit && typeof commit.commit === 'object' ? commit.commit : {}
    const author = info.author && typeof info.author === 'object' ? info.author : {}
    return {
      sha,
      shortSha: sha.slice(0, 7),
      message: asText(info.message).split('\n')[0],
      author: asText(author.name) || asText(commit && commit.author && commit.author.login),
      date: asText(author.date),
      htmlUrl: asText(commit && commit.html_url),
    }
  })
  const readme = readmeResult.ok && readmeResult.data && typeof readmeResult.data === 'object' ? readmeResult.data : null
  let readmeText = ''
  if (readme && typeof readme.content === 'string' && readme.content !== '') {
    try {
      readmeText = Buffer.from(readme.content, readme.encoding === 'base64' ? 'base64' : 'utf8').toString('utf8')
    } catch {
      readmeText = ''
    }
  }
  const branches = (branchesResult.ok && Array.isArray(branchesResult.data) ? branchesResult.data : [])
    .map((branch) => ({
      name: asText(branch && branch.name),
      sha: asText(branch && branch.commit && branch.commit.sha),
      protected: branch && branch.protected === true,
    }))
    .filter((branch) => branch.name !== '')
  const tags = (tagsResult.ok && Array.isArray(tagsResult.data) ? tagsResult.data : [])
    .map((tag) => ({ name: asText(tag && tag.name), sha: asText(tag && tag.commit && tag.commit.sha) }))
    .filter((tag) => tag.name !== '')
  return {
    ok: true,
    repo: {
      fullName: asText(repo.full_name),
      name: asText(repo.name),
      owner: asText(repo.owner && repo.owner.login),
      private: repo.private === true,
      description: asText(repo.description),
      defaultBranch: asText(repo.default_branch),
      stars: Number(repo.stargazers_count) || 0,
      forks: Number(repo.forks_count) || 0,
      openIssues: Number(repo.open_issues_count) || 0,
      watchers: Number(repo.subscribers_count ?? repo.watchers_count) || 0,
      sizeKb: Number(repo.size) || 0,
      archived: repo.archived === true,
      fork: repo.fork === true,
      visibility: asText(repo.visibility),
      starred: starredResult.ok ? true : starredResult.status === 404 ? false : null,
      topics: Array.isArray(repo.topics) ? repo.topics.map((topic) => asText(topic)).filter(Boolean).slice(0, 12) : [],
      htmlUrl: asText(repo.html_url) || `https://github.com/${name}`,
      cloneUrl: asText(repo.clone_url),
      homepage: asText(repo.homepage),
      license: asText(repo.license && repo.license.spdx_id),
      language: asText(repo.language),
      createdAt: asText(repo.created_at),
      updatedAt: asText(repo.updated_at),
      pushedAt: asText(repo.pushed_at),
    },
    commits,
    branches,
    tags,
    readme: readmeText === '' ? null : { name: asText(readme.name) || 'README.md', text: readmeText.slice(0, 20000), truncated: readmeText.length > 20000 },
  }
}

/** `owner/repo`, or '' when the input is not a safe GitHub repository name. */
function githubRepoSlug(fullName) {
  const name = String(fullName ?? '').trim()
  if (!/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(name)) return ''
  const parts = name.split('/')
  if (parts.length !== 2) return ''
  if (parts.some((part) => part === '' || part === '.' || part === '..' || part.length > 100)) return ''
  return name
}

/** Branch names come from selects most of the time, but still reject git-unsafe input. */
function githubBranchName(value) {
  const name = String(value ?? '').trim()
  if (name === '' || name.length > 250) return ''
  if (name.startsWith('-') || name.startsWith('/') || name.endsWith('/') || name.endsWith('.')) return ''
  if (/\s/.test(name) || name.includes('..') || name.includes('@{') || /[~^:?*\[\]\\]/.test(name)) return ''
  return name
}

/** Path segments for GitHub contents endpoints; null when a dot segment is present. */
function githubContentSegments(value) {
  const text = String(value ?? '').trim().replace(/\\/g, '/')
  if (text === '') return []
  const parts = text.split('/').filter((part) => part !== '')
  for (const part of parts) {
    if (part === '.' || part === '..' || part.length > 200) return null
  }
  return parts
}

/** Shape one pull request for the browser without leaking the whole API payload. */
function githubPrSummary(pull) {
  const item = pull && typeof pull === 'object' ? pull : {}
  const head = item.head && typeof item.head === 'object' ? item.head : {}
  const base = item.base && typeof item.base === 'object' ? item.base : {}
  const user = item.user && typeof item.user === 'object' ? item.user : {}
  const headRepo = head.repo && typeof head.repo === 'object' ? head.repo : {}
  const baseRepo = base.repo && typeof base.repo === 'object' ? base.repo : {}
  return {
    number: Number(item.number) || 0,
    title: asText(item.title),
    state: asText(item.state),
    draft: item.draft === true,
    merged: asText(item.merged_at) !== '',
    mergedAt: asText(item.merged_at),
    author: asText(user.login),
    headRef: asText(head.ref),
    headSha: asText(head.sha),
    headRepo: asText(headRepo.full_name),
    baseRef: asText(base.ref),
    baseRepo: asText(baseRepo.full_name),
    htmlUrl: asText(item.html_url),
    createdAt: asText(item.created_at),
    updatedAt: asText(item.updated_at),
    comments: Number(item.comments) || 0,
    commits: Number(item.commits) || 0,
    additions: Number(item.additions) || 0,
    deletions: Number(item.deletions) || 0,
    changedFiles: Number(item.changed_files) || 0,
    mergeable: typeof item.mergeable === 'boolean' ? item.mergeable : null,
    mergeableState: asText(item.mergeable_state),
    labels: (Array.isArray(item.labels) ? item.labels : [])
      .map((label) => asText(label && typeof label === 'object' ? label.name : label))
      .filter((name) => name !== '')
      .slice(0, 10),
  }
}

/** Longest comment body accepted by the composer, matching GitHub's practical limit. */
const GITHUB_PR_COMMENT_MAX = 20000

const GITHUB_PR_STATES = new Set(['open', 'closed', 'all'])
const GITHUB_PR_METHODS = new Set(['merge', 'squash', 'rebase'])

/** Strict PR number: positive integer (or a digit string), never bool/array/float. */
function githubPrNumber(value) {
  const number =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value.trim()) : Number.NaN
  return Number.isInteger(number) && number > 0 && number <= 2_147_483_647 ? number : 0
}

/** List recent pull requests for one repository, 30 per page. */
async function githubPulls(ctx, fullName, requestedState, requestedPage) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(fullName)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const wanted = String(requestedState ?? 'open').trim().toLowerCase()
  const state = GITHUB_PR_STATES.has(wanted) ? wanted : 'open'
  const page = Math.max(1, Math.min(1000, Number(requestedPage) || 1))
  const perPage = 30
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(
    `/repos/${encoded}/pulls?state=${state}&sort=updated&direction=desc&per_page=${perPage}&page=${page}`,
    { token: access.token },
  )
  if (!result.ok) return { ok: false, reason: result.reason ?? 'http-error', detail: result.detail ?? '' }
  const raw = Array.isArray(result.data) ? result.data : []
  const pulls = raw.map(githubPrSummary).filter((pull) => pull.number > 0)
  return { ok: true, repo: name, state, page, perPage, hasMore: raw.length >= perPage, pulls }
}

/** Shape one issue for the browser, excluding pull requests from the Issues API. */
function githubIssueSummary(issue) {
  const item = issue && typeof issue === 'object' ? issue : {}
  return {
    number: Number(item.number) || 0,
    title: asText(item.title),
    state: asText(item.state),
    author: asText(item.user && item.user.login),
    labels: (Array.isArray(item.labels) ? item.labels : [])
      .map((label) => asText(label && typeof label === 'object' ? label.name : label))
      .filter((name) => name !== '')
      .slice(0, 10),
    comments: Number(item.comments) || 0,
    createdAt: asText(item.created_at),
    updatedAt: asText(item.updated_at),
    htmlUrl: asText(item.html_url),
    isPullRequest: Boolean(item.pull_request),
  }
}

/** List repository issues (open/closed/all), 30 per page; pull requests are filtered out. */
async function githubIssues(ctx, fullName, requestedState, requestedPage) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(fullName)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const wanted = String(requestedState ?? 'open').trim().toLowerCase()
  const state = GITHUB_PR_STATES.has(wanted) ? wanted : 'open'
  const page = Math.max(1, Math.min(1000, Number(requestedPage) || 1))
  const perPage = 30
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(
    `/repos/${encoded}/issues?state=${state}&per_page=${perPage}&page=${page}&sort=updated&direction=desc`,
    { token: access.token },
  )
  if (!result.ok) return { ok: false, reason: result.reason ?? 'http-error', detail: result.detail ?? '' }
  const raw = Array.isArray(result.data) ? result.data : []
  const issues = raw
    .filter((item) => item && typeof item === 'object' && !item.pull_request)
    .map(githubIssueSummary)
    .filter((issue) => issue.number > 0 && issue.title !== '')
  return { ok: true, repo: name, state, page, perPage, hasMore: raw.length >= perPage, issues }
}

/** Read one issue's body and up to 50 comments for the inline detail view. */
async function githubIssueDetail(ctx, fullName, requestedNumber) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(fullName)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const number = githubPrNumber(requestedNumber)
  if (number === 0) return { ok: false, reason: 'bad-number' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const [issueResult, commentsResult] = await Promise.all([
    githubRequest(`/repos/${encoded}/issues/${number}`, { token: access.token }),
    githubRequest(`/repos/${encoded}/issues/${number}/comments?per_page=50`, { token: access.token }),
  ])
  if (!issueResult.ok) {
    return {
      ok: false,
      reason: issueResult.status === 404 ? 'issue-not-found' : (issueResult.reason ?? 'http-error'),
      detail: issueResult.detail ?? '',
      status: issueResult.status ?? 0,
    }
  }
  const data = issueResult.data && typeof issueResult.data === 'object' ? issueResult.data : {}
  if (data.pull_request) return { ok: false, reason: 'not-an-issue' }
  const summary = githubIssueSummary(data)
  if (summary.number === 0) return { ok: false, reason: 'issue-not-found' }
  const comments = (commentsResult.ok && Array.isArray(commentsResult.data) ? commentsResult.data : [])
    .filter((comment) => comment && typeof comment === 'object')
    .map((comment) => ({
      id: Number(comment.id) || 0,
      author: asText(comment.user && comment.user.login),
      body: asText(comment.body),
      createdAt: asText(comment.created_at),
      htmlUrl: asText(comment.html_url),
    }))
    .filter((comment) => comment.body !== '')
    .slice(0, 50)
  return {
    ok: true,
    repo: name,
    number,
    issue: Object.assign({}, summary, {
      body: asText(data.body),
      commentList: comments,
      commentsError: commentsResult.ok ? '' : (commentsResult.reason ?? 'http-error'),
    }),
  }
}

/** Strict Actions run id: positive safe integer, returned as a digit string for URLs. */
function githubRunId(value) {
  let text = ''
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value <= 0) return ''
    text = String(value)
  } else if (typeof value === 'string') {
    text = value.trim()
    if (text === '' || text.length > 20 || !/^[1-9]\d*$/.test(text)) return ''
    if (!Number.isSafeInteger(Number(text))) return ''
  } else {
    return ''
  }
  return text
}

/** Search code inside one repository (GitHub code search). */
async function githubCodeSearch(ctx, fullName, rawQuery, requestedPage) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(fullName)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const term = typeof rawQuery === 'string' ? rawQuery.trim() : ''
  if (term === '') return { ok: false, reason: 'missing-query' }
  if (term.length > 256) return { ok: false, reason: 'query-too-long' }
  const page = Math.max(1, Math.min(100, Number(requestedPage) || 1))
  const perPage = 20
  const scope = `repo:${name}`
  const q = encodeURIComponent(`${scope} ${term}`)
  const result = await githubRequest(`/search/code?q=${q}&per_page=${perPage}&page=${page}`, { token: access.token })
  if (!result.ok) {
    const status = result.status ?? 0
    return {
      ok: false,
      reason:
        status === 422
          ? 'bad-query'
          : status === 403 || status === 429
            ? 'rate-limit'
            : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status,
    }
  }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  const items = (Array.isArray(data.items) ? data.items : [])
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      path: asText(item.path),
      name: asText(item.name),
      htmlUrl: asText(item.html_url),
      repo: asText(item.repository && item.repository.full_name),
      fragments: (Array.isArray(item.text_matches) ? item.text_matches : [])
        .map((match) => asText(match && match.fragment))
        .filter((fragment) => fragment !== '')
        .slice(0, 3)
        .map((fragment) => clipText(fragment)),
    }))
    .filter((item) => item.path !== '' && item.htmlUrl !== '')
  return {
    ok: true,
    repo: name,
    q: term,
    page,
    perPage,
    totalCount: Number(data.total_count) || 0,
    incomplete: data.incomplete_results === true,
    items,
  }
}

/** Shape one GitHub release row. */
function githubReleaseSummary(release) {
  const item = release && typeof release === 'object' ? release : {}
  return {
    id: Number(item.id) || 0,
    tagName: asText(item.tag_name),
    name: asText(item.name) || asText(item.tag_name),
    body: asText(item.body).slice(0, 20000),
    draft: item.draft === true,
    prerelease: item.prerelease === true,
    author: asText(item.author && item.author.login),
    publishedAt: asText(item.published_at),
    createdAt: asText(item.created_at),
    htmlUrl: asText(item.html_url),
  }
}

/** List recent GitHub releases for one repository (10 per page). */
async function githubReleases(ctx, fullName, requestedPage) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(fullName)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const page = Math.max(1, Math.min(1000, Number(requestedPage) || 1))
  const perPage = 10
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(`/repos/${encoded}/releases?per_page=${perPage}&page=${page}`, { token: access.token })
  if (!result.ok) return { ok: false, reason: result.reason ?? 'http-error', detail: result.detail ?? '' }
  const raw = Array.isArray(result.data) ? result.data : []
  const releases = raw
    .filter((release) => release && typeof release === 'object')
    .map(githubReleaseSummary)
    .filter((release) => release.id > 0 && release.tagName !== '')
  return { ok: true, repo: name, page, perPage, hasMore: raw.length >= perPage, releases }
}

/** Shape one Actions workflow-run row. */
function githubActionRunSummary(run) {
  const item = run && typeof run === 'object' ? run : {}
  return {
    id: Number(item.id) || 0,
    runNumber: Number(item.run_number) || 0,
    attempt: Number(item.run_attempt) || 0,
    name: asText(item.name),
    title: asText(item.display_title) || asText(item.name),
    event: asText(item.event),
    status: asText(item.status),
    conclusion: asText(item.conclusion),
    branch: asText(item.head_branch),
    headSha: asText(item.head_sha),
    htmlUrl: asText(item.html_url),
    createdAt: asText(item.created_at),
    updatedAt: asText(item.updated_at),
  }
}

/** List recent GitHub Actions workflow runs for one repository (10 per page). */
async function githubActionsRuns(ctx, fullName, requestedPage) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(fullName)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const page = Math.max(1, Math.min(1000, Number(requestedPage) || 1))
  const perPage = 10
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(`/repos/${encoded}/actions/runs?per_page=${perPage}&page=${page}`, { token: access.token })
  if (!result.ok) return { ok: false, reason: result.reason ?? 'http-error', detail: result.detail ?? '' }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  const raw = Array.isArray(data.workflow_runs) ? data.workflow_runs : []
  const runs = raw
    .filter((run) => run && typeof run === 'object')
    .map(githubActionRunSummary)
    .filter((run) => run.id > 0)
  return {
    ok: true,
    repo: name,
    page,
    perPage,
    hasMore: raw.length >= perPage,
    totalCount: Number(data.total_count) || 0,
    runs,
  }
}

/** One Actions run's jobs and steps, used by the inline run detail view. */
async function githubActionsRunDetail(ctx, fullName, requestedRunId) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(fullName)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const runId = githubRunId(requestedRunId)
  if (runId === '') return { ok: false, reason: 'bad-number' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const [runResult, jobsResult] = await Promise.all([
    githubRequest(`/repos/${encoded}/actions/runs/${runId}`, { token: access.token }),
    githubRequest(`/repos/${encoded}/actions/runs/${runId}/jobs?per_page=50`, { token: access.token }),
  ])
  if (!runResult.ok) {
    return {
      ok: false,
      reason: runResult.status === 404 ? 'run-not-found' : (runResult.reason ?? 'http-error'),
      detail: runResult.detail ?? '',
      status: runResult.status ?? 0,
    }
  }
  const data = runResult.data && typeof runResult.data === 'object' ? runResult.data : {}
  const rawJobs = jobsResult.ok && jobsResult.data && Array.isArray(jobsResult.data.jobs) ? jobsResult.data.jobs : []
  const jobs = rawJobs
    .filter((job) => job && typeof job === 'object')
    .map((job) => ({
      id: Number(job.id) || 0,
      name: asText(job.name),
      status: asText(job.status),
      conclusion: asText(job.conclusion),
      startedAt: asText(job.started_at),
      completedAt: asText(job.completed_at),
      htmlUrl: asText(job.html_url),
      steps: (Array.isArray(job.steps) ? job.steps : [])
        .filter((step) => step && typeof step === 'object')
        .map((step) => ({
          number: Number(step.number) || 0,
          name: asText(step.name),
          status: asText(step.status),
          conclusion: asText(step.conclusion),
          startedAt: asText(step.started_at),
          completedAt: asText(step.completed_at),
        }))
        .slice(0, 30),
    }))
    .filter((job) => job.id > 0)
  return {
    ok: true,
    repo: name,
    runId,
    run: githubActionRunSummary(data),
    jobs,
    jobsError: jobsResult.ok ? '' : (jobsResult.reason ?? 'http-error'),
  }
}

/** Open a new issue in one repository and return its summary. */
async function githubIssueCreate(ctx, payload = {}) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(payload.name)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const title = typeof payload.title === 'string' ? payload.title.trim() : ''
  if (title === '') return { ok: false, reason: 'bad-title' }
  if (title.length > 256) return { ok: false, reason: 'title-too-long' }
  const body = typeof payload.body === 'string' ? payload.body.trim() : ''
  if (body.length > GITHUB_PR_COMMENT_MAX) return { ok: false, reason: 'body-too-long' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(`/repos/${encoded}/issues`, {
    token: access.token,
    method: 'POST',
    body: body === '' ? { title } : { title, body },
  })
  if (!result.ok) {
    return {
      ok: false,
      reason:
        result.status === 404
          ? 'bad-repo'
          : result.status === 410
            ? 'issues-disabled'
            : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status: result.status ?? 0,
    }
  }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  return {
    ok: true,
    repo: name,
    issue: {
      number: Number(data.number) || 0,
      title: asText(data.title),
      state: asText(data.state),
      createdAt: asText(data.created_at),
      htmlUrl: asText(data.html_url),
    },
  }
}

/** Fork one repository into the signed-in account. */
async function githubRepoFork(ctx, payload = {}) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(payload.name)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(`/repos/${encoded}/forks`, { token: access.token, method: 'POST', body: {} })
  if (!result.ok) {
    const status = result.status ?? 0
    return {
      ok: false,
      reason: status === 404 ? 'bad-repo' : status === 422 ? 'fork-rejected' : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status,
    }
  }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  return {
    ok: true,
    repo: name,
    fork: {
      fullName: asText(data.full_name),
      htmlUrl: asText(data.html_url) || (asText(data.full_name) ? `https://github.com/${asText(data.full_name)}` : ''),
    },
  }
}

/** Star or unstar one repository for the signed-in account. */
async function githubRepoStar(ctx, payload = {}) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(payload.name)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const star = payload.star === true
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(`/user/starred/${encoded}`, {
    token: access.token,
    method: star ? 'PUT' : 'DELETE',
  })
  if (!result.ok) {
    return {
      ok: false,
      reason: result.status === 404 ? 'bad-repo' : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status: result.status ?? 0,
    }
  }
  return { ok: true, repo: name, starred: star }
}

/** Publish one comment on a pull request or issue and return the created row. */
async function githubPrComment(ctx, payload = {}, notFoundReason = 'pr-not-found') {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(payload.name)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const number = githubPrNumber(payload.number)
  if (number === 0) return { ok: false, reason: 'bad-number' }
  const text = typeof payload.body === 'string' ? payload.body.trim() : ''
  if (text === '') return { ok: false, reason: 'bad-message' }
  if (text.length > GITHUB_PR_COMMENT_MAX) return { ok: false, reason: 'body-too-long' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(`/repos/${encoded}/issues/${number}/comments`, {
    token: access.token,
    method: 'POST',
    body: { body: text },
  })
  if (!result.ok) {
    return {
      ok: false,
      reason: result.status === 404 ? notFoundReason : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status: result.status ?? 0,
    }
  }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  return {
    ok: true,
    repo: name,
    number,
    comment: {
      id: Number(data.id) || 0,
      author: asText(data.user && data.user.login),
      body: asText(data.body).slice(0, 4000),
      createdAt: asText(data.created_at),
      htmlUrl: asText(data.html_url),
    },
  }
}

/** Review events the panel may submit; PENDING is a GitHub draft state, not a submission. */
const GITHUB_PR_REVIEW_EVENTS = new Set(['APPROVE', 'REQUEST_CHANGES', 'COMMENT'])

/** Submit one review on a pull request and return the created row. */
async function githubPrReview(ctx, payload = {}) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(payload.name)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const number = githubPrNumber(payload.number)
  if (number === 0) return { ok: false, reason: 'bad-number' }
  const wanted = typeof payload.event === 'string' ? payload.event.trim().toUpperCase() : ''
  if (!GITHUB_PR_REVIEW_EVENTS.has(wanted)) return { ok: false, reason: 'bad-event' }
  const text = typeof payload.body === 'string' ? payload.body.trim() : ''
  if (text.length > GITHUB_PR_COMMENT_MAX) return { ok: false, reason: 'body-too-long' }
  // GitHub requires a body for COMMENT reviews; REQUEST_CHANGES without a
  // reason is unhelpful to the author, so both need text here.
  if (wanted !== 'APPROVE' && text === '') return { ok: false, reason: 'bad-message' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(`/repos/${encoded}/pulls/${number}/reviews`, {
    token: access.token,
    method: 'POST',
    body: text === '' ? { event: wanted } : { event: wanted, body: text },
  })
  if (!result.ok) {
    const status = result.status ?? 0
    return {
      ok: false,
      reason: status === 404 ? 'pr-not-found' : status === 422 ? 'review-rejected' : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status,
    }
  }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  return {
    ok: true,
    repo: name,
    number,
    review: {
      id: Number(data.id) || 0,
      state: asText(data.state) || wanted,
      author: asText(data.user && data.user.login),
      submittedAt: asText(data.submitted_at),
      htmlUrl: asText(data.html_url),
    },
  }
}

/** Run-level Actions controls the panel may trigger. */
const GITHUB_RUN_ACTIONS = new Map([
  ['rerun', 'rerun'],
  ['rerun_failed', 'rerun-failed-jobs'],
  ['cancel', 'cancel'],
])

/** Re-run or cancel one workflow run; the caller refreshes the list afterwards. */
async function githubActionRunAction(ctx, payload = {}) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(payload.name)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const runId = githubRunId(payload.runId)
  if (runId === '') return { ok: false, reason: 'bad-number' }
  const wanted = typeof payload.action === 'string' ? payload.action.trim().toLowerCase() : ''
  const suffix = GITHUB_RUN_ACTIONS.get(wanted)
  if (!suffix) return { ok: false, reason: 'bad-action' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(`/repos/${encoded}/actions/runs/${runId}/${suffix}`, {
    token: access.token,
    method: 'POST',
  })
  if (!result.ok) {
    const status = result.status ?? 0
    return {
      ok: false,
      reason:
        status === 404
          ? 'run-not-found'
          : status === 409 || status === 422
            ? 'not-actionable'
            : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status,
    }
  }
  return { ok: true, repo: name, runId, action: wanted }
}

/** Read issue comments and reviews for one PR (used by the inline discussion view). */
async function githubPrComments(ctx, fullName, requestedNumber) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(fullName)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const number = githubPrNumber(requestedNumber)
  if (number === 0) return { ok: false, reason: 'bad-number' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const [commentsResult, reviewsResult] = await Promise.all([
    githubRequest(`/repos/${encoded}/issues/${number}/comments?per_page=50`, { token: access.token }),
    githubRequest(`/repos/${encoded}/pulls/${number}/reviews?per_page=30`, { token: access.token }),
  ])
  if (!commentsResult.ok) {
    return {
      ok: false,
      reason: commentsResult.status === 404 ? 'pr-not-found' : (commentsResult.reason ?? 'http-error'),
      detail: commentsResult.detail ?? '',
      status: commentsResult.status ?? 0,
    }
  }
  const comments = (Array.isArray(commentsResult.data) ? commentsResult.data : [])
    .filter((comment) => comment && typeof comment === 'object')
    .map((comment) => ({
      id: Number(comment.id) || 0,
      author: asText(comment.user && comment.user.login),
      body: asText(comment.body),
      createdAt: asText(comment.created_at),
      htmlUrl: asText(comment.html_url),
    }))
    .filter((comment) => comment.body !== '')
    .slice(0, 50)
  const reviews = (reviewsResult.ok && Array.isArray(reviewsResult.data) ? reviewsResult.data : [])
    .filter((review) => review && typeof review === 'object')
    .map((review) => ({
      id: Number(review.id) || 0,
      author: asText(review.user && review.user.login),
      state: asText(review.state),
      body: asText(review.body),
      submittedAt: asText(review.submitted_at),
      htmlUrl: asText(review.html_url),
    }))
    .slice(0, 30)
  return {
    ok: true,
    repo: name,
    number,
    comments,
    reviews,
    reviewsError: reviewsResult.ok ? '' : (reviewsResult.reason ?? 'http-error'),
  }
}

/** One PR's mergeability/detail, used by the merge confirmation before merging. */
async function githubPrDetail(ctx, fullName, requestedNumber) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(fullName)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const number = githubPrNumber(requestedNumber)
  if (number === 0) return { ok: false, reason: 'bad-number' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const [result, filesResult] = await Promise.all([
    githubRequest(`/repos/${encoded}/pulls/${number}`, { token: access.token }),
    githubRequest(`/repos/${encoded}/pulls/${number}/files?per_page=50`, { token: access.token }),
  ])
  if (!result.ok) {
    return {
      ok: false,
      reason: result.status === 404 ? 'pr-not-found' : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status: result.status ?? 0,
    }
  }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  const files = (filesResult.ok && Array.isArray(filesResult.data) ? filesResult.data : [])
    .map((file) => ({
      filename: asText(file && file.filename),
      status: asText(file && file.status),
      additions: Number(file && file.additions) || 0,
      deletions: Number(file && file.deletions) || 0,
      changes: Number(file && file.changes) || 0,
      blobUrl: asText(file && file.blob_url),
    }))
    .filter((file) => file.filename !== '')
    .slice(0, 50)
  const headSha = asText(data.head && data.head.sha)
  let checks = []
  if (headSha !== '') {
    const checksResult = await githubRequest(
      `/repos/${encoded}/commits/${encodeURIComponent(headSha)}/check-runs?per_page=20`,
      { token: access.token },
    )
    if (checksResult.ok && checksResult.data && Array.isArray(checksResult.data.check_runs)) {
      checks = checksResult.data.check_runs
        .filter((run) => run && typeof run === 'object')
        .map((run) => ({
          name: asText(run.name),
          status: asText(run.status),
          conclusion: asText(run.conclusion),
          htmlUrl: asText(run.html_url),
        }))
        .filter((run) => run.name !== '')
        .slice(0, 20)
    }
  }
  return {
    ok: true,
    repo: name,
    number,
    pr: {
      ...githubPrSummary(data),
      body: asText(data.body),
      baseDefault: asText(data.base && data.base.repo && data.base.repo.default_branch),
      files,
      checks,
    },
  }
}

/** Open a pull request from a head branch into a base branch. */
async function githubPrCreate(ctx, payload = {}) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(payload.name)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const title = String(payload.title ?? '').replace(/\r/g, '').trim()
  if (title === '' || title.includes('\n')) return { ok: false, reason: 'bad-title' }
  if (title.length > 256) return { ok: false, reason: 'title-too-long' }
  const head = githubBranchName(payload.head)
  const base = githubBranchName(payload.base)
  if (head === '' || base === '') return { ok: false, reason: 'bad-branch' }
  if (head === base) return { ok: false, reason: 'same-branch' }
  const body = typeof payload.body === 'string' ? payload.body.replace(/\r/g, '') : ''
  if (body.length > 65536) return { ok: false, reason: 'body-too-long' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const result = await githubRequest(`/repos/${encoded}/pulls`, {
    token: access.token,
    method: 'POST',
    body: { title, head, base, body, draft: payload.draft === true },
  })
  if (!result.ok) {
    return {
      ok: false,
      reason: result.status === 422 ? 'invalid-pr' : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status: result.status ?? 0,
    }
  }
  const created = result.data && typeof result.data === 'object' ? result.data : {}
  return {
    ok: true,
    repo: name,
    number: Number(created.number) || 0,
    title: asText(created.title),
    head,
    base,
    draft: created.draft === true,
    htmlUrl: asText(created.html_url),
  }
}

/** Merge one open PR; an optional branch delete never turns a successful merge into a failure. */
async function githubPrMerge(ctx, payload = {}) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(payload.name)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const number = githubPrNumber(payload.number)
  if (number === 0) return { ok: false, reason: 'bad-number' }
  const rawMethod = payload.method
  let method = 'merge'
  if (rawMethod !== undefined && rawMethod !== null && String(rawMethod).trim() !== '') {
    const wantedMethod = String(rawMethod).trim().toLowerCase()
    if (!GITHUB_PR_METHODS.has(wantedMethod)) return { ok: false, reason: 'bad-method' }
    method = wantedMethod
  }
  const deleteBranch = payload.deleteBranch === true
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const pullResult = await githubRequest(`/repos/${encoded}/pulls/${number}`, { token: access.token })
  if (!pullResult.ok) {
    return {
      ok: false,
      reason: pullResult.status === 404 ? 'pr-not-found' : (pullResult.reason ?? 'http-error'),
      detail: pullResult.detail ?? '',
      status: pullResult.status ?? 0,
    }
  }
  const pull = pullResult.data && typeof pullResult.data === 'object' ? pullResult.data : {}
  if (asText(pull.merged_at) !== '' || pull.merged === true) {
    return {
      ok: true,
      repo: name,
      number,
      merged: true,
      alreadyMerged: true,
      method,
      sha: asText(pull.merge_commit_sha),
      branchDeleted: false,
      branchDeleteReason: '',
    }
  }
  if (asText(pull.state) !== 'open') {
    return { ok: false, reason: 'not-open', detail: asText(pull.state) }
  }
  const mergeResult = await githubRequest(`/repos/${encoded}/pulls/${number}/merge`, {
    token: access.token,
    method: 'PUT',
    body: { merge_method: method },
  })
  if (!mergeResult.ok) {
    const status = mergeResult.status ?? 0
    return {
      ok: false,
      reason: status === 405 || status === 409 ? 'not-mergeable' : (mergeResult.reason ?? 'http-error'),
      detail: mergeResult.detail ?? '',
      status,
    }
  }
  const merged = mergeResult.data && typeof mergeResult.data === 'object' ? mergeResult.data : {}
  if (merged.merged !== true) {
    return { ok: false, reason: 'not-mergeable', detail: asText(merged.message) }
  }
  let branchDeleted = false
  let branchDeleteReason = ''
  if (deleteBranch) {
    const head = pull.head && typeof pull.head === 'object' ? pull.head : {}
    const base = pull.base && typeof pull.base === 'object' ? pull.base : {}
    const headRef = asText(head.ref)
    const headRepo = asText(head.repo && head.repo.full_name)
    const baseRef = asText(base.ref)
    const baseDefault = asText(base.repo && base.repo.default_branch)
    if (headRepo === '' || headRepo.toLowerCase() !== name.toLowerCase()) {
      branchDeleteReason = 'fork'
    } else if (headRef === '' || headRef === baseRef || headRef === baseDefault || githubBranchName(headRef) === '') {
      branchDeleteReason = 'base-branch'
    } else {
      const refPath = headRef.split('/').map((part) => encodeURIComponent(part)).join('/')
      const deleted = await githubRequest(`/repos/${encoded}/git/refs/heads/${refPath}`, {
        token: access.token,
        method: 'DELETE',
      })
      if (deleted.ok) branchDeleted = true
      else if (deleted.status === 404) branchDeleted = true
      else if (deleted.status === 422) {
        const detail = String(deleted.detail ?? '')
        if (/does not exist|not exist|already deleted/i.test(detail)) branchDeleted = true
        else if (/protected/i.test(detail)) branchDeleteReason = 'protected'
        else branchDeleteReason = 'invalid-branch'
      } else branchDeleteReason = deleted.reason ?? 'http-error'
    }
  }
  return {
    ok: true,
    repo: name,
    number,
    merged: true,
    alreadyMerged: false,
    method,
    sha: asText(merged.sha),
    message: asText(merged.message),
    branchDeleted,
    branchDeleteReason,
  }
}

/** Close or reopen one PR (never a merged one). */
async function githubPrSetState(ctx, payload = {}) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = githubRepoSlug(payload.name)
  if (name === '') return { ok: false, reason: 'bad-repo' }
  const number = githubPrNumber(payload.number)
  if (number === 0) return { ok: false, reason: 'bad-number' }
  const wanted = String(payload.state ?? '').trim().toLowerCase()
  if (wanted !== 'open' && wanted !== 'closed') return { ok: false, reason: 'bad-state' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const pullResult = await githubRequest(`/repos/${encoded}/pulls/${number}`, { token: access.token })
  if (!pullResult.ok) {
    return {
      ok: false,
      reason: pullResult.status === 404 ? 'pr-not-found' : (pullResult.reason ?? 'http-error'),
      detail: pullResult.detail ?? '',
      status: pullResult.status ?? 0,
    }
  }
  const pull = pullResult.data && typeof pullResult.data === 'object' ? pullResult.data : {}
  if (asText(pull.merged_at) !== '' || pull.merged === true) {
    return { ok: false, reason: 'already-merged', detail: '' }
  }
  const current = asText(pull.state)
  if (current === wanted) {
    return { ok: true, repo: name, number, state: wanted, unchanged: true, title: asText(pull.title) }
  }
  const result = await githubRequest(`/repos/${encoded}/pulls/${number}`, {
    token: access.token,
    method: 'PATCH',
    body: { state: wanted },
  })
  if (!result.ok) {
    return {
      ok: false,
      reason: result.status === 422 ? 'invalid-state' : (result.reason ?? 'http-error'),
      detail: result.detail ?? '',
      status: result.status ?? 0,
    }
  }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  return { ok: true, repo: name, number, state: wanted, unchanged: false, title: asText(data.title) }
}

/** Directories a local repository scan never descends into. */
const LOCAL_SCAN_SKIP = new Set([
  'node_modules', '.git', '.hg', '.svn', 'AppData', 'Windows', 'Program Files', 'Program Files (x86)',
  'ProgramData', '$Recycle.Bin', 'System Volume Information', '.cache', '.vscode', '.idea',
  'target', 'dist', 'build', '.next', '.venv', 'venv', 'vendor', 'Library', 'Applications',
])
/** Roots the scan walks: explicit request, then config, then env, then sensible defaults. */
function localScanRoots(config, explicit) {
  const ask = Array.isArray(explicit) ? explicit : []
  const fromConfig = Array.isArray(config.localScanRoots) ? config.localScanRoots : []
  const fromEnv = String(process.env.DSH_GIT_BAR_SCAN_ROOTS ?? '')
    .split(/[;,]/)
    .map((value) => value.trim())
    .filter(Boolean)
  const chosen = ask.length > 0 ? ask : fromConfig.length > 0 ? fromConfig : fromEnv.length > 0 ? fromEnv : [config.cloneRoot, join(homedir(), 'Documents')]
  const roots = []
  for (const value of chosen) {
    if (typeof value !== 'string' || value.trim() === '') continue
    let resolved = ''
    try {
      resolved = resolvePath(value)
    } catch {
      continue
    }
    if (!roots.includes(resolved)) roots.push(resolved)
  }
  return roots
}

/** One repository's local state, as the local panel shows it. */
async function describeLocalRepo(repoPath) {
  const [branch, head, status, remote] = await Promise.all([
    git(repoPath, ['rev-parse', '--abbrev-ref', 'HEAD'], 8000),
    git(repoPath, ['log', '-1', '--format=%H%x1f%s%x1f%an%x1f%aI'], 8000),
    git(repoPath, ['status', '--porcelain'], 12_000),
    git(repoPath, ['remote', 'get-url', 'origin'], 8000),
  ])
  const parts = head.failed ? [] : head.out.trim().split('\x1f')
  const dirtyLines = status.failed ? [] : status.out.split('\n').filter((line) => line.trim() !== '')
  const name = repoPath.split(/[\\/]/).filter(Boolean).pop() ?? repoPath
  return {
    path: repoPath,
    name,
    branch: branch.failed ? '' : branch.out.trim(),
    remote: remote.failed ? '' : remote.out.trim(),
    commit: parts.length >= 4 ? { hash: parts[0], subject: parts[1], author: parts[2], date: parts[3] } : null,
    dirty: dirtyLines.length,
    exists: true,
  }
}

/** Last local scan, served without rescanning until it goes stale. */
let localScanCache = { at: 0, value: null }

/** Normalise a user-supplied absolute directory path; empty when unusable. */
function resolveLocalPath(raw) {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (text === '' || !isAbsolute(text)) return ''
  try {
    return resolvePath(text)
  } catch {
    return ''
  }
}

/** Short-lived caches so re-opening a local repo feels instant. */
const localDetailCache = new Map()
const localGraphCache = new Map()
const LOCAL_VIEW_TTL_MS = 15_000

function cachedLocalView(cache, key) {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() - entry.at > LOCAL_VIEW_TTL_MS) {
    cache.delete(key)
    return null
  }
  return entry.value
}

function rememberLocalView(cache, key, value) {
  cache.set(key, { at: Date.now(), value })
  if (cache.size > 200) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
}

/** One local checkout's git facts, for the local panel's detail view. */
async function localRepoDetail(ctx, rawPath, options = {}) {
  const target = resolveLocalPath(rawPath)
  if (target === '') return { ok: false, reason: 'bad-path' }
  const cacheKey = process.platform === 'win32' ? target.toLowerCase() : target
  if (options.fresh !== true) {
    const cached = cachedLocalView(localDetailCache, cacheKey)
    if (cached) return cached
  }
  const toplevel = await git(target, ['rev-parse', '--show-toplevel'], 8000)
  if (toplevel.failed) return { ok: false, reason: 'not-a-repository' }
  let root = target
  try {
    root = resolvePath(toplevel.out.trim() || target)
  } catch {
    root = toplevel.out.trim() || target
  }
  const [state, branchInfo, remote, remotesRaw, tagsRaw, head] = await Promise.all([
    collectState(root),
    collectBranches(root),
    git(root, ['remote', 'get-url', 'origin'], 8000),
    git(root, ['remote', '-v'], 8000),
    git(root, ['for-each-ref', 'refs/tags', '--sort=-committerdate', '--count', '60', '--format=%(refname:short)\u001f%(objectname:short)'], 8000),
    git(root, ['rev-parse', 'HEAD'], 8000),
  ])
  const tags = []
  if (!tagsRaw.failed) {
    for (const line of tagsRaw.out.split('\n')) {
      if (!line.trim()) continue
      const cells = line.split('\u001f')
      if (cells[0]) tags.push({ name: cells[0], hash: cells[1] ?? '' })
    }
  }
  const remotes = []
  if (!remotesRaw.failed) {
    for (const line of remotesRaw.out.split('\n')) {
      const match = line.match(/^(\S+)\s+(.+?)\s+\((fetch|push)\)$/)
      if (!match) continue
      if (!remotes.some((entry) => entry.name === match[1])) remotes.push({ name: match[1], url: match[2] })
    }
  }
  const value = {
    ok: state.ok === true,
    path: root,
    state,
    branches: branchInfo && Array.isArray(branchInfo.branches) ? branchInfo.branches : [],
    tags,
    current: branchInfo && typeof branchInfo.current === 'string' ? branchInfo.current : '',
    detached: Boolean(branchInfo && branchInfo.detached),
    remote: remote.failed ? '' : remote.out.trim(),
    remotes,
    head: head.failed ? '' : head.out.trim(),
  }
  rememberLocalView(localDetailCache, cacheKey, value)
  return value
}

/** Commit graph for one local checkout (lanes, refs, subjects). */
async function localRepoGraph(rawPath, limit) {
  const target = resolveLocalPath(rawPath)
  if (target === '') return { ok: false, reason: 'bad-path' }
  const size = Number(limit) || 30
  const cacheKey = `${process.platform === 'win32' ? target.toLowerCase() : target}#${size}`
  const cached = cachedLocalView(localGraphCache, cacheKey)
  if (cached) return cached
  const toplevel = await git(target, ['rev-parse', '--show-toplevel'], 8000)
  if (toplevel.failed) return { ok: false, reason: 'not-a-repository' }
  let root = target
  try {
    root = resolvePath(toplevel.out.trim() || target)
  } catch {
    root = toplevel.out.trim() || target
  }
  const graph = await collectGraph(root, size, {})
  const value = { ok: graph.ok === true, path: root, graph }
  rememberLocalView(localGraphCache, cacheKey, value)
  return value
}

/** Ask the OS for a folder: Windows folder picker, macOS choose, Linux zenity. */
function pickLocalFolder(timeoutMs = 180_000) {
  return new Promise((done) => {
    let settled = false
    let child = null
    const finish = (value) => {
      if (settled) return
      settled = true
      try {
        if (child && typeof child.kill === 'function') child.kill()
      } catch {
        /* ignore */
      }
      done(value)
    }
    try {
      if (process.platform === 'win32') {
        // OpenFileDialog is the Explorer-style shell dialog; in "pick a folder"
        // mode the user navigates like a file manager and confirms, and we take
        // the containing directory of the placeholder name.
        const script = [
          'Add-Type -AssemblyName System.Windows.Forms | Out-Null',
          '$dialog = New-Object System.Windows.Forms.OpenFileDialog',
          "$dialog.Title = '选择要扫描的 Git 目录（进入目标文件夹后点击“打开”）'",
          "$dialog.FileName = '选择此文件夹'",
          '$dialog.CheckFileExists = $false',
          '$dialog.CheckPathExists = $true',
          '$dialog.ValidateNames = $false',
          'if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write([System.IO.Path]::GetDirectoryName($dialog.FileName)) } else { exit 3 }',
        ].join('; ')
        child = spawn('powershell.exe', ['-NoProfile', '-STA', '-Command', script], { windowsHide: true })
      } else if (process.platform === 'darwin') {
        const script = 'POSIX path of (choose folder with prompt "选择要扫描的 Git 目录")'
        child = spawn('osascript', ['-e', script], { windowsHide: true })
      } else {
        child = spawn('zenity', ['--file-selection', '--directory', '--title=选择要扫描的 Git 目录'], { windowsHide: true })
      }
    } catch (error) {
      finish({ ok: false, reason: 'unavailable', detail: clipText(error && error.message ? error.message : error) })
      return
    }
    let stdout = ''
    let stderr = ''
    try {
      child.stdout.on('data', (chunk) => {
        stdout += String(chunk)
      })
      child.stderr.on('data', (chunk) => {
        stderr += String(chunk)
      })
      child.on('error', () => finish({ ok: false, reason: 'unavailable' }))
      child.on('close', (code) => {
        const selected = stdout.trim()
        if (code === 0 && selected !== '') finish({ ok: true, path: selected })
        else if (code === 3) finish({ ok: false, reason: 'cancelled' })
        else finish({ ok: false, reason: 'cancelled', detail: clipText(stderr) })
      })
      setTimeout(() => finish({ ok: false, reason: 'timeout' }), Math.max(5000, Number(timeoutMs) || 180_000))
    } catch {
      finish({ ok: false, reason: 'unavailable' })
    }
  })
}

/** Resolve the top level of a local checkout, or an error reason. */
async function localRepoRoot(rawPath) {
  const target = resolveLocalPath(rawPath)
  if (target === '') return { ok: false, reason: 'bad-path' }
  const toplevel = await git(target, ['rev-parse', '--show-toplevel'], 8000)
  if (toplevel.failed) return { ok: false, reason: 'not-a-repository' }
  let root = target
  try {
    root = resolvePath(toplevel.out.trim() || target)
  } catch {
    root = toplevel.out.trim() || target
  }
  return { ok: true, root }
}

/** One directory of a GitHub repository, for the file browser. */
async function githubTree(ctx, fullName, dir, ref) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = String(fullName ?? '').trim()
  if (githubRepoSlug(name) === '') return { ok: false, reason: 'bad-repo' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const segments = githubContentSegments(dir)
  if (segments === null) return { ok: false, reason: 'bad-path' }
  const suffix = segments.length > 0 ? `/${segments.map((part) => encodeURIComponent(part)).join('/')}` : ''
  const query = ref ? `?ref=${encodeURIComponent(ref)}` : ''
  const result = await githubRequest(`/repos/${encoded}/contents${suffix}${query}`, { token: access.token })
  if (!result.ok) return { ok: false, reason: result.reason ?? 'http-error', detail: result.detail ?? '' }
  const list = Array.isArray(result.data) ? result.data : [result.data]
  const entries = list
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      name: asText(item.name),
      path: asText(item.path),
      type: item.type === 'dir' ? 'dir' : 'file',
      size: Number(item.size) || 0,
    }))
    .filter((item) => item.name !== '')
    .sort((left, right) => (left.type === right.type ? left.name.localeCompare(right.name) : left.type === 'dir' ? -1 : 1))
  return { ok: true, repo: name, path: segments.join('/'), entries }
}

/** One text file of a GitHub repository (README/代码预览). */
async function githubFile(ctx, fullName, filePath, ref) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const name = String(fullName ?? '').trim()
  if (githubRepoSlug(name) === '') return { ok: false, reason: 'bad-repo' }
  const relative = githubContentSegments(filePath)
  if (relative === null || relative.length === 0) return { ok: false, reason: 'bad-path' }
  const encoded = name.split('/').map((part) => encodeURIComponent(part)).join('/')
  const query = ref ? `?ref=${encodeURIComponent(ref)}` : ''
  const result = await githubRequest(`/repos/${encoded}/contents/${relative.map((part) => encodeURIComponent(part)).join('/')}${query}`, { token: access.token })
  if (!result.ok) return { ok: false, reason: result.reason ?? 'http-error', detail: result.detail ?? '' }
  const data = result.data && typeof result.data === 'object' ? result.data : {}
  if (data.type !== 'file') return { ok: false, reason: 'not-a-file' }
  let text = ''
  try {
    if (data.encoding === 'base64' && typeof data.content === 'string') {
      text = Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8')
    } else if (typeof data.content === 'string') {
      text = data.content
    }
  } catch {
    text = ''
  }
  const binary = text.includes('\u0000')
  return {
    ok: true,
    path: asText(data.path),
    name: asText(data.name),
    size: Number(data.size) || 0,
    binary,
    text: binary ? '' : text.slice(0, 300_000),
    truncated: !binary && text.length > 300_000,
  }
}

/** One directory of a local checkout. */
async function localTree(rawPath, dir) {
  const info = await localRepoRoot(rawPath)
  if (!info.ok) return info
  const root = info.root
  const relative = String(dir ?? '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
  let target = root
  if (relative !== '') {
    const safe = relativePath(relative, root)
    if (safe === null) return { ok: false, reason: 'bad-path' }
    target = join(root, safe)
  }
  const entriesRaw = await readdir(target, { withFileTypes: true }).catch(() => null)
  if (entriesRaw === null) return { ok: false, reason: 'missing' }
  // Annotate changed files with their porcelain status (M/A/D/R/U).
  const statusMap = new Map()
  const statusResult = await git(root, ['status', '--porcelain=v1', '-z'], 15_000)
  if (!statusResult.failed) {
    for (const entry of statusResult.out.split('\u0000')) {
      if (entry.length < 4) continue
      const xy = entry.slice(0, 2)
      const filePath = entry.slice(3).replace(/\\/g, '/')
      if (!filePath) continue
      let letter = ''
      if (xy === '??') letter = 'U'
      else if (xy.includes('U') || xy === 'AA' || xy === 'DD') letter = '!'
      else if (xy.includes('R') || xy.includes('C')) letter = 'R'
      else if (xy.includes('A')) letter = 'A'
      else if (xy.includes('D')) letter = 'D'
      else if (xy.includes('M') || xy.includes('T')) letter = 'M'
      if (letter) statusMap.set(filePath, letter)
    }
  }
  const entries = entriesRaw
    .filter((entry) => entry.name !== '.git')
    .map((entry) => {
      const entryPath = relative === '' ? entry.name : `${relative}/${entry.name}`
      return {
        name: entry.name,
        path: entryPath,
        type: entry.isDirectory() ? 'dir' : 'file',
        size: 0,
        status: statusMap.get(entryPath) || '',
      }
    })
    .sort((left, right) => (left.type === right.type ? left.name.localeCompare(right.name) : left.type === 'dir' ? -1 : 1))
  return { ok: true, path: relative, entries }
}

/** One text file of a local checkout. */
async function localFile(rawPath, filePath) {
  const info = await localRepoRoot(rawPath)
  if (!info.ok) return info
  const root = info.root
  const relative = String(filePath ?? '').replace(/\\/g, '/')
  const safe = relativePath(relative, root)
  if (safe === null) return { ok: false, reason: 'bad-path' }
  let buffer
  try {
    buffer = await readFile(join(root, safe))
  } catch {
    return { ok: false, reason: 'missing' }
  }
  if (buffer.length > 600_000) return { ok: false, reason: 'too-large', size: buffer.length }
  const binary = buffer.includes(0)
  const text = binary ? '' : buffer.toString('utf8')
  return { ok: true, path: relative, binary, size: buffer.length, text: text.slice(0, 300_000), truncated: text.length > 300_000 }
}

/** Read a bounded workspace sample and derive content-aware next-step suggestions. */
async function collectContentSuggestions(cwd) {
  const root = typeof cwd === 'string' ? cwd : ''
  if (root === '') return []
  let entries = []
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch {
    return []
  }
  const names = entries.map((entry) => entry.name)
  const suggestions = []
  let packageJson = null
  if (names.includes('package.json')) {
    try {
      packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
    } catch {
      packageJson = null
    }
  }
  const readmeName = names.find((name) => /^readme(\.[a-z]+)?$/i.test(name))
  if (readmeName) {
    try {
      const readme = await readFile(join(root, readmeName), 'utf8')
      const headings = (readme.match(/^#{1,6}\s+(.+)$/gm) || []).map((line) => line.replace(/^#+\s*/, '').trim())
      const joined = headings.join(' | ')
      if (!/安装|install|使用|usage|测试|test/i.test(joined)) {
        suggestions.push({
          id: 'content-readme',
          title: '完善 README 的安装与测试说明',
          source: 'workspace',
          detail: 'README 目前缺少安装、使用或测试章节（现有标题：' + (joined.slice(0, 80) || '无') + '）。建议补齐运行命令、环境要求和验证步骤，方便别人接手。',
          prompt: '请检查当前项目的 README，补齐安装、使用和测试章节：写清环境要求、运行命令、验证步骤和常见问题；只补充实际存在的内容，不要编造命令。',
        })
      }
    } catch {
      /* ignore unreadable readme */
    }
  }
  if (packageJson && packageJson.scripts && typeof packageJson.scripts === 'object') {
    const scripts = Object.keys(packageJson.scripts).filter((key) => typeof packageJson.scripts[key] === 'string')
    const testScript = scripts.find((key) => key === 'test' || key === 'check' || key === 'lint')
    if (testScript) {
      suggestions.push({
        id: 'content-script',
        title: '运行 ' + testScript + ' 脚本验证改动',
        source: 'workspace',
        detail: 'package.json 定义了 ' + testScript + ' 脚本「' + String(packageJson.scripts[testScript]).slice(0, 90) + '」。建议先运行它，把失败用例和命令记录下来，再逐项修复并回归。',
        prompt: '请运行当前项目的 ' + testScript + ' 脚本（' + String(packageJson.scripts[testScript]).slice(0, 120) + '），记录失败项和复现命令；修复可稳定复现的问题后重新回归，并汇报结果。',
      })
    } else if (names.some((name) => ['src', 'app', 'lib', 'packages'].includes(name))) {
      suggestions.push({
        id: 'content-test-script',
        title: '补充最小测试脚本',
        source: 'workspace',
        detail: 'package.json 没有 test/check 脚本，但工作区包含源码目录。建议先补一个可运行的测试或检查命令，让后续改动有最基本的验证入口。',
        prompt: '请检查当前项目的源码结构，为最核心的模块设计并补一个最小可运行的测试/检查脚本，更新 package.json 的 scripts，并实际运行确认通过。',
      })
    }
  }
  const textFiles = []
  const skipNames = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next', '__pycache__', 'vendor', '.cache'])
  async function walk(dir, depth) {
    if (depth > 3 || textFiles.length >= 80) return
    let list = []
    try {
      list = await readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of list) {
      if (textFiles.length >= 80) break
      if (entry.name.startsWith('.') && depth === 0) continue
      if (skipNames.has(entry.name)) continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        await walk(full, depth + 1)
        continue
      }
      if (!/\.(js|mjs|cjs|ts|tsx|jsx|py|go|rs|java|kt|cs|php|rb|swift|md|yaml|yml|toml)$/i.test(entry.name)) continue
      textFiles.push(full)
    }
  }
  await walk(root, 0)
  const todoSuggestions = []
  for (const file of textFiles) {
    if (todoSuggestions.length >= 2) break
    try {
      const source = await readFile(file, 'utf8')
      const lines = source.split(/\r?\n/)
      for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
        const match = /(?:\/\/|#|\/\*|<!--)\s*(TODO|FIXME|HACK)\b[:\s-]*(.{0,90})/i.exec(lines[lineIndex])
        if (!match) continue
        const relative = file.startsWith(root) ? file.slice(root.length).replace(/^[\\/]+/, '').replace(/\\/g, '/') : file
        const note = (match[2] || '').trim() || match[1].toUpperCase()
        todoSuggestions.push({
          id: 'content-todo-' + todoSuggestions.length,
          title: '处理 ' + relative + ' 的 ' + match[1].toUpperCase(),
          source: 'workspace',
          detail: '在 ' + relative + ' 第 ' + (lineIndex + 1) + ' 行发现「' + note.slice(0, 80) + '」。建议先确认这个待办是否仍然需要，再补实现或验证，完成后更新标记。',
          prompt: '请查看 ' + relative + ' 第 ' + (lineIndex + 1) + ' 行的 ' + match[1].toUpperCase() + '「' + note + '」，判断是否仍然需要处理；如果需要，请实现并补充验证，完成后移除或更新该标记。',
        })
        break
      }
    } catch {
      /* skip unreadable file */
    }
  }
  suggestions.unshift(...todoSuggestions)
  if (suggestions.length === 0) {
    const sourceNames = textFiles.slice(0, 4).map((file) => file.startsWith(root) ? file.slice(root.length).replace(/^[\\/]+/, '').replace(/\\/g, '/') : file)
    if (sourceNames.length > 0) {
      suggestions.push({
        id: 'content-structure',
        title: '梳理源码结构与最小改动范围',
        source: 'workspace',
        detail: '工作区包含 ' + sourceNames.join('、') + ' 等文件。建议先定位本次需求对应的入口模块和依赖关系，再决定最小改动范围，避免牵一发动全身。',
        prompt: '请梳理当前工作区的源码结构，重点查看 ' + sourceNames.join('、') + '，定位本次需求可能涉及的入口模块和依赖关系，并给出最小改动范围与实施顺序。',
      })
    }
  }
  return suggestions.slice(0, 4)
}

/** Pull remote repository description/topics/issues into a recommendation when signed in. */
async function collectRemoteContentSuggestions(ctx, remote) {
  try {
    const parsed = parseGithubRepo(remote)
    if (!parsed || parsed.kind !== 'github') return []
    const access = await githubAccessToken(ctx)
    if (!access.token) return []
    const result = await githubRequest('/repos/' + encodeURIComponent(parsed.owner) + '/' + encodeURIComponent(parsed.name), { token: access.token })
    if (!result.ok || !result.data || typeof result.data !== 'object') return []
    const repo = result.data
    const topics = Array.isArray(repo.topics) ? repo.topics.slice(0, 4).join('、') : ''
    const description = typeof repo.description === 'string' ? repo.description.trim() : ''
    if (!description && topics === '' && !repo.open_issues_count) return []
    const language = typeof repo.language === 'string' ? repo.language : '未知语言'
    const issueCount = Number(repo.open_issues_count) || 0
    return [{
      id: 'content-remote',
      title: '结合远端仓库说明检查项目',
      source: 'remote',
      detail: '远端仓库「' + parsed.owner + '/' + parsed.name + '」描述为「' + (description || '暂无描述') + '」，主要语言 ' + language + '，开放 issue ' + issueCount + ' 个' + (topics ? '，主题：' + topics : '') + '。建议对照这些信息检查本地 README 和功能覆盖，并列出可推进的 issue 或文档改进。',
      prompt: '请查看远端仓库 ' + parsed.owner + '/' + parsed.name + ' 的描述、主题和开放 issue（当前 ' + issueCount + ' 个），对照当前工作区检查文档和功能覆盖情况，列出最值得推进的 2-3 项改进并说明理由。',
    }]
  } catch (error) {
    return []
  }
}

/** Ask the session's default model for a small, context-aware suggestion set. */
async function maybeLlmSuggestions(ctx, context) {
  if (process.env.DSH_GIT_BAR_SUGGESTIONS_LLM === 'off') return []
  try {
    if (!ctx || typeof ctx.get !== 'function') return []
    const llm = ctx.get('llm')
    const selector = ctx.get('agentDefaultModel')
    if (!llm || typeof llm.stream !== 'function' || !selector || typeof selector.currentSelection !== 'function') return []
    const selection = selector.currentSelection()
    if (!selection || typeof selection.provider !== 'string' || typeof selection.model !== 'string') return []
    const prompt = [
      '你是代码仓库的资深开发助手。根据下面提供的真实工作区/远端仓库信息，给出最多 3 条具体、可执行的后续建议。',
      '要求：',
      '1. 必须引用具体文件、提交、分支、远端状态或扫描到的内容，不要空泛套话；',
      '2. detail 用 2-3 句中文说明「来源（当前工作区或远端 Git）」、依据和为什么值得做；',
      '3. prompt 是用户点击建议后直接发送给模型的完整指令，包含检查/修改/验证/汇报步骤；',
      '4. title 不超过 30 个汉字；',
      '5. 只输出 JSON 数组，不要 Markdown 代码块，格式：[{"title":"...","detail":"...","prompt":"...","source":"workspace"|"remote"}]。',
      '',
      '工作区信息：' + JSON.stringify(context, null, 2),
    ].join('\n')
    const controller = typeof AbortController === 'function' ? new AbortController() : null
    const timer = controller ? setTimeout(() => controller.abort(), 12_000) : null
    try {
      const stream = llm.stream({
        provider: selection.provider,
        model: selection.model,
        system: '你是严谨的代码仓库助手，只输出要求的 JSON。',
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
        maxTokens: 900,
        temperature: 0.6,
        signal: controller ? controller.signal : undefined,
      })
      let output = ''
      for await (const chunk of stream) {
        if (chunk && chunk.type === 'text-delta' && typeof chunk.text === 'string') output += chunk.text
        if (chunk && chunk.type === 'finish' && chunk.reason && chunk.reason.kind !== 'stop') break
        if (output.length > 12_000) break
      }
      const start = output.indexOf('[')
      const end = output.lastIndexOf(']')
      if (start < 0 || end <= start) return []
      const parsed = JSON.parse(output.slice(start, end + 1))
      if (!Array.isArray(parsed)) return []
      return parsed
        .filter((item) => item && typeof item.title === 'string' && typeof item.prompt === 'string')
        .slice(0, 3)
        .map((item, index) => ({
          id: 'llm-' + index,
          title: item.title.trim().slice(0, 60),
          detail: typeof item.detail === 'string' ? item.detail.trim().slice(0, 400) : '',
          prompt: item.prompt.trim().slice(0, 800),
          source: item.source === 'remote' ? 'remote' : 'workspace',
        }))
    } finally {
      if (timer) clearTimeout(timer)
    }
  } catch (error) {
    return []
  }
}

/** Decorate suggestion details with their source and a short action reminder. */
function decorateSuggestionDetails(list) {
  return list.slice(0, 6).map((suggestion) => Object.assign({}, suggestion, {
    detail: (typeof suggestion.detail === 'string' && suggestion.detail.startsWith('来源：') ? suggestion.detail : '来源：' + (suggestion.source === 'remote' ? '远端 Git' : '当前工作区') + '。' + suggestion.detail) + '建议先列出检查清单，再逐步执行并记录结果。',
  }))
}

/** Fallback suggestions when the workspace is not a Git checkout. */
async function genericWorkspaceSuggestions(cwd) {
  let entries = []
  try {
    entries = await readdir(cwd, { withFileTypes: true })
  } catch {
    entries = []
  }
  const names = entries.map((entry) => entry.name)
  const hasPackage = names.includes('package.json')
  const hasReadme = names.some((name) => /^readme(\.[a-z]+)?$/i.test(name))
  const hasSource = names.some((name) => ['src', 'app', 'lib', 'packages'].includes(name))
  const contentSuggestions = await collectContentSuggestions(cwd)
  const suggestions = [
    ...contentSuggestions.slice(0, 3),
    {
      id: 'workspace-orient',
      title: '先梳理当前工作区',
      source: 'workspace',
      detail: '当前工作区不是 Git 仓库，先查看目录结构和关键文件，明确这次要改动的范围与验收标准。可以让我列出入口文件、配置和可运行的命令。',
      prompt: '请先梳理当前工作区的目录结构和关键文件，列出入口、配置和可运行命令，并给出接下来最合理的改动范围与验收标准。',
    },
  ]
  if (hasPackage) {
    suggestions.push({
      id: 'workspace-tests',
      title: '运行项目测试与依赖检查',
      source: 'workspace',
      detail: '检测到 package.json，可以先确认依赖安装状态并运行现有测试或构建脚本，尽早发现环境问题，再开始改代码。',
      prompt: '请检查当前项目的 package.json，确认依赖是否完整并运行现有测试/构建脚本；汇总失败项、环境问题和建议的修复顺序。',
    })
  }
  if (hasReadme) {
    suggestions.push({
      id: 'workspace-docs',
      title: '完善项目说明与上手步骤',
      source: 'workspace',
      detail: '检测到 README，可以核对安装、配置、运行和测试步骤是否完整，把当前工作区的实际命令补充进去，降低后续接手成本。',
      prompt: '请检查并完善当前项目的 README：核对安装、配置、运行和测试步骤是否与项目实际一致，补上缺失的命令和注意事项。',
    })
  }
  if (hasSource) {
    suggestions.push({
      id: 'workspace-structure',
      title: '检查源码结构与改动入口',
      source: 'workspace',
      detail: '检测到源码目录，建议先定位本次需求对应的入口模块和依赖关系，再决定最小改动范围，避免牵一发动全身。',
      prompt: '请检查当前工作区的源码结构，定位本次需求最可能涉及的入口模块和依赖关系，给出最小改动范围与实施顺序。',
    })
  }
  suggestions.push({
    id: 'workspace-plan',
    title: '制定下一步执行计划',
    source: 'workspace',
    detail: '可以先明确目标、约束和验收方式，把工作拆成几个可验证的小步骤，再逐步执行并记录结果。',
    prompt: '请根据当前工作区内容帮我制定下一步执行计划：明确目标、约束和验收标准，拆成可验证的小步骤，并说明每步的检查方式。',
  })
  return decorateSuggestionDetails(suggestions)
}

const suggestionCache = new Map()
const suggestionPending = new Set()
const SUGGESTION_CACHE_TTL = 5 * 60_000

function suggestionCacheKey(cwd) {
  return String(cwd || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase()
}

function readSuggestionCache(key) {
  const hit = suggestionCache.get(key)
  if (hit && Date.now() - hit.at < SUGGESTION_CACHE_TTL) return hit.value
  return null
}

/** Keep the suggestion cache bounded; TTL alone never shrinks it. */
function rememberSuggestion(key, value) {
  suggestionCache.set(key, { at: Date.now(), value })
  if (suggestionCache.size > 200) {
    const oldest = suggestionCache.keys().next().value
    if (oldest !== undefined) suggestionCache.delete(oldest)
  }
}

/** Generate LLM suggestions after returning the fast rule-based result. */
async function generateSuggestionInBackground(ctx, key, context, baseValue) {
  if (suggestionPending.has(key)) return
  suggestionPending.add(key)
  try {
    const llmSuggestions = await maybeLlmSuggestions(ctx, context)
    const value = Object.assign({}, baseValue, {
      suggestions: llmSuggestions.length > 0 ? decorateSuggestionDetails(llmSuggestions) : baseValue.suggestions,
      llmPending: false,
      llm: llmSuggestions.length > 0,
    })
    rememberSuggestion(key, value)
  } catch {
    // Suggestions are optional: a failed model call must never reject into the
    // boot process as an unhandled promise.
  } finally {
    suggestionPending.delete(key)
  }
}

/** Short, git-derived follow-up suggestions for the composer dock. */
async function workspaceSuggestions(ctx, url) {
  const cwdParam = url.searchParams.get('cwd')
  const workspace = cwdParam ? { cwd: resolveLocalPath(cwdParam) } : resolveWorkspace(ctx, url)
  const cacheKey = suggestionCacheKey(workspace.cwd)
  const cachedSuggestions = readSuggestionCache(cacheKey)
  if (cachedSuggestions) return Object.assign({}, cachedSuggestions, { cached: true })
  const root = await repositoryRoot(workspace.cwd)
  if (!root) {
    const generic = await genericWorkspaceSuggestions(workspace.cwd)
    const value = {
      ok: true,
      cwd: workspace.cwd,
      branch: '',
      suggestions: generic,
      refreshAfterMs: 60_000,
      llmPending: true,
      llm: false,
    }
    rememberSuggestion(cacheKey, value)
    void generateSuggestionInBackground(
      ctx,
      cacheKey,
      { cwd: workspace.cwd, gitRepository: false, content: generic.map((item) => ({ title: item.title, detail: item.detail })) },
      value,
    )
    return value
  }
  const [branchRes, statusRes, logRes, upstreamRes, remoteRes, remoteRefsRes, tagRes] = await Promise.all([
    git(root, ['symbolic-ref', '--short', '-q', 'HEAD'], 8000),
    git(root, ['status', '--porcelain=v1', '-z'], 12000),
    git(root, ['log', '-5', '--pretty=format:%h\u001f%s\u001f%ar'], 8000),
    git(root, ['rev-list', '--left-right', '--count', 'HEAD...@{upstream}'], 10000),
    git(root, ['remote', 'get-url', 'origin'], 8000),
    git(root, ['for-each-ref', 'refs/remotes/origin', '--format=%(refname:short)'], 10000),
    git(root, ['for-each-ref', 'refs/tags', '--count', '200', '--format=%(refname:short)'], 8000),
  ])
  const branch = branchRes.failed ? '' : branchRes.out.trim()
  const changes = statusRes.failed ? [] : statusRes.out.split('\u0000').filter((line) => line.length > 3)
  const changedNames = changes.slice(0, 4).map((line) => line.slice(3).split(/[\\/]/).filter(Boolean).pop()).filter(Boolean)
  const filesText = changedNames.join('、')
  const dirty = changes.length
  let ahead = 0
  let behind = 0
  if (!upstreamRes.failed) {
    const parts = upstreamRes.out.trim().split(/\s+/)
    ahead = Number(parts[0]) || 0
    behind = Number(parts[1]) || 0
  }
  const localCommits = logRes.failed
    ? []
    : logRes.out.split('\n').filter(Boolean).map((line) => {
      const parts = line.split('\u001f')
      return { hash: parts[0] || '', subject: parts[1] || '', when: parts[2] || '' }
    }).filter((commit) => commit.subject !== '')
  const subject = localCommits.length > 0 ? localCommits[0].subject : ''
  const remote = remoteRes.failed ? '' : remoteRes.out.trim()
  const remoteShort = remote.replace(/^https?:\/\//, '').replace(/\.git$/, '')
  const remoteRefs = remoteRefsRes.failed ? [] : remoteRefsRes.out.split('\n').filter(Boolean)
  const tags = tagRes.failed ? [] : tagRes.out.split('\n').filter(Boolean)
  let remoteRef = ''
  const remoteHead = await git(root, ['symbolic-ref', '--short', '-q', 'refs/remotes/origin/HEAD'], 8000)
  if (!remoteHead.failed) remoteRef = remoteHead.out.trim()
  if (remoteRef === '') {
    const remoteList = await git(root, ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin'], 8000)
    const refs = remoteList.failed ? [] : remoteList.out.split('\n').filter((name) => name && !name.endsWith('/HEAD'))
    remoteRef = refs.find((name) => /\/main$/.test(name)) || refs.find((name) => /\/master$/.test(name)) || refs[0] || ''
  }
  const remoteLogRes = remoteRef === ''
    ? { failed: true, out: '' }
    : await git(root, ['log', '-5', '--pretty=format:%h\u001f%s\u001f%ar', remoteRef], 12000)
  const remoteCommits = remoteLogRes.failed
    ? []
    : remoteLogRes.out.split('\n').filter(Boolean).map((line) => {
      const parts = line.split('\u001f')
      return { hash: parts[0] || '', subject: parts[1] || '', when: parts[2] || '' }
    }).filter((commit) => commit.subject !== '')
  const branchName = branch || 'HEAD'
  const latestTag = tags[0] || '—'
  const contentSuggestions = await collectContentSuggestions(root)
  const suggestions = []
  if (dirty > 0) {
    suggestions.push({
      id: 'commit-dirty',
      title: '提交当前改动（' + dirty + ' 处）',
      source: 'workspace',
      detail: '当前分支「' + branchName + '」有 ' + dirty + ' 处未提交改动' + (filesText ? '，涉及 ' + filesText + ' 等文件' : '') + '。这些改动还没有进入版本历史；建议先按功能分组检查每处 diff，排除调试代码和临时文件，再整理成一次语义清晰的提交，并在提交前补跑相关测试，确认改动可回滚、可审查。',
      prompt: '请检查当前工作区（分支「' + branchName + '」）的未提交改动：先按功能归类并逐项 review diff，排除调试代码和临时文件；然后整理成一次语义清晰的提交，提交前运行相关测试，最后汇报改了哪些文件、每项改动目的以及测试结果。',
    })
  }
  if (ahead > 0) {
    suggestions.push({
      id: 'push-ahead',
      title: '推送 ' + ahead + ' 个本地提交',
      source: 'remote',
      detail: '本地分支「' + branchName + '」比上游多 ' + ahead + ' 个提交，远端还看不到这些内容。建议先确认提交列表、提交信息与测试结果，再推送；推送后检查远端分支状态，并把本次推送的变更摘要记录下来，方便后续回溯。',
      prompt: '本地分支「' + branchName + '」有 ' + ahead + ' 个提交还没推送。请先列出这些提交并检查提交信息和测试结果，确认无误后帮我推送；推送完成后检查远端分支状态，并汇总本次推送包含的变更。',
    })
  }
  if (behind > 0) {
    suggestions.push({
      id: 'pull-behind',
      title: '同步远端 ' + behind + ' 个提交',
      source: 'remote',
      detail: '当前分支「' + branchName + '」落后远端 ' + behind + ' 个提交，工作区可能缺少最新修复。建议先以 --ff-only 方式同步，遇到冲突立即停下确认；同步后重新运行测试，并检查依赖或配置是否发生变化。',
      prompt: '当前分支「' + branchName + '」落后远端 ' + behind + ' 个提交。请先以 --ff-only 方式安全拉取更新；如果出现冲突或无法快进，先停下说明原因，不要强制覆盖。同步完成后重新运行相关测试，并汇报依赖或配置是否有变化。',
    })
  }
  if (localCommits.length > 0) {
    const recentSummary = localCommits.slice(0, 3).map((commit) => commit.hash + ' ' + commit.subject).join('；')
    suggestions.push({
      id: 'continue-recent',
      title: '继续最近改动「' + subject.slice(0, 24) + '」',
      source: 'workspace',
      detail: '当前分支最近提交：' + recentSummary + '。建议基于最近一次提交的目标继续：先梳理这些提交已经完成的内容和未覆盖的边界，再补充实现或测试，把下一步拆成可验证的小项，避免偏离当前上下文。',
      prompt: '请基于当前分支的最近提交继续推进：先总结这些提交（' + recentSummary + '）已经完成的内容、涉及的文件和可能遗漏的边界，再给出下一步计划并实现其中最关键的一项，同时补充能验证行为的测试，最后说明验证结果。',
    })
  }
  if (dirty > 0) {
    suggestions.push({
      id: 'review-workspace',
      title: '审查当前 ' + dirty + ' 处改动',
      source: 'workspace',
      detail: '当前工作区有 ' + dirty + ' 个改动文件' + (filesText ? '：' + filesText + ' 等' : '') + '。建议逐个查看 diff，确认边界条件、错误处理、兼容性和测试覆盖，再决定哪些改动进入提交、哪些需要补齐验证。',
      prompt: '请审查当前工作区的 ' + dirty + ' 个改动文件' + (filesText ? '（' + filesText + ' 等）' : '') + '：逐项检查 diff 的边界条件、错误处理、兼容性和测试覆盖，指出风险并给出修改建议和需要补充的测试。',
    })
  }
  if (remoteCommits.length > 0) {
    const remoteSummary = remoteCommits.slice(0, 3).map((commit) => commit.hash + ' ' + commit.subject).join('；')
    suggestions.push({
      id: 'remote-recent',
      title: '查看远端最近提交',
      source: 'remote',
      detail: '远端 ' + (remoteRef || 'origin') + ' 最近提交：' + remoteSummary + '。建议确认这些提交是否已经同步到本地分支，哪些需要拉取、合并或 cherry-pick，再决定下一步。',
      prompt: '请查看远端分支 ' + (remoteRef || 'origin') + ' 的最近提交（' + remoteSummary + '），判断哪些提交还没有进入本地分支、是否需要拉取/合并或 cherry-pick，并给出安全同步的步骤。',
    })
  }
  if (remote && /github\.com/i.test(remote)) {
    const remoteContent = await Promise.race([
      collectRemoteContentSuggestions(ctx, remote),
      new Promise((resolve) => setTimeout(() => resolve([]), 700)),
    ])
    suggestions.push(...remoteContent)
    suggestions.push({
      id: 'remote-check',
      title: '检查远端仓库状态',
      source: 'remote',
      detail: 'origin 指向 ' + remoteShort.slice(0, 80) + '，当前记录 ' + remoteRefs.length + ' 个远端分支、' + tags.length + ' 个标签（最近标签：' + latestTag + '）。建议检查远端是否有新提交、待合并分支或新标签，并确认本地跟踪分支是否过期，列出需要同步或审查的清单。',
      prompt: '请检查远端仓库 ' + remoteShort.slice(0, 80) + ' 的最新状态：列出远端分支和标签，判断哪些分支有新提交或需要合并，检查本地跟踪分支是否过期，并给出需要同步或审查的清单。',
    })
  }
  if (remoteRefs.length > 0) {
    suggestions.push({
      id: 'remote-branches',
      title: '浏览远端 ' + remoteRefs.length + ' 个分支',
      source: 'remote',
      detail: '远端共有 ' + remoteRefs.length + ' 个分支，本地只跟踪了一部分。建议按最近提交时间排序，识别已合并和长期未动的分支，再决定哪些需要拉取、合并或清理，避免遗漏协作方的改动。',
      prompt: '请列出远端仓库的全部 ' + remoteRefs.length + ' 个分支，按最近提交时间排序，标出已合并、长期未动和可能待跟进的分支，并给出建议的拉取、合并或清理顺序。',
    })
  }
  if (tags.length > 0) {
    suggestions.push({
      id: 'tags-check',
      title: '检查标签与发布',
      source: 'workspace',
      detail: '仓库已有 ' + tags.length + ' 个标签，最近的标签是「' + latestTag + '」。建议核对版本号、变更记录与发布产物是否一致；如果当前改动包含修复，考虑补一个补丁版本，并记录发布说明。',
      prompt: '请检查当前仓库的标签与发布情况：最近标签是「' + latestTag + '」，对比版本号、变更记录和发布产物是否一致；如果当前改动包含修复，建议下一个补丁版本号并整理发布说明。',
    })
  }
  suggestions.unshift(...contentSuggestions.slice(0, 3))
  suggestions.push(
    {
      id: 'run-tests',
      title: '运行测试并修复失败项',
      source: 'workspace',
      detail: '当前工作区' + (filesText ? '包含 ' + filesText + ' 等改动' : '没有明显改动') + '。建议先运行项目测试，记录失败用例和复现命令，优先修复可稳定复现的问题，再做回归验证，避免在未验证时继续叠加改动。',
      prompt: '请运行项目测试（当前工作区' + (filesText ? '改动涉及 ' + filesText : '暂无未提交改动') + '），记录失败用例和复现命令；优先修复可稳定复现的问题，修复后重新回归相关测试，并汇报测试结果和仍存在的风险。',
    },
    {
      id: 'review-changes',
      title: '审查最近改动',
      source: 'workspace',
      detail: '建议重点审查 ' + (filesText || '核心文件') + ' 附近的改动：边界条件、错误处理、兼容性和测试覆盖。逐项确认行为变化是否符合预期，并补上能覆盖风险的测试用例。',
      prompt: '请审查当前工作区最近的改动，重点检查 ' + (filesText || '核心文件') + ' 附近的边界条件、错误处理、兼容性和测试覆盖；逐项指出风险、给出修改建议，并补充能覆盖这些风险的测试用例。',
    },
  )
  const value = {
    ok: true,
    cwd: workspace.cwd,
    branch,
    suggestions: decorateSuggestionDetails(suggestions),
    refreshAfterMs: 45_000 + Math.floor(Math.random() * 45_000),
    llmPending: true,
    llm: false,
  }
  suggestionCache.set(cacheKey, { at: Date.now(), value })
  void generateSuggestionInBackground(
    ctx,
    cacheKey,
    {
      cwd: workspace.cwd,
      branch,
      recentCommits: localCommits.slice(0, 5),
      dirtyCount: dirty,
      dirtyFiles: changedNames,
      remote,
      remoteTrackingBranch: remoteRef,
      remoteRecentCommits: remoteCommits.slice(0, 5),
      remoteBranches: remoteRefs.length,
      tags: tags.slice(0, 10),
      content: contentSuggestions.map((item) => ({ title: item.title, detail: item.detail })),
    },
    value,
  )
  return value
}

/** Pull / fetch / checkout inside a local repository. */
async function localGitAction(rawPath, action, branch) {
  const info = await localRepoRoot(rawPath)
  if (!info.ok) return info
  const root = info.root
  const kind = String(action ?? '').trim()
  if (kind !== 'fetch' && kind !== 'pull' && kind !== 'checkout') return { ok: false, reason: 'unknown-action' }
  let result
  if (kind === 'fetch') result = await git(root, ['fetch', '--all', '--prune'], 120_000)
  else if (kind === 'pull') result = await git(root, ['pull', '--ff-only'], 120_000)
  else {
    const name = String(branch ?? '').trim()
    if (!/^[A-Za-z0-9._\/-]{1,100}$/.test(name) || name.startsWith('-')) return { ok: false, reason: 'bad-branch' }
    const exists = await git(root, ['show-ref', '--verify', '--quiet', `refs/heads/${name}`], 8000)
    let tagged = false
    if (exists.failed) {
      const tag = await git(root, ['show-ref', '--verify', '--quiet', `refs/tags/${name}`], 8000)
      if (tag.failed) return { ok: false, reason: 'no-branch' }
      tagged = true
    }
    result = tagged ? await git(root, ['checkout', '--detach', name], 60_000) : await git(root, ['checkout', name], 60_000)
    if (!result.failed && tagged) result.out = `${result.out}\ndetached:${name}`
  }
  return {
    ok: !result.failed,
    action: kind,
    out: clipText(result.out.trim()),
    err: clipText(result.err.trim()),
    detail: result.failed ? clipText(result.err.trim() || result.out.trim()) : '',
  }
}

/** Open a terminal window rooted at a local repository. */
async function openLocalTerminal(rawPath) {
  const target = resolveLocalPath(rawPath)
  if (target === '') return { ok: false, reason: 'bad-path' }
  try {
    const info = await stat(target)
    if (!info.isDirectory()) return { ok: false, reason: 'not-a-directory' }
  } catch {
    return { ok: false, reason: 'missing' }
  }
  try {
    if (process.platform === 'win32') {
      // Launch cmd with the directory as its working directory instead of
      // interpolating the path into a command line: `&` and `%` are legal in
      // Windows folder names and would be interpreted by cmd.exe.
      const child = spawn('cmd.exe', ['/c', 'start', '""', 'cmd.exe'], {
        cwd: target,
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
      })
      if (child && typeof child.unref === 'function') child.unref()
    } else if (process.platform === 'darwin') {
      const child = spawn('open', ['-a', 'Terminal', target], { detached: true, stdio: 'ignore' })
      if (child && typeof child.unref === 'function') child.unref()
    } else {
      const child = spawn('x-terminal-emulator', [], { cwd: target, detached: true, stdio: 'ignore' })
      if (child && typeof child.unref === 'function') child.unref()
    }
    return { ok: true, opened: 'terminal', path: target }
  } catch (error) {
    return { ok: false, reason: 'open-failed', detail: clipText(error && error.message ? error.message : error) }
  }
}

/** Open a local folder in the OS file manager (Electron shell, then platform spawn). */
async function openLocalFolder(rawPath) {
  // No path means "just open the file manager": start at the user's home folder.
  const requested = asText(rawPath).trim()
  const target = requested === '' ? homedir() : resolveLocalPath(requested)
  if (target === '') return { ok: false, reason: 'bad-path' }
  try {
    const info = await stat(target)
    if (!info.isDirectory()) return { ok: false, reason: 'not-a-directory' }
  } catch {
    return { ok: false, reason: 'missing' }
  }
  try {
    const mod = await import('electron')
    const shell = (mod && mod.shell) || (mod && mod.default && mod.default.shell)
    if (shell && typeof shell.openPath === 'function') {
      const failure = await shell.openPath(target)
      if (!failure) return { ok: true, opened: 'electron', path: target }
      return { ok: false, reason: 'open-failed', detail: clipText(failure) }
    }
  } catch {
    /* plain Node host */
  }
  try {
    // `windowsHide` would hide Explorer's own window on Windows, so leave it off
    // for the GUI file manager; only the console-less parents need it.
    const command = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open'
    const child = spawn(command, [target], { detached: true, stdio: 'ignore' })
    if (child && typeof child.unref === 'function') child.unref()
    return { ok: true, opened: 'spawn', path: target }
  } catch (error) {
    return { ok: false, reason: 'open-failed', detail: clipText(error && error.message ? error.message : error) }
  }
}

/** Walk the configured roots for git checkouts. Depth- and time-bounded on purpose. */
async function scanLocalRepositories(ctx, options = {}) {
  const started = Date.now()
  const config = await readGithubConfig()
  const roots = localScanRoots(config, options.roots)
  const maxDepth = Math.min(8, Math.max(1, Number(options.depth) || 4))
  const limit = Math.min(300, Math.max(1, Number(options.limit) || 200))
  const deadline = started + Math.min(25_000, Math.max(2000, Number(options.timeoutMs) || 12_000))
  const queue = roots.map((root) => ({ path: root, depth: 0, root }))
  const repoPaths = []
  let visited = 0
  let truncated = false
  while (queue.length > 0) {
    if (repoPaths.length >= limit || visited >= 20_000 || Date.now() > deadline) {
      truncated = true
      break
    }
    const current = queue.shift()
    let entries
    try {
      entries = await readdir(current.path, { withFileTypes: true })
    } catch {
      continue
    }
    visited += 1
    if (entries.some((entry) => entry.name === '.git')) {
      // A `.git` entry is only a hint: submodule pointers and stray files are not
      // repositories. Confirm git really treats this folder as a work tree; compare
      // by basename because Windows may spell the same path with short names.
      const inside = await git(current.path, ['rev-parse', '--is-inside-work-tree'], 8000)
      if (!inside.failed && inside.out.trim() === 'true') {
        const top = await git(current.path, ['rev-parse', '--show-toplevel'], 8000)
        if (!top.failed) {
          const topName = top.out.trim().split(/[\\/]/).filter(Boolean).pop() ?? ''
          const hereName = current.path.split(/[\\/]/).filter(Boolean).pop() ?? ''
          if (topName.toLowerCase() === hereName.toLowerCase()) {
            repoPaths.push({ path: current.path, root: current.root })
            continue
          }
        }
      }
    }
    if (current.depth >= maxDepth) continue
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      if (entry.name.startsWith('.') || LOCAL_SCAN_SKIP.has(entry.name)) continue
      queue.push({ path: join(current.path, entry.name), depth: current.depth + 1, root: current.root })
    }
  }
  const repos = []
  const workers = []
  const width = 4
  let cursor = 0
  async function worker() {
    while (cursor < repoPaths.length) {
      const index = cursor
      cursor += 1
      try {
        const record = await describeLocalRepo(repoPaths[index].path)
        record.root = repoPaths[index].root
        repos[index] = record
      } catch {
        repos[index] = { path: repoPaths[index].path, root: repoPaths[index].root, name: repoPaths[index].path.split(/[\\/]/).filter(Boolean).pop() ?? repoPaths[index].path, branch: '', remote: '', commit: null, dirty: 0, exists: false }
      }
    }
  }
  for (let index = 0; index < Math.min(width, repoPaths.length); index += 1) workers.push(worker())
  await Promise.all(workers)
  const value = {
    ok: true,
    repos: repos.filter(Boolean),
    scanned: {
      roots,
      dirs: visited,
      found: repoPaths.length,
      truncated,
      ms: Date.now() - started,
      depth: maxDepth,
    },
  }
  localScanCache.at = Date.now()
  localScanCache.value = value
  return value
}

async function githubRepos(ctx, query, limit) {
  const access = await githubAccessToken(ctx)
  if (!access.token) return { ok: false, reason: access.reason ?? 'not-signed-in', detail: access.detail ?? '' }
  const size = Math.min(GITHUB_REPO_LIMIT, Math.max(1, Number(limit) || 50))
  const result = await githubRequest(
    `/user/repos?sort=updated&direction=desc&per_page=${size}&affiliation=owner,collaborator,organization_member`,
    { token: access.token },
  )
  if (!result.ok) return { ok: false, reason: result.reason, detail: result.detail ?? '' }
  const needle = String(query ?? '').trim().toLowerCase()
  const repos = (Array.isArray(result.data) ? result.data : [])
    .map((repo) => ({
      fullName: asText(repo.full_name),
      name: asText(repo.name),
      owner: asText(repo.owner && repo.owner.login),
      private: repo.private === true,
      defaultBranch: asText(repo.default_branch),
      description: asText(repo.description),
      updatedAt: asText(repo.updated_at),
      pushedAt: asText(repo.pushed_at),
      createdAt: asText(repo.created_at),
      cloneUrl: asText(repo.clone_url),
      htmlUrl: asText(repo.html_url),
      language: asText(repo.language),
      stars: Number(repo.stargazers_count) || 0,
      forks: Number(repo.forks_count) || 0,
      openIssues: Number(repo.open_issues_count) || 0,
      sizeKb: Number(repo.size) || 0,
      archived: repo.archived === true,
      fork: repo.fork === true,
      visibility: asText(repo.visibility),
      topics: Array.isArray(repo.topics) ? repo.topics.map((topic) => asText(topic)).filter(Boolean).slice(0, 6) : [],
    }))
    .filter((repo) => repo.fullName !== '')
    .filter(
      (repo) =>
        needle === '' ||
        repo.fullName.toLowerCase().includes(needle) ||
        repo.description.toLowerCase().includes(needle),
    )
  return { ok: true, repos }
}

/**
 * Clones that outlive one HTTP request. The browser may close the panel while a
 * large repository is still downloading, so the job keeps its own state and the
 * panel reads it back with `GET github/clone/status`.
 */
const cloneJobs = new Map()
const CLONE_JOB_TTL_MS = 30 * 60_000

/** Drop finished jobs nobody came back for. */
function pruneCloneJobs() {
  const now = Date.now()
  for (const [id, job] of cloneJobs) {
    if (job.finishedAt && now - job.finishedAt > CLONE_JOB_TTL_MS) cloneJobs.delete(id)
  }
}

/** The JSON shape one clone job reports. */
function cloneJobSnapshot(job) {
  return {
    ok: true,
    id: job.id,
    state: job.state,
    repo: job.repo,
    root: job.root ?? '',
    path: job.path ?? '',
    folder: job.folder ?? '',
    percent: Math.max(0, Math.min(100, Math.round(job.percent ?? 0))),
    stage: job.stage ?? '',
    startedAt: job.startedAt,
    finishedAt: job.finishedAt ?? null,
    result: job.result ?? null,
    reason: job.reason ?? '',
    detail: job.detail ?? '',
  }
}

/**
 * Run `git clone --progress` and stream the percentages git prints on stderr
 * into the job, so the browser can show real progress instead of a spinner.
 */
function runCloneWithProgress(cwd, args, extraEnv, job = null) {
  return new Promise((done) => {
    resolveGit()
      .then((executable) => {
        const child = spawn(executable, args, {
          cwd,
          windowsHide: true,
          env: { ...sanitizeGitEnv(), ...extraEnv },
        })
        let stderr = ''
        const timer = setTimeout(() => {
          child.kill()
          done({ ok: false, detail: 'clone timed out' })
        }, GITHUB_CLONE_TIMEOUT_MS)
        const collect = (chunk) => {
          stderr += chunk
          if (stderr.length > 200_000) stderr = stderr.slice(-200_000)
          for (const line of String(chunk).split(/\r|\n/)) {
            const stage = /(Counting objects|Compressing objects|Receiving objects|Resolving deltas|Updating files|Checking out files)/i.exec(line)
            const percent = /(\d{1,3})%/.exec(line)
            if (stage && percent && job) {
              job.stage = stage[1].toLowerCase()
              job.percent = Math.min(100, Number(percent[1]))
            }
          }
        }
        child.stderr.on('data', (chunk) => collect(chunk))
        child.stdout.on('data', (chunk) => collect(chunk))
        child.on('error', (error) => {
          clearTimeout(timer)
          done({ ok: false, detail: String(error && error.message ? error.message : error) })
        })
        child.on('close', (code) => {
          clearTimeout(timer)
          done({ ok: code === 0, detail: clipText(stderr) })
        })
      })
      .catch((error) => done({ ok: false, detail: String(error && error.message ? error.message : error) }))
  })
}

/**
 * Start a clone without waiting for it; the caller gets an id immediately.
 */
function startCloneJob(ctx, payload) {
  pruneCloneJobs()
  const id = randomBytes(9).toString('hex')
  const job = {
    id,
    state: 'queued',
    repo: typeof payload.repo === 'string' ? payload.repo : '',
    percent: 0,
    stage: 'starting',
    startedAt: Date.now(),
    result: null,
    reason: '',
    detail: '',
  }
  cloneJobs.set(id, job)
  void (async () => {
    try {
      const result = await githubClone(ctx, payload, job)
      job.result = result
      if (result.ok) {
        job.state = 'done'
        job.percent = 100
        job.stage = 'done'
      } else {
        job.state = 'failed'
        job.reason = result.reason ?? 'clone-failed'
        job.detail = result.detail ?? ''
      }
    } catch (error) {
      job.state = 'failed'
      job.reason = 'clone-failed'
      job.detail = clipText(error && error.message ? error.message : error)
    } finally {
      job.finishedAt = Date.now()
    }
  })()
  return { ok: true, id, state: job.state, path: job.path ?? '', root: job.root ?? '', repo: job.repo }
}

/**
 * Clone a repository into a fresh folder under the configured root. The token
 * reaches git only through the temporary askpass helper, and a destination that
 * already holds files is refused instead of merged into.
 */
async function githubClone(ctx, payload = {}, job = null) {
  const parsed = parseGithubRepo(payload.repo)
  if (!parsed) return { ok: false, reason: 'bad-repo' }
  // Public repositories clone anonymously; a private one needs a token and
  // fails with `auth-failed`, which the panel turns into "sign in first".
  const access = await githubAccessToken(ctx)
  const token = typeof access.token === 'string' ? access.token : ''
  const config = await readGithubConfig()
  const root = cloneRootFor(payload, config)
  const prepared = await prepareCloneRoot(root)
  if (!prepared.ok) return prepared

  const requested = sanitizeCloneFolder(payload.folder)
  const folder = requested !== '' ? requested : await uniqueCloneFolder(root, cloneFolderFor(parsed))
  const target = join(root, folder)
  if (job) {
    job.root = root
    job.path = target
    job.folder = folder
    job.state = 'checking'
  }
  const existing = await readdir(target).catch(() => null)
  if (existing !== null && existing.length > 0) {
    return { ok: false, reason: 'target-exists', detail: target }
  }
  if (existing !== null) await rmPath(target, { recursive: true, force: true }).catch(() => {})

  const url =
    parsed.kind === 'github' ? `${GITHUB_WEB}/${parsed.owner}/${parsed.name}.git` : parsed.url
  let helper = null
  try {
    if (token !== '') helper = await createAskpass({ username: 'x-access-token', password: token })
    const env = {
      ...sanitizeGitEnv(),
      ...NETWORK_ENV,
      GIT_TERMINAL_PROMPT: '0',
      GCM_INTERACTIVE: 'never',
      ...(helper
        ? {
            GIT_ASKPASS: helper.path,
            SSH_ASKPASS: helper.path,
            SSH_ASKPASS_REQUIRE: 'force',
          }
        : {}),
    }
    const attempts = gitTransportAttempts(await detectProxy())
    const requestedBranch = typeof payload.branch === 'string' ? payload.branch.trim() : ''
    if (job) job.state = 'cloning'
    let cloned = { ok: true, detail: '' }
    for (const attempt of attempts) {
      const args = [...attempt, 'clone', '--progress']
      if (requestedBranch !== '') args.push('--branch', requestedBranch)
      args.push('--', url, target)
      cloned = await runCloneWithProgress(root, args, env, job)
      if (cloned.ok) break
      await rmPath(target, { recursive: true, force: true }).catch(() => {})
      if (!isTransportFailure(cloned.detail) || attempt === attempts[attempts.length - 1]) break
      if (job) {
        job.stage = 'retrying'
        job.percent = 0
      }
    }
    if (!cloned.ok) {
      const detail = clipText(cloned.detail)
      return {
        ok: false,
        reason: /Authentication failed|could not read Username|terminal prompts disabled|403|401|Permission denied/i.test(detail)
          ? 'auth-failed'
          : /not found|Repository not found|does not appear to be a git repository/i.test(detail)
            ? 'not-found'
            : 'clone-failed',
        detail,
        needsSignIn: token === '',
      }
    }
  } finally {
    if (helper) await rmPath(helper.dir, { recursive: true, force: true }).catch(() => {})
  }
  if (job) {
    job.percent = 100
    job.stage = 'finishing'
    job.state = 'metadata'
  }

  let defaultBranch = ''
  let isPrivate = false
  if (parsed.kind === 'github' && token !== '') {
    const info = await githubRequest(`/repos/${parsed.owner}/${parsed.name}`, { token })
    if (info.ok && info.data) {
      defaultBranch = asText(info.data.default_branch)
      isPrivate = info.data.private === true
    }
  }
  const branchResult = await git(target, ['symbolic-ref', '--short', '-q', 'HEAD'])
  const branch = branchResult.failed ? '' : branchResult.out.trim()
  return {
    ok: true,
    root,
    path: target,
    folder,
    branch: branch || defaultBranch,
    defaultBranch,
    private: isPrivate,
    repo: parsed.kind === 'github' ? `${parsed.owner}/${parsed.name}` : url,
  }
}

/** The sign-in facts a commit or push needs, resolved once per request. */
async function githubRuntime(ctx) {
  const config = await readGithubConfig()
  const access = await githubAccessToken(ctx)
  const account = (access.grant && access.grant.account) || null
  return {
    config,
    grant: access.grant ?? null,
    account,
    token: access.token ?? '',
    identity: config.useGithubIdentity && account ? githubIdentityArgs(account) : [],
  }
}

/**
 * `-c` arguments that let a GitHub SSH remote authenticate with a token over
 * HTTPS. Pure so the self-tests can cover every URL shape.
 */
export function githubRewriteArgs(url) {
  const text = typeof url === 'string' ? url.trim() : ''
  if (!/^git@github\.com:/i.test(text) && !/^ssh:\/\/git@github\.com\//i.test(text)) return []
  return ['-c', 'url.https://github.com/.insteadOf=git@github.com:', '-c', 'url.https://github.com/.insteadOf=ssh://git@github.com/']
}

/**
 * `-c` arguments that let a configured SSH GitHub remote authenticate with the
 * token over HTTPS. This changes one invocation only: the remote stays SSH.
 */
async function githubTransportArgs(root, target) {
  const remoteName = target.remote !== '' ? target.remote : String(target.upstream ?? '').split('/')[0]
  if (remoteName === '') return []
  const urlResult = await git(root, ['remote', 'get-url', remoteName])
  return githubRewriteArgs(urlResult.failed ? '' : urlResult.out)
}

/**
 * Payload plus the sign-in facts a commit needs, so the caller can keep using
 * the plain request body: `identity` (author/committer `-c` arguments) and
 * `token` (push authentication) are added here and never come from the browser.
 */
async function withGithubRuntime(ctx, payload) {
  const github = await githubRuntime(ctx)
  if (github.identity.length === 0 && github.token === '') return payload
  return { ...payload, identity: github.identity, token: github.token }
}

// Short read-through cache for the hot read-only routes. One second is long
// enough to merge the capsule/dock/panel bursts and short enough that manual
// git work stays visually current; every mutation clears it.
const ROUTE_CACHE_TTL_MS = 800
const ROUTE_CACHE_MAX = 64
const routeCache = new Map()
const routeInflight = new Map()
let routeCacheEpoch = 0
// Number of write requests currently executing. Reads started while a write is
// in flight bypass both caches so they cannot store pre-mutation snapshots.
let routeMutationDepth = 0

function routeCacheEnabled() {
  return process.env.DSH_GIT_BAR_DISABLE_ROUTE_CACHE !== '1'
}

async function cachedRoute(key, producer, bypass = false) {
  if (bypass || !routeCacheEnabled() || routeMutationDepth > 0) return producer()
  const hit = routeCache.get(key)
  if (hit && Date.now() - hit.at < ROUTE_CACHE_TTL_MS) return hit.value
  const epoch = routeCacheEpoch
  const running = routeInflight.get(key)
  if (running && running.epoch === epoch) return running.promise
  const entry = { epoch, promise: null }
  entry.promise = (async () => {
    try {
      const value = await producer()
      if (value && value.ok === true && epoch === routeCacheEpoch) {
        routeCache.set(key, { at: Date.now(), value })
        if (routeCache.size > ROUTE_CACHE_MAX) {
          const oldest = routeCache.keys().next().value
          if (oldest !== undefined) routeCache.delete(oldest)
        }
      }
      return value
    } finally {
      if (routeInflight.get(key) === entry) routeInflight.delete(key)
    }
  })()
  routeInflight.set(key, entry)
  return entry.promise
}

// GitHub read routes are slower and rate-limited; a 10s cache avoids the
// account page's bursts without hiding fresh data for long. Login/logout and
// any mutation clear it via the same non-GET path as routeCache.
const GITHUB_READ_CACHE_TTL_MS = 10_000
const GITHUB_READ_CACHE_MAX = 128
const githubReadCache = new Map()
const githubReadInflight = new Map()
let githubReadEpoch = 0

async function cachedGithubRead(key, producer, bypass = false) {
  if (bypass || !routeCacheEnabled() || routeMutationDepth > 0) return producer()
  const hit = githubReadCache.get(key)
  if (hit && Date.now() - hit.at < GITHUB_READ_CACHE_TTL_MS) return hit.value
  const epoch = githubReadEpoch
  // Coalesce concurrent identical reads: GitHub is rate-limited and two panels
  // opening at once should not spend two API calls for the same response.
  const running = githubReadInflight.get(key)
  if (running && running.epoch === epoch) return running.promise
  const entry = { epoch, promise: null }
  entry.promise = (async () => {
    try {
      const value = await producer()
      if (value && value.ok === true && epoch === githubReadEpoch) {
        githubReadCache.set(key, { at: Date.now(), value })
        if (githubReadCache.size > GITHUB_READ_CACHE_MAX) {
          const oldest = githubReadCache.keys().next().value
          if (oldest !== undefined) githubReadCache.delete(oldest)
        }
      }
      return value
    } finally {
      if (githubReadInflight.get(key) === entry) githubReadInflight.delete(key)
    }
  })()
  githubReadInflight.set(key, entry)
  return entry.promise
}

/** Answer one HTTP request from this plugin's route family. */
async function handle(ctx, req, res) {
  const send = (status, body) => {
    // A route that already answered must not blow up the catch-all with
    // "headers already sent".
    if (res.headersSent || res.writableEnded) return
    try {
      res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      })
      res.end(JSON.stringify(body))
    } catch {
      // The client can disappear between the check and the write.
      try {
        res.destroy()
      } catch {
        /* already gone */
      }
    }
  }

  const url = new URL(req.url ?? '/', 'http://localhost')
  if (url.pathname !== PREFIX && !url.pathname.startsWith(`${PREFIX}/`)) {
    send(404, { ok: false, reason: 'not-found' })
    return
  }
  const action = url.pathname.slice(PREFIX.length).replace(/^\/+/, '').replace(/\/+$/, '')
  let mutationInFlight = false
  if (req.method !== 'GET' && req.method !== 'HEAD' && !requestSameOrigin(req)) {
    send(403, { ok: false, reason: 'bad-origin' })
    return
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const declaredLength = Number(req.headers && req.headers['content-length'])
    if (Number.isFinite(declaredLength) && declaredLength > 512 * 1024) {
      send(413, { ok: false, reason: 'payload-too-large' })
      return
    }
    routeCache.clear()
    routeCacheEpoch += 1
    githubReadCache.clear()
    githubReadEpoch += 1
    routeMutationDepth += 1
    mutationInFlight = true
  }

  try {
    if (action === '' || action === 'health') {
      send(200, { ok: true, name: 'dsh-git-bar' })
      return
    }

    // Local repository scan for the browser half's second panel: no Session and
    // no GitHub account needed, it only walks the configured roots.
    if (action.startsWith('local/')) {
      const step = action.slice('local/'.length)
      if (step === 'scan' && req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      if (step === 'scan') {
        send(200, await scanLocalRepositories(ctx, await readPayload(req)))
        return
      }
      if (step === 'repos') {
        const stale = !localScanCache.value || Date.now() - localScanCache.at > 5 * 60_000
        send(200, stale ? await scanLocalRepositories(ctx, {}) : localScanCache.value)
        return
      }
      if (step === 'roots') {
        const config = await readGithubConfig()
        send(200, {
          ok: true,
          roots: localScanRoots(config, []),
          config: { uiMode: config.uiMode, localScanRoots: config.localScanRoots, localFavorites: config.localFavorites },
        })
        return
      }
      if (step === 'tree') {
        send(200, await localTree(url.searchParams.get('path') ?? '', url.searchParams.get('dir') ?? ''))
        return
      }
      if (step === 'file') {
        send(200, await localFile(url.searchParams.get('path') ?? '', url.searchParams.get('file') ?? ''))
        return
      }
      if (step === 'git') {
        if (req.method !== 'POST') {
          send(405, { ok: false, reason: 'method-not-allowed' })
          return
        }
        const payload = await readPayload(req)
        send(200, await localGitAction(payload && payload.path, payload && payload.action, payload && payload.branch))
        return
      }
      if (step === 'terminal') {
        if (req.method !== 'POST') {
          send(405, { ok: false, reason: 'method-not-allowed' })
          return
        }
        const payload = await readPayload(req)
        send(200, await openLocalTerminal(payload && typeof payload.path === 'string' ? payload.path : ''))
        return
      }
      if (step === 'state') {
        send(200, await localRepoDetail(ctx, url.searchParams.get('path') ?? '', { fresh: url.searchParams.get('fresh') === '1' }))
        return
      }
      if (step === 'graph') {
        send(200, await localRepoGraph(url.searchParams.get('path') ?? '', url.searchParams.get('limit') ?? ''))
        return
      }
      if (step === 'pick-folder') {
        if (req.method !== 'POST') {
          send(405, { ok: false, reason: 'method-not-allowed' })
          return
        }
        await readPayload(req)
        send(200, await pickLocalFolder())
        return
      }
      if (step === 'open') {
        if (req.method !== 'POST') {
          send(405, { ok: false, reason: 'method-not-allowed' })
          return
        }
        const payload = await readPayload(req)
        send(200, await openLocalFolder(payload && typeof payload.path === 'string' ? payload.path : ''))
        return
      }
    send(404, { ok: false, reason: 'unknown-action' })
      return
    }

    // GitHub sign-in, repository browsing and clone-to-workspace. These routes
    // never need a Session workspace: they answer from the stored grant alone.
    if (action.startsWith('github/')) {
      const step = action.slice('github/'.length)
      if (step === 'status') {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          send(405, { ok: false, reason: 'method-not-allowed' })
          return
        }
        send(200, await githubStatus(ctx))
        return
      }
      const githubReadSteps = new Set(['repos', 'repo', 'tree', 'file', 'profile', 'activity', 'contributions', 'clone/status', 'network', 'client-log', 'gh', 'pulls', 'pr/detail', 'pr/comments', 'issues', 'issue', 'actions/runs', 'actions/run', 'releases', 'search'])
      const githubReadMethod = req.method === 'GET' || req.method === 'HEAD'
      if (req.method !== 'POST' && !(githubReadMethod && githubReadSteps.has(step))) {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      if (step === 'login') {
        const payload = await readPayload(req)
        const token = typeof payload.token === 'string' ? payload.token.trim() : ''
        if (token === '') {
          send(200, { ok: false, reason: 'missing-token' })
          return
        }
        const result = await githubLogin(ctx, token)
        if (result.ok === true) configureGithubMcp(ctx).catch(() => {})
        send(200, result)
        return
      }
      if (step === 'logout') {
        await clearGithubGrant(ctx)
        await cleanupGithubEnvToken()
        disposeGithubMcp()
        send(200, { ok: true })
        return
      }
      if (step === 'device/start') {
        await readPayload(req)
        send(200, await githubDeviceStart())
        return
      }
      if (step === 'device/open') {
        const payload = await readPayload(req)
        send(200, await openExternalUrl(payload.url))
        return
      }
      if (step === 'device/poll') {
        const payload = await readPayload(req)
        const id = typeof payload.id === 'string' ? payload.id : ''
        if (id === '') {
          send(200, { ok: false, reason: 'missing-id' })
          return
        }
        send(200, await githubDevicePoll(ctx, id))
        return
      }
      if (step === 'client-log') {
        if (req.method === 'POST') {
          const payload = await readPayload(req)
          const file = await appendClientLog(payload && typeof payload === 'object' ? payload : { raw: payload })
          send(200, { ok: true, file })
        } else {
          send(200, await readClientLog())
        }
        return
      }
      if (step === 'network') {
        send(200, await githubNetwork(ctx, url))
        return
      }
      if (step === 'gh') {
        // GET reports what `gh` knows; POST hands it this plugin's token.
        if (req.method === 'POST') {
          await readPayload(req)
          send(200, await githubCliSync(ctx))
        } else {
          send(200, await githubCliStatus())
        }
        return
      }
      if (step === 'contributions') {
        send(200, await cachedGithubRead('gh-contributions|' + url.search, () => githubContributions(ctx)))
        return
      }
      if (step === 'activity') {
        send(200, await cachedGithubRead('gh-activity|' + url.search, () => githubActivity(ctx)))
        return
      }
      if (step === 'profile') {
        send(200, await cachedGithubRead('gh-profile|' + url.search, () => githubProfile(ctx)))
        return
      }
      if (step === 'repos') {
        send(
          200,
          await cachedGithubRead('gh-repos|' + url.search, () =>
            githubRepos(ctx, url.searchParams.get('q') ?? '', url.searchParams.get('limit') ?? ''),
          ),
        )
        return
      }
      if (step === 'repo') {
        send(
          200,
          await cachedGithubRead(
            'gh-repo|' + url.search,
            () => githubRepoDetail(ctx, url.searchParams.get('name') ?? ''),
            url.searchParams.get('fresh') === '1',
          ),
        )
        return
      }
      if (step === 'tree') {
        send(
          200,
          await cachedGithubRead('gh-tree|' + url.search, () =>
            githubTree(ctx, url.searchParams.get('name') ?? '', url.searchParams.get('path') ?? '', url.searchParams.get('ref') ?? ''),
          ),
        )
        return
      }
      if (step === 'file') {
        send(
          200,
          await cachedGithubRead('gh-file|' + url.search, () =>
            githubFile(ctx, url.searchParams.get('name') ?? '', url.searchParams.get('file') ?? '', url.searchParams.get('ref') ?? ''),
          ),
        )
        return
      }
      if (step === 'clone/preview') {
        send(200, await githubClonePreview(ctx, await readPayload(req)))
        return
      }
      if (step === 'clone') {
        const payload = await readPayload(req)
        if (payload.background === true) {
          send(200, startCloneJob(ctx, payload))
          return
        }
        send(200, await githubClone(ctx, payload))
        return
      }
      if (step === 'clone/status') {
        pruneCloneJobs()
        const job = cloneJobs.get(url.searchParams.get('id') ?? '')
        if (!job) {
          send(200, { ok: false, reason: 'unknown-job' })
          return
        }
        send(200, cloneJobSnapshot(job))
        return
      }
      if (step === 'config') {
        const payload = await readPayload(req)
        try {
          send(200, { ok: true, config: await writeGithubConfig(payload) })
        } catch (error) {
          send(200, { ok: false, reason: 'invalid-config', detail: clipText(error && error.message ? error.message : error) })
        }
        return
      }
      if (step === 'pulls') {
        send(
          200,
          await cachedGithubRead('gh-pulls|' + url.search, () =>
            githubPulls(
              ctx,
              url.searchParams.get('name') ?? '',
              url.searchParams.get('state') ?? 'open',
              url.searchParams.get('page') ?? '1',
            ),
          ),
        )
        return
      }
      if (step === 'pr/detail') {
        send(
          200,
          await cachedGithubRead('gh-pr-detail|' + url.search, () =>
            githubPrDetail(ctx, url.searchParams.get('name') ?? '', url.searchParams.get('number') ?? ''),
          ),
        )
        return
      }
      if (step === 'pr/comments') {
        send(
          200,
          await cachedGithubRead('gh-pr-comments|' + url.search, () =>
            githubPrComments(ctx, url.searchParams.get('name') ?? '', url.searchParams.get('number') ?? ''),
          ),
        )
        return
      }
      if (step === 'issues') {
        send(
          200,
          await cachedGithubRead('gh-issues|' + url.search, () =>
            githubIssues(
              ctx,
              url.searchParams.get('name') ?? '',
              url.searchParams.get('state') ?? 'open',
              url.searchParams.get('page') ?? '1',
            ),
          ),
        )
        return
      }
      if (step === 'issue') {
        send(
          200,
          await cachedGithubRead('gh-issue|' + url.search, () =>
            githubIssueDetail(ctx, url.searchParams.get('name') ?? '', url.searchParams.get('number') ?? ''),
          ),
        )
        return
      }
      if (step === 'actions/runs') {
        send(
          200,
          await cachedGithubRead('gh-actions-runs|' + url.search, () =>
            githubActionsRuns(ctx, url.searchParams.get('name') ?? '', url.searchParams.get('page') ?? '1'),
          ),
        )
        return
      }
      if (step === 'actions/run') {
        send(
          200,
          await cachedGithubRead('gh-actions-run|' + url.search, () =>
            githubActionsRunDetail(ctx, url.searchParams.get('name') ?? '', url.searchParams.get('runId') ?? ''),
          ),
        )
        return
      }
      if (step === 'fork') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubRepoFork(ctx, payload))
        return
      }
      if (step === 'star') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubRepoStar(ctx, payload))
        return
      }
      if (step === 'search') {
        send(
          200,
          await cachedGithubRead('gh-search|' + url.search, () =>
            githubCodeSearch(
              ctx,
              url.searchParams.get('name') ?? '',
              url.searchParams.get('q') ?? '',
              url.searchParams.get('page') ?? '1',
            ),
          ),
        )
        return
      }
      if (step === 'releases') {
        send(
          200,
          await cachedGithubRead('gh-releases|' + url.search, () =>
            githubReleases(ctx, url.searchParams.get('name') ?? '', url.searchParams.get('page') ?? '1'),
          ),
        )
        return
      }
      if (step === 'pr/create') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubPrCreate(ctx, payload))
        return
      }
      if (step === 'pr/merge') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubPrMerge(ctx, payload))
        return
      }
      if (step === 'pr/comment') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubPrComment(ctx, payload))
        return
      }
      if (step === 'pr/review') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubPrReview(ctx, payload))
        return
      }
      if (step === 'actions/act') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubActionRunAction(ctx, payload))
        return
      }
      if (step === 'issue/create') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubIssueCreate(ctx, payload))
        return
      }
      if (step === 'issue/comment') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubPrComment(ctx, payload, 'issue-not-found'))
        return
      }
      if (step === 'pr/state') {
        const payload = await readPrPayload(req)
        if (payload.__tooLarge === true) {
          send(200, { ok: false, reason: 'payload-too-large' })
          return
        }
        send(200, await githubPrSetState(ctx, payload))
        return
      }
      send(404, { ok: false, reason: 'unknown-action' })
      return
    }

    if (action === 'state') {
      const workspace = resolveWorkspace(ctx, url)
      if (workspace.pending) {
        send(200, { ok: false, reason: 'session-pending', detail: 'the Session workspace is not resolved yet' })
        return
      }
      const brief = url.searchParams.get('brief') === '1'
      const fresh = url.searchParams.get('fresh') === '1'
      send(
        200,
        await cachedRoute(
          `state|${workspace.cwd}|${brief ? 'brief' : 'full'}`,
          () => collectState(workspace.cwd, { brief }),
          fresh,
        ),
      )
      return
    }

    if (action === 'diff') {
      const cwd = resolveCwd(ctx, url)
      const state = await collectState(cwd)
      if (!state.ok) {
        send(200, { ok: false, reason: state.reason })
        return
      }
      const staged = url.searchParams.get('staged') === '1'
      send(200, await collectDiff(state.root, url.searchParams.get('path') ?? '', staged))
      return
    }

    if (action === 'refs') {
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      const [branchInfo, tags] = await Promise.all([collectBranches(root), collectTags(root)])
      const exactTag = await git(root, ['describe', '--tags', '--exact-match', 'HEAD'], 8000)
      send(200, {
        ok: true,
        root,
        current: branchInfo.current,
        detached: branchInfo.detached,
        tag: exactTag.failed ? '' : exactTag.out.trim(),
        branches: branchInfo.branches,
        tags,
      })
      return
    }

    if (action === 'branches') {
      const cwd = resolveCwd(ctx, url)
      send(
        200,
        await cachedRoute(`branches|${cwd}`, async () => {
          const root = await repositoryRoot(cwd)
          return root ? collectBranches(root) : { ok: false, reason: 'not-a-repository' }
        }),
      )
      return
    }

    if (action === 'switch') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      let payload = null
      try {
        payload = JSON.parse(await readBody(req))
      } catch {
        payload = null
      }
      if (!payload || (typeof payload.branch !== 'string' && typeof payload.detach !== 'string')) {
        send(200, { ok: false, reason: 'missing-target' })
        return
      }
      if (typeof payload.branch === 'string' && payload.branch.length > 0) {
        send(200, await switchBranch(root, payload.branch, {
          mode: typeof payload.mode === 'string' ? payload.mode : '',
          confirmStash: payload.confirmStash === true,
        }))
        return
      }
      send(200, await detachTo(root, payload.detach))
      return
    }

    if (action === 'merge') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      send(200, await mergeBranch(root, await readPayload(req)))
      return
    }

    if (action === 'branch/create' || action === 'branch/delete' || action === 'branch/rename') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      const payload = await readPayload(req)
      if (action === 'branch/create') send(200, await createBranch(root, payload))
      else if (action === 'branch/delete') send(200, await deleteBranch(root, payload))
      else send(200, await renameBranch(root, payload))
      return
    }

    if (action === 'sync') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      const cwd = resolveCwd(ctx, url)
      send(
        200,
        await cachedRoute(`sync|${cwd}`, async () => {
          const root = await repositoryRoot(cwd)
          return root ? collectSync(root) : { ok: false, reason: 'not-a-repository' }
        }),
      )
      return
    }

    if (action === 'stash/diff') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      const index = Number(url.searchParams.get('index') ?? '')
      if (!Number.isInteger(index) || index < 0 || index > 99) {
        send(200, { ok: false, reason: 'bad-number' })
        return
      }
      // Untracked files only appear with --include-untracked (git 2.35+); fall
      // back to the plain form so older gits still preview tracked changes.
      let shown = await git(root, ['stash', 'show', '-p', '--include-untracked', `stash@{${index}}`])
      if (shown.failed) shown = await git(root, ['stash', 'show', '-p', `stash@{${index}}`])
      if (shown.failed) {
        send(200, { ok: false, reason: 'stash-not-found', detail: clipText(shown.err || shown.out) })
        return
      }
      const text = String(shown.out || '')
      const limit = 200 * 1024
      send(200, {
        ok: true,
        index,
        diff: text.length > limit ? text.slice(0, limit) : text,
        truncated: text.length > limit,
      })
      return
    }

    if (action === 'stashes') {
      const cwd = resolveCwd(ctx, url)
      send(
        200,
        await cachedRoute(`stashes|${cwd}`, async () => {
          const root = await repositoryRoot(cwd)
          return root ? collectStashes(root) : { ok: false, reason: 'not-a-repository' }
        }),
      )
      return
    }

    if (action === 'stash/push' || action === 'stash/apply' || action === 'stash/drop') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      const payload = await readPayload(req)
      if (action === 'stash/push') send(200, await pushStash(root, payload))
      else if (action === 'stash/apply') send(200, await applyStash(root, payload))
      else send(200, await dropStash(root, payload))
      return
    }

    if (action === 'tags') {
      const cwd = resolveCwd(ctx, url)
      send(
        200,
        await cachedRoute(`tags|${cwd}`, async () => {
          const root = await repositoryRoot(cwd)
          return root ? { ok: true, tags: await collectTags(root) } : { ok: false, reason: 'not-a-repository' }
        }),
      )
      return
    }

    if (action === 'tag/create') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      send(200, await createTag(root, await readPayload(req)))
      return
    }

    if (action === 'cherry-pick' || action === 'revert') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      const payload = await readPayload(req)
      send(200, await replayCommit(root, action === 'revert' ? 'revert' : 'cherry-pick', payload.hash))
      return
    }

    if (action === 'worktrees') {
      const workspace = resolveWorkspace(ctx, url)
      if (workspace.pending) {
        send(200, { ok: false, reason: 'session-pending', detail: 'the Session workspace is not resolved yet' })
        return
      }
      const session = url.searchParams.get('session') || ''
      const listed = await cachedRoute(`worktrees|${workspace.cwd}|${session}`, () =>
        collectWorktrees(ctx, workspace.cwd),
      )
      // A reload must show the checkbox the Host still remembers.
      send(200, { ...listed, request: sessionWorktreeState(session) })
      return
    }
    if (action === 'worktree/request' || action === 'worktree/cancel') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      let payload = {}
      try {
        const raw = await readBody(req)
        const parsed = raw.trim() === '' ? {} : JSON.parse(raw)
        payload = parsed && typeof parsed === 'object' ? parsed : {}
      } catch {
        payload = {}
      }
      const sessionId = url.searchParams.get('session') || payload.session || ''
      if (action === 'worktree/cancel') {
        send(200, cancelSessionWorktree(sessionId))
        return
      }
      send(200, requestSessionWorktree(sessionId, payload.from))
      return
    }

    if (action === 'worktree/status') {
      const sessionId = url.searchParams.get('session') || ''
      send(200, sessionWorktreeState(sessionId))
      return
    }

    if (action === 'worktree/continue') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      send(200, await continueSessionWorktree(ctx, url.searchParams.get('session') || ''))
      return
    }

    if (action === 'worktree/enter') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      let payload = {}
      try {
        const raw = await readBody(req)
        const parsed = raw.trim() === '' ? {} : JSON.parse(raw)
        payload = parsed && typeof parsed === 'object' ? parsed : {}
      } catch {
        payload = {}
      }
      send(200, await enterSessionWorktree(ctx, url.searchParams.get('session') || '', payload.path))
      return
    }

    if (action === 'worktree/create') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      send(200, await createSessionWorktreeNow(ctx, url.searchParams.get('session') || ''))
      return
    }

    if (action === 'worktree/backfill') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      send(200, await backfillWorktrees(ctx, url.searchParams.get('session') || ''))
      return
    }

    if (action === 'worktree/restore') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      let payload = {}
      try {
        const raw = await readBody(req)
        const parsed = raw.trim() === '' ? {} : JSON.parse(raw)
        payload = parsed && typeof parsed === 'object' ? parsed : {}
      } catch {
        payload = {}
      }
      const workspace = resolveWorkspace(ctx, url)
      if (workspace.pending) {
        send(200, { ok: false, reason: 'session-pending', detail: 'the Session workspace is not resolved yet' })
        return
      }
      send(200, await restoreWorktree(workspace.cwd, payload))
      return
    }

    if (action === 'worktree/add' || action === 'worktree/remove' || action === 'worktree/prune') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      let payload = {}
      try {
        const raw = await readBody(req)
        const parsed = raw.trim() === '' ? {} : JSON.parse(raw)
        payload = parsed && typeof parsed === 'object' ? parsed : {}
      } catch {
        payload = {}
      }
      const workspace = resolveWorkspace(ctx, url)
      if (workspace.pending) {
        send(200, { ok: false, reason: 'session-pending', detail: 'the Session workspace is not resolved yet' })
        return
      }
      if (action === 'worktree/add') {
        send(200, await addWorktree(workspace.cwd, payload))
        return
      }
      if (action === 'worktree/remove') {
        send(200, await removeWorktree(workspace.cwd, payload))
        return
      }
      send(200, await pruneWorktrees(workspace.cwd))
      return
    }

    if (action === 'auto-commit') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      let payload = {}
      try {
        const raw = await readBody(req)
        const parsed = raw.trim() === '' ? {} : JSON.parse(raw)
        payload = parsed && typeof parsed === 'object' ? parsed : {}
      } catch {
        payload = {}
      }
      const workspace = resolveWorkspace(ctx, url)
      if (workspace.pending) {
        send(200, { ok: false, reason: 'session-pending', detail: 'the Session workspace is not resolved yet' })
        return
      }
      const state = await collectState(workspace.cwd)
      if (!state.ok) {
        send(200, { ok: false, reason: state.reason ?? 'not-a-repository', detail: state.detail ?? '' })
        return
      }
      send(200, await autoCommit(state.root, state, await withGithubRuntime(ctx, payload)))
      return
    }

    if (action === 'push') {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      let payload = {}
      try {
        const raw = await readBody(req)
        const parsed = raw.trim() === '' ? {} : JSON.parse(raw)
        payload = parsed && typeof parsed === 'object' ? parsed : {}
      } catch {
        payload = {}
      }
      const state = await collectState(resolveCwd(ctx, url))
      if (!state.ok) {
        send(200, { ok: false, reason: state.reason ?? 'not-a-repository', detail: state.detail ?? '' })
        return
      }
      if (state.detached || typeof state.branch !== 'string' || state.branch.trim() === '') {
        send(200, { ok: false, reason: 'detached', detail: 'HEAD is detached' })
        return
      }
      const github = await githubRuntime(ctx)
      const result = await pushCommitted(state.root, state.branch.trim(), normaliseCredentials(payload), {
        token: github.token,
        forceWithLease: payload.forceWithLease === true,
        followTags: payload.followTags === true,
      })
      const failed = result.pushed !== true
      send(200, {
        ...result,
        ok: !failed,
        reason: failed ? result.pushReason ?? 'push-failed' : '',
      })
      return
    }

    // File-level operations. Every one of them is user-triggered, works on
    // repo-relative paths only, and refuses anything the current status does
    // not support (untracked paths need `clean`, conflicts need `resolve`).
    if (
      action === 'stage' ||
      action === 'unstage' ||
      action === 'discard' ||
      action === 'clean' ||
      action === 'resolve' ||
      action === 'undo-commit'
    ) {
      if (req.method !== 'POST') {
        send(405, { ok: false, reason: 'method-not-allowed' })
        return
      }
      // Read the body before any git work: an unconsumed request body must not
      // have to wait for a subprocess.
      const payload = await readPayload(req)
      const workspace = resolveWorkspace(ctx, url)
      if (workspace.pending) {
        send(200, { ok: false, reason: 'session-pending', detail: 'the Session workspace is not resolved yet' })
        return
      }
      const root = await repositoryRoot(workspace.cwd)
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      if (action === 'stage') send(200, await stagePaths(root, payload))
      else if (action === 'unstage') send(200, await unstagePaths(root, payload))
      else if (action === 'discard') send(200, await discardPaths(root, payload))
      else if (action === 'clean') send(200, await cleanPaths(root, payload))
      else if (action === 'resolve') send(200, await resolvePaths(root, payload))
      else send(200, await undoCommit(root))
      return
    }

    if (action === 'graph') {
      const cwd = resolveCwd(ctx, url)
      const limit = url.searchParams.get('limit') ?? ''
      const skip = url.searchParams.get('skip') ?? ''
      const q = url.searchParams.get('q') ?? ''
      const fresh = url.searchParams.get('fresh') === '1'
      send(
        200,
        await cachedRoute(`graph|${cwd}|${limit}|${skip}|${q}`, async () => {
          const root = await repositoryRoot(cwd)
          if (!root) return { ok: false, reason: 'not-a-repository' }
          return collectGraph(root, limit, { skip, q })
        }, fresh),
      )
      return
    }

    if (action === 'commit') {
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      send(200, await collectCommit(root, url.searchParams.get('hash') ?? ''))
      return
    }

    if (action === 'commit-diff') {
      const root = await repositoryRoot(resolveCwd(ctx, url))
      if (!root) {
        send(200, { ok: false, reason: 'not-a-repository' })
        return
      }
      send(
        200,
        await collectCommitDiff(root, url.searchParams.get('hash') ?? '', url.searchParams.get('path') ?? ''),
      )
      return
    }

    if (action === 'suggestions') {
      send(200, await workspaceSuggestions(ctx, url))
      return
    }

    send(404, { ok: false, reason: 'unknown-action' })
  } catch (error) {
    send(500, { ok: false, reason: 'internal-error', detail: String(error && error.message ? error.message : error) })
  } finally {
    if (mutationInFlight) {
      routeMutationDepth = Math.max(0, routeMutationDepth - 1)
      // Invalidate again after the mutation settles: a read that started during
      // the mutation must neither be served from nor populate the cache.
      routeCache.clear()
      routeCacheEpoch += 1
      githubReadCache.clear()
      githubReadEpoch += 1
    }
  }
}

/**
 * Wait for the HTTP carrier before applying: a plugin that only reads
 * `ctx.get('webServer')` can run before that service is mounted and then
 * silently own no route.
 */
export const inject = ['webServer']

/**
 * Mount GitHub's remote MCP server at runtime with the stored token, so an
 * installed profile gets MCP without any environment variable. The row in
 * `cordis.patch.yml` stays as the environment-variable path for people who set
 * `DSH_GIT_BAR_GITHUB_TOKEN` themselves.
 */
async function configureGithubMcp(ctx) {
  if (process.env.DSH_GIT_BAR_MCP === 'off') return
  // An operator-provided token already mounts the declarative row; mounting a
  // second server under the same name would only collide.
  if (process.env[GITHUB_MCP_ENV]) {
    disposeGithubMcp()
    return
  }
  // Resolve the loader *before* touching credentials: a composition without a
  // loader (unit tests, headless hosts) must not spend a token refresh on this.
  const loader = ctx.get('loader')
  if (!loader || typeof loader.import !== 'function' || typeof ctx.plugin !== 'function') return
  let token = ''
  let access = null
  try {
    access = await githubAccessToken(ctx)
    token = access && typeof access.token === 'string' ? access.token : ''
  } catch {
    token = ''
  }
  if (token === '') {
    disposeGithubMcp()
    return
  }
  if (githubMcpRuntime.fiber && githubMcpRuntime.token === token) return
  let plugin = null
  try {
    const namespace = await loader.import('@deepseek-ai/dsh-mcp-client', () => [])
    plugin = typeof loader.unwrapExports === 'function' ? loader.unwrapExports(namespace) : namespace
  } catch (error) {
    ctx.logger?.warn?.(`dsh-git-bar: GitHub MCP client is unavailable (${String(error && error.message ? error.message : error)})`)
    return
  }
  if (!plugin) return
  disposeGithubMcp()
  try {
    const fiber = ctx.plugin(plugin, {
      serverName: 'github',
      transport: 'streamable-http',
      url: GITHUB_MCP_URL,
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': GITHUB_USER_AGENT },
      failOnStartupError: false,
    })
    githubMcpRuntime.fiber = (fiber && fiber.ctx && fiber.ctx.fiber) || fiber || null
    githubMcpRuntime.token = token
    ctx.logger?.info?.('dsh-git-bar: GitHub MCP server registered (runtime)')
  } catch (error) {
    disposeGithubMcp()
    ctx.logger?.warn?.(`dsh-git-bar: GitHub MCP registration failed (${String(error && error.message ? error.message : error)})`)
  }
}

/** Register the route family; without a Web carrier the plugin stays UI-only. */
export function apply(ctx) {
  if (!ctx || typeof ctx !== 'object') return
  // Older versions wrote the token into the Harness-home `.env`; that file is
  // boot-critical and must never carry this field. Strip a leftover line once
  // per load so an upgraded profile starts cleanly.
  try {
    const cleanup = cleanupGithubEnvToken()
    if (cleanup && typeof cleanup.catch === 'function') cleanup.catch(() => {})
  } catch (error) {
    /* optional cleanup must never block boot */
  }
  // MCP needs the credential store and the loader, both of which may mount after
  // this plugin, so the first attempt waits for the boot to settle. Without a
  // loader there is nothing to mount into (unit tests, headless hosts).
  let canMountMcp = false
  try {
    canMountMcp = Boolean(ctx.get('loader')) && typeof ctx.plugin === 'function'
  } catch (error) {
    canMountMcp = false
  }
  let bootTimer = null
  if (canMountMcp) {
    try {
      bootTimer = setTimeout(() => configureGithubMcp(ctx).catch(() => {}), 2500)
    } catch (error) {
      bootTimer = null
    }
  }
  try {
    ctx.effect(() => () => {
      if (bootTimer !== null) clearTimeout(bootTimer)
      disposeGithubMcp()
    })
  } catch (error) {
    if (bootTimer !== null) clearTimeout(bootTimer)
    bootTimer = null
    try {
      disposeGithubMcp()
    } catch (disposeError) {
      /* ignore */
    }
  }
  // A New Session row can ask for a worktree before the first message; the
  // hooks create it as Agent maintenance so the turn starts in the checkout.
  // Install them independently of the HTTP transport: a route conflict or a
  // composition without webServer must not disable session worktree behavior.
  try {
    installWorktreeHooks(ctx)
  } catch (error) {
    try {
      ctx.logger?.warn?.(
        `dsh-git-bar: worktree hooks are unavailable (${String(error && error.message ? error.message : error)})`,
      )
    } catch (logError) {
      /* ignore */
    }
  }
  let webServer = null
  try {
    webServer = ctx.get('webServer')
  } catch (error) {
    webServer = null
  }
  if (!webServer) {
    try {
      ctx.logger?.info?.('dsh-git-bar: no webServer in this composition; host routes are unavailable')
    } catch (error) {
      /* ignore */
    }
    return
  }
  try {
    ctx.effect(() =>
      webServer.register({
        kind: 'prefix',
        path: PREFIX,
        auth: 'required',
        handler: (req, res) => handle(ctx, req, res),
      }),
    )
  } catch (error) {
    // A route conflict must never keep DSH from booting; the UI half still loads.
    try {
      ctx.logger?.warn?.(
        `dsh-git-bar: host routes are unavailable (${String(error && error.message ? error.message : error)})`,
      )
    } catch (logError) {
      /* ignore */
    }
    return
  }
}

process.env.DSH_GIT_BAR_MCP = 'off'
// Strip a half-populated GIT_CONFIG_* environment (the desktop process can export GIT_CONFIG_COUNT
// without the matching keys, which breaks every git child).
for (const key of Object.keys(process.env)) {
  if (key === 'GIT_CONFIG_COUNT' || /^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(key)) delete process.env[key]
}

// Offline checks for the worktree routes: list / add / remove / prune, against
// a real temporary repository. `ctx.get('worktrees')` stands in for DSH's own
// forge worktree service so the "official" flag is covered too.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, existsSync, rmSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { apply, parseWorktrees, worktreeServiceAvailable } from '../index.js'

const results = []
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail: detail === undefined ? '' : String(detail) })

function sh(cwd, args, allowFailure = false) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  } catch (error) {
    if (allowFailure) return `${error.stdout ?? ''}${error.stderr ?? ''}`
    throw error
  }
}

function makeRepo() {
  const base = mkdtempSync(join(tmpdir(), 'dshgit-wt-'))
  const dir = join(base, 'work')
  execFileSync('git', ['init', '-b', 'main', dir], { encoding: 'utf8' })
  sh(dir, ['config', 'user.name', 'T'])
  sh(dir, ['config', 'user.email', 't@l'])
  writeFileSync(join(dir, 'a.js'), 'one\n')
  sh(dir, ['add', '-A'])
  sh(dir, ['commit', '-m', 'base'])
  return { base, dir }
}

async function ask(repoDir, path, method = 'GET', body = null, options = {}) {
  const routes = []
  const ctx = {
    get(name) {
      if (name === 'webServer') return { register: (route) => (routes.push(route), () => {}) }
      if (name === 'workingDirectory') return { defaultDirectory: repoDir, get: () => repoDir }
      if (name === 'sessions') return { get: (id) => ({ id }) }
      if (name === 'worktrees' && options.official === true) return { create: () => {} }
      return undefined
    },
    effect: (fn) => fn(),
    logger: { info: () => {} },
  }
  apply(ctx)
  return new Promise((done) => {
    const req = new Readable({ read() {} })
    req.method = method
    req.url = path
    req.push(body === null ? '' : JSON.stringify(body))
    req.push(null)
    routes[0].handler(req, { writeHead() {}, end: (raw) => done(JSON.parse(raw)) })
  })
}

const Q = '?session=s1'
const findWorktree = (listing, path) =>
  (listing.worktrees || []).find((item) => item.path.toLowerCase() === path.toLowerCase())
const repoBase = (dir) => dir.replace(/\\/g, '/')

// ── pure parser + capability probe ────────────────────────────────────────
{
  const sample = [
    'worktree E:/repo',
    'HEAD 1111111111111111111111111111111111111111',
    'branch refs/heads/main',
    '',
    'worktree E:/repo/.agents/worktrees/feat-x',
    'HEAD 2222222222222222222222222222222222222222',
    'detached',
    'locked reason here',
    '',
    'worktree E:/gone',
    'HEAD 3333333333333333333333333333333333333333',
    'branch refs/heads/old',
    'prunable gitdir file points to non-existent location',
    '',
  ].join('\n')
  const parsed = parseWorktrees(sample)
  check('parse: three stanzas', parsed.length === 3, JSON.stringify(parsed))
  check('parse: main branch', parsed[0].branch === 'main' && parsed[0].locked === false, JSON.stringify(parsed[0]))
  check(
    'parse: detached + locked',
    parsed[1].detached === true && parsed[1].locked === true && parsed[1].lockReason === 'reason here',
    JSON.stringify(parsed[1]),
  )
  check(
    'parse: prunable reason',
    parsed[2].prunable === true && /non-existent/.test(parsed[2].pruneReason),
    JSON.stringify(parsed[2]),
  )
  check('official: absent without the service', worktreeServiceAvailable({ get: () => undefined }) === false, '')
  check(
    'official: present with the forge service',
    worktreeServiceAvailable({ get: (name) => (name === 'worktrees' ? {} : undefined) }) === true,
    '',
  )
}

// ── list / add / open target / duplicate / bad branch ─────────────────────
{
  const { base, dir } = makeRepo()

  const empty = await ask(dir, `/dsh-git-bar/worktrees${Q}`)
  check('list: ok', empty.ok === true, JSON.stringify(empty))
  check('list: only the main checkout', empty.worktrees.length === 1 && empty.worktrees[0].main === true, JSON.stringify(empty.worktrees))
  check('list: official flag off in a plain profile', empty.official === false, String(empty.official))
  check(
    'list: current branch and head reported for the base picker',
    empty.currentBranch === 'main' && empty.detached === false && /^[0-9a-f]{7,}$/.test(String(empty.currentHead)),
    JSON.stringify({ branch: empty.currentBranch, head: empty.currentHead, detached: empty.detached }),
  )

  // GitHub's Windows runner hands out 8.3 short temp paths (RUNNER~1) while Git
  // reports the long spelling; compare against the canonical directory.
  const longDir = realpathSync.native ? realpathSync.native(dir) : realpathSync(dir)

  const created = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'feat/x' })
  check('add: ok', created.ok === true, JSON.stringify(created))
  check(
    'add: default directory under .agents/worktrees',
    created.ok === true && created.path.toLowerCase() === join(longDir, '.agents', 'worktrees', 'feat-x').toLowerCase(),
    String(created.path),
  )
  check('add: checkout exists', created.ok === true && existsSync(join(created.path, '.git')), String(created.path))
  check('add: base commit reported', created.ok === true && typeof created.shortBase === 'string' && created.shortBase.length >= 7, JSON.stringify(created))

  const parentIgnore = join(dir, '.agents', 'worktrees', '.gitignore')
  check('add: fresh worktree dir hides itself from git', existsSync(parentIgnore), parentIgnore)

  const listed = await ask(dir, `/dsh-git-bar/worktrees${Q}`, 'GET', null, { official: true })
  check('list: two worktrees', listed.worktrees.length === 2, JSON.stringify(listed.worktrees))
  const added = findWorktree(listed, created.path)
  check('list: new worktree reports its branch', added && added.branch === 'feat/x' && added.main === false, JSON.stringify(added))
  check('list: official flag follows the service', listed.official === true, String(listed.official))
  check('add: status stays clean in the main checkout', sh(dir, ['status', '--porcelain']).trim() === '', sh(dir, ['status', '--porcelain']))

  const duplicateBranch = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'feat/x' })
  check('add: existing branch refused', duplicateBranch.ok === false && duplicateBranch.reason === 'branch-exists', JSON.stringify(duplicateBranch))

  const badBranch = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'bad..branch' })
  check('add: invalid ref name refused', badBranch.ok === false && badBranch.reason === 'bad-branch', JSON.stringify(badBranch))

  const takenPath = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', {
    branch: 'feat/other',
    path: join(dir, '.agents', 'worktrees', 'feat-x'),
  })
  check('add: occupied path refused', takenPath.ok === false && takenPath.reason === 'path-exists', JSON.stringify(takenPath))

  // Remove: a dirty worktree is refused with its own reason, a clean one goes.
  writeFileSync(join(added.path, 'dirty.txt'), 'x\n')
  const dirty = await ask(dir, `/dsh-git-bar/worktree/remove${Q}`, 'POST', { path: added.path })
  check('remove: dirty worktree refused', dirty.ok === false && dirty.reason === 'dirty', JSON.stringify(dirty))
  check('remove: refused removal leaves the checkout', existsSync(added.path), added.path)

  rmSync(join(added.path, 'dirty.txt'), { force: true })
  const removed = await ask(dir, `/dsh-git-bar/worktree/remove${Q}`, 'POST', { path: added.path })
  check('remove: clean worktree removed', removed.ok === true, JSON.stringify(removed))
  check('remove: directory is gone', !existsSync(added.path), added.path)
  const afterRemove = await ask(dir, `/dsh-git-bar/worktrees${Q}`)
  check('remove: registration is gone', afterRemove.worktrees.length === 1, JSON.stringify(afterRemove.worktrees))

  const mainRemove = await ask(dir, `/dsh-git-bar/worktree/remove${Q}`, 'POST', { path: empty.worktrees[0].path })
  check('remove: the main checkout is protected', mainRemove.ok === false && mainRemove.reason === 'main-worktree', JSON.stringify(mainRemove))

  const outside = await ask(dir, `/dsh-git-bar/worktree/remove${Q}`, 'POST', { path: join(base, 'elsewhere') })
  check('remove: unregistered path refused', outside.ok === false && outside.reason === 'not-listed', JSON.stringify(outside))

  rmSync(base, { recursive: true, force: true })
}

// ── locked worktrees + prune ──────────────────────────────────────────────
{
  const { base, dir } = makeRepo()
  const created = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'locked-one' })
  check('locked: fixture created', created.ok === true, JSON.stringify(created))

  sh(dir, ['worktree', 'lock', created.path])
  const lockedList = await ask(dir, `/dsh-git-bar/worktrees${Q}`)
  check('locked: list flags the registration', findWorktree(lockedList, created.path).locked === true, JSON.stringify(findWorktree(lockedList, created.path)))
  const lockedRemove = await ask(dir, `/dsh-git-bar/worktree/remove${Q}`, 'POST', { path: created.path })
  check('locked: remove refused', lockedRemove.ok === false && lockedRemove.reason === 'locked', JSON.stringify(lockedRemove))
  sh(dir, ['worktree', 'unlock', created.path])

  // Deleting the directory behind git's back leaves a prunable registration.
  rmSync(created.path, { recursive: true, force: true })
  const stale = await ask(dir, `/dsh-git-bar/worktrees${Q}`)
  const staleRow = findWorktree(stale, created.path)
  check('prune: missing checkout is flagged prunable', Boolean(staleRow) && staleRow.prunable === true && staleRow.exists === false, JSON.stringify(staleRow))

  const pruned = await ask(dir, `/dsh-git-bar/worktree/prune${Q}`, 'POST', {})
  check('prune: ok', pruned.ok === true, JSON.stringify(pruned))
  check('prune: reports the forgotten path', Array.isArray(pruned.pruned) && pruned.pruned.some((line) => line.includes('locked-one') || line.includes('worktrees')), JSON.stringify(pruned.pruned))
  const clean = await ask(dir, `/dsh-git-bar/worktrees${Q}`)
  check('prune: stale registration is gone', clean.worktrees.length === 1, JSON.stringify(clean.worktrees))

  rmSync(base, { recursive: true, force: true })
}

// ── not a repository / explicit branch base ───────────────────────────────
{
  const base = mkdtempSync(join(tmpdir(), 'dshgit-wt-norepo-'))
  const listing = await ask(base, `/dsh-git-bar/worktrees${Q}`)
  check('list: non-repository reports its reason', listing.ok === false && listing.reason === 'not-a-repository', JSON.stringify(listing))
  rmSync(base, { recursive: true, force: true })

  const { base: repoBaseDir, dir } = makeRepo()
  writeFileSync(join(dir, 'b.js'), 'two\n')
  sh(dir, ['add', '-A'])
  sh(dir, ['commit', '-m', 'second'])
  const first = sh(dir, ['rev-parse', 'HEAD~1']).trim()
  const fromOld = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'from-old', from: first })
  check('add: explicit base commit honoured', fromOld.ok === true && fromOld.baseCommit === first, JSON.stringify(fromOld))
  check(
    'add: old base checked out',
    fromOld.ok === true && sh(fromOld.path, ['log', '-1', '--format=%H']).trim() === first,
    String(fromOld.path),
  )
  const unknownFrom = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'nope', from: 'does-not-exist' })
  check('add: unknown base refused', unknownFrom.ok === false && unknownFrom.reason === 'unknown-from', JSON.stringify(unknownFrom))
  rmSync(repoBaseDir, { recursive: true, force: true })
}

console.log(JSON.stringify(results, null, 2))
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

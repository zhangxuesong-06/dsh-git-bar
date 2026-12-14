process.env.DSH_GIT_BAR_DISABLE_ROUTE_CACHE = '1'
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
import {
  cancelSessionWorktree,
  cleanupArchivedWorktree,
  continueSessionWorktree,
  createSessionWorktreeNow,
  enterSessionWorktree,
  installWorktreeHooks,
  requestSessionWorktree,
  sessionWorktreeState,
} from '../index.js'

const dataDir = mkdtempSync(join(tmpdir(), 'dshgit-wt-data-'))
process.env.DSH_GIT_BAR_DATA_DIR = dataDir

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

// ── first-message worktree (New Session checkbox) ─────────────────────────
{
  const { base, dir } = makeRepo()
  const handlers = new Map()
  const setCalls = []
  const ctx = {
    on(name, handler) {
      if (!handlers.has(name)) handlers.set(name, [])
      handlers.get(name).push(handler)
    },
    get(name) {
      if (name !== 'workingDirectory') return undefined
      return { get: () => dir, set: async (agent, path) => setCalls.push(path) }
    },
  }
  installWorktreeHooks(ctx)
  const waitFor = async (predicate, ms = 5000) => {
    const start = Date.now()
    while (Date.now() - start < ms) {
      if (predicate()) return true
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    return predicate()
  }
  const inbox = handlers.get('agent/inbox/inserted')[0]
  const preStep = handlers.get('agent/pre-step')[0]
  const agentOf = (id) => ({
    session: { id },
    runMaintenance: async (fn) => await fn(new AbortController().signal),
  })

  const firstId = 'session-test-first-0001'
  // The New Session row reads the pending request from the worktree listing.
  requestSessionWorktree('s1', 'main')
  const withRequest = await ask(dir, `/dsh-git-bar/worktrees${Q}`)
  check('request: listing carries the pending request', withRequest.request && withRequest.request.pending === true, JSON.stringify(withRequest.request))
  cancelSessionWorktree('s1')
  const request = requestSessionWorktree(firstId, 'main')
  check('request: stored for the Session', request.ok === true && request.from === 'main', JSON.stringify(request))
  check('request: pending before the first message', sessionWorktreeState(firstId).pending === true, JSON.stringify(sessionWorktreeState(firstId)))
  inbox({ agent: agentOf(firstId) })
  check('request: inbox hold creates the worktree', await waitFor(() => sessionWorktreeState(firstId).pending === false), JSON.stringify(sessionWorktreeState(firstId)))
  check('request: entered the created checkout', setCalls.length === 1 && setCalls[0].replace(/\\/g, '/').includes('.agents/worktrees'), JSON.stringify(setCalls))
  check('request: worktree registered in git', (await ask(dir, `/dsh-git-bar/worktrees${Q}`)).worktrees.length === 2, 'expected main + created')

  // Withdrawing a request before the first message creates nothing.
  const secondId = 'session-test-second-0002'
  requestSessionWorktree(secondId, 'main')
  cancelSessionWorktree(secondId)
  check('request: cancel clears the request', sessionWorktreeState(secondId).pending === false, JSON.stringify(sessionWorktreeState(secondId)))
  const before = setCalls.length
  inbox({ agent: agentOf(secondId) })
  await new Promise((resolve) => setTimeout(resolve, 200))
  check('request: cancelled request creates nothing', setCalls.length === before, JSON.stringify(setCalls))

  // The pre-step fallback covers a message no inbox hold took.
  const thirdId = 'session-test-third-0003'
  requestSessionWorktree(thirdId, 'main')
  const decision = await preStep({ agent: agentOf(thirdId), signal: new AbortController().signal }, () => 'next')
  check('request: pre-step fallback creates the worktree', decision === 'next' && setCalls.length === before + 1, JSON.stringify({ decision, calls: setCalls.length }))
  check('request: pre-step fallback clears the request', sessionWorktreeState(thirdId).pending === false, JSON.stringify(sessionWorktreeState(thirdId)))

  // A Session outside a repository falls back to its own checkout instead of blocking.
  const outside = mkdtempSync(join(tmpdir(), 'dshgit-wt-outside-'))
  const failingHandlers = new Map()
  const failingCtx = {
    on(name, handler) {
      if (!failingHandlers.has(name)) failingHandlers.set(name, [])
      failingHandlers.get(name).push(handler)
    },
    get(name) {
      if (name !== 'workingDirectory') return undefined
      return { get: () => outside, set: async () => {} }
    },
  }
  installWorktreeHooks(failingCtx)
  const failingId = 'session-test-fail-0004'
  requestSessionWorktree(failingId, 'main')
  failingHandlers.get('agent/inbox/inserted')[0]({ agent: agentOf(failingId) })
  check('request: failure is kept for the dock', await waitFor(() => sessionWorktreeState(failingId).failed === true), JSON.stringify(sessionWorktreeState(failingId)))
  check(
    'request: failure records its reason and stops pending',
    sessionWorktreeState(failingId).pending === false && sessionWorktreeState(failingId).error !== '',
    JSON.stringify(sessionWorktreeState(failingId)),
  )
  cancelSessionWorktree(failingId)
  check('request: cancel clears a failed request', sessionWorktreeState(failingId).failed === false, JSON.stringify(sessionWorktreeState(failingId)))
  rmSync(outside, { recursive: true, force: true })

  // Archive cleanup removes the checkout recorded for that Session.
  const createdPath = setCalls[0]
  const cleaned = await cleanupArchivedWorktree(firstId)
  check('archive: recorded worktree removed', cleaned.cleaned === true && !existsSync(createdPath), JSON.stringify(cleaned))
  const afterCleanup = await ask(dir, `/dsh-git-bar/worktrees${Q}`)
  check(
    'archive: git no longer lists the removed checkout',
    !afterCleanup.worktrees.some((row) => row.path.toLowerCase() === createdPath.toLowerCase()),
    JSON.stringify(afterCleanup.worktrees),
  )

  // A dirty worktree survives archive cleanup.
  const dirtyId = 'session-test-dirty-0005'
  const beforeDirty = setCalls.length
  requestSessionWorktree(dirtyId, 'main')
  inbox({ agent: agentOf(dirtyId) })
  await waitFor(() => setCalls.length > beforeDirty && sessionWorktreeState(dirtyId).pending === false)
  check('archive: dirty setup created a worktree', setCalls.length > beforeDirty && sessionWorktreeState(dirtyId).failed !== true, JSON.stringify(sessionWorktreeState(dirtyId)))
  const dirtyPath = setCalls[setCalls.length - 1]
  writeFileSync(join(dirtyPath, 'dirty.txt'), 'x')
  const kept = await cleanupArchivedWorktree(dirtyId)
  check('archive: dirty worktree retained', kept.cleaned === false && kept.reason === 'dirty' && existsSync(dirtyPath), JSON.stringify(kept))
  rmSync(join(dirtyPath, 'dirty.txt'))
  const cleanedDirty = await cleanupArchivedWorktree(dirtyId)
  check('archive: cleaned once the dirty file is gone', cleanedDirty.cleaned === true && !existsSync(dirtyPath), JSON.stringify(cleanedDirty))

  rmSync(base, { recursive: true, force: true })
}

// ── continue in project ───────────────────────────────────────────────────
{
  const { base, dir } = makeRepo()
  const longDir = realpathSync.native ? realpathSync.native(dir) : realpathSync(dir)
  const added = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'cont/x' })
  check('continue: setup creates a worktree', added.ok === true, JSON.stringify(added))
  let current = added.path
  const moved = []
  const ctx = {
    get(name) {
      if (name === 'workingDirectory') {
        return {
          get: () => current,
          set: async (agent, path) => {
            moved.push(path)
            current = path
          },
        }
      }
      if (name === 'sessions') return { get: (id) => ({ id }) }
      if (name === 'agents') {
        return {
          get: (id) => (id === 'session-cont'
            ? { runMaintenance: async (fn) => await fn(new AbortController().signal) }
            : undefined),
        }
      }
      return undefined
    },
  }
  const result = await continueSessionWorktree(ctx, 'session-cont')
  check(
    'continue: moves the Session to the primary checkout',
    result.ok === true
      && result.path.toLowerCase() === longDir.toLowerCase()
      && moved.length === 1
      && moved[0].toLowerCase() === longDir.toLowerCase(),
    JSON.stringify({ result, moved }),
  )
  const again = await continueSessionWorktree(ctx, 'session-cont')
  check('continue: already-main is refused', again.ok === false && again.reason === 'already-main', JSON.stringify(again))
  const entered = await enterSessionWorktree(ctx, 'session-cont', added.path)
  check(
    'enter: moves the Session into the worktree',
    entered.ok === true
      && entered.path.toLowerCase() === added.path.toLowerCase()
      && moved.length === 2
      && moved[1].toLowerCase() === added.path.toLowerCase(),
    JSON.stringify({ entered, moved }),
  )
  const againEnter = await enterSessionWorktree(ctx, 'session-cont', added.path)
  check('enter: already-current is refused', againEnter.ok === false && againEnter.reason === 'already-current', JSON.stringify(againEnter))
  const unknownEnter = await enterSessionWorktree(ctx, 'session-cont', join(dir, 'no-such-checkout'))
  check('enter: unregistered path is refused', unknownEnter.ok === false && unknownEnter.reason === 'not-listed', JSON.stringify(unknownEnter))
  const second = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'cont/y' })
  rmSync(second.path, { recursive: true, force: true })
  const missingEnter = await enterSessionWorktree(ctx, 'session-cont', second.path)
  check('enter: a deleted checkout is refused', missingEnter.ok === false && missingEnter.reason === 'path-missing', JSON.stringify(missingEnter))
  const busy = await continueSessionWorktree({
    get(name) {
      if (name === 'workingDirectory') return { get: () => added.path, set: async () => {} }
      if (name === 'sessions') return { get: (id) => ({ id }) }
      if (name === 'agents') return { get: () => undefined }
      return undefined
    },
  }, 'session-busy')
  check('continue: an unloaded Session is busy', busy.ok === false && busy.reason === 'session-busy', JSON.stringify(busy))
  rmSync(base, { recursive: true, force: true })
}

// ── progress phases, retry and restore ───────────────────────────────────
{
  const { base, dir } = makeRepo()

  const phaseId = 'session-phase-0006'
  requestSessionWorktree(phaseId, 'main')
  const slowCtx = {
    get(name) {
      if (name === 'workingDirectory') {
        return {
          get: () => dir,
          set: async () => {
            await new Promise((resolve) => setTimeout(resolve, 80))
          },
        }
      }
      if (name === 'agents') {
        return { get: () => ({ session: { id: phaseId }, runMaintenance: async (fn) => await fn(new AbortController().signal) }) }
      }
      return undefined
    },
  }
  const running = createSessionWorktreeNow(slowCtx, phaseId)
  const phaseDeadline = Date.now() + 5000
  while (Date.now() < phaseDeadline && sessionWorktreeState(phaseId).phase !== 'enter') {
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  const mid = sessionWorktreeState(phaseId)
  check('phase: reports entering while switching directories', mid.creating === true && mid.phase === 'enter', JSON.stringify(mid))
  const finished = await running
  check('phase: finishes and clears the request', finished.ok === true && sessionWorktreeState(phaseId).pending === false, JSON.stringify(finished))

  // A failed attempt stays visible for the dock's retry button.
  const failId = 'session-phase-fail-0007'
  const outside = mkdtempSync(join(tmpdir(), 'dshgit-wt-phase-out-'))
  requestSessionWorktree(failId, 'main')
  const failCtx = {
    get(name) {
      if (name === 'workingDirectory') return { get: () => outside, set: async () => {} }
      if (name === 'agents') {
        return { get: () => ({ session: { id: failId }, runMaintenance: async (fn) => await fn(new AbortController().signal) }) }
      }
      return undefined
    },
  }
  const failed = await createSessionWorktreeNow(failCtx, failId)
  const failedState = sessionWorktreeState(failId)
  check(
    'retry: failure is visible and not pending',
    failed.ok === false && failedState.failed === true && failedState.pending === false,
    JSON.stringify({ failed, failedState }),
  )
  cancelSessionWorktree(failId)
  rmSync(outside, { recursive: true, force: true })

  // Restore re-creates a deleted checkout from its registered branch.
  const added = await ask(dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'rest/x' })
  rmSync(added.path, { recursive: true, force: true })
  const restored = await ask(dir, `/dsh-git-bar/worktree/restore${Q}`, 'POST', { path: added.path })
  check('restore: missing checkout recreated', restored.ok === true && existsSync(join(restored.path, '.git')), JSON.stringify(restored))
  const restoredHead = sh(restored.path, ['rev-parse', '--abbrev-ref', 'HEAD']).trim()
  check('restore: checkout is on the original branch', restoredHead === 'rest/x', restoredHead)

  // Old plugin-created worktrees can be registered by branch prefix, then the
  // archive hook removes them without a per-session record.
  {
    const old = makeRepo()
    const added = await ask(old.dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'dsh-deadbeef-abcd' })
    const skipped = await ask(old.dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'feature/plain' })
    const backfilled = await ask(old.dir, `/dsh-git-bar/worktree/backfill${Q}`, 'POST', {})
    check(
      'backfill: only generated branches registered',
      backfilled.ok === true && backfilled.registered === 1,
      JSON.stringify(backfilled),
    )
    const cleaned = await cleanupArchivedWorktree('session-deadbeef-0001')
    check(
      'backfill: archived session cleans by prefix',
      cleaned.cleaned === true && !existsSync(added.path),
      JSON.stringify(cleaned),
    )
    check('backfill: plain branch left alone', existsSync(join(skipped.path, '.git')), skipped.path)
    rmSync(old.base, { recursive: true, force: true })
  }

  {
    requestSessionWorktree('session-archive-req-0001', 'main')
    const before = sessionWorktreeState('session-archive-req-0001')
    await cleanupArchivedWorktree('session-archive-req-0001')
    const after = sessionWorktreeState('session-archive-req-0001')
    check(
      'archive: a pending request is cleared',
      before.pending === true && after.pending === false,
      JSON.stringify({ before, after }),
    )
  }

  // A plain listing is enough for the one-time migration; no manual action.
  {
    const auto = makeRepo()
    const added = await ask(auto.dir, `/dsh-git-bar/worktree/add${Q}`, 'POST', { branch: 'dsh-00c0ffee-abcd' })
    const listed = await ask(auto.dir, `/dsh-git-bar/worktrees${Q}`)
    check(
      'auto-backfill: listing sees the generated worktree',
      listed.ok === true && listed.worktrees.some((row) => row.branch === 'dsh-00c0ffee-abcd'),
      JSON.stringify(listed && { ok: listed.ok, worktrees: (listed.worktrees || []).map((row) => row.branch) }),
    )
    const cleaned = await cleanupArchivedWorktree('session-00c0ffee-0001')
    check(
      'auto-backfill: archive cleans without the manual button',
      cleaned.cleaned === true && !existsSync(added.path),
      JSON.stringify(cleaned),
    )
    rmSync(auto.base, { recursive: true, force: true })
  }

  rmSync(base, { recursive: true, force: true })
}

console.log(JSON.stringify(results, null, 2))
rmSync(dataDir, { recursive: true, force: true })
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

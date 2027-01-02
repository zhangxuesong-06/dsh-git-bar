process.env.DSH_GIT_BAR_DISABLE_ROUTE_CACHE = '1'
process.env.DSH_GIT_BAR_MCP = 'off'
// Strip a half-populated GIT_CONFIG_* environment (the desktop process can export GIT_CONFIG_COUNT
// without the matching keys, which breaks every git child).
for (const key of Object.keys(process.env)) {
  if (key === 'GIT_CONFIG_COUNT' || /^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(key)) delete process.env[key]
}

// Offline checks for the daily Git routes: branch create/delete/rename,
// stash save/list/apply/drop, tags, cherry-pick and revert, against a real
// temporary repository.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { apply } from '../index.js'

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
  const base = mkdtempSync(join(tmpdir(), 'dshgit-daily-'))
  const dir = join(base, 'work')
  execFileSync('git', ['init', '-b', 'main', dir], { encoding: 'utf8' })
  sh(dir, ['config', 'user.name', 'T'])
  sh(dir, ['config', 'user.email', 't@l'])
  writeFileSync(join(dir, 'a.js'), 'one\n')
  sh(dir, ['add', '-A'])
  sh(dir, ['commit', '-m', 'base'])
  return { base, dir }
}

async function ask(repoDir, path, method = 'GET', body = null) {
  const routes = []
  const ctx = {
    get(name) {
      if (name === 'webServer') return { register: (route) => (routes.push(route), () => {}) }
      if (name === 'workingDirectory') return { defaultDirectory: repoDir, get: () => repoDir }
      if (name === 'sessions') return { get: (id) => ({ id }) }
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

// ── branches ──────────────────────────────────────────────────────────────
{
  const { base, dir } = makeRepo()
  const created = await ask(dir, `/dsh-git-bar/branch/create${Q}`, 'POST', { name: 'feat/a' })
  check('branch: create', created.ok === true && created.name === 'feat/a', JSON.stringify(created))
  check('branch: listed after create', sh(dir, ['branch', '--list', 'feat/a']).includes('feat/a'), 'missing')
  const duplicate = await ask(dir, `/dsh-git-bar/branch/create${Q}`, 'POST', { name: 'feat/a' })
  check('branch: duplicate refused', duplicate.ok === false && duplicate.reason === 'branch-exists', JSON.stringify(duplicate))
  const bad = await ask(dir, `/dsh-git-bar/branch/create${Q}`, 'POST', { name: 'bad..name' })
  check('branch: invalid name refused', bad.ok === false && bad.reason === 'bad-branch', JSON.stringify(bad))
  const renamed = await ask(dir, `/dsh-git-bar/branch/rename${Q}`, 'POST', { from: 'feat/a', to: 'feat/b' })
  check('branch: rename', renamed.ok === true && sh(dir, ['branch', '--list', 'feat/b']).includes('feat/b'), JSON.stringify(renamed))
  // ── merge ──────────────────────────────────────────────────────────────
  sh(dir, ['checkout', '-b', 'merge-src'])
  writeFileSync(join(dir, 'merged.txt'), 'from merge-src\n')
  sh(dir, ['add', '-A'])
  sh(dir, ['commit', '-m', 'merge source'])
  sh(dir, ['checkout', 'main'])
  const merged = await ask(dir, `/dsh-git-bar/merge${Q}`, 'POST', { branch: 'merge-src' })
  check('merge: fast-forward merges the branch', merged.ok === true && merged.fastForward === true && existsSync(join(dir, 'merged.txt')), JSON.stringify(merged))
  // ── sync (outgoing / incoming) ──────────────────────────────────────────
  {
    const remote = join(base, 'remote-sync.git')
    sh(dir, ['init', '--bare', remote])
    sh(dir, ['remote', 'add', 'origin', remote])
    sh(dir, ['push', '-u', 'origin', 'main'])

    // Another clone pushes one commit first, so this checkout is behind.
    const other = join(base, 'other-sync')
    execFileSync('git', ['clone', '-b', 'main', remote, other], { encoding: 'utf8' })
    sh(other, ['config', 'user.name', 'T'])
    sh(other, ['config', 'user.email', 't@l'])
    writeFileSync(join(other, 'from-remote.txt'), 'remote only\n')
    sh(other, ['add', '-A'])
    sh(other, ['commit', '-m', 'remote commit'])
    sh(other, ['push', 'origin', 'main'])
    execFileSync('git', ['fetch', 'origin'], { cwd: dir, encoding: 'utf8' })
    const behind = await ask(dir, `/dsh-git-bar/sync${Q}`)
    check(
      'sync: incoming commit is listed',
      behind.ok === true && behind.behind === 1 && behind.incoming.length === 1 && behind.incoming[0].subject === 'remote commit',
      JSON.stringify(behind),
    )

    const syncPost = await ask(dir, `/dsh-git-bar/sync${Q}`, 'POST', {})
    check('sync: POST refused', syncPost.ok === false && syncPost.reason === 'method-not-allowed', JSON.stringify(syncPost))

    // A local commit on top makes it ahead as well (diverged is fine to display).
    writeFileSync(join(dir, 'to-push.txt'), 'local only\n')
    sh(dir, ['add', '-A'])
    sh(dir, ['commit', '-m', 'local commit for push'])
    const sync = await ask(dir, `/dsh-git-bar/sync${Q}`)
    check(
      'sync: outgoing commit is listed',
      sync.ok === true && sync.upstream === 'origin/main' && sync.ahead === 1 && sync.outgoing.length === 1 && sync.outgoing[0].subject === 'local commit for push',
      JSON.stringify(sync),
    )
  }

  // ── stash diff ──────────────────────────────────────────────────────────
  writeFileSync(join(dir, 'stashed.txt'), 'stashed content\n')
  const saved = await ask(dir, `/dsh-git-bar/stash/push${Q}`, 'POST', { message: 'preview me', includeUntracked: true })
  check('stash diff: stash created for preview', saved.ok === true, JSON.stringify(saved))
  const stashDiff = await ask(dir, `/dsh-git-bar/stash/diff${Q}&index=0`)
  check(
    'stash diff: shows the stashed patch',
    stashDiff.ok === true && stashDiff.index === 0 && /stashed content/.test(String(stashDiff.diff)),
    JSON.stringify(stashDiff).slice(0, 300),
  )
  const stashDiffBad = await ask(dir, `/dsh-git-bar/stash/diff${Q}&index=abc`)
  check('stash diff: non-numeric index refused', stashDiffBad.ok === false && stashDiffBad.reason === 'bad-number', JSON.stringify(stashDiffBad))
  const stashDiffMissing = await ask(dir, `/dsh-git-bar/stash/diff${Q}&index=9`)
  check('stash diff: missing stash reports stash-not-found', stashDiffMissing.ok === false && stashDiffMissing.reason === 'stash-not-found', JSON.stringify(stashDiffMissing))
  const stashDiffPost = await ask(dir, `/dsh-git-bar/stash/diff${Q}&index=0`, 'POST', {})
  check('stash diff: POST refused', stashDiffPost.ok === false && stashDiffPost.reason === 'method-not-allowed', JSON.stringify(stashDiffPost))
  sh(dir, ['stash', 'drop'])

  const sameBranch = await ask(dir, `/dsh-git-bar/merge${Q}`, 'POST', { branch: 'main' })
  check('merge: current branch refused', sameBranch.ok === false && sameBranch.reason === 'already-current', JSON.stringify(sameBranch))
  const unknownMerge = await ask(dir, `/dsh-git-bar/merge${Q}`, 'POST', { branch: 'nope' })
  check('merge: unknown branch refused', unknownMerge.ok === false && unknownMerge.reason === 'unknown-branch', JSON.stringify(unknownMerge))
  const badMergeName = await ask(dir, `/dsh-git-bar/merge${Q}`, 'POST', { branch: '--upload-pack=x' })
  check('merge: option-like name refused', badMergeName.ok === false && badMergeName.reason === 'invalid-branch', JSON.stringify(badMergeName))
  const missingMerge = await ask(dir, `/dsh-git-bar/merge${Q}`, 'POST', {})
  check('merge: missing branch refused', missingMerge.ok === false && missingMerge.reason === 'missing-branch', JSON.stringify(missingMerge))

  // A conflicting merge must stay in the tree with a readable reason.
  sh(dir, ['checkout', '-b', 'conflict-a'])
  writeFileSync(join(dir, 'a.js'), 'from conflict-a\n')
  sh(dir, ['commit', '-am', 'conflict a'])
  sh(dir, ['checkout', 'main'])
  writeFileSync(join(dir, 'a.js'), 'from main\n')
  sh(dir, ['commit', '-am', 'conflict main'])
  const conflicted = await ask(dir, `/dsh-git-bar/merge${Q}`, 'POST', { branch: 'conflict-a' })
  check(
    'merge: conflicts are reported with the conflicted files',
    conflicted.ok === false && conflicted.reason === 'conflicts' && Array.isArray(conflicted.files) && conflicted.files.includes('a.js'),
    JSON.stringify(conflicted),
  )
  check('merge: conflicted file stays for resolution', sh(dir, ['status', '--porcelain']).includes('a.js'), 'missing conflict marker')
  sh(dir, ['merge', '--abort'])

  const current = await ask(dir, `/dsh-git-bar/branch/delete${Q}`, 'POST', { name: 'main' })
  check('branch: current branch refused', current.ok === false && current.reason === 'current-branch', JSON.stringify(current))

  const topic = await ask(dir, `/dsh-git-bar/branch/create${Q}`, 'POST', { name: 'topic', switch: true })
  check('branch: create and switch', topic.ok === true && sh(dir, ['branch', '--show-current']).trim() === 'topic', JSON.stringify(topic))
  writeFileSync(join(dir, 'b.js'), 'two\n')
  sh(dir, ['add', '-A'])
  sh(dir, ['commit', '-m', 'topic work'])
  sh(dir, ['switch', 'main'])
  const unmerged = await ask(dir, `/dsh-git-bar/branch/delete${Q}`, 'POST', { name: 'topic' })
  check('branch: unmerged refused', unmerged.ok === false && unmerged.reason === 'unmerged', JSON.stringify(unmerged))
  const forced = await ask(dir, `/dsh-git-bar/branch/delete${Q}`, 'POST', { name: 'topic', force: true })
  check('branch: force delete', forced.ok === true && sh(dir, ['branch', '--list', 'topic']).trim() === '', JSON.stringify(forced))
  rmSync(base, { recursive: true, force: true })
}

// ── stash ─────────────────────────────────────────────────────────────────
{
  const { base, dir } = makeRepo()
  writeFileSync(join(dir, 'a.js'), 'changed\n')
  const pushed = await ask(dir, `/dsh-git-bar/stash/push${Q}`, 'POST', { message: 'wip' })
  check('stash: save', pushed.ok === true && pushed.created === true, JSON.stringify(pushed))
  const list = await ask(dir, `/dsh-git-bar/stashes${Q}`)
  check('stash: listed', list.ok === true && list.stashes.length === 1 && list.stashes[0].ref === 'stash@{0}', JSON.stringify(list))
  const applied = await ask(dir, `/dsh-git-bar/stash/apply${Q}`, 'POST', { ref: 'stash@{0}', pop: true })
  check('stash: pop', applied.ok === true && sh(dir, ['status', '--porcelain']).includes('a.js'), JSON.stringify(applied))
  sh(dir, ['checkout', '--', 'a.js'])
  const empty = await ask(dir, `/dsh-git-bar/stash/push${Q}`, 'POST', {})
  check('stash: nothing to save', empty.ok === true && empty.created === false, JSON.stringify(empty))
  const badRef = await ask(dir, `/dsh-git-bar/stash/drop${Q}`, 'POST', { ref: 'HEAD' })
  check('stash: invalid ref refused', badRef.ok === false && badRef.reason === 'bad-ref', JSON.stringify(badRef))
  rmSync(base, { recursive: true, force: true })
}

// ── tags ──────────────────────────────────────────────────────────────────
{
  const { base, dir } = makeRepo()
  const created = await ask(dir, `/dsh-git-bar/tag/create${Q}`, 'POST', { name: 'v9.9.9', message: 'release' })
  check('tag: create annotated', created.ok === true && created.annotated === true, JSON.stringify(created))
  const duplicate = await ask(dir, `/dsh-git-bar/tag/create${Q}`, 'POST', { name: 'v9.9.9' })
  check('tag: duplicate refused', duplicate.ok === false && duplicate.reason === 'tag-exists', JSON.stringify(duplicate))
  const bad = await ask(dir, `/dsh-git-bar/tag/create${Q}`, 'POST', { name: 'bad..tag' })
  check('tag: invalid name refused', bad.ok === false && bad.reason === 'bad-tag', JSON.stringify(bad))
  const list = await ask(dir, `/dsh-git-bar/tags${Q}`)
  check('tag: listed', list.ok === true && list.tags.some((tag) => tag.name === 'v9.9.9'), JSON.stringify(list))
  rmSync(base, { recursive: true, force: true })
}

// ── cherry-pick and revert ────────────────────────────────────────────────
{
  const { base, dir } = makeRepo()
  writeFileSync(join(dir, 'c.js'), 'three\n')
  sh(dir, ['add', '-A'])
  sh(dir, ['commit', '-m', 'third'])
  const third = sh(dir, ['rev-parse', 'HEAD']).trim()
  const reverted = await ask(dir, `/dsh-git-bar/revert${Q}`, 'POST', { hash: third })
  check('revert: creates a revert commit', reverted.ok === true && sh(dir, ['log', '-1', '--format=%s']).includes('Revert'), JSON.stringify(reverted))

  sh(dir, ['switch', '-c', 'feature', 'HEAD~1'])
  writeFileSync(join(dir, 'feature.js'), 'feature\n')
  sh(dir, ['add', '-A'])
  sh(dir, ['commit', '-m', 'feature work'])
  const feature = sh(dir, ['rev-parse', 'HEAD']).trim()
  sh(dir, ['switch', 'main'])
  const picked = await ask(dir, `/dsh-git-bar/cherry-pick${Q}`, 'POST', { hash: feature })
  check('cherry-pick: applies the commit', picked.ok === true && sh(dir, ['status', '--porcelain']).trim() === '', JSON.stringify(picked))
  const badHash = await ask(dir, `/dsh-git-bar/cherry-pick${Q}`, 'POST', { hash: 'zzzz' })
  check('cherry-pick: invalid hash refused', badHash.ok === false && badHash.reason === 'invalid-hash', JSON.stringify(badHash))
  rmSync(base, { recursive: true, force: true })
}

// ── dirty switch and staged-only commit ──────────────────────────────────
{
  const { base, dir } = makeRepo()
  sh(dir, ['branch', 'topic'])
  writeFileSync(join(dir, 'a.js'), 'dirty\n')
  const asked = await ask(dir, `/dsh-git-bar/switch${Q}`, 'POST', { branch: 'topic', mode: 'ask' })
  check('switch: dirty reported before moving', asked.ok === false && asked.reason === 'dirty' && asked.files === 1, JSON.stringify(asked))
  const unconfirmed = await ask(dir, `/dsh-git-bar/switch${Q}`, 'POST', { branch: 'topic', mode: 'stash' })
  check(
    'switch: stash needs a second confirmation',
    unconfirmed.ok === false && unconfirmed.reason === 'confirm-required',
    JSON.stringify(unconfirmed),
  )
  const stashed = await ask(dir, `/dsh-git-bar/switch${Q}`, 'POST', { branch: 'topic', mode: 'stash', confirmStash: true })
  check(
    'switch: stash then switch',
    stashed.ok === true && stashed.stashed === true && sh(dir, ['status', '--porcelain']).trim() === '',
    JSON.stringify(stashed),
  )
  const stashList = await ask(dir, `/dsh-git-bar/stashes${Q}`)
  check('switch: changes are in a stash', stashList.ok === true && stashList.stashes.length === 1, JSON.stringify(stashList))
  sh(dir, ['switch', 'main'])
  writeFileSync(join(dir, 'a.js'), 'carry\n')
  const direct = await ask(dir, `/dsh-git-bar/switch${Q}`, 'POST', { branch: 'topic', mode: 'direct' })
  check('switch: direct keeps the changes', direct.ok === true && sh(dir, ['status', '--porcelain']).includes('a.js'), JSON.stringify(direct))

  // Creating a branch and switching also honours the dirty guard.
  sh(dir, ['checkout', '--', 'a.js'])
  writeFileSync(join(dir, 'a.js'), 'create-dirty\n')
  const createAsk = await ask(dir, `/dsh-git-bar/branch/create${Q}`, 'POST', { name: 'fresh', switch: true, mode: 'ask' })
  check('branch: create+switch reports dirty', createAsk.ok === false && createAsk.reason === 'dirty', JSON.stringify(createAsk))
  const createUnconfirmed = await ask(dir, `/dsh-git-bar/branch/create${Q}`, 'POST', { name: 'fresh', switch: true, mode: 'stash' })
  const freshExists = sh(dir, ['rev-parse', '--verify', '--quiet', 'refs/heads/fresh'], true).trim() !== ''
  check(
    'branch: create+switch stash needs a second confirmation',
    createUnconfirmed.ok === false && createUnconfirmed.reason === 'confirm-required' && !freshExists,
    JSON.stringify(createUnconfirmed),
  )
  const createStash = await ask(dir, `/dsh-git-bar/branch/create${Q}`, 'POST', {
    name: 'fresh',
    switch: true,
    mode: 'stash',
    confirmStash: true,
  })
  check(
    'branch: create+switch can stash first',
    createStash.ok === true && createStash.stashed === true && sh(dir, ['branch', '--show-current']).trim() === 'fresh' && sh(dir, ['status', '--porcelain']).trim() === '',
    JSON.stringify(createStash),
  )

  writeFileSync(join(dir, 'one.txt'), '1\n')
  writeFileSync(join(dir, 'two.txt'), '2\n')
  sh(dir, ['add', 'one.txt'])
  const stagedCommit = await ask(dir, `/dsh-git-bar/auto-commit${Q}`, 'POST', { message: 'staged only', stagedOnly: true })
  check('commit: staged-only commits one file', stagedCommit.ok === true && stagedCommit.files === 1, JSON.stringify(stagedCommit))
  const landed = sh(dir, ['show', '--name-only', '--format=', 'HEAD']).trim()
  check('commit: only the staged file landed', landed === 'one.txt', landed)
  check('commit: the unstaged file remains', sh(dir, ['status', '--porcelain']).includes('two.txt'), sh(dir, ['status', '--porcelain']))
  const nothingStaged = await ask(dir, `/dsh-git-bar/auto-commit${Q}`, 'POST', { message: 'again', stagedOnly: true })
  check('commit: nothing staged refused', nothingStaged.ok === false && nothingStaged.reason === 'nothing-staged', JSON.stringify(nothingStaged))
  rmSync(base, { recursive: true, force: true })
}

console.log(JSON.stringify(results, null, 2))
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

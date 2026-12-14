process.env.DSH_GIT_BAR_MCP = 'off'
// This file deliberately keeps the route cache ENABLED; every other test file
// disables it so direct git mutations and immediate reads stay deterministic.
for (const key of Object.keys(process.env)) {
  if (key === 'GIT_CONFIG_COUNT' || /^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(key)) delete process.env[key]
}

// Offline checks for the short read-through route cache and its invalidation.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import { apply } from '../index.js'

const dataDir = mkdtempSync(join(tmpdir(), 'dshgit-cache-data-'))
process.env.DSH_GIT_BAR_DATA_DIR = dataDir

const results = []
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail: detail === undefined ? '' : String(detail) })
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

function sh(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
}

function makeRepo() {
  const base = mkdtempSync(join(tmpdir(), 'dshgit-cache-'))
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
    const req = new EventEmitter()
    req.method = method
    req.url = path
    process.nextTick(() => {
      if (body) req.emit('data', Buffer.from(JSON.stringify(body)))
      req.emit('end')
    })
    routes[0].handler(req, { writeHead() {}, end: (raw) => done(JSON.parse(raw)) })
  })
}

const { base, dir } = makeRepo()
const first = await ask(dir, '/dsh-git-bar/state?session=s1')
const second = await ask(dir, '/dsh-git-bar/state?session=s1')
check(
  'cache: repeated state reuses the cached result',
  first.ok === true && second.ok === true && first.generatedAt === second.generatedAt,
  `${first.generatedAt} vs ${second.generatedAt}`,
)

await sleep(950)
const third = await ask(dir, '/dsh-git-bar/state?session=s1')
check(
  'cache: entry expires after the TTL',
  third.ok === true && third.generatedAt !== first.generatedAt,
  `${first.generatedAt} vs ${third.generatedAt}`,
)

const freshOne = await ask(dir, '/dsh-git-bar/state?session=s1&fresh=1')
await sleep(20)
const freshTwo = await ask(dir, '/dsh-git-bar/state?session=s1&fresh=1')
check(
  'cache: fresh=1 bypasses the cache',
  freshOne.ok === true && freshTwo.ok === true && freshOne.generatedAt !== freshTwo.generatedAt,
  `${freshOne.generatedAt} vs ${freshTwo.generatedAt}`,
)

const posted = await ask(dir, '/dsh-git-bar/worktree/backfill?session=s1', 'POST', {})
const afterPost = await ask(dir, '/dsh-git-bar/state?session=s1')
check(
  'cache: a mutation clears every entry',
  posted.ok === true && afterPost.ok === true && afterPost.generatedAt !== third.generatedAt,
  JSON.stringify({ posted, third: third.generatedAt, afterPost: afterPost.generatedAt }),
)

rmSync(base, { recursive: true, force: true })
rmSync(dataDir, { recursive: true, force: true })
console.log(JSON.stringify(results, null, 2))
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

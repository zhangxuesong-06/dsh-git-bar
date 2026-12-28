process.env.DSH_GIT_BAR_MCP = 'off'
// This file deliberately keeps the route cache ENABLED (like cache.test.mjs).
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import { apply } from '../index.js'

const dataDir = mkdtempSync(join(tmpdir(), 'dshgit-ghcache-data-'))
process.env.DSH_GIT_BAR_DATA_DIR = dataDir
process.env.DSH_GIT_BAR_HTTP_PROXY = 'none'

const results = []
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail: detail === undefined ? '' : String(detail) })

const realFetch = globalThis.fetch
const fetchQueue = []
const queued = (handler) => fetchQueue.push(handler)
const json = (body, init = {}) =>
  new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'content-type': 'application/json', 'x-oauth-scopes': 'repo, read:user', ...(init.headers ?? {}) },
  })
globalThis.fetch = async (url, init) => {
  const handler = fetchQueue.shift()
  if (!handler) throw new Error(`unexpected fetch: ${String(url)}`)
  return handler(String(url), init ?? {})
}

async function ask(path, method = 'GET', body = null) {
  const routes = []
  const ctx = {
    get(name) {
      if (name === 'webServer') return { register: (route) => (routes.push(route), () => {}) }
      if (name === 'workingDirectory') return { defaultDirectory: dataDir, get: () => dataDir }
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
    req.headers = {}
    process.nextTick(() => {
      if (body !== null) req.emit('data', Buffer.from(JSON.stringify(body)))
      req.emit('end')
    })
    routes[0].handler(req, { writeHead() {}, end: (raw) => done(JSON.parse(raw)) })
  })
}

queued(() => json({ login: 'octo', id: 42, html_url: 'https://github.com/octo' }))
const login = await ask('/dsh-git-bar/github/login', 'POST', { token: 'ghp_cache_token' })
check('github cache: login prerequisite works', login.ok === true && login.signedIn === true, JSON.stringify(login))

queued(() => json([{ number: 1, title: 'Cached PR', state: 'open' }]))
const first = await ask('/dsh-git-bar/github/pulls?name=o/r&state=open')
const second = await ask('/dsh-git-bar/github/pulls?name=o/r&state=open')
check(
  'github cache: repeated pulls read uses the cached result (no second fetch)',
  first.ok === true && second.ok === true && first.pulls.length === 1 && second.pulls.length === 1 && second.pulls[0].title === 'Cached PR',
  JSON.stringify(second),
)

// A non-GET request clears the GitHub read cache.
await ask('/dsh-git-bar/github/pr/state', 'POST', { name: 'o/r', number: 1, state: 'bogus' })
queued(() => json([{ number: 1, title: 'Fresh PR', state: 'open' }]))
const third = await ask('/dsh-git-bar/github/pulls?name=o/r&state=open')
check(
  'github cache: a mutation invalidates the cached read',
  third.ok === true && third.pulls.length === 1 && third.pulls[0].title === 'Fresh PR',
  JSON.stringify(third),
)

// Two identical reads arriving together share ONE GitHub request.
let releaseShared = null
let signalSharedStarted = null
const sharedStarted = new Promise((resolve) => {
  signalSharedStarted = resolve
})
queued(async () => {
  signalSharedStarted()
  await new Promise((resolve) => {
    releaseShared = resolve
  })
  return json([{ number: 2, title: 'Shared PR', state: 'closed' }])
})
const sharedFirst = ask('/dsh-git-bar/github/pulls?name=o/r&state=closed')
await sharedStarted
const sharedSecond = ask('/dsh-git-bar/github/pulls?name=o/r&state=closed')
await new Promise((resolve) => setTimeout(resolve, 20))
releaseShared()
const [sharedA, sharedB] = await Promise.all([sharedFirst, sharedSecond])
check(
  'github cache: concurrent identical reads share one GitHub fetch',
  sharedA.ok === true
    && sharedB.ok === true
    && sharedA.pulls.length === 1
    && sharedB.pulls.length === 1
    && sharedB.pulls[0].title === 'Shared PR'
    && fetchQueue.length === 0,
  JSON.stringify({ sharedA, sharedB, pending: fetchQueue.length }),
)

// Failures (e.g. GitHub 500) must not be cached as successful reads.
queued(() => json({ message: 'temporary outage' }, { status: 500 }))
const failedRead = await ask('/dsh-git-bar/github/pulls?name=o/r&state=open&page=2')
queued(() => json([{ number: 3, title: 'After retry', state: 'open' }]))
const retriedRead = await ask('/dsh-git-bar/github/pulls?name=o/r&state=open&page=2')
check(
  'github cache: failed read is not cached and the next call refetches',
  failedRead.ok === false && retriedRead.ok === true && retriedRead.pulls.length === 1 && retriedRead.pulls[0].title === 'After retry' && fetchQueue.length === 0,
  JSON.stringify({ failedRead, retriedRead, pending: fetchQueue.length }),
)

// A read that starts while a mutation is still in flight must not populate the
// cache with pre-mutation data (and must not be served a cached snapshot).
let releaseMutation = null
let signalMutationStarted = null
const mutationStarted = new Promise((resolve) => {
  signalMutationStarted = resolve
})
let mutationHandlerStarted = false
queued(async () => {
  mutationHandlerStarted = true
  signalMutationStarted()
  await new Promise((resolve) => {
    releaseMutation = resolve
  })
  return json({ number: 1, title: 'PR one', state: 'open' })
})
const mutationPromise = ask('/dsh-git-bar/github/pr/state', 'POST', { name: 'o/r', number: 1, state: 'closed' })
await mutationStarted
check('github cache: mutation is in flight before the concurrent read', mutationHandlerStarted === true, '')
queued(() => json([{ number: 1, title: 'During mutation', state: 'open' }]))
const during = await ask('/dsh-git-bar/github/pulls?name=o/r&state=open')
check(
  'github cache: a read during a mutation bypasses and does not populate the cache',
  during.ok === true && during.pulls.length === 1 && during.pulls[0].title === 'During mutation',
  JSON.stringify(during),
)
queued((url, init) => {
  check('github cache: mutation continues with PATCH after the concurrent read', init.method === 'PATCH', `${url} ${init.method}`)
  return json({ number: 1, title: 'PR one', state: 'closed' })
})
releaseMutation()
const mutationResult = await mutationPromise
check('github cache: mutation completed', mutationResult.ok === true && mutationResult.state === 'closed', JSON.stringify(mutationResult))
queued(() => json([{ number: 1, title: 'After mutation', state: 'open' }]))
const after = await ask('/dsh-git-bar/github/pulls?name=o/r&state=open')
check(
  'github cache: the read after a mutation fetches fresh data instead of the stale in-flight result',
  after.ok === true && after.pulls.length === 1 && after.pulls[0].title === 'After mutation' && fetchQueue.length === 0,
  JSON.stringify(after),
)

globalThis.fetch = realFetch
console.log(JSON.stringify(results, null, 2))
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

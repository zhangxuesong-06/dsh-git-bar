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

globalThis.fetch = realFetch
console.log(JSON.stringify(results, null, 2))
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

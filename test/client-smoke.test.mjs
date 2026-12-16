// Client-bundle smoke test: evaluate client.js with a tiny React/DSH-slot stub
// and run its exported apply(), catching top-level and registration mistakes
// without needing a browser or authentication.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const results = []
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail: detail === undefined ? '' : String(detail) })

const here = dirname(fileURLToPath(import.meta.url))
const source = readFileSync(join(here, '..', 'client.js'), 'utf8')

let definition = null
const fakeWindow = {
  __ModuleLoader__: {
    load(def) {
      definition = def
    },
  },
}
const realWindow = globalThis.window
const realFetch = globalThis.fetch
const realSetTimeout = globalThis.setTimeout
const realSetInterval = globalThis.setInterval

try {
  globalThis.window = fakeWindow
  globalThis.fetch = () => Promise.resolve({ json: () => Promise.resolve({ ok: false }) })
  // The plugin delays an optional warm scan and request timeouts; keep both
  // out of the test process while still returning a token clearTimeout accepts.
  globalThis.setTimeout = () => 0
  globalThis.setInterval = () => 0

  // eslint-disable-next-line no-new-func
  new Function('window', source)(fakeWindow)
  check('client: module registers itself with the loader', Boolean(definition && definition.id === 'dsh-git-bar'), definition && definition.id)
  check('client: factory is a function', Boolean(definition && typeof definition.factory === 'function'), typeof (definition && definition.factory))

  const fakeReact = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
    useEffect: () => {},
    useRef: (value) => ({ current: value }),
    useMemo: (factory) => factory(),
    useCallback: (fn) => fn,
    memo: (component) => component,
  }
  const api = definition.factory((name) => {
    if (name === 'react') return fakeReact
    throw new Error(`unexpected require: ${name}`)
  })
  check('client: factory exports inject + apply', api && Array.isArray(api.inject) && api.inject.includes('slots') && typeof api.apply === 'function', JSON.stringify(api && api.inject))

  const registrations = []
  const ctx = {
    effect(fn) {
      try {
        return typeof fn === 'function' ? fn() : undefined
      } catch {
        return undefined
      }
    },
    get() {
      return undefined
    },
    slots: {
      inject(name, fn) {
        return typeof fn === 'function' ? fn() : undefined
      },
      register(entry, component) {
        registrations.push({ name: entry && entry.name, id: entry && entry.id, component })
        return () => {}
      },
    },
  }
  let threw = null
  try {
    api.apply(ctx)
  } catch (error) {
    threw = error
  }
  check('client: apply never throws', threw === null, threw ? String(threw && threw.message ? threw.message : threw) : '')
  check(
    'client: apply registers the capsule and other slots',
    registrations.length >= 5 && registrations.some((entry) => entry.id === 'dsh-git-bar'),
    registrations.map((entry) => entry.id || entry.name).slice(0, 20).join(','),
  )
  check(
    'client: capsule component is a function',
    registrations.some((entry) => entry.id === 'dsh-git-bar' && typeof entry.component === 'function'),
    '',
  )
} finally {
  globalThis.window = realWindow
  globalThis.fetch = realFetch
  globalThis.setTimeout = realSetTimeout
  globalThis.setInterval = realSetInterval
}

console.log(JSON.stringify(results, null, 2))
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

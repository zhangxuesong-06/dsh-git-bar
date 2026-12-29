process.env.DSH_GIT_BAR_DISABLE_ROUTE_CACHE = '1'
process.env.DSH_GIT_BAR_MCP = 'off'
// Keep the Host half away from the real DSH home while exercising `apply`.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, installWorktreeHooks } from '../index.js'

const fakeHome = mkdtempSync(join(tmpdir(), 'dshgit-startup-'))
process.env.DSH_HOME = fakeHome

const results = []
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail: detail === undefined ? '' : String(detail) })

function baseCtx(overrides = {}) {
  return {
    get(name) {
      if (name === 'webServer' && overrides.webServer !== undefined) return overrides.webServer
      return undefined
    },
    effect(fn) {
      return fn()
    },
    logger: { info() {}, warn() {} },
    ...overrides,
  }
}

{
  const routes = []
  let threw = null
  try {
    apply(baseCtx({ webServer: { register: (route) => (routes.push(route), () => {}) } }))
  } catch (error) {
    threw = error
  }
  check(
    'startup: apply registers the route family',
    threw === null && routes.length === 1 && routes[0].kind === 'prefix' && routes[0].path === '/dsh-git-bar',
    threw ? String(threw && threw.message) : JSON.stringify(routes.map((route) => route.path)),
  )
}

{
  const events = []
  let threw = null
  try {
    apply(baseCtx({ on(name, handler) { events.push(name) } }))
  } catch (error) {
    threw = error
  }
  check(
    'startup: no webServer is a clean no-op that still installs worktree hooks',
    threw === null && events.includes('agent/inbox/inserted') && events.includes('agent/pre-step') && events.includes('workspace/session-archived'),
    threw ? String(threw.message) : events.join(','),
  )
}

{
  const events = []
  let threw = null
  try {
    apply(
      baseCtx({
        webServer: {
          register() {
            throw new Error('route conflict')
          },
        },
        on(name, handler) { events.push(name) },
      }),
    )
  } catch (error) {
    threw = error
  }
  check(
    'startup: a route conflict never escapes apply and still installs worktree hooks',
    threw === null && events.includes('workspace/session-archived'),
    threw ? String(threw.message) : events.join(','),
  )
}

{
  let threw = null
  try {
    apply(
      baseCtx({
        webServer: { register: () => () => {} },
        on() {
          throw new Error('event conflict')
        },
      }),
    )
  } catch (error) {
    threw = error
  }
  check('startup: an event conflict never escapes apply', threw === null, threw ? String(threw.message) : '')
}

{
  const events = []
  let threw = null
  try {
    installWorktreeHooks({
      on(name, handler) {
        events.push(name)
        if (typeof handler !== 'function') throw new Error('handler is not a function')
      },
    })
  } catch (error) {
    threw = error
  }
  check(
    'startup: worktree hooks register without a full context',
    threw === null
      && events.includes('agent/inbox/inserted')
      && events.includes('agent/pre-step')
      && events.includes('workspace/session-archived'),
    threw ? String(threw.message) : events.join(','),
  )
}

{
  let threw = null
  try {
    installWorktreeHooks({})
  } catch (error) {
    threw = error
  }
  check('startup: hooks tolerate a context without events', threw === null, threw ? String(threw.message) : '')
}

{
  let threw = null
  try {
    apply({
      get(name) {
        if (name === 'loader') throw new Error('loader boom')
        if (name === 'webServer') throw new Error('web boom')
        return undefined
      },
      effect(fn) {
        return fn()
      },
      logger: { info() {}, warn() {} },
    })
  } catch (error) {
    threw = error
  }
  check('startup: throwing service lookups do not escape apply', threw === null, threw ? String(threw.message) : '')
}

{
  let threw = null
  try {
    apply({
      get(name) {
        if (name === 'loader') return {}
        if (name === 'webServer') return { register: () => () => {} }
        return undefined
      },
      plugin() {},
      effect() {
        throw new Error('effect boom')
      },
      logger: { info() {}, warn() {} },
    })
  } catch (error) {
    threw = error
  }
  check('startup: throwing ctx.effect does not escape apply', threw === null, threw ? String(threw.message) : '')
}

{
  let threw = null
  try {
    apply(null)
  } catch (error) {
    threw = error
  }
  check('startup: missing context is a clean no-op', threw === null, threw ? String(threw.message) : '')
}

rmSync(fakeHome, { recursive: true, force: true })
console.log(JSON.stringify(results, null, 2))
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

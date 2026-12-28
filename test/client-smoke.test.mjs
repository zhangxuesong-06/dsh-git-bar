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

  const hooks = api && api.__dshGitBarTest
  check('client: PR state pure helpers are exposed for tests', Boolean(hooks && typeof hooks.prDetailExpandState === 'function'), '')
  if (hooks) {
    const initial = { expanded: 0, rowDetail: null, detailPending: false, detailError: '', comments: null, commentsPending: false, commentsError: '' }
    const opened = hooks.prDetailExpandState(initial, 7, null)
    check(
      'pr state: opening a PR clears old comments and starts both loads',
      opened.expanded === 7
        && opened.rowDetail === null
        && opened.detailPending === true
        && opened.comments === null
        && opened.commentsPending === true
        && opened.commentsError === ''
        && initial.expanded === 0,
      JSON.stringify(opened),
    )
    const cached = hooks.prDetailExpandState(Object.assign({}, initial, { expanded: 5, comments: { stale: true } }), 8, { number: 8 })
    check(
      'pr state: cached detail opens immediately while discussion still loads',
      cached.expanded === 8
        && cached.rowDetail
        && cached.rowDetail.number === 8
        && cached.detailPending === false
        && cached.comments === null
        && cached.commentsPending === true,
      JSON.stringify(cached),
    )
    const dataA = { comments: [{ body: 'A' }], reviews: [], reviewsError: '' }
    const loadedA = hooks.prCommentsLoadedState(opened, 7, dataA, '')
    check(
      'pr state: comments apply only to their own PR',
      loadedA.comments === dataA && loadedA.commentsPending === false && loadedA.commentsError === '',
      JSON.stringify(loadedA),
    )
    const stale = hooks.prCommentsLoadedState(cached, 7, dataA, '')
    check('pr state: late comments for the previous PR are ignored', stale === cached, '')
    const loadedB = hooks.prCommentsLoadedState(cached, 8, { comments: [{ body: 'B' }], reviews: [] }, '')
    check(
      'pr state: switching PR shows only the new PR comments',
      loadedB.comments.comments[0].body === 'B' && loadedB.commentsPending === false,
      JSON.stringify(loadedB),
    )
    const closed = hooks.prDetailCollapseState(loadedB)
    check(
      'pr state: collapse clears detail and comments',
      closed.expanded === 0
        && closed.rowDetail === null
        && closed.detailPending === false
        && closed.comments === null
        && closed.commentsPending === false,
      JSON.stringify(closed),
    )
    const begin = hooks.prCommentsBeginState(loadedA, 7)
    check(
      'pr state: explicit refresh clears stale comments and shows pending',
      begin.comments === null && begin.commentsPending === true && begin.commentsError === '',
      JSON.stringify(begin),
    )
    const failed = hooks.prCommentsLoadedState(begin, 7, null, 'rate-limit')
    check(
      'pr state: failed comments load reports the reason',
      failed.comments === null && failed.commentsPending === false && failed.commentsError === 'rate-limit',
      JSON.stringify(failed),
    )
    const detailLoaded = hooks.prDetailLoadedState(opened, 7, { number: 7 }, '')
    check(
      'pr state: detail result applies while that PR is open',
      detailLoaded.rowDetail.number === 7 && detailLoaded.detailPending === false,
      JSON.stringify(detailLoaded),
    )
    const detailStale = hooks.prDetailLoadedState(cached, 7, { number: 7 }, '')
    check('pr state: late detail for another PR is ignored', detailStale === cached, '')

    function flattenNodes(nodes, out) {
      ;(Array.isArray(nodes) ? nodes : [nodes]).forEach(function (node) {
        if (Array.isArray(node)) flattenNodes(node, out)
        else if (node !== null && node !== undefined) {
          out.push(node)
          if (node.children !== undefined) flattenNodes(node.children, out)
        }
      })
      return out
    }
    const mdBlocks = hooks.renderMarkdownBlocks('# Title\n\nSome **bold** and [link](https://example.com)\n\n- one\n- two\n\n```js\nconst a = 1\n```\n')
    const mdAll = flattenNodes(mdBlocks, [])
    check(
      'markdown: headings, lists, code and links render as blocks',
      mdBlocks.some(function (block) { return block && block.type === 'h1' && /gitbar-md-h1/.test(String(block.props && block.props.className)) })
        && mdBlocks.some(function (block) { return block && /gitbar-md-list/.test(String(block.props && block.props.className)) })
        && mdBlocks.some(function (block) { return block && typeof block.type === 'function' && block.props && block.props.code === 'const a = 1' && block.props.language === 'js' })
        && mdAll.some(function (node) { return node && node.props && /gitbar-md-link/.test(String(node.props.className)) && node.props.href === 'https://example.com' }),
      JSON.stringify(mdBlocks.map(function (block) { return block && (typeof block.type === 'function' ? block.type.name : block.type) })),
    )
    const codeBlockEl = mdBlocks.find(function (block) { return block && typeof block.type === 'function' })
    const codeBlockNode = codeBlockEl ? codeBlockEl.type(codeBlockEl.props) : null
    const codeChildren = codeBlockNode && Array.isArray(codeBlockNode.children) ? codeBlockNode.children : []
    const codeButton = codeChildren.find(function (child) { return child && child.type === 'button' })
    const codePre = codeChildren.find(function (child) { return child && child.type === 'pre' })
    check(
      'markdown: code fences render a copy button and pre block',
      Boolean(codeBlockNode)
        && /gitbar-md-codeblock/.test(String(codeBlockNode.props && codeBlockNode.props.className))
        && Boolean(codeButton) && typeof codeButton.props.onClick === 'function'
        && Boolean(codePre) && /gitbar-md-pre/.test(String(codePre.props && codePre.props.className)),
      JSON.stringify(codeBlockNode),
    )
    const mdUnsafe = hooks.renderMarkdownBlocks('[x](javascript:alert(1))')
    check(
      'markdown: javascript links are not rendered as links',
      !flattenNodes(mdUnsafe, []).some(function (node) { return node && node.props && /gitbar-md-link/.test(String(node.props.className)) }),
      JSON.stringify(mdUnsafe),
    )
    check(
      'markdown: safeHttpUrl blocks non-http schemes',
      hooks.safeHttpUrl('https://example.com') === 'https://example.com' && hooks.safeHttpUrl('javascript:alert(1)') === '',
      hooks.safeHttpUrl('javascript:alert(1)'),
    )
    const mdImageNodes = flattenNodes(hooks.renderMarkdownBlocks('![pic](https://example.com/a.png)'), [])
    check(
      'markdown: images are http(s) only and suppress the referrer',
      mdImageNodes.some(function (node) { return node && node.type === 'img' && node.props.src === 'https://example.com/a.png' && node.props.referrerPolicy === 'no-referrer' }),
      JSON.stringify(mdImageNodes.filter(function (node) { return node && node.type === 'img' })),
    )
    check(
      'markdown: unsafe image URLs never become images',
      !flattenNodes(hooks.renderMarkdownBlocks('![pic](javascript:alert(1))'), []).some(function (node) { return node && node.type === 'img' }),
      '',
    )
    const mdDisabledNodes = flattenNodes(hooks.renderMarkdownBlocks('![pic](https://example.com/a.png)', { disableImages: true }), [])
    check(
      'markdown: remote images become explicit links when disabled',
      !mdDisabledNodes.some(function (node) { return node && node.type === 'img' })
        && mdDisabledNodes.some(function (node) {
          return node && node.type === 'a' && node.props && /gitbar-md-imagelink/.test(String(node.props.className))
            && node.props.href === 'https://example.com/a.png' && JSON.stringify(node.children).includes('pic')
        }),
      JSON.stringify(mdDisabledNodes),
    )
    const ghCommentNodes = flattenNodes(hooks.githubCommentBody('![tracker](https://evil.example/pixel.png)'), [])
    check(
      'markdown: GitHub comment bodies never auto-load remote images',
      !ghCommentNodes.some(function (node) { return node && node.type === 'img' })
        && ghCommentNodes.some(function (node) { return node && node.type === 'a' && node.props && node.props.href === 'https://evil.example/pixel.png' }),
      JSON.stringify(ghCommentNodes),
    )
    const mdBody = hooks.githubMarkdownBody('# Hi', 'empty', 'k')
    check(
      'markdown: body helper wraps rendered blocks',
      mdBody
        && mdBody.props
        && /gitbar-md-body/.test(String(mdBody.props.className))
        && Array.isArray(mdBody.children)
        && Array.isArray(mdBody.children[0])
        && mdBody.children[0].length > 0,
      JSON.stringify(mdBody && mdBody.props),
    )
    const mdEmpty = hooks.githubMarkdownBody('', 'no body', 'k')
    check(
      'markdown: body helper keeps empty hint plain',
      mdEmpty && mdEmpty.props && mdEmpty.props.className === 'gitbar-pr-bodytext' && Array.isArray(mdEmpty.children) && mdEmpty.children.indexOf('no body') >= 0,
      JSON.stringify(mdEmpty),
    )
    const commentBody = hooks.githubCommentBody('**nice**')
    check(
      'markdown: comment body renders as markdown blocks',
      commentBody
        && commentBody.props
        && /gitbar-md/.test(String(commentBody.props.className))
        && /gitbar-pr-comment-body/.test(String(commentBody.props.className))
        && Array.isArray(commentBody.children)
        && commentBody.children.length > 0,
      JSON.stringify(commentBody && commentBody.props),
    )
    check('markdown: empty comment body returns null', hooks.githubCommentBody('   ') === null, String(hooks.githubCommentBody('')))
    const longSource = hooks.clampMarkdownSource('x'.repeat(5000), 4000)
    check(
      'markdown: huge sources are capped before rendering',
      longSource.length === 4002 && longSource.endsWith('\n…') && hooks.clampMarkdownSource('short', 4000) === 'short',
      String(longSource.length),
    )
    const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    let copyFailure = 'unset'
    try {
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          clipboard: {
            writeText: function () {
              return Promise.reject(new Error('denied'))
            },
          },
        },
        configurable: true,
      })
      hooks.copyClientText('echo hi', function (ok) {
        copyFailure = ok
      })
      await Promise.resolve()
      await Promise.resolve()
    } finally {
      if (navigatorDescriptor) Object.defineProperty(globalThis, 'navigator', navigatorDescriptor)
      else delete globalThis.navigator
    }
    check('copy: rejected clipboard write reports false to the callback', copyFailure === false, String(copyFailure))
    const fallbackDocDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document')
    const fallbackNavDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    let fallbackCopyResult = 'unset'
    try {
      Object.defineProperty(globalThis, 'document', {
        value: {
          documentElement: {
            appendChild: function () {},
            removeChild: function () {},
          },
          createElement: function () {
            return {
              style: {},
              setAttribute: function () {},
              select: function () {},
            }
          },
          execCommand: function () {
            return true
          },
        },
        configurable: true,
      })
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          clipboard: {
            writeText: function () {
              return Promise.reject(new Error('denied'))
            },
          },
        },
        configurable: true,
      })
      hooks.copyClientText('fallback', function (ok) {
        fallbackCopyResult = ok
      })
      await Promise.resolve()
      await Promise.resolve()
      await Promise.resolve()
    } finally {
      if (fallbackDocDescriptor) Object.defineProperty(globalThis, 'document', fallbackDocDescriptor)
      else delete globalThis.document
      if (fallbackNavDescriptor) Object.defineProperty(globalThis, 'navigator', fallbackNavDescriptor)
      else delete globalThis.navigator
    }
    check(
      'copy: rejected clipboard falls back to legacy execCommand',
      fallbackCopyResult === true,
      String(fallbackCopyResult),
    )
    check(
      'actions: step and job durations format in seconds, minutes and hours',
      hooks.githubDurationText('2026-01-01T00:00:00Z', '2026-01-01T00:00:42Z') === '42s'
        && hooks.githubDurationText('2026-01-01T00:00:00Z', '2026-01-01T00:02:30Z') === '2m 30s'
        && hooks.githubDurationText('2026-01-01T00:00:00Z', '2026-01-01T01:05:00Z') === '1h 5m'
        && hooks.githubDurationText('', '2026-01-01T01:05:00Z') === ''
        && hooks.githubDurationText('2026-01-01T00:01:00Z', '2026-01-01T00:00:00Z') === '',
      hooks.githubDurationText('2026-01-01T00:00:00Z', '2026-01-01T00:02:30Z'),
    )
    const errorKey = (key) => key
    check(
      'errors: specific not-found reasons map to specific locale keys',
      hooks.githubLoadErrorText(errorKey, 'pr-not-found', 'x') === 'githubPrNotFound'
        && hooks.githubLoadErrorText(errorKey, 'issue-not-found', 'x') === 'githubIssueNotFound'
        && hooks.githubLoadErrorText(errorKey, 'run-not-found', 'x') === 'githubActionRunNotFound'
        && hooks.githubLoadErrorText(errorKey, 'network', 'x') === 'githubNetworkFailed'
        && hooks.githubLoadErrorText(errorKey, 'bad-repo', 'x') === 'githubRepoNotFound'
        && hooks.githubLoadErrorText(errorKey, 'mystery', 'fallback') === 'fallback',
      '',
    )
    const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
    let openCalls = []
    try {
      fakeWindow.open = function (url, target, features) {
        openCalls.push([url, target, features])
        return null
      }
      check(
        'links: noopener null return counts as an open request, not a blocked popup',
        hooks.openExternalUrl('https://example.com/x') === true
          && openCalls.length === 1
          && openCalls[0][0] === 'https://example.com/x'
          && openCalls[0][2] === 'noopener,noreferrer',
        JSON.stringify(openCalls),
      )
      openCalls = []
      check(
        'links: unsafe URLs never reach window.open',
        hooks.openExternalUrl('javascript:alert(1)') === false && openCalls.length === 0,
        JSON.stringify(openCalls),
      )
      fakeWindow.open = function () {
        throw new Error('no window')
      }
      check(
        'links: throwing window.open asks caller for the copy fallback',
        hooks.openExternalUrl('https://example.com') === false,
        '',
      )
    } finally {
      delete fakeWindow.open
      if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor)
      else delete globalThis.window
    }
  }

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

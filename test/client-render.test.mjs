// Client render + interaction smoke test: mounts the GitHub sections with a tiny
// React/hook runtime and a stubbed fetch, then clicks the real buttons. Unit
// tests cannot reach this layer — it catches unbound identifiers in handlers,
// wrong props, and controls that never send their request.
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
globalThis.window = fakeWindow
globalThis.setTimeout = (fn) => {
  void fn
  return 0
}
globalThis.clearTimeout = () => {}
new Function('window', source)(fakeWindow)

const requests = []
let router = () => ({ ok: false, reason: 'not-mocked' })
globalThis.fetch = async (url, init = {}) => {
  const text = String(url)
  const method = init.method || 'GET'
  const body = typeof init.body === 'string' ? init.body : ''
  requests.push({ url: text, method, body })
  return { ok: true, status: 200, json: async () => router(text, method, body) }
}

function createRuntime() {
  const states = []
  const refs = []
  const cleanups = []
  const effects = []
  let hookIndex = 0
  let dirty = false
  let unmounted = false

  const React = {
    createElement(type, props, ...children) {
      return { type, props: props && typeof props === 'object' ? props : {}, children }
    },
    useState(initial) {
      const index = hookIndex
      hookIndex += 1
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial
      const set = (next) => {
        if (unmounted) return
        const value = typeof next === 'function' ? next(states[index]) : next
        if (value !== states[index]) {
          states[index] = value
          dirty = true
        }
      }
      return [states[index], set]
    },
    useRef(initial) {
      const index = hookIndex
      hookIndex += 1
      if (!(index in refs)) refs[index] = { current: initial }
      return refs[index]
    },
    useEffect(fn, deps) {
      const index = hookIndex
      hookIndex += 1
      effects.push({ index, fn, deps: Array.isArray(deps) ? deps.slice() : null })
    },
    useMemo(fn) {
      hookIndex += 1
      return fn()
    },
    useCallback(fn) {
      hookIndex += 1
      return fn
    },
    memo(component) {
      return component
    },
  }

  const api = definition.factory((name) => {
    if (name === 'react') return React
    throw new Error(`unexpected require: ${name}`)
  })

  return {
    api,
    states,
    refs,
    cleanups,
    effects,
    resetHooks: () => { hookIndex = 0 },
    isDirty: () => dirty,
    clearDirty: () => { dirty = false },
    unmount: () => {
      unmounted = true
      cleanups.forEach((fn) => {
        try {
          if (typeof fn === 'function') fn()
        } catch {
          /* ignore */
        }
      })
    },
  }
}

function mount(componentName, props) {
  const runtime = createRuntime()
  const component = runtime.api.__dshGitBarTest[componentName]
  if (typeof component !== 'function') throw new Error('missing component ' + componentName)
  const componentProps = Object.assign({ t: (key) => key }, props)
  const seenDeps = new Map()
  let tree = null

  function render() {
    runtime.clearDirty()
    runtime.resetHooks()
    const start = runtime.effects.length
    tree = component(componentProps)
    const declared = runtime.effects.slice(start)
    for (const effect of declared) {
      const before = seenDeps.get(effect.index)
      const same =
        Array.isArray(effect.deps) &&
        Array.isArray(before) &&
        effect.deps.length === before.length &&
        effect.deps.every((value, i) => Object.is(value, before[i]))
      if (same) continue
      seenDeps.set(effect.index, effect.deps)
      const cleanup = effect.fn()
      if (typeof cleanup === 'function') runtime.cleanups.push(cleanup)
    }
  }

  async function settle(rounds = 14) {
    for (let i = 0; i < rounds; i += 1) {
      await Promise.resolve()
      await Promise.resolve()
      if (runtime.isDirty()) render()
    }
  }

  render()

  return { runtime, render, settle, tree: () => tree }
}

function walk(nodes, out) {
  const list = Array.isArray(nodes) ? nodes : [nodes]
  for (const node of list) {
    if (node === null || node === undefined || typeof node === 'boolean') continue
    if (Array.isArray(node)) {
      walk(node, out)
      continue
    }
    if (typeof node !== 'object') continue
    out.push(node)
    if (node.children) walk(node.children, out)
  }
  return out
}

function textOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map((child) => textOf(child)).join('')
  if (typeof node !== 'object') return ''
  return (node.children || []).map((child) => textOf(child)).join('')
}

function findAll(tree, predicate) {
  return walk([tree], []).filter((node) => node.type && predicate(node))
}

function byClass(tree, part) {
  return findAll(tree, (node) => String(node.props && node.props.className ? node.props.className : '').includes(part))
}

function buttonWithText(tree, text) {
  return findAll(tree, (node) => node.type === 'button' && textOf(node).includes(text))
}

function buttonWithExactText(tree, text) {
  return findAll(tree, (node) => node.type === 'button' && textOf(node).trim() === text)
}

const issueList = {
  ok: true,
  issues: [
    {
      number: 12,
      title: 'Bug: render crash',
      state: 'open',
      author: 'octo',
      comments: 0,
      labels: [],
      createdAt: '2026-01-01T00:00:00Z',
      htmlUrl: 'https://github.com/o/r/issues/12',
    },
  ],
}
const issueDetail = {
  ok: true,
  issue: {
    number: 12,
    title: 'Bug: render crash',
    body: 'Steps to reproduce',
    state: 'open',
    author: 'octo',
    labels: [],
    comments: [],
    commentsError: '',
    createdAt: '2026-01-01T00:00:00Z',
    htmlUrl: 'https://github.com/o/r/issues/12',
  },
}

// ── Issues: expand a row and post a comment through the rendered UI ─────────
{
  requests.length = 0
  router = (url) => {
    if (url.includes('/github/issues')) return issueList
    if (url.includes('/github/issue?')) return issueDetail
    if (url.includes('/github/issue/comment')) return { ok: true, comment: { id: 5 } }
    return { ok: false, reason: 'not-mocked' }
  }
  const mounted = mount('RepoIssuesSection', { repoName: 'o/r' })
  await mounted.settle()
  check('render issues: the fetched row is rendered', byClass(mounted.tree(), 'gitbar-pr-row').length >= 1, String(byClass(mounted.tree(), 'gitbar-pr-row').length))

  const detailButtons = buttonWithText(mounted.tree(), 'githubIssueDetails')
  check('render issues: the detail toggle is rendered', detailButtons.length >= 1, String(detailButtons.length))
  if (detailButtons.length === 0) {
    console.error('DIAG requests=' + JSON.stringify(requests))
    console.error('DIAG tree=' + JSON.stringify(walk([mounted.tree()], []).slice(0, 24).map((node) => node.type + '.' + String(node.props && node.props.className || '') + ':' + textOf(node).slice(0, 30))))
    process.exit(1)
  }
  detailButtons[0].props.onClick({})
  await mounted.settle()
  check('render issues: detail loads after clicking', byClass(mounted.tree(), 'gitbar-pr-commentform').length >= 1, String(byClass(mounted.tree(), 'gitbar-pr-commentform').length))

  const textareas = findAll(mounted.tree(), (node) => node.type === 'textarea')
  check('render issues: the comment box is present', textareas.length >= 1, String(textareas.length))
  textareas[0].props.onChange({ target: { value: 'thanks for the fix' } })
  await mounted.settle()

  const submit = buttonWithText(mounted.tree(), 'githubPrCommentSubmit')
  check(
    'render issues: the comment submit button enables after typing',
    submit.length >= 1 && submit[0].props.disabled === false,
    JSON.stringify(submit.map((node) => node.props.disabled)),
  )
  submit[0].props.onClick({})
  await mounted.settle()

  const posted = requests.filter((entry) => entry.method === 'POST' && entry.url.includes('/github/issue/comment'))
  check(
    'render issues: clicking submit posts the comment for that issue',
    posted.length === 1 && /"number":12/.test(posted[0].body) && /thanks for the fix/.test(posted[0].body),
    JSON.stringify(posted),
  )
  mounted.runtime.unmount()
}

// ── Pull requests: comment and approve through the rendered UI ──────────────
{
  requests.length = 0
  const pullRow = {
    number: 9,
    title: 'Add widget',
    state: 'open',
    draft: false,
    author: 'octo',
    branch: 'feat',
    base: 'main',
    createdAt: '2026-01-01T00:00:00Z',
    htmlUrl: 'https://github.com/o/r/pull/9',
    labels: [],
  }
  router = (url) => {
    if (url.includes('/github/pulls')) return { ok: true, pulls: [pullRow], hasMore: false, page: 1 }
    if (url.includes('/github/pr/detail')) {
      return { ok: true, pr: { ...pullRow, body: 'Adds a widget', files: [], checks: [], mergeable: true, mergeableState: 'clean' } }
    }
    if (url.includes('/github/pr/comments')) return { ok: true, comments: [], reviews: [] }
    if (url.includes('/github/pr/comment')) return { ok: true, comment: { id: 1 } }
    if (url.includes('/github/pr/review')) return { ok: true, review: { id: 2, state: 'APPROVED' } }
    return { ok: false, reason: 'not-mocked' }
  }
  const mounted = mount('RepoPullsSection', { repoName: 'o/r', defaultBranch: 'main' })
  await mounted.settle()
  check('render pulls: the row is rendered', byClass(mounted.tree(), 'gitbar-pr-row').length >= 1, String(byClass(mounted.tree(), 'gitbar-pr-row').length))

  const detailToggle = buttonWithText(mounted.tree(), 'githubPrDetails')
  check('render pulls: the detail toggle is rendered', detailToggle.length >= 1, String(detailToggle.length))
  detailToggle[0].props.onClick({})
  await mounted.settle()

  const boxes = findAll(mounted.tree(), (node) => node.type === 'textarea')
  check('render pulls: the composer is rendered', boxes.length >= 1, String(boxes.length))
  boxes[0].props.onChange({ target: { value: 'Ship it' } })
  await mounted.settle()

  const approve = buttonWithText(mounted.tree(), 'githubPrApprove')
  check('render pulls: the approve button is rendered', approve.length === 1, String(approve.length))
  approve[0].props.onClick({})
  await mounted.settle()
  const reviewPost = requests.filter((entry) => entry.method === 'POST' && entry.url.includes('/github/pr/review'))
  check(
    'render pulls: approving posts an APPROVE review with the body',
    reviewPost.length === 1 && /"event":"APPROVE"/.test(reviewPost[0].body) && /Ship it/.test(reviewPost[0].body),
    JSON.stringify(reviewPost),
  )

  // Approving cleared the draft, so type again before commenting.
  const boxesAgain = findAll(mounted.tree(), (node) => node.type === 'textarea')
  check('render pulls: the composer is still rendered after approving', boxesAgain.length >= 1, String(boxesAgain.length))
  boxesAgain[0].props.onChange({ target: { value: 'One more note' } })
  await mounted.settle()

  const commentButton = buttonWithText(mounted.tree(), 'githubPrCommentSubmit')
  check('render pulls: the comment button is rendered', commentButton.length >= 1 && commentButton[0].props.disabled === false, String(commentButton.length))
  commentButton[0].props.onClick({})
  await mounted.settle()
  const commentPost = requests.filter((entry) => entry.method === 'POST' && entry.url.includes('/github/pr/comment'))
  check(
    'render pulls: posting a comment sends the discussion comment',
    commentPost.length === 1 && /"number":9/.test(commentPost[0].body),
    JSON.stringify(commentPost),
  )
  mounted.runtime.unmount()
}

// ── Actions: re-run a finished run from the row ─────────────────────────────
{
  requests.length = 0
  const run = {
    id: 424242,
    runNumber: 7,
    name: 'CI',
    title: 'CI',
    event: 'push',
    status: 'completed',
    conclusion: 'failure',
    branch: 'main',
    headSha: 'abc1234',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:01:00Z',
    htmlUrl: 'https://github.com/o/r/actions/runs/424242',
  }
  router = (url) => {
    if (url.includes('/github/actions/runs')) return { ok: true, runs: [run], page: 1, hasMore: false, totalCount: 1 }
    if (url.includes('/github/actions/act')) return { ok: true }
    return { ok: false, reason: 'not-mocked' }
  }
  const mounted = mount('RepoActionsSection', { repoName: 'o/r' })
  await mounted.settle()
  const rerun = buttonWithExactText(mounted.tree(), 'githubRunRerun')
  check('render actions: the rerun button is rendered', rerun.length === 1, String(rerun.length))
  rerun[0].props.onClick({})
  await mounted.settle()
  const act = requests.filter((entry) => entry.method === 'POST' && entry.url.includes('/github/actions/act'))
  check(
    'render actions: clicking rerun posts the run action',
    act.length === 1 && /"action":"rerun"/.test(act[0].body) && /424242/.test(act[0].body),
    JSON.stringify(act),
  )
  mounted.runtime.unmount()
}

// ── Branch picker: merging needs a second click and posts the branch ───────
{
  requests.length = 0
  let branches = [
    { name: 'main', current: true, upstream: 'origin/main', subject: 'base', when: 'now' },
    { name: 'feat/x', current: false, upstream: '', subject: 'work', when: '1d' },
  ]
  let mergeOk = true
  router = (url) => {
    if (url.includes('/dsh-git-bar/branches')) return { ok: true, current: 'main', branches }
    if (url.includes('/dsh-git-bar/tags')) return { ok: true, tags: [] }
    if (url.includes('/dsh-git-bar/merge')) {
      if (mergeOk) {
        branches = [
          { name: 'main', current: true, upstream: 'origin/main', subject: 'merged', when: 'now' },
          { name: 'feat/x', current: false, upstream: '', subject: 'work', when: '1d' },
        ]
        return { ok: true, branch: 'feat/x', current: 'main', fastForward: true }
      }
      return { ok: false, reason: 'conflicts', files: ['a.js'], detail: '' }
    }
    return { ok: false, reason: 'not-mocked' }
  }
  const switched = []
  const mounted = mount('BranchPicker', { sessionId: 's1', onSwitched: function (name) { switched.push(String(name)) } })
  await mounted.settle()
  const first = buttonWithText(mounted.tree(), 'branchMerge')
  check('render branches: the merge button is rendered', first.length === 1, String(first.length))
  first[0].props.onClick({})
  await mounted.settle()
  const beforeConfirm = requests.filter((entry) => entry.method === 'POST' && entry.url.includes('/dsh-git-bar/merge'))
  check('render branches: the first click only asks for confirmation', beforeConfirm.length === 0, JSON.stringify(beforeConfirm))
  const confirm = buttonWithText(mounted.tree(), 'branchMergeConfirm')
  check('render branches: the confirm button appears', confirm.length === 1, String(confirm.length))
  confirm[0].props.onClick({})
  await mounted.settle()
  const posted = requests.filter((entry) => entry.method === 'POST' && entry.url.includes('/dsh-git-bar/merge'))
  check(
    'render branches: confirming posts the merge for that branch',
    posted.length === 1 && /"branch":"feat\/x"/.test(posted[0].body),
    JSON.stringify(posted),
  )
  check('render branches: success shows the fast-forward notice', byClass(mounted.tree(), 'gitbar-branchops-notice').length >= 1, String(byClass(mounted.tree(), 'gitbar-branchops-notice').length))
  check('render branches: the switch callback receives the current branch name', switched.length === 1 && switched[0] === 'main', JSON.stringify(switched))

  // Conflict path reports an actionable error instead of a generic one.
  mergeOk = false
  const again = buttonWithText(mounted.tree(), 'branchMerge')
  again[0].props.onClick({})
  await mounted.settle()
  const confirmAgain = buttonWithText(mounted.tree(), 'branchMergeConfirm')
  confirmAgain[0].props.onClick({})
  await mounted.settle()
  check('render branches: conflicts use the conflict message', byClass(mounted.tree(), 'gitbar-branchops-error').length >= 1, String(byClass(mounted.tree(), 'gitbar-branchops-error').length))
  mounted.runtime.unmount()
}

// ── Issue create: the confirmation must survive the list reload ────────────
{
  requests.length = 0
  router = (url) => {
    if (url.includes('/github/issues')) return issueList
    if (url.includes('/github/issue/create')) return { ok: true, issue: { number: 13, title: 'New', htmlUrl: 'https://github.com/o/r/issues/13' } }
    return { ok: false, reason: 'not-mocked' }
  }
  const mounted = mount('RepoIssuesSection', { repoName: 'o/r' })
  await mounted.settle()
  const openButton = buttonWithText(mounted.tree(), 'githubIssueNew')
  openButton[0].props.onClick({})
  await mounted.settle()
  const titleInput = findAll(mounted.tree(), (node) => node.type === 'input' && node.props && node.props.placeholder === 'githubIssueTitlePlaceholder')
  check('render issues: the create form exposes a title field', titleInput.length === 1, String(titleInput.length))
  titleInput[0].props.onChange({ target: { value: 'New' } })
  await mounted.settle()
  const createButton = buttonWithText(mounted.tree(), 'githubIssueCreateAction')
  createButton[0].props.onClick({})
  await mounted.settle()
  const created = requests.filter((entry) => entry.method === 'POST' && entry.url.includes('/github/issue/create'))
  check('render issues: creating posts the issue', created.length === 1 && /"title":"New"/.test(created[0].body), JSON.stringify(created))
  const notice = byClass(mounted.tree(), 'gitbar-pr-notice')
  check(
    'render issues: the created confirmation stays visible after the reload',
    notice.length >= 1 && textOf(notice[0]).includes('githubIssueCreated'),
    JSON.stringify(notice.map((node) => textOf(node))),
  )
  mounted.runtime.unmount()
}

// ── Actions: the rerun confirmation must survive the list reload ───────────
{
  requests.length = 0
  const run = {
    id: 424243,
    runNumber: 8,
    name: 'CI',
    title: 'CI',
    event: 'push',
    status: 'completed',
    conclusion: 'failure',
    branch: 'main',
    headSha: 'abc1234',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:01:00Z',
    htmlUrl: 'https://github.com/o/r/actions/runs/424243',
  }
  router = (url) => {
    if (url.includes('/github/actions/runs')) return { ok: true, runs: [run], page: 1, hasMore: false, totalCount: 1 }
    if (url.includes('/github/actions/act')) return { ok: true }
    return { ok: false, reason: 'not-mocked' }
  }
  const mounted = mount('RepoActionsSection', { repoName: 'o/r' })
  await mounted.settle()
  buttonWithExactText(mounted.tree(), 'githubRunRerun')[0].props.onClick({})
  await mounted.settle()
  const notice = byClass(mounted.tree(), 'gitbar-pr-notice')
  check(
    'render actions: the rerun confirmation stays visible after the reload',
    notice.length >= 1 && textOf(notice[0]).includes('githubRunQueued'),
    JSON.stringify(notice.map((node) => textOf(node))),
  )
  mounted.runtime.unmount()
}

// ── Actions: a failed run offers "re-run failed jobs" ──────────────────────
{
  requests.length = 0
  const failedRun = {
    id: 555,
    runNumber: 9,
    name: 'CI',
    title: 'CI',
    event: 'push',
    status: 'completed',
    conclusion: 'failure',
    branch: 'main',
    headSha: 'abc1234',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:01:00Z',
    htmlUrl: 'https://github.com/o/r/actions/runs/555',
  }
  router = (url) => {
    if (url.includes('/github/actions/runs')) return { ok: true, runs: [failedRun], page: 1, hasMore: false, totalCount: 1 }
    if (url.includes('/github/actions/act')) return { ok: true }
    return { ok: false, reason: 'not-mocked' }
  }
  const mounted = mount('RepoActionsSection', { repoName: 'o/r' })
  await mounted.settle()
  const retry = buttonWithText(mounted.tree(), 'githubRunRerunFailed')
  check('render actions: failed runs offer a failed-jobs re-run', retry.length === 1, String(retry.length))
  retry[0].props.onClick({})
  await mounted.settle()
  const act = requests.filter((entry) => entry.method === 'POST' && entry.url.includes('/github/actions/act'))
  check('render actions: the failed-jobs button posts rerun_failed', act.length === 1 && /"action":"rerun_failed"/.test(act[0].body), JSON.stringify(act))
  mounted.runtime.unmount()
}

// ── Sync list: toggling loads outgoing commits ─────────────────────────────
{
  requests.length = 0
  router = (url) => {
    if (url.includes('/dsh-git-bar/sync')) {
      return {
        ok: true,
        branch: 'main',
        upstream: 'origin/main',
        ahead: 1,
        behind: 0,
        outgoing: [{ shortSha: 'abc1234', subject: 'local commit' }],
        incoming: [],
      }
    }
    return { ok: false, reason: 'not-mocked' }
  }
  const mounted = mount('SyncList', { sessionId: 's1' })
  await mounted.settle()
  const callsBefore = requests.length
  check('render sync: nothing is requested before opening', callsBefore === 0, String(callsBefore))
  buttonWithText(mounted.tree(), 'syncTitle')[0].props.onClick({})
  await mounted.settle()
  const calls = requests.filter((entry) => entry.url.includes('/dsh-git-bar/sync'))
  check('render sync: opening requests the sync state', calls.length === 1, JSON.stringify(calls))
  check('render sync: the outgoing commit renders', byClass(mounted.tree(), 'gitbar-sync-row').length === 1, String(byClass(mounted.tree(), 'gitbar-sync-row').length))
  mounted.runtime.unmount()
}

// ── Stash: preview the patch without applying it ───────────────────────────
{
  requests.length = 0
  router = (url) => {
    if (url.includes('/dsh-git-bar/stashes')) {
      return { ok: true, stashes: [{ ref: 'stash@{0}', subject: 'WIP: preview', when: 'now' }] }
    }
    if (url.includes('/dsh-git-bar/stash/diff')) return { ok: true, index: 0, diff: 'diff --git a/x b/x\n+hello', truncated: false }
    return { ok: false, reason: 'not-mocked' }
  }
  const mounted = mount('StashView', { sessionId: 's1' })
  await mounted.settle()
  const viewButton = buttonWithText(mounted.tree(), 'stashView')
  check('render stash: the view button is rendered', viewButton.length === 1, String(viewButton.length))
  viewButton[0].props.onClick({})
  await mounted.settle()
  const diffCalls = requests.filter((entry) => entry.url.includes('/stash/diff'))
  check(
    'render stash: viewing requests the diff for index 0',
    diffCalls.length === 1 && /index=0/.test(diffCalls[0].url),
    JSON.stringify(diffCalls),
  )
  check('render stash: the patch is rendered', byClass(mounted.tree(), 'gitbar-stash-diff').length === 1, String(byClass(mounted.tree(), 'gitbar-stash-diff').length))
  const applyCalls = requests.filter((entry) => entry.url.includes('/stash/apply'))
  check('render stash: previewing never applies the stash', applyCalls.length === 0, JSON.stringify(applyCalls))
  mounted.runtime.unmount()
}

// ── Code search: typing + searching renders the hits ───────────────────────
{
  requests.length = 0
  router = (url) => {
    if (url.includes('/dsh-git-bar/github/search')) {
      return {
        ok: true,
        totalCount: 1,
        page: 1,
        items: [{ path: 'src/a.js', htmlUrl: 'https://github.com/o/r/blob/main/src/a.js', fragments: ['const needle = 1'] }],
      }
    }
    return { ok: false, reason: 'not-mocked' }
  }
  const mounted = mount('RepoSearchSection', { repoName: 'o/r' })
  await mounted.settle()
  const inputs = findAll(mounted.tree(), (node) => node.type === 'input')
  check('render search: the input is rendered', inputs.length === 1, String(inputs.length))
  inputs[0].props.onChange({ target: { value: 'needle' } })
  await mounted.settle()
  const searchButton = buttonWithText(mounted.tree(), 'githubSearchAction')
  check('render search: the button enables after typing', searchButton.length === 1 && searchButton[0].props.disabled === false, String(searchButton.length))
  searchButton[0].props.onClick({})
  await mounted.settle()
  const calls = requests.filter((entry) => entry.url.includes('/github/search'))
  check('render search: the query is sent', calls.length === 1 && /q=needle/.test(calls[0].url), JSON.stringify(calls))
  const hits = byClass(mounted.tree(), 'gitbar-search-hit')
  check('render search: the hit renders with its path', hits.length === 1 && textOf(hits[0]).includes('src/a.js'), String(hits.length))
  mounted.runtime.unmount()
}

const failed = results.filter((entry) => !entry.ok)
console.log(JSON.stringify(results, null, 2))
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

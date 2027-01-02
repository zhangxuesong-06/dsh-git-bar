process.env.DSH_GIT_BAR_MCP = 'off'
for (const key of Object.keys(process.env)) {
  if (key === 'GIT_CONFIG_COUNT' || /^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(key)) delete process.env[key]
}

// Offline checks for the pull-request routes against a mocked GitHub API.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import { apply } from '../index.js'

const dataDir = mkdtempSync(join(tmpdir(), 'dshgit-pr-data-'))
process.env.DSH_GIT_BAR_DATA_DIR = dataDir
process.env.DSH_GIT_BAR_DISABLE_ROUTE_CACHE = '1'
process.env.DSH_GIT_BAR_HTTP_PROXY = 'none'

const results = []
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail: detail === undefined ? '' : String(detail) })

// ── mocked GitHub API ─────────────────────────────────────────────────────
const realFetch = globalThis.fetch
const fetchQueue = []
const queued = (handler) => fetchQueue.push(handler)
const json = (body, init = {}) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'content-type': 'application/json', 'x-oauth-scopes': 'repo, read:user', ...(init.headers ?? {}) },
  })
globalThis.fetch = async (url, init) => {
  const handler = fetchQueue.shift()
  if (!handler) throw new Error(`unexpected fetch: ${String(url)}`)
  return handler(String(url), init ?? {})
}

async function ask(path, method = 'GET', body = null, headers = null) {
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
    req.headers = headers || {}
    process.nextTick(() => {
      if (body !== null) req.emit('data', Buffer.from(JSON.stringify(body)))
      req.emit('end')
    })
    routes[0].handler(req, { writeHead() {}, end: (raw) => done(JSON.parse(raw)) })
  })
}

// Sign in with a PAT so githubAccessToken finds a grant.
queued(() => json({ login: 'octo', id: 42, html_url: 'https://github.com/octo' }))
const login = await ask('/dsh-git-bar/github/login', 'POST', { token: 'ghp_test_token' })
check('pulls: login prerequisite works', login.ok === true && login.signedIn === true, JSON.stringify(login))

// ── list ─────────────────────────────────────────────────────────────────
queued((url, init) => {
  check(
    'pulls: list URL and auth are correct',
    url === 'https://api.github.com/repos/o/r/pulls?state=open&sort=updated&direction=desc&per_page=30&page=1'
      && init.headers.authorization === 'Bearer ghp_test_token',
    `${url} ${init.headers.authorization}`,
  )
  return json([
    {
      number: 7,
      title: 'Feature',
      state: 'open',
      draft: true,
      user: { login: 'octo' },
      head: { ref: 'feat', sha: 'aaa', repo: { full_name: 'o/r' } },
      base: { ref: 'main', repo: { full_name: 'o/r' } },
      html_url: 'https://github.com/o/r/pull/7',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
      comments: 2,
      commits: 3,
      additions: 10,
      deletions: 4,
      changed_files: 2,
      mergeable: true,
      mergeable_state: 'clean',
      labels: [{ name: 'bug' }, { name: 'ui' }],
    },
    { number: 8, title: 'Merged', state: 'closed', merged_at: '2026-01-03T00:00:00Z' },
    { number: 0, title: 'Invalid' },
  ])
})
const listed = await ask('/dsh-git-bar/github/pulls?name=o/r&state=open')
check('pulls: list returns mapped pulls', listed.ok === true && listed.pulls.length === 2, JSON.stringify(listed))
const first = listed.pulls[0] || {}
check(
  'pulls: summary carries the useful fields',
  first.number === 7
    && first.title === 'Feature'
    && first.author === 'octo'
    && first.headRef === 'feat'
    && first.baseRef === 'main'
    && first.merged === false
    && first.draft === true
    && first.mergeable === true
    && first.mergeableState === 'clean'
    && first.additions === 10
    && Array.isArray(first.labels) && first.labels[0] === 'bug' && first.labels[1] === 'ui'
    && first.htmlUrl === 'https://github.com/o/r/pull/7',
  JSON.stringify(first),
)
check('pulls: closed PR with merged_at is marked merged', listed.pulls[1] && listed.pulls[1].merged === true, JSON.stringify(listed.pulls[1]))
check('pulls: entries without a number are dropped', listed.pulls.every((pull) => pull.number > 0), JSON.stringify(listed.pulls))

const badName = await ask('/dsh-git-bar/github/pulls?name=not-a-repo')
check('pulls: invalid repo name is rejected before networking', badName.ok === false && badName.reason === 'bad-repo', JSON.stringify(badName))
const traversal = await ask('/dsh-git-bar/github/pulls?name=' + encodeURIComponent('../x'))
check('pulls: dot-segment repo names are rejected', traversal.ok === false && traversal.reason === 'bad-repo', JSON.stringify(traversal))

queued((url) => {
  check('pulls: page parameter reaches GitHub', url.endsWith('&per_page=30&page=2'), url)
  return json([{ number: 31, title: 'Page two', state: 'open' }])
})
const pageTwo = await ask('/dsh-git-bar/github/pulls?name=o/r&state=open&page=2')
check(
  'pulls: page two is mapped and hasMore is false under a full page',
  pageTwo.ok === true && pageTwo.page === 2 && pageTwo.pulls.length === 1 && pageTwo.pulls[0].number === 31 && pageTwo.hasMore === false,
  JSON.stringify(pageTwo),
)

queued((url) => {
  check('pr/detail: requests the PR', url === 'https://api.github.com/repos/o/r/pulls/9', url)
  return json({
    number: 9,
    title: 'Feature',
    state: 'open',
    body: 'PR body',
    mergeable: true,
    mergeable_state: 'clean',
    head: { ref: 'feat', sha: 'abc123', repo: { full_name: 'o/r' } },
    base: { ref: 'main', repo: { full_name: 'o/r', default_branch: 'main' } },
  })
})
queued((url) => {
  check('pr/detail: requests the files', url === 'https://api.github.com/repos/o/r/pulls/9/files?per_page=50', url)
  return json([{ filename: 'a.js', status: 'modified', additions: 2, deletions: 1, changes: 3, blob_url: 'https://github.com/o/r/blob/main/a.js' }])
})
queued((url) => {
  check('pr/detail: requests check runs for the head sha', url === 'https://api.github.com/repos/o/r/commits/abc123/check-runs?per_page=20', url)
  return json({ total_count: 1, check_runs: [{ name: 'ci', status: 'completed', conclusion: 'success', html_url: 'https://github.com/o/r/runs/1' }] })
})
const detail = await ask('/dsh-git-bar/github/pr/detail?name=o/r&number=9')
check(
  'pr/detail: returns body, mergeability, files and checks',
  detail.ok === true
    && detail.pr.number === 9
    && detail.pr.body === 'PR body'
    && detail.pr.mergeable === true
    && detail.pr.mergeableState === 'clean'
    && detail.pr.baseDefault === 'main'
    && detail.pr.files.length === 1
    && detail.pr.files[0].filename === 'a.js'
    && detail.pr.files[0].blobUrl === 'https://github.com/o/r/blob/main/a.js'
    && detail.pr.checks.length === 1
    && detail.pr.checks[0].conclusion === 'success',
  JSON.stringify(detail),
)

queued(() => json({ number: 9, state: 'open', head: { sha: 'def456' } }))
queued(() => json({ message: 'Server error' }, { status: 500 }))
queued(() => json({ message: 'Resource not accessible' }, { status: 403 }))
const partial = await ask('/dsh-git-bar/github/pr/detail?name=o/r&number=9')
check(
  'pr/detail: files/checks failures do not fail the PR detail',
  partial.ok === true && Array.isArray(partial.pr.files) && partial.pr.files.length === 0 && Array.isArray(partial.pr.checks) && partial.pr.checks.length === 0,
  JSON.stringify(partial),
)

queued((url) => {
  check('pr/comments: requests issue comments', url === 'https://api.github.com/repos/o/r/issues/9/comments?per_page=50', url)
  return json([{ id: 1, user: { login: 'octo' }, body: 'Looks good', created_at: '2026-01-01T00:00:00Z', html_url: 'https://github.com/o/r/pull/9#issuecomment-1' }])
})
queued((url) => {
  check('pr/comments: requests reviews', url === 'https://api.github.com/repos/o/r/pulls/9/reviews?per_page=30', url)
  return json([{ id: 2, user: { login: 'rev' }, state: 'APPROVED', body: 'LGTM', submitted_at: '2026-01-02T00:00:00Z', html_url: 'https://github.com/o/r/pull/9#pullrequestreview-2' }])
})
const prComments = await ask('/dsh-git-bar/github/pr/comments?name=o/r&number=9')
check(
  'pr/comments: returns comments and reviews',
  prComments.ok === true
    && prComments.comments.length === 1
    && prComments.comments[0].author === 'octo'
    && prComments.comments[0].body === 'Looks good'
    && prComments.reviews.length === 1
    && prComments.reviews[0].state === 'APPROVED',
  JSON.stringify(prComments),
)
const prCommentsBad = await ask('/dsh-git-bar/github/pr/comments?name=o/r&number=nope')
check('pr/comments: invalid number rejected', prCommentsBad.ok === false && prCommentsBad.reason === 'bad-number', JSON.stringify(prCommentsBad))

queued(() => json([{ id: 1, user: { login: 'octo' }, body: 'Only a comment', created_at: '2026-01-01T00:00:00Z', html_url: 'https://github.com/o/r/pull/9#issuecomment-1' }]))
queued(() => json({ message: 'Resource not accessible by integration' }, { status: 403 }))
const prCommentsPartial = await ask('/dsh-git-bar/github/pr/comments?name=o/r&number=9')
check(
  'pr/comments: reviews failure is reported without hiding comments',
  prCommentsPartial.ok === true
    && prCommentsPartial.comments.length === 1
    && prCommentsPartial.reviews.length === 0
    && prCommentsPartial.reviewsError === 'forbidden',
  JSON.stringify(prCommentsPartial),
)

queued(() => json({ message: 'API rate limit exceeded' }, { status: 403, headers: { 'x-ratelimit-remaining': '0' } }))
const limited = await ask('/dsh-git-bar/github/pulls?name=o/r')
check('pulls: GitHub rate limit has its own reason', limited.ok === false && limited.reason === 'rate-limit', JSON.stringify(limited))

queued(() => json({ message: 'Resource not accessible by integration' }, { status: 403 }))
const forbidden = await ask('/dsh-git-bar/github/pulls?name=o/r')
check('pulls: permission denial keeps the forbidden reason', forbidden.ok === false && forbidden.reason === 'forbidden', JSON.stringify(forbidden))

queued(() => ({
  ok: true,
  status: 200,
  headers: new Headers({ 'content-type': 'application/json' }),
  text: async () => {
    throw new Error('socket reset')
  },
}))
const brokenBody = await ask('/dsh-git-bar/github/pulls?name=o/r')
check(
  'pulls: unreadable response body reports a network failure',
  brokenBody.ok === false && brokenBody.reason === 'network',
  JSON.stringify(brokenBody),
)

queued(() => new Response('{not-json', { status: 200, headers: { 'content-type': 'application/json' } }))
const malformedBody = await ask('/dsh-git-bar/github/pulls?name=o/r')
check(
  'pulls: malformed 2xx JSON is rejected instead of becoming an empty success',
  malformedBody.ok === false && malformedBody.reason === 'bad-response',
  JSON.stringify(malformedBody),
)

const gigantic = await ask('/dsh-git-bar/github/pr/create', 'POST', {
  name: 'o/r',
  title: 'Too big',
  head: 'feat',
  base: 'main',
  body: 'x'.repeat(600 * 1024),
})
check('pr/create: oversized transport body is reported clearly', gigantic.ok === false && gigantic.reason === 'payload-too-large', JSON.stringify(gigantic))

const crossOrigin = await ask(
  '/dsh-git-bar/github/pr/create',
  'POST',
  { name: 'o/r', title: 'T', head: 'feat', base: 'main' },
  { origin: 'https://evil.example', host: '127.0.0.1:50783' },
)
check('security: cross-origin POST is rejected', crossOrigin.ok === false && crossOrigin.reason === 'bad-origin', JSON.stringify(crossOrigin))

const nullOrigin = await ask(
  '/dsh-git-bar/github/pr/state',
  'POST',
  { name: 'o/r', title: 'T', head: 'feat', base: 'main' },
  { origin: 'null', host: '127.0.0.1:50783' },
)
check('security: Origin null is rejected', nullOrigin.ok === false && nullOrigin.reason === 'bad-origin', JSON.stringify(nullOrigin))

const fileOrigin = await ask(
  '/dsh-git-bar/github/pr/state',
  'POST',
  { name: 'o/r', title: 'T', head: 'feat', base: 'main' },
  { origin: 'file:///tmp/test.html', host: '127.0.0.1:50783' },
)
check('security: non-http origin is rejected', fileOrigin.ok === false && fileOrigin.reason === 'bad-origin', JSON.stringify(fileOrigin))

const sameOrigin = await ask(
  '/dsh-git-bar/github/pr/state',
  'POST',
  { name: 'o/r', number: 9, state: 'bogus' },
  { origin: 'http://127.0.0.1:50783', host: '127.0.0.1:50783' },
)
check('security: same-origin POST reaches validation', sameOrigin.ok === false && sameOrigin.reason === 'bad-state', JSON.stringify(sameOrigin))

const declaredTooLarge = await ask(
  '/dsh-git-bar/worktree/backfill?session=s1',
  'POST',
  {},
  { 'content-length': String(600 * 1024) },
)
check(
  'security: oversized Content-Length is rejected before reading',
  declaredTooLarge.ok === false && declaredTooLarge.reason === 'payload-too-large',
  JSON.stringify(declaredTooLarge),
)

const badTree = await ask('/dsh-git-bar/github/tree?name=o/r&path=' + encodeURIComponent('../secret'))
check('github/tree: dot segments are rejected', badTree.ok === false && badTree.reason === 'bad-path', JSON.stringify(badTree))
const badFile = await ask('/dsh-git-bar/github/file?name=o/r&file=' + encodeURIComponent('a/../b'))
check('github/file: dot segments are rejected', badFile.ok === false && badFile.reason === 'bad-path', JSON.stringify(badFile))

// ── create ───────────────────────────────────────────────────────────────
const badTitle = await ask('/dsh-git-bar/github/pr/create', 'POST', { name: 'o/r', title: '   ', head: 'feat', base: 'main' })
check('pr/create: empty title rejected', badTitle.ok === false && badTitle.reason === 'bad-title', JSON.stringify(badTitle))
const badHead = await ask('/dsh-git-bar/github/pr/create', 'POST', { name: 'o/r', title: 'T', head: '-x', base: 'main' })
check('pr/create: option-like head rejected', badHead.ok === false && badHead.reason === 'bad-branch', JSON.stringify(badHead))
const same = await ask('/dsh-git-bar/github/pr/create', 'POST', { name: 'o/r', title: 'T', head: 'main', base: 'main' })
check('pr/create: same head/base rejected', same.ok === false && same.reason === 'same-branch', JSON.stringify(same))
const longBody = await ask('/dsh-git-bar/github/pr/create', 'POST', { name: 'o/r', title: 'T', head: 'feat', base: 'main', body: 'x'.repeat(65537) })
check('pr/create: oversized body rejected', longBody.ok === false && longBody.reason === 'body-too-long', JSON.stringify(longBody))
const longTitle = await ask('/dsh-git-bar/github/pr/create', 'POST', { name: 'o/r', title: 'x'.repeat(257), head: 'feat', base: 'main' })
check('pr/create: oversized title has its own reason', longTitle.ok === false && longTitle.reason === 'title-too-long', JSON.stringify(longTitle))

queued((url, init) => {
  const sent = JSON.parse(init.body)
  check(
    'pr/create: posts the expected payload',
    url === 'https://api.github.com/repos/o/r/pulls'
      && init.method === 'POST'
      && sent.title === 'New feature'
      && sent.head === 'feat'
      && sent.base === 'main'
      && sent.body === 'Body text'
      && sent.draft === true,
    JSON.stringify({ url, method: init.method, sent }),
  )
  return json({ number: 9, title: 'New feature', draft: true, html_url: 'https://github.com/o/r/pull/9' }, { status: 201 })
})
const created = await ask('/dsh-git-bar/github/pr/create', 'POST', {
  name: 'o/r',
  title: 'New feature',
  head: 'feat',
  base: 'main',
  body: 'Body text',
  draft: true,
})
check(
  'pr/create: returns the new PR',
  created.ok === true && created.number === 9 && created.draft === true && created.htmlUrl === 'https://github.com/o/r/pull/9',
  JSON.stringify(created),
)

queued(() => json({ message: 'Validation Failed: head branch does not exist' }, { status: 422 }))
const invalid = await ask('/dsh-git-bar/github/pr/create', 'POST', { name: 'o/r', title: 'T', head: 'nope', base: 'main' })
check(
  'pr/create: 422 is reported with GitHub detail',
  invalid.ok === false && invalid.reason === 'invalid-pr' && /Validation Failed/.test(invalid.detail),
  JSON.stringify(invalid),
)

// ── merge ────────────────────────────────────────────────────────────────
const mergePull = (overrides = {}) =>
  json({
    number: 9,
    state: 'open',
    merged_at: null,
    head: { ref: 'feat', repo: { full_name: 'o/r' } },
    base: { ref: 'main', repo: { full_name: 'o/r' } },
    ...overrides,
  })

const badNumber = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: 0 })
check('pr/merge: bad number rejected', badNumber.ok === false && badNumber.reason === 'bad-number', JSON.stringify(badNumber))
const booleanNumber = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: true })
check('pr/merge: boolean is not coerced into a PR number', booleanNumber.ok === false && booleanNumber.reason === 'bad-number', JSON.stringify(booleanNumber))
const badMethod = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: 9, method: 'fast-forward' })
check('pr/merge: unknown merge method rejected before networking', badMethod.ok === false && badMethod.reason === 'bad-method', JSON.stringify(badMethod))

queued(() => json({ message: 'Not Found' }, { status: 404 }))
const missingPr = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: 404 })
check('pr/merge: a missing PR reports pr-not-found', missingPr.ok === false && missingPr.reason === 'pr-not-found', JSON.stringify(missingPr))

queued(() => mergePull())
queued((url, init) => {
  const sent = JSON.parse(init.body)
  check(
    'pr/merge: PUT merge with the chosen method',
    url === 'https://api.github.com/repos/o/r/pulls/9/merge' && init.method === 'PUT' && sent.merge_method === 'squash',
    JSON.stringify({ url, method: init.method, sent }),
  )
  return json({ merged: true, sha: 'abc123', message: 'Pull Request successfully merged' })
})
queued((url, init) => {
  check('pr/merge: deletes the head ref when asked', url === 'https://api.github.com/repos/o/r/git/refs/heads/feat' && init.method === 'DELETE', `${url} ${init.method}`)
  return json(null, { status: 204 })
})
const merged = await ask('/dsh-git-bar/github/pr/merge', 'POST', {
  name: 'o/r',
  number: 9,
  method: 'squash',
  deleteBranch: true,
})
check(
  'pr/merge: merges and deletes the head branch',
  merged.ok === true && merged.merged === true && merged.alreadyMerged === false && merged.method === 'squash'
    && merged.sha === 'abc123' && merged.branchDeleted === true,
  JSON.stringify(merged),
)

queued(() => mergePull({ merged_at: '2026-01-04T00:00:00Z', merge_commit_sha: 'older' }))
const already = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: 9, deleteBranch: true })
check(
  'pr/merge: already merged is reported without another PUT',
  already.ok === true && already.alreadyMerged === true && already.branchDeleted === false,
  JSON.stringify(already),
)

queued(() => mergePull())
queued(() => json({ message: 'Pull Request is not mergeable' }, { status: 405 }))
const blocked = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: 9 })
check(
  'pr/merge: 405 becomes not-mergeable',
  blocked.ok === false && blocked.reason === 'not-mergeable' && /not mergeable/.test(blocked.detail),
  JSON.stringify(blocked),
)

queued(() => mergePull())
queued(() => json({ merged: true, sha: 'xyz', message: 'ok' }))
queued(() => json({ message: 'Reference does not exist' }, { status: 422 }))
const alreadyGone = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: 9, deleteBranch: true })
check(
  'pr/merge: a branch that is already gone counts as deleted',
  alreadyGone.ok === true && alreadyGone.merged === true && alreadyGone.branchDeleted === true,
  JSON.stringify(alreadyGone),
)

queued(() => mergePull())
queued(() => json({ merged: true, sha: 'def', message: 'ok' }))
queued(() => json({ message: 'Reference is protected' }, { status: 422 }))
const protectedBranch = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: 9, deleteBranch: true })
check(
  'pr/merge: branch delete failure keeps the merge success',
  protectedBranch.ok === true && protectedBranch.merged === true && protectedBranch.branchDeleted === false
    && protectedBranch.branchDeleteReason === 'protected',
  JSON.stringify(protectedBranch),
)

queued(() => mergePull({ head: { ref: 'feat', repo: { full_name: 'fork/r' } } }))
queued(() => json({ merged: true, sha: 'ghi', message: 'ok' }))
const fork = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: 9, deleteBranch: true })
check(
  'pr/merge: never deletes a fork branch',
  fork.ok === true && fork.merged === true && fork.branchDeleted === false && fork.branchDeleteReason === 'fork',
  JSON.stringify(fork),
)

queued(() => mergePull({ state: 'closed' }))
const closed = await ask('/dsh-git-bar/github/pr/merge', 'POST', { name: 'o/r', number: 9 })
check('pr/merge: closed PR refused', closed.ok === false && closed.reason === 'not-open', JSON.stringify(closed))

// ── close / reopen ───────────────────────────────────────────────────────
const badState = await ask('/dsh-git-bar/github/pr/state', 'POST', { name: 'o/r', number: 9, state: 'merged' })
check('pr/state: unknown state rejected', badState.ok === false && badState.reason === 'bad-state', JSON.stringify(badState))

queued(() => mergePull())
queued((url, init) => {
  const sent = JSON.parse(init.body)
  check(
    'pr/state: PATCH closes an open PR',
    url === 'https://api.github.com/repos/o/r/pulls/9' && init.method === 'PATCH' && sent.state === 'closed',
    JSON.stringify({ url, method: init.method, sent }),
  )
  return json({ number: 9, state: 'closed', title: 'Feature' })
})
const closedPr = await ask('/dsh-git-bar/github/pr/state', 'POST', { name: 'o/r', number: 9, state: 'closed' })
check('pr/state: close returns the new state', closedPr.ok === true && closedPr.state === 'closed' && closedPr.unchanged === false, JSON.stringify(closedPr))

queued(() => mergePull({ state: 'closed' }))
queued((url, init) => {
  check(
    'pr/state: PATCH reopens a closed PR',
    url === 'https://api.github.com/repos/o/r/pulls/9' && init.method === 'PATCH' && JSON.parse(init.body).state === 'open',
    `${url} ${init.method}`,
  )
  return json({ number: 9, state: 'open', title: 'Feature' })
})
const reopened = await ask('/dsh-git-bar/github/pr/state', 'POST', { name: 'o/r', number: 9, state: 'open' })
check('pr/state: reopen works', reopened.ok === true && reopened.state === 'open' && reopened.unchanged === false, JSON.stringify(reopened))

queued(() => mergePull())
const noop = await ask('/dsh-git-bar/github/pr/state', 'POST', { name: 'o/r', number: 9, state: 'open' })
check('pr/state: same state is a no-op without PATCH', noop.ok === true && noop.unchanged === true, JSON.stringify(noop))

queued(() => mergePull({ merged_at: '2026-01-05T00:00:00Z' }))
const mergedNoChange = await ask('/dsh-git-bar/github/pr/state', 'POST', { name: 'o/r', number: 9, state: 'closed' })
check('pr/state: merged PR cannot be reopened/closed', mergedNoChange.ok === false && mergedNoChange.reason === 'already-merged', JSON.stringify(mergedNoChange))

queued(() => json({ message: 'Not Found' }, { status: 404 }))
const state404 = await ask('/dsh-git-bar/github/pr/state', 'POST', { name: 'o/r', number: 404, state: 'closed' })
check('pr/state: missing PR reports pr-not-found', state404.ok === false && state404.reason === 'pr-not-found', JSON.stringify(state404))

// ── issues ───────────────────────────────────────────────────────────────
queued((url) => {
  check(
    'issues: list URL and auth are correct',
    url === 'https://api.github.com/repos/o/r/issues?state=open&per_page=30&page=1&sort=updated&direction=desc',
    url,
  )
  return json([
    {
      number: 12,
      title: 'Broken build',
      state: 'open',
      user: { login: 'octo' },
      labels: [{ name: 'bug' }, { name: 'ci' }],
      comments: 3,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
      html_url: 'https://github.com/o/r/issues/12',
    },
    { number: 13, title: 'A PR shown by the issues API', state: 'open', user: { login: 'octo' }, pull_request: { url: 'x' } },
    { number: 0, title: 'invalid' },
  ])
})
const issuesOpen = await ask('/dsh-git-bar/github/issues?name=o/r&state=open')
check(
  'issues: pull requests are filtered out and fields are mapped',
  issuesOpen.ok === true
    && issuesOpen.issues.length === 1
    && issuesOpen.issues[0].number === 12
    && issuesOpen.issues[0].title === 'Broken build'
    && issuesOpen.issues[0].author === 'octo'
    && issuesOpen.issues[0].labels.length === 2
    && issuesOpen.issues[0].comments === 3
    && issuesOpen.issues[0].htmlUrl === 'https://github.com/o/r/issues/12'
    && issuesOpen.hasMore === false,
  JSON.stringify(issuesOpen),
)
queued((url) => {
  check(
    'issues: closed page two reaches GitHub',
    url === 'https://api.github.com/repos/o/r/issues?state=closed&per_page=30&page=2&sort=updated&direction=desc',
    url,
  )
  return json([])
})
const issuesClosed = await ask('/dsh-git-bar/github/issues?name=o/r&state=closed&page=2')
check(
  'issues: closed page two is mapped',
  issuesClosed.ok === true && issuesClosed.state === 'closed' && issuesClosed.page === 2 && issuesClosed.issues.length === 0,
  JSON.stringify(issuesClosed),
)
const issuesBad = await ask('/dsh-git-bar/github/issues?name=' + encodeURIComponent('../x'))
check('issues: dot-segment repo names are rejected', issuesBad.ok === false && issuesBad.reason === 'bad-repo', JSON.stringify(issuesBad))

queued((url) => {
  check('issue detail: requests the issue', url === 'https://api.github.com/repos/o/r/issues/12', url)
  return json({
    number: 12,
    title: 'Broken build',
    state: 'open',
    body: 'Detailed issue body',
    user: { login: 'octo' },
    labels: [{ name: 'bug' }],
    comments: 1,
    html_url: 'https://github.com/o/r/issues/12',
  })
})
queued((url) => {
  check('issue detail: requests issue comments', url === 'https://api.github.com/repos/o/r/issues/12/comments?per_page=50', url)
  return json([{ id: 5, user: { login: 'rev' }, body: 'Fixed in #15', created_at: '2026-01-03T00:00:00Z', html_url: 'https://github.com/o/r/issues/12#issuecomment-5' }])
})
const issueDetail = await ask('/dsh-git-bar/github/issue?name=o/r&number=12')
check(
  'issue detail: returns body, labels and comments',
  issueDetail.ok === true
    && issueDetail.issue.body === 'Detailed issue body'
    && issueDetail.issue.labels.length === 1
    && issueDetail.issue.labels[0] === 'bug'
    && issueDetail.issue.comments === 1
    && issueDetail.issue.commentList.length === 1
    && issueDetail.issue.commentList[0].author === 'rev'
    && issueDetail.issue.commentsError === '',
  JSON.stringify(issueDetail),
)
queued(() => json({ number: 13, title: 'A PR', pull_request: { url: 'x' } }))
queued(() => json([]))
const issueIsPr = await ask('/dsh-git-bar/github/issue?name=o/r&number=13')
check('issue detail: pull requests are rejected as not-an-issue', issueIsPr.ok === false && issueIsPr.reason === 'not-an-issue', JSON.stringify(issueIsPr))
const issueBadNumber = await ask('/dsh-git-bar/github/issue?name=o/r&number=nope')
check('issue detail: invalid number rejected', issueBadNumber.ok === false && issueBadNumber.reason === 'bad-number', JSON.stringify(issueBadNumber))

// ── actions runs ─────────────────────────────────────────────────────────
queued((url) => {
  check(
    'actions: runs URL and auth are correct',
    url === 'https://api.github.com/repos/o/r/actions/runs?per_page=10&page=1',
    url,
  )
  return json({
    total_count: 2,
    workflow_runs: [
      {
        id: 100,
        name: 'CI',
        display_title: 'Fix bug',
        event: 'push',
        status: 'completed',
        conclusion: 'success',
        head_branch: 'main',
        head_sha: 'abc123',
        html_url: 'https://github.com/o/r/actions/runs/100',
        run_number: 12,
        run_attempt: 1,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:01:00Z',
      },
      {
        id: 101,
        name: 'Deploy',
        display_title: '',
        event: 'workflow_dispatch',
        status: 'in_progress',
        conclusion: null,
        head_branch: 'dev',
        html_url: 'https://github.com/o/r/actions/runs/101',
        run_number: 3,
      },
      { id: 0, name: 'Invalid' },
    ],
  })
})
const actionsPage = await ask('/dsh-git-bar/github/actions/runs?name=o/r&page=1')
check(
  'actions: runs are mapped with status, branch and links',
  actionsPage.ok === true
    && actionsPage.runs.length === 2
    && actionsPage.totalCount === 2
    && actionsPage.hasMore === false
    && actionsPage.runs[0].id === 100
    && actionsPage.runs[0].title === 'Fix bug'
    && actionsPage.runs[0].name === 'CI'
    && actionsPage.runs[0].status === 'completed'
    && actionsPage.runs[0].conclusion === 'success'
    && actionsPage.runs[0].branch === 'main'
    && actionsPage.runs[0].runNumber === 12
    && actionsPage.runs[0].htmlUrl === 'https://github.com/o/r/actions/runs/100'
    && actionsPage.runs[1].title === 'Deploy'
    && actionsPage.runs[1].status === 'in_progress'
    && actionsPage.runs[1].conclusion === '',
  JSON.stringify(actionsPage),
)
queued((url) => {
  check('actions: page two reaches GitHub', url === 'https://api.github.com/repos/o/r/actions/runs?per_page=10&page=2', url)
  return json({ total_count: 0, workflow_runs: [] })
})
const actionsPageTwo = await ask('/dsh-git-bar/github/actions/runs?name=o/r&page=2')
check('actions: page two is mapped', actionsPageTwo.ok === true && actionsPageTwo.page === 2 && actionsPageTwo.runs.length === 0, JSON.stringify(actionsPageTwo))
const actionsBad = await ask('/dsh-git-bar/github/actions/runs?name=' + encodeURIComponent('../x'))
check('actions: dot-segment repo names are rejected', actionsBad.ok === false && actionsBad.reason === 'bad-repo', JSON.stringify(actionsBad))

queued((url) => {
  check('actions detail: requests the run', url === 'https://api.github.com/repos/o/r/actions/runs/100', url)
  return json({ id: 100, name: 'CI', display_title: 'Fix bug', status: 'completed', conclusion: 'success', head_branch: 'main', html_url: 'https://github.com/o/r/actions/runs/100', run_number: 12, created_at: '2026-01-01T00:00:00Z' })
})
queued((url) => {
  check('actions detail: requests jobs', url === 'https://api.github.com/repos/o/r/actions/runs/100/jobs?per_page=50', url)
  return json({
    total_count: 1,
    jobs: [
      {
        id: 1001,
        name: 'build',
        status: 'completed',
        conclusion: 'success',
        started_at: '2026-01-01T00:00:00Z',
        completed_at: '2026-01-01T00:02:30Z',
        html_url: 'https://github.com/o/r/actions/runs/100/job/1001',
        steps: [
          { number: 1, name: 'checkout', status: 'completed', conclusion: 'success' },
          { number: 2, name: 'test', status: 'completed', conclusion: 'failure' },
        ],
      },
    ],
  })
})
const actionsDetail = await ask('/dsh-git-bar/github/actions/run?name=o/r&runId=100')
check(
  'actions detail: returns run, jobs and steps',
  actionsDetail.ok === true
    && actionsDetail.run.id === 100
    && actionsDetail.jobs.length === 1
    && actionsDetail.jobs[0].name === 'build'
    && actionsDetail.jobs[0].steps.length === 2
    && actionsDetail.jobs[0].steps[1].conclusion === 'failure'
    && actionsDetail.jobsError === '',
  JSON.stringify(actionsDetail),
)
const actionsDetailBad = await ask('/dsh-git-bar/github/actions/run?name=o/r&runId=nope')
check('actions detail: invalid run id rejected', actionsDetailBad.ok === false && actionsDetailBad.reason === 'bad-number', JSON.stringify(actionsDetailBad))
queued(() => json({ message: 'Not Found' }, { status: 404 }))
queued(() => json({ jobs: [] }))
const actionsDetailMissing = await ask('/dsh-git-bar/github/actions/run?name=o/r&runId=999')
check('actions detail: missing run reports run-not-found', actionsDetailMissing.ok === false && actionsDetailMissing.reason === 'run-not-found', JSON.stringify(actionsDetailMissing))
queued((url) => {
  check('actions detail: large 64-bit run IDs are accepted', url === 'https://api.github.com/repos/o/r/actions/runs/5123456789', url)
  return json({ id: 5123456789, name: 'Big run', status: 'completed', conclusion: 'success', run_number: 77 })
})
queued(() => json({ jobs: [] }))
const actionsBigId = await ask('/dsh-git-bar/github/actions/run?name=o/r&runId=5123456789')
check(
  'actions detail: run IDs above 2^31 resolve instead of bad-number',
  actionsBigId.ok === true && actionsBigId.run && actionsBigId.run.id === 5123456789 && actionsBigId.jobs.length === 0,
  JSON.stringify(actionsBigId),
)
// ── Actions run actions ──────────────────────────────────────────────────
queued((url, init) => {
  check(
    'actions act: rerun posts to the rerun endpoint',
    url === 'https://api.github.com/repos/o/r/actions/runs/5123456789/rerun' && init.method === 'POST',
    url + ' ' + init.method,
  )
  return new Response('', { status: 201, headers: { 'content-type': 'application/json', 'x-oauth-scopes': 'repo, workflow' } })
})
const rerun = await ask('/dsh-git-bar/github/actions/act', 'POST', { name: 'o/r', runId: 5123456789, action: 'rerun' })
check('actions act: rerun succeeds for large ids', rerun.ok === true && rerun.action === 'rerun' && rerun.runId === '5123456789', JSON.stringify(rerun))
queued((url) => {
  check('actions act: rerun-failed uses its endpoint', url === 'https://api.github.com/repos/o/r/actions/runs/9/rerun-failed-jobs', url)
  return new Response('', { status: 201 })
})
const rerunFailed = await ask('/dsh-git-bar/github/actions/act', 'POST', { name: 'o/r', runId: 9, action: 'rerun_failed' })
check('actions act: rerun-failed succeeds', rerunFailed.ok === true && rerunFailed.action === 'rerun_failed', JSON.stringify(rerunFailed))
queued((url) => {
  check('actions act: cancel uses the cancel endpoint', url === 'https://api.github.com/repos/o/r/actions/runs/9/cancel', url)
  return new Response('', { status: 202 })
})
const cancelled = await ask('/dsh-git-bar/github/actions/act', 'POST', { name: 'o/r', runId: 9, action: 'cancel' })
check('actions act: cancel succeeds', cancelled.ok === true && cancelled.action === 'cancel', JSON.stringify(cancelled))
const badAction = await ask('/dsh-git-bar/github/actions/act', 'POST', { name: 'o/r', runId: 9, action: 'delete' })
check('actions act: unknown actions are rejected', badAction.ok === false && badAction.reason === 'bad-action', JSON.stringify(badAction))
const badRunId = await ask('/dsh-git-bar/github/actions/act', 'POST', { name: 'o/r', runId: 'x', action: 'rerun' })
check('actions act: bad run ids are rejected', badRunId.ok === false && badRunId.reason === 'bad-number', JSON.stringify(badRunId))
queued(() => new Response(JSON.stringify({ message: 'Cannot rerun' }), { status: 409, headers: { 'content-type': 'application/json' } }))
const conflict = await ask('/dsh-git-bar/github/actions/act', 'POST', { name: 'o/r', runId: 9, action: 'rerun' })
check('actions act: 409 maps to not-actionable', conflict.ok === false && conflict.reason === 'not-actionable', JSON.stringify(conflict))
const actGet = await ask('/dsh-git-bar/github/actions/act', 'GET')
check('actions act: GET is rejected', actGet.ok === false && actGet.reason === 'method-not-allowed', JSON.stringify(actGet))

const actionsFraction = await ask('/dsh-git-bar/github/actions/run?name=o/r&runId=12.5')
check('actions detail: non-integer run IDs are rejected', actionsFraction.ok === false && actionsFraction.reason === 'bad-number', JSON.stringify(actionsFraction))
const actionsTooLarge = await ask('/dsh-git-bar/github/actions/run?name=o/r&runId=9007199254740993')
check('actions detail: IDs above Number.MAX_SAFE_INTEGER are rejected without a fetch', actionsTooLarge.ok === false && actionsTooLarge.reason === 'bad-number', JSON.stringify(actionsTooLarge))

// ── releases ─────────────────────────────────────────────────────────────
queued((url) => {
  check(
    'releases: list URL and auth are correct',
    url === 'https://api.github.com/repos/o/r/releases?per_page=10&page=1',
    url,
  )
  return json([
    {
      id: 501,
      tag_name: 'v2.0.0',
      name: 'Two point oh',
      body: '## Notes\n\n- added releases',
      draft: false,
      prerelease: true,
      author: { login: 'octo' },
      published_at: '2026-01-05T00:00:00Z',
      created_at: '2026-01-04T00:00:00Z',
      html_url: 'https://github.com/o/r/releases/tag/v2.0.0',
    },
    {
      id: 502,
      tag_name: 'v1.9.0',
      name: '',
      draft: true,
      prerelease: false,
      author: { login: 'rev' },
      published_at: null,
      created_at: '2026-01-03T00:00:00Z',
      html_url: 'https://github.com/o/r/releases/tag/v1.9.0',
    },
    { id: 0, tag_name: '' },
  ])
})
const releasesPage = await ask('/dsh-git-bar/github/releases?name=o/r&page=1')
check(
  'releases: rows map tag, name, flags, author and links',
  releasesPage.ok === true
    && releasesPage.page === 1
    && releasesPage.releases.length === 2
    && releasesPage.hasMore === false
    && releasesPage.releases[0].tagName === 'v2.0.0'
    && releasesPage.releases[0].name === 'Two point oh'
    && releasesPage.releases[0].body === '## Notes\n\n- added releases'
    && releasesPage.releases[0].prerelease === true
    && releasesPage.releases[0].draft === false
    && releasesPage.releases[0].author === 'octo'
    && releasesPage.releases[0].htmlUrl === 'https://github.com/o/r/releases/tag/v2.0.0'
    && releasesPage.releases[1].name === 'v1.9.0'
    && releasesPage.releases[1].draft === true
    && releasesPage.releases[1].publishedAt === '',
  JSON.stringify(releasesPage),
)
queued((url) => {
  check('releases: page two reaches GitHub', url === 'https://api.github.com/repos/o/r/releases?per_page=10&page=2', url)
  return json([])
})
const releasesPageTwo = await ask('/dsh-git-bar/github/releases?name=o/r&page=2')
check('releases: page two is mapped', releasesPageTwo.ok === true && releasesPageTwo.page === 2 && releasesPageTwo.releases.length === 0, JSON.stringify(releasesPageTwo))
const releasesBad = await ask('/dsh-git-bar/github/releases?name=' + encodeURIComponent('../x'))
check('releases: dot-segment repo names are rejected', releasesBad.ok === false && releasesBad.reason === 'bad-repo', JSON.stringify(releasesBad))
// ── repo star ────────────────────────────────────────────────────────────
queued((url, init) => {
  check('star: PUT adds the star for that repository', url === 'https://api.github.com/user/starred/o/r' && init.method === 'PUT', url + ' ' + init.method)
  return new Response(null, { status: 204 })
})
const starred = await ask('/dsh-git-bar/github/star', 'POST', { name: 'o/r', star: true })
check('star: adding reports starred', starred.ok === true && starred.starred === true, JSON.stringify(starred))
queued((url, init) => {
  check('star: DELETE removes the star', url === 'https://api.github.com/user/starred/o/r' && init.method === 'DELETE', url + ' ' + init.method)
  return new Response(null, { status: 204 })
})
const unstarred = await ask('/dsh-git-bar/github/star', 'POST', { name: 'o/r', star: false })
check('star: removing reports unstarred', unstarred.ok === true && unstarred.starred === false, JSON.stringify(unstarred))
const starBadRepo = await ask('/dsh-git-bar/github/star', 'POST', { name: 'bad name' })
check('star: invalid repo is rejected', starBadRepo.ok === false && starBadRepo.reason === 'bad-repo', JSON.stringify(starBadRepo))
queued(() => json({ message: 'Not Found' }, { status: 404 }))
const starMissing = await ask('/dsh-git-bar/github/star', 'POST', { name: 'o/nope', star: true })
check('star: 404 maps to bad-repo', starMissing.ok === false && starMissing.reason === 'bad-repo', JSON.stringify(starMissing))

// ── repo fork ────────────────────────────────────────────────────────────
queued((url, init) => {
  check('fork: posts to the forks endpoint', url === 'https://api.github.com/repos/o/r/forks' && init.method === 'POST', url + ' ' + init.method)
  return json({ full_name: 'me/r', html_url: 'https://github.com/me/r' }, { status: 202 })
})
const forked = await ask('/dsh-git-bar/github/fork', 'POST', { name: 'o/r' })
check('fork: the new repository is mapped', forked.ok === true && forked.fork.fullName === 'me/r' && forked.fork.htmlUrl === 'https://github.com/me/r', JSON.stringify(forked))
queued(() => json({ message: 'already exists' }, { status: 422 }))
const forkRejected = await ask('/dsh-git-bar/github/fork', 'POST', { name: 'o/r' })
check('fork: 422 maps to fork-rejected', forkRejected.ok === false && forkRejected.reason === 'fork-rejected', JSON.stringify(forkRejected))
const forkBad = await ask('/dsh-git-bar/github/fork', 'POST', { name: 'nope' })
check('fork: invalid repository is rejected', forkBad.ok === false && forkBad.reason === 'bad-repo', JSON.stringify(forkBad))

// ── code search ──────────────────────────────────────────────────────────
queued((url) => {
  check(
    'search: scopes the query to the repository',
    url.startsWith('https://api.github.com/search/code?q=repo%3Ao%2Fr%20needle') && url.includes('per_page=20') && url.includes('page=1'),
    url,
  )
  return json({
    total_count: 2,
    incomplete_results: false,
    items: [
      {
        path: 'src/a.js',
        name: 'a.js',
        html_url: 'https://github.com/o/r/blob/main/src/a.js',
        repository: { full_name: 'o/r' },
        text_matches: [{ fragment: 'const needle = 1' }],
      },
      { path: '', name: '', html_url: '', repository: { full_name: 'o/r' } },
    ],
  })
})
const search = await ask('/dsh-git-bar/github/search?name=o/r&q=needle&page=1')
check(
  'search: results are mapped and empty rows dropped',
  search.ok === true && search.totalCount === 2 && search.items.length === 1 && search.items[0].path === 'src/a.js'
    && search.items[0].fragments[0] === 'const needle = 1',
  JSON.stringify(search),
)
const searchEmpty = await ask('/dsh-git-bar/github/search?name=o/r&q=')
check('search: empty query is rejected', searchEmpty.ok === false && searchEmpty.reason === 'missing-query', JSON.stringify(searchEmpty))
const searchLong = await ask('/dsh-git-bar/github/search?name=o/r&q=' + 'x'.repeat(300))
check('search: oversized query is rejected', searchLong.ok === false && searchLong.reason === 'query-too-long', JSON.stringify(searchLong))
queued(() => json({ message: 'Validation Failed' }, { status: 422 }))
const searchBad = await ask('/dsh-git-bar/github/search?name=o/r&q=%3A')
check('search: 422 maps to bad-query', searchBad.ok === false && searchBad.reason === 'bad-query', JSON.stringify(searchBad))
queued(() => json({ message: 'rate limited' }, { status: 403 }))
const searchLimited = await ask('/dsh-git-bar/github/search?name=o/r&q=x')
check('search: 403 maps to rate-limit', searchLimited.ok === false && searchLimited.reason === 'rate-limit', JSON.stringify(searchLimited))

// ── PR comment ───────────────────────────────────────────────────────────
queued((url, init) => {
  check(
    'pr comment: posts to the issue comments endpoint with the body',
    url === 'https://api.github.com/repos/o/r/issues/9/comments' && init.method === 'POST' && JSON.parse(init.body).body === 'Looks good\n\n- a',
    url + ' ' + init.method + ' ' + init.body,
  )
  return json(
    {
      id: 4242,
      user: { login: 'octo' },
      body: 'Looks good\n\n- a',
      created_at: '2026-01-02T00:00:00Z',
      html_url: 'https://github.com/o/r/pull/9#issuecomment-4242',
    },
    { status: 201 },
  )
})
const postedComment = await ask('/dsh-git-bar/github/pr/comment', 'POST', { name: 'o/r', number: 9, body: '  Looks good\n\n- a  ' })
check(
  'pr comment: created comment is mapped for the client',
  postedComment.ok === true
    && postedComment.number === 9
    && postedComment.comment.id === 4242
    && postedComment.comment.author === 'octo'
    && postedComment.comment.htmlUrl === 'https://github.com/o/r/pull/9#issuecomment-4242',
  JSON.stringify(postedComment),
)
const emptyComment = await ask('/dsh-git-bar/github/pr/comment', 'POST', { name: 'o/r', number: 9, body: '   ' })
check('pr comment: blank body is rejected before any fetch', emptyComment.ok === false && emptyComment.reason === 'bad-message', JSON.stringify(emptyComment))
const longComment = await ask('/dsh-git-bar/github/pr/comment', 'POST', { name: 'o/r', number: 9, body: 'x'.repeat(20001) })
check('pr comment: oversized body is rejected', longComment.ok === false && longComment.reason === 'body-too-long', JSON.stringify(longComment))
const badNumberComment = await ask('/dsh-git-bar/github/pr/comment', 'POST', { name: 'o/r', number: 'x', body: 'hi' })
check('pr comment: non-numeric PR number is rejected', badNumberComment.ok === false && badNumberComment.reason === 'bad-number', JSON.stringify(badNumberComment))
queued(() => json({ message: 'Not Found' }, { status: 404 }))
const missingPrComment = await ask('/dsh-git-bar/github/pr/comment', 'POST', { name: 'o/r', number: 77, body: 'hi' })
check('pr comment: missing PR maps to pr-not-found', missingPrComment.ok === false && missingPrComment.reason === 'pr-not-found', JSON.stringify(missingPrComment))
// ── Issue create / comment ───────────────────────────────────────────────
queued((url, init) => {
  const payload = JSON.parse(init.body)
  check(
    'issue create: posts title and body to the issues endpoint',
    url === 'https://api.github.com/repos/o/r/issues' && init.method === 'POST' && payload.title === 'Bug: x' && payload.body === 'Steps\n1. a',
    url + ' ' + init.body,
  )
  return json({ number: 12, title: 'Bug: x', state: 'open', created_at: '2026-01-02T02:00:00Z', html_url: 'https://github.com/o/r/issues/12' }, { status: 201 })
})
const createdIssue = await ask('/dsh-git-bar/github/issue/create', 'POST', { name: 'o/r', title: '  Bug: x  ', body: ' Steps\n1. a ' })
check(
  'issue create: created issue is mapped',
  createdIssue.ok === true && createdIssue.issue.number === 12 && createdIssue.issue.htmlUrl === 'https://github.com/o/r/issues/12',
  JSON.stringify(createdIssue),
)
const issueNoTitle = await ask('/dsh-git-bar/github/issue/create', 'POST', { name: 'o/r', title: '   ' })
check('issue create: blank title is rejected', issueNoTitle.ok === false && issueNoTitle.reason === 'bad-title', JSON.stringify(issueNoTitle))
const issueLongTitle = await ask('/dsh-git-bar/github/issue/create', 'POST', { name: 'o/r', title: 'x'.repeat(257) })
check('issue create: oversized title is rejected', issueLongTitle.ok === false && issueLongTitle.reason === 'title-too-long', JSON.stringify(issueLongTitle))
queued((url, init) => {
  check(
    'issue comment: posts to the issue comments endpoint',
    url === 'https://api.github.com/repos/o/r/issues/12/comments' && init.method === 'POST' && JSON.parse(init.body).body === 'thanks',
    url + ' ' + init.body,
  )
  return json({ id: 91, user: { login: 'octo' }, body: 'thanks', created_at: '', html_url: '' }, { status: 201 })
})
const issueComment = await ask('/dsh-git-bar/github/issue/comment', 'POST', { name: 'o/r', number: 12, body: 'thanks' })
check('issue comment: succeeds through the shared comment handler', issueComment.ok === true && issueComment.comment.id === 91, JSON.stringify(issueComment))
queued(() => json({ message: 'Not Found' }, { status: 404 }))
const issueCommentMissing = await ask('/dsh-git-bar/github/issue/comment', 'POST', { name: 'o/r', number: 404, body: 'hi' })
check('issue comment: missing issue maps to issue-not-found', issueCommentMissing.ok === false && issueCommentMissing.reason === 'issue-not-found', JSON.stringify(issueCommentMissing))
const issueCommentEmpty = await ask('/dsh-git-bar/github/issue/comment', 'POST', { name: 'o/r', number: 12, body: '' })
check('issue comment: blank body is rejected', issueCommentEmpty.ok === false && issueCommentEmpty.reason === 'bad-message', JSON.stringify(issueCommentEmpty))

// ── PR review ────────────────────────────────────────────────────────────
queued((url, init) => {
  check(
    'pr review: approve posts the review event',
    url === 'https://api.github.com/repos/o/r/pulls/9/reviews' && init.method === 'POST' && JSON.parse(init.body).event === 'APPROVE',
    url + ' ' + init.method + ' ' + init.body,
  )
  return json({ id: 77, state: 'APPROVED', user: { login: 'octo' }, submitted_at: '2026-01-02T01:00:00Z', html_url: 'https://github.com/o/r/pull/9#pullrequestreview-77' }, { status: 201 })
})
const approved = await ask('/dsh-git-bar/github/pr/review', 'POST', { name: 'o/r', number: 9, event: 'approve' })
check(
  'pr review: approve maps the created review',
  approved.ok === true && approved.review.id === 77 && approved.review.state === 'APPROVED' && approved.review.author === 'octo',
  JSON.stringify(approved),
)
queued((url, init) => {
  const payload = JSON.parse(init.body)
  check(
    'pr review: request-changes carries the reason',
    url === 'https://api.github.com/repos/o/r/pulls/9/reviews' && payload.event === 'REQUEST_CHANGES' && payload.body === 'Please add tests',
    url + ' ' + init.body,
  )
  return json({ id: 78, state: 'CHANGES_REQUESTED', user: { login: 'octo' }, submitted_at: '', html_url: '' }, { status: 200 })
})
const requested = await ask('/dsh-git-bar/github/pr/review', 'POST', { name: 'o/r', number: 9, event: 'REQUEST_CHANGES', body: '  Please add tests  ' })
check('pr review: request-changes succeeds', requested.ok === true && requested.review.state === 'CHANGES_REQUESTED', JSON.stringify(requested))
const reviewNoBody = await ask('/dsh-git-bar/github/pr/review', 'POST', { name: 'o/r', number: 9, event: 'REQUEST_CHANGES' })
check('pr review: request-changes without a reason is rejected locally', reviewNoBody.ok === false && reviewNoBody.reason === 'bad-message', JSON.stringify(reviewNoBody))
const reviewBadEvent = await ask('/dsh-git-bar/github/pr/review', 'POST', { name: 'o/r', number: 9, event: 'PENDING' })
check('pr review: unknown events are rejected', reviewBadEvent.ok === false && reviewBadEvent.reason === 'bad-event', JSON.stringify(reviewBadEvent))
queued(() => json({ message: 'Unprocessable Entity' }, { status: 422 }))
const reviewRejected = await ask('/dsh-git-bar/github/pr/review', 'POST', { name: 'o/r', number: 9, event: 'APPROVE' })
check('pr review: 422 maps to review-rejected', reviewRejected.ok === false && reviewRejected.reason === 'review-rejected', JSON.stringify(reviewRejected))
const reviewGet = await ask('/dsh-git-bar/github/pr/review', 'GET')
check('pr review: GET is rejected', reviewGet.ok === false && reviewGet.reason === 'method-not-allowed', JSON.stringify(reviewGet))

queued(() => json({ message: 'Gone' }, { status: 410 }))
const issuesDisabled = await ask('/dsh-git-bar/github/issue/create', 'POST', { name: 'o/r', title: 't' })
check('issue create: disabled issues map to issues-disabled', issuesDisabled.ok === false && issuesDisabled.reason === 'issues-disabled', JSON.stringify(issuesDisabled))

const putComment = await ask('/dsh-git-bar/github/pr/comment', 'PUT')
check('pr comment: non-POST method is rejected', putComment.ok === false && putComment.reason === 'method-not-allowed', JSON.stringify(putComment))

const releasesPut = await ask('/dsh-git-bar/github/releases?name=o/r', 'PUT')
check('releases: non-GET/HEAD methods are rejected without a GitHub fetch', releasesPut.ok === false && releasesPut.reason === 'method-not-allowed', JSON.stringify(releasesPut))
const statusPut = await ask('/dsh-git-bar/github/status', 'PUT')
check('security: github status route only accepts GET/HEAD', statusPut.ok === false && statusPut.reason === 'method-not-allowed', JSON.stringify(statusPut))
const statusGet = await ask('/dsh-git-bar/github/status', 'GET')
check('security: github status GET still answers', statusGet.ok === true, JSON.stringify(statusGet))

// ── signed out ───────────────────────────────────────────────────────────
rmSync(join(dataDir, 'github-token.json'), { force: true })
const signedOut = await ask('/dsh-git-bar/github/pulls?name=o/r')
check('pulls: signed-out request reports not-signed-in', signedOut.ok === false && signedOut.reason === 'not-signed-in', JSON.stringify(signedOut))

globalThis.fetch = realFetch
rmSync(dataDir, { recursive: true, force: true })
console.log(JSON.stringify(results, null, 2))
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

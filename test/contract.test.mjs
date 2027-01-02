process.env.DSH_GIT_BAR_DISABLE_ROUTE_CACHE = '1'
process.env.DSH_GIT_BAR_MCP = 'off'
// Strip a half-populated GIT_CONFIG_* environment (the desktop process can export GIT_CONFIG_COUNT
// without the matching keys, which breaks every git child).
for (const key of Object.keys(process.env)) {
  if (key === 'GIT_CONFIG_COUNT' || /^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(key)) delete process.env[key]
}

// Contract checks for the two plugin halves: the DSH client-loader shape, the
// "no persistence of secrets" rule, the route prefix rule and the manifest.
// These are static assertions over the shipped files; they catch the mistakes
// that no runtime test can (a bundled import, a trailing route slash, ...).
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const repo = join(here, '..')
const read = (name) => readFileSync(join(repo, name), 'utf8')

const results = []
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail: detail === undefined ? '' : String(detail) })

const client = read('client.js')
const host = read('index.js')
const pkg = JSON.parse(read('package.json'))
const zh = JSON.parse(read('locale/zh.json'))
const en = JSON.parse(read('locale/en.json'))
const readme = read('README.md')
const changelog = read('CHANGELOG.md')

// ── client half: loader shape and constraints ────────────────────────────
check('client: loads through the module loader', /window\.__ModuleLoader__\.load\(\{/.test(client), 'missing loader call')
check('client: id equals the package name', new RegExp(`id:\\s*'${pkg.name}'`).test(client), 'id mismatch')
check('client: no ES module statements', !/^\s*(?:import|export)\s/m.test(client), 'found import/export')
const requires = [...client.matchAll(/require\(\s*'([^']+)'\s*\)/g)].map((match) => match[1])
check('client: only requires react', requires.length > 0 && requires.every((name) => name === 'react'), requires.join(', '))
check('client: never touches document.body', !/document\.body/.test(client), 'found document.body')
check('client: never persists credentials', !/localStorage|sessionStorage|indexedDB/.test(client), 'found web storage')
check('client: no raw HTML injection', !/dangerouslySetInnerHTML/.test(client), 'found dangerouslySetInnerHTML')
check('client: renders its own <style>', /createElement\('style'|\bh\(\s*'style'/.test(client), 'no style element')
check('client: respects reduced motion', /prefers-reduced-motion/.test(client), 'missing media query')

const classLiterals = [...client.matchAll(/className:\s*'([^']+)'/g)].map((match) => match[1])
const unprefixed = classLiterals.filter((value) => !value.trim().startsWith('gitbar-'))
check(
  'client: every literal class is gitbar-prefixed',
  classLiterals.length > 50 && unprefixed.length === 0,
  `${classLiterals.length} literals, offenders: ${unprefixed.slice(0, 5).join(' | ')}`,
)

// GitHub's language colours are brand data, not theme colours: the single map
// that carries them is allowed to use hex literals, everything else must use
// theme tokens.
const languageColorMap = client.match(/var GITHUB_LANGUAGE_COLORS = \{[\s\S]*?\n {4}\}/)
const clientWithoutLanguageColors = languageColorMap === null ? client : client.replace(languageColorMap[0], '')
const hexColors = [...clientWithoutLanguageColors.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((match) => match[0])
check('client: colours come from theme tokens', hexColors.length <= 8, `${hexColors.length} hex literals: ${[...new Set(hexColors)].join(', ')}`)
check('client: uses dsw theme tokens', (client.match(/--dsw-alias-/g) || []).length > 100, 'too few token references')

// ── host half: route family, no shell, real exports ──────────────────────
check('host: exports apply', /export function apply\s*\(/.test(host), 'missing apply')
check('host: waits for webServer', /export const inject = \['webServer'\]/.test(host), 'missing inject list')
check(
  'host: webServer route declares auth required (DSH route admission)',
  /auth:\s*'required'/.test(host.slice(host.indexOf('webServer.register'), host.indexOf('webServer.register') + 400)),
  'webServer auth required missing',
)
check('manifest: engines.dsh targets the running DSH 0.4 line', /^\^0\.4\.0-rc\.1$/.test(String(pkg.engines && pkg.engines.dsh)), JSON.stringify(pkg.engines))
check('host: prefix has no trailing slash', /const PREFIX = '\/dsh-git-bar'\r?\n/.test(host), 'prefix must be /dsh-git-bar without trailing slash')
check('host: registers a prefix route', /kind:\s*'prefix'/.test(host), 'missing prefix registration')
check('host: imports execFile and spawn only', /import \{ execFile, spawn \} from 'node:child_process'/.test(host), 'unexpected child_process import')
check('host: never enables a shell', !/shell:\s*true/.test(host) && !/\bexecSync\(/.test(host), 'found shell execution')
check('host: all git arguments are fixed argv', !/git\([^)]*`[^`]*\$\{[^}]*\}`[^)]*\)\s*,\s*\['/.test(host), 'suspicious interpolation')
for (const route of ['state', 'diff', 'branches', 'switch', 'graph', 'commit', 'commit-diff', 'auto-commit', 'push', 'health']) {
  check(`host: route "${route}" exists`, new RegExp(`action === '${route}'`).test(host), 'route missing')
}
for (const route of ['worktrees', 'worktree/add', 'worktree/remove', 'worktree/prune']) {
  check(`host: worktree route "${route}" exists`, new RegExp(`action === '${route}'`).test(host), 'route missing')
}
check(
  'host: worktree list reports the official service',
  /official: worktreeServiceAvailable\(ctx\)/.test(host),
  'official flag missing',
)

// ── GitHub half: routes, identity, no secret in argv or patch ────────────
for (const step of ['status', 'login', 'logout', 'device/start', 'device/poll', 'repos', 'clone', 'config', 'gh']) {
  check(`host: github "${step}" handled`, new RegExp(`step === '${step}'`).test(host), 'missing branch')
}
check('host: identity args derive from the account', /export function githubIdentityArgs/.test(host), 'missing identity helper')
check(
  'host: token push reuses the askpass helper',
  /createAskpass\(\{ username: 'x-access-token', password: (?:grant\.token|access\.token|token) \}\)/.test(host),
  'token not routed through askpass',
)
check('host: ssh remotes are rewritten per push', /url\.https:\/\/github\.com\/\.insteadOf=git@github\.com:/.test(host), 'missing insteadOf rewrite')
check(
  'host: token never embedded in a remote URL',
  !/https:\/\/[^'"\s`]*\$\{token\}/.test(host) && !/https:\/\/x-access-token:/.test(host),
  'token in a URL',
)
check('host: token reaches git through the askpass env', /GIT_ASKPASS: helper\.path/.test(host) && /SSH_ASKPASS_REQUIRE: 'force'/.test(host), 'env delivery missing')
check('host: grant prefers the credential store', /kind: 'grant', payload/.test(host) && /readRecord\(GITHUB_TOKEN_KEY\)/.test(host), 'credential seam unused')
// Writing the token into the Harness-home `.env` aborts Harness startup (it only
// accepts that field from the process environment), so the plugin may only
// remove a leftover line, never add one.
check(
  'host: never writes the boot-critical Harness .env',
  !/writeGithubEnvToken/.test(host) &&
    !/GITHUB_MCP_ENV\}=\$\{token\}/.test(host) &&
    !/kept\.push\(`\$\{GITHUB_MCP_ENV\}/.test(host) &&
    /cleanupGithubEnvToken/.test(host),
  'env writer present',
)
check('host: git children get a sanitised config env', /sanitizeGitEnv/.test(host), 'git env not sanitised')
// The GitHub CLI bridge hands the token to `gh auth login --with-token` on
// stdin; it must never appear in argv, a URL, or an inherited environment.
check(
  'host: gh bridge feeds the token over stdin',
  /'--with-token'/.test(host) && /`\$\{access\.token\}\\n`/.test(host),
  'token delivery missing',
)
check(
  'host: gh bridge strips inherited tokens',
  /GITHUB_CLI_SECRET_ENV = \['GH_TOKEN', 'GITHUB_TOKEN'/.test(host) && /delete env\[key\]/.test(host),
  'inherited token not scrubbed',
)
check(
  'host: gh bridge never puts the token in argv',
  !/\['auth', 'login'[^\]]*access\.token/.test(host),
  'token in argv',
)
check('client: device flow is rate limited by the host', /device\/poll/.test(client) && /slow-down/.test(client), 'poll handling missing')
check('client: PAT leaves the input after login', /setPat\(''\)/.test(client), 'token kept in state')
check('client: clone opens a real workspace', /workspaces[\s\S]{0,200}?create\(\{ path/.test(client) && /openWorkspace\(/.test(client), 'workspace wiring missing')

// Single slots belong to the shipped UI. A second registration shadows the
// shipped entry or makes it fail to activate, and one failed web-boot entry
// takes every plugin down with it (the v1.4.6 incident), so the client must
// stay on list slots only.
for (const owned of ['conversation.hero.workspace', 'sidebar.workspaces', 'main.conversation']) {
  check(`client: never registers into "${owned}"`, !client.includes(owned), 'single slot referenced')
}
// The panel lives in a non-modal <dialog>: the top layer escapes transformed
// ancestors while the page stays interactive.
check(
  'client: clone panel uses a non-modal native dialog',
  /h\(\s*'dialog'/.test(client) && /\.show\(\)/.test(client) && !/showModal/.test(client) && /pointerdown/.test(client),
  'dialog host missing',
)
check('client: clone entry lives in a list slot', /conversation\.hero\.options/.test(client), 'hero registration missing')
// rectRootEditor is a module-scope renderer that takes the translator first;
// a missing `t` made the root editor unrenderable when the user clicked 修改.
check('client: clone root editor receives the translator', /rectRootEditor\(t, rootEdit/.test(client), 'root editor call signature drifted')

// The suggestion line rides the composer's own layout. A viewport-fixed line
// (coordinates refreshed only on resize) fell behind the growing draft, so it
// stayed put — or moved a beat late — whenever the input shape changed.
check(
  'client: suggestion line is layout-anchored, not viewport-fixed',
  !/\.gitbar-suggest-wrap\s*\{[^}]*position:\s*fixed/.test(client) &&
    /\[class\*="heroWorkspaceRow"\]\{position:relative/.test(client) &&
    /\[class\*="heroWorkspaceRow"\] \.gitbar-suggest-wrap\{position:absolute/.test(client),
  'fixed or unanchored suggestion line',
)
check(
  'client: suggestion line never measures the viewport',
  !/heroWorkspaceRow[\s\S]{0,200}?getBoundingClientRect/.test(client) &&
    !/rect\.top - height - 10/.test(client),
  'viewport measurement left behind',
)

// One suggestion per Session: the line is a hint, not a carousel. A timer that
// swapped suggestions while the user was reading it is the "多条建议滚动展出"
// behaviour this guard keeps out.
check(
  'client: suggestion line never rotates its list',
  !/Math\.random\(\) < 0\.65/.test(client) && !/refreshAfterMs/.test(client),
  'rotation timer present',
)
check(
  'client: suggestion list is bound to the current Session',
  /dataSession !== sessionId/.test(client) && /showSuggestion\(null\)/.test(client),
  'session gate missing',
)

// Worktrees: the capsule view is shared by both entries, and the create form
// only exists when DSH's own worktree service is absent (light vs full mode).
check(
  'client: worktree manager view exists',
  /function WorktreeView/.test(client) && /mode === 'worktrees'/.test(client),
  'worktree view missing',
)
check('client: worktree hero entry is registered', /ENTRY_ID \+ ':worktrees'/.test(client), 'hero worktree entry missing')
check(
  'client: worktree creation is gated on the official service',
  /official = Boolean\(data && data\.official === true\)/.test(client) && /createOpen && !official/.test(client),
  'light/full gate missing',
)
// The hero row mirrors the official option: a worktree checkbox left of the
// clone entry, whose first-message request is created before the turn starts.
check(
  'client: hero worktree entry sits left of the clone entry',
  /id: ENTRY_ID \+ ':worktrees', order: 8/.test(client),
  'hero worktree order missing',
)
check(
  'client: hero worktree checkbox requests the first-message worktree',
  /WORKTREE_REQUEST_URL/.test(client) && /WORKTREE_CANCEL_URL/.test(client) && /info\.official === true\) return null/.test(client),
  'checkbox request or light-mode hiding missing',
)
check('host: worktree list reports the current branch', /currentBranch,/.test(host), 'currentBranch missing')
check(
  'host: first-message worktree routes exist',
  /action === 'worktree\/request'/.test(host) && /action === 'worktree\/cancel'/.test(host),
  'request/cancel routes missing',
)
check(
  'host: first-message worktree hooks are installed',
  /installWorktreeHooks\(ctx\)/.test(host) && /ctx\.on\('agent\/inbox\/inserted'/.test(host) && /ctx\.on\('agent\/pre-step'/.test(host),
  'agent hooks missing',
)
check('host: worktree continue route exists', /action === 'worktree\/continue'/.test(host), 'continue route missing')
check('host: worktree enter route exists', /action === 'worktree\/enter'/.test(host), 'enter route missing')
check(
  'host: worktree create and restore routes exist',
  /action === 'worktree\/create'/.test(host) && /action === 'worktree\/restore'/.test(host),
  'create/restore routes missing',
)
check(
  'host: archive cleanup hook uses the DSH 0.4 session-archived event',
  /ctx\.on\('workspace\/session-archived'/.test(host)
    && /cleanupArchivedWorktree/.test(host)
    && /request && typeof request === 'object' \? request\.sessionId : request/.test(host),
  'archive cleanup hook missing or stale',
)
check(
  'client: composer dock shows worktree progress',
  /conversation\.input\.dock/.test(client) && /function WorktreeProgressBar/.test(client) && /WORKTREE_CREATE_URL/.test(client),
  'progress dock missing',
)
check(
  'client: worktree rows offer restore for missing checkouts',
  /WORKTREE_RESTORE_URL/.test(client) && /row\.exists === false/.test(client),
  'restore action missing',
)
const dailyRoutes = [
  'branch/create', 'branch/delete', 'branch/rename',
  'stashes', 'stash/push', 'stash/apply', 'stash/drop',
  'tags', 'tag/create', 'cherry-pick', 'revert',
]
const missingDaily = dailyRoutes.filter((route) => !new RegExp(`action === '${route}'`).test(host))
check('host: daily Git routes exist', missingDaily.length === 0, missingDaily.join(', '))
check(
  'client: stash view is registered',
  /function StashView/.test(client) && /mode === 'stash'/.test(client) && /STASHES_URL/.test(client),
  'stash view missing',
)
check(
  'client: branch management UI exists',
  /BRANCH_CREATE_URL/.test(client) && /branchCreateSwitch/.test(client) && /BRANCH_DELETE_URL/.test(client),
  'branch management UI missing',
)
check(
  'client: commit detail offers cherry-pick and revert',
  /CHERRY_PICK_URL/.test(client) && /REVERT_URL/.test(client) && /replay\('cherry-pick'\)/.test(client) && /replay\('revert'\)/.test(client),
  'commit replay actions missing',
)
check(
  'client: branch panel lists and creates tags',
  /TAG_CREATE_URL/.test(client) && /function createTag/.test(client) && /gitbar-taglist/.test(client),
  'tag UI missing',
)
check(
  'client: commit panel offers push options',
  /pushFollowTags/.test(client) && /pushForceWithLease/.test(client) && /forceWithLease/.test(client),
  'push options missing',
)
check(
  'host: branch switch offers a stash-or-direct choice',
  /mode === 'ask'/.test(host) && /reason: 'dirty'/.test(host) && /'stash', 'push'/.test(host),
  'switch stash guard missing',
)
check(
  'host: auto-commit can commit only the index',
  /stagedOnly === true/.test(host) && /nothing-staged/.test(host),
  'staged-only commit missing',
)
check(
  'client: dirty switch prompt is rendered',
  /switchDirtyTitle/.test(client) && /switchStashFirst/.test(client) && /switchDirect/.test(client),
  'dirty prompt missing',
)
check(
  'client: commit panel offers staged-only mode',
  /commitStagedOnly/.test(client) && /countsStaged/.test(client),
  'staged-only UI missing',
)
check(
  'host: create-branch-and-switch guards a dirty tree',
  /mode === 'ask'/.test(host) && /dsh: switch to \$\{name\}/.test(host),
  'create+switch dirty guard missing',
)
check(
  'client: graph and create-branch reuse the dirty prompt',
  /dirtySwitch/.test(client) && /gitbar-graph-dirty/.test(client) && /createBranch\(true, mode, prompt\.branch\)/.test(client),
  'graph/create dirty prompt missing',
)
check(
  'host: route registration cannot break plugin load',
  /host routes are unavailable/.test(host) && /route conflict/.test(host),
  'route registration guard missing',
)
check(
  'client: worktree progress polling backs off when idle',
  /idle > 60000/.test(client) && /idle > 300000/.test(client) && /document\.hidden === true/.test(client) && /clearTimeout\(timerRef\.current\)/.test(client),
  'adaptive polling missing',
)
check(
  'host: old worktrees can be backfilled by branch prefix',
  /export async function backfillWorktrees/.test(host) && /worktree\/backfill/.test(host) && /backfilled/.test(host),
  'backfill missing',
)
check(
  'client: tags accept a message and worktrees offer backfill',
  /tagMessagePlaceholder/.test(client) && /WORKTREE_BACKFILL_URL/.test(client) && /backfillWorktrees/.test(client),
  'tag message/backfill UI missing',
)
check(
  'client: requests carry a watchdog',
  /reason: 'timeout'/.test(client) && /timeoutMs/.test(client),
  'request timeout missing',
)
check(
  'host: a route cannot answer twice',
  /res\.headersSent/.test(host),
  'double-send guard missing',
)
check(
  'host: the suggestion cache stays bounded',
  /function rememberSuggestion/.test(host) && /suggestionCache\.size > 200/.test(host),
  'suggestion cache cap missing',
)
check(
  'host: worktree existence is checked in parallel',
  /Promise\.all\(entries\.map\(async \(row\)/.test(host),
  'parallel worktree stat missing',
)
check(
  'client: worktree rows switch between checkouts',
  /WORKTREE_CONTINUE_URL/.test(client)
    && /WORKTREE_ENTER_URL/.test(client)
    && /row\.current !== true/.test(client)
    && /enterWorktree/.test(client)
    && /continueInProject/.test(client),
  'checkout switch actions missing',
)
check(
  'client: graph retries a transient failure once',
  /retryOnceRef/.test(client) && /retryTimerRef\.current = null/.test(client) && /gitbar-graph-reason/.test(client),
  'graph retry/reason missing',
)
check(
  'client: graph falls back to the last capsule session id',
  /var sessionId = toText\(safe\.sessionId\) \|\| lastCapsuleSessionId/.test(client),
  'graph session fallback missing',
)
// GraphTable is a child component: it must receive the dirty prompt through
// props rather than seeing GraphView's local state (a scope slip that once
// produced "dirtySwitch is not defined" at render time).
const graphTableSource = client.slice(client.indexOf('function GraphTable'), client.indexOf('function GraphView'))
check(
  'client: GraphTable never reads GraphView-local state',
  graphTableSource.length > 0 && !/dirtySwitch/.test(graphTableSource) && !/setDirtySwitch/.test(graphTableSource),
  'dirtySwitch leaked into GraphTable',
)
check(
  'client: GraphView passes the dirty prompt to GraphTable',
  /props\.dirtyNode/.test(graphTableSource) && /dirtyNode: dirtyNode/.test(client) && /function resolveDirtySwitch/.test(client),
  'dirty prompt wiring missing',
)
check(
  'client: automatic stash needs a second confirmation',
  /stashConfirmAction/.test(client) && /stashConfirmTitle/.test(client) && /confirmStash: true/.test(client),
  'stash confirmation missing',
)
check(
  'host: stash mode requires the confirmation flag',
  /reason: 'confirm-required'/.test(host) && /confirmStash !== true/.test(host),
  'host stash confirmation missing',
)
check(
  'host: hot read routes use the short cache',
  /function cachedRoute/.test(host) && /ROUTE_CACHE_TTL_MS/.test(host) && /routeCacheEpoch/.test(host),
  'route cache missing',
)
check(
  'client: identical GETs are coalesced',
  /function requestJsonShared/.test(client)
    && /requestJsonShared\(withQuery\(STATE_URL/.test(client)
    && /requestJsonShared\(withQuery\(GRAPH_URL/.test(client)
    && /requestJsonShared\(\s*withQuery\(WORKTREES_URL/.test(client),
  'request coalescing missing',
)
check(
  'client: the graph SVG is memoized',
  /useMemo\(function \(\) \{\s*return graphGeometry\(commits\)/.test(client)
    && /MemoGraphCanvas/.test(client)
    && /React\.memo/.test(client),
  'graph memoization missing',
)
check(
  'cache: explicit refreshes bypass the snapshot',
  /fresh = url\.searchParams\.get\('fresh'\) === '1'/.test(host) && /pairs\.push\(\{ key: 'fresh', value: '1' \}\)/.test(client),
  'fresh bypass missing',
)
check(
  'client: confirm-required has a readable fallback',
  /stashConfirmRequired/.test(client) && /confirm-required/.test(client),
  'confirm-required label missing',
)
check(
  'host: pull-request routes exist with validation',
  /async function githubPulls/.test(host)
    && /async function githubPrCreate/.test(host)
    && /async function githubPrMerge/.test(host)
    && /step === 'pulls'/.test(host)
    && /step === 'pr\/create'/.test(host)
    && /step === 'pr\/merge'/.test(host),
  'pull request host routes missing',
)
check(
  'client: repo detail can list, create, and merge pull requests',
  /GITHUB_BASE \+ '\/pulls'/.test(client)
    && /GITHUB_BASE \+ '\/pr\/create'/.test(client)
    && /GITHUB_BASE \+ '\/pr\/merge'/.test(client)
    && /githubPrMergeConfirm/.test(client)
    && /githubPrDeleteBranch/.test(client),
  'pull request UI missing',
)
check(
  'host: pull requests can be closed and reopened',
  /async function githubPrSetState/.test(host) && /step === 'pr\/state'/.test(host),
  'PR state route missing',
)
check(
  'client: PR close/reopen and list cache exist',
  /GITHUB_BASE \+ '\/pr\/state'/.test(client)
    && /githubPrCloseConfirm/.test(client)
    && /githubPrReopenConfirm/.test(client)
    && /githubPrListCache/.test(client),
  'PR state UI or cache missing',
)
check(
  'client: new-PR typing is isolated in its own component',
  /function PrCreateForm\(/.test(client) && /h\(PrCreateForm, \{/.test(client),
  'PR form is not isolated',
)
check(
  'client: the whole PR section is isolated and paginated',
  /function RepoPullsSection\(/.test(client)
    && /h\(RepoPullsSection, \{/.test(client)
    && /githubPrLoadMore/.test(client)
    && /githubPrSearchPlaceholder/.test(client)
    && /GITHUB_BASE \+ '\/pr\/detail'/.test(client),
  'PR section isolation/pagination missing',
)
check(
  'host: PR detail, rate limit and payload limit are handled',
  /async function githubPrDetail/.test(host)
    && /step === 'pr\/detail'/.test(host)
    && /'rate-limit'/.test(host)
    && /reason: 'payload-too-large'/.test(host),
  'PR detail/rate payload handling missing',
)
check(
  'host: mutating requests check their origin',
  /function requestSameOrigin/.test(host) && /reason: 'bad-origin'/.test(host),
  'same-origin guard missing',
)
check(
  'host: oversized Content-Length and dot-segment paths are rejected',
  /declaredLength > 512 \* 1024/.test(host)
    && /function githubContentSegments/.test(host)
    && /githubContentSegments\(dir\)/.test(host)
    && /githubContentSegments\(filePath\)/.test(host),
  'transport/path guards missing',
)
check(
  'client: PR rows expose an inline detail view',
  /function togglePrDetail/.test(client) && /githubPrDetails/.test(client) && /gitbar-pr-bodytext/.test(client),
  'PR detail view missing',
)
check(
  'client: PR detail renders files and checks',
  /githubPrFilesTitle/.test(client) && /githubPrChecksTitle/.test(client) && /gitbar-pr-filelist/.test(client) && /githubPrDetailCache/.test(client),
  'PR files/checks detail missing',
)
check(
  'client: manual stash save asks for confirmation',
  /stashSaveConfirmAction/.test(client) && /setSaveConfirm\(true\)/.test(client) && /gitbar-stash-saveconfirm/.test(client),
  'stash save confirmation missing',
)
check(
  'client: PR file/check rows open GitHub',
  /function openLink/.test(client) && /openLink\(file\.blobUrl\)/.test(client) && /openLink\(run\.htmlUrl\)/.test(client),
  'PR detail links missing',
)
check(
  'client: repo detail dialog stays interactive above the shared pointer-events:none',
  /\.gitbar-repo-dialog\{pointer-events:auto\}/.test(client)
    && /pointerEvents: 'auto'/.test(client)
    && /\.gitbar-repo-body\{[^}]*flex:1 1 auto/.test(client),
  'repo detail dialog pointer-events fix missing',
)
check(
  'host: GitHub read routes use the short shared read cache',
  /function cachedGithubRead/.test(host) && /cachedGithubRead\('gh-repos\|'/.test(host) && /githubReadCache\.clear\(\)/.test(host),
  'GitHub read cache missing',
)
check(
  'client: repo detail error text maps rate limit and permission reasons',
  /detailError === 'rate-limit'/.test(client) && /detailError === 'forbidden'/.test(client),
  'repo detail error mapping missing',
)
check(
  'host+client: PR comments and reviews are read and shown',
  /async function githubPrComments/.test(host) && /step === 'pr\/comments'/.test(host) && /function loadPrComments/.test(client) && /githubPrCommentsTitle/.test(client),
  'PR comments feature missing',
)
check(
  'host+client: review load failures are reported',
  /reviewsError: reviewsResult\.ok/.test(host) && /reviewsError: toText\(result\.reviewsError\)/.test(client) && /githubPrReviewsLoadFail/.test(client),
  'review error reporting missing',
)
check(
  'client: graph scroll survives commit detail round-trips',
  /var graphScrollRef = useRef\(null\)/.test(client)
    && /var scrollRef = safe\.scrollRef && typeof safe\.scrollRef === 'object' \? safe\.scrollRef : ownScrollRef/.test(client)
    && /rememberScroll\(\)\n\s+if \(typeof props\.onOpenCommit === 'function'\) props\.onOpenCommit\(commit, 'graph'\)/.test(client)
    && /commitReturnViewRef\.current = fromMode === 'graph' \? \{ mode: 'graph' \} : LIST_VIEW/.test(client)
    && /payload\.ok !== true \|\| !payload\.data/.test(client)
    && /if \(viewMode === 'commit' && typeof onCommitBack === 'function'\)/.test(client),
  'graph scroll restoration missing',
)
check(
  'versioning: tag-triggered releases verify the git tag matches package.json',
  /GITHUB_REF_TYPE/.test(read('scripts/check-version.mjs'))
    && /refName !== 'v' \+ version/.test(read('scripts/check-version.mjs'))
    && /README\.md must link the strict versioning policy docs\/VERSIONING\.md/.test(read('scripts/check-version.mjs'))
    && readme.includes('docs/VERSIONING.md'),
  'tag/version guard missing',
)
check(
  'host: same-origin guard rejects null and non-http origins',
  /if \(origin === 'null'\) return false/.test(host)
    && /parsed\.protocol !== 'http:' && parsed\.protocol !== 'https:'/.test(host)
    && /if \(host === ''\) return false/.test(host),
  'same-origin guard still fails open',
)
check(
  'host: worktree creation is claimed before maintenance starts and early failures settle',
  /request\.creating = true\s*\n\s*let task/.test(host)
    && /request\.creating = true\s*\n\s*request\.failed = false/.test(host)
    && /the working-directory service is not mounted/.test(host)
    && /request\.failed = true\s*\n\s*request\.pending = false/.test(host),
  'worktree request race/pending guard missing',
)
check(
  'host: local terminal launch never interpolates the path into cmd.exe',
  /spawn\('cmd\.exe', \['\/c', 'start', '""', 'cmd\.exe'\], \{[\s\S]{0,120}cwd: target/.test(host)
    && !/cd \/d \$\{target\}/.test(host)
    && !/'cmd\.exe', '\/k', `title/.test(host),
  'local terminal command interpolation regression',
)
check(
  'host: apply never lets optional startup failures escape',
  /if \(!ctx \|\| typeof ctx !== 'object'\) return/.test(host)
    && /canMountMcp = false/.test(host)
    && /bootTimer = null/.test(host)
    && /try \{\n    webServer = ctx\.get\('webServer'\)/.test(host)
    && /if \(bootTimer !== null\) clearTimeout\(bootTimer\)\n    bootTimer = null/.test(host),
  'startup guards missing',
)
check(
  'host: worktree hooks install before optional HTTP route registration',
  (function () {
    const body = host.slice(host.indexOf('export function apply'))
    const hook = body.indexOf('installWorktreeHooks(ctx)')
    const route = body.indexOf("webServer = ctx.get('webServer')")
    return hook >= 0 && route >= 0 && hook < route
  })(),
  'worktree hooks depend on route registration order',
)
check(
  'host: github status route rejects non-GET/HEAD methods',
  /if \(step === 'status'\) \{\n\s+if \(req\.method !== 'GET' && req\.method !== 'HEAD'\) \{\n\s+send\(405, \{ ok: false, reason: 'method-not-allowed' \}\)\n\s+return\n\s+\}\n\s+send\(200, await githubStatus\(ctx\)\)/.test(host),
  'github status method guard missing',
)
check(
  'host: GitHub read steps only accept GET/HEAD (and POST where applicable)',
  /const githubReadSteps = new Set\(\[/.test(host)
    && /const githubReadMethod = req\.method === 'GET' \|\| req\.method === 'HEAD'/.test(host)
    && /if \(req\.method !== 'POST' && !\(githubReadMethod && githubReadSteps\.has\(step\)\)\)/.test(host),
  'GitHub read method guard missing',
)
check(
  'host: route cache coalesces only same-epoch in-flight reads',
  /if \(running && running\.epoch === epoch\) return running\.promise/.test(host)
    && /if \(routeInflight\.get\(key\) === entry\) routeInflight\.delete\(key\)/.test(host),
  'route cache epoch check missing',
)
check(
  'host: GitHub read cache coalesces concurrent identical reads',
  /const githubReadInflight = new Map\(\)/.test(host)
    && /if \(running && running\.epoch === epoch\) return running\.promise/.test(host)
    && /if \(githubReadInflight\.get\(key\) === entry\) githubReadInflight\.delete\(key\)/.test(host),
  'GitHub read single-flight missing',
)
check(
  'client: the render/interaction test suite is part of the package tests',
  (function () {
    const files = read('package.json')
    void files
    try {
      return read('test/client-render.test.mjs').length > 2000
    } catch {
      return false
    }
  })(),
  'client-render.test.mjs missing',
)
check(
  'host+client: a repository can be starred from its detail view',
  /async function githubRepoStar/.test(host)
    && /step === 'star'/.test(host)
    && /user\/starred/.test(host)
    && /function toggleRepoStar/.test(client)
    && /githubStarAdd/.test(client)
    && /starred: starredResult/.test(host),
  'repo star missing',
)
check(
  'host+client: repository code search is wired through the host',
  /async function githubCodeSearch/.test(host)
    && /step === 'search'/.test(host)
    && /'releases', 'search'/.test(host)
    && /function RepoSearchSection/.test(client)
    && /h\(RepoSearchSection/.test(client)
    && /githubSearchPlaceholder/.test(client)
    && /gitbar-search-hit/.test(client),
  'code search missing',
)
check(
  'host+client: stashes can be previewed without applying them',
  /action === 'stash\/diff'/.test(host)
    && /include-untracked/.test(host)
    && /function togglePreview/.test(client)
    && /STASH_DIFF_URL/.test(client)
    && /gitbar-stash-diff/.test(client),
  'stash preview missing',
)
check(
  'host+client: local branches can be merged into the current one',
  /async function mergeBranch\(root, payload = \{\}\)/.test(host)
    && /action === 'merge'/.test(host)
    && /already-current/.test(host)
    && /function mergeInto/.test(client)
    && /MERGE_URL/.test(client)
    && /branchMergeConfirm/.test(client),
  'local merge missing',
)
check(
  'client: issue comment button passes the row issue number (regression)',
  /onClick: function \(\) \{ submitIssueComment\(issueNumber\) \}/.test(client)
    && !/submitIssueComment\(number\) \}/.test(client)
    && /var issueNumber = Number\(issue && issue\.number\) \|\| 0/.test(client),
  'issue comment composer references an unbound identifier',
)
check(
  'client: write failures map to specific messages and busy guards stay synchronous',
  /safe === 'bad-message'\) return t\('githubNeedBody'\)/.test(client)
    && /safe === 'body-too-long' \|\| safe === 'title-too-long'\) return t\('githubTextTooLong'\)/.test(client)
    && /issueBusyRef\.current = 'comment'/.test(client)
    && /loadRuns\(repoName, \{ page: 1, keepDetail: true \}\)/.test(client),
  'write error mapping or busy guards missing',
)
check(
  'client: posting an issue comment refreshes the open detail instead of closing it',
  /function loadIssueDetail\(number, options\)/.test(client)
    && /loadIssueDetail\(number, \{ keepDetail: true \}\)/.test(client)
    && /issueDetail: keepDetail \? previous\.issueDetail : null/.test(client)
    && /issueActionAbort\.current = null/.test(client),
  'issue detail refresh regression',
)
check(
  'host: issue comments report issue-not-found rather than pr-not-found',
  /githubPrComment\(ctx, payload, 'issue-not-found'\)/.test(host)
    && /notFoundReason = 'pr-not-found'/.test(host),
  'issue comment not-found mapping missing',
)
check(
  'host+client: issues can be created and commented on',
  /async function githubIssueCreate/.test(host)
    && /step === 'issue\/create'/.test(host)
    && /step === 'issue\/comment'/.test(host)
    && /function submitIssueCreate/.test(client)
    && /function submitIssueComment/.test(client)
    && /githubIssueNew/.test(client)
    && /githubIssueTitlePlaceholder/.test(client),
  'issue create/comment missing',
)
check(
  'host+client: Actions runs can be re-run or cancelled',
  /async function githubActionRunAction/.test(host)
    && /GITHUB_RUN_ACTIONS/.test(host)
    && /step === 'actions\/act'/.test(host)
    && /function submitRunAction/.test(client)
    && /GITHUB_BASE \+ '\/actions\/act'/.test(client)
    && /githubRunRerun/.test(client)
    && /githubRunCancelConfirm/.test(client),
  'Actions run controls missing',
)
check(
  'host+client: a PR review can be submitted from the discussion panel',
  /async function githubPrReview/.test(host)
    && /GITHUB_PR_REVIEW_EVENTS/.test(host)
    && /step === 'pr\/review'/.test(host)
    && /function submitPrReview/.test(client)
    && /GITHUB_BASE \+ '\/pr\/review'/.test(client)
    && /githubPrApprove/.test(client)
    && /githubPrRequestChanges/.test(client),
  'PR review submission missing',
)
check(
  'host+client: a PR comment can be posted from the discussion panel',
  /async function githubPrComment/.test(host)
    && /GITHUB_PR_COMMENT_MAX/.test(host)
    && /step === 'pr\/comment'/.test(host)
    && /function submitPrComment/.test(client)
    && /GITHUB_BASE \+ '\/pr\/comment'/.test(client)
    && /githubPrCommentPlaceholder/.test(client)
    && /\.gitbar-pr-commentform\{/.test(client),
  'PR comment composer missing',
)
check(
  'host+client: GitHub releases are read and shown',
  /async function githubReleases/.test(host)
    && /step === 'releases'/.test(host)
    && /function RepoReleasesSection/.test(client)
    && /h\(RepoReleasesSection/.test(client)
    && /githubReleasesTitle/.test(client)
    && /githubReleasesLoadMore/.test(client)
    && /githubReleaseDetails/.test(client)
    && /githubReleaseNoNotes/.test(client)
    && /githubMarkdownBody\(release\.body/.test(client)
    && /expanded: append === true \? previous\.expanded : 0/.test(client)
    && /githubReleasesSearchPlaceholder/.test(client)
    && /githubReleasesNoMatch/.test(client)
    && /visibleReleases\.length === 0/.test(client)
    && /visibleReleases\.map/.test(client)
    && /githubReleaseCopyTag/.test(client)
    && /githubReleaseTagCopied/.test(client)
    && /copyClientText\(tag, function \(ok\)/.test(client)
    && /githubReleaseAll/.test(client)
    && /githubReleaseStable/.test(client)
    && /releaseState === 'stable'/.test(client)
    && /releaseState === 'prerelease'/.test(client)
    && /releaseState === 'draft'/.test(client)
    && /className: 'gitbar-release-filters'/.test(client),
  'GitHub Releases section missing',
)
check(
  'host+client: GitHub Actions run list is read and shown',
  /async function githubActionsRuns/.test(host)
    && /step === 'actions\/runs'/.test(host)
    && /function RepoActionsSection/.test(client)
    && /h\(RepoActionsSection/.test(client)
    && /githubActionsTitle/.test(client)
    && /githubActionsLoadMore/.test(client),
  'GitHub Actions section missing',
)
check(
  'client: Actions steps show their own duration',
  /var stepDuration = githubDurationText\(step && step\.startedAt, step && step\.completedAt\)/.test(client)
    && /className: 'gitbar-run-step-duration'/.test(client)
    && /\.gitbar-run-step-duration\{/.test(client)
    && /githubDurationText: githubDurationText/.test(client),
  'Actions step duration missing',
)
check(
  'host+client: Actions run detail shows jobs and steps',
  /async function githubActionsRunDetail/.test(host)
    && /function githubRunId/.test(host)
    && /const runId = githubRunId\(requestedRunId\)/.test(host)
    && /step === 'actions\/run'/.test(host)
    && /function toggleRunDetail/.test(client)
    && /githubActionDetails/.test(client)
    && /githubActionsNoJobs/.test(client)
    && /githubDurationText/.test(client)
    && /expanded: append === true \? previous\.expanded : 0/.test(client),
  'Actions run detail missing',
)
check(
  'client: Actions list can be filtered locally',
  /githubActionsSearchPlaceholder/.test(client)
    && /githubActionsNoMatch/.test(client)
    && /visibleRuns\.length === 0/.test(client)
    && /visibleRuns\.map/.test(client),
  'Actions filter missing',
)
check(
  'client: Actions shows extended states, total count and job links',
  /githubCheckActionRequired/.test(client)
    && /githubCheckStartupFailure/.test(client)
    && /githubActionOpenJob/.test(client)
    && /totalCount > view\.runs\.length/.test(client),
  'Actions polish missing',
)
check(
  'host+client: GitHub Issues read-only section exists',
  /async function githubIssues/.test(host)
    && /step === 'issues'/.test(host)
    && /function RepoIssuesSection/.test(client)
    && /h\(RepoIssuesSection/.test(client)
    && /githubIssuesTitle/.test(client),
  'GitHub Issues section missing',
)
check(
  'client: PR and Issue bodies use the markdown renderer',
  /function githubMarkdownBody/.test(client)
    && /githubMarkdownBody\(pr\.rowDetail\.body/.test(client)
    && /githubMarkdownBody\(detailIssue\.body/.test(client)
    && /\.gitbar-md-body\{/.test(client),
  'markdown body rendering missing',
)
check(
  'client: comment and review bodies use the markdown renderer',
  /function githubCommentBody/.test(client)
    && /githubCommentBody\(comment\.body\)/.test(client)
    && /githubCommentBody\(review\.body\)/.test(client)
    && /\.gitbar-pr-comment-body\.gitbar-md\{/.test(client),
  'comment markdown rendering missing',
)
check(
  'client: external links share the noopener helper and never treat null as a blocked popup',
  /function openExternalUrl/.test(client)
    && /if \(!openExternalUrl\(target\)\)/.test(client)
    && /if \(!openExternalUrl\(url\)\)/.test(client)
    && /if \(!openExternalUrl\(href\)\)/.test(client)
    && (client.match(/window\.open\(/g) || []).length === 1
    && !/opened\s*=\s*window\.open/.test(client),
  'external link helper missing or duplicated window.open calls remain',
)
check(
  'client: GitHub-origin markdown disables automatic remote images',
  /options && options\.disableImages === true/.test(client)
    && /renderMarkdownBlocks\(text, \{ disableImages: true \}\)/.test(client)
    && /renderMarkdownBlocks\(clampMarkdownSource\(text, 20000\), \{ disableImages: true \}\)/.test(client)
    && /renderMarkdownBlocks\(clampMarkdownSource\(text, 4000\), \{ disableImages: true \}\)/.test(client)
    && /renderMarkdownBlocks\(source, options\)/.test(client)
    && /renderFilePreviewBody\(fileData\.text, selectedFile, \{ disableImages: kind === 'github' \}\)/.test(client)
    && /gitbar-md-imagelink/.test(client),
  'remote-image privacy option missing',
)
check(
  'client: PR and Issue not-found reasons use specific locale keys',
  /safe === 'pr-not-found'\) return t\('githubPrNotFound'\)/.test(client)
    && /safe === 'issue-not-found'\) return t\('githubIssueNotFound'\)/.test(client)
    && /safe === 'bad-repo'\) return t\('githubRepoNotFound'\)/.test(client)
    && /githubLoadErrorText: githubLoadErrorText/.test(client),
  'not-found error mapping missing',
)
check(
  'client: load-more failures keep already loaded lists and report a notice',
  /append && previous\.pulls\.length > 0/.test(client)
    && /append && previous\.issues\.length > 0/.test(client)
    && /append && previous\.runs\.length > 0/.test(client)
    && /append && previous\.releases\.length > 0/.test(client)
    && (client.match(/pending: append !== true,\n\s+morePending: append === true,\n\s+error: '',\n\s+detail: '',\n\s+notice: '',/g) || []).length >= 4
    && /githubPullsMoreFail/.test(client)
    && /githubIssuesMoreFail/.test(client)
    && /githubActionsMoreFail/.test(client)
    && /githubReleasesMoreFail/.test(client),
  'load-more failure preservation missing',
)
check(
  'client: Actions and Releases filters disable autocomplete and spellcheck',
  (client.match(/autoComplete: 'off',\n\s+spellCheck: false/g) || []).length >= 2,
  'search input autocomplete attrs missing',
)
check(
  'client: detail toggles expose aria-expanded state',
  /'aria-expanded': pr\.expanded === number \? 'true' : 'false'/.test(client)
    && /'aria-expanded': view\.expanded === issueNumber \? 'true' : 'false'/.test(client)
    && /'aria-expanded': view\.expanded === runId \? 'true' : 'false'/.test(client)
    && /'aria-expanded': isExpanded \? 'true' : 'false'/.test(client),
  'detail toggle aria-expanded missing',
)
check(
  'client: all clipboard UIs wait for real copy results and share fallback',
  /function copyClientTextLegacy/.test(client)
    && /function notifyLinkCopy/.test(client)
    && /function copyDeviceCode\(code, onResult\)/.test(client)
    && /copyDeviceCode\(device\.userCode, function \(ok\)/.test(client)
    && /copyClientText\(full, function \(ok\)/.test(client)
    && /copyClientText\(text, function \(ok\)/.test(client)
    && !/navigator\.clipboard\.writeText\(/.test(client),
  'clipboard result reporting incomplete',
)
check(
  'client: markdown code fences include a copy button',
  /function MarkdownCodeBlock/.test(client)
    && /h\(MarkdownCodeBlock, \{/.test(client)
    && /\.gitbar-md-copy\{/.test(client)
    && /copyClientText\(code, function/.test(client)
    && /function copyClientTextLegacy/.test(client)
    && /report\(copyClientTextLegacy\(value\)\)/.test(client)
    && /pending\.then\(/.test(client),
  'markdown code copy missing',
)
check(
  'host+client: issue detail is read and expandable',
  /async function githubIssueDetail/.test(host)
    && /commentList: comments/.test(host)
    && /step === 'issue'/.test(host)
    && /function toggleIssueDetail/.test(client)
    && /detailIssue\.commentList/.test(client)
    && /githubIssueDetails/.test(client)
    && /githubIssueCommentsTitle/.test(client),
  'Issue detail missing',
)
check(
  'client: discussion timestamps use the relative-time helper',
  /function githubTimeText/.test(client)
    && /githubTimeText\(t, comment\.createdAt\)/.test(client)
    && /githubTimeText\(t, review\.submittedAt\)/.test(client)
    && /detailComments\.slice\(0, 50\)/.test(client),
  'discussion time helper missing',
)
check(
  'client: external link helpers are http(s)-guarded',
  /function safeHttpUrl/.test(client)
    && /safeHttpUrl\(repo && repo\.homepage\)/.test(client)
    && /safeHttpUrl\(commit && commit\.htmlUrl\)/.test(client)
    && /safeHttpUrl\(url\)/.test(client),
  'safeHttpUrl guard missing',
)
check(
  'client: GitHub read errors map rate limit and permission reasons',
  /function githubLoadErrorText/.test(client)
    && /githubLoadErrorText\(t, reposError/.test(client)
    && /githubLoadErrorText\(t, contribError/.test(client),
  'GitHub read error mapping missing',
)
check(
  'host: reads bypass both caches while a mutation is in flight',
  /let routeMutationDepth = 0/.test(host)
    && /routeMutationDepth > 0/.test(host)
    && /routeMutationDepth = Math\.max\(0, routeMutationDepth - 1\)/.test(host),
  'mutation-time cache bypass missing',
)
check(
  'host: malformed GitHub response bodies are rejected',
  /reason: 'bad-response'/.test(host) && /reason: 'network'/.test(host) && /parsed = true/.test(host),
  'githubRequest malformed-body guard missing',
)
check(
  'host: token refresh is single-flight before any await',
  /let githubRefreshInflight = null/.test(host)
    && /githubRefreshInflight = task/.test(host)
    && /githubAuthGeneration/.test(host),
  'refresh single-flight missing',
)
check(
  'client: auth transitions clear all PR caches',
  /function clearGithubPrCaches/.test(client) && (client.match(/clearGithubPrCaches\(\)/g) || []).length >= 5,
  'auth cache clear helper missing',
)
const prToggleSource = client.slice(client.indexOf('function togglePrDetail'), client.indexOf('function loadPrComments'))
check(
  'client: PR expand queues the expanded state before loading comments',
  /prDetailExpandState\(previous, number, null\)[\s\S]{0,160}?loadPrComments\(number\)/.test(prToggleSource)
    && /prDetailExpandState\(previous, number, cachedDetail\.pr\)[\s\S]{0,160}?loadPrComments\(number\)/.test(prToggleSource)
    && /prDetailCollapseState\(previous\)/.test(prToggleSource),
  'PR expand/comment ordering regression',
)
check(
  'client: PR discussion cache, refresh and row stats',
  /githubPrCommentsCache/.test(client)
    && /loadPrComments\(number, true\)/.test(client)
    && /githubPrCommentCount/.test(client)
    && /gitbar-pr-stat/.test(client)
    && /gitbar-pr-comment-head/.test(client),
  'PR discussion polish missing',
)
check(
  'host+client: PR labels are mapped and check/review states are localized',
  /labels: \(Array\.isArray\(item\.labels\)/.test(host)
    && /pullLabels\.slice\(0, 3\)/.test(client)
    && /function githubCheckStateText/.test(client)
    && /function githubReviewStateText/.test(client)
    && /githubCheckSuccess/.test(client)
    && /githubReviewApproved/.test(client),
  'PR labels/status localization missing',
)
check(
  'client: branch picker has a name filter',
  /branchSearchPlaceholder/.test(client) && /visibleBranches/.test(client) && /branchNoMatch/.test(client),
  'branch filter missing',
)
// A label added without its zh/en entries silently falls back to English; the
// dictionaries must both define every worktree key the UI asks for.
const worktreeKeys = [...new Set([...client.matchAll(/t\('(worktree[^']*)'\)/g)].map((match) => match[1]))]
const untranslated = worktreeKeys.filter((key) => (client.match(new RegExp(`\\b${key}\\s*:`, 'g')) || []).length < 2)
check('client: every worktree label is translated in both dictionaries', untranslated.length === 0, untranslated.join(', '))

// ── manifest + locale metadata ───────────────────────────────────────────
check('manifest: bundle patch declared', pkg.dsh && pkg.dsh.bundle && pkg.dsh.bundle.patch === './cordis.patch.yml', JSON.stringify(pkg.dsh && pkg.dsh.bundle))
check('manifest: web client declared', pkg.dsh && pkg.dsh.client && pkg.dsh.client.platform === 'web', JSON.stringify(pkg.dsh && pkg.dsh.client))
check('manifest: manifestVersion 1', pkg.dsh && pkg.dsh.manifestVersion === 1, pkg.dsh && pkg.dsh.manifestVersion)
check('manifest: injects the conversation UI', pkg.dsh && pkg.dsh.client && Array.isArray(pkg.dsh.client.inject) && pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-conversation'), JSON.stringify(pkg.dsh && pkg.dsh.client && pkg.dsh.client.inject))
check('manifest: engines.dsh declared', Boolean(pkg.engines && pkg.engines.dsh), JSON.stringify(pkg.engines))
check(
  'docs: README and CHANGELOG carry the current package version',
  readme.includes('`' + pkg.name + '@' + pkg.version + '`') && changelog.includes('## [' + pkg.version + ']'),
  `${pkg.name}@${pkg.version}`,
)
check(
  'docs: strict SemVer policy is documented and the top changelog entry matches the package',
  (function () {
    const versioning = read('docs/VERSIONING.md')
    const top = /^## \[([^\]]+)\]/m.exec(changelog)
    return /MAJOR/.test(versioning)
      && /MINOR/.test(versioning)
      && /PATCH/.test(versioning)
      && /拿不准时选 PATCH/.test(versioning)
      && /跟随 DSH 运行时版本的兼容更新/.test(versioning)
      && /完全重写底层架构/.test(versioning)
      && Boolean(top)
      && top[1] === pkg.version
      && /check-version\.mjs/.test(read('package.json'))
  })(),
  `top=${(changelog.match(/^## \[([^\]]+)\]/m) || [])[1]} pkg=${pkg.version}`,
)
check(
  'docs: README targets DSH 0.4 and has no stale engines range',
  readme.includes('^0.4.0-rc.1') && !readme.includes('^0.3.0-rc.4') && !readme.includes('0.2.1-rc.5') && !readme.includes('<0.3.0'),
  'README DSH compatibility text is stale',
)
check(
  'docs: README security/MCP text matches runtime mounting and route auth',
  /运行时/.test(readme) && !/写进 Harness 家目录的 `\.env`/.test(readme) && /auth: 'required'/.test(readme),
  'README security/MCP text is stale',
)
check('manifest: files whitelist covers the runtime', ['index.js', 'client.js', 'cordis.patch.yml'].every((name) => (pkg.files || []).includes(name)), JSON.stringify(pkg.files))
check('locale: zh meta', Boolean(zh.meta && zh.meta.title && zh.meta.description), JSON.stringify(zh))
check('locale: en meta', Boolean(en.meta && en.meta.title && en.meta.description), JSON.stringify(en))

// ── the patch file inserts our rows and never carries a secret ───────────
const patch = read('cordis.patch.yml')
check('patch: inserts rows', (patch.match(/- insert:/g) || []).length === 1, patch.trim())
check('patch: row id matches the package', new RegExp(`id:\\s*${pkg.name}`).test(patch), patch.trim())
check('patch: ships the github MCP row', /id:\s*dsh-git-bar\/github-mcp/.test(patch) && /name:\s*'@deepseek-ai\/dsh-mcp-client'/.test(patch), patch.trim())
check('patch: MCP row gated by the token variable', /disabled:\s*!!js\s+"?!process\.env\.DSH_GIT_BAR_GITHUB_TOKEN/.test(patch), patch.trim())
check('patch: MCP header reads the variable', /Authorization:\s*!!js\s+'`Bearer \$\{process\.env\.DSH_GIT_BAR_GITHUB_TOKEN \?\? ""\}`'/.test(patch), patch.trim())
check('patch: no token literal', !/gh[pousr]_[A-Za-z0-9]{10,}/.test(patch), 'secret in the patch')

console.log(JSON.stringify(results, null, 2))
const failed = results.filter((entry) => !entry.ok)
console.log(failed.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failed.map((entry) => entry.name).join(', ')}`)
process.exitCode = failed.length === 0 ? 0 : 1

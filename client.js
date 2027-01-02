/**
 * dsh-git-bar — browser half.
 *
 * A compact git capsule in the Session header's right-aligned utilities list:
 * branch + change count when collapsed, a fixed-position popover with the
 * grouped changed files, a branch picker, a commit detail view, and a diff
 * review that hands off to the right Sidebar's own review tab.
 *
 * Everything here is failure tolerant on purpose: the slot blanks its entry
 * when a component throws, so every render path, fetch, clipboard call, timer
 * and listener is wrapped or guarded, and all cleanups are returned.
 *
 * Hand-written ModuleLoader bundle — no build step, no JSX, only `react`.
 */
window.__ModuleLoader__.load({
  id: 'dsh-git-bar',
  factory(require) {
    var React = null
    try {
      React = require('react')
    } catch (error) {
      React = null
    }
    var h = React && typeof React.createElement === 'function' ? React.createElement : null
    var useState = React && typeof React.useState === 'function' ? React.useState : null
    var useEffect = React && typeof React.useEffect === 'function' ? React.useEffect : null
    var useRef = React && typeof React.useRef === 'function' ? React.useRef : null
    var useMemo = React && typeof React.useMemo === 'function' ? React.useMemo : function (factory) { return factory() }
    if (!h || !useState || !useEffect || !useRef) {
      // A broken React peer must never stop the web client from booting.
      return { inject: ['slots'], apply: function () {} }
    }

    // ── constants ─────────────────────────────────────────────────────────
    var SLOT = 'conversation.session.header.utilities'
    var HERO_SLOT = 'conversation.hero.options'
    var HERO_ORDER = 10
    var heroRegistered = false
    var ENTRY_ID = 'dsh-git-bar'
    var NS = 'dshGitBar'
    var STATE_URL = '/dsh-git-bar/state'
    var DIFF_URL = '/dsh-git-bar/diff'
    var BRANCHES_URL = '/dsh-git-bar/branches'
    var SWITCH_URL = '/dsh-git-bar/switch'
    var COMMIT_URL = '/dsh-git-bar/commit'
    var COMMIT_DIFF_URL = '/dsh-git-bar/commit-diff'
    var AUTO_COMMIT_URL = '/dsh-git-bar/auto-commit'
    var PUSH_URL = '/dsh-git-bar/push'
    var STAGE_URL = '/dsh-git-bar/stage'
    var UNSTAGE_URL = '/dsh-git-bar/unstage'
    var DISCARD_URL = '/dsh-git-bar/discard'
    var CLEAN_URL = '/dsh-git-bar/clean'
    var RESOLVE_URL = '/dsh-git-bar/resolve'
    var UNDO_COMMIT_URL = '/dsh-git-bar/undo-commit'
    var GITHUB_BASE = '/dsh-git-bar/github'
    var GITHUB_STATUS_URL = GITHUB_BASE + '/status'
    var GITHUB_LOGIN_URL = GITHUB_BASE + '/login'
    var GITHUB_LOGOUT_URL = GITHUB_BASE + '/logout'
    var GITHUB_DEVICE_START_URL = GITHUB_BASE + '/device/start'
    var GITHUB_DEVICE_POLL_URL = GITHUB_BASE + '/device/poll'
    var GITHUB_DEVICE_PAGE = 'https://github.com/login/device'
    var GITHUB_REPOS_URL = GITHUB_BASE + '/repos'
    var GITHUB_CLONE_URL = GITHUB_BASE + '/clone'
    var GITHUB_CLONE_STATUS_URL = GITHUB_BASE + '/clone/status'
    var GITHUB_NETWORK_URL = GITHUB_BASE + '/network'
    var GITHUB_REPO_DETAIL_URL = GITHUB_BASE + '/repo'
    var REPO_DETAIL_CACHE_TTL_MS = 60000
    var GITHUB_NETWORK_TTL_MS = 30000
    var CLONE_DIAGNOSTIC_DELAY_MS = 150
    var CLONE_DIAGNOSTIC_SETTLED_MS = 600
    var CLONE_POLL_MS = 1000
    var GITHUB_CONFIG_URL = GITHUB_BASE + '/config'
    var GITHUB_SEARCH_DEBOUNCE_MS = 300
    var GITHUB_REPO_LIMIT = 20
    var REVIEW_PAGE_ADDRESS = 'sidebar://git-review'
    var WORKTREES_URL = '/dsh-git-bar/worktrees'
    var WORKTREE_ADD_URL = '/dsh-git-bar/worktree/add'
    var WORKTREE_REMOVE_URL = '/dsh-git-bar/worktree/remove'
    var WORKTREE_PRUNE_URL = '/dsh-git-bar/worktree/prune'
    var WORKTREE_BACKFILL_URL = '/dsh-git-bar/worktree/backfill'
    var WORKTREE_REQUEST_URL = '/dsh-git-bar/worktree/request'
    var WORKTREE_CANCEL_URL = '/dsh-git-bar/worktree/cancel'
    var WORKTREE_CONTINUE_URL = '/dsh-git-bar/worktree/continue'
    var WORKTREE_ENTER_URL = '/dsh-git-bar/worktree/enter'
    var WORKTREE_STATUS_URL = '/dsh-git-bar/worktree/status'
    var WORKTREE_CREATE_URL = '/dsh-git-bar/worktree/create'
    var WORKTREE_RESTORE_URL = '/dsh-git-bar/worktree/restore'
    var BRANCH_CREATE_URL = '/dsh-git-bar/branch/create'
    var BRANCH_DELETE_URL = '/dsh-git-bar/branch/delete'
    var BRANCH_RENAME_URL = '/dsh-git-bar/branch/rename'
    var STASHES_URL = '/dsh-git-bar/stashes'
    var STASH_PUSH_URL = '/dsh-git-bar/stash/push'
    var STASH_APPLY_URL = '/dsh-git-bar/stash/apply'
    var STASH_DROP_URL = '/dsh-git-bar/stash/drop'
    var TAGS_URL = '/dsh-git-bar/tags'
    var TAG_CREATE_URL = '/dsh-git-bar/tag/create'
    var CHERRY_PICK_URL = '/dsh-git-bar/cherry-pick'
    var REVERT_URL = '/dsh-git-bar/revert'
    var GRAPH_URL = '/dsh-git-bar/graph'
    var GRAPH_LIMIT = 120
    var GRAPH_MAX_LIMIT = 500
    var GRAPH_SEARCH_DEBOUNCE_MS = 250
    var GRAPH_PANEL_WIDTH = 720
    var GRAPH_ROW_HEIGHT = 34
    var GRAPH_LANE_WIDTH = 14
    var GRAPH_DOT_Y = 17
    var GRAPH_DOT_R = 3.5
    var GRAPH_LANE_INSET = 8
    var GRAPH_STAGGER_MS = 10
    var GRAPH_STAGGER_CAP = 12
    var GRAPH_PAGE_ROWS = 6
    var LANE_COUNT = 8
    var RETRY_DELAYS = [400, 800, 1600, 3000, 5000]
    var RETRY_WINDOW_MS = 10000
    var SLOW_RETRY_MS = 30000
    var POLL_COLLAPSED = 20000
    var POLL_EXPANDED = 5000
    var MAX_DIFF_ROWS = 4000
    var LIST_VIEW = { mode: 'list' }
    var PANEL_ENTER_MS = 150
    var PANEL_EXIT_MS = 120
    var PICKER_MS = 140
    var DETAIL_MS = 180
    var ROW_STAGGER_MS = 12
    var ROW_STAGGER_CAP = 8
    var FLASH_MS = 1600
    var REVIEW_TYPE_ID = 'dsh-git-bar/review'
    var REVIEW_KIND = 'git-review'
    var REVIEW_ADDRESS = 'dsh-resource://git-review/current'
    var REVIEW_ADDRESS_PREFIX = 'dsh-resource://git-review/'
    var REVIEW_PATTERN = 'dsh-resource://git-review/**'

    // ── locale dictionaries ───────────────────────────────────────────────
    var DICT_ZH = {
      branch: '分支',
      branches: '分支',
      staged: '已暂存',
      unstaged: '未暂存',
      untracked: '未跟踪',
      conflict: '冲突',
      conflicts: '工作区有未解决的冲突',
      commits: '最近提交',
      changes: '改动',
      clean: '工作区干净',
      notRepo: '不是 git 仓库',
      refresh: '刷新',
      autoCommit: '自动提交',
      identifyingWorkspace: '正在识别工作区',
      searchPlaceholder: '搜索提交：信息 / 作者 / 哈希',
      clearSearch: '清空搜索',
      resultCount: '共 {n} 条结果',
      noResults: '没有匹配的提交',
      loadMore: '加载更多',
      loadMoreFailed: '加载更多失败',
      loadingMore: '加载中…',
      searchFailed: '搜索失败',
      github: 'GitHub',
      githubSignIn: '登录 GitHub',
      githubSignOut: '退出登录',
      githubConfirmExit: '退出',
      githubSignedIn: '已登录 GitHub',
      githubPatLabel: '访问令牌（PAT）',
      githubPatHint: '需要带 repo 权限的 Personal Access Token；令牌只提交一次，不会保存在本地。',
      githubPatSignIn: '用令牌登录',
      githubPatRequired: '请粘贴访问令牌',
      githubUseBrowser: '用浏览器登录',
      githubDeviceHint: '在浏览器打开下方地址，输入验证码：',
      githubDeviceUnavailable: '浏览器登录需要 OAuth App Client ID：可填自己的，或改用 PAT',
      githubClientIdLabel: '自己的 OAuth App Client ID',
      githubClientIdPlaceholder: 'Iv1.… 或 Ov23…',
      githubClientIdHint: '留空表示使用内置应用；保存后即可用浏览器登录。',
      githubClientIdCustom: '自定义',
      githubClientIdActive: '已用自定义应用',
      githubClientIdReset: '重置为内置应用',
      githubClientIdSaved: '已保存，可点用浏览器登录',
      githubSave: '保存',
      githubSaving: '保存中…',
      githubUsePat: '改用 PAT',
      githubDeviceShipped: '使用内置应用（dsh-git-bar）授权',
      githubDeviceCode: '验证码',
      githubDeviceWaiting: '等待授权…',
      githubDeviceOpen: '打开验证页',
      githubDeviceExpired: '验证码已过期，请重试',
      githubDeviceDenied: '授权被拒绝',
      githubRepoBranches: '分支 {n}',
      githubRepoTags: '标签 {n}',
      githubRepoDefaultBranchBadge: '默认',
      githubRepoExpand: '展开',
      githubRepoCollapse: '收起',
      githubRepoMore: '+{n}',
      githubRepoDetailLoading: '正在读取仓库…',
      githubRepoDetailError: '仓库详情加载失败',
      githubRepoDetailRetry: '重试',
      githubRepoCommitTitle: '最近提交',
      githubRepoReadmeTitle: 'README',
      githubRepoNoReadme: '没有 README',
      githubRepoReadmeTruncated: '仅显示前 20000 字符',
      githubRepoCopyClone: '复制克隆地址',
      githubRepoCopyCloneDone: '克隆地址已复制',
      githubRepoOpenInBrowser: '在浏览器中打开',
      githubRepoDetailOpen: '详情',
      githubPullsTitle: 'Pull requests',
      githubPullsRefresh: '刷新',
      githubPullsRetry: '重试',
      githubPrCreate: '新建 PR',
      githubPrSubmitting: '创建中…',
      githubPrSubmit: '创建 PR',
      githubPrHead: '源分支',
      githubPrBase: '目标分支',
      githubPrTitle: '标题',
      githubPrBody: '描述（可选）',
      githubPrDraft: '草稿',
      githubPrMerge: '合并',
      githubPrMergeConfirm: '合并 PR #{n}？',
      githubPrMergeMethod: '合并方式',
      githubPrMethodMerge: '合并提交',
      githubPrMethodSquash: '压缩合并',
      githubPrMethodRebase: '变基合并',
      githubPrDeleteBranch: '合并后删除源分支',
      githubPrMergeConfirmAction: '确认合并',
      githubPrMerging: '合并中…',
      githubPrStateOpen: '开放',
      githubPrStateClosed: '已关闭',
      githubPrStateMerged: '已合并',
      githubPrsEmpty: '没有开放的 PR',
      githubPrsEmptyClosed: '没有已关闭的 PR',
      githubPrCreated: '已创建 PR #{n}',
      githubPrMerged: 'PR #{n} 已合并',
      githubPrAlreadyMerged: 'PR #{n} 已经合并',
      githubPrBranchDeleted: '源分支已删除',
      githubPrBranchKept: '源分支保留',
      githubPrIncomplete: '请填写标题、源分支和目标分支',
      githubPrBranchInvalid: '分支名不合法，且不能与目标分支相同',
      githubPrBodyTooLong: '描述过长',
      githubPrInvalid: 'PR 创建失败',
      githubPrNotMergeable: 'PR 无法合并',
      githubPrNotOpen: 'PR 不是开放状态',
      githubPrTitleTooLong: '标题不能超过 256 个字符',
      githubPrNotFound: 'PR 不存在或无权访问',
      githubPrBadMethod: '不支持的合并方式',
      githubPrBranchProtected: '源分支受保护，未删除',
      githubPrBranchFork: '源分支在 fork 仓库，未删除',
      githubPrBranchBase: '源分支是默认/目标分支，未删除',
      githubPrClose: '关闭',
      githubPrCloseConfirm: '关闭 PR #{n}？',
      githubPrCloseAction: '确认关闭',
      githubPrClosed: '已关闭 PR #{n}',
      githubPrReopen: '重新打开',
      githubPrReopenConfirm: '重新打开 PR #{n}？',
      githubPrReopenAction: '确认重新打开',
      githubPrReopened: '已重新打开 PR #{n}',
      githubPrWorking: '处理中…',
      githubPrMergedCannotChange: 'PR 已合并，不能关闭或重开',
      githubPrPayloadTooLarge: '请求内容过大',
      githubRateLimited: 'GitHub 请求过于频繁，请稍后再试',
      githubForbidden: '权限不足（可能需要 repo 权限）',
      githubPrMergeCheck: '正在检查合并状态…',
      githubPrMergeClean: '可合并',
      githubPrMergeConflict: '存在冲突，暂时无法自动合并',
      githubPrMergeBlocked: '被分支保护或检查阻止，暂时不能合并',
      githubPrLoadMore: '加载更多',
      githubPrNoMatch: '没有匹配的 PR',
      githubIssuesTitle: 'Issues',
      githubIssuesSearchPlaceholder: '筛选 Issue（标题/作者/标签）',
      githubIssuesEmptyOpen: '没有打开的 Issue',
      githubIssuesEmptyClosed: '没有已关闭的 Issue',
      githubIssuesNoMatch: '没有匹配的 Issue',
      githubIssuesLoadMore: '加载更多 Issue',
      githubIssuesLoadFail: 'Issues 加载失败',
      githubIssuesRetry: '重试',
      githubIssueDetails: '详情',
      githubIssueHide: '收起',
      githubIssueNoBody: '没有描述',
      githubIssueNew: '新建 Issue',
      githubIssueTitlePlaceholder: 'Issue 标题',
      githubIssueBodyPlaceholder: '描述（可选，支持 Markdown）',
      githubIssueCreateAction: '创建 Issue',
      githubIssueCreating: '创建中…',
      githubIssueCreateFail: '创建 Issue 失败（需要 repo 写权限）',
      githubIssueCreated: '已创建 Issue #{n}',
      githubIssueNotFound: 'Issue 不存在',
      githubNotAnIssue: '该编号不是 Issue',
      githubIssueCommentsTitle: '评论',
      githubIssueNoComments: '暂无评论',
      githubIssuesCommentsFail: '评论加载失败',
      githubActionsTitle: 'Actions',
      githubActionsEmpty: '没有 Actions 运行',
      githubActionsLoadMore: '加载更多运行',
      githubActionsSearchPlaceholder: '筛选运行（流程/分支/事件/状态）',
      githubActionsNoMatch: '没有匹配的运行',
      githubActionsLoadFail: 'Actions 加载失败',
      githubActionsRetry: '重试',
      githubActionDetails: '详情',
      githubRunRerun: '重新运行',
      githubRunCancel: '取消运行',
      githubRunCancelConfirm: '确认取消',
      githubRunQueued: '已请求重新运行',
      githubRunCancelled: '已请求取消运行',
      githubRunActionFail: '操作失败（可能需要 Actions 写权限）',
      githubActionHide: '收起',
      githubActionOpenJob: '打开',
      githubActionsNoJobs: '没有任务信息',
      githubActionRunNotFound: '运行不存在',
      githubReleasesTitle: 'Releases',
      githubReleaseDraft: '草稿',
      githubReleasePrerelease: '预发布',
      githubReleaseAll: '全部',
      githubReleaseStable: '正式',
      githubReleaseDetails: '详情',
      githubReleaseHide: '收起',
      githubReleaseNoNotes: '没有发布说明',
      githubReleaseCopyTag: '复制标签',
      githubReleaseTagCopied: '已复制标签',
      githubReleasesEmpty: '暂无 Release',
      githubReleasesSearchPlaceholder: '筛选 Release（标签/标题/作者/说明/状态）',
      githubReleasesNoMatch: '没有匹配的 Release',
      githubReleasesLoadMore: '加载更多 Release',
      githubReleasesLoadFail: 'Releases 加载失败',
      githubReleasesRetry: '重试',
      githubPullsMoreFail: '加载更多 PR 失败，已保留已加载的列表',
      githubIssuesMoreFail: '加载更多 Issue 失败，已保留已加载的列表',
      githubActionsMoreFail: '加载更多运行失败，已保留已加载的列表',
      githubReleasesMoreFail: '加载更多 Release 失败，已保留已加载的列表',
      githubPrSearchPlaceholder: '筛选 PR（标题/分支/作者）',
      githubPrDetails: '详情',
      githubPrHide: '收起',
      githubPrNoBody: '没有描述',
      githubPrFilesTitle: '文件（{n}）',
      githubPrChecksTitle: '检查',
      githubPrCommentsTitle: '讨论',
      githubPrCommentPlaceholder: '写一条评论…（支持 Markdown）',
      githubPrCommentSubmit: '发表评论',
      githubPrCommentBusy: '发表中…',
      githubPrCommentDone: '评论已发表',
      githubPrCommentFail: '评论发表失败',
      githubPrApprove: '批准',
      githubPrRequestChanges: '请求修改',
      githubPrReviewApproved: '已批准该 PR',
      githubPrReviewRequested: '已提交「请求修改」评审',
      githubPrReviewRejected: '评审被拒绝（可能不能评审自己的 PR，或需要写权限）',
      githubNeedBody: '请填写内容或理由',
      githubTextTooLong: '内容超出长度上限',
      githubNeedTitle: '请填写标题',
      githubIssuesDisabled: '该仓库已禁用 Issues',
      githubPayloadTooLarge: '请求内容过大',
      githubTimeout: '请求超时，请重试',
      githubIssueCommentDone: '评论已发表',
      githubPrNoComments: '暂无评论或评审',
      githubPrReviewsLoadFail: '评审加载失败',
      githubPrCommentCount: '{n} 条评论',
      githubCheckSuccess: '通过',
      githubCheckFailure: '失败',
      githubCheckCancelled: '已取消',
      githubCheckSkipped: '已跳过',
      githubCheckTimedOut: '超时',
      githubCheckNeutral: '中性',
      githubCheckInProgress: '进行中',
      githubCheckQueued: '排队中',
      githubCheckRequested: '已请求',
      githubCheckWaiting: '等待中',
      githubCheckPending: '待运行',
      githubCheckActionRequired: '需要处理',
      githubCheckStale: '已过期',
      githubCheckStartupFailure: '启动失败',
      githubCheckCompleted: '已完成',
      githubReviewApproved: '已批准',
      githubReviewChangesRequested: '需要修改',
      githubReviewCommented: '评论',
      githubReviewDismissed: '已驳回',
      githubReviewPending: '待处理',
      githubRepoOpenSite: '打开主页',
      githubRepoNotFound: '仓库不存在或无权访问',
      githubRepoBadName: '仓库名称不合法',
      githubRepoStatIssues: '开放 issue {n}',
      githubRepoStatSize: '大小 {n} KB',
      githubRepoDefaultBranch: '默认分支 {branch}',
      githubLatestPush: '最近推送 {when}',
      githubStatInline: '{value} {label}',
      githubContribTitle: '过去一年 {n} 次贡献',
      githubContribLess: '少',
      githubContribMore: '多',
      githubContribEmpty: '过去一年没有贡献记录',
      githubContribSignIn: '登录后查看贡献',
      githubContribLoadFail: '贡献数据加载失败',
      githubRecentActivity: '最近活动',
      githubOrgsMissingScope: '授权缺少 read:org，读不到组织',
      githubOrgsEmpty: '暂无组织',
      githubOrgsEmptyHint: 'GitHub 返回 0 个组织。若你属于私有组织，需要组织管理员批准本 OAuth App，或把成员身份设为公开。',
      githubOrgsApproval: '打开组织访问设置',
      githubStatFollowing: '关注',
      githubStatFollowers: '粉丝',
      githubStatPublicRepos: '公开仓库',
      githubStatPrivateRepos: '私有仓库',
      githubStatGists: 'Gists',
      githubReloginShort: '重新授权',
      githubRefreshPending: '刷新中…',
      githubRetestPending: '重测中…',
      githubRefreshed: '已刷新',
      githubRetestOk: '{mode} · {ms}ms',
      githubRetestFail: '重测失败：网络不可达',
      githubLastRefresh: '上次刷新：{when}',
      githubTabRepos: '仓库',
      githubTabActivity: '活跃',
      githubOrgsTitle: '组织',
      githubActivityTotal: '最近 {n} 条活动',
      githubActivityEmpty: '最近没有公开活动',
      githubActivitySignIn: '登录后查看活跃度',
      githubEventPush: '推送 {n} 个提交到 {repo}',
      githubEventCreate: '创建{what} {ref} @ {repo}',
      githubEventIssues: '打开 issue #{ref} @ {repo}',
      githubEventPullRequest: 'PR #{ref} @ {repo}',
      githubEventWatch: 'Star 了 {repo}',
      githubEventFork: 'Fork 了 {repo}',
      githubEventComment: '评论了 {repo}',
      githubEventRelease: '发布 {ref} @ {repo}',
      githubEventDelete: '删除 {ref} @ {repo}',
      githubEventOther: '{type} @ {repo}',
      githubEventBranchPush: '推送分支 {ref} 到 {repo}',
      githubEventShortPush: '推送',
      githubEventShortCreate: '创建',
      githubEventShortIssues: 'Issue',
      githubEventShortPullRequest: 'PR',
      githubEventShortWatch: 'Star',
      githubEventShortFork: 'Fork',
      githubEventShortComment: '评论',
      githubEventShortRelease: '发布',
      githubEventShortDelete: '删除',
      githubEventShortOther: '其他',
      githubFollowers: '{n} 粉丝',
      githubFollowing: '关注 {n}',
      githubPublicRepos: '公开仓库 {n}',
      githubPrivateRepos: '私有仓库 {n}',
      githubGists: 'Gists {n}',
      githubOrgs: '组织',
      githubHireable: '可雇佣',
      githubFilterAll: '全部',
      githubFilterPublic: '公开',
      githubFilterPrivate: '私有',
      githubFilterArchived: '已归档',
      githubSortPushed: '最近推送',
      githubSortName: '名称',
      githubSortStars: '星标',
      githubTopLanguages: '主要语言：{list}',
      githubNoMatchFilter: '当前过滤条件下没有仓库',
      githubRepoStars: '★ {n}',
      githubRepoForks: '⑂ {n}',
      githubRepoPushed: '推送于 {when}',
      githubArchivedBadge: '已归档',
      githubForkBadge: 'fork',
      githubStatLine: '统计',
      githubMyRepos: '我的仓库',
      githubReposCount: '共 {total} 个 · 公开 {public} · 私有 {private}',
      githubReposEmpty: '暂无仓库',
      githubReposMore: '仅显示最近 100 个',
      githubReposSignIn: '登录后查看你的仓库',
      githubPrivateBadge: '私有',
      githubPublicBadge: '公开',
      githubRepoClone: '克隆',
      githubRepoOpen: '打开',
      githubRepoUpdated: '更新于 {when}',
      githubJoinedAt: '加入于 {when}',
      githubPanelOpenFull: '打开完整面板',
      githubProfileFollowers: '{n} 关注者',
      githubProfileFollowing: '{n} 正在关注',
      githubLinkCopied: '链接已复制',
      localGitPanelLabel: '本地 Git',
      localGitTitle: '本地 Git',
      localGitSubtitle: '{repos} 个仓库 · 扫描 {dirs} 个目录 · {ms}ms',
      localGitRefresh: '刷新',
      localGitRefreshPending: '扫描中…',
      localGitRoots: '扫描目录',
      localGitAddRoot: '添加目录',
      localGitAddRootPlaceholder: '输入要扫描的目录',
      localGitRemoveRoot: '移除目录',
      localGitScan: '扫描',
      localGitSearchPlaceholder: '搜索名称 / 路径 / 远端',
      localGitSortRecent: '最近提交',
      localGitSortName: '名称',
      localGitOpenWorkspace: '打开工作区',
      localGitCopyPath: '复制路径',
      localGitCopied: '路径已复制',
      localGitDirty: '{n} 处改动',
      localGitEmpty: '没有找到 git 仓库，添加目录后再扫描',
      localGitError: '扫描失败',
      localGitRetry: '重试',
      localGitTruncated: '扫描达到上限，仅显示部分结果',
      localGitDetail: '仓库详情',
      localGitBack: '返回',
      localGitChanges: '改动文件',
      localGitClean: '工作区干净',
      localGitCommitsTitle: '最近提交',
      localGitBranchTitle: '分支',
      localGitRepoInfo: '仓库信息',
      localGitHead: 'HEAD',
      localGitRemote: '远端',
      localGitOpenFolder: '打开文件夹',
      localGitOpenFolderDone: '已打开文件夹',
      localGitOpenFolderFail: '打开文件夹失败',
      localGitDetailLoading: '正在读取仓库状态…',
      localGitDetailError: '读取仓库状态失败',
      localGitAheadBehind: '↑{ahead} ↓{behind}',
      localGitCopyBranch: '复制分支名',
      localGitCopyBranchDone: '分支名已复制',
      localGitDefaultRootsHint: '默认扫描 clone 目录与文档目录',
      localGitRootAdded: '已添加目录，正在扫描…',
      localGitPickFolderFail: '无法打开文件资源管理器',
      localGitExplorerHint: '已在文件资源管理器中打开，复制文件夹路径粘贴到输入框后点「添加目录」',
      localGitGraphTitle: 'Git 图谱',
      localGitRemotesTitle: '远端',
      localGitTagsTitle: '标签',
      localGitGraphEmpty: '没有可显示的提交',
      githubBrowseFiles: '浏览文件',
      fileBrowserTitle: '文件浏览',
      fileBrowserEmpty: '没有可预览的文件',
      fileBrowserBinary: '二进制文件，无法预览',
      fileBrowserTruncated: '文件已截断，仅显示部分内容',
      fileBrowserLoading: '正在加载…',
      fileBrowserError: '读取文件失败',
      localGitPull: '拉取',
      localGitFetch: '抓取',
      localGitTerminal: '终端',
      localGitPulled: '已拉取',
      localGitFetched: '已抓取',
      localGitTerminalOpened: '已打开终端',
      localGitCheckout: '切换',
      localGitCheckoutTagHint: '点击切换到该标签（游离 HEAD）',
      localGitCheckoutTagConfirm: '切换到标签「{tag}」？会进入游离 HEAD 状态。',
      localGitConfirm: '确认切换',
      localGitCancel: '取消',
      localGitCheckoutDone: '已切换分支',
      localGitActionFailed: '操作失败：{detail}',
      localGitFavorites: '收藏',
      localGitFavoriteAdd: '添加收藏',
      localGitFavoriteRemove: '取消收藏',
      switchPanelGithub: 'GitHub',
      switchPanelLocal: '本地 Git',
      branchesLabel: '分支',
      tagsLabel: '标签',
      switchFailed: '切换失败',
      switchRef: '切换分支或标签',
      suggestionHint: '点击填入',
      suggestionSourceWorkspace: '来自当前工作区',
      suggestionSourceRemote: '来自远端 Git',
      suggestionApplied: '已填入',
      fileStatusModified: '已修改',
      fileStatusAdded: '新增',
      fileStatusDeleted: '删除',
      fileStatusRenamed: '重命名',
      fileStatusUntracked: '未跟踪',
      fileStatusConflict: '冲突',
      githubPanelLabel: 'GitHub',
      githubPanelSubtitle: '登录状态与权限',
      githubPanelSignedOutHint: '用浏览器登录后可提交与推送',
      githubAccountPanelTitle: 'GitHub 账号',
      githubAccountOpen: '打开账号面板',
      githubBadgeSignedOut: '未登录',
      githubBadgeConnected: '已连接',
      githubLoadingStatusShort: '读取中',
      githubSignInBrowserHint: '会在浏览器打开 GitHub 授权页，并自动复制验证码；需要 repo 与 workflow 权限',
      githubScopesTitle: '权限',
      githubScopeMissingWorkflow: '无 workflow',
      githubTokenKindDevice: '浏览器',
      githubTokenKindPAT: '个人访问令牌',
      githubSignedInAgo: '{when}',
      githubAgoJustNow: '刚刚',
      githubAgoMinutes: '{n} 分钟前',
      githubAgoHours: '{n} 小时前',
      githubAgoDays: '{n} 天前',
      githubMcpOn: '已配置',
      githubMcpOff: '未配置',
      githubMcpHint: '需在进程环境设 DSH_GIT_BAR_GITHUB_TOKEN',
      githubGhTitle: 'GitHub CLI',
      githubGhSync: '同步到 GitHub CLI',
      githubGhSyncing: '同步中…',
      githubGhSynced: '已同步到 GitHub CLI',
      githubGhReady: '已登录 {login}',
      githubGhNotSignedIn: '未登录',
      githubGhMissing: '未找到 gh',
      githubGhMissingHint: '安装 GitHub CLI 后即可让「变更请求」面板共用这次登录',
      githubGhFailed: '同步失败：{detail}',
      githubGhHint: '变更请求与工作树面板通过 gh 读取 PR；同步后两个插件共用同一登录',
      githubRefresh: '刷新',
      githubRelogin: '重新授权',
      githubLogoutConfirm: '确认退出？',
      githubWaitingAuth: '等待你在浏览器中确认…',
      githubCodeExpires: '剩余 {time}',
      githubStepOpened: '已在浏览器打开授权页',
      githubStepCode: '验证码',
      githubLoadingStatus: '正在读取登录状态…',
      githubMetaTokenKind: '登录方式',
      githubMetaSignedIn: '已登录',
      githubWorkflowWarn: '当前授权缺少 workflow 权限，推送 .github/workflows 改动会被拒绝',
      githubPatSecondary: '使用个人访问令牌（PAT）',
      githubPatScopeHint: '需要 repo、workflow 权限',
      githubPatReveal: '显示/隐藏令牌',
      githubCodeCopied: '已复制到剪贴板',
      githubAdvanced: '高级',
      githubDeviceAutoOpened: '已打开浏览器并已复制验证码 {code}',
      githubDeviceReopen: '重新打开浏览器',
      githubDeviceNetwork: '网络暂时不稳定，正在重试…',
      githubDeviceRestart: '登录码已失效（后台可能重启过），请重新点击浏览器登录',
      githubDeviceFailed: '登录失败，请重试',
      githubDeviceMissingClientId: '未配置 GitHub OAuth Client ID',
      githubNewWorkspace: '从 GitHub 新建工作区',
      githubReposPlaceholder: '搜索仓库，或输入 owner/repo',
      githubCloneReposNoMatch: '没有匹配的仓库',
      githubCloneRoot: '克隆根目录',
      githubCloneRootChange: '修改',
      githubCloneTarget: '将克隆到',
      githubCloneScope: '可克隆到本机任意可写目录（默认 ~/dsh-workspaces）；盘符根目录（如 E:\\）可直接作为父目录，仓库会克隆到其下的 <owner>-<repo> 文件夹。',
      githubRootUnwritable: '克隆根目录不可写：{detail}',
      githubRootNotDirectory: '克隆根目录不是文件夹：{detail}',
      githubInvalidRoot: '克隆根目录无效：{detail}',
      githubNetwork: '连接',
      githubNetworkChecking: '检测中…',
      githubNetworkOk: 'GitHub：正常',
      githubNetworkDirect: '直连',
      githubNetworkProxy: '经系统代理 {url}',
      githubNetworkUnreachable: 'GitHub：不可达',
      githubNetworkFailed: '网络检测失败',
      githubNetworkRetest: '重测',
      githubNetworkRow: '网络：{text}（点击重测）',
      githubClonePanelTitle: '从 GitHub 克隆工作区',
      githubCloneProgressTitle: '克隆 {repo}',
      githubCloneProgressDone: '克隆完成',
      githubCloneProgressFailed: '克隆失败：{detail}',
      githubCloneProgressRunning: '正在克隆…',
      githubCloneProgressPreparing: '准备中…',
      githubCloneProgressOpen: '打开工作区',
      githubCloneEntry: '从 GitHub 克隆',
      githubAddressLabel: '仓库地址',
      githubAddressPlaceholder: 'owner/repo 或任意 git 地址',
      githubPreviewAction: '预览',
      githubCreateWorkspace: '创建并打开工作区',
      githubCreating: '创建中…',
      githubClonePanelSignInHint: '未登录也可以克隆公开仓库；搜索仓库或克隆私有仓库需要登录',
      githubPanelSignIn: '登录',
      githubPanelLoginHint: '也可以到状态栏的 Git 胶囊中用浏览器登录',
      githubClonePreview: '将克隆到',
      githubCloneFolder: '目标文件夹',
      githubCloneFolderPlaceholder: '默认使用仓库名',
      githubCloneExists: '该文件夹已存在且非空',
      githubCloneAnonymous: '未登录：只能克隆公开仓库，私有仓库需要登录',
      githubCloneConfirm: '确认克隆',
      githubCloneChangeDir: '修改目录',
      githubCloneNeedsSignIn: '需要登录才能克隆私有仓库',
      githubGoSignIn: '去登录',
      githubSaved: '已保存',
      githubCloneQueued: '排队中',
      githubCloneStarting: '准备中',
      githubCloneCounting: '统计对象',
      githubCloneReceiving: '正在接收对象',
      githubCloneResolving: '解析差异',
      githubCloneFinishing: '收尾',
      githubCloneDone: '克隆完成',
      githubOpenWorkspace: '打开工作区',
      githubCloneRetry: '重试',
      githubCloneFailed: '克隆失败',
      githubRepoNotFound: '仓库不存在或无权访问',
      githubAuthFailed: 'GitHub 授权失败',
      githubReauth: 'GitHub 授权已失效，请重新登录',
      githubUnknownJob: '克隆任务已丢失，请重试',
      githubClone: '克隆并打开',
      githubCloning: '克隆中…',
      githubRepoRequired: '请输入 owner/repo',
      githubClonePathCopied: '克隆完成，路径已复制',
      githubWorkspaceOpened: '已打开新工作区',
      githubIdentityLine: '将以 {login} 身份提交',
      githubIdentityOff: '使用 GitHub 身份提交',
      githubPrivate: '私有',
      githubBadCredentials: '访问令牌无效或缺少 repo 权限',
      githubNetworkError: '网络错误',
      githubLoginFailed: '登录失败：{detail}',
      githubReposFailed: '获取仓库失败：{detail}',
      githubCloneFailed: '克隆失败：{detail}',
      githubNotSignedIn: '请先登录 GitHub',
      githubBadRepo: '无法识别的仓库地址',
      githubTargetExists: '目标目录已存在',
      githubSettingsFailed: '保存设置失败',
      stage: '暂存',
      unstage: '取消暂存',
      discardChanges: '丢弃改动',
      deleteUntracked: '删除',
      copyPath: '复制路径',
      copy: '复制',
      copiedPath: '已复制路径',
      copyFailed: '复制失败',
      useOurs: '用我方',
      useTheirs: '用对方',
      stageAll: '全部暂存',
      confirmDiscard: '丢弃 {path} 的改动？',
      confirmDelete: '删除未跟踪文件 {path}？',
      undoCommit: '撤销上次提交',
      confirmUndo: '撤销提交 {short} {subject}？',
      undone: '已撤销',
      noPreviousCommit: '没有可撤销的提交',
      missingPaths: '操作参数无效',
      untrackedNeedsClean: '未跟踪文件请用删除',
      trackedNeedsDiscard: '已跟踪文件请用丢弃改动',
      conflictedNeedsResolve: '冲突文件请先用我方/对方解决',
      notConflicted: '该文件没有冲突',
      missingSide: '缺少解决方式',
      opFailed: '操作失败',
      justNow: '刚刚',
      pushNow: '推送',
      nothingToPush: '没有可推送的改动',
      pushOnlyHint: '当前无未提交改动，将直接推送 {n} 个提交',
      pushedCount: '已推送 {n} 个提交',
      commitMessage: '提交描述',
      commitMessagePlaceholder: '留空则自动生成提交信息',
      commitOnly: '仅提交',
      commitAndPush: '提交并推送',
      retryPush: '重试推送',
      pushed: '已推送',
      branchLabel: '分支名',
      detachedBranchHint: '游离 HEAD：提交前会创建这个分支',
      detachedNeedsBranch: '游离 HEAD，请填写分支名',
      invalidBranch: '分支名不合法',
      branchExists: '同名分支已存在',
      credentialHint: 'GitHub HTTPS 推送需用 Personal Access Token；SSH 推送填私钥口令',
      credentialUser: '用户名（可选，默认 git）',
      credentialPassword: '密码/令牌',
      committed: '已提交',
      committedPushed: '已提交并推送',
      pushIncomplete: '推送未完成',
      pushReasonSep: '：',
      pushNoRemote: '未配置 git 远端',
      pushOutOfDate: '远端有新提交，请先拉取',
      pushWorkflowScope: '推送被拒：当前 GitHub 授权缺少 workflow 权限。请改用 SSH 推送，或重新授权（含 workflow 作用域）。',
      pushDetached: '分离 HEAD',
      autoCommitHint: '自动生成提交信息、提交并推送到远端',
      autoCommitPending: '提交并推送…',
      nothingToCommit: '没有可提交的改动',
      commitConflicts: '存在冲突，请先解决冲突',
      commitDetached: '分离 HEAD 下无法提交',
      commitFailed: '提交失败',
      close: '关闭',
      back: '返回',
      backToList: '返回列表',
      copyDiff: '复制 diff',
      copyHash: '复制完整哈希',
      copied: '已复制',
      noDiff: '无文本差异',
      truncated: '差异过大，已截断',
      detached: '游离 HEAD',
      loading: '读取中…',
      review: '审查',
      reviewTitle: 'Git 审查',
      ahead: '领先',
      behind: '落后',
      error: '读取失败',
      switchBranch: '切换分支',
      switched: '已切换到',
      switchFailed: '切换失败',
      current: '当前',
      noBranches: '没有本地分支',
      noTarget: '未选择文件',
      commitDetail: '提交详情',
      patch: '补丁',
      files: '文件',
      reviewGuideTitle: '代码审查',
      reviewGuideDescription: '查看工作区与提交中的文件差异',
      pickFileHint: '在胶囊里点一个文件，或从提交详情里点一个文件',
      commitChip: '提交',
      graphTitle: '图谱',
      openGraph: '打开图谱',
      worktrees: '工作树',
      openWorktrees: '打开工作树',
      worktreeCurrent: '主检出',
      worktreeDetached: '游离 HEAD',
      worktreeLocked: '已锁定',
      worktreePrunable: '失效登记',
      worktreeMissing: '目录不存在',
      worktreeCreate: '新建工作树',
      worktreeBranch: '新分支名',
      worktreeBranchPlaceholder: '例如 feat/login-redesign',
      worktreeFrom: '起点',
      worktreeFromHint: '分支、标签或提交哈希，默认 HEAD',
      worktreeTarget: '目标目录',
      worktreeCreateOpen: '创建并打开',
      worktreeCreating: '创建中…',
      worktreeRemove: '移除',
      worktreeRemoveConfirm: '移除这个工作树？目录会删除，分支和提交保留。',
      worktreeRemoving: '移除中…',
      worktreePrune: '清理失效登记',
      worktreePruned: '已清理 {count} 条失效登记',
      worktreeBackfill: '登记旧工作树',
      worktreeBackfilling: '登记中…',
      worktreeBackfilled: '已登记 {n} 个旧工作树',
      worktreeCreated: '已创建工作树 {branch}',
      worktreeRemoved: '工作树已移除',
      worktreeBasedOn: '基于 {branch}',
      worktreeBasedOnHead: '基于当前 HEAD',
      worktreeCheckHint: '勾选后，本会话的第一条消息会在基于该分支的新工作树中运行',
      worktreeContinue: '回到项目目录',
      worktreeContinued: '已切回项目目录 {path}',
      worktreeEnter: '在此工作树继续',
      worktreeEntered: '已切换到工作树 {path}',
      worktreeAlreadyMain: '已经在项目目录中',
      worktreeAlreadyCurrent: '已经在该工作树中',
      worktreeSessionBusy: '会话正忙，稍后再试',
      worktreeOpenWorkspace: '打开为工作区',
      worktreeFromHead: '当前 HEAD',
      worktreePhasePrepare: '准备',
      worktreePhaseCheckout: '创建检出',
      worktreePhaseEnter: '切换目录',
      worktreeProgressTitle: '正在创建工作树…',
      worktreeProgressFailed: '工作树创建失败：{detail}',
      worktreeRetry: '重试',
      worktreeRestore: '重建检出',
      worktreeRestored: '已重建检出 {path}',
      worktreeBranchMissing: '分支已不存在，无法重建',
      stashes: 'Stash',
      stashEmpty: '没有 stash',
      stashMessage: '说明（可选）',
      stashIncludeUntracked: '包含未跟踪文件',
      stashSave: '保存当前改动',
      stashSaved: '已保存到 stash',
      stashSaveConfirm: '确认将当前改动保存到 stash？',
      stashSaveConfirmAction: '确认保存',
      stashNothing: '没有可保存的改动',
      stashApply: '应用',
      stashPop: '弹出',
      stashDrop: '删除',
      stashDropConfirm: '再次点击删除',
      stashApplied: '已应用 {ref}',
      stashPopped: '已弹出 {ref}',
      stashDropped: '已删除 {ref}',
      stashConflict: '有冲突，stash 已保留',
      stashUnknown: 'stash 不存在',
      branchCreate: '新建分支',
      branchNamePlaceholder: '分支名',
      branchSearchPlaceholder: '筛选分支…',
      branchNoMatch: '没有匹配的分支',
      branchFrom: '起点',
      branchCreateSwitch: '创建并切换',
      branchRename: '重命名当前分支',
      branchRenameAction: '重命名',
      branchDelete: '删除分支',
      branchDeleteConfirm: '确认删除',
      branchForceDelete: '强制删除未合并分支',
      branchCreated: '已创建分支 {name}',
      branchDeleted: '已删除分支 {name}',
      branchRenamed: '已重命名为 {name}',
      branchBad: '分支名不合法',
      branchExists: '分支已存在',
      branchUnmerged: '分支尚未合并',
      branchCheckedOut: '分支已被其他工作树占用',
      branchCurrentRefused: '不能删除当前分支',
      branchUnknown: '分支不存在',
      branchSwitchFailed: '切换失败',
      branchStashFailed: '分支已创建，但 stash 失败',
      tags: '标签',
      tagCreate: '创建标签',
      tagNamePlaceholder: '标签名',
      tagMessagePlaceholder: '说明（可选，填写后为附注标签）',
      tagBad: '标签名不合法',
      tagExists: '标签已存在',
      tagCreated: '已创建标签 {name}',
      switchDirtyTitle: '有 {n} 个未提交改动',
      switchStashFirst: '先 stash 再切换',
      stashConfirmTitle: '确认 stash 当前改动并切换到 {branch}？',
      stashConfirmCreateTitle: '确认 stash 当前改动、创建 {branch} 并切换？',
      stashConfirmAction: '确认 stash 并继续',
      stashConfirmHint: '改动会存入 stash，可在 Stash 面板恢复',
      stashConfirmRequired: '需要再次确认 stash，请重试',
      switchDirect: '直接切换',
      switchFailedStashed: '切换失败，改动已存入 stash',
      commitStagedOnly: '仅提交已暂存',
      nothingStaged: '暂存区没有改动',
      pushFollowTags: '包含标签',
      pushForceWithLease: '强制推送（with-lease）',
      pushForceConfirm: '再次点击「推送」确认强制推送',
      cherryPick: 'Cherry-pick',
      cherryPickConfirm: '确认 cherry-pick',
      revert: 'Revert',
      revertConfirm: '确认 revert',
      replayConflict: '有冲突，请在文件列表里解决',
      replayFailed: '操作失败',
      worktreeEmpty: '这个仓库还没有工作树',
      worktreeOfficialHint: '已启用 DSH 官方工作树：这里负责查看与手动清理；新建请用新会话页的「新建工作树」或 create_worktree 工具。',
      worktreeFullHint: '工作树会建在仓库的 .agents/worktrees 下，创建后直接打开为新工作区。',
      worktreeOpenFailed: '打开工作区失败',
      worktreeNoServices: '当前环境缺少 workspaces 服务，无法打开工作区；路径已复制。',
      worktreeBadBranch: '分支名无效',
      worktreeBranchExists: '同名分支已存在',
      worktreePathExists: '目标目录已存在',
      worktreeUnknownFrom: '起点不存在',
      worktreeMainWorktree: '不能移除主检出',
      worktreeDirty: '工作树里有未提交的改动，先提交或丢弃再移除',
      worktreeLockedWorktree: '工作树已锁定，先解锁再移除',
      worktreeNotListed: '这个目录不是本仓库登记的工作树',
      worktreeNotRepo: '当前目录不是 Git 仓库',
      worktreeFailed: '操作失败：{detail}',
      reviewOpened: '已在右侧栏打开审查',
      switchTo: '切换到',
      detachedHead: '游离 HEAD',
      headDetached: '游离 HEAD',
      backToBranch: '回到分支',
      detachedCheckout: '检出该提交（游离 HEAD）',
      checkoutRemote: '检出远端提交（游离 HEAD）',
      confirmDetach: '切换到该版本（游离 HEAD）',
      confirm: '确认',
      cancel: '取消',
      emptyGraph: '还没有提交',
      graphHint: '点击分支切换，点击提交查看版本',
      graphColumnGraph: '图',
      graphColumnDescription: '描述',
      graphColumnDate: '日期',
      graphColumnAuthor: '作者',
      graphColumnCommit: '提交'
    }
    var DICT_EN = {
      branch: 'Branch',
      branches: 'Branches',
      staged: 'Staged',
      unstaged: 'Unstaged',
      untracked: 'Untracked',
      conflict: 'Conflicts',
      conflicts: 'Unresolved conflicts in the working tree',
      commits: 'Recent commits',
      changes: 'changes',
      clean: 'Working tree clean',
      notRepo: 'Not a git repository',
      refresh: 'Refresh',
      autoCommit: 'Auto-commit',
      identifyingWorkspace: 'Identifying workspace',
      searchPlaceholder: 'Search commits: message / author / hash',
      clearSearch: 'Clear search',
      resultCount: '{n} results',
      noResults: 'No matching commits',
      loadMore: 'Load more',
      loadMoreFailed: 'Failed to load more',
      loadingMore: 'Loading…',
      searchFailed: 'Search failed',
      github: 'GitHub',
      githubSignIn: 'Sign in to GitHub',
      githubSignOut: 'Sign out',
      githubConfirmExit: 'Exit',
      githubSignedIn: 'Signed in',
      githubPatLabel: 'Personal access token',
      githubPatHint: 'Needs a token with repo scope. The token is sent once and never stored locally.',
      githubPatSignIn: 'Sign in with token',
      githubPatRequired: 'Paste a token first',
      githubUseBrowser: 'Sign in with browser',
      githubDeviceHint: 'Open the address below in a browser and enter the code:',
      githubDeviceUnavailable: 'Browser sign-in needs an OAuth App client id: add your own or use a PAT',
      githubClientIdLabel: 'OAuth App Client ID',
      githubClientIdPlaceholder: 'Iv1.… or Ov23…',
      githubClientIdHint: 'Leave empty to use the built-in app; saving makes browser sign-in available.',
      githubClientIdCustom: 'Custom',
      githubClientIdActive: 'Custom app in use',
      githubClientIdReset: 'Reset to the built-in app',
      githubClientIdSaved: 'Saved — browser sign-in is ready',
      githubSave: 'Save',
      githubSaving: 'Saving…',
      githubUsePat: 'Use a PAT',
      githubDeviceShipped: 'Uses the built-in app (dsh-git-bar)',
      githubDeviceCode: 'Code',
      githubDeviceWaiting: 'Waiting for authorization…',
      githubDeviceOpen: 'Open verification page',
      githubDeviceExpired: 'The code expired, please try again',
      githubDeviceDenied: 'Authorization denied',
      githubRepoBranches: 'Branches {n}',
      githubRepoTags: 'Tags {n}',
      githubRepoDefaultBranchBadge: 'default',
      githubRepoExpand: 'Expand',
      githubRepoCollapse: 'Collapse',
      githubRepoMore: '+{n}',
      githubRepoDetailLoading: 'Loading repository…',
      githubRepoDetailError: 'Failed to load repository details',
      githubRepoDetailRetry: 'Retry',
      githubRepoCommitTitle: 'Recent commits',
      githubRepoReadmeTitle: 'README',
      githubRepoNoReadme: 'No README',
      githubRepoReadmeTruncated: 'Showing the first 20000 characters only',
      githubRepoCopyClone: 'Copy clone URL',
      githubRepoCopyCloneDone: 'Clone URL copied',
      githubRepoOpenInBrowser: 'Open in browser',
      githubRepoDetailOpen: 'Details',
      githubPullsTitle: 'Pull requests',
      githubPullsRefresh: 'Refresh',
      githubPullsRetry: 'Retry',
      githubPrCreate: 'New PR',
      githubPrSubmitting: 'Creating…',
      githubPrSubmit: 'Create PR',
      githubPrHead: 'Head branch',
      githubPrBase: 'Base branch',
      githubPrTitle: 'Title',
      githubPrBody: 'Description (optional)',
      githubPrDraft: 'Draft',
      githubPrMerge: 'Merge',
      githubPrMergeConfirm: 'Merge PR #{n}?',
      githubPrMergeMethod: 'Merge method',
      githubPrMethodMerge: 'Merge commit',
      githubPrMethodSquash: 'Squash',
      githubPrMethodRebase: 'Rebase',
      githubPrDeleteBranch: 'Delete head branch after merge',
      githubPrMergeConfirmAction: 'Confirm merge',
      githubPrMerging: 'Merging…',
      githubPrStateOpen: 'Open',
      githubPrStateClosed: 'Closed',
      githubPrStateMerged: 'Merged',
      githubPrsEmpty: 'No open pull requests',
      githubPrsEmptyClosed: 'No closed pull requests',
      githubPrCreated: 'Created PR #{n}',
      githubPrMerged: 'Merged PR #{n}',
      githubPrAlreadyMerged: 'PR #{n} is already merged',
      githubPrBranchDeleted: 'Head branch deleted',
      githubPrBranchKept: 'Head branch kept',
      githubPrIncomplete: 'Fill in the title, head branch, and base branch',
      githubPrBranchInvalid: 'Invalid branch name, or head equals base',
      githubPrBodyTooLong: 'Description is too long',
      githubPrInvalid: 'Could not create the PR',
      githubPrNotMergeable: 'The PR cannot be merged',
      githubPrNotOpen: 'The PR is not open',
      githubPrTitleTooLong: 'Title must be 256 characters or fewer',
      githubPrNotFound: 'PR not found or no access',
      githubPrBadMethod: 'Unsupported merge method',
      githubPrBranchProtected: 'Head branch is protected; not deleted',
      githubPrBranchFork: 'Head branch is in a fork; not deleted',
      githubPrBranchBase: 'Head branch is the base/default branch; not deleted',
      githubPrClose: 'Close',
      githubPrCloseConfirm: 'Close PR #{n}?',
      githubPrCloseAction: 'Confirm close',
      githubPrClosed: 'Closed PR #{n}',
      githubPrReopen: 'Reopen',
      githubPrReopenConfirm: 'Reopen PR #{n}?',
      githubPrReopenAction: 'Confirm reopen',
      githubPrReopened: 'Reopened PR #{n}',
      githubPrWorking: 'Working…',
      githubPrMergedCannotChange: 'A merged PR cannot be closed or reopened',
      githubPrPayloadTooLarge: 'Request payload is too large',
      githubRateLimited: 'GitHub rate limit reached; try again later',
      githubForbidden: 'Permission denied (repo scope may be required)',
      githubPrMergeCheck: 'Checking mergeability…',
      githubPrMergeClean: 'Mergeable',
      githubPrMergeConflict: 'Has conflicts; cannot be merged automatically',
      githubPrMergeBlocked: 'Blocked by branch protection or required checks',
      githubPrLoadMore: 'Load more',
      githubPrNoMatch: 'No matching pull requests',
      githubIssuesTitle: 'Issues',
      githubIssuesSearchPlaceholder: 'Filter issues (title/author/label)',
      githubIssuesEmptyOpen: 'No open issues',
      githubIssuesEmptyClosed: 'No closed issues',
      githubIssuesNoMatch: 'No matching issues',
      githubIssuesLoadMore: 'Load more issues',
      githubIssuesLoadFail: 'Failed to load issues',
      githubIssuesRetry: 'Retry',
      githubIssueDetails: 'Details',
      githubIssueHide: 'Hide',
      githubIssueNoBody: 'No description',
      githubIssueNew: 'New issue',
      githubIssueTitlePlaceholder: 'Issue title',
      githubIssueBodyPlaceholder: 'Description (optional, Markdown supported)',
      githubIssueCreateAction: 'Create issue',
      githubIssueCreating: 'Creating…',
      githubIssueCreateFail: 'Could not create the issue (repo write access required)',
      githubIssueCreated: 'Created issue #{n}',
      githubIssueNotFound: 'Issue not found',
      githubNotAnIssue: 'That number is not an issue',
      githubIssueCommentsTitle: 'Comments',
      githubIssueNoComments: 'No comments',
      githubIssuesCommentsFail: 'Failed to load comments',
      githubActionsTitle: 'Actions',
      githubActionsEmpty: 'No workflow runs',
      githubActionsLoadMore: 'Load more runs',
      githubActionsSearchPlaceholder: 'Filter runs (workflow/branch/event/state)',
      githubActionsNoMatch: 'No matching runs',
      githubActionsLoadFail: 'Failed to load Actions runs',
      githubActionsRetry: 'Retry',
      githubActionDetails: 'Details',
      githubRunRerun: 'Re-run',
      githubRunCancel: 'Cancel run',
      githubRunCancelConfirm: 'Confirm cancel',
      githubRunQueued: 'Re-run requested',
      githubRunCancelled: 'Cancellation requested',
      githubRunActionFail: 'Action failed (write access to Actions may be required)',
      githubActionHide: 'Hide',
      githubActionOpenJob: 'Open',
      githubActionsNoJobs: 'No job information',
      githubActionRunNotFound: 'Run not found',
      githubReleasesTitle: 'Releases',
      githubReleaseDraft: 'Draft',
      githubReleasePrerelease: 'Pre-release',
      githubReleaseAll: 'All',
      githubReleaseStable: 'Stable',
      githubReleaseDetails: 'Details',
      githubReleaseHide: 'Hide',
      githubReleaseNoNotes: 'No release notes',
      githubReleaseCopyTag: 'Copy tag',
      githubReleaseTagCopied: 'Tag copied',
      githubReleasesEmpty: 'No releases',
      githubReleasesSearchPlaceholder: 'Filter releases (tag/title/author/notes/state)',
      githubReleasesNoMatch: 'No matching releases',
      githubReleasesLoadMore: 'Load more releases',
      githubReleasesLoadFail: 'Failed to load releases',
      githubReleasesRetry: 'Retry',
      githubPullsMoreFail: 'Failed to load more pull requests; loaded items are kept',
      githubIssuesMoreFail: 'Failed to load more issues; loaded items are kept',
      githubActionsMoreFail: 'Failed to load more runs; loaded items are kept',
      githubReleasesMoreFail: 'Failed to load more releases; loaded items are kept',
      githubPrSearchPlaceholder: 'Filter PRs (title/branch/author)',
      githubPrDetails: 'Details',
      githubPrHide: 'Hide',
      githubPrNoBody: 'No description',
      githubPrFilesTitle: 'Files ({n})',
      githubPrChecksTitle: 'Checks',
      githubPrCommentsTitle: 'Discussion',
      githubPrCommentPlaceholder: 'Write a comment… (Markdown supported)',
      githubPrCommentSubmit: 'Comment',
      githubPrCommentBusy: 'Posting…',
      githubPrCommentDone: 'Comment posted',
      githubPrCommentFail: 'Could not post the comment',
      githubPrApprove: 'Approve',
      githubPrRequestChanges: 'Request changes',
      githubPrReviewApproved: 'Pull request approved',
      githubPrReviewRequested: 'Change request submitted',
      githubPrReviewRejected: 'Review rejected (own PRs or missing write access)',
      githubNeedBody: 'Write something first',
      githubTextTooLong: 'Content is over the length limit',
      githubNeedTitle: 'A title is required',
      githubIssuesDisabled: 'Issues are disabled for this repository',
      githubPayloadTooLarge: 'The request body is too large',
      githubTimeout: 'Request timed out; try again',
      githubIssueCommentDone: 'Comment posted',
      githubPrNoComments: 'No comments or reviews yet',
      githubPrReviewsLoadFail: 'Failed to load reviews',
      githubPrCommentCount: '{n} comments',
      githubCheckSuccess: 'Passed',
      githubCheckFailure: 'Failed',
      githubCheckCancelled: 'Cancelled',
      githubCheckSkipped: 'Skipped',
      githubCheckTimedOut: 'Timed out',
      githubCheckNeutral: 'Neutral',
      githubCheckInProgress: 'In progress',
      githubCheckQueued: 'Queued',
      githubCheckRequested: 'Requested',
      githubCheckWaiting: 'Waiting',
      githubCheckPending: 'Pending',
      githubCheckActionRequired: 'Action required',
      githubCheckStale: 'Stale',
      githubCheckStartupFailure: 'Startup failed',
      githubCheckCompleted: 'Completed',
      githubReviewApproved: 'Approved',
      githubReviewChangesRequested: 'Changes requested',
      githubReviewCommented: 'Commented',
      githubReviewDismissed: 'Dismissed',
      githubReviewPending: 'Pending',
      githubRepoOpenSite: 'Open homepage',
      githubRepoNotFound: 'Repository not found or not accessible',
      githubRepoBadName: 'Invalid repository name',
      githubRepoStatIssues: 'Open issues {n}',
      githubRepoStatSize: 'Size {n} KB',
      githubRepoDefaultBranch: 'Default branch {branch}',
      githubLatestPush: 'pushed {when}',
      githubStatInline: '{value} {label}',
      githubContribTitle: '{n} contributions in the last year',
      githubContribLess: 'Less',
      githubContribMore: 'More',
      githubContribEmpty: 'No contributions in the last year',
      githubContribSignIn: 'Sign in to see contributions',
      githubContribLoadFail: 'Failed to load contributions',
      githubRecentActivity: 'Recent activity',
      githubOrgsMissingScope: 'Missing read:org scope — organizations unavailable',
      githubOrgsEmpty: 'No organizations',
      githubOrgsEmptyHint: 'GitHub reported 0 organizations. Private memberships need the organization to approve this OAuth App, or the membership must be public.',
      githubOrgsApproval: 'Open organization access',
      githubStatFollowing: 'Following',
      githubStatFollowers: 'Followers',
      githubStatPublicRepos: 'Public repos',
      githubStatPrivateRepos: 'Private repos',
      githubStatGists: 'Gists',
      githubReloginShort: 'Re-authorize',
      githubRefreshPending: 'Refreshing…',
      githubRetestPending: 'Testing…',
      githubRefreshed: 'Refreshed',
      githubRetestOk: '{mode} · {ms}ms',
      githubRetestFail: 'Re-test failed: network unreachable',
      githubLastRefresh: 'Last refresh: {when}',
      githubTabRepos: 'Repositories',
      githubTabActivity: 'Activity',
      githubOrgsTitle: 'Organizations',
      githubActivityTotal: 'Latest {n} events',
      githubActivityEmpty: 'No public activity yet',
      githubActivitySignIn: 'Sign in to see activity',
      githubEventPush: 'Pushed {n} commits to {repo}',
      githubEventCreate: 'Created {what} {ref} @ {repo}',
      githubEventIssues: 'Opened issue #{ref} @ {repo}',
      githubEventPullRequest: 'PR #{ref} @ {repo}',
      githubEventWatch: 'Starred {repo}',
      githubEventFork: 'Forked {repo}',
      githubEventComment: 'Commented on {repo}',
      githubEventRelease: 'Released {ref} @ {repo}',
      githubEventDelete: 'Deleted {ref} @ {repo}',
      githubEventOther: '{type} @ {repo}',
      githubEventBranchPush: 'Pushed branch {ref} to {repo}',
      githubEventShortPush: 'Push',
      githubEventShortCreate: 'Create',
      githubEventShortIssues: 'Issue',
      githubEventShortPullRequest: 'PR',
      githubEventShortWatch: 'Star',
      githubEventShortFork: 'Fork',
      githubEventShortComment: 'Comment',
      githubEventShortRelease: 'Release',
      githubEventShortDelete: 'Delete',
      githubEventShortOther: 'Other',
      githubFollowers: '{n} followers',
      githubFollowing: '{n} following',
      githubPublicRepos: '{n} public repos',
      githubPrivateRepos: '{n} private repos',
      githubGists: 'Gists {n}',
      githubOrgs: 'Organizations',
      githubHireable: 'Hireable',
      githubFilterAll: 'All',
      githubFilterPublic: 'Public',
      githubFilterPrivate: 'Private',
      githubFilterArchived: 'Archived',
      githubSortPushed: 'Recently pushed',
      githubSortName: 'Name',
      githubSortStars: 'Stars',
      githubTopLanguages: 'Top languages: {list}',
      githubNoMatchFilter: 'No repositories match this filter',
      githubRepoStars: '★ {n}',
      githubRepoForks: '⑂ {n}',
      githubRepoPushed: 'pushed {when}',
      githubArchivedBadge: 'Archived',
      githubForkBadge: 'fork',
      githubStatLine: 'Stats',
      githubMyRepos: 'My repositories',
      githubReposCount: '{total} total · {public} public · {private} private',
      githubReposEmpty: 'No repositories yet',
      githubReposMore: 'Showing the latest 100 only',
      githubReposSignIn: 'Sign in to see your repositories',
      githubPrivateBadge: 'Private',
      githubPublicBadge: 'Public',
      githubRepoClone: 'Clone',
      githubRepoOpen: 'Open',
      githubRepoUpdated: 'updated {when}',
      githubJoinedAt: 'Joined {when}',
      githubPanelOpenFull: 'Open the full panel',
      githubProfileFollowers: '{n} followers',
      githubProfileFollowing: '{n} following',
      githubLinkCopied: 'Link copied',
      localGitPanelLabel: 'Local Git',
      localGitTitle: 'Local Git',
      localGitSubtitle: '{repos} repos · scanned {dirs} dirs · {ms}ms',
      localGitRefresh: 'Refresh',
      localGitRefreshPending: 'Scanning…',
      localGitRoots: 'Scan roots',
      localGitAddRoot: 'Add root',
      localGitAddRootPlaceholder: 'Directory to scan',
      localGitRemoveRoot: 'Remove root',
      localGitScan: 'Scan',
      localGitSearchPlaceholder: 'Search name / path / remote',
      localGitSortRecent: 'Recent commit',
      localGitSortName: 'Name',
      localGitOpenWorkspace: 'Open workspace',
      localGitCopyPath: 'Copy path',
      localGitCopied: 'Path copied',
      localGitDirty: '{n} changes',
      localGitEmpty: 'No git repositories found — add a root and scan again',
      localGitError: 'Scan failed',
      localGitRetry: 'Retry',
      localGitTruncated: 'Scan hit the limit — showing partial results',
      localGitDetail: 'Repository details',
      localGitBack: 'Back',
      localGitChanges: 'Changes',
      localGitClean: 'Working tree clean',
      localGitCommitsTitle: 'Recent commits',
      localGitBranchTitle: 'Branches',
      localGitRepoInfo: 'Repository',
      localGitHead: 'HEAD',
      localGitRemote: 'Remote',
      localGitOpenFolder: 'Open folder',
      localGitOpenFolderDone: 'Folder opened',
      localGitOpenFolderFail: 'Could not open the folder',
      localGitDetailLoading: 'Reading repository state…',
      localGitDetailError: 'Could not read the repository state',
      localGitAheadBehind: '↑{ahead} ↓{behind}',
      localGitCopyBranch: 'Copy branch name',
      localGitCopyBranchDone: 'Branch name copied',
      localGitDefaultRootsHint: 'Scans the clone and documents directories by default',
      localGitRootAdded: 'Folder added — scanning…',
      localGitPickFolderFail: 'Could not open the file manager',
      localGitExplorerHint: 'Opened the file manager — copy the folder path, paste it here and click Add',
      localGitGraphTitle: 'Git graph',
      localGitRemotesTitle: 'Remotes',
      localGitTagsTitle: 'Tags',
      localGitGraphEmpty: 'No commits to show',
      githubBrowseFiles: 'Browse files',
      fileBrowserTitle: 'Files',
      fileBrowserEmpty: 'No files to preview',
      fileBrowserBinary: 'Binary file — cannot preview',
      fileBrowserTruncated: 'File truncated — showing partial content',
      fileBrowserLoading: 'Loading…',
      fileBrowserError: 'Could not read the file',
      localGitPull: 'Pull',
      localGitFetch: 'Fetch',
      localGitTerminal: 'Terminal',
      localGitPulled: 'Pulled',
      localGitFetched: 'Fetched',
      localGitTerminalOpened: 'Terminal opened',
      localGitCheckout: 'Checkout',
      localGitCheckoutTagHint: 'Checkout this tag (detached HEAD)',
      localGitCheckoutTagConfirm: 'Switch to tag "{tag}"? This enters detached HEAD.',
      localGitConfirm: 'Switch',
      localGitCancel: 'Cancel',
      localGitCheckoutDone: 'Branch switched',
      localGitActionFailed: 'Action failed: {detail}',
      localGitFavorites: 'Favorites',
      localGitFavoriteAdd: 'Add to favorites',
      localGitFavoriteRemove: 'Remove from favorites',
      switchPanelGithub: 'GitHub',
      switchPanelLocal: 'Local Git',
      branchesLabel: 'Branch',
      tagsLabel: 'Tag',
      switchFailed: 'Switch failed',
      switchRef: 'Switch branch or tag',
      suggestionHint: 'Click to insert',
      suggestionSourceWorkspace: 'From the current workspace',
      suggestionSourceRemote: 'From remote Git',
      suggestionApplied: 'Inserted',
      fileStatusModified: 'Modified',
      fileStatusAdded: 'Added',
      fileStatusDeleted: 'Deleted',
      fileStatusRenamed: 'Renamed',
      fileStatusUntracked: 'Untracked',
      fileStatusConflict: 'Conflict',
      githubPanelLabel: 'GitHub',
      githubPanelSubtitle: 'sign-in and scopes',
      githubPanelSignedOutHint: 'Sign in to commit and push',
      githubAccountPanelTitle: 'GitHub account',
      githubAccountOpen: 'Open the account panel',
      githubBadgeSignedOut: 'Not signed in',
      githubBadgeConnected: 'Connected',
      githubLoadingStatusShort: 'Loading',
      githubSignInBrowserHint: 'Opens the GitHub authorization page in your browser and copies the code automatically; requires repo and workflow scopes',
      githubScopesTitle: 'Scopes',
      githubScopeMissingWorkflow: 'No workflow',
      githubTokenKindDevice: 'Browser',
      githubTokenKindPAT: 'Personal access token',
      githubSignedInAgo: '{when}',
      githubAgoJustNow: 'just now',
      githubAgoMinutes: '{n} min ago',
      githubAgoHours: '{n} h ago',
      githubAgoDays: '{n} d ago',
      githubMcpOn: 'Configured',
      githubMcpOff: 'Not configured',
      githubMcpHint: 'Set DSH_GIT_BAR_GITHUB_TOKEN in the process environment',
      githubGhTitle: 'GitHub CLI',
      githubGhSync: 'Sync to GitHub CLI',
      githubGhSyncing: 'Syncing…',
      githubGhSynced: 'Synced to GitHub CLI',
      githubGhReady: 'Signed in as {login}',
      githubGhNotSignedIn: 'Not signed in',
      githubGhMissing: 'gh not found',
      githubGhMissingHint: 'Install the GitHub CLI so the change-request panel can share this sign-in',
      githubGhFailed: 'Sync failed: {detail}',
      githubGhHint: 'The change request & worktree panel reads pull requests through gh; syncing makes both plugins share one sign-in',
      githubRefresh: 'Refresh',
      githubRelogin: 'Re-authorize',
      githubLogoutConfirm: 'Sign out?',
      githubWaitingAuth: 'Waiting for your confirmation in the browser…',
      githubCodeExpires: '{time} left',
      githubStepOpened: 'Authorization page opened in the browser',
      githubStepCode: 'Code',
      githubLoadingStatus: 'Reading sign-in status…',
      githubMetaTokenKind: 'Sign-in method',
      githubMetaSignedIn: 'Signed in',
      githubWorkflowWarn: 'This grant has no workflow scope; pushes touching .github/workflows will be rejected',
      githubPatSecondary: 'Use a personal access token (PAT)',
      githubPatScopeHint: 'Requires repo and workflow scopes',
      githubPatReveal: 'Show/hide token',
      githubCodeCopied: 'Copied to the clipboard',
      githubAdvanced: 'Advanced',
      githubDeviceAutoOpened: 'Opened the browser and copied code {code}',
      githubDeviceReopen: 'Open the browser again',
      githubDeviceNetwork: 'Network hiccup — retrying…',
      githubDeviceRestart: 'The code expired (the backend may have restarted). Click browser sign-in again.',
      githubDeviceFailed: 'Sign-in failed, please try again',
      githubDeviceMissingClientId: 'No GitHub OAuth client id configured',
      githubNewWorkspace: 'New workspace from GitHub',
      githubReposPlaceholder: 'Search repos, or type owner/repo',
      githubCloneReposNoMatch: 'No matching repositories',
      githubCloneRoot: 'Clone root',
      githubCloneRootChange: 'Change',
      githubCloneTarget: 'Will clone to',
      githubCloneScope: 'Any writable local folder works (default ~/dsh-workspaces); a drive root such as E:\\ can be the parent directly, and the repo lands in <owner>-<repo> under it.',
      githubRootUnwritable: 'Clone root is not writable: {detail}',
      githubRootNotDirectory: 'Clone root is not a folder: {detail}',
      githubInvalidRoot: 'Clone root is invalid: {detail}',
      githubNetwork: 'Connection',
      githubNetworkChecking: 'Checking…',
      githubNetworkOk: 'GitHub: OK',
      githubNetworkDirect: 'direct',
      githubNetworkProxy: 'via system proxy {url}',
      githubNetworkUnreachable: 'GitHub: unreachable',
      githubNetworkFailed: 'Network check failed',
      githubNetworkRetest: 'Re-test',
      githubNetworkRow: 'Network: {text} (click to re-test)',
      githubClonePanelTitle: 'Clone a workspace from GitHub',
      githubCloneProgressTitle: 'Cloning {repo}',
      githubCloneProgressDone: 'Clone complete',
      githubCloneProgressFailed: 'Clone failed: {detail}',
      githubCloneProgressRunning: 'Cloning…',
      githubCloneProgressPreparing: 'Preparing…',
      githubCloneProgressOpen: 'Open workspace',
      githubCloneEntry: 'Clone from GitHub',
      githubAddressLabel: 'Repository address',
      githubAddressPlaceholder: 'owner/repo or any git URL',
      githubPreviewAction: 'Preview',
      githubCreateWorkspace: 'Create and open workspace',
      githubCreating: 'Creating…',
      githubClonePanelSignInHint: 'Public repositories can be cloned without signing in; search or private repos need sign-in',
      githubPanelSignIn: 'Sign in',
      githubPanelLoginHint: 'You can also sign in with the browser from the Git capsule in the status bar',
      githubClonePreview: 'Will clone to',
      githubCloneFolder: 'Target folder',
      githubCloneFolderPlaceholder: 'Repository name by default',
      githubCloneExists: 'This folder already exists and is not empty',
      githubCloneAnonymous: 'Not signed in: only public repositories can be cloned; private ones need sign-in',
      githubCloneConfirm: 'Clone',
      githubCloneChangeDir: 'Change directory',
      githubCloneNeedsSignIn: 'Sign in to clone private repositories',
      githubGoSignIn: 'Sign in',
      githubSaved: 'Saved',
      githubCloneQueued: 'Queued',
      githubCloneStarting: 'Starting',
      githubCloneCounting: 'Counting objects',
      githubCloneReceiving: 'Receiving objects',
      githubCloneResolving: 'Resolving deltas',
      githubCloneFinishing: 'Finishing',
      githubCloneDone: 'Clone complete',
      githubOpenWorkspace: 'Open workspace',
      githubCloneRetry: 'Retry',
      githubCloneFailed: 'Clone failed',
      githubRepoNotFound: 'Repository not found or not accessible',
      githubAuthFailed: 'GitHub authorization failed',
      githubReauth: 'GitHub authorization expired, sign in again',
      githubUnknownJob: 'The clone job is gone, please retry',
      githubClone: 'Clone and open',
      githubCloning: 'Cloning…',
      githubRepoRequired: 'Type owner/repo',
      githubClonePathCopied: 'Cloned — path copied',
      githubWorkspaceOpened: 'Opened the new workspace',
      githubIdentityLine: 'Committing as {login}',
      githubIdentityOff: 'Commit with the GitHub identity',
      githubPrivate: 'Private',
      githubBadCredentials: 'Invalid token or missing repo scope',
      githubNetworkError: 'Network error',
      githubLoginFailed: 'Sign-in failed: {detail}',
      githubReposFailed: 'Loading repositories failed: {detail}',
      githubCloneFailed: 'Clone failed: {detail}',
      githubNotSignedIn: 'Sign in to GitHub first',
      githubBadRepo: 'Unrecognized repository address',
      githubTargetExists: 'Target directory already exists',
      githubSettingsFailed: 'Saving the setting failed',
      stage: 'Stage',
      unstage: 'Unstage',
      discardChanges: 'Discard changes',
      deleteUntracked: 'Delete',
      copyPath: 'Copy path',
      copy: 'Copy',
      copiedPath: 'Path copied',
      copyFailed: 'Copy failed',
      useOurs: 'Use ours',
      useTheirs: 'Use theirs',
      stageAll: 'Stage all',
      confirmDiscard: 'Discard changes to {path}?',
      confirmDelete: 'Delete untracked file {path}?',
      undoCommit: 'Undo last commit',
      confirmUndo: 'Undo commit {short} {subject}?',
      undone: 'Undone',
      noPreviousCommit: 'No commit to undo',
      missingPaths: 'Invalid operation arguments',
      untrackedNeedsClean: 'Use delete for untracked files',
      trackedNeedsDiscard: 'Use discard for tracked files',
      conflictedNeedsResolve: 'Resolve conflicts with ours/theirs first',
      notConflicted: 'This file has no conflict',
      missingSide: 'Missing resolve side',
      opFailed: 'Operation failed',
      justNow: 'Just now',
      pushNow: 'Push',
      nothingToPush: 'Nothing to push',
      pushOnlyHint: 'No uncommitted changes; pushing {n} commits directly',
      pushedCount: 'Pushed {n} commits',
      commitMessage: 'Commit message',
      commitMessagePlaceholder: 'Leave empty to generate the message automatically',
      commitOnly: 'Commit only',
      commitAndPush: 'Commit & push',
      retryPush: 'Retry push',
      pushed: 'Pushed',
      branchLabel: 'Branch name',
      detachedBranchHint: 'Detached HEAD: this branch is created before committing',
      detachedNeedsBranch: 'Detached HEAD, please enter a branch name',
      invalidBranch: 'Invalid branch name',
      branchExists: 'Branch already exists',
      credentialHint: 'GitHub HTTPS pushes need a Personal Access Token; SSH pushes need the private-key passphrase',
      credentialUser: 'Username (optional, defaults to git)',
      credentialPassword: 'Password / token',
      committed: 'Committed',
      committedPushed: 'Committed & pushed',
      pushIncomplete: 'Push incomplete',
      pushReasonSep: ': ',
      pushNoRemote: 'No git remote configured',
      pushOutOfDate: 'Remote has newer commits, pull first',
      pushWorkflowScope: 'Push refused: this GitHub grant has no workflow scope. Push over SSH, or re-authorize with the workflow scope.',
      pushDetached: 'Detached HEAD',
      autoCommitHint: 'Generate a commit message, commit and push to the remote',
      autoCommitPending: 'Committing & pushing…',
      nothingToCommit: 'Nothing to commit',
      commitConflicts: 'Resolve conflicts before committing',
      commitDetached: 'Cannot commit while HEAD is detached',
      commitFailed: 'Commit failed',
      close: 'Close',
      back: 'Back',
      backToList: 'Back to list',
      copyDiff: 'Copy diff',
      copyHash: 'Copy full hash',
      copied: 'Copied',
      noDiff: 'No textual diff',
      truncated: 'Diff too large, truncated',
      detached: 'Detached HEAD',
      loading: 'Loading…',
      review: 'Review',
      reviewTitle: 'Git review',
      ahead: 'Ahead',
      behind: 'Behind',
      error: 'Failed to read',
      switchBranch: 'Switch branch',
      switched: 'Switched to',
      switchFailed: 'Switch failed',
      current: 'Current',
      noBranches: 'No local branches',
      noTarget: 'No file selected',
      commitDetail: 'Commit detail',
      patch: 'Patch',
      files: 'Files',
      reviewGuideTitle: 'Code review',
      reviewGuideDescription: 'Review workspace and commit file diffs',
      pickFileHint: 'Open a file from the capsule or from a commit',
      commitChip: 'Commit',
      graphTitle: 'Graph',
      openGraph: 'Open graph',
      worktrees: 'Worktrees',
      openWorktrees: 'Open worktrees',
      worktreeCurrent: 'Main checkout',
      worktreeDetached: 'Detached HEAD',
      worktreeLocked: 'Locked',
      worktreePrunable: 'Stale entry',
      worktreeMissing: 'Directory missing',
      worktreeCreate: 'New worktree',
      worktreeBranch: 'New branch',
      worktreeBranchPlaceholder: 'e.g. feat/login-redesign',
      worktreeFrom: 'Start point',
      worktreeFromHint: 'Branch, tag or commit; defaults to HEAD',
      worktreeTarget: 'Target directory',
      worktreeCreateOpen: 'Create and open',
      worktreeCreating: 'Creating…',
      worktreeRemove: 'Remove',
      worktreeRemoveConfirm: 'Remove this worktree? The directory goes, the branch and its commits stay.',
      worktreeRemoving: 'Removing…',
      worktreePrune: 'Prune stale entries',
      worktreePruned: 'Pruned {count} stale entries',
      worktreeBackfill: 'Register old worktrees',
      worktreeBackfilling: 'Registering…',
      worktreeBackfilled: 'Registered {n} old worktrees',
      worktreeCreated: 'Created worktree {branch}',
      worktreeRemoved: 'Worktree removed',
      worktreeBasedOn: 'From {branch}',
      worktreeBasedOnHead: 'From the current HEAD',
      worktreeCheckHint: 'When checked, the first message of this Session runs in a new worktree based on this branch',
      worktreeContinue: 'Continue in project',
      worktreeContinued: 'Continued in the project directory {path}',
      worktreeEnter: 'Continue in this worktree',
      worktreeEntered: 'Switched to worktree {path}',
      worktreeAlreadyMain: 'Already in the project directory',
      worktreeAlreadyCurrent: 'Already in this worktree',
      worktreeSessionBusy: 'The Session is busy, try again shortly',
      worktreeOpenWorkspace: 'Open as workspace',
      worktreeFromHead: 'Current HEAD',
      worktreePhasePrepare: 'Preparing',
      worktreePhaseCheckout: 'Creating checkout',
      worktreePhaseEnter: 'Entering checkout',
      worktreeProgressTitle: 'Creating a worktree…',
      worktreeProgressFailed: 'Worktree creation failed: {detail}',
      worktreeRetry: 'Retry',
      worktreeRestore: 'Restore checkout',
      worktreeRestored: 'Restored checkout {path}',
      worktreeBranchMissing: 'The branch no longer exists, so it cannot be restored',
      stashes: 'Stashes',
      stashEmpty: 'No stashes',
      stashMessage: 'Message (optional)',
      stashIncludeUntracked: 'Include untracked files',
      stashSave: 'Stash changes',
      stashSaved: 'Saved to the stash',
      stashSaveConfirm: 'Save the current changes to the stash?',
      stashSaveConfirmAction: 'Confirm save',
      stashNothing: 'Nothing to stash',
      stashApply: 'Apply',
      stashPop: 'Pop',
      stashDrop: 'Drop',
      stashDropConfirm: 'Click again to drop',
      stashApplied: 'Applied {ref}',
      stashPopped: 'Popped {ref}',
      stashDropped: 'Dropped {ref}',
      stashConflict: 'Conflicts detected; the stash was kept',
      stashUnknown: 'That stash does not exist',
      branchCreate: 'New branch',
      branchNamePlaceholder: 'Branch name',
      branchSearchPlaceholder: 'Filter branches…',
      branchNoMatch: 'No matching branches',
      branchFrom: 'From',
      branchCreateSwitch: 'Create and switch',
      branchRename: 'Rename current branch',
      branchRenameAction: 'Rename',
      branchDelete: 'Delete branch',
      branchDeleteConfirm: 'Confirm delete',
      branchForceDelete: 'Force delete unmerged branch',
      branchCreated: 'Created branch {name}',
      branchDeleted: 'Deleted branch {name}',
      branchRenamed: 'Renamed to {name}',
      branchBad: 'Invalid branch name',
      branchExists: 'That branch already exists',
      branchUnmerged: 'The branch is not fully merged',
      branchCheckedOut: 'The branch is checked out in another worktree',
      branchCurrentRefused: 'The current branch cannot be deleted',
      branchUnknown: 'That branch does not exist',
      branchSwitchFailed: 'Switching failed',
      branchStashFailed: 'The branch was created, but stashing failed',
      tags: 'Tags',
      tagCreate: 'Create tag',
      tagNamePlaceholder: 'Tag name',
      tagMessagePlaceholder: 'Message (optional, annotated tag)',
      tagBad: 'Invalid tag name',
      tagExists: 'That tag already exists',
      tagCreated: 'Created tag {name}',
      switchDirtyTitle: '{n} uncommitted changes',
      switchStashFirst: 'Stash first, then switch',
      stashConfirmTitle: 'Stash the current changes and switch to {branch}?',
      stashConfirmCreateTitle: 'Stash the current changes, create {branch}, and switch?',
      stashConfirmAction: 'Stash and continue',
      stashConfirmHint: 'The changes go to the stash; restore them from the Stash panel',
      stashConfirmRequired: 'Stashing needs a second confirmation; please retry',
      switchDirect: 'Switch directly',
      switchFailedStashed: 'Switch failed; changes were saved to the stash',
      commitStagedOnly: 'Commit staged only',
      nothingStaged: 'Nothing is staged',
      pushFollowTags: 'Include tags',
      pushForceWithLease: 'Force push (with-lease)',
      pushForceConfirm: 'Click Push again to confirm the force push',
      cherryPick: 'Cherry-pick',
      cherryPickConfirm: 'Confirm cherry-pick',
      revert: 'Revert',
      revertConfirm: 'Confirm revert',
      replayConflict: 'Conflicts detected; resolve them in the file list',
      replayFailed: 'The operation failed',
      worktreeEmpty: 'This repository has no worktrees yet',
      worktreeOfficialHint: 'DSH’s official worktrees are enabled: this panel lists and cleans them up; create new ones from the new-session “New worktree” option or the create_worktree tool.',
      worktreeFullHint: 'Worktrees live under .agents/worktrees in the repository and open as a new workspace right after creation.',
      worktreeOpenFailed: 'Could not open the workspace',
      worktreeNoServices: 'The workspaces service is unavailable here; the path was copied instead.',
      worktreeBadBranch: 'Invalid branch name',
      worktreeBranchExists: 'That branch already exists',
      worktreePathExists: 'The target directory already exists',
      worktreeUnknownFrom: 'Unknown start point',
      worktreeMainWorktree: 'The main checkout cannot be removed',
      worktreeDirty: 'The worktree has uncommitted changes; commit or discard them first',
      worktreeLockedWorktree: 'The worktree is locked; unlock it first',
      worktreeNotListed: 'That directory is not a registered worktree of this repository',
      worktreeNotRepo: 'The current directory is not a Git repository',
      worktreeFailed: 'Operation failed: {detail}',
      reviewOpened: 'Opened in the review tab',
      switchTo: 'Switch to',
      detachedHead: 'Detached HEAD',
      headDetached: 'Detached HEAD',
      backToBranch: 'Back to branch',
      detachedCheckout: 'Check out this commit (detached HEAD)',
      checkoutRemote: 'Check out the remote commit (detached HEAD)',
      confirmDetach: 'Check out this version (detached HEAD)',
      confirm: 'Confirm',
      cancel: 'Cancel',
      emptyGraph: 'No commits yet',
      graphHint: 'Click a branch to switch, a commit to check out',
      graphColumnGraph: 'Graph',
      graphColumnDescription: 'Description',
      graphColumnDate: 'Date',
      graphColumnAuthor: 'Author',
      graphColumnCommit: 'Commit'
    }
    var DICTS = { zh: DICT_ZH, en: DICT_EN }
    var FALLBACK_DICT = DICT_ZH

    // ── motion (read once at module scope, refreshed by the capsule) ──────
    var REDUCED_MOTION = false
    var reducedMotionQuery = null

    function readReducedMotion() {
      var matched = false
      try {
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
          var query = window.matchMedia('(prefers-reduced-motion: reduce)')
          if (query && !reducedMotionQuery) reducedMotionQuery = query
          matched = Boolean(query && query.matches === true)
        }
      } catch (error) {
        matched = false
      }
      return matched
    }

    REDUCED_MOTION = readReducedMotion()

    function motionMs(milliseconds) {
      return REDUCED_MOTION ? 0 : milliseconds
    }

    /** Classes plus the closing flag the popover renders from. */
    function stateFor(open, closing) {
      var isOpen = open === true
      var isClosing = closing === true
      var animating = isOpen && !isClosing && !REDUCED_MOTION
      return {
        open: isOpen,
        closing: isClosing,
        animating: animating,
        className: isClosing ? 'gitbar-panel-closing' : animating ? 'gitbar-panel-anim' : ''
      }
    }

    /** Re-check the reduced-motion preference for the capsule's lifetime. */
    function watchReducedMotion() {
      var query = reducedMotionQuery
      if (!query) {
        readReducedMotion()
        query = reducedMotionQuery
      }
      if (!query) return function () {}
      function onChange(event) {
        try {
          REDUCED_MOTION = event && typeof event.matches === 'boolean' ? event.matches : readReducedMotion()
        } catch (error) {
          REDUCED_MOTION = false
        }
      }
      try {
        if (typeof query.addEventListener === 'function') {
          query.addEventListener('change', onChange)
          return function () {
            try {
              query.removeEventListener('change', onChange)
            } catch (error) {
              /* ignore */
            }
          }
        }
        if (typeof query.addListener === 'function') {
          query.addListener(onChange)
          return function () {
            try {
              query.removeListener(onChange)
            } catch (error) {
              /* ignore */
            }
          }
        }
      } catch (error) {
        return function () {}
      }
      return function () {}
    }

    // ── locale plumbing (bound lazily; falls back to the zh dictionary) ───
    var rootCtx = null
    var translator = null
    var localeRegistered = false

    function localeService() {
      var locale = null
      try {
        if (rootCtx && typeof rootCtx.get === 'function') locale = rootCtx.get('locale')
      } catch (error) {
        locale = null
      }
      if (!locale) {
        try {
          locale = rootCtx && rootCtx.locale ? rootCtx.locale : null
        } catch (error) {
          locale = null
        }
      }
      return locale || null
    }

    function bindTranslator() {
      if (translator) return translator
      var locale = localeService()
      if (!locale) return null
      try {
        if (!localeRegistered && typeof locale.register === 'function') {
          localeRegistered = true
          var register = function () {
            try {
              return locale.register(NS, DICTS)
            } catch (error) {
              localeRegistered = false
              return undefined
            }
          }
          if (rootCtx && typeof rootCtx.effect === 'function') rootCtx.effect(register, 'dsh-git-bar: dictionaries')
          else register()
        }
        if (typeof locale.bind === 'function') {
          var bound = locale.bind(NS)
          if (typeof bound === 'function') translator = bound
          else if (bound && typeof bound.t === 'function') {
            translator = function (key) {
              return bound.t(key)
            }
          }
        }
      } catch (error) {
        translator = null
      }
      return translator
    }

    /** The active language tag for Intl (zh-CN / en), best effort. */
    function localeTag() {
      try {
        var service = localeService()
        if (service) {
          var direct = service.locale || service.language || service.current || service.tag || null
          if (typeof direct === 'string' && direct) return direct
          if (direct && typeof direct.locale === 'string') return direct.locale
          if (typeof service.getLocale === 'function') {
            var fetched = service.getLocale()
            if (typeof fetched === 'string' && fetched) return fetched
            if (fetched && typeof fetched.locale === 'string') return fetched.locale
          }
        }
      } catch (error) {
        /* fall through to the probe */
      }
      try {
        var probe = translate('clean')
        if (probe && probe === DICTS.zh.clean) return 'zh-CN'
        if (probe && probe === DICTS.en.clean) return 'en'
      } catch (error) {
        /* keep the default */
      }
      return 'zh-CN'
    }

    /**
     * A commit time for humans: just now / N minutes / N hours / N days ago,
     * then an absolute date after 30 days. Falls back to the git `when`.
     */
    function formatWhen(iso, when) {
      var fallback = toText(when)
      var text = toText(iso)
      if (!text) return fallback
      try {
        var parsed = Date.parse(text)
        if (isNaN(parsed)) return fallback
        var seconds = (Date.now() - parsed) / 1000
        var abs = Math.abs(seconds)
        if (abs < 60) return translate('justNow')
        var tag = localeTag()
        var relative = typeof Intl !== 'undefined' && typeof Intl.RelativeTimeFormat === 'function' ? new Intl.RelativeTimeFormat(tag, { numeric: 'always' }) : null
        if (abs < 3600) return relative ? relative.format(-Math.round(seconds / 60), 'minute') : fallback
        if (abs < 86400) return relative ? relative.format(-Math.round(seconds / 3600), 'hour') : fallback
        if (abs < 30 * 86400) return relative ? relative.format(-Math.round(seconds / 86400), 'day') : fallback
        var date = new Date(parsed)
        var dateTag = /^en/i.test(tag) ? 'en-US' : 'zh-CN'
        if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
          return new Intl.DateTimeFormat(dateTag, { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
        }
        return fallback
      } catch (error) {
        return fallback
      }
    }

    /** Every visible string goes through here; never throws, never returns ''. */
    function translate(key) {
      var bound = translator || bindTranslator()
      if (bound) {
        try {
          var value = bound(key)
          if (typeof value === 'string' && value.length > 0) return value
        } catch (error) {
          /* fall through to the built-in dictionary */
        }
      }
      var fallback = FALLBACK_DICT[key]
      return typeof fallback === 'string' && fallback.length > 0 ? fallback : String(key)
    }

    // ── small helpers ─────────────────────────────────────────────────────
    function toNumber(value) {
      if (typeof value === 'number' && isFinite(value)) return value
      if (typeof value === 'string' && value !== '' && isFinite(Number(value))) return Number(value)
      return null
    }

    function toText(value) {
      if (typeof value === 'string') return value
      if (typeof value === 'number' && isFinite(value)) return String(value)
      return ''
    }

    /** Keep external navigation to http(s); other schemes are never opened. */
    function safeHttpUrl(value) {
      var text = toText(value).trim()
      return /^https?:\/\//i.test(text) ? text : ''
    }

    /**
     * Ask the environment to open an http(s) link in a new browsing context with
     * `noopener,noreferrer`. Browsers return null from window.open when `noopener`
     * is set even on success, so a null return is not treated as a blocked popup;
     * only a missing/throwing window.open reports failure to the caller.
     */
    function openExternalUrl(value) {
      var href = safeHttpUrl(value)
      if (!href) return false
      try {
        if (typeof window !== 'undefined' && window && typeof window.open === 'function') {
          window.open(href, '_blank', 'noopener,noreferrer')
          return true
        }
      } catch (error) {
        /* ignore */
      }
      return false
    }

    /**
     * One JSON request with its own AbortController. `done` receives a plain
     * object (never throws); the returned function cancels the request.
     */
    function requestJson(url, options, done) {
      var controller = null
      var disposed = false
      var settled = false
      var timer = null
      var timeoutMs = options && typeof options.timeoutMs === 'number' ? options.timeoutMs : 120000
      try {
        if (typeof AbortController === 'function') controller = new AbortController()
      } catch (error) {
        controller = null
      }
      function clearTimer() {
        if (timer !== null) {
          clearTimeout(timer)
          timer = null
        }
      }
      function finish(payload) {
        if (settled) return
        settled = true
        clearTimer()
        if (disposed) return
        done(payload && typeof payload === 'object' ? payload : { ok: false })
      }
      try {
        if (typeof fetch !== 'function') {
          finish({ ok: false, reason: 'no-fetch' })
          return function () {
            disposed = true
          }
        }
        var init = {
          cache: 'no-store',
          headers: { accept: 'application/json' },
          signal: controller ? controller.signal : undefined
        }
        if (options && options.method) {
          init.method = options.method
          init.headers = { 'content-type': 'application/json', accept: 'application/json' }
        }
        if (options && options.body !== undefined) init.body = options.body
        // A hung route must not leave a button spinning forever. Two minutes is
        // longer than the slowest Host operation (push/clone), so this only
        // trips on a genuinely stuck connection.
        if (timeoutMs > 0) {
          timer = setTimeout(function () {
            try {
              if (controller) controller.abort()
            } catch (error) {
              /* ignore */
            }
            finish({ ok: false, reason: 'timeout' })
          }, timeoutMs)
        }
        fetch(url, init)
          .then(function (response) {
            return response.json()
          })
          .then(finish)
          .catch(function () {
            finish({ ok: false })
          })
      } catch (error) {
        finish({ ok: false })
      }
      return function () {
        disposed = true
        clearTimer()
        try {
          if (controller) controller.abort()
        } catch (error) {
          /* ignore */
        }
      }
    }

    /**
     * Coalesce identical in-flight GETs. Several components (capsule, guide,
     * pickers) can ask for the same URL in one tick; they share one request and
     * the last subscriber leaving aborts it.
     */
    var sharedJsonRequests = new Map()
    function requestJsonShared(url, done) {
      var entry = sharedJsonRequests.get(url)
      if (!entry) {
        entry = { listeners: [], abort: null, done: false }
        sharedJsonRequests.set(url, entry)
        entry.abort = requestJson(url, null, function (payload) {
          entry.done = true
          sharedJsonRequests.delete(url)
          var listeners = entry.listeners.slice()
          entry.listeners.length = 0
          for (var index = 0; index < listeners.length; index += 1) {
            try {
              listeners[index](payload)
            } catch (error) {
              /* one component's callback must not starve the others */
            }
          }
        })
      }
      var listener = typeof done === 'function' ? done : function () {}
      if (entry.done) {
        // Only possible when fetch is unavailable and requestJson finished
        // synchronously before this subscriber attached.
        if (typeof done === 'function') done({ ok: false, reason: 'no-fetch' })
        return function () {}
      }
      entry.listeners.push(listener)
      return function () {
        var at = entry.listeners.indexOf(listener)
        if (at < 0) return
        entry.listeners.splice(at, 1)
        if (entry.listeners.length === 0 && !entry.done) {
          try {
            if (entry.abort) entry.abort()
          } catch (error) {
            /* ignore */
          }
          sharedJsonRequests.delete(url)
        }
      }
    }

    /** Read the Session id from whichever prop shape the slot really passes. */
    function sessionIdOf(props) {
      if (!props || typeof props !== 'object') return ''
      var candidates = []
      try {
        candidates.push(props.sessionId)
        candidates.push(props.session && props.session.sessionId)
        candidates.push(props.session && props.session.id)
        candidates.push(props.sessionInfo && props.sessionInfo.sessionId)
        candidates.push(props.agent && props.agent.sessionId)
        // Extra shapes the header is likely to carry; harmless when absent.
        candidates.push(props.session && props.session.header && props.session.header.id)
        candidates.push(props.agentSession && props.agentSession.id)
        candidates.push(props.conversation && props.conversation.sessionId)
      } catch (error) {
        return ''
      }
      for (var index = 0; index < candidates.length; index += 1) {
        var candidate = candidates[index]
        if (typeof candidate === 'string' && candidate.length > 0) return candidate
      }
      return ''
    }

    /** Split a repository-relative path into leaf name + dimmed parent. */
    function splitPath(path) {
      var text = toText(path)
      var cut = text.lastIndexOf('/')
      if (cut < 0) return { name: text, dir: '' }
      return { name: text.slice(cut + 1), dir: text.slice(0, cut) }
    }

    function withQuery(base, pairs) {
      var parts = []
      for (var index = 0; index < pairs.length; index += 1) {
        var pair = pairs[index]
        if (!pair || !pair.value) continue
        parts.push(encodeURIComponent(pair.key) + '=' + encodeURIComponent(pair.value))
      }
      return parts.length > 0 ? base + '?' + parts.join('&') : base
    }

    /** Nearest ancestor that would become the containing block of a fixed child. */
    function fixedContainingBlock(element) {
      try {
        if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') return null
        var node = element && element.parentElement
        while (node && node !== document.documentElement) {
          var style = null
          try {
            style = window.getComputedStyle(node)
          } catch (error) {
            style = null
          }
          if (style) {
            var transform = style.transform
            var filter = style.filter
            var perspective = style.perspective
            var backdrop = style.backdropFilter || style.webkitBackdropFilter
            var willChange = style.willChange
            var contain = style.contain
            if ((transform && transform !== 'none') ||
              (filter && filter !== 'none') ||
              (perspective && perspective !== 'none') ||
              (backdrop && backdrop !== 'none') ||
              (willChange && /transform|filter|perspective/i.test(willChange)) ||
              (contain && /paint|layout|strict|content/i.test(contain))) {
              return node
            }
          }
          node = node.parentElement
        }
      } catch (error) {
        /* ignore — the viewport is the fallback origin */
      }
      return null
    }

    /** Anchor the popover to the pill's own rect (never to another plugin's DOM). */
    function computeAnchor(element, containingBlock, wide) {
      var viewportWidth = 1024
      var viewportHeight = 768
      try {
        if (typeof window !== 'undefined') {
          viewportWidth = toNumber(window.innerWidth) || viewportWidth
          viewportHeight = toNumber(window.innerHeight) || viewportHeight
        }
      } catch (error) {
        /* keep the defaults */
      }

      var rect = null
      try {
        rect = element && typeof element.getBoundingClientRect === 'function' ? element.getBoundingClientRect() : null
      } catch (error) {
        rect = null
      }

      var origin = { left: 0, top: 0, right: viewportWidth, bottom: viewportHeight }
      if (containingBlock) {
        try {
          var blockRect = containingBlock.getBoundingClientRect()
          if (blockRect) origin = { left: blockRect.left, top: blockRect.top, right: blockRect.right, bottom: blockRect.bottom }
        } catch (error) {
          /* keep the viewport origin */
        }
      }
      var availableWidth = Math.max(160, origin.right - origin.left)
      var availableHeight = Math.max(160, origin.bottom - origin.top)

      var width = Math.max(220, Math.min(wide === true ? GRAPH_PANEL_WIDTH : 460, availableWidth - 24))
      var top = rect ? Math.round(rect.bottom + 6 - origin.top) : 56
      var right = rect ? Math.round(origin.right - rect.right) : 12
      var maxRight = Math.round(availableWidth - 8 - width)
      if (right > maxRight) right = maxRight
      if (right < 8) right = 8
      if (top < 8) top = 8
      var maxHeight = Math.round(Math.min(560, availableHeight * 0.7, availableHeight - top - 8))
      if (maxHeight < 160) maxHeight = Math.max(120, Math.round(availableHeight - top - 8))

      return { top: top, right: right, width: width, maxHeight: maxHeight }
    }

    // ── sidebar review store (module-level; the tab body cannot see capsule state) ──
    var gitbarReviewStore = (function () {
      var target = null
      var listeners = typeof Set === 'function' ? new Set() : null
      function notify() {
        if (!listeners) return
        var snapshot = target
        listeners.forEach(function (listener) {
          try {
            listener(snapshot)
          } catch (error) {
            /* a broken listener must not break the store */
          }
        })
      }
      function get() {
        return target
      }
      function set(next) {
        target = next && typeof next === 'object' ? next : null
        notify()
      }
      function subscribe(listener) {
        if (!listeners || typeof listener !== 'function') return function () {}
        listeners.add(listener)
        return function () {
          try {
            listeners.delete(listener)
          } catch (error) {
            /* ignore */
          }
        }
      }
      return { get: get, set: set, subscribe: subscribe }
    })()

    // ── background clone store (module level: the poll survives panel close) ──
    var gitbarCloneStore = (function () {
      var job = null
      var listeners = typeof Set === 'function' ? new Set() : null
      function notify() {
        if (!listeners) return
        var snapshot = job
        listeners.forEach(function (listener) {
          try {
            listener(snapshot)
          } catch (error) {
            /* a broken listener must not break the store */
          }
        })
      }
      function get() {
        return job
      }
      function set(next) {
        job = next && typeof next === 'object' ? next : null
        notify()
      }
      function subscribe(listener) {
        if (!listeners || typeof listener !== 'function') return function () {}
        listeners.add(listener)
        return function () {
          try {
            listeners.delete(listener)
          } catch (error) {
            /* ignore */
          }
        }
      }
      return { get: get, set: set, subscribe: subscribe }
    })()

    // ── github clone panel store (module level; opened from the hero slot) ──
    var gitbarGithubPanelStore = (function () {
      var state = { open: false, sessionId: '' }
      var listeners = typeof Set === 'function' ? new Set() : null
      function notify() {
        if (!listeners) return
        var snapshot = state
        listeners.forEach(function (listener) {
          try {
            listener(snapshot)
          } catch (error) {
            /* ignore */
          }
        })
      }
      function get() {
        return state
      }
      function set(next) {
        state = next && typeof next === 'object' ? next : { open: false, sessionId: '' }
        notify()
      }
      function subscribe(listener) {
        if (!listeners || typeof listener !== 'function') return function () {}
        listeners.add(listener)
        return function () {
          try {
            listeners.delete(listener)
          } catch (error) {
            /* ignore */
          }
        }
      }
      return { get: get, set: set, subscribe: subscribe }
    })()

    // The hero-row "工作树" entry and the capsule share one panel: the entry
    // asks the capsule (same row) to open its worktree view.
    var gitbarWorktreePanelStore = (function () {
      var state = { open: false, sessionId: '' }
      var listeners = typeof Set === 'function' ? new Set() : null
      function notify() {
        if (!listeners) return
        var snapshot = state
        listeners.forEach(function (listener) {
          try {
            listener(snapshot)
          } catch (error) {
            /* ignore */
          }
        })
      }
      function get() {
        return state
      }
      function set(next) {
        state = next && typeof next === 'object' ? next : { open: false, sessionId: '' }
        notify()
      }
      function subscribe(listener) {
        if (!listeners || typeof listener !== 'function') return function () {}
        listeners.add(listener)
        return function () {
          try {
            listeners.delete(listener)
          } catch (error) {
            /* ignore */
          }
        }
      }
      return { get: get, set: set, subscribe: subscribe }
    })()

    function openWorktreePanel(sessionId) {
      gitbarWorktreePanelStore.set({
        open: true,
        sessionId: toText(sessionId) || lastCapsuleSessionId
      })
    }

    function closeWorktreePanel() {
      gitbarWorktreePanelStore.set({ open: false, sessionId: '' })
    }

    var GITHUB_PANEL_ID = 'dsh-git-bar-github'
    var GITHUB_MARK_PATH = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z'

    // Signed-in state shared with the sidebar icon (module level on purpose).
    var gitbarGithubAccountStore = (function () {
      var state = { status: null, network: null, updatedAt: 0 }
      var listeners = typeof Set === 'function' ? new Set() : null
      function notify() {
        if (!listeners) return
        var snapshot = state
        listeners.forEach(function (listener) {
          try {
            listener(snapshot)
          } catch (error) {
            /* ignore */
          }
        })
      }
      function get() {
        return state
      }
      function set(next) {
        state = next && typeof next === 'object' ? next : { status: null, network: null, updatedAt: 0 }
        notify()
      }
      function subscribe(listener) {
        if (!listeners || typeof listener !== 'function') return function () {}
        listeners.add(listener)
        return function () {
          try {
            listeners.delete(listener)
          } catch (error) {
            /* ignore */
          }
        }
      }
      return { get: get, set: set, subscribe: subscribe }
    })()

    function githubPanelDotState() {
      var status = gitbarGithubAccountStore.get().status
      if (!status || status.ok !== true) return 'unknown'
      if (status.signedIn !== true) return 'out'
      var scopes = Array.isArray(status.scopes) ? status.scopes : []
      return scopes.indexOf('workflow') >= 0 ? 'ok' : 'warn'
    }

    // UI mode: 'github' (account page) or 'local' (local git scan page).
    var LOCAL_BASE = '/dsh-git-bar/local'
    // Client-side caches: the scan result and per-repository detail/graph views.
    // They let re-entering the local page or re-opening a repo render instantly.
    var gitbarLocalViewCache = { scan: null, scanAt: 0, details: new Map(), graphs: new Map() }
    function cachedLocalView(map, key, ttlMs) {
      try {
        var entry = map.get(key)
        if (!entry) return null
        if (Date.now() - entry.at > (toNumber(ttlMs) || 20_000)) {
          map.delete(key)
          return null
        }
        return entry.value
      } catch (error) {
        return null
      }
    }
    function rememberLocalView(map, key, value) {
      try {
        map.set(key, { at: Date.now(), value: value })
      } catch (error) {
        /* ignore */
      }
    }

    // Clone jobs live at module scope so closing/switching panels never loses the
    // progress; the row reads this store and the poller keeps running until done.
    var gitbarRepoCloneStore = (function () {
      var jobs = typeof Map === 'function' ? new Map() : null
      var listeners = typeof Set === 'function' ? new Set() : null
      var timer = null
      function notify() {
        if (!listeners) return
        var snapshot = list()
        listeners.forEach(function (listener) {
          try {
            listener(snapshot)
          } catch (error) {
            /* ignore */
          }
        })
      }
      function list() {
        if (!jobs) return []
        var values = []
        jobs.forEach(function (job) {
          values.push(job)
        })
        return values
      }
      function get(repo) {
        if (!jobs) return null
        return jobs.get(toText(repo)) || null
      }
      function update(job) {
        if (!jobs || !job || !job.repo) return
        jobs.set(toText(job.repo), job)
        notify()
      }
      function stopPoll() {
        if (timer !== null) {
          clearInterval(timer)
          timer = null
        }
      }
      function ensurePoll() {
        if (timer !== null) return
        timer = setInterval(poll, 800)
      }
      function poll() {
        var active = 0
        if (!jobs) return
        jobs.forEach(function (job) {
          if (!job || job.state === 'finished' || job.state === 'done' || job.state === 'failed') return
          active += 1
          requestJson(
            withQuery(GITHUB_BASE + '/clone/status', [{ key: 'id', value: toText(job.id) }]),
            null,
            function (result) {
              if (!result || result.ok !== true) return
              var next = Object.assign({}, job, result)
              next.repo = job.repo
              jobs.set(job.repo, next)
              notify()
              if (next.state === 'finished' || next.state === 'done') finish(next)
            }
          )
        })
        if (active === 0) stopPoll()
      }
      function finish(job) {
        if (!job || job.finishedHandled === true) return
        job.finishedHandled = true
        var services = resolveWorkspaceServices()
        if (!services) return
        var target = toText(job.path) || toText(job.root)
        if (!target) return
        Promise.resolve()
          .then(function () {
            return services.workspaces.create({ path: target })
          })
          .then(function (workspace) {
            var id = workspace && (workspace.id || workspace.workspaceId) ? workspace.id || workspace.workspaceId : ''
            if (!id) return
            job.workspaceId = id
            jobs.set(job.repo, job)
            notify()
            // Only jump when the user is actually looking at the GitHub page.
            if (gitbarGithubPanelVisible()) {
              try {
                Promise.resolve(services.uiWorkspace.openWorkspace(id)).catch(function () {})
              } catch (error) {
                /* ignore */
              }
            }
          })
          .catch(function () {})
      }
      function remove(repo) {
        if (!jobs) return
        jobs.delete(toText(repo))
        notify()
      }
      function start(job) {
        if (!jobs || !job || !job.repo) return
        jobs.set(toText(job.repo), job)
        notify()
        ensurePoll()
      }
      function subscribe(listener) {
        if (!listeners || typeof listener !== 'function') return function () {}
        listeners.add(listener)
        return function () {
          try {
            listeners.delete(listener)
          } catch (error) {
            /* ignore */
          }
        }
      }
      return { start: start, get: get, list: list, update: update, remove: remove, subscribe: subscribe }
    })()
    var gitbarSuggestionCache = typeof Map === 'function' ? new Map() : null
    function prefetchWorkspaceSuggestions(sessionId, done, force) {
      var id = toText(sessionId)
      if (!id || !gitbarSuggestionCache) return
      var cached = gitbarSuggestionCache.get(id)
      if (force !== true && cached && Date.now() - cached.at < 120000 && cached.data.llmPending !== true) {
        if (typeof done === 'function') done(cached.data)
        return
      }
      requestJson(
        withQuery('/dsh-git-bar/suggestions', [{ key: 'session', value: id }]),
        null,
        function (result) {
          if (result && result.ok === true && Array.isArray(result.suggestions) && result.llmPending !== true) {
            gitbarSuggestionCache.set(id, { at: Date.now(), data: result })
          }
          if (typeof done === 'function') done(result)
        }
      )
    }
    function readWorkspaceSuggestions(sessionId) {
      if (!gitbarSuggestionCache) return null
      var cached = gitbarSuggestionCache.get(toText(sessionId))
      return cached && Date.now() - cached.at < 120000 ? cached.data : null
    }
    var GIT_BRANCH_ICON_PATH = 'M5 1.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm7-2.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z'
    var gitbarUiModeStore = (function () {
      var state = { mode: 'github', config: null }
      var listeners = typeof Set === 'function' ? new Set() : null
      function notify() {
        if (!listeners) return
        var snapshot = state
        listeners.forEach(function (listener) {
          try {
            listener(snapshot)
          } catch (error) {
            /* ignore */
          }
        })
      }
      function get() {
        return state
      }
      function set(next) {
        state = next && typeof next === 'object' ? next : { mode: 'github', config: null }
        notify()
      }
      function subscribe(listener) {
        if (!listeners || typeof listener !== 'function') return function () {}
        listeners.add(listener)
        return function () {
          try {
            listeners.delete(listener)
          } catch (error) {
            /* ignore */
          }
        }
      }
      return { get: get, set: set, subscribe: subscribe }
    })()

    // The sidebar owns the panel-row button, so right-clicks on its padding or the
    // label never reach the icon component. A module-level store lets the capture
    // listener in `apply` open the same menu from anywhere inside that row.
    var gitbarSideMenuStore = (function () {
      var state = { open: false, x: 0, y: 0, rect: null }
      var listeners = typeof Set === 'function' ? new Set() : null
      function notify() {
        if (!listeners) return
        var snapshot = state
        listeners.forEach(function (listener) {
          try {
            listener(snapshot)
          } catch (error) {
            /* ignore */
          }
        })
      }
      function normaliseRect(rect) {
        if (!rect || typeof rect !== 'object') return null
        var left = toNumber(rect.left)
        var top = toNumber(rect.top)
        var right = toNumber(rect.right)
        var bottom = toNumber(rect.bottom)
        if (left === null || top === null) return null
        return {
          left: left,
          top: top,
          right: right === null ? left : right,
          bottom: bottom === null ? top : bottom
        }
      }
      return {
        get: function () {
          return state
        },
        set: function (next) {
          if (next && typeof next === 'object') {
            state = {
              open: next.open === true,
              x: toNumber(next.x) || 0,
              y: toNumber(next.y) || 0,
              rect: normaliseRect(next.rect)
            }
          } else {
            state = { open: false, x: 0, y: 0, rect: null }
          }
          notify()
        },
        subscribe: function (listener) {
          if (!listeners || typeof listener !== 'function') return function () {}
          listeners.add(listener)
          return function () {
            try {
              listeners.delete(listener)
            } catch (error) {
              /* ignore */
            }
          }
        }
      }
    })()

    function gitbarUiMode() {
      var state = gitbarUiModeStore.get()
      return state && state.mode === 'local' ? 'local' : 'github'
    }

    /**
     * True only while the GitHub account page is the panel the user is actually
     * looking at. `gitbarUiMode()` alone is not enough: the user may be in
     * settings, a conversation, or another panel while the sidebar mode is still
     * "github", and clone completion must not steal focus in those cases.
     */
    function gitbarGithubPanelVisible() {
      if (gitbarUiMode() !== 'github') return false
      try {
        var layout = rootCtx && typeof rootCtx.get === 'function' ? rootCtx.get('layout') : null
        if (!layout || !layout.panelInfo || typeof layout.panelInfo.getSnapshot !== 'function') return false
        var info = layout.panelInfo.getSnapshot()
        return Boolean(info && info.activePanelId === GITHUB_PANEL_ID)
      } catch (error) {
        return false
      }
    }

    function gitbarSidebarLabel(t) {
      return t(gitbarUiMode() === 'local' ? 'localGitPanelLabel' : 'githubPanelLabel')
    }

    function switchUiMode(mode, done) {
      var next = mode === 'local' ? 'local' : 'github'
      return requestJson(
        GITHUB_BASE + '/config',
        { method: 'POST', body: JSON.stringify({ uiMode: next }) },
        function (result) {
          if (result && result.ok === true) {
            gitbarUiModeStore.set({ mode: next, config: result.config || null })
            if (typeof done === 'function') done(true, result)
            return
          }
          if (typeof done === 'function') done(false, result)
        }
      )
    }

    /** Window size for menu placement; never throws inside a slot render. */
    function gitbarViewportSize() {
      try {
        if (typeof window === 'undefined' || !window) return { width: 0, height: 0 }
        return { width: toNumber(window.innerWidth) || 0, height: toNumber(window.innerHeight) || 0 }
      } catch (error) {
        return { width: 0, height: 0 }
      }
    }

    function computeIconMenuPosition(x, y, viewportWidth, viewportHeight, menuWidth, menuHeight) {      var winW = toNumber(viewportWidth) || 1024
      var winH = toNumber(viewportHeight) || 768
      var width = toNumber(menuWidth) || 176
      var height = toNumber(menuHeight) || 96
      var left = toNumber(x)
      if (left === null) left = 8
      var top = toNumber(y)
      if (top === null) top = 8
      var placementX = 'right'
      var placementY = 'below'
      if (left + width > winW - 8) {
        left = left - width
        placementX = 'left'
      }
      if (left < 8) left = 8
      if (left + width > winW - 8) left = Math.max(8, winW - width - 8)
      if (top + height > winH - 8) {
        top = top - height
        placementY = 'above'
      }
      if (top < 8) top = 8
      if (top + height > winH - 8) top = Math.max(8, winH - height - 8)
      return { left: Math.round(left), top: Math.round(top), placementX: placementX, placementY: placementY }
    }

    /**
     * Place the mode menu directly under the sidebar row it belongs to: the left
     * edge follows the row, the top sits below it, and it flips up or shifts in
     * only when the viewport would clip it.
     */
    function computeAnchoredMenuPosition(rect, viewportWidth, viewportHeight, menuWidth, menuHeight) {
      var winW = toNumber(viewportWidth) || 1024
      var winH = toNumber(viewportHeight) || 768
      var width = toNumber(menuWidth) || 176
      var height = toNumber(menuHeight) || 96
      var left = rect && toNumber(rect.left) !== null ? toNumber(rect.left) : 8
      var top = rect && toNumber(rect.bottom) !== null ? toNumber(rect.bottom) + 6 : 8
      if (left + width > winW - 8) left = Math.max(8, winW - width - 8)
      if (left < 8) left = 8
      if (top + height > winH - 8) top = Math.max(8, (rect && toNumber(rect.top) !== null ? toNumber(rect.top) : top) - height - 6)
      if (top < 8) top = 8
      return { left: Math.round(left), top: Math.round(top) }
    }

    // Sidebar entry icon: ownerProps carry { size, active }; right click opens the mode menu.
    function GithubPanelIcon(props) {
      var source = props && props.ownerProps && typeof props.ownerProps === 'object' ? props.ownerProps : props || {}
      var size = toNumber(source.size)
      if (size === null || size < 8) size = 20
      var active = source.active === true
      var dotHook = useState(githubPanelDotState())
      var dot = dotHook[0]
      var setDot = dotHook[1]
      var modeHook = useState(gitbarUiMode())
      var mode = modeHook[0]
      var setMode = modeHook[1]
      var menuHook = useState(false)
      var menuOpen = menuHook[0]
      var setMenuOpen = menuHook[1]
      var posHook = useState({ left: 8, top: 8 })
      var menuPos = posHook[0]
      var setMenuPos = posHook[1]
      var menuRef = useRef(null)
      var aliveRef = useRef(true)
      useEffect(function () {
        aliveRef.current = true
        var unsubscribeStatus = gitbarGithubAccountStore.subscribe(function () {
          setDot(githubPanelDotState())
        })
        var unsubscribeMode = gitbarUiModeStore.subscribe(function (next) {
          setMode(next && next.mode === 'local' ? 'local' : 'github')
        })
        var unsubscribeSideMenu = gitbarSideMenuStore.subscribe(function (next) {
          if (!next || next.open !== true) return
          var viewport = gitbarViewportSize()
          setMenuPos(
            next.rect
              ? computeAnchoredMenuPosition(next.rect, viewport.width, viewport.height, 176, 96)
              : computeIconMenuPosition(next.x, next.y, viewport.width, viewport.height, 176, 96)
          )
          setMenuOpen(true)
        })
        setDot(githubPanelDotState())
        setMode(gitbarUiMode())
        return function () {
          aliveRef.current = false
          try {
            unsubscribeStatus()
          } catch (error) {
            /* ignore */
          }
          try {
            unsubscribeMode()
          } catch (error) {
            /* ignore */
          }
          try {
            unsubscribeSideMenu()
          } catch (error) {
            /* ignore */
          }
        }
      }, [])
      useEffect(function () {
        if (!menuOpen) return undefined
        function onKeyDown(event) {
          try {
            if (!event || (event.key !== 'Escape' && event.key !== 'Esc')) return
            if (typeof event.preventDefault === 'function') event.preventDefault()
          } catch (error) {
            return
          }
          setMenuOpen(false)
        }
        function onPointerDown(event) {
          var node = menuRef.current
          var target = event && event.target ? event.target : null
          try {
            if (node && target && typeof node.contains === 'function' && node.contains(target)) return
          } catch (error) {
            /* ignore */
          }
          setMenuOpen(false)
        }
        function onScroll() {
          setMenuOpen(false)
        }
        try {
          if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
            document.addEventListener('keydown', onKeyDown, true)
            document.addEventListener('pointerdown', onPointerDown, true)
            document.addEventListener('scroll', onScroll, true)
          }
        } catch (error) {
          /* ignore */
        }
        return function () {
          try {
            if (typeof document !== 'undefined' && document && typeof document.removeEventListener === 'function') {
              document.removeEventListener('keydown', onKeyDown, true)
              document.removeEventListener('pointerdown', onPointerDown, true)
              document.removeEventListener('scroll', onScroll, true)
            }
          } catch (error) {
            /* ignore */
          }
        }
      }, [menuOpen])
      // Mount the dialog in the top layer once it renders; close it when the menu
      // state goes away so the native dialog never lingers.
      useEffect(function () {
        if (!menuOpen) return undefined
        var element = menuRef.current
        try {
          if (element && typeof element.show === 'function' && element.open !== true) element.show()
        } catch (error) {
          /* an already-open dialog is fine */
        }
        return function () {
          try {
            if (element && typeof element.close === 'function' && element.open === true) element.close()
          } catch (error) {
            /* ignore */
          }
        }
      }, [menuOpen])
      function openMenu(event) {
        // The capture listener on document already opened the menu with the row
        // rectangle; the bubble handler must not override that position.
        if (menuOpen) return
        try {
          if (event && typeof event.preventDefault === 'function') event.preventDefault()
          if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
        } catch (error) {
          /* ignore */
        }
        var clientX = event ? toNumber(event.clientX) : null
        var clientY = event ? toNumber(event.clientY) : null
        var winW = 0
        var winH = 0
        try {
          if (typeof window !== 'undefined' && window) {
            winW = toNumber(window.innerWidth) || 0
            winH = toNumber(window.innerHeight) || 0
          }
        } catch (error) {
          winW = 0
          winH = 0
        }
        setMenuPos(computeIconMenuPosition(clientX === null ? 8 : clientX, clientY === null ? 8 : clientY, winW, winH, 176, 96))
        setMenuOpen(true)
      }
      function chooseMode(nextMode) {
        setMenuOpen(false)
        if (nextMode === gitbarUiMode()) return
        switchUiMode(nextMode)
      }
      function menuItem(key, label) {
        return h(
          'button',
          {
            type: 'button',
            key: 'mode-' + key,
            className: 'gitbar-side-menu-item' + (mode === key ? ' gitbar-side-menu-item-on' : ''),
            role: 'menuitemradio',
            'aria-checked': mode === key ? 'true' : 'false',
            onClick: function () {
              chooseMode(key)
            }
          },
          h('span', { className: 'gitbar-side-menu-check', 'aria-hidden': 'true' }, mode === key ? '✓' : ''),
          h('span', { className: 'gitbar-side-menu-label' }, label)
        )
      }
      try {
        return h(
          'span',
          { className: 'gitbar-side-icon' + (active ? ' gitbar-side-icon-on' : ''), 'aria-hidden': 'true', onContextMenu: openMenu },
          h('style', { key: 'gitbar-side-style' }, CSS),
          mode === 'local'
            ? h(
              'svg',
              { width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', focusable: 'false', 'aria-hidden': 'true' },
              h('circle', { cx: 4, cy: 3.5, r: 1.8 }),
              h('circle', { cx: 4, cy: 12.5, r: 1.8 }),
              h('circle', { cx: 12, cy: 4.5, r: 1.8 }),
              h('path', { d: 'M4 5.4v5.2', stroke: 'currentColor', strokeWidth: 1.6, fill: 'none' }),
              h('path', { d: 'M12 6.4v1.4a2 2 0 0 1-2 2H4', stroke: 'currentColor', strokeWidth: 1.6, fill: 'none' })
            )
            : h(
              'svg',
              { width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', focusable: 'false', 'aria-hidden': 'true' },
              h('path', { d: GITHUB_MARK_PATH })
            ),
          h('span', { className: 'gitbar-side-dot gitbar-side-dot-' + dot, 'aria-hidden': 'true' }),
          menuOpen
            ? h(
              // A native dialog sits in the top layer, so the rail's overflow and
              // transforms can neither clip nor re-anchor the menu.
              'dialog',
              {
                ref: menuRef,
                className: 'gitbar-panel gitbar-side-menu',
                role: 'menu',
                'aria-label': translate('switchPanelGithub'),
                onCancel: function (event) {
                  try {
                    if (event && typeof event.preventDefault === 'function') event.preventDefault()
                  } catch (error) {
                    /* ignore */
                  }
                  setMenuOpen(false)
                },
                style: { position: 'fixed', left: posHook[0].left + 'px', top: posHook[0].top + 'px', width: '176px', margin: 0, right: 'auto', bottom: 'auto', zIndex: 2147483647 }
              },
              h('style', { key: 'gitbar-side-menu-style' }, CSS),
              menuItem('github', translate('switchPanelGithub')),
              menuItem('local', translate('switchPanelLocal'))
            )
            : null
        )
      } catch (error) {
        return null
      }
    }

    // Main panel: switches between the GitHub account page and the local git page.
    /** Git branch = current workspace; GitHub mark = remote Git. */
    function suggestionSourceGlyph(source, t) {
      var remote = toText(source) === 'remote'
      var label = remote ? t('suggestionSourceRemote') : t('suggestionSourceWorkspace')
      return h(
        'span',
        { className: 'gitbar-suggest-source ' + (remote ? 'gitbar-suggest-source-remote' : 'gitbar-suggest-source-workspace'), 'aria-label': label },
        remote
          ? h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false' }, h('path', { d: GITHUB_MARK_PATH }))
          : branchGlyph(14)
      )
    }

    function WorkspaceSuggestionDock(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var blank = !props.session || props.session.blank === true
      var cached = readWorkspaceSuggestions(sessionId)
      // Which Session the loaded suggestion list belongs to. Rendering is
      // gated on this so switching Sessions can never flash the previous
      // Session's suggestion.
      var dataSessionHook = useState(cached ? sessionId : '')
      var dataSession = dataSessionHook[0]
      var setDataSession = dataSessionHook[1]
      var currentHook = useState(null)
      var current = currentHook[0]
      var setCurrent = currentHook[1]
      var hoverHook = useState(false)
      var hovered = hoverHook[0]
      var setHovered = hoverHook[1]
      var appliedHook = useState(false)
      var applied = appliedHook[0]
      var setApplied = appliedHook[1]
      var visibleHook = useState(true)
      var visible = visibleHook[0]
      var setVisible = visibleHook[1]
      var alive = useRef(true)
      var currentRef = useRef(null)
      var llmPollTimer = useRef(null)

      /** Show exactly one suggestion — the panel never rotates a list. */
      function showSuggestion(next) {
        currentRef.current = next || null
        setCurrent(next || null)
      }

      function pickOne(list, previous) {
        try {
          var items = Array.isArray(list) ? list : []
          if (items.length === 0) return null
          var pool = items.filter(function (item) {
            return !previous || item.id !== previous.id
          })
          if (pool.length === 0) pool = items
          return pool[Math.floor(Math.random() * pool.length)]
        } catch (error) {
          return null
        }
      }

      // One suggestion per Session: load the list once when the Session
      // changes, pick a single item, and keep it until the Session changes
      // again. There is deliberately no timer and no rotation — the line is a
      // hint, not a carousel.
      useEffect(function () {
        alive.current = true
        setApplied(false)
        setVisible(true)
        showSuggestion(null)
        setDataSession('')
        if (!blank || !sessionId) return undefined
        var cachedNow = readWorkspaceSuggestions(sessionId)
        if (cachedNow) {
          setDataSession(sessionId)
          showSuggestion(pickOne(cachedNow.suggestions, null))
          return undefined
        }
        var pollAttempts = 0
        function applyResult(result) {
          if (!alive.current) return
          if (!result || result.ok !== true || !Array.isArray(result.suggestions)) return
          setDataSession(sessionId)
          // The LLM result replaces the rule-based list moments later: keep
          // the suggestion already on screen when its id survives, so the
          // player does not see the line change under their eyes.
          var kept = currentRef.current && result.suggestions.find
            ? result.suggestions.find(function (item) { return item.id === currentRef.current.id })
            : null
          showSuggestion(kept || pickOne(result.suggestions, null))
          if (result.llmPending === true && pollAttempts < 8) {
            pollAttempts += 1
            if (llmPollTimer.current !== null) clearTimeout(llmPollTimer.current)
            llmPollTimer.current = setTimeout(function () {
              llmPollTimer.current = null
              prefetchWorkspaceSuggestions(sessionId, applyResult, true)
            }, 1500)
          }
        }
        prefetchWorkspaceSuggestions(sessionId, applyResult)
        return function () {
          if (llmPollTimer.current !== null) clearTimeout(llmPollTimer.current)
          llmPollTimer.current = null
        }
      }, [sessionId, blank])

      useEffect(function () {
        function applyHeroSpacing() {
          try {
            var doc = typeof document !== 'undefined' ? document : null
            if (!doc || typeof doc.querySelector !== 'function') return
            var targets = [
              ['[class*="composerHero"]', { gap: '28px', paddingBottom: '56px' }],
              ['[class*="heroWorkspaceRow"]', { marginTop: '18px', paddingBottom: '8px' }],
              ['[class*="composerStack"]', { gap: '14px' }],
              ['[class*="WOwLGG_stack"]', { gap: '22px' }],
              ['[class*="WOwLGG_root"]', { paddingTop: '20px', paddingBottom: '12px' }],
            ]
            for (var index = 0; index < targets.length; index += 1) {
              var nodes = doc.querySelectorAll(targets[index][0])
              for (var nodeIndex = 0; nodeIndex < nodes.length; nodeIndex += 1) {
                var styles = targets[index][1]
                for (var key in styles) {
                  if (Object.prototype.hasOwnProperty.call(styles, key)) nodes[nodeIndex].style[key] = styles[key]
                }
              }
            }
            var stack = doc.querySelector('[class*="composerStack"]')
            if (stack && stack.style && typeof stack.style.setProperty === 'function') {
              stack.style.setProperty('--dsh-composer-stack-gap', '14px')
            }
          } catch (error) {
            /* best effort */
          }
        }
        applyHeroSpacing()
        var timer = setTimeout(applyHeroSpacing, 400)
        return function () {
          clearTimeout(timer)
        }
      }, [sessionId])

      useEffect(function () {
        setVisible(true)
      }, [current && current.id])

      function applySuggestion() {
        if (!current || !current.prompt) return
        try {
          var actions = props.inputActions
          var span = actions && typeof actions.captureInsertion === 'function' ? actions.captureInsertion() : null
          var result = actions && typeof actions.insertText === 'function' ? actions.insertText(current.prompt, span) : null
          if (result && typeof result.catch === 'function') result.catch(function () {})
          setApplied(true)
          setVisible(false)
          setTimeout(function () {
            if (alive.current) setApplied(false)
          }, 1600)
        } catch (error) {
          /* keep the suggestion visible */
        }
      }

      if (!blank || !current || !visible || dataSession !== sessionId) return null
      return h(
        'div',
        { className: 'gitbar-suggest-wrap' },
        h(
          'button',
          {
            type: 'button',
            className: 'gitbar-suggest' + (hovered ? ' gitbar-suggest-hover' : '') + (applied ? ' gitbar-suggest-applied' : ''),
            onMouseEnter: function () { setHovered(true) },
            onMouseLeave: function () { setHovered(false) },
            onFocus: function () { setHovered(true) },
            onBlur: function () { setHovered(false) },
            onClick: applySuggestion
          },
          suggestionSourceGlyph(current.source, t),
          h('span', { className: 'gitbar-suggest-title' }, toText(current.title)),
          h('span', { className: 'gitbar-suggest-hint' }, applied ? t('suggestionApplied') : t('suggestionHint')),
          hovered
            ? h('span', { className: 'gitbar-suggest-detail', role: 'tooltip' }, toText(current.detail))
            : null
        )
      )
    }

    function GitbarMainPanel(props) {
      var modeHook = useState(gitbarUiMode())
      var mode = modeHook[0]
      var setMode = modeHook[1]
      var cloneHook = useState(gitbarGithubPanelStore.get() || { open: false })
      var cloneState = cloneHook[0]
      var setCloneState = cloneHook[1]
      useEffect(function () {
        var unsubscribe = gitbarUiModeStore.subscribe(function (next) {
          setMode(next && next.mode === 'local' ? 'local' : 'github')
        })
        setMode(gitbarUiMode())
        var unsubscribeClone = gitbarGithubPanelStore.subscribe(function (next) {
          setCloneState(next || { open: false })
        })
        return function () {
          try {
            unsubscribe()
          } catch (error) {
            /* ignore */
          }
          try {
            unsubscribeClone()
          } catch (error) {
            /* ignore */
          }
        }
      }, [])
      var view = mode === 'local' ? h(LocalGitPage, props) : h(GithubAccountPage, props)
      // The account page's "clone" button lives outside the capsule now, so the
      // clone panel must be hosted here or the button would appear dead.
      var clonePanel =
        cloneState && cloneState.open === true
          ? h(GithubClonePanel, {
            key: 'main-clone-panel',
            t: props.t || translate,
            sessionId: toText(cloneState.sessionId) || toText(props.sessionId) || lastCapsuleSessionId,
            prefillRepo: toText(cloneState.repo),
            onClose: function () {
              closeGithubClonePanel()
            }
          })
          : null
      return h('div', { className: 'gitbar-main-host' }, view, clonePanel)
    }

    // Read-only repository file tree + text preview. Works for both a GitHub
    // repository (contents API through the Host) and a local checkout.
    /** Markdown renders as Markdown; code gets line numbers and a VS Code-like token palette. */
    function renderFilePreviewBody(value, filePath, options) {
      var source = toText(value)
      var lower = toText(filePath).toLowerCase()
      if (/\.(md|markdown|mdx)$/.test(lower)) {
        return h('div', { className: 'gitbar-filebrowser-markdown gitbar-md' }, renderMarkdownBlocks(source, options))
      }
      var keywords = {}
      ;('const let var function return if else for while do switch case break continue class extends new this import from export default async await try catch finally throw typeof instanceof true false null undefined def self None True False and or not in is with as pass raise lambda public private protected static final void int long float double string boolean interface type enum struct impl fn pub use mod match mut package func defer go select chan map range').split(' ').forEach(function (word) {
        keywords[word] = true
      })
      function tokenizeLine(line) {
        var nodes = []
        var pattern = /(\/\/[^\n]*|#[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\x60(?:[^\x60\\]|\\.)*\x60|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b)/g
        var last = 0
        var match
        while ((match = pattern.exec(line)) !== null) {
          if (match.index > last) nodes.push(line.slice(last, match.index))
          var token = match[0]
          var kind = ''
          if (token.indexOf('//') === 0 || token.charAt(0) === '#') kind = ' gitbar-code-comment'
          else if (token.charAt(0) === '"' || token.charAt(0) === "'" || token.charAt(0) === '\x60') kind = ' gitbar-code-string'
          else if (/^\d/.test(token)) kind = ' gitbar-code-number'
          else if (keywords[token] === true) kind = ' gitbar-code-keyword'
          nodes.push(h('span', { className: 'gitbar-code-token' + kind, key: 'tk-' + match.index }, token))
          last = match.index + token.length
        }
        if (last < line.length) nodes.push(line.slice(last))
        return nodes.length > 0 ? nodes : [line]
      }
      var lines = source.split('\n')
      return h(
        'div',
        { className: 'gitbar-filebrowser-code' },
        lines.map(function (line, index) {
          return h(
            'div',
            { className: 'gitbar-code-line', key: 'line-' + index },
            h('span', { className: 'gitbar-code-no', 'aria-hidden': 'true' }, String(index + 1)),
            h('span', { className: 'gitbar-code-text' }, tokenizeLine(line))
          )
        })
      )
    }

    function fileStatusLabel(status, t) {
      var code = toText(status)
      if (code === 'M') return t('fileStatusModified')
      if (code === 'A') return t('fileStatusAdded')
      if (code === 'D') return t('fileStatusDeleted')
      if (code === 'R') return t('fileStatusRenamed')
      if (code === 'U') return t('fileStatusUntracked')
      if (code === '!') return t('fileStatusConflict')
      return code
    }

    function RepoFileBrowser(props) {
      var t = props.t || translate
      var kind = toText(props.kind) === 'local' ? 'local' : 'github'
      var repo = toText(props.repo)
      var refName = toText(props.refName)
      var dialogRef = useRef(null)
      var alive = useRef(true)
      var treeAbort = useRef(null)
      var fileAbort = useRef(null)
      var dirHook = useState('')
      var dir = dirHook[0]
      var setDir = dirHook[1]
      var entriesHook = useState([])
      var entries = entriesHook[0]
      var setEntries = entriesHook[1]
      var treePendingHook = useState(false)
      var treePending = treePendingHook[0]
      var setTreePending = treePendingHook[1]
      var treeErrorHook = useState('')
      var treeError = treeErrorHook[0]
      var setTreeError = treeErrorHook[1]
      var selectedHook = useState('')
      var selectedFile = selectedHook[0]
      var setSelectedFile = selectedHook[1]
      var filePendingHook = useState(false)
      var filePending = filePendingHook[0]
      var setFilePending = filePendingHook[1]
      var fileErrorHook = useState('')
      var fileError = fileErrorHook[0]
      var setFileError = fileErrorHook[1]
      var fileDataHook = useState(null)
      var fileData = fileDataHook[0]
      var setFileData = fileDataHook[1]

      var repoLabel = repo
      try {
        if (kind === 'local') {
          var repoParts = repo.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean)
          repoLabel = repoParts.length > 0 ? repoParts[repoParts.length - 1] : repo
        }
      } catch (error) {
        repoLabel = repo
      }

      function abortTree() {
        try {
          if (treeAbort.current) treeAbort.current()
        } catch (error) {
          /* ignore */
        }
        treeAbort.current = null
      }

      function abortFile() {
        try {
          if (fileAbort.current) fileAbort.current()
        } catch (error) {
          /* ignore */
        }
        fileAbort.current = null
      }

      function loadTree(nextDir, done) {
        var target = toText(nextDir)
        abortTree()
        setTreePending(true)
        setTreeError('')
        var url = kind === 'local'
          ? withQuery(LOCAL_BASE + '/tree', [
            { key: 'path', value: repo },
            { key: 'dir', value: target }
          ])
          : withQuery(GITHUB_BASE + '/tree', [
            { key: 'name', value: repo },
            { key: 'path', value: target },
            { key: 'ref', value: refName }
          ])
        treeAbort.current = requestJson(url, null, function (result) {
          if (!alive.current) return
          treeAbort.current = null
          setTreePending(false)
          if (result && result.ok === true && Array.isArray(result.entries)) {
            setEntries(result.entries.slice())
            setTreeError('')
          } else {
            setEntries([])
            setTreeError(toText(result && result.reason) || 'network')
          }
          if (typeof done === 'function') done(result)
        })
      }

      function openDir(nextDir) {
        var target = toText(nextDir)
        setDir(target)
        setSelectedFile('')
        setFileData(null)
        setFileError('')
        setFilePending(false)
        abortFile()
        loadTree(target)
      }

      function openFile(entry) {
        var filePath = toText(entry && entry.path)
        if (!filePath) return
        abortFile()
        setSelectedFile(filePath)
        setFileData(null)
        setFileError('')
        setFilePending(true)
        var url = kind === 'local'
          ? withQuery(LOCAL_BASE + '/file', [
            { key: 'path', value: repo },
            { key: 'file', value: filePath }
          ])
          : withQuery(GITHUB_BASE + '/file', [
            { key: 'name', value: repo },
            { key: 'file', value: filePath },
            { key: 'ref', value: refName }
          ])
        fileAbort.current = requestJson(url, null, function (result) {
          if (!alive.current) return
          fileAbort.current = null
          setFilePending(false)
          if (result && result.ok === true) {
            setFileData(result)
            setFileError('')
          } else {
            setFileData(null)
            setFileError(toText(result && result.reason) || 'network')
          }
        })
      }

      function requestClose() {
        try {
          if (typeof props.onClose === 'function') props.onClose()
        } catch (error) {
          /* ignore */
        }
      }

      useEffect(function () {
        alive.current = true
        var element = dialogRef.current
        try {
          if (element && typeof element.show === 'function' && element.open !== true) element.show()
        } catch (error) {
          /* an already-open dialog is fine */
        }
        loadTree('')
        function onPointerDown(event) {
          try {
            if (!event || !event.target) return
            if (element && typeof element.contains === 'function' && element.contains(event.target)) return
          } catch (error) {
            return
          }
          requestClose()
        }
        function onKeyDown(event) {
          try {
            if (!event || (event.key !== 'Escape' && event.key !== 'Esc')) return
            if (typeof event.preventDefault === 'function') event.preventDefault()
          } catch (error) {
            return
          }
          requestClose()
        }
        try {
          if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
            document.addEventListener('pointerdown', onPointerDown, true)
            document.addEventListener('keydown', onKeyDown, true)
          }
        } catch (error) {
          /* ignore */
        }
        return function () {
          alive.current = false
          abortTree()
          abortFile()
          try {
            if (typeof document !== 'undefined' && document && typeof document.removeEventListener === 'function') {
              document.removeEventListener('pointerdown', onPointerDown, true)
              document.removeEventListener('keydown', onKeyDown, true)
            }
          } catch (error) {
            /* ignore */
          }
          try {
            if (element && typeof element.close === 'function' && element.open === true) element.close()
          } catch (error) {
            /* ignore */
          }
        }
      }, [])

      function formatFileSize(value) {
        var bytes = toNumber(value)
        if (bytes === null || bytes < 0) return ''
        if (bytes < 1024) return String(Math.round(bytes)) + ' B'
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
      }

      var sortedEntries = entries.slice().sort(function (left, right) {
        var leftDir = left && left.type === 'dir'
        var rightDir = right && right.type === 'dir'
        if (leftDir !== rightDir) return leftDir ? -1 : 1
        var leftName = toText(left && left.name).toLowerCase()
        var rightName = toText(right && right.name).toLowerCase()
        return leftName < rightName ? -1 : leftName > rightName ? 1 : 0
      })

      var segments = dir ? dir.split('/').filter(Boolean) : []
      var crumbs = [
        h('button', {
          type: 'button',
          className: 'gitbar-filebrowser-crumb',
          key: 'crumb-root',
          title: repo,
          onClick: function () {
            openDir('')
          }
        }, '📁 ' + repoLabel)
      ]
      segments.forEach(function (segment, index) {
        crumbs.push(h('span', { className: 'gitbar-filebrowser-crumb-sep', key: 'sep-' + index, 'aria-hidden': 'true' }, '›'))
        crumbs.push(h('button', {
          type: 'button',
          className: 'gitbar-filebrowser-crumb',
          key: 'crumb-' + index + '-' + segment,
          title: segments.slice(0, index + 1).join('/'),
          onClick: function () {
            openDir(segments.slice(0, index + 1).join('/'))
          }
        }, segment))
      })

      var treeBody = null
      if (treePending) {
        treeBody = h('div', { className: 'gitbar-filebrowser-state', key: 'tree-loading' }, t('fileBrowserLoading'))
      } else if (treeError) {
        treeBody = h(
          'div',
          { className: 'gitbar-filebrowser-state gitbar-filebrowser-error', key: 'tree-error', role: 'alert' },
          h('span', null, t('fileBrowserError')),
          h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', onClick: function () { loadTree(dir) } }, t('localGitRetry'))
        )
      } else if (entries.length === 0) {
        treeBody = h('div', { className: 'gitbar-filebrowser-state', key: 'tree-empty' }, t('fileBrowserEmpty'))
      } else {
        treeBody = h(
          'div',
          { className: 'gitbar-filebrowser-list', key: 'tree-list' },
          sortedEntries.map(function (entry, index) {
            var entryPath = toText(entry && entry.path)
            var isDir = entry && entry.type === 'dir'
            var sizeText = isDir ? '' : formatFileSize(entry && entry.size)
            var statusText = isDir ? '' : toText(entry && entry.status)
            return h(
              'button',
              {
                type: 'button',
                className: 'gitbar-filebrowser-row' + (isDir ? ' gitbar-filebrowser-row-dir' : '') + (selectedFile === entryPath ? ' gitbar-filebrowser-row-current' : ''),
                key: 'entry-' + index + '-' + entryPath,
                title: entryPath,
                onClick: function () {
                  if (isDir) openDir(entryPath)
                  else openFile(entry)
                }
              },
              h('span', { className: 'gitbar-filebrowser-icon', 'aria-hidden': 'true' }, isDir ? '📁' : '📄'),
              h('span', { className: 'gitbar-filebrowser-name' }, toText(entry && entry.name) || entryPath),
              statusText ? h('span', { className: 'gitbar-filebrowser-status gitbar-filebrowser-status-' + (statusText === '!' ? 'conflict' : statusText.toLowerCase()), title: fileStatusLabel(statusText, t) }, statusText) : null,
              sizeText ? h('span', { className: 'gitbar-filebrowser-size' }, sizeText) : null
            )
          })
        )
      }

      var previewBody = null
      if (!selectedFile) {
        previewBody = h('div', { className: 'gitbar-filebrowser-state', key: 'preview-empty' }, t('fileBrowserEmpty'))
      } else if (filePending) {
        previewBody = h('div', { className: 'gitbar-filebrowser-state', key: 'preview-loading' }, t('fileBrowserLoading'))
      } else if (fileError) {
        previewBody = h(
          'div',
          { className: 'gitbar-filebrowser-state gitbar-filebrowser-error', key: 'preview-error', role: 'alert' },
          h('span', null, t('fileBrowserError')),
          h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', onClick: function () { openFile({ path: selectedFile }) } }, t('localGitRetry'))
        )
      } else if (fileData && fileData.binary === true) {
        previewBody = h('div', { className: 'gitbar-filebrowser-state', key: 'preview-binary' }, t('fileBrowserBinary'))
      } else if (fileData) {
        previewBody = h(
          'div',
          { className: 'gitbar-filebrowser-preview-body', key: 'preview-text' },
          renderFilePreviewBody(fileData.text, selectedFile, { disableImages: kind === 'github' }),
          fileData.truncated === true ? h('div', { className: 'gitbar-filebrowser-hint' }, t('fileBrowserTruncated')) : null
        )
      } else {
        previewBody = h('div', { className: 'gitbar-filebrowser-state', key: 'preview-none' }, t('fileBrowserEmpty'))
      }

      return h(
        'dialog',
        {
          ref: dialogRef,
          className: 'gitbar-panel gitbar-filebrowser-dialog',
          'aria-label': t('fileBrowserTitle'),
          onCancel: function (event) {
            try {
              if (event && typeof event.preventDefault === 'function') event.preventDefault()
            } catch (error) {
              /* ignore */
            }
            requestClose()
          },
          style: {
            position: 'fixed',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            width: 'min(1080px, calc(100vw - 48px))',
            height: '80vh',
            maxHeight: '80vh',
            margin: 0,
            right: 'auto',
            bottom: 'auto',
            padding: 0,
            overflow: 'hidden',
            zIndex: 2147483647
          }
        },
        h('style', { key: 'gitbar-filebrowser-style' }, CSS),
        h(
          'div',
          { className: 'gitbar-filebrowser' },
          h(
            'div',
            { className: 'gitbar-filebrowser-head' },
            h('span', { className: 'gitbar-filebrowser-title' }, t('fileBrowserTitle')),
            h('span', { className: 'gitbar-filebrowser-repo', title: repo }, repoLabel),
            h('span', { className: 'gitbar-spacer' }),
            h('button', { type: 'button', className: 'gitbar-btn', title: t('close'), 'aria-label': t('close'), onClick: requestClose }, '×')
          ),
          h(
            'div',
            { className: 'gitbar-filebrowser-body' },
            h(
              'div',
              { className: 'gitbar-filebrowser-tree' },
              h('div', { className: 'gitbar-filebrowser-crumbs' }, crumbs),
              treeBody
            ),
            h(
              'div',
              { className: 'gitbar-filebrowser-preview' },
              h(
                'div',
                { className: 'gitbar-filebrowser-preview-head', title: selectedFile },
                selectedFile
                  ? (function () {
                    var parts = selectedFile.split('/')
                    var name = parts.pop()
                    var dirPart = parts.join('/')
                    return [
                      dirPart ? h('span', { className: 'gitbar-filebrowser-preview-dir', key: 'dir' }, dirPart + ' › ') : null,
                      h('span', { className: 'gitbar-filebrowser-preview-name', key: 'name' }, name),
                    ]
                  })()
                  : t('fileBrowserTitle')
              ),
              previewBody
            )
          )
        )
      )
    }

    // Local git repositories: scan roots, list repos, open them as workspaces.
    function LocalGitPage(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId) || lastCapsuleSessionId
      var rootsHook = useState([])
      var roots = rootsHook[0]
      var setRoots = rootsHook[1]
      var reposHook = useState([])
      var repos = reposHook[0]
      var setRepos = reposHook[1]
      var scannedHook = useState(null)
      var scanned = scannedHook[0]
      var setScanned = scannedHook[1]
      var pendingHook = useState(true)
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var errorHook = useState('')
      var error = errorHook[0]
      var setError = errorHook[1]
      var queryHook = useState('')
      var query = queryHook[0]
      var setQuery = queryHook[1]
      var appliedHook = useState('')
      var appliedQuery = appliedHook[0]
      var setAppliedQuery = appliedHook[1]
      var sortHook = useState('recent')
      var sort = sortHook[0]
      var setSort = sortHook[1]
      var addValueHook = useState('')
      var addValue = addValueHook[0]
      var setAddValue = addValueHook[1]
      var addPendingHook = useState(false)
      var addPending = addPendingHook[0]
      var setAddPending = addPendingHook[1]
      var noticeHook = useState('')
      var notice = noticeHook[0]
      var setNotice = noticeHook[1]
      var detailNoticeHook = useState('')
      var detailNotice = detailNoticeHook[0]
      var setDetailNotice = detailNoticeHook[1]
      var tagConfirmHook = useState('')
      var tagConfirm = tagConfirmHook[0]
      var setTagConfirm = tagConfirmHook[1]
      var detailNoticeTimer = useRef(null)
      var openingHook = useState('')
      var openingPath = openingHook[0]
      var setOpeningPath = openingHook[1]
      var detailPathHook = useState('')
      var detailPath = detailPathHook[0]
      var setDetailPath = detailPathHook[1]
      var detailHook = useState(null)
      var detail = detailHook[0]
      var setDetail = detailHook[1]
      var detailPendingHook = useState(false)
      var detailPending = detailPendingHook[0]
      var setDetailPending = detailPendingHook[1]
      var detailErrorHook = useState('')
      var detailError = detailErrorHook[0]
      var setDetailError = detailErrorHook[1]
      var graphHook = useState(null)
      var graph = graphHook[0]
      var setGraph = graphHook[1]
      var graphErrorHook = useState('')
      var graphError = graphErrorHook[0]
      var setGraphError = graphErrorHook[1]
      var detailAnchorHook = useState(null)
      var detailAnchor = detailAnchorHook[0]
      var setDetailAnchor = detailAnchorHook[1]
      var detailDialogRef = useRef(null)
      var favoritesHook = useState([])
      var favorites = favoritesHook[0]
      var setFavorites = favoritesHook[1]
      var favoritePendingHook = useState('')
      var favoritePending = favoritePendingHook[0]
      var setFavoritePending = favoritePendingHook[1]
      var actionPendingHook = useState('')
      var actionPending = actionPendingHook[0]
      var setActionPending = actionPendingHook[1]
      var terminalPendingHook = useState(false)
      var terminalPending = terminalPendingHook[0]
      var setTerminalPending = terminalPendingHook[1]
      var checkoutPendingHook = useState('')
      var checkoutPending = checkoutPendingHook[0]
      var setCheckoutPending = checkoutPendingHook[1]
      var fileBrowserHook = useState(null)
      var fileBrowser = fileBrowserHook[0]
      var setFileBrowser = fileBrowserHook[1]
      var copiedBranchHook = useState('')
      var copiedBranch = copiedBranchHook[0]
      var setCopiedBranch = copiedBranchHook[1]
      var copyTimer = useRef(null)
      var alive = useRef(true)
      var rootsAbort = useRef(null)
      var scanAbort = useRef(null)
      var detailAbort = useRef(null)
      var graphAbort = useRef(null)
      var configAbort = useRef(null)
      var actionAbort = useRef(null)
      var terminalAbort = useRef(null)
      var checkoutAbort = useRef(null)
      var searchTimer = useRef(null)
      var noticeTimer = useRef(null)

      function showNotice(text) {
        var message = toText(text)
        if (!message) return
        setNotice(message)
        try {
          if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
        } catch (error) {
          /* ignore */
        }
        noticeTimer.current = setTimeout(function () {
          noticeTimer.current = null
          if (alive.current) setNotice('')
        }, 1600)
      }

      function loadRoots(done) {
        try {
          if (rootsAbort.current) rootsAbort.current()
        } catch (error) {
          /* ignore */
        }
        rootsAbort.current = requestJson(
          withQuery(LOCAL_BASE + '/roots', [{ key: 'session', value: sessionId }]),
          null,
          function (result) {
            if (!alive.current) return
            rootsAbort.current = null
            if (result && result.ok === true) {
              if (Array.isArray(result.roots)) setRoots(result.roots)
              var rootsConfig = result.config && typeof result.config === 'object' ? result.config : null
              if (rootsConfig && Array.isArray(rootsConfig.localFavorites)) {
                setFavorites(rootsConfig.localFavorites.filter(function (value) { return toText(value) !== '' }))
              }
            }
            if (typeof done === 'function') done()
          }
        )
      }

      function loadCachedRepos(done) {
        requestJson(
          withQuery(LOCAL_BASE + '/repos', [{ key: 'session', value: sessionId }]),
          null,
          function (result) {
            if (!alive.current) return
            if (result && result.ok === true && Array.isArray(result.repos)) {
              setRepos(result.repos)
              if (result.scanned && typeof result.scanned === 'object') setScanned(result.scanned)
              gitbarLocalViewCache.scan = { repos: result.repos, scanned: result.scanned || null }
              gitbarLocalViewCache.scanAt = Date.now()
            }
            if (typeof done === 'function') done()
          }
        )
      }

      function scanRepos(done) {
        try {
          if (scanAbort.current) scanAbort.current()
        } catch (error) {
          /* ignore */
        }
        setPending(true)
        setError('')
        scanAbort.current = requestJson(
          LOCAL_BASE + '/scan',
          { method: 'POST', body: JSON.stringify({}) },
          function (result) {
            if (!alive.current) return
            scanAbort.current = null
            setPending(false)
            if (result && result.ok === true && Array.isArray(result.repos)) {
              setRepos(result.repos)
              setScanned(result.scanned && typeof result.scanned === 'object' ? result.scanned : null)
              setError('')
              gitbarLocalViewCache.scan = { repos: result.repos, scanned: result.scanned || null }
              gitbarLocalViewCache.scanAt = Date.now()
            } else {
              setError(toText(result && result.reason) || 'network')
            }
            if (typeof done === 'function') done(result)
          }
        )
      }

      function saveConfig(nextRoots, nextFavorites, done) {
        var payload = {
          uiMode: gitbarUiMode(),
          localScanRoots: Array.isArray(nextRoots) ? nextRoots : [],
          localFavorites: Array.isArray(nextFavorites) ? nextFavorites : []
        }
        try {
          if (configAbort.current) configAbort.current()
        } catch (error) {
          /* ignore */
        }
        configAbort.current = requestJson(
          GITHUB_BASE + '/config',
          { method: 'POST', body: JSON.stringify(payload) },
          function (result) {
            if (!alive.current) return
            configAbort.current = null
            if (result && result.ok === true) {
              var config = result.config && typeof result.config === 'object' ? result.config : null
              if (config && Array.isArray(config.localScanRoots)) setRoots(config.localScanRoots)
              else setRoots(payload.localScanRoots)
              if (config && Array.isArray(config.localFavorites)) setFavorites(config.localFavorites)
              else setFavorites(payload.localFavorites)
              if (typeof done === 'function') done(true, result)
              return
            }
            if (typeof done === 'function') done(false, result)
          }
        )
      }

      function saveRoots(nextRoots, done) {
        saveConfig(nextRoots, favorites, done)
      }

      function toggleFavorite(path) {
        var target = toText(path)
        if (!target || favoritePending) return
        var removing = favorites.indexOf(target) >= 0
        var nextFavorites = favorites.filter(function (item) {
          return toText(item) !== target
        })
        if (!removing) nextFavorites.push(target)
        setFavorites(nextFavorites)
        setFavoritePending(target)
        saveConfig(roots, nextFavorites, function (ok) {
          if (!alive.current) return
          setFavoritePending('')
          if (!ok) {
            setFavorites(favorites)
            showNotice(t('localGitError'))
          }
        })
      }

      function addRootValue(value) {
        var text = toText(value).trim()
        if (!text) return
        var nextRoots = roots.slice()
        if (nextRoots.indexOf(text) < 0) nextRoots.push(text)
        setAddPending(true)
        saveRoots(nextRoots, function (ok) {
          if (!alive.current) return
          setAddPending(false)
          if (!ok) {
            showNotice(t('localGitError'))
            return
          }
          setAddValue('')
          showNotice(t('localGitRootAdded'))
          scanRepos()
        })
      }

      function openExplorerFallback() {
        setAddPending(true)
        requestJson(
          LOCAL_BASE + '/open',
          { method: 'POST', body: JSON.stringify({ path: roots.length > 0 ? toText(roots[0]) : '' }) },
          function (result) {
            if (!alive.current) return
            setAddPending(false)
            if (result && result.ok === true) {
              showNotice(t('localGitExplorerHint'))
              return
            }
            showNotice(t('localGitPickFolderFail'))
          }
        )
      }

      function addRoot() {
        if (addPending) return
        var value = toText(addValue).trim()
        if (value !== '') {
          addRootValue(value)
          return
        }
        // Empty input: use the same native directory picker the clone panel uses
        // ("修改目录"), which opens the system folder-selection UI.
        var ui = props.services && props.services.uiWorkspace ? props.services.uiWorkspace : resolveUiWorkspace()
        if (ui && typeof ui.pickDirectory === 'function') {
          setAddPending(true)
          Promise.resolve()
            .then(function () {
              return ui.pickDirectory()
            })
            .then(
              function (picked) {
                if (!alive.current) return
                setAddPending(false)
                var chosen = toText(picked).trim()
                if (!chosen) return
                setAddValue(chosen)
                addRootValue(chosen)
              },
              function () {
                if (!alive.current) return
                setAddPending(false)
                openExplorerFallback()
              }
            )
          return
        }
        openExplorerFallback()
      }

      function removeRoot(root) {
        var target = toText(root)
        if (!target) return
        var nextRoots = roots.filter(function (item) {
          return toText(item) !== target
        })
        saveRoots(nextRoots, function (ok) {
          if (!alive.current || !ok) return
          scanRepos()
        })
      }

      function copyPath(path) {
        copyClientText(path)
        showNotice(t('localGitCopied'))
      }

      function openFolder(path) {
        var target = toText(path)
        if (!target) return
        setOpeningPath(target)
        requestJson(
          LOCAL_BASE + '/open',
          { method: 'POST', body: JSON.stringify({ path: target }) },
          function (result) {
            if (!alive.current) return
            setOpeningPath('')
            if (result && result.ok === true) {
              showNotice(t('localGitOpenFolderDone'))
              return
            }
            showNotice(t('localGitOpenFolderFail'))
          }
        )
      }

      function loadRepoDetail(path, fresh, done) {
        var target = toText(path)
        if (!target) return
        try {
          if (detailAbort.current) detailAbort.current()
        } catch (error) {
          /* ignore */
        }
        setDetailPending(true)
        setDetailError('')
        var detailQuery = [{ key: 'path', value: target }]
        if (fresh === true) detailQuery.push({ key: 'fresh', value: '1' })
        detailAbort.current = requestJson(
          withQuery(LOCAL_BASE + '/state', detailQuery),
          null,
          function (result) {
            if (!alive.current) return
            detailAbort.current = null
            setDetailPending(false)
            if (result && result.ok === true) {
              setDetail(result)
              setDetailError('')
              rememberLocalView(gitbarLocalViewCache.details, target, result)
            } else {
              setDetail(null)
              setDetailError(toText(result && result.reason) || 'network')
            }
            if (typeof done === 'function') done(result)
          }
        )
      }

      function loadRepoGraph(path) {
        var target = toText(path)
        if (!target) return
        try {
          if (graphAbort.current) graphAbort.current()
        } catch (error) {
          /* ignore */
        }
        setGraphError('')
        graphAbort.current = requestJson(
          withQuery(LOCAL_BASE + '/graph', [
            { key: 'path', value: target },
            { key: 'limit', value: '100' }
          ]),
          null,
          function (result) {
            if (!alive.current) return
            graphAbort.current = null
            if (result && result.ok === true && result.graph && Array.isArray(result.graph.commits)) {
              setGraph(result.graph)
              rememberLocalView(gitbarLocalViewCache.graphs, target, result.graph)
            } else {
              setGraph(null)
              setGraphError(toText(result && result.reason) || 'network')
            }
          }
        )
      }

      function showDetailNotice(value) {
        var message = toText(value)
        if (!message) return
        setDetailNotice(message)
        try {
          if (detailNoticeTimer.current !== null) clearTimeout(detailNoticeTimer.current)
        } catch (error) {
          /* ignore */
        }
        detailNoticeTimer.current = setTimeout(function () {
          detailNoticeTimer.current = null
          setDetailNotice('')
        }, 4000)
      }

      function showActionFailure(result) {
        var detail = toText(result && result.detail) || toText(result && result.err) || toText(result && result.reason) || 'error'
        var template = toText(t('localGitActionFailed'))
        showDetailNotice(template.indexOf('{detail}') >= 0 ? template.replace('{detail}', detail) : template + '：' + detail)
      }

      function runRepoAction(action) {
        var target = toText(detailPath)
        var kind = action === 'fetch' ? 'fetch' : 'pull'
        if (!target || actionPending) return
        setActionPending(kind)
        try {
          if (actionAbort.current) actionAbort.current()
        } catch (error) {
          /* ignore */
        }
        actionAbort.current = requestJson(
          LOCAL_BASE + '/git',
          { method: 'POST', body: JSON.stringify({ path: target, action: kind }) },
          function (result) {
            if (!alive.current) return
            actionAbort.current = null
            setActionPending('')
            if (result && result.ok === true) {
              showDetailNotice(kind === 'pull' ? t('localGitPulled') : t('localGitFetched'))
              loadRepoDetail(target, true)
              loadRepoGraph(target)
              return
            }
            showActionFailure(result)
          }
        )
      }

      function openRepoTerminal() {
        var target = toText(detailPath)
        if (!target || terminalPending) return
        setTerminalPending(true)
        try {
          if (terminalAbort.current) terminalAbort.current()
        } catch (error) {
          /* ignore */
        }
        terminalAbort.current = requestJson(
          LOCAL_BASE + '/terminal',
          { method: 'POST', body: JSON.stringify({ path: target }) },
          function (result) {
            if (!alive.current) return
            terminalAbort.current = null
            setTerminalPending(false)
            if (result && result.ok === true) {
              showDetailNotice(t('localGitTerminalOpened'))
              return
            }
            showActionFailure(result)
          }
        )
      }

      function checkoutBranch(branchName) {
        var target = toText(detailPath)
        var name = toText(branchName)
        if (!target || !name || checkoutPending) return
        setCheckoutPending(name)
        try {
          if (checkoutAbort.current) checkoutAbort.current()
        } catch (error) {
          /* ignore */
        }
        checkoutAbort.current = requestJson(
          LOCAL_BASE + '/git',
          { method: 'POST', body: JSON.stringify({ path: target, action: 'checkout', branch: name }) },
          function (result) {
            if (!alive.current) return
            checkoutAbort.current = null
            setCheckoutPending('')
            if (result && result.ok === true) {
              showDetailNotice(t('localGitCheckoutDone'))
              loadRepoDetail(target, true)
              loadRepoGraph(target)
              return
            }
            showActionFailure(result)
          }
        )
      }

      function openRepoDetail(path, event) {
        var target = toText(path)
        if (!target) return
        var rect = null
        try {
          var node = event && event.currentTarget ? event.currentTarget : null
          if (node && typeof node.getBoundingClientRect === 'function') rect = node.getBoundingClientRect()
        } catch (error) {
          rect = null
        }
        setDetailAnchor(rect ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } : null)
        setDetailPath(target)
        var cachedDetail = cachedLocalView(gitbarLocalViewCache.details, target, 20_000)
        var cachedGraph = cachedLocalView(gitbarLocalViewCache.graphs, target, 20_000)
        setDetail(cachedDetail)
        setGraph(cachedGraph)
        setGraphError('')
        loadRepoDetail(target)
        loadRepoGraph(target)
      }

      function prefetchRepoDetail(path) {
        var target = toText(path)
        if (!target || cachedLocalView(gitbarLocalViewCache.details, target, 20_000)) return
        requestJson(
          withQuery(LOCAL_BASE + '/state', [{ key: 'path', value: target }]),
          null,
          function (result) {
            if (result && result.ok === true) rememberLocalView(gitbarLocalViewCache.details, target, result)
          }
        )
        requestJson(
          withQuery(LOCAL_BASE + '/graph', [
            { key: 'path', value: target },
            { key: 'limit', value: '100' }
          ]),
          null,
          function (result) {
            if (result && result.ok === true && result.graph) rememberLocalView(gitbarLocalViewCache.graphs, target, result.graph)
          }
        )
      }

      function closeRepoDetail() {
        setTagConfirm('')
        try {
          if (detailAbort.current) detailAbort.current()
        } catch (error) {
          /* ignore */
        }
        detailAbort.current = null
        try {
          if (graphAbort.current) graphAbort.current()
        } catch (error) {
          /* ignore */
        }
        graphAbort.current = null
        try {
          if (actionAbort.current) actionAbort.current()
        } catch (error) {
          /* ignore */
        }
        actionAbort.current = null
        try {
          if (terminalAbort.current) terminalAbort.current()
        } catch (error) {
          /* ignore */
        }
        terminalAbort.current = null
        try {
          if (checkoutAbort.current) checkoutAbort.current()
        } catch (error) {
          /* ignore */
        }
        checkoutAbort.current = null
        setActionPending('')
        setTerminalPending(false)
        setCheckoutPending('')
        setDetailPath('')
        setDetailAnchor(null)
        setDetail(null)
        setDetailError('')
        setDetailPending(false)
        setGraph(null)
        setGraphError('')
      }

      useEffect(function () {
        alive.current = true
        // Warm render from the client cache; the network refresh runs behind it.
        try {
          var warm = gitbarLocalViewCache.scan && Date.now() - gitbarLocalViewCache.scanAt < 20_000 ? gitbarLocalViewCache.scan : null
          if (warm) {
            setRepos(warm.repos)
            if (warm.scanned) setScanned(warm.scanned)
            setPending(false)
          }
        } catch (error) {
          /* ignore */
        }
        loadRoots()
        loadCachedRepos(function () {
          if (alive.current) scanRepos()
        })
        return function () {
          alive.current = false
          try {
            if (rootsAbort.current) rootsAbort.current()
          } catch (error) {
            /* ignore */
          }
          rootsAbort.current = null
          try {
            if (scanAbort.current) scanAbort.current()
          } catch (error) {
            /* ignore */
          }
          scanAbort.current = null
          try {
            if (detailAbort.current) detailAbort.current()
          } catch (error) {
            /* ignore */
          }
          detailAbort.current = null
          try {
            if (graphAbort.current) graphAbort.current()
          } catch (error) {
            /* ignore */
          }
          graphAbort.current = null
          try {
            if (configAbort.current) configAbort.current()
          } catch (error) {
            /* ignore */
          }
          configAbort.current = null
          try {
            if (actionAbort.current) actionAbort.current()
          } catch (error) {
            /* ignore */
          }
          actionAbort.current = null
          try {
            if (terminalAbort.current) terminalAbort.current()
          } catch (error) {
            /* ignore */
          }
          terminalAbort.current = null
          try {
            if (checkoutAbort.current) checkoutAbort.current()
          } catch (error) {
            /* ignore */
          }
          checkoutAbort.current = null
          try {
            if (searchTimer.current !== null) clearTimeout(searchTimer.current)
          } catch (error) {
            /* ignore */
          }
          searchTimer.current = null
          try {
            if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
          } catch (error) {
            /* ignore */
          }
          noticeTimer.current = null
          try {
            if (copyTimer.current !== null) clearTimeout(copyTimer.current)
          } catch (error) {
            /* ignore */
          }
          copyTimer.current = null
          try {
            if (detailNoticeTimer.current !== null) clearTimeout(detailNoticeTimer.current)
          } catch (error) {
            /* ignore */
          }
          detailNoticeTimer.current = null
        }
      }, [sessionId])

      // Show the repository detail as a floating dialog panel; close it when the
      // selection clears or the component unmounts.
      useEffect(function () {
        if (!detailPath) return undefined
        var element = detailDialogRef.current
        try {
          if (element && typeof element.show === 'function' && element.open !== true) element.show()
        } catch (error) {
          /* an already-open dialog is fine */
        }
        function onPointerDown(event) {
          try {
            if (typeof document !== 'undefined' && document && typeof document.querySelector === 'function' && document.querySelector('.gitbar-filebrowser-dialog')) return
          } catch (error) {
            /* ignore */
          }
          try {
            if (!element || !event || !event.target) return
            if (typeof element.contains === 'function' && element.contains(event.target)) return
          } catch (error) {
            return
          }
          closeRepoDetail()
        }
        try {
          if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
            document.addEventListener('pointerdown', onPointerDown, true)
          }
        } catch (error) {
          /* ignore */
        }
        return function () {
          try {
            if (typeof document !== 'undefined' && document && typeof document.removeEventListener === 'function') {
              document.removeEventListener('pointerdown', onPointerDown, true)
            }
          } catch (error) {
            /* ignore */
          }
          try {
            if (element && typeof element.close === 'function' && element.open === true) element.close()
          } catch (error) {
            /* ignore */
          }
        }
      }, [detailPath])

      function onQueryChange(value) {
        var next = toText(value)
        setQuery(next)
        try {
          if (searchTimer.current !== null) clearTimeout(searchTimer.current)
        } catch (error) {
          /* ignore */
        }
        searchTimer.current = setTimeout(function () {
          searchTimer.current = null
          if (!alive.current) return
          setAppliedQuery(next.trim().toLowerCase())
        }, 300)
      }

      var filtered = repos.filter(function (repo) {
        if (!appliedQuery) return true
        var haystack = (toText(repo && repo.name) + ' ' + toText(repo && repo.path) + ' ' + toText(repo && repo.remote)).toLowerCase()
        return haystack.indexOf(appliedQuery) >= 0
      })
      filtered = filtered.slice().sort(function (a, b) {
        if (sort === 'name') {
          var an = toText(a && a.name).toLowerCase()
          var bn = toText(b && b.name).toLowerCase()
          return an < bn ? -1 : an > bn ? 1 : 0
        }
        var at = toNumber(a && a.commit && a.commit.date)
        if (at === null) at = 0
        var bt = toNumber(b && b.commit && b.commit.date)
        if (bt === null) bt = 0
        return bt - at
      })
      var repoCount = toNumber(scanned && scanned.found)
      if (repoCount === null) repoCount = repos.length
      var dirCount = toNumber(scanned && scanned.dirs)
      if (dirCount === null) dirCount = 0
      var msCount = toNumber(scanned && scanned.ms)
      if (msCount === null) msCount = 0
      var subtitleText = toText(t('localGitSubtitle'))
        .replace('{repos}', String(repoCount))
        .replace('{dirs}', String(dirCount))
        .replace('{ms}', String(msCount))

      var rows = []
      if (pending && repos.length === 0) {
        rows.push(h('div', { className: 'gitbar-local-state', key: 'loading' }, t('loading')))
      } else if (error) {
        rows.push(
          h(
            'div',
            { className: 'gitbar-local-state gitbar-local-error', key: 'error', role: 'alert' },
            h('span', null, t('localGitError')),
            h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', onClick: function () { scanRepos() } }, t('localGitRetry'))
          )
        )
      } else if (filtered.length === 0) {
        rows.push(h('div', { className: 'gitbar-local-state', key: 'empty' }, t('localGitEmpty')))
      } else {
        var favoriteMap = Object.create(null)
        favorites.forEach(function (favoritePath) {
          favoriteMap[toText(favoritePath)] = true
        })
        var favoriteRepos = filtered.filter(function (repo) {
          return favoriteMap[toText(repo && repo.path)] === true
        })
        var directoryRepos = filtered.filter(function (repo) {
          return favoriteMap[toText(repo && repo.path)] !== true
        })
        var groups = []
        if (favoriteRepos.length > 0) groups.push({ key: 'favorites', title: t('localGitFavorites'), repos: favoriteRepos })
        var groupLookup = Object.create(null)
        directoryRepos.forEach(function (repo) {
          var rootValue = toText(repo && repo.root)
          var groupKey = rootValue || '__other__'
          if (!Object.prototype.hasOwnProperty.call(groupLookup, groupKey)) {
            groupLookup[groupKey] = groups.length
            var groupTitle = t('localGitTitle')
            if (rootValue) {
              var rootParts = rootValue.replace(/[\\/]+$/, '').split(/[\\/]/).filter(Boolean)
              groupTitle = rootParts.length > 0 ? rootParts[rootParts.length - 1] : rootValue
            }
            groups.push({ key: groupKey, title: groupTitle, repos: [] })
          }
          groups[groupLookup[groupKey]].repos.push(repo)
        })
        groups.forEach(function (group, groupIndex) {
          rows.push(
            h(
              'div',
              { className: 'gitbar-local-group', key: 'group-' + groupIndex + '-' + group.key },
              h('span', { className: 'gitbar-local-group-title' }, group.title),
              h('span', { className: 'gitbar-local-group-count' }, String(group.repos.length))
            )
          )
          group.repos.forEach(function (repo, index) {
          var path = toText(repo && repo.path)
          var remote = toText(repo && repo.remote)
          var branch = toText(repo && repo.branch)
          var dirtyNumber = toNumber(repo && repo.dirty)
          if (dirtyNumber === null && repo && repo.dirty === true) dirtyNumber = 1
          if (dirtyNumber === null) dirtyNumber = 0
          var commit = repo && repo.commit && typeof repo.commit === 'object' ? repo.commit : null
          var commitDate = toNumber(commit && commit.date)
          rows.push(
            h(
              'div',
              {
                className: 'gitbar-local-row',
                key: 'local-' + groupIndex + '-' + index + '-' + path,
                role: 'button',
                tabIndex: 0,
                title: path,
                onMouseEnter: function () {
                  prefetchRepoDetail(path)
                },
                onFocus: function () {
                  prefetchRepoDetail(path)
                },
                onClick: function (event) {
                  openRepoDetail(path, event)
                },
                onKeyDown: function (event) {
                  try {
                    if (!event) return
                    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar' && event.keyCode !== 13 && event.keyCode !== 32) return
                    if (typeof event.preventDefault === 'function') event.preventDefault()
                  } catch (error) {
                    return
                  }
                  openRepoDetail(path, event)
                }
              },
              h(
                'div',
                { className: 'gitbar-local-main' },
                h(
                  'div',
                  { className: 'gitbar-local-name-row' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-local-fav' + (favorites.some(function (item) { return toText(item) === path }) ? ' gitbar-local-fav-on' : ''),
                      title: favorites.some(function (item) { return toText(item) === path }) ? t('localGitFavoriteRemove') : t('localGitFavoriteAdd'),
                      'aria-label': favorites.some(function (item) { return toText(item) === path }) ? t('localGitFavoriteRemove') : t('localGitFavoriteAdd'),
                      'aria-pressed': favorites.some(function (item) { return toText(item) === path }) ? 'true' : 'false',
                      disabled: favoritePending === path,
                      onClick: function (event) {
                        if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                        toggleFavorite(path)
                      },
                      onKeyDown: function (event) {
                        if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                      }
                    },
                    favoritePending === path
                      ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' })
                      : (favorites.some(function (item) { return toText(item) === path }) ? '★' : '☆')
                  ),
                  h('span', { className: 'gitbar-local-name', title: toText(repo && repo.name) || path }, toText(repo && repo.name) || path)
                ),
                h(
                  'div',
                  { className: 'gitbar-local-meta' },
                  branch ? h('span', { className: 'gitbar-github-chip', key: 'branch' }, branch) : null,
                  dirtyNumber > 0 ? h('span', { className: 'gitbar-local-badge gitbar-local-badge-dirty', key: 'dirty' }, toText(t('localGitDirty')).replace('{n}', String(dirtyNumber))) : null,
                  remote ? h('span', { className: 'gitbar-local-remote', key: 'remote', title: remote }, remote) : null
                ),
                commit
                  ? h(
                    'div',
                    { className: 'gitbar-local-commit' },
                    h('span', { className: 'gitbar-local-commit-subject', title: toText(commit.subject) }, toText(commit.subject)),
                    commitDate !== null ? h('span', { className: 'gitbar-local-commit-time' }, formatAgoText(t, commitDate, Date.now())) : null
                  )
                  : null
              ),
              h(
                'div',
                { className: 'gitbar-local-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-btn',
                    disabled: openingPath === path,
                    onClick: function (event) {
                      if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                      openFolder(path)
                    }
                  },
                  openingPath === path ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                  t('localGitOpenFolder')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-btn',
                    onClick: function (event) {
                      if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                      copyPath(path)
                    }
                  },
                  t('localGitCopyPath')
                )
              )
            )
          )
          })
        })
      }
      if (scanned && scanned.truncated === true) {
        rows.push(h('div', { className: 'gitbar-local-state', key: 'truncated' }, t('localGitTruncated')))
      }

      var detailDialog = null
      if (detailPath) {
        var detailName = ''
        try {
          detailName = detail && detail.path ? toText(detail.path).split(/[\\/]/).filter(Boolean).pop() : detailPath.split(/[\\/]/).filter(Boolean).pop()
        } catch (error) {
          detailName = detailPath
        }
        var detailBrowsePath = detail && toText(detail.path) ? toText(detail.path) : detailPath
        var detailBody = null
        if (detailPending && !detail) {
          detailBody = h('div', { className: 'gitbar-local-state', key: 'detail-loading' }, t('localGitDetailLoading'))
        } else if (detailError) {
          detailBody = h(
            'div',
            { className: 'gitbar-local-state gitbar-local-error', key: 'detail-error', role: 'alert' },
            h('span', null, t('localGitDetailError')),
            h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', onClick: function () { loadRepoDetail(detailPath, true) } }, t('localGitRetry'))
          )
        } else if (detail) {
          var detailState = detail.state && typeof detail.state === 'object' ? detail.state : {}
          var files = Array.isArray(detailState.files) ? detailState.files : []
          var commits = Array.isArray(detailState.commits) ? detailState.commits : []
          var branchList = Array.isArray(detail.branches) ? detail.branches : []
          var tagList = Array.isArray(detail.tags) ? detail.tags : []
          var fileRows = files.map(function (file, fileIndex) {
            var code = file && file.untracked ? '?' : file && file.conflicted ? '!' : (file && (file.index || file.worktree)) || 'M'
            var tone = code === '?' || code === 'A' ? 'added' : code === 'D' ? 'deleted' : 'modified'
            return h(
              'div',
              { className: 'gitbar-local-file', key: 'file-' + fileIndex + '-' + toText(file && file.path) },
              h('span', { className: 'gitbar-local-file-status gitbar-local-file-status-' + tone }, code),
              h('span', { className: 'gitbar-local-file-path', title: toText(file && file.path) }, toText(file && file.path)),
              file && file.index ? h('span', { className: 'gitbar-local-file-stage' }, 'staged') : null
            )
          })
          var commitRows = commits.slice(0, 30).map(function (commit, commitIndex) {
            return h(
              'div',
              { className: 'gitbar-local-commit-row', key: 'commit-' + commitIndex + '-' + toText(commit && commit.hash) },
              h('span', { className: 'gitbar-local-commit-hash' }, toText(commit && commit.hash)),
              h('span', { className: 'gitbar-local-commit-subject', title: toText(commit && commit.subject) }, toText(commit && commit.subject)),
              h('span', { className: 'gitbar-local-commit-time' }, toText(commit && commit.when))
            )
          })
          var branchRows = branchList.map(function (branch, branchIndex) {
            var branchName = toText(branch && branch.name)
            return h(
              'div',
              { className: 'gitbar-local-branch-row' + (branch && branch.current ? ' gitbar-local-branch-row-current' : ''), key: 'branch-' + branchIndex + '-' + branchName },
              h('span', { className: 'gitbar-local-branch-name', title: branchName }, branchName),
              branch && branch.current ? h('span', { className: 'gitbar-local-badge' }, t('localGitBranchTitle')) : null,
              branch && !branch.current
                ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-local-branch-checkout',
                    disabled: checkoutPending === branchName,
                    title: t('localGitCheckout'),
                    onClick: function () {
                      if (checkoutPending !== branchName) checkoutBranch(branchName)
                    }
                  },
                  checkoutPending === branchName ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                  t('localGitCheckout')
                )
                : null,
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn' + (copiedBranch === branchName ? ' gitbar-btn-copied' : ''),
                  title: copiedBranch === branchName ? t('localGitCopyBranchDone') : t('localGitCopyBranch'),
                  onClick: function () {
                    copyClientText(branchName)
                    setCopiedBranch(branchName)
                    try {
                      if (copyTimer.current !== null) clearTimeout(copyTimer.current)
                    } catch (error) {
                      /* ignore */
                    }
                    copyTimer.current = setTimeout(function () {
                      copyTimer.current = null
                      if (alive.current) setCopiedBranch('')
                    }, 1200)
                  }
                },
                copiedBranch === branchName ? '✓' : '⧉'
              )
            )
          })
          var ahead = toNumber(detailState.ahead)
          var behind = toNumber(detailState.behind)
          var aheadText = toText(t('localGitAheadBehind'))
            .replace('{ahead}', String(ahead === null ? 0 : ahead))
            .replace('{behind}', String(behind === null ? 0 : behind))
          detailBody = h(
            'div',
            { className: 'gitbar-local-detail-grid' },
            h(
              'div',
              { className: 'gitbar-local-panel gitbar-local-panel-changes', key: 'changes' },
              h('div', { className: 'gitbar-local-panel-title' }, t('localGitChanges') + ' (' + String(files.length) + ')'),
              files.length > 0 ? fileRows : h('div', { className: 'gitbar-local-hint' }, t('localGitClean'))
            ),
            h(
              'div',
              { className: 'gitbar-local-panel gitbar-local-panel-commits', key: 'commits' },
              h('div', { className: 'gitbar-local-panel-title' }, t('localGitCommitsTitle')),
              commits.length > 0 ? commitRows : h('div', { className: 'gitbar-local-hint' }, t('localGitClean'))
            ),
            h(
              'div',
              { className: 'gitbar-local-panel gitbar-local-panel-side', key: 'side' },
              h('div', { className: 'gitbar-local-panel-title' }, t('localGitBranchTitle') + ' (' + String(branchList.length) + ')'),
              branchRows,
              tagList.length > 0
                ? h(
                  'div',
                  { className: 'gitbar-local-tags', key: 'tags' },
                  h('div', { className: 'gitbar-local-panel-title', style: { marginTop: '8px' } }, t('localGitTagsTitle') + ' (' + String(tagList.length) + ')'),
                  h('div', { className: 'gitbar-local-tag-list' }, tagList.slice(0, 40).map(function (tag, tagIndex) {
                    var tagName = toText(tag && tag.name)
                    return h(
                      'div',
                      { className: 'gitbar-local-tag-item', key: 'tag-' + tagIndex + '-' + tagName },
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'gitbar-local-tag gitbar-local-tag-button',
                          title: (toText(tag && tag.hash) ? toText(tag.hash) + ' · ' : '') + t('localGitCheckoutTagHint'),
                          disabled: checkoutPending === tagName,
                          onClick: function () {
                            if (checkoutPending !== tagName) setTagConfirm(tagConfirm === tagName ? '' : tagName)
                          }
                        },
                        checkoutPending === tagName ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : tagName
                      ),
                      tagConfirm === tagName
                        ? h(
                          'div',
                          { className: 'gitbar-local-tag-confirm' },
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'gitbar-btn gitbar-github-btn gitbar-local-tag-confirm-btn',
                              onClick: function () {
                                setTagConfirm('')
                                checkoutBranch(tagName)
                              }
                            },
                            t('localGitConfirm')
                          ),
                          h(
                            'button',
                            { type: 'button', className: 'gitbar-btn gitbar-local-tag-confirm-btn', onClick: function () { setTagConfirm('') } },
                            t('localGitCancel')
                          )
                        )
                        : null
                    )
                  }))
                )
                : null,
              h('div', { className: 'gitbar-local-panel-title', style: { marginTop: '8px' } }, t('localGitRepoInfo')),
              h('div', { className: 'gitbar-local-hint' }, t('localGitHead') + '：' + (toText(detail.head) || '—').slice(0, 12)),
              detail.remotes && detail.remotes.length > 0
                ? h(
                  'div',
                  { className: 'gitbar-local-hint', title: detail.remotes.map(function (entry) { return toText(entry && entry.url) }).join('\n') },
                  t('localGitRemotesTitle') + '：' + detail.remotes.map(function (entry) { return toText(entry && entry.name) + ' ' + toText(entry && entry.url) }).join(' · ')
                )
                : detail.remote
                  ? h('div', { className: 'gitbar-local-hint', title: toText(detail.remote) }, t('localGitRemote') + '：' + toText(detail.remote))
                  : null,
              h('div', { className: 'gitbar-local-hint', title: toText(detail.path) }, toText(detail.path))
            )
          )
          var graphNode = null
          if (graph && Array.isArray(graph.commits) && graph.commits.length > 0) {
            var graphColumns = Math.max(1, Math.min(LANE_COUNT, toNumber(graph.columns) || 1))
            var graphLaneWidth = graphColumns * GRAPH_LANE_WIDTH + GRAPH_LANE_INSET
            var graphGeometryValue = null
            try {
              graphGeometryValue = graphGeometry(graph.commits)
            } catch (error) {
              graphGeometryValue = null
            }
            var graphRowNodes = graph.commits.map(function (commit, commitIndex) {
              var refs = Array.isArray(commit && commit.refs) ? commit.refs : []
              var chips = refs.slice(0, 4).map(function (ref, refIndex) {
                var kind = toText(ref && ref.kind)
                var tone = kind === 'head'
                  ? 'gitbar-graph-chip-head'
                  : kind === 'branch'
                    ? (ref && ref.current === true ? 'gitbar-graph-chip-current' : 'gitbar-graph-chip-branch')
                    : kind === 'tag'
                      ? 'gitbar-graph-chip-tag'
                      : 'gitbar-graph-chip-remote'
                return h('span', { className: 'gitbar-graph-chip ' + tone, key: 'chip-' + refIndex }, kind === 'tag' ? 'tag ' + toText(ref && ref.name) : toText(ref && ref.name))
              })
              var isHead = commit && commit.isHead === true
              return h(
                'div',
                { className: 'gitbar-graph-item', key: 'graph-' + commitIndex + '-' + toText(commit && commit.hash) },
                h(
                  'div',
                  {
                    className: 'gitbar-graph-row' + (isHead ? ' gitbar-graph-row-current' : ''),
                    title: toText(commit && commit.subject),
                    role: 'button',
                    tabIndex: 0
                  },
                  h('span', { className: 'gitbar-graph-lane', 'aria-hidden': 'true' }),
                  h(
                    'span',
                    { className: 'gitbar-graph-desc' },
                    chips,
                    isHead ? h('span', { className: 'gitbar-graph-now' }, t('current')) : null,
                    h('span', { className: 'gitbar-graph-subject' }, toText(commit && commit.subject))
                  ),
                  h('span', { className: 'gitbar-graph-date' }, formatWhen(commit && commit.iso, commit && commit.when)),
                  h('span', { className: 'gitbar-graph-author' }, toText(commit && commit.author)),
                  h('span', { className: 'gitbar-graph-hash' }, toText(commit && commit.hash))
                )
              )
            })
            graphNode = h(
              'div',
              { className: 'gitbar-local-panel gitbar-local-graph', key: 'graph' },
              h('div', { className: 'gitbar-local-panel-title' }, t('localGitGraphTitle') + ' (' + String(graph.commits.length) + ')'),
              h(
                'div',
                { className: 'gitbar-graph gitbar-local-graph-body', style: { '--gitbar-lane-w': graphLaneWidth + 'px' } },
                graphGeometryValue
                  ? h(MemoGraphCanvas, { key: 'local-graph-canvas', commits: graph.commits, columns: graphColumns, geometry: graphGeometryValue })
                  : null,
                h('div', { className: 'gitbar-graph-rows' }, graphRowNodes)
              )
            )
            detailBody = h('div', { className: 'gitbar-local-detail-stack' }, detailBody, graphNode)
          } else if (graphError) {
            detailBody = h('div', { className: 'gitbar-local-detail-stack' }, detailBody, h('div', { className: 'gitbar-local-hint', key: 'graph-error' }, t('localGitGraphEmpty')))
          }
        }
        var detailViewport = gitbarViewportSize()
        var dialogWidth = Math.min(1100, Math.max(560, (detailViewport.width || 1024) - 64))
        detailDialog = h(
          'dialog',
          {
            ref: detailDialogRef,
            className: 'gitbar-panel gitbar-local-detail-dialog',
            'aria-label': t('localGitDetail'),
            onCancel: function (event) {
              try {
                if (event && typeof event.preventDefault === 'function') event.preventDefault()
              } catch (error) {
                /* ignore */
              }
              closeRepoDetail()
            },
            style: {
              position: 'fixed',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: dialogWidth + 'px',
              height: '82vh',
              maxHeight: '82vh',
              overflow: 'hidden',
              display: fileBrowser ? 'none' : 'flex',
              margin: 0,
              right: 'auto',
              bottom: 'auto',
              zIndex: 2147483647
            }
          },
          h('style', { key: 'gitbar-local-style' }, CSS),
          h(
            'div',
            { className: 'gitbar-local-detail' },
            detailNotice ? h('div', { className: 'gitbar-local-detail-notice', role: 'status' }, detailNotice) : null,
            h(
              'div',
              { className: 'gitbar-local-detail-head' },
              h('button', { type: 'button', className: 'gitbar-btn', onClick: closeRepoDetail }, '← ' + t('localGitBack')),
              h('span', { className: 'gitbar-local-detail-title' }, detailName || t('localGitDetail')),
              h('span', { className: 'gitbar-local-detail-path', title: detailPath }, detailPath),
              h('span', { className: 'gitbar-spacer' }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn gitbar-github-btn',
                  onClick: function () {
                    setFileBrowser({ kind: 'local', repo: detailBrowsePath })
                  }
                },
                t('githubBrowseFiles')
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn gitbar-github-btn',
                  disabled: actionPending !== '',
                  onClick: function () {
                    if (!actionPending) runRepoAction('pull')
                  }
                },
                actionPending === 'pull' ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                t('localGitPull')
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn gitbar-github-btn',
                  disabled: actionPending !== '',
                  onClick: function () {
                    if (!actionPending) runRepoAction('fetch')
                  }
                },
                actionPending === 'fetch' ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                t('localGitFetch')
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn gitbar-github-btn',
                  disabled: terminalPending,
                  onClick: function () {
                    if (!terminalPending) openRepoTerminal()
                  }
                },
                terminalPending ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                t('localGitTerminal')
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn gitbar-github-btn',
                  disabled: detailPending,
                  onClick: function () {
                    if (!detailPending) loadRepoDetail(detailPath, true)
                  }
                },
                detailPending ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                detailPending ? t('localGitRefreshPending') : t('localGitRefresh')
              )
            ),
            detailBody
          )
        )
      }

      var fileBrowserNode = fileBrowser
        ? h(RepoFileBrowser, {
          key: 'local-file-browser-' + toText(fileBrowser.repo),
          kind: 'local',
          repo: toText(fileBrowser.repo),
          t: t,
          onClose: function () {
            setFileBrowser(null)
          }
        })
        : null

      return h(
        'div',
        { className: 'gitbar-local-page' },
        h('style', { key: 'gitbar-local-style' }, CSS),
        h(
          'div',
          { className: 'gitbar-local-card' },
          h(
            'div',
            { className: 'gitbar-local-head' },
            h(
              'div',
              { className: 'gitbar-local-heading' },
              h('span', { className: 'gitbar-local-title' }, t('localGitTitle')),
              h('span', { className: 'gitbar-local-subtitle' }, subtitleText)
            ),
            h('span', { className: 'gitbar-spacer' }),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn gitbar-github-btn',
                disabled: pending,
                onClick: function () {
                  if (pending) return
                  scanRepos(function () {
                    if (alive.current) showNotice(t('githubRefreshed'))
                  })
                }
              },
              pending ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
              pending ? t('localGitRefreshPending') : t('localGitRefresh')
            )
          ),
          h(
            'div',
            { className: 'gitbar-local-roots' },
            h('span', { className: 'gitbar-local-roots-label' }, t('localGitRoots')),
            roots.length > 0
              ? roots.map(function (root, rootIndex) {
                var value = toText(root)
                return h(
                  'span',
                  { className: 'gitbar-local-root', key: 'root-' + rootIndex + '-' + value, title: value },
                  h('span', { className: 'gitbar-local-root-text' }, value),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-local-root-remove',
                      title: t('localGitRemoveRoot'),
                      'aria-label': t('localGitRemoveRoot'),
                      onClick: function () {
                        removeRoot(value)
                      }
                    },
                    '×'
                  )
                )
              })
              : h('span', { className: 'gitbar-local-hint' }, t('localGitDefaultRootsHint')),
            h(
              'span',
              { className: 'gitbar-local-add' },
              h('input', {
                type: 'text',
                className: 'gitbar-github-input',
                value: addValue,
                placeholder: t('localGitAddRootPlaceholder'),
                'aria-label': t('localGitAddRootPlaceholder'),
                onChange: function (event) {
                  setAddValue(event && event.target ? event.target.value : '')
                },
                onKeyDown: function (event) {
                  try {
                    if (!event || event.key !== 'Enter') return
                    if (typeof event.preventDefault === 'function') event.preventDefault()
                  } catch (error) {
                    return
                  }
                  addRoot()
                }
              }),
              h(
                'button',
                { type: 'button', className: 'gitbar-btn gitbar-github-btn', disabled: addPending, onClick: addRoot },
                addPending ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                t('localGitAddRoot')
              )
            )
          ),
          h(
            'div',
            { className: 'gitbar-local-toolbar' },
            h('input', {
              type: 'text',
              className: 'gitbar-github-input',
              value: query,
              placeholder: t('localGitSearchPlaceholder'),
              'aria-label': t('localGitSearchPlaceholder'),
              onChange: function (event) {
                onQueryChange(event && event.target ? event.target.value : '')
              }
            }),
            h(
              'select',
              {
                className: 'gitbar-github-sort',
                value: sort,
                'aria-label': t('localGitSortRecent'),
                onChange: function (event) {
                  setSort(toText(event && event.target ? event.target.value : 'recent') === 'name' ? 'name' : 'recent')
                }
              },
              h('option', { value: 'recent' }, t('localGitSortRecent')),
              h('option', { value: 'name' }, t('localGitSortName'))
            )
          ),
          notice ? h('div', { className: 'gitbar-local-state', key: 'notice', role: 'status' }, notice) : null,
          h('div', { className: 'gitbar-local-list' }, rows)
        ),
        detailDialog,
        fileBrowserNode
      )
    }

    // main panel: the GitHub account page (full-width, own data fetching).
    // Org row for the account card (avatar + login, opens on GitHub).
    function GithubOrgItem(props) {
      var login = toText(props.login)
      var brokenHook = useState(false)
      var broken = brokenHook[0]
      var setBroken = brokenHook[1]
      return h(
        'button',
        {
          type: 'button',
          className: 'gitbar-github-org-row',
          title: login,
          onClick: function () {
            try {
              if (typeof props.onOpen === 'function') props.onOpen(login)
            } catch (error) {
              /* ignore */
            }
          }
        },
        h(
          'span',
          { className: 'gitbar-github-org-avatar', 'aria-hidden': 'true' },
          broken || !login
            ? login.slice(0, 1).toUpperCase()
            : h('img', { src: 'https://github.com/' + login + '.png?size=32', alt: '', loading: 'lazy', onError: function () { setBroken(true) } })
        ),
        h('span', { className: 'gitbar-github-org-name' }, login)
      )
    }

    /** PR lists are external state; a short cache avoids re-fetching on every detail reopen. */
    var GITHUB_PR_CACHE_TTL_MS = 15_000
    var githubPrListCache = new Map()
    var GITHUB_PR_DETAIL_TTL_MS = 30_000
    var githubPrDetailCache = new Map()
    var GITHUB_PR_COMMENTS_TTL_MS = 15_000
    var githubPrCommentsCache = new Map()

    function prDetailCacheKey(name, number) {
      return toText(name).toLowerCase() + '|' + String(Number(number) || 0)
    }

    function prCommentsCacheKey(name, number) {
      return 'comments|' + prDetailCacheKey(name, number)
    }

    function invalidatePrListCache(name) {
      var prefix = toText(name).toLowerCase() + '|'
      var commentsPrefix = 'comments|' + prefix
      Array.from(githubPrListCache.keys()).forEach(function (key) {
        if (String(key).indexOf(prefix) === 0) githubPrListCache.delete(key)
      })
      Array.from(githubPrDetailCache.keys()).forEach(function (key) {
        if (String(key).indexOf(prefix) === 0) githubPrDetailCache.delete(key)
      })
      Array.from(githubPrCommentsCache.keys()).forEach(function (key) {
        if (String(key).indexOf(commentsPrefix) === 0) githubPrCommentsCache.delete(key)
      })
    }

    function clearGithubPrCaches() {
      githubPrListCache.clear()
      githubPrDetailCache.clear()
      githubPrCommentsCache.clear()
    }

    /**
     * New-PR form as its own component so typing a title/body only re-renders
     * this small form, not the whole account page (repo list, profile, graphs).
     */
    function PrCreateForm(props) {
      var t = props.t || translate
      var busy = props.busy === true
      var formHook = useState({
        head: toText(props.defaultHead),
        base: toText(props.defaultBase),
        title: '',
        body: '',
        draft: false
      })
      var form = formHook[0]
      var setForm = formHook[1]

      function update(field, value) {
        setForm(function (previous) {
          var next = Object.assign({}, previous)
          next[field] = value
          return next
        })
      }

      return h(
        'div',
        { className: 'gitbar-pr-form' },
        h(
          'div',
          { className: 'gitbar-pr-form-row' },
          h('input', {
            type: 'text',
            className: 'gitbar-pr-input',
            value: form.head,
            placeholder: t('githubPrHead'),
            'aria-label': t('githubPrHead'),
            disabled: busy,
            onChange: function (event) {
              update('head', event && event.target ? event.target.value : '')
            }
          }),
          h('input', {
            type: 'text',
            className: 'gitbar-pr-input',
            value: form.base,
            placeholder: t('githubPrBase'),
            'aria-label': t('githubPrBase'),
            disabled: busy,
            onChange: function (event) {
              update('base', event && event.target ? event.target.value : '')
            }
          })
        ),
        h('input', {
          type: 'text',
          className: 'gitbar-pr-input',
          value: form.title,
          maxLength: 256,
          placeholder: t('githubPrTitle'),
          'aria-label': t('githubPrTitle'),
          disabled: busy,
          onChange: function (event) {
            update('title', event && event.target ? event.target.value : '')
          }
        }),
        h('textarea', {
          className: 'gitbar-pr-input gitbar-pr-body',
          value: form.body,
          rows: 3,
          placeholder: t('githubPrBody'),
          'aria-label': t('githubPrBody'),
          disabled: busy,
          onChange: function (event) {
            update('body', event && event.target ? event.target.value : '')
          }
        }),
        h(
          'div',
          { className: 'gitbar-pr-form-row' },
          h(
            'label',
            { className: 'gitbar-pr-check' },
            h('input', {
              type: 'checkbox',
              checked: form.draft === true,
              disabled: busy,
              onChange: function (event) {
                update('draft', Boolean(event && event.target && event.target.checked))
              }
            }),
            t('githubPrDraft')
          ),
          h('span', { className: 'gitbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn',
              disabled: busy,
              onClick: function () {
                if (typeof props.onCancel === 'function') props.onCancel()
              }
            },
            t('cancel')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-primary',
              disabled:
                busy
                || toText(form.title).trim() === ''
                || toText(form.head).trim() === ''
                || toText(form.base).trim() === '',
              onClick: function () {
                if (typeof props.onSubmit === 'function') {
                  props.onSubmit({
                    head: toText(form.head).trim(),
                    base: toText(form.base).trim(),
                    title: toText(form.title).trim(),
                    body: toText(form.body),
                    draft: form.draft === true
                  })
                }
              }
            },
            busy ? t('githubPrSubmitting') : t('githubPrSubmit')
          )
        )
      )
    }

    // Pure state transitions for the PR detail/discussion pair. Keeping them
    // here makes the otherwise-tricky "which PR owns these comments" rules
    // directly testable in Node without a browser.
    function prDetailExpandState(previous, number, cachedPr) {
      return Object.assign({}, previous, {
        expanded: number,
        commentDraft: '',
        commentBusy: false,
        commentError: '',
        rowDetail: cachedPr || null,
        detailPending: !cachedPr,
        detailError: '',
        comments: null,
        commentsPending: true,
        commentsError: ''
      })
    }

    function prDetailCollapseState(previous) {
      return Object.assign({}, previous, {
        expanded: 0,
        rowDetail: null,
        detailPending: false,
        detailError: '',
        comments: null,
        commentsPending: false,
        commentsError: '',
        commentDraft: '',
        commentBusy: false,
        commentError: ''
      })
    }

    function prDetailLoadedState(previous, number, pr, reason) {
      if (previous.expanded !== number) return previous
      if (pr) {
        return Object.assign({}, previous, { rowDetail: pr, detailPending: false, detailError: '' })
      }
      return Object.assign({}, previous, { rowDetail: null, detailPending: false, detailError: toText(reason) || 'error' })
    }

    function prCommentsBeginState(previous, number) {
      if (previous.expanded !== number) return previous
      return Object.assign({}, previous, { comments: null, commentsPending: true, commentsError: '' })
    }

    function prCommentsLoadedState(previous, number, data, reason) {
      if (previous.expanded !== number) return previous
      if (data) {
        return Object.assign({}, previous, { comments: data, commentsPending: false, commentsError: '' })
      }
      return Object.assign({}, previous, { comments: null, commentsPending: false, commentsError: toText(reason) || 'error' })
    }

    /**
     * so PR interactions re-render only this block, not the account page.
     */
    function RepoPullsSection(props) {
      var t = props.t || translate
      var repoName = toText(props.repoName)
      var branches = Array.isArray(props.branches) ? props.branches : []
      var defaultBranch = toText(props.defaultBranch)
      var prHook = useState({
        pulls: [],
        pending: true,
        error: '',
        detail: '',
        notice: '',
        state: 'open',
        query: '',
        page: 1,
        hasMore: false,
        morePending: false,
        expanded: 0,
        rowDetail: null,
        detailPending: false,
        detailError: '',
        comments: null,
        commentsPending: false,
        commentsError: '',
        commentDraft: '',
        commentBusy: false,
        commentError: '',
        createOpen: false,
        defaultHead: '',
        defaultBase: '',
        busy: '',
        confirm: 0,
        confirmAction: '',
        method: 'merge',
        deleteBranch: false,
        mergeInfo: null,
        mergeInfoPending: false,
        mergeInfoError: ''
      })
      var pr = prHook[0]
      var setPr = prHook[1]
      var alive = useRef(true)
      var prAbort = useRef(null)
      var prActionAbort = useRef(null)
      var prInfoAbort = useRef(null)
      var prDetailAbort = useRef(null)
      var prCommentsAbort = useRef(null)
      var prBusyRef = useRef('')

      function mergePulls(first, second) {
        var seen = {}
        var merged = []
        ;(Array.isArray(first) ? first : []).concat(Array.isArray(second) ? second : []).forEach(function (pull) {
          var number = Number(pull && pull.number) || 0
          if (number === 0 || seen[number]) return
          seen[number] = true
          merged.push(pull)
        })
        return merged
      }

      function loadPulls(fullName, requestedState, options) {
        var name = toText(fullName)
        if (!name) return
        var wanted = requestedState === 'closed' ? 'closed' : 'open'
        var opts = options && typeof options === 'object' ? options : {}
        var page = Math.max(1, Math.min(1000, Number(opts.page) || 1))
        var append = opts.append === true
        var fresh = opts.fresh === true
        var cacheKey = name.toLowerCase() + '|' + wanted + '|' + String(page)
        if (!fresh) {
          var cached = githubPrListCache.get(cacheKey)
          if (cached && Date.now() - cached.at < GITHUB_PR_CACHE_TTL_MS) {
            try {
              if (prAbort.current) prAbort.current()
            } catch (error) {
              /* ignore */
            }
            prAbort.current = null
            setPr(function (previous) {
              return Object.assign({}, previous, {
                pending: false,
                morePending: false,
        expanded: 0,
        rowDetail: null,
        detailPending: false,
        detailError: '',
                pulls: append ? mergePulls(previous.pulls, cached.pulls) : cached.pulls,
                page: page,
                hasMore: cached.hasMore === true,
                error: '',
                detail: '',
                state: wanted,
                confirm: 0,
                confirmAction: ''
              })
            })
            return
          }
        }
        try {
          if (prAbort.current) prAbort.current()
        } catch (error) {
          /* ignore */
        }
        prAbort.current = null
        setPr(function (previous) {
          return Object.assign({}, previous, {
            pending: append !== true,
            morePending: append === true,
            error: '',
            detail: '',
            notice: '',
            state: wanted,
            confirm: append === true ? previous.confirm : 0,
            confirmAction: append === true ? previous.confirmAction : '',
            page: append === true ? previous.page : page,
            hasMore: append === true ? previous.hasMore : false
          })
        })
        prAbort.current = requestJson(
          withQuery(GITHUB_BASE + '/pulls', [
            { key: 'name', value: name },
            { key: 'state', value: wanted },
            { key: 'page', value: String(page) }
          ]),
          null,
          function (result) {
            prAbort.current = null
            if (!alive.current) return
            if (result && result.ok === true) {
              var pulls = Array.isArray(result.pulls) ? result.pulls : []
              githubPrListCache.set(cacheKey, { at: Date.now(), pulls: pulls, hasMore: result.hasMore === true })
              if (githubPrListCache.size > 64) {
                var oldest = githubPrListCache.keys().next().value
                if (oldest !== undefined) githubPrListCache.delete(oldest)
              }
              setPr(function (previous) {
                return Object.assign({}, previous, {
                  pending: false,
                  morePending: false,
        expanded: 0,
        rowDetail: null,
        detailPending: false,
        detailError: '',
                  pulls: append ? mergePulls(previous.pulls, pulls) : pulls,
                  page: Number(result.page) || page,
                  hasMore: result.hasMore === true,
                  error: ''
                })
              })
              return
            }
            setPr(function (previous) {
              if (append && previous.pulls.length > 0) {
                return Object.assign({}, previous, {
                  pending: false,
                  morePending: false,
                  notice: t('githubPullsMoreFail')
                })
              }
              return Object.assign({}, previous, {
                pending: false,
                morePending: false,
        expanded: 0,
        rowDetail: null,
        detailPending: false,
        detailError: '',
                pulls: append ? previous.pulls : [],
                error: toText(result && result.reason) || 'error',
                detail: githubDetailText(result && result.detail)
              })
            })
          }
        )
      }

      function loadMorePulls() {
        if (pr.morePending || pr.pending || !pr.hasMore) return
        loadPulls(repoName, pr.state, { page: pr.page + 1, append: true })
      }

      function loadMergeInfo(number) {
        var cached = githubPrDetailCache.get(prDetailCacheKey(repoName, number))
        if (cached && Date.now() - cached.at < GITHUB_PR_DETAIL_TTL_MS) {
          setPr(function (previous) {
            if (previous.confirm !== number || previous.confirmAction !== 'merge') return previous
            return Object.assign({}, previous, { mergeInfo: cached.pr, mergeInfoPending: false, mergeInfoError: '' })
          })
          return
        }
        try {
          if (prInfoAbort.current) prInfoAbort.current()
        } catch (error) {
          /* ignore */
        }
        prInfoAbort.current = null
        setPr(function (previous) {
          return Object.assign({}, previous, { mergeInfo: null, mergeInfoPending: true, mergeInfoError: '' })
        })
        prInfoAbort.current = requestJson(
          withQuery(GITHUB_BASE + '/pr/detail', [
            { key: 'name', value: repoName },
            { key: 'number', value: String(number) }
          ]),
          null,
          function (result) {
            prInfoAbort.current = null
            if (!alive.current) return
            if (result && result.ok === true && result.pr) {
              githubPrDetailCache.set(prDetailCacheKey(repoName, number), { at: Date.now(), pr: result.pr })
              if (githubPrDetailCache.size > 64) {
                var oldest = githubPrDetailCache.keys().next().value
                if (oldest !== undefined) githubPrDetailCache.delete(oldest)
              }
            }
            setPr(function (previous) {
              if (previous.confirm !== number || previous.confirmAction !== 'merge') return previous
              if (result && result.ok === true && result.pr) {
                return Object.assign({}, previous, { mergeInfo: result.pr, mergeInfoPending: false, mergeInfoError: '' })
              }
              return Object.assign({}, previous, {
                mergeInfo: null,
                mergeInfoPending: false,
                mergeInfoError: toText(result && result.reason) || 'error'
              })
            })
          }
        )
      }

      function togglePrDetail(number) {
        if (pr.expanded === number) {
          try {
            if (prDetailAbort.current) prDetailAbort.current()
          } catch (error) {
            /* ignore */
          }
          prDetailAbort.current = null
          try {
            if (prCommentsAbort.current) prCommentsAbort.current()
          } catch (error) {
            /* ignore */
          }
          prCommentsAbort.current = null
          setPr(function (previous) {
            return prDetailCollapseState(previous)
          })
          return
        }
        try {
          if (prDetailAbort.current) prDetailAbort.current()
        } catch (error) {
          /* ignore */
        }
        prDetailAbort.current = null
        try {
          if (prCommentsAbort.current) prCommentsAbort.current()
        } catch (error) {
          /* ignore */
        }
        prCommentsAbort.current = null
        var cachedDetail = githubPrDetailCache.get(prDetailCacheKey(repoName, number))
        if (cachedDetail && Date.now() - cachedDetail.at < GITHUB_PR_DETAIL_TTL_MS) {
          setPr(function (previous) {
            return prDetailExpandState(previous, number, cachedDetail.pr)
          })
          loadPrComments(number)
          return
        }
        setPr(function (previous) {
          return prDetailExpandState(previous, number, null)
        })
        loadPrComments(number)
        prDetailAbort.current = requestJson(
          withQuery(GITHUB_BASE + '/pr/detail', [
            { key: 'name', value: repoName },
            { key: 'number', value: String(number) }
          ]),
          null,
          function (result) {
            prDetailAbort.current = null
            if (!alive.current) return
            if (result && result.ok === true && result.pr) {
              githubPrDetailCache.set(prDetailCacheKey(repoName, number), { at: Date.now(), pr: result.pr })
              if (githubPrDetailCache.size > 64) {
                var oldestDetail = githubPrDetailCache.keys().next().value
                if (oldestDetail !== undefined) githubPrDetailCache.delete(oldestDetail)
              }
            }
            setPr(function (previous) {
              return prDetailLoadedState(
                previous,
                number,
                result && result.ok === true ? result.pr : null,
                result && result.reason
              )
            })
          }
        )
      }

      function loadPrComments(number, force) {
        try {
          if (prCommentsAbort.current) prCommentsAbort.current()
        } catch (error) {
          /* ignore */
        }
        prCommentsAbort.current = null
        var cacheKey = prCommentsCacheKey(repoName, number)
        var cached = githubPrCommentsCache.get(cacheKey)
        if (force !== true && cached && Date.now() - cached.at < GITHUB_PR_COMMENTS_TTL_MS) {
          setPr(function (previous) {
            return prCommentsLoadedState(previous, number, cached.data, '')
          })
          return
        }
        setPr(function (previous) {
          return prCommentsBeginState(previous, number)
        })
        prCommentsAbort.current = requestJson(
          withQuery(GITHUB_BASE + '/pr/comments', [
            { key: 'name', value: repoName },
            { key: 'number', value: String(number) }
          ]),
          null,
          function (result) {
            prCommentsAbort.current = null
            if (!alive.current) return
            var data = null
            if (result && result.ok === true) {
              data = {
                comments: Array.isArray(result.comments) ? result.comments : [],
                reviews: Array.isArray(result.reviews) ? result.reviews : [],
                reviewsError: toText(result.reviewsError)
              }
              githubPrCommentsCache.set(cacheKey, { at: Date.now(), data: data })
              if (githubPrCommentsCache.size > 64) {
                var oldestComments = githubPrCommentsCache.keys().next().value
                if (oldestComments !== undefined) githubPrCommentsCache.delete(oldestComments)
              }
            }
            setPr(function (previous) {
              return prCommentsLoadedState(previous, number, data, result && result.reason)
            })
          }
        )
      }

      function submitPrComment(number) {
        var text = toText(pr.commentDraft).trim()
        if (!text || pr.commentBusy || pr.busy !== '' || prBusyRef.current !== '') return
        if (text.length > 20000) {
          setPr(function (previous) {
            return Object.assign({}, previous, { commentError: 'body-too-long' })
          })
          return
        }
        prBusyRef.current = 'comment'
        setPr(function (previous) {
          return Object.assign({}, previous, { commentBusy: true, commentError: '' })
        })
        prActionAbort.current = requestJson(
          GITHUB_BASE + '/pr/comment',
          {
            method: 'POST',
            body: JSON.stringify({ name: repoName, number: number, body: text })
          },
          function (result) {
            prActionAbort.current = null
            prBusyRef.current = ''
            if (!alive.current) return
            if (result && result.ok === true) {
              setPr(function (previous) {
                return Object.assign({}, previous, {
                  commentBusy: false,
                  commentError: '',
                  commentDraft: '',
                  notice: t('githubPrCommentDone')
                })
              })
              loadPrComments(number, true)
              return
            }
            setPr(function (previous) {
              return Object.assign({}, previous, {
                commentBusy: false,
                commentError: toText(result && result.reason) || 'error'
              })
            })
          }
        )
      }

      function submitPrReview(number, event) {
        var wanted = toText(event).toUpperCase()
        if (wanted !== 'APPROVE' && wanted !== 'REQUEST_CHANGES') return
        var text = toText(pr.commentDraft).trim()
        if (pr.commentBusy || pr.busy !== '' || prBusyRef.current !== '') return
        if (wanted === 'REQUEST_CHANGES' && text === '') {
          setPr(function (previous) {
            return Object.assign({}, previous, { commentError: 'bad-message' })
          })
          return
        }
        if (text.length > 20000) {
          setPr(function (previous) {
            return Object.assign({}, previous, { commentError: 'body-too-long' })
          })
          return
        }
        prBusyRef.current = 'review'
        setPr(function (previous) {
          return Object.assign({}, previous, { commentBusy: true, commentError: '' })
        })
        prActionAbort.current = requestJson(
          GITHUB_BASE + '/pr/review',
          {
            method: 'POST',
            body: JSON.stringify({ name: repoName, number: number, event: wanted, body: text })
          },
          function (result) {
            prActionAbort.current = null
            prBusyRef.current = ''
            if (!alive.current) return
            if (result && result.ok === true) {
              setPr(function (previous) {
                return Object.assign({}, previous, {
                  commentBusy: false,
                  commentError: '',
                  commentDraft: '',
                  notice: t(wanted === 'APPROVE' ? 'githubPrReviewApproved' : 'githubPrReviewRequested')
                })
              })
              loadPrComments(number, true)
              return
            }
            setPr(function (previous) {
              return Object.assign({}, previous, {
                commentBusy: false,
                commentError: toText(result && result.reason) || 'review-rejected'
              })
            })
          }
        )
      }

      function openLink(url) {
        var target = safeHttpUrl(url)
        if (!target) return
        if (!openExternalUrl(target)) {
          notifyLinkCopy(target, t, function (message) {
            setPr(function (previous) {
              return Object.assign({}, previous, { notice: message })
            })
          })
        }
      }

      function openPrUrl(pull) {
        var url = safeHttpUrl(pull && pull.htmlUrl)
        if (!url) return
        if (!openExternalUrl(url)) {
          notifyLinkCopy(url, t, function (message) {
            setPr(function (previous) {
              return Object.assign({}, previous, { notice: message })
            })
          })
        }
      }

      function openPrCreate() {
        var base = defaultBranch
        var head = ''
        for (var index = 0; index < branches.length; index += 1) {
          var candidate = toText(branches[index] && branches[index].name)
          if (candidate !== '' && candidate !== base) {
            head = candidate
            break
          }
        }
        setPr(function (previous) {
          return Object.assign({}, previous, {
            createOpen: true,
            defaultHead: head,
            defaultBase: base,
            busy: '',
            error: '',
            detail: '',
            notice: '',
            confirm: 0,
            confirmAction: ''
          })
        })
      }

      function updatePrField(field, value) {
        setPr(function (previous) {
          var next = Object.assign({}, previous)
          next[field] = value
          return next
        })
      }

      function submitPrCreate(form) {
        if (!repoName || pr.busy !== '' || prBusyRef.current !== '') return
        var data = form && typeof form === 'object' ? form : {}
        var title = toText(data.title).trim()
        var head = toText(data.head).trim()
        var base = toText(data.base).trim()
        if (title === '' || head === '' || base === '') return
        prBusyRef.current = 'create'
        setPr(function (previous) {
          return Object.assign({}, previous, { busy: 'create', error: '', detail: '', notice: '' })
        })
        prActionAbort.current = requestJson(
          GITHUB_BASE + '/pr/create',
          {
            method: 'POST',
            body: JSON.stringify({
              name: repoName,
              title: title,
              head: head,
              base: base,
              body: toText(data.body),
              draft: data.draft === true
            })
          },
          function (result) {
            if (!alive.current) return
            prActionAbort.current = null
            prBusyRef.current = ''
            if (result && result.ok === true) {
              setPr(function (previous) {
                return Object.assign({}, previous, {
                  busy: '',
                  createOpen: false,
                  state: 'open',
                  notice: toText(t('githubPrCreated')).replace('{n}', String(result.number || ''))
                })
              })
              invalidatePrListCache(repoName)
              loadPulls(repoName, 'open', { page: 1, fresh: true })
              return
            }
            setPr(function (previous) {
              return Object.assign({}, previous, {
                busy: '',
                error: toText(result && result.reason) || 'error',
                detail: githubDetailText(result && result.detail)
              })
            })
          }
        )
      }

      function stopMergeInfo() {
        try {
          if (prInfoAbort.current) prInfoAbort.current()
        } catch (error) {
          /* ignore */
        }
        prInfoAbort.current = null
      }

      function cancelPrConfirm() {
        stopMergeInfo()
        setPr(function (previous) {
          return Object.assign({}, previous, {
            confirm: 0,
            confirmAction: '',
            mergeInfo: null,
            mergeInfoPending: false,
            mergeInfoError: ''
          })
        })
      }

      function beginPrMerge(number) {
        if (prBusyRef.current !== '') return
        setPr(function (previous) {
          return Object.assign({}, previous, {
            confirm: number,
            confirmAction: 'merge',
            method: 'merge',
            deleteBranch: false,
            busy: '',
            error: '',
            detail: '',
            notice: '',
            mergeInfo: null,
            mergeInfoPending: true,
            mergeInfoError: ''
          })
        })
        loadMergeInfo(number)
      }

      function beginPrState(number, action) {
        if (prBusyRef.current !== '') return
        stopMergeInfo()
        setPr(function (previous) {
          return Object.assign({}, previous, {
            confirm: number,
            confirmAction: action === 'reopen' ? 'reopen' : 'close',
            busy: '',
            error: '',
            detail: '',
            notice: '',
            mergeInfo: null,
            mergeInfoPending: false,
            mergeInfoError: ''
          })
        })
      }

      function submitPrMerge() {
        var number = Number(pr.confirm)
        if (!repoName || !number || pr.busy !== '' || prBusyRef.current !== '') return
        var deleteBranch = pr.deleteBranch === true
        var stateAtSubmit = pr.state
        prBusyRef.current = 'merge'
        setPr(function (previous) {
          return Object.assign({}, previous, { busy: 'merge', error: '', detail: '', notice: '' })
        })
        prActionAbort.current = requestJson(
          GITHUB_BASE + '/pr/merge',
          {
            method: 'POST',
            body: JSON.stringify({
              name: repoName,
              number: number,
              method: pr.method,
              deleteBranch: deleteBranch
            })
          },
          function (result) {
            if (!alive.current) return
            prActionAbort.current = null
            prBusyRef.current = ''
            if (result && result.ok === true) {
              var notice = toText(t('githubPrMerged')).replace('{n}', String(number))
              if (result.alreadyMerged === true) notice = toText(t('githubPrAlreadyMerged')).replace('{n}', String(number))
              else if (result.branchDeleted === true) notice += ' · ' + t('githubPrBranchDeleted')
              else if (deleteBranch === true) {
                var branchReason = toText(result.branchDeleteReason)
                if (branchReason === 'protected') notice += ' · ' + t('githubPrBranchProtected')
                else if (branchReason === 'fork') notice += ' · ' + t('githubPrBranchFork')
                else if (branchReason === 'base-branch') notice += ' · ' + t('githubPrBranchBase')
                else notice += ' · ' + t('githubPrBranchKept')
              }
              setPr(function (previous) {
                return Object.assign({}, previous, {
                  busy: '',
                  confirm: 0,
                  confirmAction: '',
                  deleteBranch: false,
                  mergeInfo: null,
                  mergeInfoPending: false,
                  notice: notice
                })
              })
              invalidatePrListCache(repoName)
              loadPulls(repoName, stateAtSubmit, { page: 1, fresh: true })
              if (typeof props.onRefreshRepo === 'function') {
                try {
                  props.onRefreshRepo()
                } catch (error) {
                  /* ignore */
                }
              }
              return
            }
            setPr(function (previous) {
              return Object.assign({}, previous, {
                busy: '',
                error: toText(result && result.reason) || 'error',
                detail: githubDetailText(result && result.detail)
              })
            })
          }
        )
      }

      function submitPrState() {
        var number = Number(pr.confirm)
        if (!repoName || !number || pr.busy !== '' || prBusyRef.current !== '') return
        var reopen = pr.confirmAction === 'reopen'
        var wanted = reopen ? 'open' : 'closed'
        var stateAtSubmit = pr.state
        prBusyRef.current = 'state'
        setPr(function (previous) {
          return Object.assign({}, previous, { busy: 'state', error: '', detail: '', notice: '' })
        })
        prActionAbort.current = requestJson(
          GITHUB_BASE + '/pr/state',
          {
            method: 'POST',
            body: JSON.stringify({ name: repoName, number: number, state: wanted })
          },
          function (result) {
            if (!alive.current) return
            prActionAbort.current = null
            prBusyRef.current = ''
            if (result && result.ok === true) {
              var notice = toText(reopen ? t('githubPrReopened') : t('githubPrClosed')).replace('{n}', String(number))
              setPr(function (previous) {
                return Object.assign({}, previous, {
                  busy: '',
                  confirm: 0,
                  confirmAction: '',
                  notice: notice
                })
              })
              invalidatePrListCache(repoName)
              loadPulls(repoName, stateAtSubmit, { page: 1, fresh: true })
              return
            }
            setPr(function (previous) {
              return Object.assign({}, previous, {
                busy: '',
                error: toText(result && result.reason) || 'error',
                detail: githubDetailText(result && result.detail)
              })
            })
          }
        )
      }

      useEffect(function () {
        alive.current = true
        prBusyRef.current = ''
        setPr({
          pulls: [],
          pending: true,
          error: '',
          detail: '',
          notice: '',
          state: 'open',
          query: '',
          page: 1,
          hasMore: false,
          morePending: false,
        expanded: 0,
        rowDetail: null,
        detailPending: false,
        detailError: '',
        comments: null,
        commentsPending: false,
        commentsError: '',
          createOpen: false,
          defaultHead: '',
          defaultBase: '',
          busy: '',
          confirm: 0,
          confirmAction: '',
          method: 'merge',
          deleteBranch: false,
          mergeInfo: null,
          mergeInfoPending: false,
          mergeInfoError: ''
        })
        loadPulls(repoName, 'open', { page: 1 })
        return function () {
          alive.current = false
          try {
            if (prAbort.current) prAbort.current()
          } catch (error) {
            /* ignore */
          }
          prAbort.current = null
          try {
            if (prActionAbort.current) prActionAbort.current()
          } catch (error) {
            /* ignore */
          }
          prActionAbort.current = null
          try {
            if (prInfoAbort.current) prInfoAbort.current()
          } catch (error) {
            /* ignore */
          }
          prInfoAbort.current = null
          try {
            if (prDetailAbort.current) prDetailAbort.current()
          } catch (error) {
            /* ignore */
          }
          prDetailAbort.current = null
          try {
            if (prCommentsAbort.current) prCommentsAbort.current()
          } catch (error) {
            /* ignore */
          }
          prCommentsAbort.current = null
          prBusyRef.current = ''
        }
      }, [repoName])

      try {
        var prHead = h(
          'div',
          { className: 'gitbar-pr-head', key: 'pr-head' },
          h(
            'span',
            { className: 'gitbar-repo-section-title' },
            t('githubPullsTitle') + (pr.pulls.length > 0 ? ' · ' + String(pr.pulls.length) : '')
          ),
          h('span', { className: 'gitbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-pr-tab' + (pr.state === 'open' ? ' gitbar-pr-tab-active' : ''),
              onClick: function () { loadPulls(repoName, 'open', { page: 1 }) }
            },
            t('githubPrStateOpen')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-pr-tab' + (pr.state === 'closed' ? ' gitbar-pr-tab-active' : ''),
              onClick: function () { loadPulls(repoName, 'closed', { page: 1 }) }
            },
            t('githubPrStateClosed')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn',
              disabled: pr.pending,
              onClick: function () { loadPulls(repoName, pr.state, { page: 1, fresh: true }) }
            },
            t('githubPullsRefresh')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn',
              disabled: pr.busy !== '',
              onClick: openPrCreate
            },
            t('githubPrCreate')
          )
        )

        var prForm = pr.createOpen
          ? h(PrCreateForm, {
              key: 'pr-form',
              t: t,
              defaultHead: toText(pr.defaultHead),
              defaultBase: toText(pr.defaultBase),
              busy: pr.busy === 'create',
              onSubmit: submitPrCreate,
              onCancel: function () {
                setPr(function (previous) {
                  return Object.assign({}, previous, { createOpen: false, error: '', detail: '' })
                })
              }
            })
          : null

        var prList = null
        if (pr.pending) {
          prList = h('div', { className: 'gitbar-repo-state', key: 'pr-loading' }, t('loading'))
        } else if (pr.error) {
          prList = h(
            'div',
            { className: 'gitbar-pr-error', key: 'pr-error', role: 'alert' },
            h('span', null, githubPrErrorText(t, pr.error, pr.detail)),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn gitbar-github-btn',
                onClick: function () { loadPulls(repoName, pr.state, { page: 1, fresh: true }) }
              },
              t('githubPullsRetry')
            )
          )
        } else if (!Array.isArray(pr.pulls) || pr.pulls.length === 0) {
          prList = h(
            'div',
            { className: 'gitbar-repo-hint', key: 'pr-empty' },
            pr.state === 'closed' ? t('githubPrsEmptyClosed') : t('githubPrsEmpty')
          )
        } else {
          var needle = toText(pr.query).trim().toLowerCase()
          var visible = needle === ''
            ? pr.pulls
            : pr.pulls.filter(function (pull) {
              var text =
                toText(pull && pull.title) + '\n' +
                toText(pull && pull.author) + '\n' +
                toText(pull && pull.headRef) + '\n' +
                toText(pull && pull.baseRef) + '\n#' +
                String(Number(pull && pull.number) || 0)
              return text.toLowerCase().includes(needle)
            })
          if (visible.length === 0) {
            prList = h('div', { className: 'gitbar-repo-hint', key: 'pr-no-match' }, t('githubPrNoMatch'))
          } else {
            prList = h(
              'div',
              { className: 'gitbar-pr-list', key: 'pr-list' },
              visible.map(function (pull) {
                var number = Number(pull && pull.number) || 0
                var merged = pull && pull.merged === true
                var pullState = toText(pull && pull.state)
                var additionsCount = Number(pull && pull.additions) || 0
                var deletionsCount = Number(pull && pull.deletions) || 0
                var commentCount = Number(pull && pull.comments) || 0
                var pullLabels = Array.isArray(pull && pull.labels) ? pull.labels : []
                var chip = merged ? t('githubPrStateMerged') : pullState === 'closed' ? t('githubPrStateClosed') : t('githubPrStateOpen')
                var canMerge = pullState === 'open' && !merged && pull.draft !== true
                var confirming = pr.confirm === number
                var info = pr.mergeInfo && Number(pr.mergeInfo.number) === number ? pr.mergeInfo : null
                var infoState = info ? toText(info.mergeableState) : ''
                var blocked = Boolean(
                  info &&
                    (info.mergeable === false ||
                      infoState === 'dirty' ||
                      infoState === 'blocked' ||
                      info.draft === true)
                )
                return h(
                  'div',
                  { className: 'gitbar-pr-row', key: 'pr-' + String(number) },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-pr-main',
                      title: toText(pull && pull.htmlUrl),
                      onClick: function () { openPrUrl(pull) }
                    },
                    h('span', { className: 'gitbar-pr-number' }, '#' + String(number)),
                    h('span', { className: 'gitbar-pr-title' }, toText(pull && pull.title))
                  ),
                  h(
                    'div',
                    { className: 'gitbar-pr-meta' },
                    h('span', { className: 'gitbar-github-chip' }, chip),
                    pull && pull.draft === true ? h('span', { className: 'gitbar-github-chip' }, t('githubPrDraft')) : null,
                    h(
                      'span',
                      { className: 'gitbar-pr-branches' },
                      (toText(pull && pull.author) ? toText(pull && pull.author) + ' · ' : '') +
                        toText(pull && pull.headRef) +
                        ' → ' +
                        toText(pull && pull.baseRef)
                    ),
                    additionsCount > 0 || deletionsCount > 0
                      ? h('span', { className: 'gitbar-pr-stat' }, '+' + String(additionsCount) + ' -' + String(deletionsCount))
                      : null,
                    commentCount > 0
                      ? h(
                        'span',
                        { className: 'gitbar-pr-stat' },
                        toText(t('githubPrCommentCount')).replace('{n}', String(commentCount))
                      )
                      : null,
                    pullLabels.slice(0, 3).map(function (label, index) {
                      return h('span', { className: 'gitbar-github-chip', key: 'pr-label-' + index }, toText(label))
                    })
                  ),
                  pr.expanded === number
                    ? h(
                      'div',
                      { className: 'gitbar-pr-detail' },
                      pr.detailPending
                        ? h('div', { className: 'gitbar-repo-hint' }, t('loading'))
                        : pr.detailError
                          ? h(
                            'div',
                            { className: 'gitbar-pr-error', role: 'alert' },
                            githubPrErrorText(t, pr.detailError, '')
                          )
                          : pr.rowDetail
                            ? h(
                              'div',
                              null,
                              h(
                                'div',
                                { className: 'gitbar-pr-meta' },
                                pr.rowDetail.mergeable === false || pr.rowDetail.mergeableState === 'dirty'
                                  ? h('span', { className: 'gitbar-github-chip gitbar-pr-confirm-danger' }, t('githubPrMergeConflict'))
                                  : pr.rowDetail.mergeableState === 'blocked'
                                    ? h('span', { className: 'gitbar-github-chip gitbar-pr-confirm-danger' }, t('githubPrMergeBlocked'))
                                    : pr.rowDetail.mergeable === true || pr.rowDetail.mergeableState === 'clean'
                                      ? h('span', { className: 'gitbar-github-chip gitbar-pr-confirm-ok' }, t('githubPrMergeClean'))
                                      : null
                              ),
                              githubMarkdownBody(pr.rowDetail.body, t('githubPrNoBody'), 'pr-body'),
                              Array.isArray(pr.rowDetail.files) && pr.rowDetail.files.length > 0
                                ? h(
                                  'div',
                                  { className: 'gitbar-pr-files' },
                                  h(
                                    'div',
                                    { className: 'gitbar-pr-subtitle' },
                                    toText(t('githubPrFilesTitle')).replace('{n}', String(pr.rowDetail.files.length))
                                  ),
                                  h(
                                    'div',
                                    { className: 'gitbar-pr-filelist' },
                                    pr.rowDetail.files.slice(0, 20).map(function (file, index) {
                                      return h(
                                        'button',
                                        {
                                          type: 'button',
                                          className: 'gitbar-pr-file',
                                          key: 'file-' + index + '-' + toText(file.filename),
                                          title: toText(file.blobUrl),
                                          onClick: function () { openLink(file.blobUrl) }
                                        },
                                        h('span', { className: 'gitbar-pr-filename' }, toText(file.filename)),
                                        h(
                                          'span',
                                          { className: 'gitbar-pr-filemeta' },
                                          (toText(file.status) || 'changed') +
                                            ' +' +
                                            String(Number(file.additions) || 0) +
                                            ' -' +
                                            String(Number(file.deletions) || 0)
                                        )
                                      )
                                    })
                                  )
                                )
                                : null,
                              Array.isArray(pr.rowDetail.checks) && pr.rowDetail.checks.length > 0
                                ? h(
                                  'div',
                                  { className: 'gitbar-pr-checks' },
                                  h('div', { className: 'gitbar-pr-subtitle' }, t('githubPrChecksTitle')),
                                  h(
                                    'div',
                                    { className: 'gitbar-pr-checklist' },
                                    pr.rowDetail.checks.slice(0, 10).map(function (run, index) {
                                      var conclusion = toText(run.conclusion)
                                      var status = toText(run.status)
                                      var tone =
                                        conclusion === 'success'
                                          ? 'ok'
                                          : conclusion === 'failure' || conclusion === 'cancelled' || conclusion === 'timed_out'
                                            ? 'danger'
                                            : status === 'completed'
                                              ? ''
                                              : 'pending'
                                      return h(
                                        'button',
                                        {
                                          type: 'button',
                                          className: 'gitbar-pr-checkitem',
                                          key: 'check-' + index + '-' + toText(run.name),
                                          title: toText(run.htmlUrl),
                                          onClick: function () { openLink(run.htmlUrl) }
                                        },
                                        h('span', { className: 'gitbar-pr-checkname' }, toText(run.name)),
                                        h(
                                          'span',
                                          { className: 'gitbar-pr-checkstate' + (tone ? ' gitbar-pr-check-' + tone : '') },
                                          githubCheckStateText(t, run)
                                        )
                                      )
                                    })
                                  )
                                )
                                : null,
                              h(
                                'div',
                                { className: 'gitbar-pr-comments' },
                                h(
                                  'div',
                                  { className: 'gitbar-pr-comments-head' },
                                  h(
                                    'span',
                                    { className: 'gitbar-pr-subtitle' },
                                    t('githubPrCommentsTitle') +
                                      (pr.comments
                                        ? ' · ' +
                                          String(
                                            (Array.isArray(pr.comments.comments) ? pr.comments.comments.length : 0) +
                                              (Array.isArray(pr.comments.reviews) ? pr.comments.reviews.length : 0)
                                          )
                                        : '')
                                  ),
                                  h(
                                    'button',
                                    {
                                      type: 'button',
                                      className: 'gitbar-btn gitbar-github-btn',
                                      disabled: pr.commentsPending,
                                      onClick: function () { loadPrComments(number, true) }
                                    },
                                    t('refresh')
                                  )
                                ),
                                pr.commentsPending
                                  ? h('div', { className: 'gitbar-repo-hint' }, t('loading'))
                                  : pr.commentsError
                                    ? h('div', { className: 'gitbar-pr-error' }, githubPrErrorText(t, pr.commentsError, ''))
                                    : pr.comments
                                      ? (function () {
                                        var commentItems = []
                                        var comments = Array.isArray(pr.comments.comments) ? pr.comments.comments : []
                                        var reviews = Array.isArray(pr.comments.reviews) ? pr.comments.reviews : []
                                        var reviewsError = toText(pr.comments.reviewsError)
                                        if (comments.length === 0 && reviews.length === 0 && reviewsError === '') {
                                          return h('div', { className: 'gitbar-repo-hint' }, t('githubPrNoComments'))
                                        }
                                        comments.slice(0, 20).forEach(function (comment, index) {
                                          commentItems.push(
                                            h(
                                              'div',
                                              { className: 'gitbar-pr-comment', key: 'comment-' + index },
                                              h(
                                                'button',
                                                {
                                                  type: 'button',
                                                  className: 'gitbar-pr-comment-head',
                                                  title: toText(comment.htmlUrl),
                                                  onClick: function () { openLink(comment.htmlUrl) }
                                                },
                                                (toText(comment.author) || '?') + ' · ' + githubTimeText(t, comment.createdAt)
                                              ),
                                              githubCommentBody(comment.body)
                                            )
                                          )
                                        })
                                        reviews.slice(0, 20).forEach(function (review, index) {
                                          commentItems.push(
                                            h(
                                              'div',
                                              { className: 'gitbar-pr-comment', key: 'review-' + index },
                                              h(
                                                'button',
                                                {
                                                  type: 'button',
                                                  className: 'gitbar-pr-comment-head',
                                                  title: toText(review.htmlUrl),
                                                  onClick: function () { openLink(review.htmlUrl) }
                                                },
                                                (toText(review.author) || '?') + ' · ' + githubReviewStateText(t, review.state) + ' · ' + githubTimeText(t, review.submittedAt)
                                              ),
                                              githubCommentBody(review.body)
                                            )
                                          )
                                        })
                                        if (reviewsError !== '') {
                                          commentItems.push(
                                            h(
                                              'div',
                                              { className: 'gitbar-repo-hint', key: 'reviews-error' },
                                              githubLoadErrorText(t, reviewsError, 'githubPrReviewsLoadFail')
                                            )
                                          )
                                        }
                                        return h('div', { className: 'gitbar-pr-commentlist' }, commentItems)
                                      })()
                                      : null,
                              pr.expanded === number
                                ? h(
                                  'div',
                                  { className: 'gitbar-pr-commentform' },
                                  h('textarea', {
                                    className: 'gitbar-pr-commentinput',
                                    rows: 3,
                                    value: pr.commentDraft,
                                    placeholder: t('githubPrCommentPlaceholder'),
                                    'aria-label': t('githubPrCommentPlaceholder'),
                                    disabled: pr.commentBusy,
                                    onChange: function (event) {
                                      updatePrField('commentDraft', event && event.target ? event.target.value : '')
                                    }
                                  }),
                                  pr.commentError
                                    ? h(
                                      'div',
                                      { className: 'gitbar-pr-error', role: 'alert' },
                                      githubLoadErrorText(t, pr.commentError, 'githubPrCommentFail')
                                    )
                                    : null,
                                  h(
                                    'div',
                                    { className: 'gitbar-pr-commentactions' },
                                    h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'gitbar-btn gitbar-github-primary',
                                        disabled: pr.commentBusy || toText(pr.commentDraft).trim() === '',
                                        onClick: function () { submitPrComment(number) }
                                      },
                                      pr.commentBusy ? t('githubPrCommentBusy') : t('githubPrCommentSubmit')
                                    ),
                                    h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'gitbar-btn gitbar-pr-approve',
                                        disabled: pr.commentBusy || pr.busy !== '',
                                        onClick: function () { submitPrReview(number, 'APPROVE') }
                                      },
                                      t('githubPrApprove')
                                    ),
                                    h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'gitbar-btn',
                                        disabled: pr.commentBusy || pr.busy !== '',
                                        onClick: function () { submitPrReview(number, 'REQUEST_CHANGES') }
                                      },
                                      t('githubPrRequestChanges')
                                    )
                                  )
                                )
                                : null
                              )
                            )
                            : null
                    )
                    : null,
                  confirming && pr.confirmAction === 'merge' && canMerge
                    ? h(
                      'div',
                      { className: 'gitbar-pr-confirm' },
                      h(
                        'span',
                        { className: 'gitbar-pr-confirm-text' },
                        toText(t('githubPrMergeConfirm')).replace('{n}', String(number))
                      ),
                      pr.mergeInfoPending
                        ? h('span', { className: 'gitbar-pr-confirm-status' }, t('githubPrMergeCheck'))
                        : blocked
                          ? h(
                            'span',
                            { className: 'gitbar-pr-confirm-status gitbar-pr-confirm-danger' },
                            infoState === 'blocked' ? t('githubPrMergeBlocked') : t('githubPrMergeConflict')
                          )
                          : info
                            ? info.mergeable === true || infoState === 'clean' || infoState === 'unstable' || infoState === 'has_hooks'
                              ? h('span', { className: 'gitbar-pr-confirm-status gitbar-pr-confirm-ok' }, t('githubPrMergeClean'))
                              : info.mergeable === null || infoState === '' || infoState === 'unknown'
                                ? h('span', { className: 'gitbar-pr-confirm-status' }, t('githubPrMergeCheck'))
                                : null
                            : pr.mergeInfoError
                              ? h(
                                'span',
                                { className: 'gitbar-pr-confirm-status gitbar-pr-confirm-danger' },
                                githubPrErrorText(t, pr.mergeInfoError, '')
                              )
                              : null,
                      h(
                        'select',
                        {
                          className: 'gitbar-pr-select',
                          value: pr.method,
                          'aria-label': t('githubPrMergeMethod'),
                          onChange: function (event) {
                            updatePrField('method', event && event.target ? event.target.value : 'merge')
                          }
                        },
                        h('option', { value: 'merge' }, t('githubPrMethodMerge')),
                        h('option', { value: 'squash' }, t('githubPrMethodSquash')),
                        h('option', { value: 'rebase' }, t('githubPrMethodRebase'))
                      ),
                      h(
                        'label',
                        { className: 'gitbar-pr-check' },
                        h('input', {
                          type: 'checkbox',
                          checked: pr.deleteBranch === true,
                          onChange: function (event) {
                            updatePrField('deleteBranch', Boolean(event && event.target && event.target.checked))
                          }
                        }),
                        t('githubPrDeleteBranch')
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'gitbar-btn gitbar-github-danger',
                          disabled: pr.busy !== '' || pr.mergeInfoPending || blocked,
                          onClick: submitPrMerge
                        },
                        pr.busy === 'merge' ? t('githubPrMerging') : t('githubPrMergeConfirmAction')
                      ),
                      h(
                        'button',
                        {
                          type: 'button',
                          className: 'gitbar-btn',
                          disabled: pr.busy !== '',
                          onClick: cancelPrConfirm
                        },
                        t('cancel')
                      )
                    )
                    : confirming && (pr.confirmAction === 'close' || pr.confirmAction === 'reopen')
                      ? h(
                        'div',
                        { className: 'gitbar-pr-confirm' },
                        h(
                          'span',
                          { className: 'gitbar-pr-confirm-text' },
                          toText(t(pr.confirmAction === 'reopen' ? 'githubPrReopenConfirm' : 'githubPrCloseConfirm')).replace('{n}', String(number))
                        ),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'gitbar-btn ' + (pr.confirmAction === 'close' ? 'gitbar-github-danger' : 'gitbar-github-primary'),
                            disabled: pr.busy !== '',
                            onClick: submitPrState
                          },
                          pr.busy === 'state'
                            ? t('githubPrWorking')
                            : t(pr.confirmAction === 'reopen' ? 'githubPrReopenAction' : 'githubPrCloseAction')
                        ),
                        h(
                          'button',
                          { type: 'button', className: 'gitbar-btn', disabled: pr.busy !== '', onClick: cancelPrConfirm },
                          t('cancel')
                        )
                      )
                      : h(
                        'div',
                        { className: 'gitbar-pr-rowactions' },
                        canMerge
                          ? h(
                            'button',
                            {
                              type: 'button',
                              className: 'gitbar-btn gitbar-github-btn',
                              onClick: function () { beginPrMerge(number) }
                            },
                            t('githubPrMerge')
                          )
                          : null,
                        pullState === 'open' && !merged
                          ? h(
                            'button',
                            {
                              type: 'button',
                              className: 'gitbar-btn gitbar-github-btn',
                              onClick: function () { beginPrState(number, 'close') }
                            },
                            t('githubPrClose')
                          )
                          : null,
                        pullState === 'closed' && !merged
                          ? h(
                            'button',
                            {
                              type: 'button',
                              className: 'gitbar-btn gitbar-github-btn',
                              onClick: function () { beginPrState(number, 'reopen') }
                            },
                            t('githubPrReopen')
                          )
                          : null,
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'gitbar-btn gitbar-github-btn',
                            'aria-expanded': pr.expanded === number ? 'true' : 'false',
                            onClick: function () { togglePrDetail(number) }
                          },
                          pr.expanded === number ? t('githubPrHide') : t('githubPrDetails')
                        )
                      )
                )
              })
            )
          }
        }

        var moreButton = pr.hasMore && !pr.pending && !pr.error
          ? h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn gitbar-pr-more',
              disabled: pr.morePending,
              onClick: loadMorePulls
            },
            pr.morePending ? t('loading') : t('githubPrLoadMore')
          )
          : null

        var searchInput = h('input', {
          type: 'text',
          className: 'gitbar-pr-search',
          value: pr.query,
          placeholder: t('githubPrSearchPlaceholder'),
          'aria-label': t('githubPrSearchPlaceholder'),
          onChange: function (event) {
            updatePrField('query', event && event.target ? event.target.value : '')
          }
        })

        return h(
          'div',
          { className: 'gitbar-repo-section gitbar-pr-section' },
          prHead,
          pr.notice ? h('div', { className: 'gitbar-pr-notice', role: 'status', key: 'pr-notice' }, pr.notice) : null,
          searchInput,
          prForm,
          prList,
          moreButton
        )
      } catch (error) {
        return h('div', { className: 'gitbar-repo-section gitbar-pr-section' }, h('div', { className: 'gitbar-repo-hint' }, t('error')))
      }
    }

    /** Repository issues (read-only). Own state so loading them never re-renders the account page. */
    function RepoIssuesSection(props) {
      var t = props.t || translate
      var repoName = toText(props.repoName)
      var viewHook = useState({
        issues: [],
        pending: true,
        error: '',
        detail: '',
        state: 'open',
        query: '',
        page: 1,
        hasMore: false,
        morePending: false,
        expanded: 0,
        issueDetail: null,
        issueDetailPending: false,
        issueDetailError: '',
        createOpen: false,
        createTitle: '',
        createBody: '',
        createBusy: false,
        createError: '',
        commentDraft: '',
        commentBusy: false,
        commentError: '',
        notice: ''
      })
      var view = viewHook[0]
      var setView = viewHook[1]
      var alive = useRef(true)
      var abort = useRef(null)
      var detailAbort = useRef(null)
      var issueActionAbort = useRef(null)
      var issueBusyRef = useRef('')

      function loadIssues(fullName, requestedState, options) {
        var name = toText(fullName)
        if (!name) return
        var wanted = requestedState === 'closed' ? 'closed' : 'open'
        var opts = options && typeof options === 'object' ? options : {}
        var page = Math.max(1, Math.min(1000, Number(opts.page) || 1))
        var append = opts.append === true
        try {
          if (abort.current) abort.current()
        } catch (error) {
          /* ignore */
        }
        abort.current = null
        setView(function (previous) {
          return Object.assign({}, previous, {
            pending: append !== true,
            morePending: append === true,
            error: '',
            detail: '',
            notice: '',
            state: wanted,
            page: append === true ? previous.page : page,
            hasMore: append === true ? previous.hasMore : false
          })
        })
        abort.current = requestJson(
          withQuery(GITHUB_BASE + '/issues', [
            { key: 'name', value: name },
            { key: 'state', value: wanted },
            { key: 'page', value: String(page) }
          ]),
          null,
          function (result) {
            abort.current = null
            if (!alive.current) return
            if (result && result.ok === true) {
              var incoming = Array.isArray(result.issues) ? result.issues : []
              setView(function (previous) {
                var merged = append ? previous.issues.slice() : []
                var seen = {}
                merged.forEach(function (issue) {
                  seen[Number(issue && issue.number) || 0] = true
                })
                incoming.forEach(function (issue) {
                  var issueNumber = Number(issue && issue.number) || 0
                  if (issueNumber > 0 && !seen[issueNumber]) {
                    seen[issueNumber] = true
                    merged.push(issue)
                  }
                })
                return Object.assign({}, previous, {
                  pending: false,
                  morePending: false,
                  issues: merged,
                  page: Number(result.page) || page,
                  hasMore: result.hasMore === true,
                  error: '',
                  detail: ''
                })
              })
              return
            }
            setView(function (previous) {
              if (append && previous.issues.length > 0) {
                return Object.assign({}, previous, {
                  pending: false,
                  morePending: false,
                  notice: t('githubIssuesMoreFail')
                })
              }
              return Object.assign({}, previous, {
                pending: false,
                morePending: false,
                issues: append ? previous.issues : [],
                error: toText(result && result.reason) || 'error',
                detail: githubDetailText(result && result.detail)
              })
            })
          }
        )
      }

      function submitIssueCreate() {
        var title = toText(view.createTitle).trim()
        if (!title || view.createBusy || issueBusyRef.current !== '') return
        if (title.length > 256) {
          setView(function (previous) {
            return Object.assign({}, previous, { createError: 'title-too-long' })
          })
          return
        }
        setView(function (previous) {
          return Object.assign({}, previous, { createBusy: true, createError: '' })
        })
        issueBusyRef.current = 'create'
        if (issueActionAbort.current) issueActionAbort.current()
        issueActionAbort.current = requestJson(
          GITHUB_BASE + '/issue/create',
          {
            method: 'POST',
            body: JSON.stringify({ name: repoName, title: title, body: toText(view.createBody).trim() })
          },
          function (result) {
            issueActionAbort.current = null
            issueBusyRef.current = ''
            if (!alive.current) return
            if (result && result.ok === true) {
              var created = result.issue || {}
              setView(function (previous) {
                return Object.assign({}, previous, {
                  createBusy: false,
                  createError: '',
                  createOpen: false,
                  createTitle: '',
                  createBody: '',
                  notice: t('githubIssueCreated').replace('{n}', String(Number(created.number) || 0))
                })
              })
              loadIssues(repoName, 'open', { page: 1 })
              return
            }
            setView(function (previous) {
              return Object.assign({}, previous, {
                createBusy: false,
                createError: toText(result && result.reason) || 'error'
              })
            })
          }
        )
      }

      function submitIssueComment(number) {
        var text = toText(view.commentDraft).trim()
        if (!text || view.commentBusy || issueBusyRef.current !== '') return
        if (text.length > 20000) {
          setView(function (previous) {
            return Object.assign({}, previous, { commentError: 'body-too-long' })
          })
          return
        }
        setView(function (previous) {
          return Object.assign({}, previous, { commentBusy: true, commentError: '' })
        })
        issueBusyRef.current = 'comment'
        if (issueActionAbort.current) issueActionAbort.current()
        issueActionAbort.current = requestJson(
          GITHUB_BASE + '/issue/comment',
          {
            method: 'POST',
            body: JSON.stringify({ name: repoName, number: number, body: text })
          },
          function (result) {
            issueActionAbort.current = null
            issueBusyRef.current = ''
            if (!alive.current) return
            if (result && result.ok === true) {
              setView(function (previous) {
                return Object.assign({}, previous, {
                  commentBusy: false,
                  commentError: '',
                  commentDraft: '',
                  notice: t('githubIssueCommentDone')
                })
              })
              loadIssueDetail(number, { keepDetail: true })
              return
            }
            setView(function (previous) {
              return Object.assign({}, previous, {
                commentBusy: false,
                commentError: toText(result && result.reason) || 'error'
              })
            })
          }
        )
      }

      function openIssue(issue) {
        var url = safeHttpUrl(issue && issue.htmlUrl)
        if (!url) return
        if (!openExternalUrl(url)) {
          notifyLinkCopy(url, t, function (message) {
            setView(function (previous) {
              return Object.assign({}, previous, { notice: message })
            })
          })
        }
      }

      function loadIssueDetail(number, options) {
        var keepDetail = options && options.keepDetail === true
        try {
          if (detailAbort.current) detailAbort.current()
        } catch (error) {
          /* ignore */
        }
        detailAbort.current = null
        setView(function (previous) {
          return Object.assign({}, previous, {
            expanded: number,
            issueDetail: keepDetail ? previous.issueDetail : null,
            issueDetailPending: true,
            issueDetailError: '',
            commentDraft: keepDetail ? previous.commentDraft : '',
            commentBusy: keepDetail ? previous.commentBusy : false,
            commentError: keepDetail ? previous.commentError : ''
          })
        })
        detailAbort.current = requestJson(
          withQuery(GITHUB_BASE + '/issue', [
            { key: 'name', value: repoName },
            { key: 'number', value: String(number) }
          ]),
          null,
          function (result) {
            detailAbort.current = null
            if (!alive.current) return
            setView(function (previous) {
              if (previous.expanded !== number) return previous
              if (result && result.ok === true && result.issue) {
                return Object.assign({}, previous, {
                  issueDetail: result.issue,
                  issueDetailPending: false,
                  issueDetailError: ''
                })
              }
              return Object.assign({}, previous, {
                issueDetail: null,
                issueDetailPending: false,
                issueDetailError: toText(result && result.reason) || 'error'
              })
            })
          }
        )
      }

      function toggleIssueDetail(number) {
        if (view.expanded === number) {
          try {
            if (detailAbort.current) detailAbort.current()
          } catch (error) {
            /* ignore */
          }
          detailAbort.current = null
          setView(function (previous) {
            return Object.assign({}, previous, {
              expanded: 0,
              issueDetail: null,
              issueDetailPending: false,
              issueDetailError: ''
            })
          })
          return
        }
        loadIssueDetail(number)
      }

      useEffect(function () {
        alive.current = true
        setView({
          issues: [],
          pending: true,
          error: '',
          detail: '',
          state: 'open',
          query: '',
          page: 1,
          hasMore: false,
          morePending: false,
          expanded: 0,
          issueDetail: null,
          issueDetailPending: false,
          issueDetailError: '',
          createOpen: false,
          createTitle: '',
          createBody: '',
          createBusy: false,
          createError: '',
          commentDraft: '',
          commentBusy: false,
          commentError: '',
          notice: ''
        })
        loadIssues(repoName, 'open', { page: 1 })
        return function () {
          alive.current = false
          try {
            if (abort.current) abort.current()
          } catch (error) {
            /* ignore */
          }
          abort.current = null
          try {
            if (detailAbort.current) detailAbort.current()
          } catch (error) {
            /* ignore */
          }
          detailAbort.current = null
          try {
            if (issueActionAbort.current) issueActionAbort.current()
          } catch (error) {
            /* ignore */
          }
          issueActionAbort.current = null
        }
      }, [repoName])

      try {
        var issueHead = h(
          'div',
          { className: 'gitbar-pr-head', key: 'issues-head' },
          h(
            'span',
            { className: 'gitbar-repo-section-title' },
            t('githubIssuesTitle') + (view.issues.length > 0 ? ' · ' + String(view.issues.length) : '')
          ),
          h('span', { className: 'gitbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-pr-tab' + (view.state === 'open' ? ' gitbar-pr-tab-active' : ''),
              onClick: function () { loadIssues(repoName, 'open', { page: 1 }) }
            },
            t('githubPrStateOpen')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-pr-tab' + (view.state === 'closed' ? ' gitbar-pr-tab-active' : ''),
              onClick: function () { loadIssues(repoName, 'closed', { page: 1 }) }
            },
            t('githubPrStateClosed')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn',
              disabled: view.pending,
              onClick: function () { loadIssues(repoName, view.state, { page: 1 }) }
            },
            t('githubPullsRefresh')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn',
              'aria-expanded': view.createOpen ? 'true' : 'false',
              onClick: function () {
                setView(function (previous) {
                  return Object.assign({}, previous, { createOpen: !previous.createOpen, createError: '' })
                })
              }
            },
            t('githubIssueNew')
          )
        )
        var issueSearch = h('input', {
          type: 'text',
          className: 'gitbar-pr-search',
          value: view.query,
          placeholder: t('githubIssuesSearchPlaceholder'),
          'aria-label': t('githubIssuesSearchPlaceholder'),
          onChange: function (event) {
            setView(function (previous) {
              return Object.assign({}, previous, { query: event && event.target ? event.target.value : '' })
            })
          }
        })
        var issueCreateForm = view.createOpen
          ? h(
            'div',
            { className: 'gitbar-pr-form', key: 'issue-create' },
            h('input', {
              type: 'text',
              className: 'gitbar-pr-search',
              value: view.createTitle,
              placeholder: t('githubIssueTitlePlaceholder'),
              'aria-label': t('githubIssueTitlePlaceholder'),
              maxLength: 256,
              disabled: view.createBusy,
              onChange: function (event) {
                setView(function (previous) {
                  return Object.assign({}, previous, { createTitle: event && event.target ? event.target.value : '' })
                })
              }
            }),
            h('textarea', {
              className: 'gitbar-pr-commentinput',
              rows: 3,
              value: view.createBody,
              placeholder: t('githubIssueBodyPlaceholder'),
              'aria-label': t('githubIssueBodyPlaceholder'),
              disabled: view.createBusy,
              onChange: function (event) {
                setView(function (previous) {
                  return Object.assign({}, previous, { createBody: event && event.target ? event.target.value : '' })
                })
              }
            }),
            view.createError
              ? h('div', { className: 'gitbar-pr-error', role: 'alert' }, githubLoadErrorText(t, view.createError, 'githubIssueCreateFail'))
              : null,
            h(
              'div',
              { className: 'gitbar-pr-commentactions' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn gitbar-github-primary',
                  disabled: view.createBusy || toText(view.createTitle).trim() === '',
                  onClick: submitIssueCreate
                },
                view.createBusy ? t('githubIssueCreating') : t('githubIssueCreateAction')
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn',
                  disabled: view.createBusy,
                  onClick: function () {
                    setView(function (previous) {
                      return Object.assign({}, previous, { createOpen: false, createError: '' })
                    })
                  }
                },
                t('cancel')
              )
            )
          )
          : null
        var issueList = null
        if (view.pending) {
          issueList = h('div', { className: 'gitbar-repo-hint', key: 'issues-loading' }, t('loading'))
        } else if (view.error) {
          issueList = h(
            'div',
            { className: 'gitbar-pr-error', key: 'issues-error', role: 'alert' },
            h('span', null, githubLoadErrorText(t, view.error, 'githubIssuesLoadFail')),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn gitbar-github-btn',
                onClick: function () { loadIssues(repoName, view.state, { page: 1 }) }
              },
              t('githubIssuesRetry')
            )
          )
        } else if (view.issues.length === 0) {
          issueList = h(
            'div',
            { className: 'gitbar-repo-hint', key: 'issues-empty' },
            view.state === 'closed' ? t('githubIssuesEmptyClosed') : t('githubIssuesEmptyOpen')
          )
        } else {
          var issueNeedle = toText(view.query).trim().toLowerCase()
          var visibleIssues = issueNeedle === ''
            ? view.issues
            : view.issues.filter(function (issue) {
              var text =
                toText(issue && issue.title) + '\n' +
                toText(issue && issue.author) + '\n' +
                (Array.isArray(issue && issue.labels) ? issue.labels.join('\n') : '') + '\n#' +
                String(Number(issue && issue.number) || 0)
              return text.toLowerCase().includes(issueNeedle)
            })
          if (visibleIssues.length === 0) {
            issueList = h('div', { className: 'gitbar-repo-hint', key: 'issues-no-match' }, t('githubIssuesNoMatch'))
          } else {
            issueList = h(
              'div',
              { className: 'gitbar-pr-list', key: 'issues-list' },
              visibleIssues.map(function (issue) {
                var issueNumber = Number(issue && issue.number) || 0
                var issueLabels = Array.isArray(issue && issue.labels) ? issue.labels : []
                var issueComments = Number(issue && issue.comments) || 0
                var issueUpdatedText = githubTimeText(t, issue && issue.updatedAt)
                return h(
                  'div',
                  { className: 'gitbar-pr-row', key: 'issue-' + String(issueNumber) },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-pr-main',
                      title: toText(issue && issue.htmlUrl),
                      onClick: function () { openIssue(issue) }
                    },
                    h('span', { className: 'gitbar-pr-number' }, '#' + String(issueNumber)),
                    h('span', { className: 'gitbar-pr-title' }, toText(issue && issue.title))
                  ),
                  h(
                    'div',
                    { className: 'gitbar-pr-meta' },
                    h(
                      'span',
                      { className: 'gitbar-github-chip' },
                      toText(issue && issue.state) === 'closed' ? t('githubPrStateClosed') : t('githubPrStateOpen')
                    ),
                    h(
                      'span',
                      { className: 'gitbar-pr-branches' },
                      (toText(issue && issue.author) ? toText(issue && issue.author) + ' · ' : '') + issueUpdatedText
                    ),
                    issueLabels.slice(0, 3).map(function (label, index) {
                      return h('span', { className: 'gitbar-github-chip', key: 'label-' + index }, toText(label))
                    }),
                    issueComments > 0
                      ? h(
                        'span',
                        { className: 'gitbar-pr-stat' },
                        toText(t('githubPrCommentCount')).replace('{n}', String(issueComments))
                      )
                      : null
                  ),
                  h(
                    'div',
                    { className: 'gitbar-pr-rowactions' },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn gitbar-github-btn',
                        'aria-expanded': view.expanded === issueNumber ? 'true' : 'false',
                        onClick: function () { toggleIssueDetail(issueNumber) }
                      },
                      view.expanded === issueNumber ? t('githubIssueHide') : t('githubIssueDetails')
                    )
                  ),
                  view.expanded === issueNumber
                    ? h(
                      'div',
                      { className: 'gitbar-pr-detail' },
                      view.issueDetailPending
                        ? h('div', { className: 'gitbar-repo-hint' }, t('loading'))
                        : view.issueDetailError
                          ? h('div', { className: 'gitbar-pr-error', role: 'alert' }, githubPrErrorText(t, view.issueDetailError, ''))
                          : view.issueDetail
                            ? (function () {
                              var detailIssue = view.issueDetail
                              var detailLabels = Array.isArray(detailIssue.labels) ? detailIssue.labels : []
                              var detailComments = Array.isArray(detailIssue.commentList) ? detailIssue.commentList : []
                              var detailParts = []
                              if (detailLabels.length > 0) {
                                detailParts.push(
                                  h(
                                    'div',
                                    { className: 'gitbar-pr-meta', key: 'issue-labels' },
                                    detailLabels.map(function (label, index) {
                                      return h('span', { className: 'gitbar-github-chip', key: 'detail-label-' + index }, toText(label))
                                    })
                                  )
                                )
                              }
                              detailParts.push(
                                githubMarkdownBody(detailIssue.body, t('githubIssueNoBody'), 'issue-body')
                              )
                              if (detailComments.length > 0) {
                                detailParts.push(
                                  h(
                                    'div',
                                    { className: 'gitbar-pr-comments', key: 'issue-comments' },
                                    h(
                                      'div',
                                      { className: 'gitbar-pr-subtitle' },
                                      t('githubIssueCommentsTitle') + ' · ' + String(detailComments.length)
                                    ),
                                    h(
                                      'div',
                                      { className: 'gitbar-pr-commentlist' },
                                      detailComments.slice(0, 50).map(function (comment, index) {
                                        return h(
                                          'div',
                                          { className: 'gitbar-pr-comment', key: 'issue-comment-' + index },
                                          h(
                                            'button',
                                            {
                                              type: 'button',
                                              className: 'gitbar-pr-comment-head',
                                              title: toText(comment.htmlUrl),
                                              onClick: function () { openIssue({ htmlUrl: comment.htmlUrl }) }
                                            },
                                            (toText(comment.author) || '?') + ' · ' + githubTimeText(t, comment.createdAt)
                                          ),
                                          githubCommentBody(comment.body)
                                        )
                                      })
                                    )
                                  )
                                )
                              } else if (detailIssue.commentsError) {
                                detailParts.push(
                                  h(
                                    'div',
                                    { className: 'gitbar-repo-hint', key: 'issue-comments-error' },
                                    githubLoadErrorText(t, detailIssue.commentsError, 'githubIssuesCommentsFail')
                                  )
                                )
                              } else {
                                detailParts.push(
                                  h('div', { className: 'gitbar-repo-hint', key: 'issue-comments-empty' }, t('githubIssueNoComments'))
                                )
                              }
                              detailParts.push(
                                h(
                                  'div',
                                  { className: 'gitbar-pr-commentform', key: 'issue-comment-form' },
                                  h('textarea', {
                                    className: 'gitbar-pr-commentinput',
                                    rows: 3,
                                    value: view.commentDraft,
                                    placeholder: t('githubPrCommentPlaceholder'),
                                    'aria-label': t('githubPrCommentPlaceholder'),
                                    disabled: view.commentBusy,
                                    onChange: function (event) {
                                      setView(function (previous) {
                                        return Object.assign({}, previous, {
                                          commentDraft: event && event.target ? event.target.value : ''
                                        })
                                      })
                                    }
                                  }),
                                  view.commentError
                                    ? h(
                                      'div',
                                      { className: 'gitbar-pr-error', role: 'alert' },
                                      githubLoadErrorText(t, view.commentError, 'githubPrCommentFail')
                                    )
                                    : null,
                                  h(
                                    'div',
                                    { className: 'gitbar-pr-commentactions' },
                                    h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'gitbar-btn gitbar-github-primary',
                                        disabled: view.commentBusy || toText(view.commentDraft).trim() === '',
                                        onClick: function () { submitIssueComment(issueNumber) }
                                      },
                                      view.commentBusy ? t('githubPrCommentBusy') : t('githubPrCommentSubmit')
                                    )
                                  )
                                )
                              )
                              return h('div', { className: 'gitbar-pr-comments' }, detailParts)
                            })()
                            : null
                    )
                    : null
                )
              })
            )
          }
        }
        var issueMore = view.hasMore && !view.pending && !view.error
          ? h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn gitbar-pr-more',
              disabled: view.morePending,
              onClick: function () {
                if (view.morePending || !view.hasMore) return
                loadIssues(repoName, view.state, { page: view.page + 1, append: true })
              }
            },
            view.morePending ? t('loading') : t('githubIssuesLoadMore')
          )
          : null
        return h(
          'div',
          { className: 'gitbar-repo-section gitbar-pr-section gitbar-issue-section' },
          issueHead,
          view.notice ? h('div', { className: 'gitbar-pr-notice', role: 'status' }, view.notice) : null,
          issueSearch,
          issueCreateForm,
          issueList,
          issueMore
        )
      } catch (error) {
        return h('div', { className: 'gitbar-repo-section gitbar-pr-section' }, h('div', { className: 'gitbar-repo-hint' }, t('error')))
      }
    }

    /** GitHub Actions workflow runs (read-only). Own state so it never re-renders the account page. */
    function RepoActionsSection(props) {
      var t = props.t || translate
      var repoName = toText(props.repoName)
      var viewHook = useState({
        runs: [],
        pending: true,
        error: '',
        detail: '',
        page: 1,
        hasMore: false,
        totalCount: 0,
        query: '',
        morePending: false,
        expanded: 0,
        runDetail: null,
        runDetailPending: false,
        runDetailError: '',
        actionBusy: 0,
        actionConfirm: 0,
        actionError: '',
        notice: ''
      })
      var view = viewHook[0]
      var setView = viewHook[1]
      var alive = useRef(true)
      var abort = useRef(null)
      var detailAbort = useRef(null)
      var actionAbort = useRef(null)

      function loadRuns(fullName, options) {
        var name = toText(fullName)
        if (!name) return
        var opts = options && typeof options === 'object' ? options : {}
        var page = Math.max(1, Math.min(1000, Number(opts.page) || 1))
        var append = opts.append === true
        try {
          if (abort.current) abort.current()
        } catch (error) {
          /* ignore */
        }
        abort.current = null
        if (append !== true) {
          try {
            if (detailAbort.current) detailAbort.current()
          } catch (error) {
            /* ignore */
          }
          detailAbort.current = null
        }
        setView(function (previous) {
          return Object.assign({}, previous, {
            pending: append !== true,
            morePending: append === true,
            error: '',
            detail: '',
            notice: '',
            page: append === true ? previous.page : page,
            hasMore: append === true ? previous.hasMore : false,
            expanded: append === true || opts.keepDetail === true ? previous.expanded : 0,
            runDetail: append === true || opts.keepDetail === true ? previous.runDetail : null,
            runDetailPending: append === true || opts.keepDetail === true ? previous.runDetailPending : false,
            runDetailError: append === true || opts.keepDetail === true ? previous.runDetailError : ''
          })
        })
        abort.current = requestJson(
          withQuery(GITHUB_BASE + '/actions/runs', [
            { key: 'name', value: name },
            { key: 'page', value: String(page) }
          ]),
          null,
          function (result) {
            abort.current = null
            if (!alive.current) return
            if (result && result.ok === true) {
              var incoming = Array.isArray(result.runs) ? result.runs : []
              setView(function (previous) {
                var merged = append ? previous.runs.slice() : []
                var seen = {}
                merged.forEach(function (run) {
                  seen[Number(run && run.id) || 0] = true
                })
                incoming.forEach(function (run) {
                  var id = Number(run && run.id) || 0
                  if (id > 0 && !seen[id]) {
                    seen[id] = true
                    merged.push(run)
                  }
                })
                return Object.assign({}, previous, {
                  pending: false,
                  morePending: false,
                  runs: merged,
                  page: Number(result.page) || page,
                  hasMore: result.hasMore === true,
                  totalCount: Number(result.totalCount) || 0,
                  error: '',
                  detail: ''
                })
              })
              return
            }
            setView(function (previous) {
              if (append && previous.runs.length > 0) {
                return Object.assign({}, previous, {
                  pending: false,
                  morePending: false,
                  notice: t('githubActionsMoreFail')
                })
              }
              return Object.assign({}, previous, {
                pending: false,
                morePending: false,
                runs: append ? previous.runs : [],
                error: toText(result && result.reason) || 'error',
                detail: githubDetailText(result && result.detail)
              })
            })
          }
        )
      }

      function submitRunAction(run, action) {
        var runId = Number(run && run.id) || 0
        if (runId <= 0) return
        if (view.actionBusy > 0) return
        var wanted = toText(action)
        if (wanted !== 'rerun' && wanted !== 'rerun_failed' && wanted !== 'cancel') return
        // Cancel is irreversible for the current attempt: require a second click.
        if (wanted === 'cancel' && view.actionConfirm !== runId) {
          setView(function (previous) {
            return Object.assign({}, previous, { actionConfirm: runId, actionError: '', notice: '' })
          })
          return
        }
        setView(function (previous) {
          return Object.assign({}, previous, { actionBusy: runId, actionConfirm: 0, actionError: '', notice: '' })
        })
        actionAbort.current = requestJson(
          GITHUB_BASE + '/actions/act',
          {
            method: 'POST',
            body: JSON.stringify({ name: repoName, runId: runId, action: wanted })
          },
          function (result) {
            actionAbort.current = null
            if (!alive.current) return
            if (result && result.ok === true) {
              setView(function (previous) {
                return Object.assign({}, previous, {
                  actionBusy: 0,
                  actionError: '',
                  notice: t(wanted === 'cancel' ? 'githubRunCancelled' : 'githubRunQueued')
                })
              })
              loadRuns(repoName, { page: 1, keepDetail: true })
              return
            }
            setView(function (previous) {
              return Object.assign({}, previous, {
                actionBusy: 0,
                actionError: toText(result && result.reason) || 'error'
              })
            })
          }
        )
      }

      function openRun(run) {
        var url = safeHttpUrl(run && run.htmlUrl)
        if (!url) return
        if (!openExternalUrl(url)) {
          notifyLinkCopy(url, t, function (message) {
            setView(function (previous) {
              return Object.assign({}, previous, { notice: message })
            })
          })
        }
      }

      function toggleRunDetail(runId) {
        try {
          if (detailAbort.current) detailAbort.current()
        } catch (error) {
          /* ignore */
        }
        detailAbort.current = null
        if (view.expanded === runId) {
          setView(function (previous) {
            return Object.assign({}, previous, {
              expanded: 0,
              runDetail: null,
              runDetailPending: false,
              runDetailError: ''
            })
          })
          return
        }
        setView(function (previous) {
          return Object.assign({}, previous, {
            expanded: runId,
            runDetail: null,
            runDetailPending: true,
            runDetailError: ''
          })
        })
        detailAbort.current = requestJson(
          withQuery(GITHUB_BASE + '/actions/run', [
            { key: 'name', value: repoName },
            { key: 'runId', value: String(runId) }
          ]),
          null,
          function (result) {
            detailAbort.current = null
            if (!alive.current) return
            setView(function (previous) {
              if (previous.expanded !== runId) return previous
              if (result && result.ok === true) {
                return Object.assign({}, previous, { runDetail: result, runDetailPending: false, runDetailError: '' })
              }
              return Object.assign({}, previous, {
                runDetail: null,
                runDetailPending: false,
                runDetailError: toText(result && result.reason) || 'error'
              })
            })
          }
        )
      }

      useEffect(function () {
        alive.current = true
        setView({
          runs: [],
          pending: true,
          error: '',
          detail: '',
          page: 1,
          hasMore: false,
          totalCount: 0,
          query: '',
          morePending: false,
          expanded: 0,
          runDetail: null,
          runDetailPending: false,
          runDetailError: '',
          actionBusy: 0,
          actionConfirm: 0,
          actionError: '',
          notice: ''
        })
        loadRuns(repoName, { page: 1 })
        return function () {
          alive.current = false
          try {
            if (abort.current) abort.current()
          } catch (error) {
            /* ignore */
          }
          abort.current = null
          try {
            if (detailAbort.current) detailAbort.current()
          } catch (error) {
            /* ignore */
          }
          detailAbort.current = null
          try {
            if (actionAbort.current) actionAbort.current()
          } catch (error) {
            /* ignore */
          }
          actionAbort.current = null
        }
      }, [repoName])

      try {
        var actionsHead = h(
          'div',
          { className: 'gitbar-pr-head', key: 'actions-head' },
          h(
            'span',
            { className: 'gitbar-repo-section-title' },
            t('githubActionsTitle') +
              (view.runs.length > 0
                ? ' · ' + String(view.runs.length) + (view.totalCount > view.runs.length ? ' / ' + String(view.totalCount) : '')
                : '')
          ),
          h('span', { className: 'gitbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn',
              disabled: view.pending,
              onClick: function () { loadRuns(repoName, { page: 1 }) }
            },
            t('githubPullsRefresh')
          )
        )
        var actionsSearch = h('input', {
          type: 'text',
          className: 'gitbar-pr-search',
          autoComplete: 'off',
          spellCheck: false,
          value: view.query,
          placeholder: t('githubActionsSearchPlaceholder'),
          'aria-label': t('githubActionsSearchPlaceholder'),
          onChange: function (event) {
            setView(function (previous) {
              return Object.assign({}, previous, { query: event && event.target ? event.target.value : '' })
            })
          }
        })
        var actionsQuery = toText(view.query).trim().toLowerCase()
        var visibleRuns = actionsQuery === ''
          ? view.runs
          : view.runs.filter(function (run) {
            var text = [
              toText(run && run.title),
              toText(run && run.name),
              toText(run && run.branch),
              toText(run && run.event),
              githubCheckStateText(t, run),
              '#' + String(Number(run && run.runNumber) || 0)
            ].join('\n')
            return text.toLowerCase().includes(actionsQuery)
          })
        var actionsList = null
        if (view.pending) {
          actionsList = h('div', { className: 'gitbar-repo-hint', key: 'actions-loading' }, t('loading'))
        } else if (view.error) {
          actionsList = h(
            'div',
            { className: 'gitbar-pr-error', key: 'actions-error', role: 'alert' },
            h('span', null, githubLoadErrorText(t, view.error, 'githubActionsLoadFail')),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn gitbar-github-btn',
                onClick: function () { loadRuns(repoName, { page: 1 }) }
              },
              t('githubActionsRetry')
            )
          )
        } else if (view.runs.length === 0) {
          actionsList = h('div', { className: 'gitbar-repo-hint', key: 'actions-empty' }, t('githubActionsEmpty'))
        } else if (visibleRuns.length === 0) {
          actionsList = h('div', { className: 'gitbar-repo-hint', key: 'actions-no-match' }, t('githubActionsNoMatch'))
        } else {
          actionsList = h(
            'div',
            { className: 'gitbar-pr-list', key: 'actions-list' },
            visibleRuns.map(function (run) {
              var runId = Number(run && run.id) || 0
              var conclusion = toText(run && run.conclusion).toLowerCase()
              var runStatus = toText(run && run.status).toLowerCase()
              var tone =
                conclusion === 'success'
                  ? 'ok'
                  : conclusion === 'failure' ||
                      conclusion === 'cancelled' ||
                      conclusion === 'timed_out' ||
                      conclusion === 'startup_failure' ||
                      conclusion === 'action_required'
                    ? 'danger'
                    : runStatus === 'in_progress' || runStatus === 'queued'
                      ? 'pending'
                      : ''
              var runNumber = Number(run && run.runNumber) || runId
              var metaParts = [toText(run && run.name), toText(run && run.branch), toText(run && run.event)].filter(function (part) {
                return part !== ''
              })
              return h(
                'div',
                { className: 'gitbar-pr-row', key: 'run-' + String(runId) },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-pr-main',
                    title: toText(run && run.htmlUrl),
                    onClick: function () { openRun(run) }
                  },
                  h('span', { className: 'gitbar-pr-number' }, '#' + String(runNumber)),
                  h('span', { className: 'gitbar-pr-title' }, toText(run && run.title) || toText(run && run.name))
                ),
                h(
                  'div',
                  { className: 'gitbar-pr-meta' },
                  h(
                    'span',
                    {
                      className:
                        'gitbar-github-chip' +
                        (tone === 'ok'
                          ? ' gitbar-pr-confirm-ok'
                          : tone === 'danger'
                            ? ' gitbar-pr-confirm-danger'
                            : '')
                    },
                    githubCheckStateText(t, run)
                  ),
                  h('span', { className: 'gitbar-pr-branches' }, metaParts.join(' · ')),
                  h('span', { className: 'gitbar-pr-stat' }, githubTimeText(t, run && run.createdAt))
                ),
                h(
                  'div',
                  { className: 'gitbar-pr-rowactions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      'aria-expanded': view.expanded === runId ? 'true' : 'false',
                      onClick: function () { toggleRunDetail(runId) }
                    },
                    view.expanded === runId ? t('githubActionHide') : t('githubActionDetails')
                  ),
                  runStatus === 'completed'
                    ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn gitbar-github-btn',
                        disabled: view.actionBusy > 0,
                        title: t('githubRunRerun'),
                        onClick: function () { submitRunAction(run, 'rerun') }
                      },
                      view.actionBusy === runId ? t('loading') : t('githubRunRerun')
                    )
                    : null,
                  runStatus === 'in_progress' || runStatus === 'queued'
                    ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn gitbar-github-danger',
                        disabled: view.actionBusy > 0,
                        title: t('githubRunCancel'),
                        onClick: function () { submitRunAction(run, 'cancel') }
                      },
                      view.actionConfirm === runId ? t('githubRunCancelConfirm') : t('githubRunCancel')
                    )
                    : null
                ),
                view.expanded === runId
                  ? h(
                    'div',
                    { className: 'gitbar-run-detail' },
                    view.runDetailPending
                      ? h('div', { className: 'gitbar-repo-hint' }, t('loading'))
                      : view.runDetailError
                        ? h('div', { className: 'gitbar-pr-error', role: 'alert' }, githubLoadErrorText(t, view.runDetailError, 'githubActionsLoadFail'))
                        : view.runDetail
                          ? (function () {
                            var detail = view.runDetail
                            var jobs = Array.isArray(detail.jobs) ? detail.jobs : []
                            if (!jobs.length) {
                              return h(
                                'div',
                                { className: 'gitbar-repo-hint' },
                                detail.jobsError ? githubLoadErrorText(t, detail.jobsError, 'githubActionsLoadFail') : t('githubActionsNoJobs')
                              )
                            }
                            return h(
                              'div',
                              { className: 'gitbar-run-jobs' },
                              jobs.map(function (job) {
                                var jc = toText(job && job.conclusion).toLowerCase()
                                var js = toText(job && job.status).toLowerCase()
                                var jtone =
                                  jc === 'success'
                                    ? 'ok'
                                    : jc === 'failure' || jc === 'cancelled' || jc === 'timed_out' || jc === 'startup_failure' || jc === 'action_required'
                                      ? 'danger'
                                      : js === 'in_progress' || js === 'queued'
                                        ? 'pending'
                                        : ''
                                var steps = Array.isArray(job && job.steps) ? job.steps : []
                                return h(
                                  'div',
                                  { className: 'gitbar-run-job', key: 'job-' + String(job && job.id) },
                                  h(
                                    'div',
                                    { className: 'gitbar-run-job-head' },
                                    h('span', { className: 'gitbar-pr-title' }, toText(job && job.name)),
                                    h(
                                      'button',
                                      {
                                        type: 'button',
                                        className: 'gitbar-run-job-name',
                                        title: toText(job && job.htmlUrl),
                                        onClick: function () { openRun({ htmlUrl: job && job.htmlUrl }) }
                                      },
                                      t('githubActionOpenJob')
                                    ),
                                    h(
                                      'span',
                                      {
                                        className:
                                          'gitbar-github-chip' +
                                          (jtone === 'ok' ? ' gitbar-pr-confirm-ok' : jtone === 'danger' ? ' gitbar-pr-confirm-danger' : '')
                                      },
                                      githubCheckStateText(t, job)
                                    ),
                                    h('span', { className: 'gitbar-pr-stat' }, githubDurationText(job && job.startedAt, job && job.completedAt))
                                  ),
                                  steps.length > 0
                                    ? h(
                                      'div',
                                      { className: 'gitbar-run-steps' },
                                      steps.map(function (step, index) {
                                        var stepDuration = githubDurationText(step && step.startedAt, step && step.completedAt)
                                        return h(
                                          'div',
                                          { className: 'gitbar-run-step', key: 'step-' + String(index) },
                                          h('span', { className: 'gitbar-run-step-name' }, toText(step && step.name)),
                                          stepDuration
                                            ? h('span', { className: 'gitbar-run-step-duration' }, stepDuration)
                                            : null,
                                          h('span', { className: 'gitbar-run-step-state' }, githubCheckStateText(t, step))
                                        )
                                      })
                                    )
                                    : null
                                )
                              })
                            )
                          })()
                          : null
                  )
                  : null
              )
            })
          )
        }
        var actionsMore = view.hasMore && !view.pending && !view.error
          ? h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn gitbar-pr-more',
              disabled: view.morePending,
              onClick: function () {
                if (view.morePending || !view.hasMore) return
                loadRuns(repoName, { page: view.page + 1, append: true })
              }
            },
            view.morePending ? t('loading') : t('githubActionsLoadMore')
          )
          : null
        return h(
          'div',
          { className: 'gitbar-repo-section gitbar-pr-section gitbar-actions-section' },
          actionsHead,
          view.notice ? h('div', { className: 'gitbar-pr-notice', role: 'status' }, view.notice) : null,
          view.actionError
            ? h('div', { className: 'gitbar-pr-error', role: 'alert' }, githubLoadErrorText(t, view.actionError, 'githubRunActionFail'))
            : null,
          actionsSearch,
          actionsList,
          actionsMore
        )
      } catch (error) {
        return h('div', { className: 'gitbar-repo-section gitbar-pr-section' }, h('div', { className: 'gitbar-repo-hint' }, t('error')))
      }
    }

    /** GitHub releases (read-only). Own state so loading never re-renders the account page. */
    function RepoReleasesSection(props) {
      var t = props.t || translate
      var repoName = toText(props.repoName)
      var viewHook = useState({
        releases: [],
        pending: true,
        error: '',
        detail: '',
        page: 1,
        hasMore: false,
        expanded: 0,
        query: '',
        releaseState: 'all',
        morePending: false,
        notice: ''
      })
      var view = viewHook[0]
      var setView = viewHook[1]
      var alive = useRef(true)
      var abort = useRef(null)

      function loadReleases(fullName, options) {
        var name = toText(fullName)
        if (!name) return
        var opts = options && typeof options === 'object' ? options : {}
        var page = Math.max(1, Math.min(1000, Number(opts.page) || 1))
        var append = opts.append === true
        try {
          if (abort.current) abort.current()
        } catch (error) {
          /* ignore */
        }
        abort.current = null
        setView(function (previous) {
          return Object.assign({}, previous, {
            pending: append !== true,
            morePending: append === true,
            error: '',
            detail: '',
            notice: '',
            page: append === true ? previous.page : page,
            hasMore: append === true ? previous.hasMore : false,
            expanded: append === true ? previous.expanded : 0
          })
        })
        abort.current = requestJson(
          withQuery(GITHUB_BASE + '/releases', [
            { key: 'name', value: name },
            { key: 'page', value: String(page) }
          ]),
          null,
          function (result) {
            abort.current = null
            if (!alive.current) return
            if (result && result.ok === true) {
              var incoming = Array.isArray(result.releases) ? result.releases : []
              setView(function (previous) {
                var merged = append ? previous.releases.slice() : []
                var seen = {}
                merged.forEach(function (release) {
                  seen[Number(release && release.id) || 0] = true
                })
                incoming.forEach(function (release) {
                  var id = Number(release && release.id) || 0
                  if (id > 0 && !seen[id]) {
                    seen[id] = true
                    merged.push(release)
                  }
                })
                return Object.assign({}, previous, {
                  pending: false,
                  morePending: false,
                  releases: merged,
                  page: Number(result.page) || page,
                  hasMore: result.hasMore === true,
                  error: '',
                  detail: ''
                })
              })
              return
            }
            setView(function (previous) {
              if (append && previous.releases.length > 0) {
                return Object.assign({}, previous, {
                  pending: false,
                  morePending: false,
                  notice: t('githubReleasesMoreFail')
                })
              }
              return Object.assign({}, previous, {
                pending: false,
                morePending: false,
                releases: append ? previous.releases : [],
                error: toText(result && result.reason) || 'error',
                detail: githubDetailText(result && result.detail)
              })
            })
          }
        )
      }

      function openRelease(release) {
        var url = safeHttpUrl(release && release.htmlUrl)
        if (!url) return
        if (!openExternalUrl(url)) {
          notifyLinkCopy(url, t, function (message) {
            setView(function (previous) {
              return Object.assign({}, previous, { notice: message })
            })
          })
        }
      }

      useEffect(function () {
        alive.current = true
        setView({
          releases: [],
          pending: true,
          error: '',
          detail: '',
          page: 1,
          hasMore: false,
          expanded: 0,
          query: '',
          releaseState: 'all',
          morePending: false,
          notice: ''
        })
        loadReleases(repoName, { page: 1 })
        return function () {
          alive.current = false
          try {
            if (abort.current) abort.current()
          } catch (error) {
            /* ignore */
          }
          abort.current = null
        }
      }, [repoName])

      try {
        var releasesHead = h(
          'div',
          { className: 'gitbar-pr-head', key: 'releases-head' },
          h(
            'span',
            { className: 'gitbar-repo-section-title' },
            t('githubReleasesTitle') + (view.releases.length > 0 ? ' · ' + String(view.releases.length) : '')
          ),
          h('span', { className: 'gitbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn',
              disabled: view.pending,
              onClick: function () { loadReleases(repoName, { page: 1 }) }
            },
            t('githubPullsRefresh')
          )
        )
        var releasesQuery = toText(view.query).trim().toLowerCase()
        var releaseState = view.releaseState === 'stable' || view.releaseState === 'prerelease' || view.releaseState === 'draft' ? view.releaseState : 'all'
        var visibleReleases = view.releases.filter(function (release) {
          var draft = release && release.draft === true
          var prerelease = release && release.prerelease === true
          if (releaseState === 'stable' && (draft || prerelease)) return false
          if (releaseState === 'prerelease' && !prerelease) return false
          if (releaseState === 'draft' && !draft) return false
          if (releasesQuery === '') return true
          var text = [
            toText(release && release.tagName),
            toText(release && release.name),
            toText(release && release.author),
            toText(release && release.body),
            draft ? t('githubReleaseDraft') : '',
            prerelease ? t('githubReleasePrerelease') : ''
          ].join('\n')
          return text.toLowerCase().includes(releasesQuery)
        })
        var releaseFilters = h(
          'div',
          { className: 'gitbar-release-filters' },
          [
            { key: 'all', label: t('githubReleaseAll') },
            { key: 'stable', label: t('githubReleaseStable') },
            { key: 'prerelease', label: t('githubReleasePrerelease') },
            { key: 'draft', label: t('githubReleaseDraft') }
          ].map(function (filter) {
            return h(
              'button',
              {
                type: 'button',
                key: 'release-filter-' + filter.key,
                className: 'gitbar-pr-tab' + (releaseState === filter.key ? ' gitbar-pr-tab-active' : ''),
                'aria-pressed': releaseState === filter.key ? 'true' : 'false',
                onClick: function () {
                  setView(function (previous) {
                    return Object.assign({}, previous, { releaseState: filter.key })
                  })
                }
              },
              filter.label
            )
          })
        )
        var releasesSearch = h('input', {
          type: 'text',
          className: 'gitbar-pr-search',
          autoComplete: 'off',
          spellCheck: false,
          value: view.query,
          placeholder: t('githubReleasesSearchPlaceholder'),
          'aria-label': t('githubReleasesSearchPlaceholder'),
          onChange: function (event) {
            setView(function (previous) {
              return Object.assign({}, previous, { query: event && event.target ? event.target.value : '' })
            })
          }
        })
        var releasesList = null
        if (view.pending) {
          releasesList = h('div', { className: 'gitbar-repo-hint', key: 'releases-loading' }, t('loading'))
        } else if (view.error) {
          releasesList = h(
            'div',
            { className: 'gitbar-pr-error', key: 'releases-error', role: 'alert' },
            h('span', null, githubLoadErrorText(t, view.error, 'githubReleasesLoadFail')),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn gitbar-github-btn',
                onClick: function () { loadReleases(repoName, { page: 1 }) }
              },
              t('githubReleasesRetry')
            )
          )
        } else if (view.releases.length === 0) {
          releasesList = h('div', { className: 'gitbar-repo-hint', key: 'releases-empty' }, t('githubReleasesEmpty'))
        } else if (visibleReleases.length === 0) {
          releasesList = h('div', { className: 'gitbar-repo-hint', key: 'releases-no-match' }, t('githubReleasesNoMatch'))
        } else {
          releasesList = h(
            'div',
            { className: 'gitbar-pr-list', key: 'releases-list' },
            visibleReleases.map(function (release) {
              var releaseId = Number(release && release.id) || 0
              var tagName = toText(release && release.tagName)
              var title = toText(release && release.name) || tagName
              var isExpanded = releaseId > 0 && view.expanded === releaseId
              var metaParts = []
              if (release && release.author) metaParts.push(toText(release.author))
              var when = githubTimeText(t, release && (release.publishedAt || release.createdAt))
              if (when) metaParts.push(when)
              return h(
                'div',
                { className: 'gitbar-pr-row', key: 'release-' + String(releaseId) },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-pr-main',
                    title: toText(release && release.htmlUrl),
                    onClick: function () { openRelease(release) }
                  },
                  h('span', { className: 'gitbar-pr-number gitbar-release-tag' }, tagName),
                  h('span', { className: 'gitbar-pr-title' }, title)
                ),
                h(
                  'div',
                  { className: 'gitbar-pr-meta' },
                  release && release.draft === true
                    ? h('span', { className: 'gitbar-github-chip gitbar-pr-check-pending' }, t('githubReleaseDraft'))
                    : null,
                  release && release.prerelease === true
                    ? h('span', { className: 'gitbar-github-chip gitbar-pr-check-pending' }, t('githubReleasePrerelease'))
                    : null,
                  h('span', { className: 'gitbar-pr-branches' }, metaParts.join(' · '))
                ),
                h(
                  'div',
                  { className: 'gitbar-pr-rowactions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      onClick: function () {
                        var tag = toText(release && release.tagName)
                        if (!tag) return
                        copyClientText(tag, function (ok) {
                          setView(function (previous) {
                            return Object.assign({}, previous, { notice: t(ok ? 'githubReleaseTagCopied' : 'copyFailed') })
                          })
                        })
                      }
                    },
                    t('githubReleaseCopyTag')
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      'aria-expanded': isExpanded ? 'true' : 'false',
                      onClick: function () {
                        setView(function (previous) {
                          return Object.assign({}, previous, {
                            expanded: previous.expanded === releaseId ? 0 : releaseId
                          })
                        })
                      }
                    },
                    isExpanded ? t('githubReleaseHide') : t('githubReleaseDetails')
                  )
                ),
                isExpanded
                  ? h(
                    'div',
                    { className: 'gitbar-run-detail' },
                    githubMarkdownBody(release.body, t('githubReleaseNoNotes'), 'release-notes-' + String(releaseId))
                  )
                  : null
              )
            })
          )
        }
        var releasesMore = view.hasMore && !view.pending && !view.error
          ? h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-github-btn gitbar-pr-more',
              disabled: view.morePending,
              onClick: function () {
                if (view.morePending || !view.hasMore) return
                loadReleases(repoName, { page: view.page + 1, append: true })
              }
            },
            view.morePending ? t('loading') : t('githubReleasesLoadMore')
          )
          : null
        return h(
          'div',
          { className: 'gitbar-repo-section gitbar-pr-section gitbar-releases-section' },
          releasesHead,
          view.notice ? h('div', { className: 'gitbar-pr-notice', role: 'status' }, view.notice) : null,
          releasesSearch,
          releaseFilters,
          releasesList,
          releasesMore
        )
      } catch (error) {
        return h('div', { className: 'gitbar-repo-section gitbar-pr-section' }, h('div', { className: 'gitbar-repo-hint' }, t('error')))
      }
    }

    // main panel: two columns — account (left) and repositories (right).
    function GithubAccountPage(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId) || lastCapsuleSessionId
      var cached = gitbarGithubAccountStore.get() || {}
      var statusHook = useState(cached.status || null)
      var status = statusHook[0]
      var setStatus = statusHook[1]
      var networkHook = useState(cached.network || null)
      var network = networkHook[0]
      var setNetwork = networkHook[1]
      var profileHook = useState(null)
      var profile = profileHook[0]
      var setProfile = profileHook[1]
      var reposHook = useState([])
      var repos = reposHook[0]
      var setRepos = reposHook[1]
      var reposPendingHook = useState(true)
      var reposPending = reposPendingHook[0]
      var setReposPending = reposPendingHook[1]
      var reposErrorHook = useState('')
      var reposError = reposErrorHook[0]
      var setReposError = reposErrorHook[1]
      var queryHook = useState('')
      var query = queryHook[0]
      var setQuery = queryHook[1]
      var appliedHook = useState('')
      var appliedQuery = appliedHook[0]
      var setAppliedQuery = appliedHook[1]
      var filterHook = useState('all')
      var repoFilter = filterHook[0]
      var setRepoFilter = filterHook[1]
      var sortHook = useState('pushed')
      var repoSort = sortHook[0]
      var setRepoSort = sortHook[1]
      var noticeHook = useState('')
      var notice = noticeHook[0]
      var setNotice = noticeHook[1]
      var cloneJobHook = useState(null)
      var cloneJob = cloneJobHook[0]
      var setCloneJob = cloneJobHook[1]
      var cloneJobsHook = useState(gitbarRepoCloneStore.list())
      var cloneJobs = cloneJobsHook[0]
      var setCloneJobs = cloneJobsHook[1]
      var cloneTimer = useRef(null)
      var cloneDialogRef = useRef(null)
      var contribHook = useState(null)
      var contributions = contribHook[0]
      var setContributions = contribHook[1]
      var contribPendingHook = useState(true)
      var contribPending = contribPendingHook[0]
      var setContribPending = contribPendingHook[1]
      var contribErrorHook = useState('')
      var contribError = contribErrorHook[0]
      var setContribError = contribErrorHook[1]
      var refreshPendingHook = useState(false)
      var refreshPending = refreshPendingHook[0]
      var setRefreshPending = refreshPendingHook[1]
      var lastRefreshHook = useState(0)
      var lastRefresh = lastRefreshHook[0]
      var setLastRefresh = lastRefreshHook[1]
      var detailOpenHook = useState(false)
      var detailOpen = detailOpenHook[0]
      var setDetailOpen = detailOpenHook[1]
      var detailClosingHook = useState(false)
      var detailClosing = detailClosingHook[0]
      var setDetailClosing = detailClosingHook[1]
      var detailNameHook = useState('')
      var detailName = detailNameHook[0]
      var setDetailName = detailNameHook[1]
      var detailDataHook = useState(null)
      var detailData = detailDataHook[0]
      var setDetailData = detailDataHook[1]
      var detailPendingHook = useState(false)
      var detailPending = detailPendingHook[0]
      var setDetailPending = detailPendingHook[1]
      var detailErrorHook = useState('')
      var detailError = detailErrorHook[0]
      var setDetailError = detailErrorHook[1]
      var detailBranchesHook = useState(false)
      var detailBranchesOpen = detailBranchesHook[0]
      var setDetailBranchesOpen = detailBranchesHook[1]
      var detailTagsHook = useState(false)
      var detailTagsOpen = detailTagsHook[0]
      var setDetailTagsOpen = detailTagsHook[1]
      var detailCommitsHook = useState(true)
      var detailCommitsOpen = detailCommitsHook[0]
      var setDetailCommitsOpen = detailCommitsHook[1]
      var alive = useRef(true)
      var statusAbort = useRef(null)
      var networkAbort = useRef(null)
      var profileAbort = useRef(null)
      var reposAbort = useRef(null)
      var contribAbort = useRef(null)
      var timer = useRef(null)
      var searchTimer = useRef(null)
      var noticeTimer = useRef(null)
      var refreshSafety = useRef(null)
      var detailAbort = useRef(null)
      var detailCache = useRef({})
      var detailTimer = useRef(null)
      var detailDialog = useRef(null)
      var fileBrowserHook = useState(null)
      var fileBrowser = fileBrowserHook[0]
      var setFileBrowser = fileBrowserHook[1]

      function publish(nextStatus, nextNetwork) {
        var current = gitbarGithubAccountStore.get() || {}
        gitbarGithubAccountStore.set({
          status: nextStatus !== undefined ? nextStatus : current.status,
          network: nextNetwork !== undefined ? nextNetwork : current.network,
          updatedAt: Date.now()
        })
      }

      function loadStatus(done) {
        try {
          if (statusAbort.current) statusAbort.current()
        } catch (error) {
          /* ignore */
        }
        statusAbort.current = requestJson(
          withQuery(GITHUB_STATUS_URL, [{ key: 'session', value: sessionId }]),
          null,
          function (result) {
            if (!alive.current) return
            statusAbort.current = null
            if (result && typeof result === 'object') {
              setStatus(result)
              publish(result, undefined)
            }
            if (typeof done === 'function') done()
          }
        )
      }

      function loadNetwork(done) {
        try {
          if (networkAbort.current) networkAbort.current()
        } catch (error) {
          /* ignore */
        }
        networkAbort.current = fetchGithubNetwork(sessionId, true, function (result) {
          if (!alive.current) return
          networkAbort.current = null
          if (result && typeof result === 'object') {
            setNetwork(result)
            publish(undefined, result)
          }
          if (typeof done === 'function') done(result)
        })
      }

      function loadProfile(done) {
        try {
          if (profileAbort.current) profileAbort.current()
        } catch (error) {
          /* ignore */
        }
        profileAbort.current = requestJson(
          withQuery(GITHUB_BASE + '/profile', [{ key: 'session', value: sessionId }]),
          null,
          function (result) {
            if (!alive.current) return
            profileAbort.current = null
            if (result && result.ok === true && result.profile && typeof result.profile === 'object') {
              // The scope verdict travels beside `profile`; keep it so the organisation
              // block can tell "no organisations" from "cannot read organisations".
              setProfile(
                Object.assign({}, result.profile, {
                  canReadOrgs: result.canReadOrgs === true,
                  orgsSource: toText(result.orgsSource)
                })
              )
            } else if (!result || result.ok !== true) setProfile(null)
            if (typeof done === 'function') done(result)
          }
        )
      }

      function loadRepos(done) {
        try {
          if (reposAbort.current) reposAbort.current()
        } catch (error) {
          /* ignore */
        }
        setReposPending(true)
        reposAbort.current = requestJson(
          withQuery(GITHUB_BASE + '/repos', [
            { key: 'q', value: '' },
            { key: 'limit', value: '100' },
            { key: 'session', value: sessionId }
          ]),
          null,
          function (result) {
            if (!alive.current) return
            reposAbort.current = null
            setReposPending(false)
            if (result && result.ok === true && Array.isArray(result.repos)) {
              setRepos(result.repos.slice(0, 100))
              setReposError('')
              if (typeof done === 'function') done()
              return
            }
            setRepos([])
            setReposError(toText(result && result.reason) || 'network')
            if (typeof done === 'function') done()
          }
        )
      }

      function loadContributions(done) {
        try {
          if (contribAbort.current) contribAbort.current()
        } catch (error) {
          /* ignore */
        }
        setContribPending(true)
        contribAbort.current = requestJson(
          withQuery(GITHUB_BASE + '/contributions', [{ key: 'session', value: sessionId }]),
          null,
          function (result) {
            if (!alive.current) return
            contribAbort.current = null
            setContribPending(false)
            if (result && result.ok === true && Array.isArray(result.days)) {
              setContributions(result)
              setContribError('')
            } else {
              setContributions(null)
              setContribError(toText(result && result.reason) || 'network')
            }
            if (typeof done === 'function') done()
          }
        )
      }

      function refreshAll(done) {
        detailCache.current = {}
        try {
          if (refreshSafety.current !== null) clearTimeout(refreshSafety.current)
        } catch (error) {
          /* ignore */
        }
        refreshSafety.current = null
        var pending = 5
        var finish = settleOnce(function () {
          if (refreshSafety.current !== null) {
            try {
              clearTimeout(refreshSafety.current)
            } catch (error) {
              /* ignore */
            }
          }
          refreshSafety.current = null
          abortRepoDetail()
          try {
            if (detailTimer.current !== null) clearTimeout(detailTimer.current)
          } catch (error) {
            /* ignore */
          }
          detailTimer.current = null
          try {
            var detailNode = detailDialog.current
            if (detailNode && typeof detailNode.close === 'function') detailNode.close()
          } catch (error) {
            /* ignore */
          }
          detailDialog.current = null
          if (!alive.current) return
          setLastRefresh(Date.now())
          setRefreshPending(false)
          if (typeof done === 'function') done()
        })
        try {
          refreshSafety.current = setTimeout(function () {
            refreshSafety.current = null
            finish()
          }, 8000)
        } catch (error) {
          refreshSafety.current = null
        }
        function release() {
          pending -= 1
          if (pending === 0) finish()
        }
        loadStatus(withSafety(release))
        loadNetwork(withSafety(release))
        loadProfile(withSafety(release))
        loadRepos(withSafety(release))
        loadContributions(withSafety(release))
      }

      function showNotice(text) {
        var message = toText(text)
        if (!message) return
        setNotice(message)
        try {
          if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
        } catch (error) {
          /* ignore */
        }
        noticeTimer.current = setTimeout(function () {
          noticeTimer.current = null
          if (alive.current) setNotice('')
        }, 2000)
      }

      function attachRepoDialog(node) {
        detailDialog.current = node
        if (!node || typeof node.show !== 'function') return
        if (node.open === true) return
        function attempt(allowRetry) {
          try {
            node.show()
          } catch (error) {
            if (allowRetry && typeof requestAnimationFrame === 'function') {
              try {
                requestAnimationFrame(function () {
                  attempt(false)
                })
                return
              } catch (error2) {
                /* ignore */
              }
            }
            return
          }
          if (node.open !== true && allowRetry && typeof requestAnimationFrame === 'function') {
            try {
              requestAnimationFrame(function () {
                attempt(false)
              })
            } catch (error3) {
              /* ignore */
            }
          }
        }
        attempt(true)
      }

      function abortRepoDetail() {
        try {
          if (detailAbort.current) detailAbort.current()
        } catch (error) {
          /* ignore */
        }
        detailAbort.current = null
      }

      function loadRepoDetail(fullName, force) {
        var name = toText(fullName)
        if (!name) return
        var cached = detailCache.current[name]
        if (!force && cached && Date.now() - cached.at < REPO_DETAIL_CACHE_TTL_MS) {
          setDetailPending(false)
          setDetailError('')
          setDetailData(cached.data)
          return
        }
        abortRepoDetail()
        setDetailPending(true)
        setDetailError('')
        var detailParams = [{ key: 'name', value: name }]
        if (force === true) detailParams.push({ key: 'fresh', value: '1' })
        detailAbort.current = requestJson(
          withQuery(GITHUB_REPO_DETAIL_URL, detailParams),
          null,
          function (result) {
            if (!alive.current) return
            detailAbort.current = null
            setDetailPending(false)
            if (result && result.ok === true && result.repo && typeof result.repo === 'object') {
              detailCache.current[name] = { at: Date.now(), data: result }
              setDetailData(result)
              setDetailError('')
              return
            }
            setDetailData(null)
            setDetailError(toText(result && result.reason) || 'network')
          }
        )
      }

      function openRepoDetail(repo) {
        var fullName = toText(repo && repo.fullName) || toText(repo && repo.name)
        if (!fullName) return
        setDetailName(fullName)
        setDetailClosing(false)
        setDetailBranchesOpen(false)
        setDetailTagsOpen(false)
        setDetailCommitsOpen(true)
        setDetailOpen(true)
        setDetailData(null)
        setDetailError('')
        loadRepoDetail(fullName, false)
      }

      function closeRepoDetail() {
        if (!detailOpen) return
        abortRepoDetail()
        try {
          if (detailTimer.current !== null) clearTimeout(detailTimer.current)
        } catch (error) {
          /* ignore */
        }
        detailTimer.current = null
        if (readReducedMotion()) {
          setDetailOpen(false)
          setDetailClosing(false)
          return
        }
        setDetailClosing(true)
        detailTimer.current = setTimeout(function () {
          detailTimer.current = null
          if (!alive.current) return
          setDetailOpen(false)
          setDetailClosing(false)
        }, 140)
      }

      function copyRepoClone(repo) {
        var url = toText(repo && repo.cloneUrl)
        if (!url) return
        copyClientText(url, function (ok) {
          showNotice(t(ok ? 'githubRepoCopyCloneDone' : 'copyFailed'))
        })
      }

      function openRepoHome(repo) {
        var url = safeHttpUrl(repo && repo.homepage)
        if (!url) return
        if (!openExternalUrl(url)) {
          copyClientText(url, function (ok) {
          showNotice(t(ok ? 'githubLinkCopied' : 'copyFailed'))
        })
        }
      }

      function retryRepoDetail() {
        if (!detailName) return
        loadRepoDetail(detailName, true)
      }

      function openRepo(repo) {
        var url = 'https://github.com/' + toText(repo && repo.fullName)
        if (!openExternalUrl(url)) {
          copyClientText(url, function (ok) {
          showNotice(t(ok ? 'githubLinkCopied' : 'copyFailed'))
        })
        }
      }

      function stopClonePoll() {
        try {
          if (cloneTimer.current !== null) clearTimeout(cloneTimer.current)
        } catch (error) {
          /* ignore */
        }
        cloneTimer.current = null
      }

      function closeCloneJob() {
        stopClonePoll()
        setCloneJob(null)
      }

      function attachCloneDialog(node) {
        cloneDialogRef.current = node
        if (!node || typeof node.show !== 'function' || node.open === true) return
        try {
          node.show()
        } catch (error) {
          /* ignore */
        }
      }

      function pollCloneJob(id) {
        stopClonePoll()
        if (!id) return
        requestJson(
          withQuery(GITHUB_BASE + '/clone/status', [{ key: 'id', value: id }]),
          null,
          function (job) {
            if (!job || job.ok !== true) {
              setCloneJob(function (previous) {
                return Object.assign({}, previous || {}, { state: 'failed', reason: (job && job.reason) || 'clone-failed' })
              })
              return
            }
            setCloneJob(job)
            if (job.state !== 'finished' && job.state !== 'failed') {
              cloneTimer.current = setTimeout(function () {
                cloneTimer.current = null
                pollCloneJob(id)
              }, 600)
            }
          }
        )
      }

      function openClonedWorkspace(path) {
        var target = toText(path)
        if (!target) return
        var services = props.services && props.services.workspaces && props.services.uiWorkspace ? props.services : resolveWorkspaceServices()
        if (!services || typeof services.workspaces.create !== 'function' || !services.uiWorkspace || typeof services.uiWorkspace.openWorkspace !== 'function') return
        Promise.resolve()
          .then(function () {
            return services.workspaces.create({ path: target })
          })
          .then(function (workspace) {
            var id = workspace && (workspace.id || workspace.workspaceId) ? workspace.id || workspace.workspaceId : ''
            if (id) return services.uiWorkspace.openWorkspace(id)
          })
          .catch(function () {})
      }

      function cloneRepo(repo) {
        var fullName = toText(repo && repo.fullName)
        if (!fullName) return
        gitbarRepoCloneStore.start({ repo: fullName, state: 'preparing', percent: 0, stage: 'preparing' })
        var ui = props.services && props.services.uiWorkspace ? props.services.uiWorkspace : resolveUiWorkspace()
        if (!ui || typeof ui.pickDirectory !== 'function') {
          gitbarRepoCloneStore.remove(fullName)
          try {
            openGithubClonePanel(sessionId, fullName)
          } catch (error) {
            /* ignore */
          }
          return
        }
        Promise.resolve()
          .then(function () {
            return ui.pickDirectory()
          })
          .then(
            function (picked) {
              var root = toText(picked).trim()
              if (!root) {
                gitbarRepoCloneStore.remove(fullName)
                return
              }
              var job = { repo: fullName, root: root, state: 'starting', percent: 0, stage: 'starting' }
              gitbarRepoCloneStore.start(job)
              requestJson(
                GITHUB_BASE + '/clone',
                { method: 'POST', body: JSON.stringify({ repo: fullName, root: root, background: true }) },
                function (result) {
                  if (!result || result.ok !== true) {
                    gitbarRepoCloneStore.update(Object.assign({}, job, { state: 'failed', reason: (result && result.reason) || 'clone-failed', percent: 0 }))
                    return
                  }
                  var next = Object.assign({}, job, result)
                  next.repo = fullName
                  gitbarRepoCloneStore.update(next)
                }
              )
            },
            function () {
              gitbarRepoCloneStore.remove(fullName)
            }
          )
      }

      function onQueryChange(value) {
        var next = toText(value)
        setQuery(next)
        try {
          if (searchTimer.current !== null) clearTimeout(searchTimer.current)
        } catch (error) {
          /* ignore */
        }
        searchTimer.current = setTimeout(function () {
          searchTimer.current = null
          if (!alive.current) return
          setAppliedQuery(next.trim().toLowerCase())
        }, 300)
      }

      useEffect(function () {
        if (!detailOpen) return undefined
        function onDetailKeyDown(event) {
          try {
            if (!event || (event.key !== 'Escape' && event.key !== 'Esc')) return
            if (typeof event.preventDefault === 'function') event.preventDefault()
          } catch (error) {
            return
          }
          closeRepoDetail()
        }
        function onDetailPointerDown(event) {
          var node = detailDialog.current
          var target = event && event.target ? event.target : null
          try {
            if (typeof document !== 'undefined' && document && typeof document.querySelector === 'function' && document.querySelector('.gitbar-filebrowser-dialog')) return
          } catch (error) {
            /* ignore */
          }
          try {
            if (node && target && typeof node.contains === 'function' && node.contains(target)) return
          } catch (error) {
            /* ignore */
          }
          closeRepoDetail()
        }
        try {
          if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
            document.addEventListener('keydown', onDetailKeyDown, true)
            document.addEventListener('pointerdown', onDetailPointerDown, true)
          }
        } catch (error) {
          /* ignore */
        }
        return function () {
          try {
            if (typeof document !== 'undefined' && document && typeof document.removeEventListener === 'function') {
              document.removeEventListener('keydown', onDetailKeyDown, true)
              document.removeEventListener('pointerdown', onDetailPointerDown, true)
            }
          } catch (error) {
            /* ignore */
          }
        }
      }, [detailOpen])

      useEffect(function () {
        alive.current = true
        refreshAll()
        try {
          timer.current = setInterval(function () {
            if (!alive.current) return
            try {
              if (typeof document !== 'undefined' && document.hidden === true) return
            } catch (error) {
              /* treat as visible */
            }
            loadStatus()
          }, 60000)
        } catch (error) {
          timer.current = null
        }
        var unsubscribe = gitbarGithubAccountStore.subscribe(function (next) {
          if (!alive.current || !next) return
          if (next.status !== undefined) setStatus(next.status)
          if (next.network !== undefined) setNetwork(next.network)
        })
        var unsubscribeClone = gitbarRepoCloneStore.subscribe(function (jobs) {
          if (!alive.current) return
          setCloneJobs(jobs)
        })
        setCloneJobs(gitbarRepoCloneStore.list())
        return function () {
          alive.current = false
          try {
            if (statusAbort.current) statusAbort.current()
          } catch (error) {
            /* ignore */
          }
          statusAbort.current = null
          try {
            if (networkAbort.current) networkAbort.current()
          } catch (error) {
            /* ignore */
          }
          networkAbort.current = null
          try {
            if (profileAbort.current) profileAbort.current()
          } catch (error) {
            /* ignore */
          }
          profileAbort.current = null
          try {
            if (reposAbort.current) reposAbort.current()
          } catch (error) {
            /* ignore */
          }
          reposAbort.current = null
          try {
            if (contribAbort.current) contribAbort.current()
          } catch (error) {
            /* ignore */
          }
          contribAbort.current = null
          try {
            if (timer.current !== null) clearInterval(timer.current)
          } catch (error) {
            /* ignore */
          }
          timer.current = null
          try {
            if (searchTimer.current !== null) clearTimeout(searchTimer.current)
          } catch (error) {
            /* ignore */
          }
          searchTimer.current = null
          try {
            if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
          } catch (error) {
            /* ignore */
          }
          noticeTimer.current = null
          try {
            if (refreshSafety.current !== null) clearTimeout(refreshSafety.current)
          } catch (error) {
            /* ignore */
          }
          refreshSafety.current = null
          try {
            stopClonePoll()
          } catch (error) {
            /* ignore */
          }
          try {
            unsubscribe()
          } catch (error) {
            /* ignore */
          }
        }
      }, [sessionId])

      var signedIn = status && status.ok === true && status.signedIn === true
      // Local filter pipeline: auth filter + query + sort (never refetches).
      var filtered = repos.filter(function (repo) {
        if (!repo) return false
        if (repoFilter === 'public' && repo.private === true) return false
        if (repoFilter === 'private' && repo.private !== true) return false
        if (repoFilter === 'archived' && repo.archived !== true) return false
        if (!appliedQuery) return true
        var haystack = (toText(repo.fullName) + ' ' + toText(repo.name) + ' ' + toText(repo.description)).toLowerCase()
        return haystack.indexOf(appliedQuery) >= 0
      })
      if (repoSort === 'name') {
        filtered = filtered.slice().sort(function (a, b) {
          return toText(a && a.name).toLowerCase() < toText(b && b.name).toLowerCase() ? -1 : toText(a && a.name).toLowerCase() > toText(b && b.name).toLowerCase() ? 1 : 0
        })
      } else if (repoSort === 'stars') {
        filtered = filtered.slice().sort(function (a, b) {
          return (toNumber(b && b.stars) || 0) - (toNumber(a && a.stars) || 0)
        })
      } else {
        filtered = filtered.slice().sort(function (a, b) {
          var at = toNumber(a && a.pushedAt)
          if (at === null) at = toNumber(a && a.updatedAt) || 0
          var bt = toNumber(b && b.pushedAt)
          if (bt === null) bt = toNumber(b && b.updatedAt) || 0
          return bt - at
        })
      }
      var totalCount = toNumber(profile && profile.publicRepos) !== null || toNumber(profile && profile.privateRepos) !== null
        ? (toNumber(profile && profile.publicRepos) || 0) + (toNumber(profile && profile.privateRepos) || 0)
        : repos.length
      var publicCount = toNumber(profile && profile.publicRepos)
      if (publicCount === null) publicCount = repos.filter(function (repo) { return repo && repo.private !== true }).length
      var privateCount = toNumber(profile && profile.privateRepos)
      if (privateCount === null) privateCount = repos.filter(function (repo) { return repo && repo.private === true }).length
      var statsText = toText(t('githubReposCount'))
        .replace('{total}', String(totalCount))
        .replace('{public}', String(publicCount))
        .replace('{private}', String(privateCount))
      // Top languages over the current filtered + sorted list (top 3).
      var languageCounts = {}
      var languageOrder = []
      filtered.forEach(function (repo) {
        var language = toText(repo && repo.language)
        if (!language) return
        if (!Object.prototype.hasOwnProperty.call(languageCounts, language)) {
          languageCounts[language] = 0
          languageOrder.push(language)
        }
        languageCounts[language] += 1
      })
      languageOrder.sort(function (a, b) {
        return languageCounts[b] - languageCounts[a]
      })
      var topLanguages = languageOrder.slice(0, 3).map(function (language) {
        return language + ' ×' + String(languageCounts[language])
      }).join(' · ')
      var topLanguagesText = topLanguages ? toText(t('githubTopLanguages')).replace('{list}', topLanguages) : ''

      var rows = []
      if (reposPending && repos.length === 0) {
        rows.push(h('div', { className: 'gitbar-github-repos-state', key: 'loading' }, t('loading')))
      } else if (reposError === 'not-signed-in') {
        rows.push(h('div', { className: 'gitbar-github-repos-state', key: 'signed-out' }, t('githubReposSignIn')))
      } else if (reposError) {
        rows.push(h('div', { className: 'gitbar-github-repos-state gitbar-github-repos-error', key: 'error', role: 'alert' }, githubLoadErrorText(t, reposError, 'githubNetworkFailed')))
      } else if (repos.length === 0) {
        rows.push(h('div', { className: 'gitbar-github-repos-state', key: 'empty' }, t('githubReposEmpty')))
      } else if (filtered.length === 0) {
        rows.push(h('div', { className: 'gitbar-github-repos-state', key: 'no-match' }, appliedQuery ? t('githubCloneReposNoMatch') : t('githubNoMatchFilter')))
      } else {
        filtered.forEach(function (repo, index) {
          var fullName = toText(repo && repo.fullName) || toText(repo && repo.name)
          var language = toText(repo && repo.language)
          var pushedAt = toNumber(repo && repo.pushedAt)
          if (pushedAt === null) pushedAt = toNumber(repo && repo.updatedAt)
          var topics = Array.isArray(repo && repo.topics) ? repo.topics.slice(0, 3) : []
          var rowJob = null
          try {
            for (var jobIndex = 0; jobIndex < cloneJobs.length; jobIndex += 1) {
              if (toText(cloneJobs[jobIndex] && cloneJobs[jobIndex].repo) === fullName) rowJob = cloneJobs[jobIndex]
            }
          } catch (error) {
            rowJob = null
          }
          var rowJobPercent = 0
          var rowJobText = ''
          if (rowJob) {
            var rowPct = toNumber(rowJob.percent)
            rowJobPercent = rowPct === null ? 0 : Math.max(0, Math.min(100, rowPct))
            if (rowJob.state === 'finished' || rowJob.state === 'done') rowJobText = t('githubCloneProgressDone')
            else if (rowJob.state === 'failed') rowJobText = toText(t('githubCloneProgressFailed')).replace('{detail}', toText(rowJob.reason) || 'error')
            else rowJobText = (rowJob.state === 'preparing' ? t('githubCloneProgressPreparing') : t('githubCloneProgressRunning')) + ' · ' + String(rowJobPercent) + '%'
          }
          rows.push(
            h(
              'div',
              {
                className: 'gitbar-github-repo-row gitbar-github-repo-row-clickable',
                key: 'repo-' + index + '-' + fullName,
                role: 'button',
                tabIndex: 0,
                title: toText(t('githubRepoOpenInBrowser')) + ' · ' + fullName,
                'aria-label': toText(t('githubRepoOpenInBrowser')) + ' · ' + fullName,
                onClick: function () {
                  openRepo(repo)
                },
                onKeyDown: function (event) {
                  try {
                    if (!event) return
                    if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar' && event.keyCode !== 13 && event.keyCode !== 32) return
                    if (typeof event.preventDefault === 'function') event.preventDefault()
                  } catch (error) {
                    return
                  }
                  openRepo(repo)
                }
              },
              h(
                'div',
                { className: 'gitbar-github-repo-main' },
                h(
                  'div',
                  { className: 'gitbar-github-repo-name', title: fullName },
                  toText(repo && repo.name) || fullName,
                  repo && repo.private === true
                    ? h('span', { className: 'gitbar-github-repo-badge' }, t('githubPrivateBadge'))
                    : h('span', { className: 'gitbar-github-repo-badge gitbar-github-repo-badge-public' }, t('githubPublicBadge')),
                  repo && repo.archived === true ? h('span', { className: 'gitbar-github-repo-badge' }, t('githubArchivedBadge')) : null,
                  repo && repo.fork === true ? h('span', { className: 'gitbar-github-repo-badge' }, t('githubForkBadge')) : null,
                ),
                toText(repo && repo.description)
                  ? h('div', { className: 'gitbar-github-repo-desc', title: toText(repo.description) }, toText(repo.description))
                  : null,
                h(
                  'div',
                  { className: 'gitbar-github-repo-meta' },
                  h('span', { key: 'stars' }, toText(t('githubRepoStars')).replace('{n}', String(toNumber(repo && repo.stars) || 0))),
                  h('span', { key: 'forks' }, toText(t('githubRepoForks')).replace('{n}', String(toNumber(repo && repo.forks) || 0))),
                  pushedAt !== null ? h('span', { key: 'pushed' }, toText(t('githubRepoPushed')).replace('{when}', formatAgoText(t, pushedAt, Date.now()))) : null
                ),
                topics.length > 0
                  ? h('div', { className: 'gitbar-github-repo-topics' }, topics.map(function (topic) {
                    return h('span', { className: 'gitbar-github-chip', key: 'topic-' + toText(topic) }, toText(topic))
                  }))
                  : null,
                rowJob
                  ? h(
                    'div',
                    { className: 'gitbar-repo-clone', key: 'clone-progress' },
                    h('div', { className: 'gitbar-repo-clone-bar' }, h('span', { style: { width: rowJobPercent + '%' } })),
                    h('div', { className: 'gitbar-repo-clone-text' }, rowJobText)
                  )
                  : null
              ),
              h(
                'div',
                { className: 'gitbar-github-repo-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-btn',
                    onClick: function (event) {
                      if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                      cloneRepo(repo)
                    }
                  },
                  t('githubRepoClone')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-btn',
                    title: t('githubRepoDetailOpen'),
                    onClick: function (event) {
                      if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                      openRepoDetail(repo)
                    }
                  },
                  t('githubRepoDetailOpen')
                )
              ),
              h('span', { className: 'gitbar-github-repo-chevron', 'aria-hidden': 'true' }, '›')
            )
          )
        })
        if (repos.length >= 100) {
          rows.push(h('div', { className: 'gitbar-github-repos-state', key: 'more' }, t('githubReposMore')))
        }
      }

      var contribPane = null
      if (contribPending && !contributions) {
        contribPane = h('div', { className: 'gitbar-contrib', key: 'contrib-loading' }, h('div', { className: 'gitbar-contrib-skeleton' }))
      } else if (contribError === 'not-signed-in') {
        contribPane = h('div', { className: 'gitbar-contrib-empty', key: 'contrib-signin' }, t('githubContribSignIn'))
      } else if (contribError) {
        contribPane = h('div', { className: 'gitbar-contrib', key: 'contrib-error' },
          h('span', { className: 'gitbar-contrib-empty' }, githubLoadErrorText(t, contribError, 'githubContribLoadFail')),
          h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', onClick: function () { loadContributions() } }, t('githubRefresh'))
        )
      } else if (!contributions || !Array.isArray(contributions.days) || contributions.days.length === 0) {
        contribPane = h('div', { className: 'gitbar-contrib-empty', key: 'contrib-empty' }, t('githubContribEmpty'))
      } else {
        var contribDays = contributions.days.slice().sort(function (a, b) { return toText(a && a.date) < toText(b && b.date) ? -1 : toText(a && a.date) > toText(b && b.date) ? 1 : 0 })
        var firstDate = new Date(toText(contribDays[0] && contribDays[0].date) + 'T00:00:00')
        var leading = isNaN(firstDate.getTime()) ? 0 : firstDate.getDay()
        var padded = []
        for (var padIndex = 0; padIndex < leading; padIndex += 1) padded.push(null)
        Array.prototype.push.apply(padded, contribDays.map(function (day) {
          var count = toNumber(day && day.count)
          var level = toNumber(day && day.level)
          if (level === null) level = 0
          if (level < 0) level = 0
          if (level > 4) level = 4
          return { date: toText(day && day.date), count: count === null ? 0 : count, level: level }
        }))
        var weeks = []
        for (var weekIndex = 0; weekIndex < padded.length; weekIndex += 7) weeks.push(padded.slice(weekIndex, weekIndex + 7))
        var monthRow = []
        var lastMonth = ''
        weeks.forEach(function (week, colIndex) {
          var label = ''
          for (var dayIndex = 0; dayIndex < week.length; dayIndex += 1) {
            var cell = week[dayIndex]
            if (cell && cell.date) {
              var monthText = cell.date.slice(5, 7)
              if (monthText !== lastMonth) {
                label = monthText
                lastMonth = monthText
              }
              break
            }
          }
          monthRow.push(h('span', { className: 'gitbar-contrib-month', key: 'month-' + colIndex }, label))
        })
        var weekCols = weeks.map(function (week, colIndex) {
          return h('div', { className: 'gitbar-contrib-week', key: 'week-' + colIndex },
            week.map(function (cell, dayIndex) {
              if (!cell) return h('div', { className: 'gitbar-contrib-cell gitbar-contrib-cell-empty', key: 'cell-' + colIndex + '-' + dayIndex })
              return h('div', {
                className: 'gitbar-contrib-cell gitbar-contrib-cell-l' + cell.level,
                key: 'cell-' + colIndex + '-' + dayIndex,
                title: String(cell.count) + ' 次贡献 · ' + cell.date
              })
            })
          )
        })
        var legendCells = [0, 1, 2, 3, 4].map(function (level) {
          return h('span', { className: 'gitbar-contrib-cell gitbar-contrib-cell-l' + level, key: 'legend-' + level })
        })
        var dayLabels = ['', 'Mon', '', 'Wed', '', 'Fri', ''].map(function (label, dayIndex) {
          return h('span', { className: 'gitbar-contrib-daylabel', key: 'day-' + dayIndex }, label)
        })
        contribPane = h('div', { className: 'gitbar-contrib' },
          h('div', { className: 'gitbar-contrib-head' },
            h('span', { className: 'gitbar-contrib-title' }, toText(t('githubContribTitle')).replace('{n}', String(toNumber(contributions.total) || 0))),
            h('div', { className: 'gitbar-contrib-legend' },
              h('span', null, t('githubContribLess')),
              legendCells,
              h('span', null, t('githubContribMore'))
            )
          ),
          h('div', { className: 'gitbar-contrib-scroll' },
            h('div', { className: 'gitbar-contrib-grid' },
              h('div', { className: 'gitbar-contrib-daylabels' }, dayLabels),
              h('div', { className: 'gitbar-contrib-weeks' },
                h('div', { className: 'gitbar-contrib-monthrow' }, monthRow),
                h('div', { className: 'gitbar-contrib-weekcols' }, weekCols)
              )
            )
          )
        )
      }

      var lastRefreshText = toText(t('githubLastRefresh')).replace('{when}', lastRefresh ? formatAgoText(t, lastRefresh, Date.now()) : t('githubAgoJustNow'))

      function filterChip(key, label) {
        return h(
          'button',
          {
            type: 'button',
            key: 'filter-' + key,
            className: 'gitbar-github-chip gitbar-github-filter' + (repoFilter === key ? ' gitbar-github-filter-on' : ''),
            'aria-pressed': repoFilter === key ? 'true' : 'false',
            onClick: function () {
              setRepoFilter(key)
            }
          },
          label
        )
      }

      // Newest pushedAt across the repo list (shown in the account details row).
      var latestPushedAt = null
      repos.forEach(function (repo) {
        var pushed = toNumber(repo && repo.pushedAt)
        if (pushed === null) pushed = toNumber(repo && repo.updatedAt)
        if (pushed !== null && (latestPushedAt === null || pushed > latestPushedAt)) latestPushedAt = pushed
      })

      var repoDetailBody = []
      if (detailPending && !detailData) {
        repoDetailBody.push(h('div', { className: 'gitbar-repo-state', key: 'loading' }, t('githubRepoDetailLoading')))
      } else if (detailError) {
        var detailErrorText = detailError === 'not-signed-in'
          ? t('githubReposSignIn')
          : detailError === 'not-found'
            ? t('githubRepoNotFound')
            : detailError === 'bad-repo'
              ? t('githubRepoBadName')
              : detailError === 'rate-limit'
                ? t('githubRateLimited')
                : detailError === 'forbidden'
                  ? t('githubForbidden')
                  : detailError === 'bad-credentials'
                    ? t('githubBadCredentials')
                    : detailError === 'network'
                      ? t('githubNetworkFailed')
                      : t('githubRepoDetailError')
        repoDetailBody.push(
          h('div', { className: 'gitbar-repo-state gitbar-repo-error', key: 'error', role: 'alert' },
            h('span', null, detailErrorText),
            h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', onClick: retryRepoDetail }, t('githubRepoDetailRetry'))
          )
        )
      } else if (detailData && detailData.repo) {
        var detailRepo = detailData.repo
        var repoChips = []
        repoChips.push(h('span', { className: 'gitbar-github-chip', key: 'vis' }, detailRepo.private === true ? t('githubPrivateBadge') : t('githubPublicBadge')))
        if (detailRepo.archived === true) repoChips.push(h('span', { className: 'gitbar-github-chip', key: 'archived' }, t('githubArchivedBadge')))
        if (detailRepo.fork === true) repoChips.push(h('span', { className: 'gitbar-github-chip', key: 'fork' }, t('githubForkBadge')))
        if (toText(detailRepo.defaultBranch)) repoChips.push(h('span', { className: 'gitbar-github-chip', key: 'branch' }, toText(t('githubRepoDefaultBranch')).replace('{branch}', toText(detailRepo.defaultBranch))))
        repoChips.push(h('span', { className: 'gitbar-github-chip', key: 'stars' }, toText(t('githubRepoStars')).replace('{n}', String(toNumber(detailRepo.stars) || 0))))
        repoChips.push(h('span', { className: 'gitbar-github-chip', key: 'forks' }, toText(t('githubRepoForks')).replace('{n}', String(toNumber(detailRepo.forks) || 0))))
        repoChips.push(h('span', { className: 'gitbar-github-chip', key: 'issues' }, toText(t('githubRepoStatIssues')).replace('{n}', String(toNumber(detailRepo.openIssues) || 0))))
        repoChips.push(h('span', { className: 'gitbar-github-chip', key: 'size' }, toText(t('githubRepoStatSize')).replace('{n}', String(toNumber(detailRepo.sizeKb) || 0))))
        if (toText(detailRepo.license)) repoChips.push(h('span', { className: 'gitbar-github-chip', key: 'license' }, toText(detailRepo.license)))
        repoDetailBody.push(h('div', { className: 'gitbar-repo-chips', key: 'chips' }, repoChips))
        var detailTopics = Array.isArray(detailRepo.topics) ? detailRepo.topics.slice(0, 8) : []
        if (detailTopics.length > 0) {
          repoDetailBody.push(h('div', { className: 'gitbar-repo-chips', key: 'topics' }, detailTopics.map(function (topic) {
            return h('span', { className: 'gitbar-github-chip', key: 'topic-' + toText(topic) }, toText(topic))
          })))
        }
        function openRefUrl(url) {
          var href = safeHttpUrl(url)
          if (!href) return
          if (!openExternalUrl(href)) {
            copyClientText(href, function (ok) {
            showNotice(t(ok ? 'githubLinkCopied' : 'copyFailed'))
          })
          }
        }

        var detailBranches = Array.isArray(detailData.branches) ? detailData.branches.slice(0, 30) : []
        if (detailBranches.length > 0) {
          var branchVisible = detailBranchesOpen ? detailBranches : detailBranches.slice(0, 6)
          var branchChips = branchVisible.map(function (branch) {
            var branchName = toText(branch && branch.name)
            var isDefault = branchName === toText(detailRepo.defaultBranch)
            return h('button', {
              type: 'button',
              className: 'gitbar-github-chip gitbar-repo-ref',
              key: 'branch-' + branchName,
              title: toText(branch && branch.sha),
              onClick: function (event) {
                if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                openRefUrl('https://github.com/' + toText(detailRepo.fullName) + '/tree/' + encodeURIComponent(branchName))
              }
            }, branchName, isDefault ? h('span', { className: 'gitbar-repo-ref-default' }, t('githubRepoDefaultBranchBadge')) : null)
          })
          if (!detailBranchesOpen && detailBranches.length > 6) branchChips.push(h('span', { className: 'gitbar-github-chip', key: 'branch-more' }, toText(t('githubRepoMore')).replace('{n}', String(detailBranches.length - 6))))
          repoDetailBody.push(
            h('div', { className: 'gitbar-repo-refgroup', key: 'branches' },
              h('button', {
                type: 'button',
                className: 'gitbar-repo-refgroup-head',
                'aria-expanded': detailBranchesOpen ? 'true' : 'false',
                onClick: function () { setDetailBranchesOpen(!detailBranchesOpen) }
              },
                h('span', { className: 'gitbar-repo-refgroup-title' }, toText(t('githubRepoBranches')).replace('{n}', String(detailBranches.length))),
                h('span', { className: 'gitbar-repo-refgroup-hint' }, detailBranchesOpen ? t('githubRepoCollapse') : t('githubRepoExpand')),
                h('span', { className: 'gitbar-repo-refgroup-caret', 'aria-hidden': 'true' }, detailBranchesOpen ? '▾' : '▸')
              ),
              h('div', { className: 'gitbar-repo-chips' }, branchChips)
            )
          )
        }
        var detailTags = Array.isArray(detailData.tags) ? detailData.tags.slice(0, 30) : []
        if (detailTags.length > 0) {
          var tagVisible = detailTagsOpen ? detailTags : detailTags.slice(0, 6)
          var tagChips = tagVisible.map(function (tag) {
            var tagName = toText(tag && tag.name)
            return h('button', {
              type: 'button',
              className: 'gitbar-github-chip gitbar-repo-ref',
              key: 'tag-' + tagName,
              title: toText(tag && tag.sha),
              onClick: function (event) {
                if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                openRefUrl('https://github.com/' + toText(detailRepo.fullName) + '/releases/tag/' + encodeURIComponent(tagName))
              }
            }, tagName)
          })
          if (!detailTagsOpen && detailTags.length > 6) tagChips.push(h('span', { className: 'gitbar-github-chip', key: 'tag-more' }, toText(t('githubRepoMore')).replace('{n}', String(detailTags.length - 6))))
          repoDetailBody.push(
            h('div', { className: 'gitbar-repo-refgroup', key: 'tags' },
              h('button', {
                type: 'button',
                className: 'gitbar-repo-refgroup-head',
                'aria-expanded': detailTagsOpen ? 'true' : 'false',
                onClick: function () { setDetailTagsOpen(!detailTagsOpen) }
              },
                h('span', { className: 'gitbar-repo-refgroup-title' }, toText(t('githubRepoTags')).replace('{n}', String(detailTags.length))),
                h('span', { className: 'gitbar-repo-refgroup-hint' }, detailTagsOpen ? t('githubRepoCollapse') : t('githubRepoExpand')),
                h('span', { className: 'gitbar-repo-refgroup-caret', 'aria-hidden': 'true' }, detailTagsOpen ? '▾' : '▸')
              ),
              h('div', { className: 'gitbar-repo-chips' }, tagChips)
            )
          )
        }
        var detailActions = [
          h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', key: 'clone', onClick: function () { cloneRepo(detailRepo) } }, t('githubRepoClone')),
          h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', key: 'open', onClick: function () { openRepo(detailRepo) } }, t('githubRepoOpen')),
          h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', key: 'copy', onClick: function () { copyRepoClone(detailRepo) } }, t('githubRepoCopyClone'))
        ]
        if (toText(detailRepo.homepage)) detailActions.push(h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', key: 'site', onClick: function () { openRepoHome(detailRepo) } }, t('githubRepoOpenSite')))
        repoDetailBody.push(h('div', { className: 'gitbar-repo-actions', key: 'actions' }, detailActions))

        repoDetailBody.push(
          h(RepoPullsSection, {
            key: 'pulls-' + (toText(detailRepo.fullName) || detailName),
            t: t,
            repoName: toText(detailRepo.fullName) || detailName,
            branches: Array.isArray(detailData.branches) ? detailData.branches : [],
            defaultBranch: toText(detailRepo.defaultBranch),
            onRefreshRepo: function () {
              if (detailName) loadRepoDetail(detailName, true)
            }
          })
        )
        repoDetailBody.push(
          h(RepoIssuesSection, {
            key: 'issues-' + (toText(detailRepo.fullName) || detailName),
            t: t,
            repoName: toText(detailRepo.fullName) || detailName
          })
        )
        repoDetailBody.push(
          h(RepoActionsSection, {
            key: 'actions-' + (toText(detailRepo.fullName) || detailName),
            t: t,
            repoName: toText(detailRepo.fullName) || detailName
          })
        )
        repoDetailBody.push(
          h(RepoReleasesSection, {
            key: 'releases-' + (toText(detailRepo.fullName) || detailName),
            t: t,
            repoName: toText(detailRepo.fullName) || detailName
          })
        )

        var detailCommits = Array.isArray(detailData.commits) ? detailData.commits.slice(0, 6) : []
        if (detailCommits.length > 0) {
          repoDetailBody.push(
            h('div', { className: 'gitbar-repo-section', key: 'commits' },
              h('button', {
                type: 'button',
                className: 'gitbar-repo-section-toggle',
                'aria-expanded': detailCommitsOpen ? 'true' : 'false',
                onClick: function () { setDetailCommitsOpen(!detailCommitsOpen) }
              },
                h('span', { className: 'gitbar-repo-section-title' }, toText(t('githubRepoCommitTitle')) + ' (' + String(detailCommits.length) + ')'),
                h('span', { className: 'gitbar-repo-section-caret', 'aria-hidden': 'true' }, detailCommitsOpen ? '▾' : '▸')
              ),
              h('div', { className: 'gitbar-repo-commits-body' + (detailCommitsOpen ? ' gitbar-repo-commits-open' : '') },
              detailCommits.map(function (commit, commitIndex) {
                return h('button', {
                  type: 'button',
                  className: 'gitbar-repo-commit',
                  key: 'commit-' + commitIndex + '-' + toText(commit && commit.sha),
                  title: toText(commit && commit.message),
                  onClick: function () {
                    var url = safeHttpUrl(commit && commit.htmlUrl)
                    if (!url) return
                    if (!openExternalUrl(url)) {
                      copyClientText(url, function (ok) {
                      showNotice(t(ok ? 'githubLinkCopied' : 'copyFailed'))
                    })
                    }
                  }
                },
                  h('span', { className: 'gitbar-repo-commit-sha' }, toText(commit && commit.shortSha)),
                  h('span', { className: 'gitbar-repo-commit-msg' }, toText(commit && commit.message)),
                  h('span', { className: 'gitbar-repo-commit-meta' }, toText(commit && commit.author)),
                  h('span', { className: 'gitbar-repo-commit-meta' }, formatAgoText(t, commit && commit.date, Date.now()))
                )
              })
              )
            )
          )
        }
        var readme = detailData.readme && typeof detailData.readme === 'object' ? detailData.readme : null
        repoDetailBody.push(
          h('div', { className: 'gitbar-repo-section', key: 'readme' },
            h('span', { className: 'gitbar-repo-section-title' }, t('githubRepoReadmeTitle')),
            readme && toText(readme.text)
              ? h('div', null,
                h('div', { className: 'gitbar-md-wrap' }, renderGithubMarkdown(readme.text)),
                readme.truncated === true ? h('span', { className: 'gitbar-repo-hint' }, t('githubRepoReadmeTruncated')) : null
              )
              : h('span', { className: 'gitbar-repo-hint' }, t('githubRepoNoReadme'))
          )
        )
      }

      var clonePercent = 0
      var cloneStateText = ''
      var cloneTarget = ''
      if (cloneJob) {
        var clonePct = toNumber(cloneJob.percent)
        clonePercent = clonePct === null ? 0 : Math.max(0, Math.min(100, clonePct))
        cloneTarget = toText(cloneJob.root) + (toText(cloneJob.folder) ? '\\' + toText(cloneJob.folder) : '')
        if (cloneJob.state === 'finished') cloneStateText = t('githubCloneProgressDone')
        else if (cloneJob.state === 'failed') cloneStateText = toText(t('githubCloneProgressFailed')).replace('{detail}', toText(cloneJob.reason) || 'error')
        else cloneStateText = toText(cloneJob.stage) || t('githubCloneProgressRunning')
      }

      return h(
        'div',
        { className: 'gitbar-github-page' },
        h('style', { key: 'gitbar-page-style' }, CSS),
        h('div', { className: 'gitbar-github-lastrefresh', key: 'last-refresh' }, lastRefreshText),
        h(
          'div',
          { className: 'gitbar-github-page-stack' },
          h(
            'div',
            { className: 'gitbar-github-card', key: 'account-card' },
            h(GitHubSection, {
              t: t,
              sessionId: sessionId,
              status: status,
              network: network,
              pageMode: true,
              avatarSize: 56,
              profile: profile,
              latestPushedAt: latestPushedAt,
              onStatus: function (result) {
                if (result && typeof result === 'object' && result.ok === true && Array.isArray(result.scopes) && typeof result.signedIn === 'boolean') {
                  setStatus(result)
                  publish(result, undefined)
                  // A fresh grant (re-authorisation) changes scopes, so the profile's
                  // `canReadOrgs` and the organisation list have to be re-read.
                  loadProfile()
                  return
                }
                refreshAll()
              },
              onReload: function (done) {
                refreshAll(done)
              },
              onNetworkReload: function (done) {
                loadNetwork(done)
              },
              onFlash: function (text) {
                showNotice(text)
              }
            })
          ),
          h(
            'div',
            { className: 'gitbar-github-card', key: 'contrib-card' },
            contribPane
          ),
          h(
            'div',
            { className: 'gitbar-github-card gitbar-github-repos-card', key: 'repos-card' },
            h(
              'div',
              { className: 'gitbar-github-repos-head', key: 'repos-head' },
              h('span', { className: 'gitbar-github-repos-title' }, t('githubMyRepos')),
              h('span', { className: 'gitbar-github-repos-stats', title: statsText }, statsText),
              h('span', { className: 'gitbar-spacer' }),
              h(
                'select',
                {
                  className: 'gitbar-github-sort',
                  value: repoSort,
                  'aria-label': t('githubSortPushed'),
                  onChange: function (event) {
                    setRepoSort(toText(event && event.target ? event.target.value : 'pushed') || 'pushed')
                  }
                },
                h('option', { value: 'pushed' }, t('githubSortPushed')),
                h('option', { value: 'name' }, t('githubSortName')),
                h('option', { value: 'stars' }, t('githubSortStars'))
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn gitbar-github-btn',
                  disabled: refreshPending,
                  onClick: function () {
                    if (refreshPending) return
                    setRefreshPending(true)
                    refreshAll(function () {
                      showNotice(t('githubRefreshed'))
                    })
                  }
                },
                refreshPending ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                refreshPending ? t('githubRefreshPending') : t('githubRefresh')
              )
            ),
            h(
              'div',
              { className: 'gitbar-github-repos-filters', key: 'repos-filters' },
              filterChip('all', t('githubFilterAll')),
              filterChip('public', t('githubFilterPublic')),
              filterChip('private', t('githubFilterPrivate')),
              filterChip('archived', t('githubFilterArchived'))
            ),
            h(
              'div',
              { className: 'gitbar-github-repos-search', key: 'repos-search' },
              h('input', {
                type: 'text',
                className: 'gitbar-github-input',
                value: query,
                placeholder: t('githubMyRepos'),
                'aria-label': t('githubMyRepos'),
                autoComplete: 'off',
                spellCheck: false,
                onChange: function (event) {
                  onQueryChange(event && event.target ? event.target.value : '')
                }
              })
            ),
            notice ? h('div', { className: 'gitbar-github-repos-state', key: 'notice', role: 'status' }, notice) : null,
            h('div', { className: 'gitbar-github-repos-list', key: 'repos-list' }, rows)
          )
        ),
        cloneJob
          ? h(
            'dialog',
            {
              ref: attachCloneDialog,
              className: 'gitbar-gp-dialog gitbar-clone-progress-dialog',
              style: {
                position: 'fixed',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%,-50%)',
                margin: 0,
                padding: 0,
                border: 0,
                background: 'transparent',
                maxWidth: 'none',
                maxHeight: 'none',
                width: 'min(460px, calc(100vw - 32px))',
                pointerEvents: 'auto',
                zIndex: 2147483647
              },
              'aria-label': t('githubCloneProgressTitle').replace('{repo}', toText(cloneJob.repo)),
              onCancel: function (event) {
                try {
                  if (event && typeof event.preventDefault === 'function') event.preventDefault()
                } catch (error) {
                  /* ignore */
                }
                closeCloneJob()
              }
            },
            h('style', { key: 'gitbar-clone-progress-style' }, CSS),
            h(
              'div',
              { className: 'gitbar-panel gitbar-clone-progress' },
              h('div', { className: 'gitbar-clone-progress-title' }, t('githubCloneProgressTitle').replace('{repo}', toText(cloneJob.repo))),
              h('div', { className: 'gitbar-clone-progress-path', title: cloneTarget }, cloneTarget),
              h('div', { className: 'gitbar-clone-progress-bar' }, h('span', { style: { width: clonePercent + '%' } })),
              h('div', { className: 'gitbar-clone-progress-meta' }, cloneStateText + ' · ' + String(clonePercent) + '%'),
              h(
                'div',
                { className: 'gitbar-clone-progress-actions' },
                cloneJob.state === 'finished'
                  ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      onClick: function () {
                        openClonedWorkspace(cloneJob.path || cloneTarget)
                        closeCloneJob()
                      }
                    },
                    t('githubCloneProgressOpen')
                  )
                  : null,
                h('button', { type: 'button', className: 'gitbar-btn', onClick: closeCloneJob }, t('close'))
              )
            )
          )
          : null,
        detailOpen
          ? h(
            'dialog',
            {
              ref: attachRepoDialog,
              className: 'gitbar-gp-dialog gitbar-repo-dialog',
              style: {
                position: 'fixed',
                inset: 'auto',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%,-50%)',
                margin: 0,
                padding: 0,
                border: 0,
                background: 'transparent',
                maxWidth: 'none',
                maxHeight: 'none',
                width: 'min(640px, calc(100vw - 32px))',
                height: 'auto',
                overflow: 'visible',
                boxSizing: 'border-box',
                display: fileBrowser ? 'none' : 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'auto',
                zIndex: 2147483647
              },
              'aria-label': detailName || t('githubRepoDetailLoading'),
              onKeyDown: function (event) {
                try {
                  if (!event || (event.key !== 'Escape' && event.key !== 'Esc')) return
                  if (typeof event.preventDefault === 'function') event.preventDefault()
                } catch (error) {
                  return
                }
                closeRepoDetail()
              },
              onClose: function () {
                if (detailOpen && !detailClosing) closeRepoDetail()
              }
            },
            h('style', { key: 'gitbar-repo-dialog-style' }, CSS),
            h(
              'div',
              { className: 'gitbar-panel gitbar-repo-card' + (detailClosing ? ' gitbar-repo-card-closing' : '') },
              h(
                'div',
                { className: 'gitbar-repo-head' },
                h(
                  'div',
                  { className: 'gitbar-repo-heading' },
                  h('span', { className: 'gitbar-repo-title' }, detailName),
                  detailData && detailData.repo && toText(detailData.repo.description)
                    ? h('span', { className: 'gitbar-repo-subtitle', title: toText(detailData.repo.description) }, toText(detailData.repo.description))
                    : null
                ),
                detailData && detailData.repo
                  ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      onClick: function () {
                        setFileBrowser({
                          kind: 'github',
                          repo: toText(detailData.repo.fullName) || detailName,
                          ref: toText(detailData.repo.defaultBranch)
                        })
                      }
                    },
                    t('githubBrowseFiles')
                  )
                  : null,
                h(
                  'button',
                  { type: 'button', className: 'gitbar-btn', title: t('close'), 'aria-label': t('close'), onClick: closeRepoDetail },
                  '×'
                )
              ),
              h('div', { className: 'gitbar-repo-body' }, repoDetailBody)
            )
          )
          : null,
        fileBrowser
          ? h(RepoFileBrowser, {
            key: 'github-file-browser-' + toText(fileBrowser.repo),
            kind: 'github',
            repo: toText(fileBrowser.repo),
            refName: toText(fileBrowser.ref),
            t: t,
            onClose: function () {
              setFileBrowser(null)
            }
          })
          : null
      )
    }

    // Pure position helper for the anchored avatar panel (unit-testable).
    function computeGithubPanelPosition(anchorRect, viewportWidth, viewportHeight, panelWidth, panelHeight) {
      var winW = toNumber(viewportWidth) || 0
      var winH = toNumber(viewportHeight) || 0
      var width = toNumber(panelWidth) || 360
      var height = toNumber(panelHeight) || 0
      var left = 8
      var top = 8
      var placement = 'below'
      try {
        var rect = anchorRect && typeof anchorRect === 'object' ? anchorRect : null
        var rectLeft = rect ? toNumber(rect.left) || 0 : 8
        var rectWidth = rect ? toNumber(rect.width) || 0 : 0
        var rectRight = rect && toNumber(rect.right) !== null ? toNumber(rect.right) : rectLeft + rectWidth
        var rectTop = rect ? toNumber(rect.top) || 0 : 8
        var rectHeight = rect ? toNumber(rect.height) || 0 : 0
        var rectBottom = rect && toNumber(rect.bottom) !== null ? toNumber(rect.bottom) : rectTop + rectHeight
        left = rectRight - width
        var maxLeft = winW - width - 8
        if (left > maxLeft) left = maxLeft
        if (left < 8) left = 8
        var belowTop = rectBottom + 6
        if (height > 0 && winH > 0 && belowTop + height > winH - 8 && rectTop - 6 - height >= 8) {
          placement = 'above'
          top = rectTop - 6 - height
        } else {
          top = belowTop
        }
        if (top < 8) top = 8
        if (height > 0 && winH > 0 && top + height > winH - 8) top = Math.max(8, winH - height - 8)
      } catch (error) {
        /* defaults */
      }
      return { left: Math.round(left), top: Math.round(top), width: Math.round(width), placement: placement }
    }

    // Session header entry: a 24px avatar opening an anchored panel (like the capsule).
    function GithubAvatarEntry(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId) || lastCapsuleSessionId
      var store = gitbarGithubAccountStore.get() || {}
      var statusHook = useState(store.status || null)
      var status = statusHook[0]
      var setStatus = statusHook[1]
      var networkHook = useState(store.network || null)
      var network = networkHook[0]
      var setNetwork = networkHook[1]
      var openHook = useState(false)
      var open = openHook[0]
      var setOpen = openHook[1]
      var posHook = useState({ left: 8, top: 8, width: 360, placement: 'below' })
      var pos = posHook[0]
      var setPos = posHook[1]
      var avatarBrokenHook = useState(false)
      var avatarBroken = avatarBrokenHook[0]
      var setAvatarBroken = avatarBrokenHook[1]
      var alive = useRef(true)
      var rootRef = useRef(null)
      var panelRef = useRef(null)
      var statusAbort = useRef(null)
      var dialogRef = useRef(null)
      var logoutConfirmHook = useState(false)
      var logoutConfirm = logoutConfirmHook[0]
      var setLogoutConfirm = logoutConfirmHook[1]
      var logoutTimer = useRef(null)
      var panelNoticeHook = useState('')
      var panelNotice = panelNoticeHook[0]
      var setPanelNotice = panelNoticeHook[1]
      var panelNoticeTimer = useRef(null)
      var panelRefreshHook = useState(false)
      var panelRefresh = panelRefreshHook[0]
      var setPanelRefresh = panelRefreshHook[1]
      var panelNetHook = useState(false)
      var panelNet = panelNetHook[0]
      var setPanelNet = panelNetHook[1]
      var closingHook = useState(false)
      var closing = closingHook[0]
      var setClosing = closingHook[1]
      var closeTimer = useRef(null)
      var resizeBound = useRef(false)

      function publish(nextStatus, nextNetwork) {
        var current = gitbarGithubAccountStore.get() || {}
        gitbarGithubAccountStore.set({
          status: nextStatus !== undefined ? nextStatus : current.status,
          network: nextNetwork !== undefined ? nextNetwork : current.network,
          updatedAt: Date.now()
        })
      }

      function showPanelNotice(text) {
        var message = toText(text)
        if (!message) return
        setPanelNotice(message)
        try {
          if (panelNoticeTimer.current !== null) clearTimeout(panelNoticeTimer.current)
        } catch (error) {
          /* ignore */
        }
        panelNoticeTimer.current = setTimeout(function () {
          panelNoticeTimer.current = null
          if (alive.current) setPanelNotice('')
        }, 1600)
      }

      function loadStatus(done) {
        try {
          if (statusAbort.current) statusAbort.current()
        } catch (error) {
          /* ignore */
        }
        statusAbort.current = requestJson(
          withQuery(GITHUB_STATUS_URL, [{ key: 'session', value: sessionId }]),
          null,
          function (result) {
            if (!alive.current) return
            statusAbort.current = null
            if (result && typeof result === 'object') {
              setStatus(result)
              publish(result, undefined)
            }
            if (typeof done === 'function') done()
          }
        )
      }

      function loadNetwork(done) {
        fetchGithubNetwork(sessionId, false, function (result) {
          if (!alive.current) return
          if (result) {
            setNetwork(result)
            publish(undefined, result)
          }
          if (typeof done === 'function') done(result)
        })
      }

      function measurePanel() {
        if (!alive.current) return null
        var viewportW = 0
        var viewportH = 0
        try {
          if (typeof window !== 'undefined' && window) {
            viewportW = toNumber(window.innerWidth) || 0
            viewportH = toNumber(window.innerHeight) || 0
          }
        } catch (error) {
          /* ignore */
        }
        if (viewportW <= 0) viewportW = 1024
        if (viewportH <= 0) viewportH = 768
        var rect = props.anchorRect && typeof props.anchorRect === 'object' ? props.anchorRect : null
        if (!rect) {
          try {
            var anchor = rootRef.current
            if (anchor && typeof anchor.getBoundingClientRect === 'function') rect = anchor.getBoundingClientRect()
          } catch (error) {
            rect = null
          }
        }
        var height = 0
        try {
          var panel = panelRef.current
          if (panel) {
            height = toNumber(panel.offsetHeight) || toNumber(panel.clientHeight) || 0
          }
        } catch (error) {
          height = 0
        }
        if (height <= 0) height = toNumber(props.panelHeight) || 0
        var width = 360
        var next = computeGithubPanelPosition(rect, viewportW, viewportH, width, height)
        setPos(next)
        return next
      }

      function anchorVisible() {
        try {
          if (props.anchorRect) return true
          var anchor = rootRef.current
          if (!anchor || typeof anchor.getBoundingClientRect !== 'function') return true
          var rect = anchor.getBoundingClientRect()
          var winH = toNumber(window && window.innerHeight) || 0
          var winW = toNumber(window && window.innerWidth) || 0
          if (!winW || !winH) return true
          if (rect.bottom < 0 || rect.top > winH) return false
          if (rect.right < 0 || rect.left > winW) return false
          return true
        } catch (error) {
          return true
        }
      }

      function openPanel() {
        setClosing(false)
        setOpen(true)
      }

      function closePanel() {
        try {
          if (closeTimer.current !== null) clearTimeout(closeTimer.current)
        } catch (error) {
          /* ignore */
        }
        closeTimer.current = null
        setClosing(false)
        setOpen(false)
        setLogoutConfirm(false)
      }

      function beginClose() {
        if (!open || closing) return
        if (readReducedMotion()) {
          closePanel()
          return
        }
        setClosing(true)
        setLogoutConfirm(false)
        try {
          if (closeTimer.current !== null) clearTimeout(closeTimer.current)
        } catch (error) {
          /* ignore */
        }
        closeTimer.current = setTimeout(function () {
          closeTimer.current = null
          if (!alive.current) return
          setClosing(false)
          setOpen(false)
        }, 140)
      }

      function togglePanel() {
        if (open) beginClose()
        else openPanel()
      }

      // Position + global listeners while the panel is open.
      useEffect(function () {
        if (!open) return undefined
        measurePanel()
        function onViewportChange() {
          measurePanel()
        }
        function onScroll() {
          if (!anchorVisible()) closePanel()
        }
        function onPointerDown(event) {
          var panel = panelRef.current
          var target = event && event.target ? event.target : null
          try {
            if (target && panel && typeof panel.contains === 'function' && panel.contains(target)) return
          } catch (error) {
            /* ignore */
          }
          try {
            var anchor = rootRef.current
            if (target && anchor && typeof anchor.contains === 'function' && anchor.contains(target)) return
          } catch (error) {
            /* ignore */
          }
          beginClose()
        }
        function onKeyDown(event) {
          try {
            if (!event || (event.key !== 'Escape' && event.key !== 'Esc')) return
            if (typeof event.preventDefault === 'function') event.preventDefault()
          } catch (error) {
            return
          }
          beginClose()
        }
        try {
          if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') window.addEventListener('resize', onViewportChange)
        } catch (error) {
          /* ignore */
        }
        try {
          if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
            document.addEventListener('resize', onViewportChange, true)
            document.addEventListener('scroll', onScroll, true)
            document.addEventListener('pointerdown', onPointerDown, true)
            document.addEventListener('keydown', onKeyDown, true)
          }
        } catch (error) {
          /* ignore */
        }
        return function () {
          try {
            if (typeof window !== 'undefined' && window && typeof window.removeEventListener === 'function') window.removeEventListener('resize', onViewportChange)
          } catch (error) {
            /* ignore */
          }
          try {
            if (typeof document !== 'undefined' && document && typeof document.removeEventListener === 'function') {
              document.removeEventListener('resize', onViewportChange, true)
              document.removeEventListener('scroll', onScroll, true)
              document.removeEventListener('pointerdown', onPointerDown, true)
              document.removeEventListener('keydown', onKeyDown, true)
            }
          } catch (error) {
            /* ignore */
          }
        }
      }, [open, sessionId])

      // Session switch closes the panel.
      useEffect(function () {
        setOpen(false)
        return undefined
      }, [sessionId])

      useEffect(function () {
        alive.current = true
        if (!status) loadStatus()
        loadNetwork()
        var unsubscribe = gitbarGithubAccountStore.subscribe(function (next) {
          if (!alive.current || !next) return
          if (next.status !== undefined) setStatus(next.status)
          if (next.network !== undefined) setNetwork(next.network)
        })
        return function () {
          alive.current = false
          try {
            if (statusAbort.current) statusAbort.current()
          } catch (error) {
            /* ignore */
          }
          statusAbort.current = null
          try {
            if (logoutTimer.current !== null) clearTimeout(logoutTimer.current)
          } catch (error) {
            /* ignore */
          }
          logoutTimer.current = null
          try {
            if (panelNoticeTimer.current !== null) clearTimeout(panelNoticeTimer.current)
          } catch (error) {
            /* ignore */
          }
          panelNoticeTimer.current = null
          try {
            if (closeTimer.current !== null) clearTimeout(closeTimer.current)
          } catch (error) {
            /* ignore */
          }
          closeTimer.current = null
          dialogRef.current = null
          try {
            unsubscribe()
          } catch (error) {
            /* ignore */
          }
        }
      }, [sessionId])

      var signedIn = status && status.ok === true && status.signedIn === true
      var account = status && status.account && typeof status.account === 'object' ? status.account : null
      var loginName = signedIn && account ? toText(account.login) : ''
      var realName = signedIn && account ? toText(account.name) : ''
      var avatarUrl = signedIn && account ? toText(account.avatarUrl) : ''
      var scopes = status && Array.isArray(status.scopes) ? status.scopes : []
      var hasWorkflow = scopes.indexOf('workflow') >= 0
      var dotState = !status || status.ok !== true ? 'unknown' : !signedIn ? 'out' : hasWorkflow ? 'ok' : 'warn'
      var avatarText = signedIn ? (loginName.slice(0, 1) || 'G').toUpperCase() : 'GH'

      function armLogoutConfirm() {
        setLogoutConfirm(true)
        try {
          if (logoutTimer.current !== null) clearTimeout(logoutTimer.current)
        } catch (error) {
          /* ignore */
        }
        logoutTimer.current = setTimeout(function () {
          logoutTimer.current = null
          if (alive.current) setLogoutConfirm(false)
        }, 3000)
      }

      function cancelLogoutConfirm() {
        try {
          if (logoutTimer.current !== null) clearTimeout(logoutTimer.current)
        } catch (error) {
          /* ignore */
        }
        logoutTimer.current = null
        setLogoutConfirm(false)
      }

      function performLogout() {
        cancelLogoutConfirm()
        clearGithubPrCaches()
        requestJson(withQuery(GITHUB_BASE + '/logout', [{ key: 'session', value: sessionId }]), { method: 'POST', body: '{}' }, function (result) {
          if (!alive.current) return
          if (result && result.ok === true) {
            var unsigned = { ok: true, signedIn: false, account: null, tokenKind: null, connectedAt: null }
            setStatus(unsigned)
            publish(unsigned, undefined)
            closePanel()
            return
          }
          loadStatus()
        })
      }

      function layoutServiceOf() {
        if (props.layoutService && typeof props.layoutService.selectPanel === 'function') return props.layoutService
        try {
          if (rootCtx && typeof rootCtx.get === 'function') {
            var layout = rootCtx.get('layout')
            if (layout && typeof layout.selectPanel === 'function') return layout
          }
        } catch (error) {
          /* ignore */
        }
        return null
      }

      function fullPanelAvailable() {
        return layoutServiceOf() !== null
      }

      function openFullPanel() {
        try {
          var layout = layoutServiceOf()
          if (layout) {
            layout.selectPanel(GITHUB_PANEL_ID)
            closePanel()
            return true
          }
        } catch (error) {
          /* ignore */
        }
        return false
      }

      var netText = githubNetworkText(t, network)
      var netBad = Boolean(network && (network.ok !== true || !(network.github && network.github.reachable === true)))
      var agoText = formatAgoText(t, status && status.connectedAt, Date.now())

      var body = []
      if (!signedIn) {
        body.push(
          h(GitHubSection, {
            t: t,
            sessionId: sessionId,
            status: status,
            network: network,
            onStatus: function (result) {
              if (result && typeof result === 'object' && result.ok === true) {
                setStatus(result)
                publish(result, undefined)
                return
              }
              loadStatus()
            },
            onReload: function (done) {
              loadStatus()
              if (typeof done === 'function') done()
            },
            onNetworkReload: function (done) {
              loadNetwork()
              if (typeof done === 'function') done()
            },
            onFlash: function () {}
          })
        )
        if (fullPanelAvailable()) {
          body.push(
            h(
              'div',
              { className: 'gitbar-avatar-panel-actions' },
              h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', onClick: openFullPanel }, t('githubPanelOpenFull'))
            )
          )
        }
      } else {
        body.push(
          h(
            'div',
            { className: 'gitbar-avatar-panel-summary' },
            h(
              'div',
              { className: 'gitbar-avatar-dialog-account' },
              h(
                'span',
                { className: 'gitbar-github-avatar', style: { width: 32, height: 32, fontSize: 13 }, 'aria-hidden': 'true' },
                avatarUrl && !avatarBroken ? h('img', { src: avatarUrl, alt: '', loading: 'lazy', onError: function () { setAvatarBroken(true) } }) : avatarText
              ),
              h('span', { className: 'gitbar-github-name' }, loginName || t('github')),
              realName && realName !== loginName ? h('span', { className: 'gitbar-github-meta' }, realName) : null
            ),
            h(
              'div',
              { className: 'gitbar-github-chips' },
              h('span', { className: 'gitbar-github-chip' }, 'repo'),
              h('span', { className: 'gitbar-github-chip' }, 'read:user'),
              hasWorkflow
                ? h('span', { className: 'gitbar-github-chip' }, 'workflow')
                : h('span', { className: 'gitbar-github-chip gitbar-github-chip-error', title: t('githubWorkflowWarn') }, t('githubScopeMissingWorkflow'))
            ),
            agoText ? h('div', { className: 'gitbar-github-hint' }, agoText) : null,
            h(
              'div',
              { className: 'gitbar-github-net' },
              h('span', { className: 'gitbar-github-net-text' + (netBad ? ' gitbar-github-net-error' : '') }, netText),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-github-net-btn',
                  title: t('githubNetworkRetest'),
                  'aria-label': t('githubNetworkRetest'),
                  disabled: panelNet,
                  onClick: function () {
                    if (panelNet) return
                    setPanelNet(true)
                    loadNetwork(withSafety(function (result) {
                      if (!alive.current) return
                      setPanelNet(false)
                      showPanelNotice(githubRetestText(t, result))
                    }))
                  }
                },
                panelNet ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                panelNet ? t('githubRetestPending') : t('githubNetworkRetest')
              )
            ),
            !hasWorkflow
              ? h(
                'div',
                { className: 'gitbar-github-warn', role: 'status' },
                h('span', { className: 'gitbar-github-warn-text' }, t('githubWorkflowWarn')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-primary',
                    onClick: function () {
                      if (!openFullPanel()) loadStatus()
                      closePanel()
                    }
                  },
                  t('githubRelogin')
                )
              )
              : null,
            logoutConfirm
              ? h(
                'div',
                { className: 'gitbar-avatar-panel-actions' },
                h('span', { className: 'gitbar-github-danger-text' }, t('githubLogoutConfirm')),
                h('button', { type: 'button', className: 'gitbar-btn', onClick: cancelLogoutConfirm }, t('cancel')),
                h('button', { type: 'button', className: 'gitbar-btn gitbar-github-danger', onClick: performLogout }, t('githubConfirmExit'))
              )
              : h(
                'div',
                { className: 'gitbar-avatar-panel-actions' },
                fullPanelAvailable()
                  ? h('button', { type: 'button', className: 'gitbar-btn gitbar-github-btn', onClick: openFullPanel }, t('githubPanelOpenFull'))
                  : null,
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-btn',
                    disabled: panelRefresh,
                    onClick: function () {
                      if (panelRefresh) return
                      setPanelRefresh(true)
                      var pending = 2
                      var finish = settleOnce(function () {
                        if (!alive.current) return
                        setPanelRefresh(false)
                        showPanelNotice(t('githubRefreshed'))
                      })
                      function release() {
                        pending -= 1
                        if (pending === 0) finish()
                      }
                      loadStatus(withSafety(release))
                      loadNetwork(withSafety(release))
                    }
                  },
                  panelRefresh ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                  panelRefresh ? t('githubRefreshPending') : t('githubRefresh')
                ),
                h('button', { type: 'button', className: 'gitbar-btn gitbar-github-danger', onClick: armLogoutConfirm }, t('githubSignOut'))
              )
          )
        )
      }

      return h(
        'span',
        { className: 'gitbar-avatar-root', ref: rootRef },
        h('style', { key: 'gitbar-avatar-style' }, CSS),
        h(
          'button',
          {
            type: 'button',
            className: 'gitbar-avatar-entry',
            title: t('githubAccountOpen'),
            'aria-label': t('githubAccountOpen'),
            'aria-haspopup': 'dialog',
            'aria-expanded': open ? 'true' : 'false',
            onClick: togglePanel,
            onKeyDown: function (event) {
              try {
                if (!event) return
                if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar' && event.keyCode !== 13 && event.keyCode !== 32) return
                if (typeof event.preventDefault === 'function') event.preventDefault()
              } catch (error) {
                return
              }
              togglePanel()
            }
          },
          h(
            'span',
            { className: 'gitbar-github-avatar', style: { width: 24, height: 24, fontSize: 10 }, 'aria-hidden': 'true' },
            !signedIn
              ? h('span', { className: 'gitbar-avatar-person', 'aria-hidden': 'true' }, '👤')
              : avatarUrl && !avatarBroken
                ? h('img', { src: avatarUrl, alt: '', loading: 'lazy', onError: function () { setAvatarBroken(true) } })
                : avatarText
          ),
          h('span', { className: 'gitbar-avatar-dot gitbar-avatar-dot-' + dotState, 'aria-hidden': 'true' })
        ),
        open
          ? h(
            'div',
            {
              ref: panelRef,
              className: 'gitbar-panel gitbar-avatar-panel' + (closing ? ' gitbar-avatar-panel-closing' : ''),
              role: 'dialog',
              'aria-label': t('githubAccountPanelTitle'),
              style: {
                position: 'fixed',
                left: pos.left + 'px',
                top: pos.top + 'px',
                width: pos.width + 'px',
                maxHeight: 'min(70vh, 520px)',
                overflow: 'auto',
                zIndex: 2147483647
              }
            },
            h('style', { key: 'gitbar-avatar-panel-style' }, CSS),
            h(
              'div',
              { className: 'gitbar-avatar-panel-head' },
              h('span', { className: 'gitbar-avatar-panel-title' }, t('githubAccountPanelTitle')),
              h('button', { type: 'button', className: 'gitbar-btn', title: t('close'), 'aria-label': t('close'), onClick: closePanel }, '×')
            ),
            h('div', { className: 'gitbar-avatar-panel-body' }, panelNotice ? h('div', { className: 'gitbar-github-repos-state', key: 'panel-notice', role: 'status' }, panelNotice) : null, body)
          )
          : null
      )
    }

    var GITHUB_LANGUAGE_COLORS = {
      TypeScript: '#3178c6',
      JavaScript: '#f1e05a',
      Python: '#3572A5',
      Go: '#00ADD8',
      Rust: '#dea584',
      Java: '#b07219',
      C: '#555555',
      'C++': '#f34b7d',
      'C#': '#178600',
      Shell: '#89e051',
      HTML: '#e34c26',
      CSS: '#563d7c',
      Markdown: '#083fa1'
    }

    function githubLanguageColor(language) {
      var key = toText(language)
      if (Object.prototype.hasOwnProperty.call(GITHUB_LANGUAGE_COLORS, key)) return GITHUB_LANGUAGE_COLORS[key]
      return '#8b949e'
    }

    var lastCapsuleSessionId = ''
    var githubNetworkCache = { at: 0, data: null }

    function fetchGithubNetwork(sessionId, force, done) {
      var now = Date.now()
      if (!force && githubNetworkCache.data && now - githubNetworkCache.at < GITHUB_NETWORK_TTL_MS) {
        done(githubNetworkCache.data)
        return function () {}
      }
      return requestJson(
        withQuery(GITHUB_NETWORK_URL, [{ key: 'session', value: toText(sessionId) }]),
        null,
        function (result) {
          if (result && result.ok === true) {
            githubNetworkCache.at = Date.now()
            githubNetworkCache.data = result
            done(result)
            return
          }
          done({ ok: false })
        }
      )
    }

    function copyClientTextLegacy(value) {
      try {
        if (typeof document !== 'undefined' && document && typeof document.createElement === 'function') {
          var host = document.documentElement || null
          if (host && typeof host.appendChild === 'function') {
            var area = document.createElement('textarea')
            area.value = value
            area.setAttribute('readonly', '')
            area.style.position = 'fixed'
            area.style.opacity = '0'
            host.appendChild(area)
            var copied = false
            try {
              if (typeof area.select === 'function') area.select()
              copied = document.execCommand('copy') === true
            } catch (error) {
              copied = false
            }
            try {
              host.removeChild(area)
            } catch (error) {
              /* ignore */
            }
            return copied
          }
        }
      } catch (error) {
        return false
      }
      return false
    }

    function copyClientText(text, onResult) {
      var report = typeof onResult === 'function' ? settleOnce(onResult) : function () {}
      var value = toText(text)
      if (!value) {
        report(false)
        return false
      }
      try {
        var clipboard = typeof navigator !== 'undefined' && navigator ? navigator.clipboard : null
        if (clipboard && typeof clipboard.writeText === 'function') {
          var pending = clipboard.writeText(value)
          if (pending && typeof pending.then === 'function') {
            pending.then(
              function () {
                report(true)
              },
              function () {
                report(copyClientTextLegacy(value))
              }
            )
          } else {
            report(true)
          }
          return true
        }
      } catch (error) {
        /* fall through */
      }
      var copied = copyClientTextLegacy(value)
      report(copied)
      return copied
    }

    function notifyLinkCopy(text, t, show) {
      copyClientText(text, function (ok) {
        try {
          show(t(ok ? 'githubLinkCopied' : 'copyFailed'))
        } catch (error) {
          /* ignore */
        }
      })
    }

    function settleOnce(done) {
      var called = false
      return function () {
        if (called) return
        called = true
        try {
          if (typeof done === 'function') done.apply(null, arguments)
        } catch (error) {
          /* ignore */
        }
      }
    }

    // Guarantees exactly one completion callback, even if the request never answers.
    function withSafety(done, ms) {
      var settle = settleOnce(done)
      var timer = null
      try {
        timer = setTimeout(function () {
          timer = null
          settle()
        }, toNumber(ms) || 8000)
      } catch (error) {
        timer = null
      }
      return settleOnce(function () {
        if (timer !== null) {
          try {
            clearTimeout(timer)
          } catch (error) {
            /* ignore */
          }
        }
        timer = null
        settle.apply(null, arguments)
      })
    }

    // ── Minimal zero-dependency Markdown renderer (React elements only) ──
    // Deliberately linear: one pass over lines, one pass per inline run, no
    // nested backtracking regexes, so a 20k-char README stays cheap.
    function markdownSafeUrl(raw) {
      var value = toText(raw).trim()
      if (!value) return ''
      if (value.charAt(0) === '#') return value
      var lower = value.toLowerCase()
      if (lower.indexOf('http://') === 0 || lower.indexOf('https://') === 0) return value
      return ''
    }

    function markdownOpenLink(url) {
      var href = safeHttpUrl(url)
      if (!href) return
      if (!openExternalUrl(href)) copyClientText(href)
    }

    function renderMarkdownInline(text, prefix, options) {
      var source = toText(text)
      var nodes = []
      var buffer = ''
      var serial = 0
      var index = 0
      function pushNode(node) {
        if (buffer) {
          nodes.push(buffer)
          buffer = ''
        }
        nodes.push(node)
      }
      function nextKey() {
        serial += 1
        return prefix + '-i' + serial
      }
      while (index < source.length) {
        var rest = source.slice(index)
        var match = null
        if (rest.charAt(0) === '`') {
          match = /^`([^`\n]+)`/.exec(rest)
          if (match) {
            pushNode(h('code', { className: 'gitbar-md-code', key: nextKey() }, match[1]))
            index += match[0].length
            continue
          }
        }
        if (rest.indexOf('![') === 0) {
          match = /^!\[([^\]\n]*)\]\(([^)\s]+)\)/.exec(rest)
          if (match) {
            var imageSrc = markdownSafeUrl(match[2])
            if (!imageSrc) {
              pushNode(match[0])
            } else if (options && options.disableImages === true) {
              // GitHub-origin content: never auto-fetch remote images (tracking
              // pixels); render an explicit safe link the user may choose to open.
              pushNode(
                h(
                  'a',
                  {
                    className: 'gitbar-md-link gitbar-md-imagelink',
                    key: nextKey(),
                    href: imageSrc,
                    rel: 'noopener noreferrer',
                    target: '_blank',
                    title: imageSrc,
                    onClick: function (event) {
                      if (event && typeof event.preventDefault === 'function') event.preventDefault()
                      markdownOpenLink(imageSrc)
                    }
                  },
                  '🖼 ' + (match[1] || imageSrc)
                )
              )
            } else {
              pushNode(
                h('img', {
                  className: 'gitbar-md-img',
                  key: nextKey(),
                  src: imageSrc,
                  alt: match[1],
                  title: match[1],
                  loading: 'lazy',
                  referrerPolicy: 'no-referrer',
                  onError: function (event) {
                    try {
                      if (event && event.target) event.target.style.display = 'none'
                    } catch (error) {
                      /* ignore */
                    }
                  }
                })
              )
            }
            index += match[0].length
            continue
          }
        }
        if (rest.charAt(0) === '[') {
          match = /^\[([^\]\n]*)\]\(([^)\s]+)\)/.exec(rest)
          if (match) {
            var linkUrl = markdownSafeUrl(match[2])
            if (linkUrl) {
              pushNode(
                h(
                  'a',
                  {
                    className: 'gitbar-md-link',
                    key: nextKey(),
                    href: linkUrl,
                    rel: 'noopener noreferrer',
                    target: '_blank',
                    onClick: function (event) {
                      if (event && typeof event.preventDefault === 'function') event.preventDefault()
                      markdownOpenLink(linkUrl)
                    }
                  },
                  renderMarkdownInline(match[1], nextKey(), options)
                )
              )
            } else {
              pushNode(match[0])
            }
            index += match[0].length
            continue
          }
        }
        if (rest.charAt(0) === '<') {
          match = /^<(https?:\/\/[^>\s]+)>/.exec(rest)
          if (match) {
            pushNode(
              h(
                'a',
                {
                  className: 'gitbar-md-link',
                  key: nextKey(),
                  href: match[1],
                  rel: 'noopener noreferrer',
                  target: '_blank',
                  onClick: function (event) {
                    if (event && typeof event.preventDefault === 'function') event.preventDefault()
                    markdownOpenLink(match[1])
                  }
                },
                match[1]
              )
            )
            index += match[0].length
            continue
          }
        }
        if (rest.indexOf('**') === 0) {
          match = /^\*\*([^*\n]+)\*\*/.exec(rest)
          if (match) {
            pushNode(h('strong', { className: 'gitbar-md-strong', key: nextKey() }, renderMarkdownInline(match[1], nextKey(), options)))
            index += match[0].length
            continue
          }
        }
        if (rest.indexOf('~~') === 0) {
          match = /^~~([^~\n]+)~~/.exec(rest)
          if (match) {
            pushNode(h('del', { className: 'gitbar-md-del', key: nextKey() }, renderMarkdownInline(match[1], nextKey(), options)))
            index += match[0].length
            continue
          }
        }
        if (rest.charAt(0) === '*' || rest.charAt(0) === '_') {
          match = rest.charAt(0) === '*' ? /^\*([^*\n]+)\*/.exec(rest) : /^_([^_\n]+)_/.exec(rest)
          if (match) {
            pushNode(h('em', { className: 'gitbar-md-em', key: nextKey() }, renderMarkdownInline(match[1], nextKey(), options)))
            index += match[0].length
            continue
          }
        }
        buffer += source.charAt(index)
        index += 1
      }
      if (buffer) nodes.push(buffer)
      return nodes
    }

    function markdownIsBlockStart(line) {
      var value = toText(line)
      if (!value.trim()) return true
      if (/^```/.test(value)) return true
      if (/^#{1,6}\s+/.test(value)) return true
      if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(value)) return true
      if (/^>\s?/.test(value)) return true
      if (/^\s*(?:[-*+]|\d+\.)\s+/.test(value)) return true
      if (value.indexOf('|') >= 0) return true
      return false
    }

    function markdownSplitCells(line) {
      var value = toText(line).trim()
      if (value.charAt(0) === '|') value = value.slice(1)
      if (value.charAt(value.length - 1) === '|') value = value.slice(0, -1)
      return value.split('|').map(function (cell) {
        return cell.trim()
      })
    }

    function markdownTableAlignments(separatorLine) {
      return markdownSplitCells(separatorLine).map(function (cell) {
        var value = toText(cell)
        var left = value.charAt(0) === ':'
        var right = value.charAt(value.length - 1) === ':'
        if (left && right) return 'center'
        if (right) return 'right'
        if (left) return 'left'
        return ''
      })
    }

    function markdownTableSeparator(line) {
      var value = toText(line).trim()
      if (value.indexOf('|') < 0 && value.indexOf('-') < 0) return false
      return /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?$/.test(value)
    }

    /** Fenced code block with a one-click copy button and short feedback. */
    function MarkdownCodeBlock(props) {
      var t = translate
      var code = toText(props && props.code)
      var language = toText(props && props.language)
      var copiedHook = useState(false)
      var copied = copiedHook[0]
      var setCopied = copiedHook[1]
      var timer = useRef(null)
      var alive = useRef(true)
      useEffect(function () {
        alive.current = true
        return function () {
          alive.current = false
          if (timer.current !== null) {
            try {
              clearTimeout(timer.current)
            } catch (error) {
              /* ignore */
            }
          }
          timer.current = null
        }
      }, [])
      function copy() {
        copyClientText(code, function (ok) {
          if (!ok || !alive.current) return
          setCopied(true)
          try {
            if (timer.current !== null) clearTimeout(timer.current)
          } catch (error) {
            /* ignore */
          }
          timer.current = setTimeout(function () {
            timer.current = null
            if (alive.current) setCopied(false)
          }, 1600)
        })
      }
      return h(
        'div',
        { className: 'gitbar-md-codeblock' },
        h(
          'button',
          {
            type: 'button',
            className: 'gitbar-md-copy',
            title: t(copied ? 'copied' : 'copy'),
            'aria-label': t(copied ? 'copied' : 'copy'),
            onClick: copy
          },
          t(copied ? 'copied' : 'copy')
        ),
        h(
          'pre',
          { className: 'gitbar-md-pre' },
          language ? h('span', { className: 'gitbar-md-lang' }, language) : null,
          h('code', null, code)
        )
      )
    }

    function renderMarkdownBlocks(source, options) {
      var lines = toText(source).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
      var blocks = []
      var serial = 0
      var index = 0
      function nextKey() {
        serial += 1
        return 'md-b' + serial
      }
      while (index < lines.length) {
        var line = lines[index]
        if (!toText(line).trim()) {
          index += 1
          continue
        }
        var fence = /^```(\S*)\s*$/.exec(toText(line))
        if (fence) {
          var language = toText(fence[1])
          var codeLines = []
          index += 1
          while (index < lines.length && !/^```\s*$/.test(toText(lines[index]))) {
            codeLines.push(lines[index])
            index += 1
          }
          if (index < lines.length) index += 1
          blocks.push(
            h(MarkdownCodeBlock, {
              key: nextKey(),
              code: codeLines.join('\n'),
              language: language
            })
          )
          continue
        }
        var heading = /^(#{1,6})\s+(.*)$/.exec(toText(line))
        if (heading) {
          var level = heading[1].length
          blocks.push(h('h' + level, { className: 'gitbar-md-h gitbar-md-h' + level, key: nextKey() }, renderMarkdownInline(heading[2], nextKey(), options)))
          index += 1
          continue
        }
        if (/^(?:-{3,}|\*{3,}|_{3,})\s*$/.test(toText(line).trim())) {
          blocks.push(h('hr', { className: 'gitbar-md-hr', key: nextKey() }))
          index += 1
          continue
        }
        if (/^>\s?/.test(toText(line))) {
          var quoteLines = []
          while (index < lines.length && /^>\s?/.test(toText(lines[index]))) {
            quoteLines.push(toText(lines[index]).replace(/^>\s?/, ''))
            index += 1
          }
          blocks.push(h('blockquote', { className: 'gitbar-md-quote', key: nextKey() }, renderMarkdownBlocks(quoteLines.join('\n'), options)))
          continue
        }
        if (toText(line).indexOf('|') >= 0 && index + 1 < lines.length && markdownTableSeparator(lines[index + 1])) {
          var headerCells = markdownSplitCells(line)
          var alignments = markdownTableAlignments(lines[index + 1])
          index += 2
          var bodyRows = []
          while (index < lines.length && toText(lines[index]).indexOf('|') >= 0 && toText(lines[index]).trim()) {
            bodyRows.push(markdownSplitCells(lines[index]))
            index += 1
          }
          var headerRow = h(
            'tr',
            { key: nextKey() },
            headerCells.map(function (cell, cellIndex) {
              return h('th', { className: 'gitbar-md-th', key: 'th-' + cellIndex, style: { textAlign: alignments[cellIndex] || 'left' } }, renderMarkdownInline(cell, nextKey(), options))
            })
          )
          var tableRows = bodyRows.map(function (row) {
            var rowKey = nextKey()
            return h(
              'tr',
              { key: rowKey },
              headerCells.map(function (cell, cellIndex) {
                return h(
                  'td',
                  { className: 'gitbar-md-td', key: 'td-' + cellIndex, style: { textAlign: alignments[cellIndex] || 'left' } },
                  renderMarkdownInline(row[cellIndex] === undefined ? '' : row[cellIndex], nextKey(), options)
                )
              })
            )
          })
          blocks.push(
            h(
              'div',
              { className: 'gitbar-md-table-wrap', key: nextKey() },
              h('table', { className: 'gitbar-md-table' }, h('thead', null, headerRow), h('tbody', null, tableRows))
            )
          )
          continue
        }
        var unordered = /^(\s*)([-*+])\s+(.*)$/.exec(toText(line))
        var ordered = unordered ? null : /^(\s*)(\d+)\.\s+(.*)$/.exec(toText(line))
        if (unordered || ordered) {
          var isOrdered = Boolean(ordered)
          var items = []
          while (index < lines.length) {
            var itemMatch = isOrdered ? /^(\s*)(\d+)\.\s+(.*)$/.exec(toText(lines[index])) : /^(\s*)([-*+])\s+(.*)$/.exec(toText(lines[index]))
            if (!itemMatch) break
            var indent = itemMatch[1].length
            var item = { indent: indent, text: itemMatch[3], children: [] }
            if (indent >= 2 && items.length > 0) items[items.length - 1].children.push(item)
            else items.push(item)
            index += 1
          }
          blocks.push(
            h(
              isOrdered ? 'ol' : 'ul',
              { className: 'gitbar-md-list', key: nextKey() },
              items.map(function (item) {
                var itemKey = nextKey()
                return h(
                  'li',
                  { className: 'gitbar-md-li', key: itemKey },
                  renderMarkdownInline(item.text, itemKey, options),
                  item.children.length > 0
                    ? h(
                      'ul',
                      { className: 'gitbar-md-list gitbar-md-list-nested' },
                      item.children.map(function (child) {
                        return h('li', { className: 'gitbar-md-li', key: nextKey() }, renderMarkdownInline(child.text, nextKey(), options))
                      })
                    )
                    : null
                )
              })
            )
          )
          continue
        }
        var paragraphLines = []
        while (index < lines.length && !markdownIsBlockStart(lines[index])) {
          paragraphLines.push(toText(lines[index]))
          index += 1
        }
        if (paragraphLines.length === 0) {
          paragraphLines.push(toText(line))
          index += 1
        }
        var paragraphChildren = []
        paragraphLines.forEach(function (paragraphLine, lineIndex) {
          if (lineIndex > 0) paragraphChildren.push(h('br', { key: 'br-' + lineIndex }))
          paragraphChildren.push.apply(paragraphChildren, renderMarkdownInline(paragraphLine, nextKey(), options))
        })
        blocks.push(h('p', { className: 'gitbar-md-p', key: nextKey() }, paragraphChildren))
      }
      return blocks
    }

    function renderGithubMarkdown(text) {
      return h('div', { className: 'gitbar-md' }, renderMarkdownBlocks(text, { disableImages: true }))
    }

    function describeClientNode(element) {
      try {
        if (!element) return null
        var tag = toText(element.tagName).toLowerCase()
        var cls = ''
        var id = ''
        try {
          cls = toText(element.className)
        } catch (error) {
          cls = ''
        }
        try {
          id = toText(element.id)
        } catch (error) {
          id = ''
        }
        if (!tag && !cls && !id) return null
        return { tag: tag, cls: cls, id: id }
      } catch (error) {
        return null
      }
    }

    function rectOfClientNode(element) {
      try {
        if (!element || typeof element.getBoundingClientRect !== 'function') return null
        var rect = element.getBoundingClientRect()
        return { x: Math.round(toNumber(rect.left) || 0), y: Math.round(toNumber(rect.top) || 0), w: Math.round(toNumber(rect.width) || 0), h: Math.round(toNumber(rect.height) || 0) }
      } catch (error) {
        return null
      }
    }

    function describeClientAncestorChain(element, limit) {
      var chain = []
      try {
        var node = element
        var max = toNumber(limit) || 14
        while (node && chain.length < max) {
          var entry = {
            tag: toText(node.tagName).toLowerCase(),
            cls: '',
            transform: '',
            filter: '',
            contain: '',
            willChange: '',
            position: '',
            zIndex: '',
            pointerEvents: '',
            overflow: '',
            rect: rectOfClientNode(node)
          }
          try {
            entry.cls = toText(node.className)
          } catch (error) {
            entry.cls = ''
          }
          try {
            var style = typeof window !== 'undefined' && window && typeof window.getComputedStyle === 'function' ? window.getComputedStyle(node) : null
            if (style) {
              entry.transform = toText(style.transform)
              entry.filter = toText(style.filter)
              entry.contain = toText(style.contain)
              entry.willChange = toText(style.willChange)
              entry.position = toText(style.position)
              entry.zIndex = toText(style.zIndex)
              entry.pointerEvents = toText(style.pointerEvents)
              entry.overflow = toText(style.overflow)
            }
          } catch (error) {
            /* ignore */
          }
          chain.push(entry)
          node = node.parentElement || null
        }
      } catch (error) {
        return chain
      }
      return chain
    }

    // Best-effort diagnostics for the clone panel; must never break the UI.
    function describeClientPoint(doc, x, y) {
      var hits = []
      try {
        if (!doc || typeof doc.elementsFromPoint !== 'function') return hits
        var stack = doc.elementsFromPoint(x, y)
        var max = Math.min(stack.length, 3)
        for (var at = 0; at < max; at += 1) {
          var entry = describeClientNode(stack[at])
          if (entry) hits.push({ tag: entry.tag, cls: entry.cls })
        }
      } catch (error) {
        return hits
      }
      return hits
    }

    // Best-effort diagnostics for the clone panel; must never break the UI.
    function reportClonePanelOpen(tagName, modeName, sessionId, dialogElement) {
      try {
        var body = { tag: toText(tagName) || 'clone-panel-open', mode: toText(modeName) || 'dialog', sessionId: toText(sessionId) }
        var innerW = 0
        var innerH = 0
        var doc = null
        try {
          if (typeof window !== 'undefined' && window) {
            innerW = toNumber(window.innerWidth) || 0
            innerH = toNumber(window.innerHeight) || 0
          }
        } catch (error) {
          /* ignore */
        }
        try {
          if (typeof document !== 'undefined' && document) doc = document
        } catch (error) {
          doc = null
        }
        body.viewport = [innerW, innerH]
        body.topLayer = { openDialogs: 0, overlays: 0 }
        try {
          if (doc && typeof doc.querySelectorAll === 'function') {
            body.topLayer.openDialogs = doc.querySelectorAll('dialog[open]').length
            body.topLayer.overlays = doc.querySelectorAll('.gitbar-gp-overlay').length
          }
        } catch (error) {
          /* ignore */
        }
        body.panel = rectOfClientNode(dialogElement)
        body.stack = describeClientAncestorChain(dialogElement, 14)
        body.dialog = null
        try {
          if (dialogElement) {
            body.dialog = {
              open: dialogElement.open === true,
              modal: typeof dialogElement.matches === 'function' ? dialogElement.matches(':modal') : null,
              rects: typeof dialogElement.getClientRects === 'function' ? dialogElement.getClientRects().length : 0
            }
          }
        } catch (error) {
          /* ignore */
        }
        var cardElement = null
        try {
          if (dialogElement && typeof dialogElement.querySelector === 'function') {
            cardElement = dialogElement.querySelector('.gitbar-gp')
          }
        } catch (error) {
          cardElement = null
        }
        body.card = null
        try {
          if (cardElement) {
            body.card = {
              rect: rectOfClientNode(cardElement),
              scrollHeight: toNumber(cardElement.scrollHeight) || 0,
              clientHeight: toNumber(cardElement.clientHeight) || 0
            }
          }
        } catch (error) {
          /* ignore */
        }
        body.hits = { top: [], center: [], bottom: [] }
        try {
          var cardRect = cardElement && typeof cardElement.getBoundingClientRect === 'function' ? cardElement.getBoundingClientRect() : null
          if (doc && cardRect && innerW && innerH) {
            var cx = Math.round(toNumber(cardRect.left) + toNumber(cardRect.width) / 2)
            var topY = Math.round(toNumber(cardRect.top) + 2)
            var midY = Math.round(toNumber(cardRect.top) + toNumber(cardRect.height) / 2)
            var bottomY = Math.max(0, Math.round(toNumber(cardRect.top) + toNumber(cardRect.height) - 2))
            body.hits = {
              top: describeClientPoint(doc, cx, topY),
              center: describeClientPoint(doc, cx, midY),
              bottom: describeClientPoint(doc, cx, bottomY)
            }
          }
        } catch (error) {
          /* ignore */
        }
        body.dialogs = []
        try {
          if (doc && typeof doc.querySelectorAll === 'function') {
            var all = doc.querySelectorAll('dialog')
            var limit = Math.min(all.length, 5)
            for (var index = 0; index < limit; index += 1) {
              body.dialogs.push({ open: all[index].open === true, rect: rectOfClientNode(all[index]) })
            }
          }
        } catch (error) {
          /* ignore */
        }
        body.atCenter = null
        try {
          if (doc && innerW && innerH && typeof doc.elementFromPoint === 'function') {
            body.atCenter = describeClientNode(doc.elementFromPoint(innerW / 2, innerH / 2))
          }
        } catch (error) {
          /* ignore */
        }
        try {
          fetch(GITHUB_BASE + '/client-log', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          }).catch(function () {})
        } catch (error) {
          /* reporting is optional */
        }
      } catch (error) {
        /* never let diagnostics break the panel */
      }
    }

    // Retest verdict comes from the response itself, never from stale state.
    function githubRetestText(t, result) {
      if (!result || result.ok !== true) return t('githubRetestFail')
      var g = result.github && typeof result.github === 'object' ? result.github : {}
      if (g.reachable !== true) return t('githubRetestFail')
      var mode = result.proxy && result.proxy.mode === 'proxy' ? 'proxy' : 'direct'
      var ms = toNumber(g.latencyMs)
      return toText(t('githubRetestOk')).replace('{mode}', mode).replace('{ms}', String(ms === null ? 0 : ms))
    }

    function githubNetworkText(t, network) {
      if (!network) return t('githubNetworkChecking')
      if (network.ok !== true) return t('githubNetworkFailed')
      var github = network.github && typeof network.github === 'object' ? network.github : null
      if (!github || github.reachable !== true) return t('githubNetworkUnreachable')
      var proxy = network.proxy && typeof network.proxy === 'object' ? network.proxy : null
      var via = proxy && proxy.mode === 'proxy' && toText(proxy.url)
        ? t('githubNetworkProxy').replace('{url}', toText(proxy.url))
        : t('githubNetworkDirect')
      var text = t('githubNetworkOk') + '（' + via + '）'
      var latency = toNumber(github.latencyMs)
      if (latency !== null) text += ' · ' + String(latency) + 'ms'
      return text
    }

    function openGithubClonePanel(sessionId, repo) {
      gitbarGithubPanelStore.set({
        open: true,
        sessionId: toText(sessionId) || lastCapsuleSessionId,
        repo: toText(repo)
      })
    }

    function closeGithubClonePanel() {
      gitbarGithubPanelStore.set({ open: false, sessionId: '', repo: '' })
    }

    function isGithubPanelOpen() {
      var state = gitbarGithubPanelStore.get()
      return Boolean(state && state.open === true)
    }

    // Background clone polling lives here (not in a component) so closing the
    // panel or the popover never stops it; it stops itself on done/failed.
    var clonePollTimer = null
    var clonePollAbort = null

    function stopClonePolling() {
      try {
        if (clonePollTimer !== null) clearTimeout(clonePollTimer)
      } catch (error) {
        /* ignore */
      }
      clonePollTimer = null
      try {
        if (clonePollAbort) clonePollAbort()
      } catch (error) {
        /* ignore */
      }
      clonePollAbort = null
    }

    function scheduleClonePoll() {
      var job = gitbarCloneStore.get()
      if (!job || !toText(job.id)) {
        stopClonePolling()
        return
      }
      if (job.state === 'done' || job.state === 'failed') {
        stopClonePolling()
        return
      }
      if (clonePollTimer !== null) return
      clonePollTimer = setTimeout(pollCloneJob, CLONE_POLL_MS)
    }

    function pollCloneJob() {
      clonePollTimer = null
      var job = gitbarCloneStore.get()
      if (!job || !toText(job.id)) return
      if (job.state === 'done' || job.state === 'failed') return
      clonePollAbort = requestJson(
        withQuery(GITHUB_CLONE_STATUS_URL, [
          { key: 'session', value: toText(job.session) },
          { key: 'id', value: toText(job.id) }
        ]),
        null,
        function (result) {
          clonePollAbort = null
          var now = gitbarCloneStore.get()
          if (!now || toText(now.id) !== toText(job.id)) return
          if (result && result.ok === true) {
            var percent = toNumber(result.percent)
            gitbarCloneStore.set({
              id: toText(result.id) || now.id,
              session: toText(now.session),
              repo: toText(result.repo) || now.repo,
              root: toText(result.root) || now.root,
              path: toText(result.path) || now.path,
              folder: toText(result.folder) || now.folder,
              state: toText(result.state) || now.state,
              percent: percent === null ? (toNumber(now.percent) === null ? 0 : now.percent) : percent,
              stage: toText(result.stage) || now.stage,
              startedAt: now.startedAt,
              result: result.result && typeof result.result === 'object' ? result.result : now.result,
              reason: toText(result.reason),
              detail: toText(result.detail),
              needsSignIn: result.needsSignIn === true || now.needsSignIn === true
            })
            return
          }
          if (toText(result && result.reason) === 'unknown-job') {
            gitbarCloneStore.set({
              id: now.id,
              session: toText(now.session),
              repo: now.repo,
              root: now.root,
              path: now.path,
              state: 'failed',
              percent: now.percent,
              stage: now.stage,
              startedAt: now.startedAt,
              result: null,
              reason: 'unknown-job',
              detail: '',
              needsSignIn: now.needsSignIn === true
            })
            return
          }
          scheduleClonePoll()
        }
      )
    }

    gitbarCloneStore.subscribe(function () {
      scheduleClonePoll()
    })

    /** owner-name, matching the Host's clone folder rule. */
    function cloneFolderName(repo) {
      var name = toText(repo).trim().replace(/^https?:\/\/github\.com\//i, '')
      if (!name) return ''
      var parts = name.split('/')
      var owner = parts[0]
      var shortName = parts.length > 1 ? parts[1] : parts[0]
      shortName = shortName.replace(/\.git$/i, '')
      if (!owner) return ''
      return owner + '-' + shortName
    }

    function cloneJoinPath(root, folder) {
      var base = toText(root).trim()
      var leaf = toText(folder).trim()
      if (!base) return leaf
      if (!leaf) return base
      var last = base.charAt(base.length - 1)
      if (last === '/' || last === '\\') return base + leaf
      return base.indexOf('\\') >= 0 ? base + '\\' + leaf : base + '/' + leaf
    }

    function cloneStageText(t, stage) {
      var safe = toText(stage)
      if (safe === 'queued') return t('githubCloneQueued')
      if (safe === 'starting') return t('githubCloneStarting')
      if (safe === 'counting objects') return t('githubCloneCounting')
      if (safe === 'receiving objects') return t('githubCloneReceiving')
      if (safe === 'resolving deltas') return t('githubCloneResolving')
      if (safe === 'finishing') return t('githubCloneFinishing')
      if (safe === 'done') return t('githubCloneDone')
      return safe || t('githubCloneStarting')
    }

    function cloneReasonText(t, reason, detail) {
      var safe = toText(reason)
      if (safe === 'not-signed-in') return t('githubNotSignedIn')
      if (safe === 'bad-repo') return t('githubBadRepo')
      if (safe === 'target-exists') return t('githubTargetExists')
      if (safe === 'not-found') return t('githubRepoNotFound')
      if (safe === 'auth-failed') return t('githubAuthFailed')
      if (safe === 'reauth-required') return t('githubReauth')
      if (safe === 'unknown-job') return t('githubUnknownJob')
      if (safe === 'root-unwritable') return toText(t('githubRootUnwritable')).replace('{detail}', githubDetailText(detail) || '')
      if (safe === 'root-not-directory') return toText(t('githubRootNotDirectory')).replace('{detail}', githubDetailText(detail) || '')
      if (safe === 'invalid-root') return toText(t('githubInvalidRoot')).replace('{detail}', githubDetailText(detail) || '')
      var line = githubDetailText(detail)
      return line ? t('githubCloneFailed') + '：' + line : t('githubCloneFailed')
    }

    // ── unified diff parsing ──────────────────────────────────────────────
    function stripDiffPrefix(path) {
      var text = toText(path).trim()
      if (!text) return ''
      if (text === '/dev/null') return ''
      if (text.length > 2 && (text.slice(0, 2) === 'a/' || text.slice(0, 2) === 'b/')) return text.slice(2)
      return text
    }

    /** Path of a `diff --git a/x b/x` header; the `+++` line refines it later. */
    function pathFromDiffHeader(rest) {
      var text = toText(rest)
      var match = / b\/(.+)$/.exec(text)
      if (match) return match[1]
      var plain = / a\/(.+)$/.exec(text)
      return plain ? plain[1] : ''
    }

    function parseUnifiedDiff(text) {
      var body = toText(text)
      // Git output on this profile arrives with a UTF-8 BOM and CRLF endings;
      // both would otherwise leak into the first line and every line number.
      if (body.length > 0 && body.charCodeAt(0) === 0xfeff) body = body.slice(1)
      var rows = []
      var filePaths = []
      var summary = { oldPath: '', newPath: '' }
      var oldLine = 0
      var newLine = 0
      var fileIndex = -1
      if (!body) return { rows: rows, summary: summary, filePaths: filePaths }

      var lines = body.split(/\r?\n/)
      // A trailing newline produces one empty element that is not a diff line.
      if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()

      function pushRow(row) {
        if (fileIndex >= 0) row.file = fileIndex
        rows.push(row)
      }

      for (var index = 0; index < lines.length; index += 1) {
        var line = lines[index]
        if (line.slice(0, 11) === 'diff --git ') {
          filePaths.push(pathFromDiffHeader(line.slice(11)))
          fileIndex = filePaths.length - 1
          continue
        }
        if (line.slice(0, 6) === 'index ') continue
        if (line.slice(0, 13) === 'new file mode') continue
        if (line.slice(0, 17) === 'deleted file mode') continue
        if (line.slice(0, 8) === 'old mode') continue
        if (line.slice(0, 8) === 'new mode') continue
        if (line.slice(0, 16) === 'similarity index') continue
        if (line.slice(0, 11) === 'rename from') continue
        if (line.slice(0, 9) === 'rename to') continue
        if (line.slice(0, 4) === '--- ') {
          summary.oldPath = line.slice(4)
          continue
        }
        if (line.slice(0, 4) === '+++ ') {
          summary.newPath = line.slice(4)
          if (fileIndex >= 0 && !filePaths[fileIndex]) filePaths[fileIndex] = stripDiffPrefix(line.slice(4))
          continue
        }
        if (line.slice(0, 2) === '@@') {
          var match = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line)
          if (match) {
            oldLine = toNumber(match[1]) || 0
            newLine = toNumber(match[2]) || 0
          }
          pushRow({ kind: 'hunk', text: line, oldNo: null, newNo: null })
          continue
        }
        if (line === '') {
          pushRow({ kind: 'context', text: '', oldNo: oldLine, newNo: newLine })
          oldLine += 1
          newLine += 1
          continue
        }
        var marker = line.charAt(0)
        if (marker === '+') {
          pushRow({ kind: 'add', text: line.slice(1), oldNo: null, newNo: newLine })
          newLine += 1
          continue
        }
        if (marker === '-') {
          pushRow({ kind: 'del', text: line.slice(1), oldNo: oldLine, newNo: null })
          oldLine += 1
          continue
        }
        if (marker === '\\') {
          pushRow({ kind: 'meta', text: line, oldNo: null, newNo: null })
          continue
        }
        pushRow({ kind: 'context', text: marker === ' ' ? line.slice(1) : line, oldNo: oldLine, newNo: newLine })
        oldLine += 1
        newLine += 1
      }
      return { rows: rows, summary: summary, filePaths: filePaths }
    }

    function diffSummaryText(summary, fallbackPath) {
      var oldPath = stripDiffPrefix(summary && summary.oldPath)
      var newPath = stripDiffPrefix(summary && summary.newPath)
      if (oldPath && newPath && oldPath !== newPath) return oldPath + '  →  ' + newPath
      return newPath || oldPath || toText(fallbackPath)
    }

    // ── change grouping / badges ──────────────────────────────────────────
    function letterOf(value) {
      var text = toText(value)
      return text.length > 0 ? text.charAt(0).toUpperCase() : ''
    }

    function groupFiles(state) {
      var groups = []
      var files = state && state.files && typeof state.files.length === 'number' ? state.files : []
      var buckets = { staged: [], unstaged: [], untracked: [], conflict: [] }
      for (var index = 0; index < files.length; index += 1) {
        var file = files[index]
        if (!file || typeof file !== 'object') continue
        if (typeof file.path !== 'string' || file.path.length === 0) continue
        if (file.conflicted === true) buckets.conflict.push(file)
        else if (file.untracked === true) buckets.untracked.push(file)
        else {
          if (file.staged === true) buckets.staged.push(file)
          if (file.unstaged === true) buckets.unstaged.push(file)
        }
      }
      var order = [
        { key: 'staged', title: 'staged' },
        { key: 'unstaged', title: 'unstaged' },
        { key: 'untracked', title: 'untracked' },
        { key: 'conflict', title: 'conflict' }
      ]
      for (var at = 0; at < order.length; at += 1) {
        var group = order[at]
        var list = buckets[group.key]
        if (list && list.length > 0) groups.push({ key: group.key, title: group.title, files: list })
      }
      return groups
    }

    function statusLetter(file, groupKey) {
      if (groupKey === 'untracked') return '?'
      if (groupKey === 'conflict') return '!'
      if (groupKey === 'staged') return letterOf(file.index) || letterOf(file.worktree) || 'M'
      return letterOf(file.worktree) || letterOf(file.index) || 'M'
    }

    function badgeToneClass(letter) {
      if (letter === 'A') return 'gitbar-badge-add'
      if (letter === 'D') return 'gitbar-badge-del'
      if (letter === '?') return 'gitbar-badge-new'
      if (letter === '!' || letter === 'U') return 'gitbar-badge-conflict'
      return 'gitbar-badge-mod'
    }

    function pillTitle(state, notRepo, failed) {
      var parts = []
      if (state) {
        var branch = state.detached
          ? translate('detached') + ' ' + toText(state.head)
          : toText(state.branch) || toText(state.head)
        if (branch) parts.push(branch)
        if (state.upstream) {
          var track = toText(state.upstream)
          var counters = []
          if (toNumber(state.ahead) > 0) counters.push('↑' + toNumber(state.ahead))
          if (toNumber(state.behind) > 0) counters.push('↓' + toNumber(state.behind))
          if (counters.length > 0) track += ' ' + counters.join(' ')
          parts.push(track)
        }
        var counts = state.counts || {}
        var all = toNumber(counts.all) || 0
        if (all > 0) {
          parts.push(translate('changes') + ' ' + all)
          var detail = []
          if (toNumber(counts.staged) > 0) detail.push(translate('staged') + ' ' + toNumber(counts.staged))
          if (toNumber(counts.unstaged) > 0) detail.push(translate('unstaged') + ' ' + toNumber(counts.unstaged))
          if (toNumber(counts.untracked) > 0) detail.push(translate('untracked') + ' ' + toNumber(counts.untracked))
          if (toNumber(counts.conflicted) > 0) detail.push(translate('conflict') + ' ' + toNumber(counts.conflicted))
          if (detail.length > 0) parts.push('(' + detail.join(' · ') + ')')
        } else {
          parts.push(translate('clean'))
        }
      } else if (notRepo) {
        parts.push(translate('notRepo'))
      } else if (failed) {
        parts.push(translate('error'))
      } else {
        parts.push(translate('loading'))
      }
      if (failed && state) parts.push(translate('error'))
      return parts.join(' · ')
    }

    /** Map a switch failure to the line the picker shows. */
    function switchFailureText(reason, t) {
      if (reason === 'conflicts') return t('conflicts')
      if (reason === 'not-a-repository') return t('notRepo')
      if (reason === 'confirm-required') return t('stashConfirmRequired')
      return t('switchFailed')
    }

    // ── glyphs ────────────────────────────────────────────────────────────
    function branchGlyph(size) {
      var box = size || 13
      return h(
        'svg',
        { width: box, height: box, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M5 4.6v6.8', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
        h('path', { d: 'M5 7.4c0 2.6 6 0.6 6 3.2', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
        h('circle', { cx: 5, cy: 3.2, r: 1.5, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('circle', { cx: 5, cy: 12.6, r: 1.5, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('circle', { cx: 11.2, cy: 12.6, r: 1.5, stroke: 'currentColor', strokeWidth: 1.3 })
      )
    }

    function graphGlyph(size) {
      var box = size || 13
      return h(
        'svg',
        { width: box, height: box, viewBox: '0 0 16 16', fill: 'currentColor', focusable: 'false', 'aria-hidden': 'true' },
        h('circle', { cx: 4, cy: 3.5, r: 1.8 }),
        h('circle', { cx: 4, cy: 12.5, r: 1.8 }),
        h('circle', { cx: 12, cy: 4.5, r: 1.8 }),
        h('path', { d: 'M4 5.4v5.2', stroke: 'currentColor', strokeWidth: 1.6, fill: 'none' }),
        h('path', { d: 'M12 6.4v1.4a2 2 0 0 1-2 2H4', stroke: 'currentColor', strokeWidth: 1.6, fill: 'none' })
      )
    }

    /** Two linked checkouts: the repository and one extra worktree. */
    function worktreeGlyph(size) {
      var box = size || 13
      return h(
        'svg',
        { width: box, height: box, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        h('rect', { x: 1.6, y: 2.4, width: 6, height: 4.6, rx: 1.1, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('rect', { x: 8.4, y: 9, width: 6, height: 4.6, rx: 1.1, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { d: 'M4.6 7v2.4a2 2 0 0 0 2 2h1.8', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' })
      )
    }

    /** A stack of shelves: the stash view. */
    function stashGlyph(size) {
      var box = size || 13
      return h(
        'svg',
        { width: box, height: box, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        h('rect', { x: 2, y: 3, width: 12, height: 3.2, rx: 0.9, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('rect', { x: 2, y: 8, width: 12, height: 3.2, rx: 0.9, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { d: 'M4.5 13.6h7', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' })
      )
    }

    function caretGlyph(open) {
      return h(
        'span',
        { className: 'gitbar-caret' + (open ? ' gitbar-caret-open' : ''), 'aria-hidden': 'true' },
        h(
          'svg',
          { width: 10, height: 10, viewBox: '0 0 16 16', fill: 'none', focusable: 'false' },
          h('path', { d: 'M4.5 6.5l3.5 3.5 3.5-3.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })
        )
      )
    }

    function refreshGlyph() {
      return h(
        'svg',
        { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M13 8a5 5 0 1 1-1.7-3.8', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
        h('path', { d: 'M13.2 2.4v2.9h-2.9', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' })
      )
    }

    function closeGlyph() {
      return h(
        'svg',
        { width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' })
      )
    }

    // ── styles (theme tokens only, class prefix gitbar-) ──────────────────
    var CSS = [
      '.gitbar-root{display:inline-flex;align-items:center;min-width:0;max-width:220px;line-height:0;vertical-align:middle}',
      '.gitbar-pill{display:inline-flex;align-items:center;gap:5px;box-sizing:border-box;height:26px;max-width:220px;min-width:0;padding:0 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:13px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;font-weight:500;line-height:1;cursor:pointer;flex:0 1 auto;vertical-align:middle;transition:background-color 120ms ease}',
      '.gitbar-pill:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-pill:active{transform:scale(.99)}',
      '.gitbar-pill:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-pill-open{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-glyph{display:inline-flex;flex:0 0 auto;align-items:center;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-refbar{display:flex;align-items:center;gap:6px;padding:2px 8px 6px;flex-wrap:wrap;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-refbar-label{font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-refselect{max-width:150px;height:22px;font:inherit;font-size:11px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:6px;padding:0 4px}',
      '.gitbar-branch{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.2}',
      '.gitbar-branch-muted{color:var(--dsw-alias-label-secondary);font-weight:400}',
      '.gitbar-dot{width:6px;height:6px;border-radius:50%;flex:0 0 auto;background:var(--dsw-alias-state-idle-primary)}',
      '.gitbar-dot-warn{background:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-dot-error{background:var(--dsw-alias-state-error-primary)}',
      '.gitbar-count{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;font-size:11.5px}',
      '.gitbar-count-warn{color:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-count-error{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-pulse{will-change:opacity;animation:gitbar-pulse 120ms ease both}',
      '@keyframes gitbar-pulse{from{opacity:.45}to{opacity:1}}',
      '[data-phase="hero"] [class*="composerHero"],[class*="composerHero"]{gap:28px !important;padding-bottom:56px !important}',
      '[data-phase="hero"] [class*="heroWorkspaceRow"],[class*="heroWorkspaceRow"]{margin-top:18px !important;padding-bottom:8px !important}',
      '[class*="composerStack"]{--dsh-composer-stack-gap:14px !important;gap:14px !important}',
      '[class*="WOwLGG_stack"]{gap:22px !important}',
      '[class*="WOwLGG_root"]{padding-top:20px !important;padding-bottom:12px !important}',
      // The suggestion line rides the composer's own layout instead of viewport
      // coordinates: the workspace row (its slot's parent) becomes the
      // containing block, so every draft/attachment/window/sidebar change
      // repositions it in the same layout pass — no measurement, no resize
      // listener, no one-frame jump. Without that row (an unknown future shell)
      // the line simply stays in flow at the row's right edge.
      '[class*="heroWorkspaceRow"]{position:relative !important}',
      '.gitbar-suggest-wrap{display:flex;justify-content:center;max-width:100%;padding:0;z-index:2147483000;pointer-events:none}',
      '[class*="heroWorkspaceRow"] .gitbar-suggest-wrap{position:absolute;left:50%;bottom:calc(100% + 10px);transform:translateX(-50%);width:min(760px,100%)}',
      '.gitbar-suggest-wrap .gitbar-suggest{pointer-events:auto}',
      '.gitbar-suggest{position:relative;display:flex;align-items:center;gap:8px;max-width:760px;width:100%;box-sizing:border-box;padding:4px 2px;border:none;border-radius:0;background:transparent;color:var(--dsw-alias-label-tertiary);opacity:.88;font:inherit;font-size:13px;text-align:left;cursor:pointer;transition:color 120ms ease,opacity 120ms ease}',
      '.gitbar-suggest:hover,.gitbar-suggest-hover{background:transparent;color:var(--dsw-alias-label-primary);opacity:1}',
      '.gitbar-suggest:hover .gitbar-suggest-title,.gitbar-suggest-hover .gitbar-suggest-title{color:var(--dsw-alias-brand-primary);text-decoration:underline}',
      '.gitbar-suggest-applied .gitbar-suggest-title{color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-suggest-source{flex:0 0 auto;display:inline-flex;align-items:center;color:var(--dsw-alias-label-tertiary);opacity:.72}',
      '.gitbar-suggest:hover .gitbar-suggest-source,.gitbar-suggest-hover .gitbar-suggest-source{opacity:1;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-suggest-source-remote{color:var(--dsw-alias-label-tertiary)}',
      '.gitbar-suggest-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:500}',
      '.gitbar-suggest-hint{flex:0 0 auto;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}',
      '.gitbar-suggest-detail{position:absolute;left:8px;bottom:calc(100% + 6px);max-width:460px;padding:7px 10px;border-radius:8px;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);box-shadow:0 8px 22px color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent);font-size:11px;line-height:1.5;white-space:normal;color:var(--dsw-alias-label-primary);z-index:30;pointer-events:none}',
      '.gitbar-panel{position:fixed;box-sizing:border-box;display:flex;flex-direction:column;min-height:0;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:12px;box-shadow:0 12px 32px color-mix(in srgb, var(--dsw-alias-label-primary) 20%, transparent);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:1.45;overflow:hidden;text-align:left;transform-origin:top right}',
      '.gitbar-panel-anim{will-change:transform,opacity;animation:gitbar-panel-in 150ms cubic-bezier(0.2,0,0,1) both}',
      '.gitbar-panel-closing{will-change:transform,opacity;animation:gitbar-panel-out 120ms cubic-bezier(0.2,0,0,1) both;pointer-events:none}',
      '@keyframes gitbar-panel-in{from{opacity:0;transform:translateY(-4px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}',
      '@keyframes gitbar-panel-out{from{opacity:1;transform:translateY(0) scale(1)}to{opacity:0;transform:translateY(-4px) scale(.98)}}',
      '.gitbar-panelhead{display:flex;align-items:center;gap:6px;flex:0 0 auto;padding:7px 8px;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-headglyph{display:inline-flex;flex:0 0 auto;align-items:center;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-headglyph.gitbar-graph-open{border:none;background:transparent;padding:0;cursor:pointer;margin-right:6px}',
      '.gitbar-headglyph.gitbar-graph-open:hover{color:var(--dsw-alias-brand-primary)}',
      '.gitbar-branchbtn{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;padding:1px 4px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-weight:600;font-size:12.5px;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}',
      '.gitbar-branchbtn:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-branchbtn:active{transform:scale(.99)}',
      '.gitbar-branchbtn:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-branchbtn-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-caret{display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-label-secondary);transition:transform 120ms ease}',
      '.gitbar-caret-open{transform:rotate(180deg)}',
      '.gitbar-headmeta{display:inline-flex;align-items:center;gap:5px;min-width:0;flex:0 1 auto;overflow:hidden;color:var(--dsw-alias-label-secondary);font-size:11px;white-space:nowrap}',
      '.gitbar-upstream{overflow:hidden;text-overflow:ellipsis;min-width:0}',
      '.gitbar-ahead{color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-behind{color:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-spacer{flex:1 1 auto;min-width:4px}',
      '.gitbar-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;flex:0 0 auto;height:22px;min-width:22px;padding:0 6px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;line-height:1;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}',
      '.gitbar-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.gitbar-btn:active{transform:scale(.99)}',
      '.gitbar-btn:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-btn svg{display:block}',
      '.gitbar-flash{flex:0 0 auto;padding:5px 10px;font-size:11.5px;color:var(--dsw-alias-state-success-primary);animation:gitbar-flash-out 1600ms ease both}',
      '@keyframes gitbar-flash-out{0%{opacity:1}70%{opacity:1}100%{opacity:0}}',
      '.gitbar-chips{display:flex;flex-wrap:wrap;gap:6px;flex:0 0 auto;padding:7px 9px 0}',
      '.gitbar-chip{font-size:11px;line-height:1.5;padding:0 7px;border-radius:9px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.gitbar-chip-error{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-body{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}',
      '.gitbar-body-back{will-change:transform,opacity;animation:gitbar-back-in 180ms cubic-bezier(0.2,0,0,1) both}',
      '@keyframes gitbar-back-in{from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:none}}',
      '.gitbar-body-forward{will-change:transform,opacity;animation:gitbar-forward-in 180ms cubic-bezier(0.2,0,0,1) both}',
      '@keyframes gitbar-forward-in{from{opacity:0;transform:translateX(10px)}to{opacity:1;transform:none}}',
      '.gitbar-body-forward .gitbar-commit-detail{animation:none}',
      '.gitbar-list{padding:4px 5px 6px}',
      '.gitbar-group{display:flex;align-items:center;gap:6px;padding:6px 6px 3px;font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-grouptitle{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-groupstage{flex:0 0 auto;padding:0 6px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10px;font-weight:500;line-height:15px;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}',
      '.gitbar-groupstage:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.gitbar-groupstage:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-groupstage:disabled{cursor:default;opacity:.55}',
      '.gitbar-row{display:flex;align-items:center;gap:7px;width:100%;box-sizing:border-box;padding:4px 6px;border:none;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}',
      '.gitbar-row:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-rowactions{display:inline-flex;align-items:center;gap:1px;flex:0 0 auto;opacity:0;transition:opacity 120ms ease}',
      '.gitbar-row:hover .gitbar-rowactions,.gitbar-row:focus-within .gitbar-rowactions{opacity:1}',
      '.gitbar-rowact{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}',
      '.gitbar-rowact:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.gitbar-rowact:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-rowact-danger:hover:not(:disabled){color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-rowact:disabled{cursor:default;opacity:.45}',
      '.gitbar-row-busy{opacity:.7}',
      '.gitbar-file{padding-right:2px}',
      '.gitbar-row:active{transform:scale(.99)}',
      '.gitbar-row:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-badge{flex:0 0 auto;width:13px;text-align:center;font-family:ui-monospace,"Cascadia Code",Consolas,monospace;font-size:11px;font-weight:700;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-badge-add{color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-badge-del{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-badge-new{color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-badge-conflict{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-badge-mod{color:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-file{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-dir{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:11px}',
      '.gitbar-stat{flex:0 0 auto;display:inline-flex;gap:6px;margin-left:auto;padding-left:6px;font-size:11px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-addstat{color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-delstat{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-empty{padding:20px 12px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-muted{color:var(--dsw-alias-label-secondary)}',
      '.gitbar-commits{flex:0 0 auto;border-top:1px solid var(--dsw-alias-border-l1);padding:4px 5px 5px}',
      '.gitbar-commitstoggle{display:flex;align-items:center;gap:6px;width:100%;box-sizing:border-box;padding:4px 6px;border:none;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;font-weight:600;text-align:left;cursor:pointer;transition:background-color 120ms ease}',
      '.gitbar-commitstoggle:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-commitstoggle:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-commitstitle{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-commitschev{flex:0 0 auto;display:inline-block;transition:transform 120ms ease}',
      '.gitbar-commitschev-open{transform:rotate(90deg)}',
      '.gitbar-commitlist{padding:2px 0 0;overflow-x:hidden}',
      '.gitbar-commits-shell{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;overflow:hidden;transition:grid-template-rows 180ms cubic-bezier(0.2,0,0,1),opacity 180ms cubic-bezier(0.2,0,0,1),visibility 0s linear 180ms}',
      '.gitbar-commits-shell-open{grid-template-rows:1fr;opacity:1;visibility:visible;transition:grid-template-rows 180ms cubic-bezier(0.2,0,0,1),opacity 180ms cubic-bezier(0.2,0,0,1),visibility 0s}',
      '.gitbar-commits-clip{min-height:0;min-width:0;overflow:hidden}',
      '.gitbar-commit{display:flex;align-items:baseline;gap:7px;width:100%;box-sizing:border-box;padding:2px 6px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;text-align:left;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}',
      '.gitbar-commit:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-commit:active{transform:scale(.99)}',
      '.gitbar-commit:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-hash{flex:0 0 auto;font-family:ui-monospace,"Cascadia Code",Consolas,monospace;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-subject{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-when{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-size:11px}',
      '.gitbar-picker{display:flex;flex-direction:column;min-height:0;animation:gitbar-picker-in 140ms cubic-bezier(0.2,0,0,1) both}',
      '@keyframes gitbar-picker-in{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}',
      '.gitbar-picker-head{display:flex;align-items:center;gap:6px;padding:5px 8px;border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:600}',
      '.gitbar-branch-search{box-sizing:border-box;width:calc(100% - 16px);margin:6px 8px 0}',
      '.gitbar-picker-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-picker-rows{display:flex;flex-direction:column;padding:4px 5px 6px}',
      '.gitbar-picker-row{animation:gitbar-row-in 140ms cubic-bezier(0.2,0,0,1) both}',
      '@keyframes gitbar-row-in{from{opacity:0;transform:translateY(-2px)}to{opacity:1;transform:none}}',
      '.gitbar-branchrow{display:flex;align-items:center;gap:7px;width:100%;box-sizing:border-box;padding:5px 6px;border:none;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}',
      '.gitbar-branchrow:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-branchrow:active:not(:disabled){transform:scale(.99)}',
      '.gitbar-branchrow:disabled{cursor:default;opacity:.75}',
      '.gitbar-branchrow:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-check{flex:0 0 auto;width:12px;text-align:center;color:var(--dsw-alias-brand-primary);font-size:11px;font-weight:700}',
      '.gitbar-branchrow-main{display:flex;flex-direction:column;gap:1px;flex:1 1 auto;min-width:0}',
      '.gitbar-branchrow-name{display:flex;align-items:baseline;gap:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-branchrow-up{color:var(--dsw-alias-label-secondary);font-size:10.5px;overflow:hidden;text-overflow:ellipsis}',
      '.gitbar-branchrow-sub{color:var(--dsw-alias-label-secondary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-branchrow-when{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-size:11px}',
      '.gitbar-busy{flex:0 0 auto;width:10px;height:10px;border-radius:50%;border:1.5px solid var(--dsw-alias-brand-primary);border-top-color:transparent;animation:gitbar-spin 700ms linear infinite}',
      '@keyframes gitbar-spin{to{transform:rotate(360deg)}}',
      '@keyframes gitbar-panel-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(-2px) scale(.98)}}',
      '.gitbar-avatar-panel-closing{animation:gitbar-panel-out 120ms cubic-bezier(.4,0,1,1) both}',
      '.gitbar-picker-error{display:flex;align-items:flex-start;gap:6px;margin:4px 8px 6px;padding:6px 8px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:8px;color:var(--dsw-alias-state-error-primary);font-size:11.5px}',
      '.gitbar-picker-errmsg{flex:1 1 auto;min-width:0;white-space:pre-wrap}',
      '.gitbar-switch-detail{flex:1 1 auto;min-width:0;margin:0;max-height:96px;overflow:auto;font-family:ui-monospace,"Cascadia Code",Consolas,monospace;font-size:11px;color:var(--dsw-alias-label-secondary);white-space:pre-wrap}',
      '.gitbar-commit-detail{display:flex;flex-direction:column;gap:6px;padding:6px 8px 8px;min-height:0;animation:gitbar-detail-in 180ms cubic-bezier(0.2,0,0,1) both}',
      '@keyframes gitbar-detail-in{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:none}}',
      '.gitbar-commit-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.gitbar-commit-hash{font-family:ui-monospace,"Cascadia Code",Consolas,monospace;font-size:11.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-commit-subject{font-weight:600;font-size:12.5px;overflow-wrap:anywhere}',
      '.gitbar-commit-meta{font-size:11px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.gitbar-commit-body{font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}',
      '.gitbar-files{border-top:1px solid var(--dsw-alias-border-l1);padding-top:4px;display:flex;flex-direction:column}',
      '.gitbar-files-title{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary);padding:2px 4px}',
      '.gitbar-filelink{display:flex;align-items:center;gap:7px;width:100%;box-sizing:border-box;padding:3px 5px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;text-align:left;cursor:pointer;transition:background-color 120ms ease,color 120ms ease}',
      '.gitbar-filelink:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-filelink:active{transform:scale(.99)}',
      '.gitbar-filelink:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-filelink-path{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-review{flex:0 0 auto;min-width:0}',
      '.gitbar-reviewhead{position:sticky;top:0;left:0;z-index:2;display:flex;align-items:center;gap:6px;width:100%;box-sizing:border-box;padding:6px 8px;background:var(--dsw-alias-bg-overlay);border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-path{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,"Cascadia Code",Consolas,monospace;font-size:11.5px;color:var(--dsw-alias-label-primary)}',
      '.gitbar-diff{flex:0 0 auto;width:max-content;min-width:100%;box-sizing:border-box;background:var(--dsw-alias-bg-base)}',
      '.gitbar-diffhead{position:sticky;left:0;z-index:1;padding:4px 9px;border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:11px;font-family:ui-monospace,"Cascadia Code",Consolas,monospace;white-space:nowrap}',
      '.gitbar-diff-files{display:flex;flex-direction:column}',
      '.gitbar-diff-file{display:flex;flex-direction:column}',
      '.gitbar-diff-filehead{position:sticky;left:0;z-index:1;padding:4px 9px;border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:11px;font-family:ui-monospace,"Cascadia Code",Consolas,monospace;white-space:nowrap;background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-difflines{font-family:ui-monospace,"Cascadia Code",Consolas,monospace;font-size:12px;line-height:1.5}',
      '.gitbar-line{display:flex;align-items:flex-start;white-space:pre}',
      '.gitbar-ln{flex:0 0 auto;width:32px;padding-right:5px;text-align:right;color:var(--dsw-alias-label-secondary);opacity:.65;user-select:none;-webkit-user-select:none;font-variant-numeric:tabular-nums}',
      '.gitbar-sig{flex:0 0 auto;width:9px;text-align:center;color:var(--dsw-alias-label-secondary);user-select:none;-webkit-user-select:none}',
      '.gitbar-code{flex:0 0 auto;padding-right:14px;color:var(--dsw-alias-label-primary)}',
      '.gitbar-line-add{background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 14%, transparent)}',
      '.gitbar-line-del{background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 14%, transparent)}',
      '.gitbar-line-hunk{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-line-hunk .gitbar-code{color:var(--dsw-alias-label-secondary)}',
      '.gitbar-line-meta .gitbar-code{color:var(--dsw-alias-label-secondary);font-style:italic}',
      '.gitbar-foot{flex:0 0 auto;padding:4px 9px;border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:11px}',
      '.gitbar-sidebar{display:flex;flex-direction:column;min-height:0;height:100%;box-sizing:border-box;color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:1.45;text-align:left}',
      '.gitbar-sidebar-body{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}',
      '.gitbar-graph{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;box-sizing:border-box;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1.45;text-align:left;--gitbar-lane-w:22px;--gitbar-lane-0:var(--dsw-alias-brand-primary);--gitbar-lane-1:var(--dsw-alias-state-success-primary);--gitbar-lane-2:var(--dsw-alias-state-warn-primary);--gitbar-lane-3:var(--dsw-alias-state-error-primary);--gitbar-lane-4:var(--dsw-alias-state-idle-primary);--gitbar-lane-5:#7f9fbf;--gitbar-lane-6:#b08cb8;--gitbar-lane-7:#9aa08a;animation:gitbar-graph-in 180ms cubic-bezier(0.2,0,0,1) both}',
      '@keyframes gitbar-graph-in{from{opacity:0;transform:translateX(10px)}to{opacity:1;transform:none}}',
      '.gitbar-graph-table{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}',
      '.gitbar-graph-toolbar{display:flex;align-items:center;gap:6px;flex:0 0 auto;padding:6px 8px;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-graph-current{flex:0 0 auto;border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:transparent;font-weight:600}',
      '.gitbar-graph-current-detached{border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary);cursor:pointer}',
      '.gitbar-graph-current-detached:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-graph-back{flex:0 0 auto;padding:1px 8px;margin-right:2px}',
      '.gitbar-graph-escape{flex:0 0 auto;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:1px 8px;border-color:var(--dsw-alias-state-warn-primary);color:var(--dsw-alias-state-warn-primary);font-weight:600}',
      '.gitbar-graph-escape:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-spacer{flex:1 1 auto}',
      '.gitbar-graph-status{display:flex;align-items:flex-start;gap:6px;flex:0 0 auto;padding:5px 8px;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:11px;animation:gitbar-graph-row-in 140ms ease both}',
      '.gitbar-graph-status-ok{color:var(--dsw-alias-state-success-primary);animation:gitbar-flash-out 1600ms ease both}',
      '.gitbar-graph-status-error{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-graph-status-text{flex:1 1 auto;min-width:0;white-space:pre-wrap}',
      '.gitbar-graph-status-detail{margin:2px 0 0;max-height:82px;overflow:auto;font-family:ui-monospace,"Cascadia Code",Consolas,monospace;font-size:10.5px;line-height:1.4;white-space:pre-wrap;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-body-graph{overflow:hidden}',
      '.gitbar-graph-body{position:relative;flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent}',
      '.gitbar-graph-body:focus-visible{outline:none;box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-body::-webkit-scrollbar{width:8px;height:8px}',
      '.gitbar-graph-body::-webkit-scrollbar-track{background:transparent}',
      '.gitbar-graph-body::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:4px}',
      '.gitbar-graph-body::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-label-secondary)}',
      '.gitbar-graph-canvas{position:absolute;top:0;left:8px;pointer-events:none}',
      '.gitbar-graph-rows{position:relative;z-index:1}',
      '.gitbar-graph-item{display:flex;flex-direction:column;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-graph-row{display:grid;grid-template-columns:var(--gitbar-lane-w) minmax(0,1fr) 68px 96px 56px;gap:8px;align-items:center;height:34px;box-sizing:border-box;padding:0 8px;margin:0;border:none;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;animation:gitbar-graph-row-in 160ms ease both;transition:background-color 120ms ease}',
      '.gitbar-graph-row:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-graph-row:focus-visible{outline:none;box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-row-head{box-shadow:inset 2px 0 0 0 var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-row-current{box-shadow:inset 3px 0 0 0 var(--dsw-alias-brand-primary);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, transparent)}',
      '.gitbar-graph-row-current:hover{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent)}',
      '.gitbar-graph-now{flex:0 0 auto;margin-left:2px;padding:0 4px;border-radius:4px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-overlay);font-size:9.5px;line-height:14px;font-weight:600}',
      '.gitbar-graph-lane{display:block;height:34px}',
      '.gitbar-graph-desc{display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden}',
      '.gitbar-graph-subject{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-graph-chip{flex:0 0 auto;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px;line-height:15px;padding:0 5px;border-radius:4px;border:1px solid transparent;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);cursor:pointer;font-family:inherit}',
      '.gitbar-graph-chip-head{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-overlay)}',
      '.gitbar-graph-chip-current{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);background:transparent}',
      '.gitbar-graph-chip-branch{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);background:transparent}',
      '.gitbar-graph-chip-remote,.gitbar-graph-chip-tag{border-color:transparent;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}',
      '.gitbar-graph-chip:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-graph-chip-head:hover{background:var(--dsw-alias-brand-primary);opacity:.9}',
      '.gitbar-graph-chip:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-date{color:var(--dsw-alias-label-secondary);font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right}',
      '.gitbar-graph-author{color:var(--dsw-alias-label-secondary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-graph-hash{color:var(--dsw-alias-label-secondary);font-family:ui-monospace,"Cascadia Code",Consolas,monospace;font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-graph-skeleton{display:grid;grid-template-columns:var(--gitbar-lane-w) minmax(0,1fr) 68px;gap:8px;align-items:center;height:34px;padding:0 8px;border-bottom:1px solid var(--dsw-alias-border-l1);animation:gitbar-skeleton-pulse 900ms ease-in-out infinite alternate}',
      '.gitbar-graph-skeleton span{display:block;height:8px;border-radius:4px;background:var(--dsw-alias-bg-layer-2)}',
      '@keyframes gitbar-skeleton-pulse{from{opacity:.55}to{opacity:1}}',
      '@keyframes gitbar-graph-row-in{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}',
      '.gitbar-confirm{display:flex;align-items:center;gap:6px;padding:4px 8px 6px;font-size:11px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-1);animation:gitbar-confirm-in 140ms ease both}',
      '.gitbar-confirm-text{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '@keyframes gitbar-confirm-in{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}',
      '.gitbar-graph-empty{padding:22px 12px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-graph-reason{margin-top:3px;font-size:10.5px;color:var(--dsw-alias-label-tertiary);font-family:ui-monospace,"Cascadia Code",Consolas,monospace}',
      '@media (max-width:620px){.gitbar-graph-row{grid-template-columns:var(--gitbar-lane-w) minmax(0,1fr) 44px 56px}.gitbar-graph-author{display:none}.gitbar-graph-skeleton{grid-template-columns:var(--gitbar-lane-w) minmax(0,1fr) 44px}}',
      '.gitbar-sidebar-list{display:flex;flex-direction:column;min-height:0}',
      '.gitbar-sidebar-hint{padding:8px 10px 4px;font-size:11.5px;color:var(--dsw-alias-label-secondary);border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-chip-commit{flex:0 0 auto;font-family:ui-monospace,"Cascadia Code",Consolas,monospace}',
      '.gitbar-graph-search{position:relative;display:flex;align-items:center;flex:0 1 200px;min-width:64px}',
      '.gitbar-graph-searchinput{width:100%;box-sizing:border-box;height:22px;padding:0 20px 0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px}',
      '.gitbar-graph-searchinput::placeholder{color:var(--dsw-alias-label-tertiary)}',
      '.gitbar-graph-searchinput:focus{outline:none;border-color:var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-searchclear{position:absolute;right:2px;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border:none;border-radius:4px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer}',
      '.gitbar-graph-searchclear:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-graph-searchclear:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-count{flex:0 0 auto;padding:5px 8px 3px;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-graph-results{display:flex;flex-direction:column;min-width:0}',
      '.gitbar-graph-result{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:4px 8px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer;transition:background-color 120ms ease}',
      '.gitbar-graph-result:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-graph-result:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-result-hash{flex:0 0 auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-graph-result-subject{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-graph-result-author{flex:0 1 auto;max-width:32%;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:11px}',
      '.gitbar-graph-result-when{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-size:11px}',
      '.gitbar-graph-morewrap{display:flex;justify-content:center;padding:8px 0 10px}',
      '.gitbar-graph-more{flex:0 0 auto;padding:3px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer}',
      '.gitbar-graph-more:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.gitbar-graph-more:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-more:disabled{cursor:default;opacity:.6}',
      '@media (pointer: coarse){.gitbar-rowactions{opacity:1}}',
      '.gitbar-graph-commitbtn{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:24px;height:24px;box-sizing:border-box;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:7px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:1;cursor:pointer;transition:background-color 120ms ease,color 120ms ease,border-color 120ms ease}',
      '.gitbar-graph-commitbtn:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-commitbtn:active{transform:scale(.97)}',
      '.gitbar-graph-commitbtn:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-graph-commiticon{display:block;transform:translateY(-1px)}',
      '.gitbar-commitpanel{position:absolute;left:0;right:0;top:0;bottom:0;z-index:2;display:flex;flex-direction:column;gap:7px;box-sizing:border-box;padding:8px 9px 9px;background:var(--dsw-alias-bg-overlay);border-radius:inherit;overflow:auto;animation:gitbar-commitpanel-in 140ms cubic-bezier(0.2,0,0,1) both}',
      '@keyframes gitbar-commitpanel-in{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}',
      '.gitbar-commitpanel-head{display:flex;align-items:center;gap:6px;flex:0 0 auto}',
      '.gitbar-commitpanel-title{flex:1 1 auto;min-width:0;font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-commitpanel-field{display:flex;flex-direction:column;gap:3px;min-width:0;flex:0 0 auto}',
      '.gitbar-commitpanel-label{font-size:10.5px;color:var(--dsw-alias-label-secondary);font-weight:600}',
      '.gitbar-commitpanel-input{width:100%;box-sizing:border-box;min-width:0;padding:4px 7px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;resize:none}',
      'textarea.gitbar-commitpanel-input{min-height:44px}',
      '.gitbar-commitpanel-input:focus-visible{outline:none;border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-commitpanel-hint{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}',
      '.gitbar-commitpanel-note{font-size:11px;color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-commitpanel-status{padding:4px 7px;border-radius:7px;border:1px solid var(--dsw-alias-border-l2);font-size:11px;overflow-wrap:anywhere}',
      '.gitbar-commitpanel-status-ok{color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-commitpanel-status-warn{color:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-commitpanel-status-error{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-commitpanel-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:auto;flex:0 0 auto}',
      '.gitbar-commitpanel-btn{flex:0 1 auto}',
      '.gitbar-commitpanel-undo{flex:0 0 auto;padding:2px 4px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-state-error-primary);font:inherit;font-size:11px;cursor:pointer;transition:background-color 120ms ease}',
      '.gitbar-commitpanel-undo:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-commitpanel-undo:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-commitpanel-undo:disabled{cursor:default;opacity:.5}',
      '.gitbar-commitpanel-primary{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-overlay)}',
      '.gitbar-commitpanel-primary:hover{opacity:.92}',
      '.gitbar-github{display:flex;flex-direction:column;flex:0 0 auto;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-github-row{display:flex;align-items:center;gap:6px;min-width:0;padding:5px 8px}',
      '.gitbar-github-avatar{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;flex:0 0 auto;border-radius:50%;overflow:hidden;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:9px;font-weight:600}',
      '.gitbar-github-avatar img{width:100%;height:100%;object-fit:cover;display:block}',
      '.gitbar-github-name{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:600}',
      '.gitbar-github-meta{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-btn{flex:0 0 auto;padding:1px 8px;font-size:11px}',
      '.gitbar-github-primary{flex:0 0 auto;padding:1px 8px;font-size:11px;border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
      '.gitbar-github-caret{flex:0 0 auto;width:18px;height:18px;padding:0;border:none;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:10px;line-height:1;cursor:pointer}',
      '.gitbar-github-caret:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.gitbar-github-panel{display:flex;flex-direction:column;gap:6px;padding:2px 8px 8px;border-top:1px solid var(--dsw-alias-border-l1);animation:gitbar-github-in 140ms cubic-bezier(0.2,0,0,1) both}',
      '.gitbar-github-tabs{display:flex;gap:4px;flex:0 0 auto;padding-top:6px}',
      '.gitbar-github-tab{flex:0 0 auto;padding:1px 7px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer}',
      '.gitbar-github-tab:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.gitbar-github-tab-on{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:600}',
      '.gitbar-github-input{width:100%;box-sizing:border-box;height:24px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px}',
      '.gitbar-github-input:focus{outline:none;border-color:var(--dsw-alias-brand-primary)}',
      '.gitbar-github-hint{font-size:10.5px;line-height:1.45;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-gh{display:flex;flex-direction:column;gap:3px;padding:5px 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-github-gh-line{display:flex;align-items:center;gap:6px;min-width:0}',
      '.gitbar-github-gh-label{flex:0 0 auto;font-size:10.5px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.gitbar-github-gh-state{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-gh-state-ok{color:var(--dsw-alias-state-success-primary,var(--dsw-alias-label-secondary))}',
      '.gitbar-github-actions{display:flex;align-items:center;gap:6px;flex:0 0 auto}',
      '.gitbar-github-code{display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;font-weight:600;letter-spacing:.08em;padding:1px 8px;border:1px dashed var(--dsw-alias-border-l2);border-radius:6px;color:var(--dsw-alias-label-primary)}',
      '.gitbar-github-link{color:var(--dsw-alias-brand-primary);text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-link:hover{text-decoration:underline}',
      '.gitbar-github-repos{display:flex;flex-direction:column;max-height:132px;overflow-y:auto;overscroll-behavior:contain;border:1px solid var(--dsw-alias-border-l1);border-radius:6px}',
      '.gitbar-github-repo{display:flex;align-items:center;gap:6px;min-width:0;padding:3px 7px;border:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;text-align:left;cursor:pointer}',
      '.gitbar-github-repo:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-github-repo-on{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-github-repo-name{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-repo-desc{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-tag{flex:0 0 auto;padding:0 5px;border:1px solid var(--dsw-alias-border-l2);border-radius:5px;font-size:9.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-page-stack{display:flex;flex-direction:column;gap:10px}',
      '.gitbar-github-card{display:flex;flex-direction:column;gap:4px;min-width:0;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-github-page-stack .gitbar-github-account{gap:8px;row-gap:4px;flex-wrap:wrap}',
      '.gitbar-github-bio-inline{flex:1 1 220px;min-width:0;font-size:11px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-stats-inline{display:flex;flex-wrap:wrap;gap:10px;align-items:baseline;margin-left:auto;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-stat-inline{white-space:nowrap}',
      '.gitbar-github-page-stack .gitbar-github-meta-grid{display:flex;flex-wrap:wrap;gap:10px;align-items:center;border:none;padding:0;margin:0}',
      '.gitbar-github-page-stack .gitbar-github-meta-item{display:inline-flex;gap:4px;align-items:baseline}',
      '.gitbar-github-page-stack .gitbar-github-meta-label{font-size:10px;opacity:.78}',
      '.gitbar-github-page-stack .gitbar-github-meta-value{font-size:11px}',
      '.gitbar-github-profile-details{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-detail{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px}',
      '.gitbar-github-page-stack .gitbar-github-profile{gap:4px}',
      '.gitbar-github-page-stack .gitbar-github-profile-orgs{gap:2px;margin-top:2px}',
      '.gitbar-github-page-cols{display:flex;flex-direction:column;gap:12px;align-items:stretch}',
      '.gitbar-github-left .gitbar-github-profile{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,360px);gap:8px 28px;align-items:start}',
      '.gitbar-github-left .gitbar-github-profile-stats{grid-column:2;grid-row:1 / span 8;align-self:start;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 8px;font-size:11px}',
      '.gitbar-github-stat{display:flex;flex-direction:column;gap:1px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);min-width:0}',
      '.gitbar-github-stat-value{font-size:15px;font-weight:650;line-height:1.1;color:var(--dsw-alias-label-primary)}',
      '.gitbar-github-stat-label{font-size:10px;line-height:1.2;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.gitbar-contrib{display:flex;flex-direction:column;gap:6px;min-width:0}',
      '.gitbar-contrib-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.gitbar-contrib-title{font-size:11.5px;font-weight:600}',
      '.gitbar-contrib-legend{display:flex;align-items:center;gap:3px;margin-left:auto;font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-contrib-scroll{width:100%;overflow-x:hidden;padding-bottom:2px}',
      '.gitbar-contrib-grid{display:flex;gap:3px;width:100%;min-width:0}',
      '.gitbar-contrib-daylabels{display:flex;flex-direction:column;gap:3px;padding-top:14px;margin-right:2px;align-self:stretch}',
      '.gitbar-contrib-daylabel{flex:1 1 auto;display:flex;align-items:center;justify-content:flex-end;font-size:9px;line-height:1;color:var(--dsw-alias-label-secondary);width:22px}',
      '.gitbar-contrib-weeks{display:flex;flex-direction:column;gap:3px;flex:1 1 auto;min-width:0;width:100%}',
      '.gitbar-contrib-monthrow{display:grid;grid-template-columns:repeat(53,minmax(0,1fr));gap:3px;height:12px}',
      '.gitbar-contrib-weekcols{display:grid;grid-template-columns:repeat(53,minmax(0,1fr));gap:3px;width:100%}',
      '.gitbar-contrib-month{font-size:9px;line-height:12px;color:var(--dsw-alias-label-secondary);overflow:visible;white-space:nowrap}',
      '.gitbar-contrib-week{display:flex;flex-direction:column;gap:3px;min-width:0}',
      '.gitbar-contrib-cell{width:100%;height:auto;aspect-ratio:1;border-radius:2px;background:var(--dsw-alias-bg-layer-2);box-sizing:border-box}',
      '.gitbar-contrib-legend .gitbar-contrib-cell{width:11px;height:11px;aspect-ratio:auto;flex:0 0 auto}',
      '.gitbar-contrib-cell-l0{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-contrib-cell-l1{background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 25%, var(--dsw-alias-bg-layer-2))}',
      '.gitbar-contrib-cell-l2{background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, var(--dsw-alias-bg-layer-2))}',
      '.gitbar-contrib-cell-l3{background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 70%, var(--dsw-alias-bg-layer-2))}',
      '.gitbar-contrib-cell-l4{background:var(--dsw-alias-state-success-primary)}',
      '.gitbar-contrib-cell-empty{background:transparent}',
      '.gitbar-contrib-cell{animation:gitbar-row-in 140ms cubic-bezier(.2,0,0,1) both}',
      '.gitbar-contrib-empty{font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-contrib-skeleton{height:11px;width:100%;border-radius:2px;background:var(--dsw-alias-bg-layer-2);animation:gitbar-pulse 1.2s ease-in-out infinite}',
      '.gitbar-github-orgs-scope{display:flex;flex-direction:column;gap:4px;align-items:flex-start}',
      '.gitbar-github-page-cols{display:flex;flex-direction:column;gap:14px;align-items:stretch;width:100%}',
      '.gitbar-github-left{flex:1 1 auto;max-width:none;min-width:0;width:100%}',
      '.gitbar-github-right{flex:1 1 auto;min-width:0;width:100%;display:flex;flex-direction:column;gap:10px;padding-left:0;border-left:none}',
      '@media (max-width: 900px){.gitbar-github-page-cols{flex-direction:column}.gitbar-github-left{flex:1 1 auto;max-width:none;width:100%}.gitbar-github-right{border-left:none;padding-left:0;width:100%}}',
      '.gitbar-github-profile{display:flex;flex-direction:column;gap:3px;padding:4px 0 2px}',
      '.gitbar-github-profile-bio{font-size:11.5px;color:var(--dsw-alias-label-primary)}',
      '.gitbar-github-profile-facts{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '@keyframes gitbar-avatar-panel-in{from{opacity:0;transform:translateY(4px) scale(.98)}to{opacity:1;transform:none}}',
      '@keyframes gitbar-section-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}',
      '@keyframes gitbar-row-in{from{opacity:0;transform:translateY(2px)}to{opacity:1;transform:none}}',
      '@keyframes gitbar-spin{to{transform:rotate(360deg)}}',
      '.gitbar-avatar-panel:not(.gitbar-avatar-panel-closing){display:flex;flex-direction:column;overflow:hidden;animation:gitbar-avatar-panel-in 150ms cubic-bezier(.2,0,0,1) both}',
      '.gitbar-panel.gitbar-avatar-panel-closing{display:flex;flex-direction:column;overflow:hidden;animation:gitbar-panel-out 140ms cubic-bezier(.4,0,1,1) both}',
      '.gitbar-github-page-cols > *{animation:gitbar-section-in 120ms cubic-bezier(.2,0,0,1) both}',
      '.gitbar-github-page-cols > *:nth-child(2){animation-delay:40ms}',
      '.gitbar-github-repo-row,.gitbar-github-activity-row{animation:gitbar-row-in 140ms cubic-bezier(.2,0,0,1) both}',
      '.gitbar-github-tabpane{animation:gitbar-section-in 120ms cubic-bezier(.2,0,0,1) both}',
      '.gitbar-spin{display:inline-block;width:10px;height:10px;border:1.5px solid currentColor;border-top-color:transparent;border-radius:50%;animation:gitbar-spin 800ms linear infinite;vertical-align:middle}',
      '.gitbar-btn,.gitbar-github-chip,.gitbar-github-filter,.gitbar-github-repo-row,.gitbar-github-activity-row,.gitbar-avatar-entry,.gitbar-github-sort,.gitbar-github-org-row,.gitbar-github-tabbtn{transition:background-color 120ms ease,color 120ms ease,border-color 120ms ease}',
      '.gitbar-github-orgs-list{display:flex;flex-direction:column;gap:1px}',
      '.gitbar-github-org-row{display:flex;align-items:center;gap:6px;padding:2px 0;border:none;background:transparent;color:inherit;font:inherit;font-size:11px;text-align:left;cursor:pointer}',
      '.gitbar-github-org-row:hover{color:var(--dsw-alias-brand-primary)}',
      '.gitbar-github-org-avatar{flex:0 0 auto;width:20px;height:20px;border-radius:50%;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;background:var(--dsw-alias-bg-layer-2);font-size:9px}',
      '.gitbar-github-org-avatar img{width:100%;height:100%;object-fit:cover;display:block}',
      '.gitbar-github-tabs{display:flex;gap:4px;border-bottom:1px solid var(--dsw-alias-border-l1);padding-bottom:4px}',
      '.gitbar-github-tabbtn{padding:2px 8px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer}',
      '.gitbar-github-tabbtn-on{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-github-activity-stats{display:flex;flex-wrap:wrap;gap:4px}',
      '.gitbar-github-activity-row{display:flex;align-items:flex-start;gap:6px;padding:5px 2px;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-github-activity-icon{flex:0 0 auto;width:16px;height:16px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--dsw-alias-border-l2);font-size:9px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-activity-body{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}',
      '.gitbar-github-activity-text{font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-activity-time{font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-lastrefresh{font-size:10.5px;color:var(--dsw-alias-label-secondary);padding:0 0 6px}',
      '.gitbar-avatar-panel-head{display:flex;align-items:center;gap:6px;flex:0 0 auto;padding:6px 8px;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-avatar-panel-title{flex:1 1 auto;min-width:0;font-weight:600;font-size:12.5px}',
      '.gitbar-avatar-panel-body{display:flex;flex-direction:column;gap:6px;padding:8px;overflow:auto;min-height:0}',
      '.gitbar-avatar-panel-summary{display:flex;flex-direction:column;gap:6px}',
      '.gitbar-avatar-panel-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;padding-top:4px}',
      '.gitbar-github-lang-dot{flex:0 0 auto;width:8px;height:8px;border-radius:50%;display:inline-block}',
      '.gitbar-github-repo-lang{flex:0 0 auto;font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-repo-clone{display:flex;flex-direction:column;gap:3px;margin-top:4px}',
      '.gitbar-repo-clone-bar{height:4px;border-radius:2px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}',
      '.gitbar-repo-clone-bar > span{display:block;height:100%;background:var(--dsw-alias-brand-primary);transition:width 200ms linear}',
      '.gitbar-repo-clone-text{font-size:9.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-repo-topics{display:flex;flex-wrap:wrap;gap:3px}',
      '.gitbar-github-repo-topics .gitbar-github-chip{font-size:9px;line-height:14px;padding:0 4px}',
      '.gitbar-github-repos-filters{display:flex;flex-wrap:wrap;gap:4px}',
      '.gitbar-github-filter{cursor:pointer;background:transparent;font:inherit}',
      '.gitbar-github-filter-on{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
      '.gitbar-github-sort{padding:0 4px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;line-height:18px}',
      '.gitbar-github-top-langs{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-chip-ok{border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-github-link-btn{padding:0;border:none;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:10.5px;cursor:pointer;text-decoration:underline;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}',
      '.gitbar-github-profile-stats{font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-profile-links{display:flex;flex-wrap:wrap;gap:8px;min-width:0}',
      '.gitbar-github-profile-orgs{display:flex;flex-direction:column;gap:3px}',
      '.gitbar-github-profile-org{padding:0 5px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;font-size:10px;line-height:16px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-profile-hireable{display:flex}',
      '.gitbar-github-repos-head{display:flex;align-items:center;gap:8px;min-width:0}',
      '.gitbar-github-repos-title{font-weight:600;font-size:12.5px}',
      '.gitbar-github-repos-stats{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
      '.gitbar-github-repos-search{display:flex}',
      '.gitbar-github-repos-search .gitbar-github-input{width:100%}',
      '.gitbar-github-repos-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:6px;max-height:none;overflow:visible}',
      '.gitbar-github-repo-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;min-width:0}',
      '.gitbar-github-repo-row-clickable{cursor:pointer}',
      '.gitbar-github-repo-row-clickable:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-github-repo-row-clickable:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.gitbar-github-repo-chevron{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-size:14px;line-height:1}',
      '.gitbar-repo-card{display:flex;flex-direction:column;width:100%;max-height:min(80vh,640px);overflow:hidden;border-radius:12px;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);box-shadow:0 12px 32px rgba(0,0,0,.28);animation:gitbar-avatar-panel-in 150ms cubic-bezier(.2,0,0,1) both}',
      '.gitbar-repo-card-closing{animation:gitbar-panel-out 140ms cubic-bezier(.4,0,1,1) both}',
      '.gitbar-repo-head{display:flex;align-items:flex-start;gap:8px;padding:10px 12px;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-repo-heading{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto}',
      '.gitbar-repo-title{font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-repo-subtitle{font-size:11px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-repo-body{display:flex;flex-direction:column;gap:8px;padding:10px 12px;overflow:auto;min-height:0;flex:1 1 auto}',
      '.gitbar-repo-chips{display:flex;flex-wrap:wrap;gap:4px}',
      '.gitbar-repo-section{display:flex;flex-direction:column;gap:4px}',
      '.gitbar-pr-section{gap:6px}',
      '.gitbar-pr-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.gitbar-pr-tab{height:22px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer}',
      '.gitbar-pr-tab-active{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-brand-primary)}',
      '.gitbar-pr-form{display:flex;flex-direction:column;gap:6px;padding:6px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px}',
      '.gitbar-pr-form-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.gitbar-pr-input{box-sizing:border-box;width:100%;min-width:0;height:24px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px}',
      '.gitbar-pr-body{height:auto;min-height:54px;padding:5px 7px;resize:vertical}',
      '.gitbar-pr-list{display:flex;flex-direction:column;gap:4px}',
      '.gitbar-pr-row{display:flex;flex-direction:column;gap:3px;padding:5px 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:7px}',
      '.gitbar-pr-main{display:flex;align-items:baseline;gap:6px;padding:0;border:none;background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit}',
      '.gitbar-pr-number{font-family:ui-monospace,"Cascadia Code",Consolas,monospace;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-release-tag{max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-release-filters{display:flex;gap:4px;flex-wrap:wrap;align-items:center}',
      '.gitbar-pr-title{font-size:12px;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-pr-meta{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-pr-branches{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,"Cascadia Code",Consolas,monospace}',
      '.gitbar-pr-confirm{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding-top:3px}',
      '.gitbar-pr-rowactions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding-top:2px}',
      '.gitbar-pr-confirm-text{font-size:11px;color:var(--dsw-alias-label-primary)}',
      '.gitbar-pr-select{height:24px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px}',
      '.gitbar-pr-check{display:flex;align-items:center;gap:4px;font-size:11px;color:var(--dsw-alias-label-secondary);cursor:pointer}',
      '.gitbar-pr-search{box-sizing:border-box;width:100%;height:24px;padding:0 7px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px}',
      '.gitbar-pr-more{align-self:flex-start}',
      '.gitbar-pr-confirm-status{font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-pr-confirm-danger{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-pr-confirm-ok{color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-pr-detail{display:flex;flex-direction:column;gap:4px;padding:4px 0 2px}',
      '.gitbar-pr-bodytext{white-space:pre-wrap;word-break:break-word;max-height:180px;overflow:auto;font-size:11.5px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border-radius:6px;padding:6px 8px}',
      '.gitbar-pr-subtitle{font-size:10.5px;color:var(--dsw-alias-label-secondary);margin-top:2px}',
      '.gitbar-pr-filelist,.gitbar-pr-checklist{display:flex;flex-direction:column;gap:2px;max-height:120px;overflow:auto}',
      '.gitbar-pr-file,.gitbar-pr-checkitem{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;padding:1px 0;border:none;background:transparent;color:inherit;font-family:inherit;text-align:left;cursor:pointer}',
      '.gitbar-pr-filename{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,"Cascadia Code",Consolas,monospace}',
      '.gitbar-pr-filemeta{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-size:10.5px}',
      '.gitbar-pr-checkname{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-pr-checkstate{flex:0 0 auto;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-pr-check-ok{color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-pr-check-danger{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-pr-check-pending{color:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-pr-comments{display:flex;flex-direction:column;gap:3px}',
      '.gitbar-pr-commentform{display:flex;flex-direction:column;gap:4px;margin-top:6px}',
      '.gitbar-pr-form{display:flex;flex-direction:column;gap:4px;padding:6px 0 2px}',
      '.gitbar-pr-commentinput{width:100%;box-sizing:border-box;resize:vertical;min-height:56px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;line-height:1.5}',
      '.gitbar-pr-commentinput:disabled{opacity:.6}',
      '.gitbar-pr-commentactions{display:flex;justify-content:flex-end;gap:6px;flex-wrap:wrap}',
      '.gitbar-pr-approve{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-pr-comments-head{display:flex;align-items:center;justify-content:space-between;gap:6px}',
      '.gitbar-pr-commentlist{display:flex;flex-direction:column;gap:4px;max-height:160px;overflow:auto}',
      '.gitbar-pr-comment{display:flex;flex-direction:column;gap:1px;padding:3px 0;border-top:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-pr-comment-head{font-size:10.5px;color:var(--dsw-alias-label-secondary);border:none;background:transparent;font-family:inherit;padding:0;text-align:left;cursor:pointer}',
      '.gitbar-pr-stat{font-size:10.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.gitbar-run-detail{display:flex;flex-direction:column;gap:4px;padding:4px 0}',
      '.gitbar-run-jobs{display:flex;flex-direction:column;gap:4px}',
      '.gitbar-run-job{border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:4px 6px;display:flex;flex-direction:column;gap:2px}',
      '.gitbar-run-job-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.gitbar-run-steps{display:flex;flex-direction:column;gap:1px;max-height:120px;overflow:auto}',
      '.gitbar-run-step{display:flex;justify-content:space-between;gap:6px;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-run-step-name{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-run-step-duration{flex:0 0 auto;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}',
      '.gitbar-run-job-name{border:none;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:11px;padding:0;cursor:pointer}',
      '.gitbar-pr-comment-body{font-size:11.5px;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-primary)}',
      '.gitbar-pr-comment-body.gitbar-md{white-space:normal;display:flex;flex-direction:column;gap:4px}',
      '.gitbar-pr-notice{font-size:11px;color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-pr-error{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-repo-section-title{font-size:11px;font-weight:600}',
      '.gitbar-repo-actions{display:flex;flex-wrap:wrap;gap:6px}',
      '.gitbar-repo-commit{display:flex;align-items:baseline;gap:6px;padding:3px 0;border:none;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}',
      '.gitbar-repo-commit:hover{color:var(--dsw-alias-brand-primary)}',
      '.gitbar-repo-commit-sha{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-repo-commit-msg{flex:1 1 auto;min-width:0;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-repo-commit-meta{font-size:10px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.gitbar-repo-readme{margin:0;white-space:pre-wrap;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;line-height:1.5;max-height:320px;overflow:auto;background:var(--dsw-alias-bg-layer-2);border-radius:6px;padding:8px}',
      '.gitbar-repo-state{padding:12px;font-size:11.5px;color:var(--dsw-alias-label-secondary);display:flex;flex-direction:column;gap:8px;align-items:flex-start}',
      '.gitbar-repo-hint{font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-md{display:flex;flex-direction:column;gap:6px;font-size:11.5px;line-height:1.55;color:var(--dsw-alias-label-primary);word-break:break-word}',
      '.gitbar-md-wrap{max-height:320px;overflow:auto;padding:8px;background:var(--dsw-alias-bg-layer-2);border-radius:6px}',
      '.gitbar-md-body{max-height:180px;overflow:auto;padding:6px 8px;background:var(--dsw-alias-bg-layer-1);border-radius:6px}',
      '.gitbar-md-h{margin:2px 0;font-weight:600;line-height:1.3}',
      '.gitbar-md-h1{font-size:16px}',
      '.gitbar-md-h2{font-size:14px}',
      '.gitbar-md-h3{font-size:13px}',
      '.gitbar-md-h4{font-size:12px}',
      '.gitbar-md-h5,.gitbar-md-h6{font-size:11.5px}',
      '.gitbar-md-p{margin:0}',
      '.gitbar-md-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;background:var(--dsw-alias-bg-layer-2);border-radius:3px;padding:0 3px}',
      '.gitbar-md-pre{position:relative;margin:0;padding:8px;background:var(--dsw-alias-bg-layer-2);border-radius:6px;overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10.5px;line-height:1.5;max-height:280px}',
      '.gitbar-md-pre code{font-family:inherit;background:transparent;padding:0}',
      '.gitbar-md-codeblock{position:relative}',
      '.gitbar-md-copy{position:absolute;top:4px;right:4px;z-index:1;padding:2px 6px;border:1px solid var(--dsw-alias-border-l1);border-radius:4px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font:inherit;font-size:10px;line-height:1.2;cursor:pointer}',
      '.gitbar-md-copy:hover{color:var(--dsw-alias-label-primary)}',
      '.gitbar-md-lang{display:block;font-size:9px;color:var(--dsw-alias-label-secondary);text-transform:uppercase;margin-bottom:4px}',
      '.gitbar-md-hr{border:none;border-top:1px solid var(--dsw-alias-border-l1);margin:4px 0}',
      '.gitbar-md-quote{margin:0;padding:2px 0 2px 8px;border-left:3px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}',
      '.gitbar-md-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:2px}',
      '.gitbar-md-list-nested{margin-top:2px}',
      '.gitbar-md-table-wrap{overflow:auto;max-width:100%}',
      '.gitbar-md-table{border-collapse:collapse;font-size:11px}',
      '.gitbar-md-th,.gitbar-md-td{border:1px solid var(--dsw-alias-border-l1);padding:3px 6px}',
      '.gitbar-md-th{background:var(--dsw-alias-bg-layer-2);font-weight:600}',
      '.gitbar-md-img{max-width:100%;height:auto;display:block;margin:4px 0}',
      '.gitbar-md-link{color:var(--dsw-alias-brand-primary);text-decoration:underline}',
      '.gitbar-repo-refgroup{display:flex;flex-direction:column;gap:4px}',
      '.gitbar-repo-refgroup-head{display:flex;align-items:center;gap:6px;padding:0;border:none;background:transparent;color:inherit;font:inherit;font-size:11px;cursor:pointer;text-align:left}',
      '.gitbar-repo-refgroup-title{font-weight:600}',
      '.gitbar-repo-refgroup-hint{font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-repo-refgroup-caret{font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-repo-ref{display:inline-flex;align-items:center;gap:3px;cursor:pointer;font:inherit;background:transparent}',
      '.gitbar-repo-ref-default{font-size:9px;padding:0 3px;border:1px solid var(--dsw-alias-border-l2);border-radius:4px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-repo-section-toggle{display:flex;align-items:center;gap:6px;padding:0;border:none;background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:left}',
      '.gitbar-repo-section-caret{font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-repo-commits-body{max-height:0;opacity:0;overflow:hidden;transition:max-height 120ms ease,opacity 120ms ease}',
      '.gitbar-repo-commits-open{max-height:520px;opacity:1}',
      '.gitbar-github-repo-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}',
      '.gitbar-github-repo-name{display:flex;align-items:center;gap:5px;font-size:12px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-repo-badge{flex:0 0 auto;padding:0 4px;border:1px solid var(--dsw-alias-border-l2);border-radius:5px;font-size:9px;line-height:14px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-repo-badge-public{opacity:.75}',
      '.gitbar-github-repo-desc{font-size:11px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-repo-meta{font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-repo-actions{display:flex;gap:4px;flex:0 0 auto}',
      '.gitbar-github-repos-state{font-size:11px;color:var(--dsw-alias-label-secondary);padding:6px 2px}',
      '.gitbar-github-repos-error{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-avatar-root{display:inline-flex;align-items:center}',
      '.gitbar-avatar-entry{position:relative;display:inline-flex;align-items:center;justify-content:center;padding:2px;border:1px solid transparent;border-radius:999px;background:transparent;cursor:pointer;color:inherit;line-height:0}',
      '.gitbar-avatar-entry:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-avatar-entry:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-avatar-dot{position:absolute;right:0;bottom:0;width:7px;height:7px;box-sizing:border-box;border-radius:50%;background:var(--dsw-alias-label-secondary);box-shadow:0 0 0 1.5px var(--dsw-alias-bg-overlay)}',
      '.gitbar-avatar-dot-ok{background:var(--dsw-alias-state-success-primary)}',
      '.gitbar-avatar-dot-warn{background:var(--dsw-alias-state-warning-primary, var(--dsw-alias-state-error-primary))}',
      '.gitbar-avatar-person{font-size:11px;line-height:1}',
      '.gitbar-avatar-dialog{width:100%}',
      '.gitbar-avatar-dialog-account{display:flex;align-items:center;gap:6px;min-width:0}',
      '.gitbar-avatar-dialog-summary{display:flex;flex-direction:column;gap:6px}',
      '.gitbar-avatar-dialog-actions{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;padding-top:4px}',
      '.gitbar-github-page{max-width:none;width:100%;height:100%;max-height:100%;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;margin:0;padding:18px clamp(16px,2.5vw,40px) 40px;font:inherit;font-size:12.5px;line-height:1.45;color:var(--dsw-alias-label-primary);overscroll-behavior:contain}',
      '.gitbar-github-page .gitbar-github-panel{width:100%}',
      '.gitbar-github-page .gitbar-github{border:none;background:transparent;box-shadow:none;padding:0}',
      '.gitbar-github-page .gitbar-github-head{height:auto;padding:0 0 12px;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-github-page .gitbar-github-panel{max-height:none;overflow:visible}',
      '.gitbar-github-head-titles{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.gitbar-github-subtitle{font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-avatar-40{width:40px;height:40px;font-size:16px}',
      '.gitbar-side-menu{display:flex;flex-direction:column;gap:2px;padding:4px;border-radius:10px;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);box-shadow:0 8px 24px rgba(0,0,0,.25);animation:gitbar-section-in 120ms cubic-bezier(.2,0,0,1) both}',
      '.gitbar-side-menu-item{display:flex;align-items:center;gap:6px;padding:4px 8px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer}',
      '.gitbar-side-menu-item:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-side-menu-item-on{color:var(--dsw-alias-brand-primary)}',
      '.gitbar-side-menu-check{width:12px;flex:0 0 auto;font-size:11px}',
      '.gitbar-side-menu-label{flex:1 1 auto}',
      '.gitbar-main-host{display:flex;flex-direction:column;height:100%;min-height:0;overflow:hidden}',
      '.gitbar-main-host > *{flex:1 1 auto;min-height:0}',
      '.gitbar-local-page{display:flex;flex-direction:column;gap:10px;height:100%;max-height:100%;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;padding:18px clamp(16px,2.5vw,40px) 40px;overscroll-behavior:contain}',
      '.gitbar-local-detail-notice{flex:0 0 auto;font-size:11px;color:var(--dsw-alias-state-warning-primary);padding:4px 0}',
      '.gitbar-local-detail{display:flex;flex-direction:column;gap:10px;height:100%;min-height:0;overflow:hidden}',
      '.gitbar-local-detail-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:0 0 auto}',
      '.gitbar-local-detail-dialog{padding:14px 16px 18px}',
      '.gitbar-local-detail-title{font-size:15px;font-weight:650;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-local-detail-path{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-local-detail-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,340px);grid-template-rows:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:stretch;flex:1 1 58%;min-height:0;overflow:hidden}',
      '.gitbar-local-panel-changes{grid-column:2;grid-row:1;max-height:none;height:100%;overflow:auto}',
      '.gitbar-local-panel-commits{grid-column:1;grid-row:1 / span 2;max-height:none;height:100%;overflow:auto}',
      '.gitbar-local-panel-side{grid-column:2;grid-row:2;max-height:none;height:100%;overflow:auto}',
      '.gitbar-local-detail-stack{display:flex;flex-direction:column;gap:10px;flex:1 1 auto;min-height:0;overflow:hidden}',
      '.gitbar-local-graph{min-width:0;flex:1 1 42%;min-height:0;display:flex;flex-direction:column;overflow:hidden}',
      '.gitbar-local-graph .gitbar-graph{display:flex;flex-direction:column;min-height:0;height:100%}',
      '.gitbar-local-graph-body{flex:1 1 auto;min-height:0;max-height:none;overflow:auto;border-top:1px solid var(--dsw-alias-border-l1)}',
      '@media (max-width: 980px){.gitbar-local-detail-grid{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;overflow:auto}.gitbar-local-panel-changes,.gitbar-local-panel-commits,.gitbar-local-panel-side{grid-column:1;grid-row:auto;height:auto;max-height:none}}',
      '.gitbar-clone-progress{display:flex;flex-direction:column;gap:8px;padding:16px}',
      '.gitbar-clone-progress-title{font-size:13px;font-weight:600}',
      '.gitbar-clone-progress-path{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-clone-progress-bar{height:6px;border-radius:3px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}',
      '.gitbar-clone-progress-bar > span{display:block;height:100%;background:var(--dsw-alias-brand-primary);transition:width 200ms linear}',
      '.gitbar-clone-progress-meta{font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-clone-progress-actions{display:flex;justify-content:flex-end;gap:6px;padding-top:4px}',
      '.gitbar-btn-copied{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 40%, transparent)}',
      '.gitbar-local-tag-list{display:flex;flex-wrap:wrap;gap:4px}',
      '.gitbar-local-tag-button{cursor:pointer;background:transparent}',
      '.gitbar-local-tag-item{display:flex;flex-direction:column;align-items:flex-start;gap:3px}',
      '.gitbar-local-tag-confirm{display:flex;gap:4px;margin:0 0 3px;padding:0;background:transparent}',
      '.gitbar-local-tag-confirm-btn{padding:1px 6px;font-size:9.5px;line-height:16px}',
      '.gitbar-local-tag-confirm-text{display:none}',
      '.gitbar-local-tag-confirm-text{flex:1 1 auto;min-width:0}',
      '.gitbar-local-tag-button:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
      '.gitbar-local-tag{font-size:9.5px;line-height:20px;padding:0 7px;border-radius:4px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-local-panel{display:flex;flex-direction:column;gap:6px;padding:10px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1);min-width:0}',
      '.gitbar-local-panel-title{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary);text-transform:uppercase;letter-spacing:.03em}',
      '.gitbar-local-file{display:flex;align-items:center;gap:6px;min-width:0;font-size:11.5px;padding:2px 0}',
      '.gitbar-local-file-status{flex:0 0 auto;width:18px;height:16px;border-radius:4px;font-size:9.5px;line-height:16px;text-align:center;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}',
      '.gitbar-local-file-status-modified{color:var(--dsw-alias-state-warning-primary)}',
      '.gitbar-local-file-status-added{color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-local-file-status-deleted{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-local-file-path{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 auto}',
      '.gitbar-local-file-stage{flex:0 0 auto;font-size:9.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-local-commit-row{display:flex;align-items:baseline;gap:6px;min-width:0;font-size:11.5px;padding:2px 0}',
      '.gitbar-local-commit-hash{flex:0 0 auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-local-branch-row{display:flex;align-items:center;gap:6px;font-size:11.5px;padding:2px 0;min-width:0}',
      '.gitbar-local-branch-row-current{font-weight:600;color:var(--dsw-alias-brand-primary)}',
      '.gitbar-local-branch-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-local-card{display:flex;flex-direction:column;gap:8px;padding:12px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-local-head{display:flex;align-items:flex-start;gap:8px}',
      '.gitbar-local-heading{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.gitbar-local-title{font-size:14px;font-weight:600}',
      '.gitbar-local-subtitle{font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-local-roots{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
      '.gitbar-local-roots-label{font-size:10px;color:var(--dsw-alias-label-secondary);text-transform:uppercase}',
      '.gitbar-local-root{display:inline-flex;align-items:center;gap:4px;padding:1px 4px 1px 6px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;font-size:10.5px;max-width:260px}',
      '.gitbar-local-root-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-local-root-remove{border:none;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;line-height:1;padding:0 2px}',
      '.gitbar-local-root-remove:hover{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-local-add{display:inline-flex;gap:4px;align-items:center;flex:1 1 240px;min-width:0}',
      '.gitbar-local-add .gitbar-github-input{flex:1 1 auto;min-width:80px}',
      '.gitbar-local-hint{font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-local-toolbar{display:flex;gap:6px;align-items:center}',
      '.gitbar-local-toolbar .gitbar-github-input{flex:1 1 auto}',
      '.gitbar-local-list{display:flex;flex-direction:column;gap:6px}',
      '.gitbar-local-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);cursor:pointer;min-width:0}',
      '.gitbar-local-row:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-local-row:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.gitbar-local-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto}',
      '.gitbar-local-name{display:block;flex:1 1 auto;min-width:0;font-weight:600;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-local-meta{display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-width:0}',
      '.gitbar-local-badge{font-size:10px;padding:0 4px;border-radius:4px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}',
      '.gitbar-local-badge-dirty{border-color:color-mix(in srgb, var(--dsw-alias-state-warning-primary) 45%, transparent);color:var(--dsw-alias-state-warning-primary)}',
      '.gitbar-local-remote{font-size:10px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:320px}',
      '.gitbar-local-commit{display:flex;gap:6px;align-items:baseline;min-width:0}',
      '.gitbar-local-commit-subject{font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 auto;min-width:0}',
      '.gitbar-local-commit-time{font-size:10px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.gitbar-local-actions{display:flex;gap:4px;flex:0 0 auto}',
      '.gitbar-local-name-row{display:flex;align-items:center;gap:4px;min-width:0}',
      '.gitbar-local-fav{flex:0 0 auto;padding:0 3px;border:none;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font:inherit;font-size:18px;line-height:1;width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;border-radius:4px}',
      '.gitbar-local-fav:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-local-fav:hover{color:var(--dsw-alias-state-warning-primary)}',
      '.gitbar-local-fav-on{color:var(--dsw-alias-state-warning-primary)}',
      '.gitbar-local-group{display:flex;align-items:center;gap:6px;padding:6px 2px 2px;font-size:10px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-local-group-count{font-weight:400;opacity:.75}',
      '.gitbar-local-branch-checkout{padding:0 5px;font-size:10px;line-height:16px}',
      '.gitbar-local-state{padding:10px;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-local-error{display:flex;flex-direction:column;gap:6px;align-items:flex-start;color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-filebrowser{display:flex;flex-direction:column;height:100%;min-height:0}',
      '.gitbar-filebrowser-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:0 0 auto}',
      '.gitbar-filebrowser-title{font-weight:600;font-size:13px}',
      '.gitbar-filebrowser-repo{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:40%}',
      '.gitbar-filebrowser-body{display:grid;grid-template-columns:minmax(220px,300px) minmax(0,1fr);min-height:0;flex:1 1 auto;overflow:hidden}',
      '.gitbar-filebrowser-tree{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--dsw-alias-border-l1);overflow:hidden}',
      '.gitbar-filebrowser-crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:2px;padding:6px 8px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:0 0 auto;font-size:10.5px}',
      '.gitbar-filebrowser-crumb{padding:0 2px;border:none;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:10.5px;cursor:pointer;max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-filebrowser-crumb:hover{text-decoration:underline}',
      '.gitbar-filebrowser-crumb-sep{color:var(--dsw-alias-label-secondary);font-size:10px}',
      '.gitbar-filebrowser-list{display:flex;flex-direction:column;gap:1px;padding:4px;overflow:auto;min-height:0;flex:1 1 auto}',
      '.gitbar-filebrowser-row{display:flex;align-items:center;gap:6px;width:100%;box-sizing:border-box;padding:4px 6px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;text-align:left;cursor:pointer;min-width:0}',
      '.gitbar-filebrowser-row:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-filebrowser-row-current{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary)}',
      '.gitbar-filebrowser-row-dir{font-weight:600}',
      '.gitbar-filebrowser-icon{flex:0 0 auto;width:14px;text-align:center;font-size:11px}',
      '.gitbar-filebrowser-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-filebrowser-size{flex:0 0 auto;font-size:9.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-filebrowser-preview{display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden}',
      '.gitbar-filebrowser-preview-head{flex:0 0 auto;padding:6px 10px;border-bottom:1px solid var(--dsw-alias-border-l1);font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-filebrowser-preview-body{display:flex;flex-direction:column;min-height:0;flex:1 1 auto;overflow:hidden}',
      '.gitbar-filebrowser-pre{margin:0;padding:10px 12px;white-space:pre;overflow:auto;flex:1 1 auto;min-height:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:1.5;tab-size:4}',
      '.gitbar-filebrowser-code{flex:1 1 auto;min-height:0;overflow:auto;padding:8px 0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:1.55}',
      '.gitbar-code-line{display:flex;gap:8px;padding:0 12px;white-space:pre}',
      '.gitbar-code-line:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-code-no{flex:0 0 auto;width:34px;text-align:right;color:var(--dsw-alias-label-tertiary);user-select:none}',
      '.gitbar-code-text{flex:1 1 auto;min-width:0;white-space:pre;color:rgb(212,212,212)}',
      '.gitbar-code-keyword{color:rgb(86,156,214);font-weight:600}',
      '.gitbar-code-string{color:rgb(206,145,120)}',
      '.gitbar-code-comment{color:rgb(106,153,85);font-style:italic}',
      '.gitbar-code-number{color:rgb(181,206,168)}',
      '.gitbar-filebrowser-dialog{background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-repo-card{background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-local-detail-dialog{background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-filebrowser-preview-body{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}',
      '.gitbar-filebrowser-code{background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-filebrowser-markdown{flex:1 1 auto;min-height:0;overflow:auto;padding:16px 22px;font-size:12.5px;line-height:1.7;color:var(--dsw-alias-label-primary)}',
      '.gitbar-filebrowser-markdown h1,.gitbar-filebrowser-markdown h2,.gitbar-filebrowser-markdown h3{margin:0.7em 0 0.35em;line-height:1.3}',
      '.gitbar-filebrowser-markdown h1{font-size:20px;border-bottom:1px solid var(--dsw-alias-border-l1);padding-bottom:6px}',
      '.gitbar-filebrowser-markdown h2{font-size:16px;border-bottom:1px solid var(--dsw-alias-border-l1);padding-bottom:4px}',
      '.gitbar-filebrowser-markdown h3{font-size:14px}',
      '.gitbar-filebrowser-markdown p{margin:0.5em 0}',
      '.gitbar-filebrowser-markdown ul,.gitbar-filebrowser-markdown ol{padding-left:1.5em;margin:0.5em 0}',
      '.gitbar-filebrowser-markdown li{margin:0.2em 0}',
      '.gitbar-filebrowser-markdown code{padding:1px 4px;border-radius:3px;background:var(--dsw-alias-bg-layer-1);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px}',
      '.gitbar-filebrowser-markdown pre{padding:10px 12px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);overflow:auto}',
      '.gitbar-filebrowser-markdown pre code{padding:0;background:transparent}',
      '.gitbar-filebrowser-markdown blockquote{margin:0.6em 0;padding:2px 10px;border-left:3px solid var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-secondary)}',
      '.gitbar-filebrowser-markdown a{color:var(--dsw-alias-brand-primary)}',
      '.gitbar-filebrowser-markdown table{border-collapse:collapse;margin:0.6em 0;font-size:11.5px}',
      '.gitbar-filebrowser-markdown th,.gitbar-filebrowser-markdown td{border:1px solid var(--dsw-alias-border-l1);padding:3px 8px}',

      '.gitbar-graph-open{flex:0 0 auto;padding:0 3px}',
      '.gitbar-refctl{position:relative;display:inline-flex;min-width:0;max-width:180px}',
      '.gitbar-refmenu-dialog{overflow:visible}',
      '.gitbar-refmenu{position:static;display:flex;gap:10px;padding:8px;min-width:300px;max-width:min(460px,calc(100vw - 48px));max-height:min(70vh,420px);overflow:hidden;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:10px;box-shadow:0 10px 24px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent)}',
      '.gitbar-refmenu-col{display:flex;flex-direction:column;gap:3px;min-width:130px;max-height:360px;overflow:auto;flex:1 1 0}',
      '.gitbar-refmenu-title{font-size:10px;font-weight:600;color:var(--dsw-alias-label-secondary);padding:2px 6px 4px}',
      '.gitbar-refmenu-item{display:flex;align-items:center;gap:6px;width:100%;box-sizing:border-box;padding:6px 8px;min-height:26px;border:none;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;line-height:1.5;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-refmenu-item:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-refmenu-item-current{color:var(--dsw-alias-brand-primary);font-weight:600}',
      '.gitbar-refmenu-now{margin-left:auto;font-size:9.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-refmenu-empty{padding:4px 6px;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-filebrowser-status{flex:0 0 auto;width:14px;text-align:center;font-size:9.5px;font-weight:700;border-radius:3px}',
      '.gitbar-filebrowser-status-m{color:rgb(229,192,123)}',
      '.gitbar-filebrowser-status-a{color:rgb(137,209,133)}',
      '.gitbar-filebrowser-status-d{color:rgb(240,113,120)}',
      '.gitbar-filebrowser-status-r{color:rgb(86,156,214)}',
      '.gitbar-filebrowser-status-u{color:rgb(137,209,133);opacity:.9}',
      '.gitbar-filebrowser-status-conflict{color:rgb(240,113,120)}',
      '.gitbar-filebrowser-preview-dir{color:var(--dsw-alias-label-tertiary)}',
      '.gitbar-filebrowser-preview-name{color:var(--dsw-alias-label-primary);font-weight:600}',
      '.gitbar-filebrowser-hint{flex:0 0 auto;padding:6px 12px;border-top:1px solid var(--dsw-alias-border-l1);font-size:10px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-filebrowser-state{padding:12px;font-size:11.5px;color:var(--dsw-alias-label-secondary);display:flex;flex-direction:column;gap:8px;align-items:flex-start}',
      '.gitbar-filebrowser-error{color:var(--dsw-alias-state-error-primary)}',
      '@media (max-width: 760px){.gitbar-filebrowser-body{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,40%) minmax(0,60%)}.gitbar-filebrowser-tree{border-right:none;border-bottom:1px solid var(--dsw-alias-border-l1)}}',
      '.gitbar-side-icon{position:relative;display:inline-flex;align-items:center;justify-content:center;color:inherit}',
      '.gitbar-side-icon-on{color:var(--dsw-alias-brand-primary)}',
      '.gitbar-side-dot{position:absolute;right:-1px;bottom:-1px;width:6px;height:6px;box-sizing:border-box;border-radius:50%;background:var(--dsw-alias-label-secondary)}',
      '.gitbar-side-dot-ok{background:var(--dsw-alias-state-success-primary)}',
      '.gitbar-side-dot-warn{background:var(--dsw-alias-state-warning-primary, var(--dsw-alias-state-error-primary))}',
      '.gitbar-clone-entry-row{display:flex;justify-content:flex-end;flex:0 0 auto;padding:2px 8px}',
      '.gitbar-github-compact-row{display:flex;align-items:center;justify-content:flex-end;flex:0 0 auto;padding:2px 8px 5px}',
      '.gitbar-github-compact{display:inline-flex;align-items:center;gap:4px;padding:2px;border:1px solid transparent;border-radius:999px;background:transparent;color:inherit;font:inherit;cursor:pointer}',
      '.gitbar-github-compact:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-github-compact:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-github-compact .gitbar-github-avatar{position:relative;display:inline-flex;align-items:center;justify-content:center;overflow:visible}',
      '.gitbar-github-account-dot{position:absolute;right:-1px;bottom:-1px;width:7px;height:7px;box-sizing:border-box;border-radius:50%;background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 1.5px var(--dsw-alias-bg-overlay)}',
      '.gitbar-github-account-dot-warn{background:var(--dsw-alias-state-warning-primary, var(--dsw-alias-state-error-primary))}',
      '.gitbar-github-compact-chevron{font-size:9px;line-height:1;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-account-panel{width:100%}',
      '.gitbar-github-head{display:flex;align-items:center;gap:6px;flex:0 0 auto;padding:4px 8px}',
      '.gitbar-github-title{font-weight:600;font-size:12.5px}',
      '.gitbar-github-badge{display:inline-flex;align-items:center;gap:4px;padding:0 6px;border:1px solid var(--dsw-alias-border-l2);border-radius:9px;font-size:10px;line-height:16px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.gitbar-github-badge-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary);flex:0 0 auto}',
      '.gitbar-github-badge-ok{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 40%, transparent)}',
      '.gitbar-github-badge-ok .gitbar-github-badge-dot{background:var(--dsw-alias-state-success-primary)}',
      '.gitbar-github-badge-muted{opacity:.6}',
      '.gitbar-github-cta{display:flex;flex-direction:column;gap:4px}',
      '.gitbar-github-cta-btn{width:100%;justify-content:center}',
      '.gitbar-github-sep{height:1px;flex:0 0 auto;margin:2px 0;background:var(--dsw-alias-border-l1)}',
      '.gitbar-github-disclosure{display:flex;align-items:center;gap:6px;width:100%;box-sizing:border-box;padding:2px 0;border:none;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;text-align:left;cursor:pointer}',
      '.gitbar-github-disclosure:hover{color:var(--dsw-alias-label-primary)}',
      '.gitbar-github-skeleton{display:flex;align-items:center;gap:6px;padding:6px 0;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-skeleton-dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-label-secondary);animation:gitbar-github-pulse 1.4s ease-in-out infinite}',
      '.gitbar-github-steps{display:flex;flex-direction:column;gap:6px;padding:6px 0}',
      '.gitbar-github-step{display:flex;align-items:flex-start;gap:7px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-github-step-on{border-color:var(--dsw-alias-border-l2)}',
      '.gitbar-github-step-index{flex:0 0 auto;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font-size:10px;line-height:16px;text-align:center}',
      '.gitbar-github-step-body{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1 1 auto}',
      '.gitbar-github-step-title{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600}',
      '.gitbar-github-step-wait .gitbar-github-step-index{background:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-pulse{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary);animation:gitbar-github-pulse 1.4s ease-in-out infinite}',
      '.gitbar-github-code-row{display:flex;align-items:center;gap:6px}',
      '.gitbar-github-code-big{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:16px;font-weight:600;letter-spacing:.06em;color:var(--dsw-alias-label-primary);user-select:all}',
      '.gitbar-github-actions-end{justify-content:flex-end}',
      '.gitbar-github-account{display:flex;align-items:center;gap:6px;flex:0 0 auto;min-width:0;padding:4px 0}',
      '.gitbar-github-avatar-24{width:24px;height:24px;font-size:11px}',
      '.gitbar-github-meta-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px;padding:6px 0}',
      '.gitbar-github-meta-item{display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.gitbar-github-meta-wide{grid-column:1 / -1}',
      '.gitbar-github-meta-label{font-size:10px;text-transform:uppercase;letter-spacing:.04em;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-meta-value{font-size:11.5px;color:var(--dsw-alias-label-primary);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-meta-muted{color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-chips{display:flex;flex-wrap:wrap;gap:4px}',
      '.gitbar-github-chip{padding:0 6px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;font-size:10px;line-height:16px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.gitbar-github-chip-error{border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent);color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-github-warn{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:5px 7px;margin:4px 0;border:1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);border-radius:7px;background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);font-size:11px;color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-github-warn-text{flex:1 1 auto;min-width:0}',
      '.gitbar-github-danger-text{font-size:11px;color:var(--dsw-alias-state-error-primary);margin-right:4px}',
      '.gitbar-github-danger{color:var(--dsw-alias-state-error-primary)!important;border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent)!important}',
      '@keyframes gitbar-github-pulse{0%,100%{opacity:.35;transform:scale(.9)}50%{opacity:1;transform:scale(1.05)}}',
      '.gitbar-github-net{display:flex;align-items:center;gap:6px;flex:0 0 auto;padding:3px 8px 5px;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-net-text{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-github-net-error{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-github-net-btn{flex:0 0 auto;padding:0 5px;border:1px solid var(--dsw-alias-border-l2);border-radius:5px;background:transparent;color:inherit;font:inherit;font-size:10px;line-height:15px;cursor:pointer}',
      '.gitbar-github-net-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.gitbar-gp-net{display:flex;align-items:center;gap:6px;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-gp-net-error{color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-commitpanel-net{display:flex;align-items:center;gap:4px;padding:2px 10px 4px;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-commitpanel-net button{padding:0;border:none;background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:10.5px;cursor:pointer;text-decoration:underline}',
      '.gitbar-github-error{display:flex;align-items:flex-start;gap:6px;padding:4px 8px;font-size:11px;color:var(--dsw-alias-state-error-primary);border-bottom:1px solid var(--dsw-alias-border-l1);white-space:pre-wrap}',
      '.gitbar-github-empty{padding:4px 7px;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-path{display:flex;align-items:center;gap:6px;min-width:0;padding:2px 7px;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-github-path span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}',
      '.gitbar-commitpanel-identity{display:flex;align-items:center;gap:6px;padding:2px 10px 4px;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-commitpanel-identity input{margin:0;accent-color:var(--dsw-alias-brand-primary)}',
      '.gitbar-clone{display:flex;flex-direction:column;gap:4px;padding:2px 0 2px}',
      '.gitbar-clone-row{display:flex;align-items:center;gap:6px;min-width:0;font-size:11px}',
      '.gitbar-clone-label{flex:0 0 auto;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-clone-value{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:10.5px;color:var(--dsw-alias-label-primary)}',
      '.gitbar-clone-bar{position:relative;flex:0 0 auto;width:100%;height:6px;border-radius:3px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}',
      '.gitbar-clone-fill{display:block;height:100%;border-radius:3px;background:var(--dsw-alias-brand-primary);transition:width 200ms linear}',
      '.gitbar-clone-meta{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-clone-done{font-size:11px;color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-clone-error{font-size:11px;color:var(--dsw-alias-state-error-primary);white-space:pre-wrap}',
      '.gitbar-hero-clone{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer;transition:background-color 120ms ease}',
      '.gitbar-hero-wt-root{display:inline-flex;align-items:center;gap:6px;flex:none;min-width:0}',
      '.gitbar-hero-wt{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 8px;border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-secondary);font-size:13px;font-weight:500;line-height:20px;white-space:nowrap;cursor:pointer}',
      '.gitbar-hero-wt:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.gitbar-hero-wt-box{flex:none;width:14px;height:14px;margin:0;accent-color:var(--dsw-alias-brand-primary);cursor:inherit}',
      '.gitbar-hero-wt-text{min-width:0;overflow:hidden;text-overflow:ellipsis}',
      '.gitbar-hero-wt-base{display:inline-flex;align-items:center;height:28px;max-width:200px;padding:0 8px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.gitbar-hero-wt-error{max-width:220px;font-size:11px;color:var(--dsw-alias-state-error-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-hero-clone:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-hero-clone:focus-visible{outline:none;box-shadow:0 0 0 2px var(--dsw-alias-brand-primary)}',
      '.gitbar-hero-clone-icon{display:inline-flex;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-hero-clone-wrap{display:inline-flex;align-items:center}',
      '.gitbar-gp-dialog{pointer-events:none;position:fixed;inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;padding:0;border:0;background:transparent;max-width:none;max-height:none;width:min(520px, calc(100vw - 32px));height:auto;overflow:visible;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:inherit}',
      'dialog.gitbar-gp-dialog:not([open]){display:none}',
      'dialog.gitbar-gp-dialog[open]{display:flex}',
      '.gitbar-gp-dialog .gitbar-gp{pointer-events:auto}',
      '.gitbar-repo-dialog{pointer-events:auto}',
      '.gitbar-clone-progress-dialog{pointer-events:auto}',
      '.gitbar-gp-overlay{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:16px;background:var(--dsw-alias-bg-mask-1, color-mix(in srgb, var(--dsw-alias-bg-base) 45%, transparent))}',
      '.gitbar-gp{display:flex;flex-direction:column;width:min(520px,100%);max-height:min(78vh,620px);box-sizing:border-box;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:12px;box-shadow:0 12px 32px color-mix(in srgb, var(--dsw-alias-label-primary) 20%, transparent);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:1.45;overflow:hidden;animation:gitbar-gp-in 150ms cubic-bezier(0.2,0,0,1) both;text-align:left}',
      '.gitbar-gp-head{display:flex;align-items:center;gap:8px;flex:0 0 auto;height:32px;box-sizing:border-box;padding:0 8px;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '@media (max-width: 560px){.gitbar-gp{width:100%}}',
      '.gitbar-gp-title{flex:1 1 auto;min-width:0;font-weight:600;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-gp-body{display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:0;overflow:auto;padding:10px;overscroll-behavior:contain}',
      '.gitbar-gp-account{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px}',
      '.gitbar-gp-account-name{font-weight:600}',
      '.gitbar-gp-hint{font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-wt{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;gap:8px;padding:8px}',
      '.gitbar-wt-toolbar{display:flex;align-items:center;gap:6px;flex:0 0 auto}',
      '.gitbar-wt-title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.gitbar-wt-count{font-size:10.5px;color:var(--dsw-alias-label-tertiary)}',
      '.gitbar-wt-list{display:flex;flex-direction:column;gap:6px;flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}',
      '.gitbar-wt-row{display:flex;flex-direction:column;gap:4px;padding:7px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-wt-row-main{border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, var(--dsw-alias-border-l1))}',
      '.gitbar-wt-line{display:flex;align-items:center;gap:6px;min-width:0}',
      '.gitbar-wt-branch{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.gitbar-wt-chip{font-size:10px}',
      '.gitbar-wt-chip-warn{color:var(--dsw-alias-state-warn-primary)!important}',
      '.gitbar-wt-chip-error{color:var(--dsw-alias-state-error-primary)!important}',
      '.gitbar-wt-hash{font-size:10.5px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}',
      '.gitbar-wt-path{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-wt-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.gitbar-wt-create{display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-wt-field{display:flex;align-items:center;gap:8px}',
      '.gitbar-wt-field .gitbar-github-input{flex:1 1 auto}',
      '.gitbar-wt-target{display:flex;align-items:center;gap:8px;min-width:0}',
      '.gitbar-wt-target-path{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-wt-create-actions{display:flex;align-items:center;gap:6px}',
      '.gitbar-wt-notice{display:flex;align-items:center;gap:6px;padding:5px 8px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-success-primary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-wtp{display:flex;align-items:center;gap:8px;margin:4px 0;padding:5px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:11.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-wtp-failed{border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-wtp-text{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-wtp-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-brand-primary);animation:gitbar-pulse 1200ms ease-in-out infinite}',
      '.gitbar-stash{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;gap:6px;padding:8px}',
      '.gitbar-stash-head{display:flex;align-items:center;gap:6px}',
      '.gitbar-stash-title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.gitbar-stash-save{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.gitbar-stash-save .gitbar-github-input{flex:1 1 160px;min-width:0}',
      '.gitbar-stash-saveconfirm{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:5px 8px;border:1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, transparent);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:11px;color:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-stash-saveconfirm-text{flex:1 1 auto;min-width:0}',
      '.gitbar-stash-check{display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap}',
      '.gitbar-stash-list{display:flex;flex-direction:column;gap:4px;flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}',
      '.gitbar-stash-row{display:flex;flex-direction:column;gap:3px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}',
      '.gitbar-stash-main{display:flex;align-items:baseline;gap:8px;min-width:0}',
      '.gitbar-stash-ref{flex:none;font-size:11px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}',
      '.gitbar-stash-subject{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;color:var(--dsw-alias-label-primary)}',
      '.gitbar-stash-when{flex:none;font-size:10.5px;color:var(--dsw-alias-label-tertiary)}',
      '.gitbar-stash-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.gitbar-picker-row{display:flex;align-items:center;gap:4px}',
      '.gitbar-picker-row .gitbar-branchrow{flex:1 1 auto;min-width:0}',
      '.gitbar-branchdel{flex:0 0 auto;height:24px;padding:0 6px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer}',
      '.gitbar-branchdel:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-branchdel-confirm{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, transparent)}',
      '.gitbar-branchops{display:flex;flex-direction:column;gap:6px;padding:8px;border-top:1px solid var(--dsw-alias-border-l1)}',
      '.gitbar-branchops-title{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-branchops-row{display:flex;align-items:center;gap:6px}',
      '.gitbar-branchops-row .gitbar-github-input{min-width:0;flex:1 1 80px}',
      '.gitbar-branchops-row .gitbar-github-input{flex:1 1 auto;min-width:0}',
      '.gitbar-branchops-error{display:flex;flex-direction:column;gap:4px;font-size:11px;color:var(--dsw-alias-state-error-primary)}',
      '.gitbar-branchops-notice{font-size:11px;color:var(--dsw-alias-state-success-primary)}',
      '.gitbar-branchops-detail{font-size:10.5px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-pushoptions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:2px 0}',
      '.gitbar-pushoptions-warn{font-size:11px;color:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-taglist{display:flex;flex-wrap:wrap;gap:4px;max-height:88px;overflow:auto}',
      '.gitbar-tag{max-width:140px;padding:1px 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-switchdirty{display:flex;flex-direction:column;gap:6px;padding:6px 8px;border:1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, transparent);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:11px;color:var(--dsw-alias-state-warn-primary)}',
      '.gitbar-switchdirty-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-switchdirty-hint{font-size:10.5px;color:var(--dsw-alias-label-tertiary)}',
      '.gitbar-switchdirty-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.gitbar-graph-dirty{margin:0 8px 4px}',
      '.gitbar-gp-search{display:flex;align-items:center;gap:6px}',
      '.gitbar-gp-address{display:flex;align-items:center;gap:6px}',
      '.gitbar-gp-label{flex:0 0 auto;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-gp-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.gitbar-gp-error{font-size:11px;color:var(--dsw-alias-state-error-primary);white-space:pre-wrap}',
      '.gitbar-gp-empty{font-size:11px;color:var(--dsw-alias-label-secondary);padding:2px 0}',
      '.gitbar-gp-repos{display:flex;flex-direction:column;max-height:150px;overflow-y:auto;overscroll-behavior:contain;border:1px solid var(--dsw-alias-border-l1);border-radius:6px}',
      '.gitbar-gp-repo{display:flex;align-items:center;gap:6px;min-width:0;padding:3px 7px;border:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;text-align:left;cursor:pointer}',
      '.gitbar-gp-repo:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.gitbar-gp-repo-name{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.gitbar-gp-repo-desc{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-gp-tag{flex:0 0 auto;padding:0 5px;border:1px solid var(--dsw-alias-border-l2);border-radius:5px;font-size:9.5px;color:var(--dsw-alias-label-secondary)}',
      '.gitbar-gp-login{display:flex;flex-direction:column;gap:6px;padding-top:6px;border-top:1px solid var(--dsw-alias-border-l1)}',
      '@keyframes gitbar-gp-in{from{opacity:0;transform:translateY(-4px) scale(.99)}to{opacity:1;transform:none}}',
      '@keyframes gitbar-github-in{from{opacity:0;transform:translateY(-2px)}to{opacity:1;transform:none}}',
      '@media (prefers-reduced-motion: reduce){.gitbar-panel-anim,.gitbar-panel-closing,.gitbar-pulse,.gitbar-picker,.gitbar-picker-row,.gitbar-commit-detail,.gitbar-body-back,.gitbar-body-forward,.gitbar-commits-shell,.gitbar-commitpanel,.gitbar-graph-commitbtn,.gitbar-commitpanel-primary,.gitbar-rowactions,.gitbar-rowact,.gitbar-groupstage,.gitbar-commitpanel-undo,.gitbar-graph-result,.gitbar-graph-more,.gitbar-github-panel,.gitbar-github-repo,.gitbar-github-tab,.gitbar-github-caret,.gitbar-clone-fill,.gitbar-clone,.gitbar-gp,.gitbar-gp-repo,.gitbar-hero-clone,.gitbar-github-net-btn,.gitbar-github-pulse,.gitbar-github-skeleton-dot,.gitbar-github-compact,.gitbar-github-account-dot,.gitbar-avatar-panel,.gitbar-github-page-cols > *,.gitbar-github-repo-row,.gitbar-github-activity-row,.gitbar-github-tabpane,.gitbar-spin,.gitbar-filebrowser-row,.gitbar-local-fav,.gitbar-local-group,.gitbar-github-org-row,.gitbar-github-tabbtn,.gitbar-avatar-panel-closing,.gitbar-contrib-cell,.gitbar-contrib-skeleton,.gitbar-repo-card,.gitbar-repo-card-closing,.gitbar-repo-commits-body,.gitbar-side-menu,.gitbar-github-step,.gitbar-github-cta-btn,.gitbar-github-disclosure,.gitbar-github-danger,.gitbar-flash,.gitbar-busy,.gitbar-row,.gitbar-branchrow,.gitbar-commit,.gitbar-filelink,.gitbar-pill,.gitbar-btn,.gitbar-branchbtn,.gitbar-commitstoggle,.gitbar-caret,.gitbar-commitschev,.gitbar-graph,.gitbar-graph-row,.gitbar-graph-status,.gitbar-confirm,.gitbar-graph-status-ok,.gitbar-graph-skeleton,.gitbar-graph-chip,.gitbar-graph-escape{animation:none !important;transition:none !important}}'
    ].join('')

    // ── components ────────────────────────────────────────────────────────
    var Guard = null
    if (React && typeof React.Component === 'function') {
      try {
        Guard = (function () {
          function Boundary(props) {
            React.Component.call(this, props)
            this.state = { failed: false }
          }
          Boundary.prototype = Object.create(React.Component.prototype)
          Boundary.prototype.constructor = Boundary
          Boundary.getDerivedStateFromError = function () {
            return { failed: true }
          }
          Boundary.prototype.render = function () {
            if (this.state && this.state.failed) return this.props && this.props.fallback ? this.props.fallback : null
            return this.props ? this.props.children : null
          }
          return Boundary
        })()
      } catch (error) {
        Guard = null
      }
    }

    /** Map a file-operation failure to one readable line. */
    function operationErrorText(reason, detail) {
      var safe = toText(reason)
      if (safe === 'missing-paths') return translate('missingPaths')
      if (safe === 'not-a-repository') return translate('notRepo')
      if (safe === 'untracked-needs-clean') return translate('untrackedNeedsClean')
      if (safe === 'tracked-needs-discard') return translate('trackedNeedsDiscard')
      if (safe === 'conflicted-needs-resolve') return translate('conflictedNeedsResolve')
      if (safe === 'not-conflicted') return translate('notConflicted')
      if (safe === 'missing-side') return translate('missingSide')
      if (safe === 'no-previous-commit') return translate('noPreviousCommit')
      var line = toText(detail).split('\n')[0]
      if (line.length > 120) line = line.slice(0, 120) + '…'
      return line || translate('opFailed')
    }

    // The single dismissable inline confirm strip (file rows, undo commit).
    var activeConfirmDismiss = null
    function setActiveConfirmDismiss(fn) {
      activeConfirmDismiss = typeof fn === 'function' ? fn : null
    }
    function clearActiveConfirmDismiss(fn) {
      if (activeConfirmDismiss === fn) activeConfirmDismiss = null
    }

    // While the graph search box has focus and text, Esc clears it instead of
    // closing/switching anything.
    var activeSearchEsc = null
    function setActiveSearchEsc(fn) {
      activeSearchEsc = typeof fn === 'function' ? fn : null
    }
    function clearActiveSearchEsc(fn) {
      if (activeSearchEsc === fn) activeSearchEsc = null
    }

    /** One changed-file row inside the grouped list. */
    function ChangedFileRow(props) {
      var t = props.t || translate
      var file = props.file || {}
      var group = props.group || {}
      var busy = props.busy === true
      try {
        var path = toText(file.path)
        var parts = splitPath(path)
        var letter = statusLetter(file, group.key)
        var additions = toNumber(file.additions)
        var deletions = toNumber(file.deletions)
        var hasStats = additions !== null || deletions !== null
        var title = path + (group.title ? ' · ' + t(group.title) : '')

        function action(kind, icon, label, danger) {
          return h(
            'button',
            {
              type: 'button',
              key: 'act-' + kind,
              className: 'gitbar-rowact' + (danger ? ' gitbar-rowact-danger' : ''),
              title: label,
              'aria-label': label,
              disabled: busy,
              onClick: function (event) {
                try {
                  if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
                  if (typeof props.onAction === 'function') props.onAction(kind, file, group)
                } catch (error) {
                  /* ignore */
                }
              }
            },
            icon
          )
        }

        var actions = []
        if (group.key === 'conflict') {
          actions.push(action('ours', 'O', t('useOurs'), false))
          actions.push(action('theirs', 'T', t('useTheirs'), false))
        } else if (group.key === 'untracked') {
          actions.push(action('clean', '×', t('deleteUntracked'), true))
        } else if (group.key === 'staged') {
          actions.push(action('unstage', '−', t('unstage'), false))
          actions.push(action('discard', '↺', t('discardChanges'), true))
        } else {
          actions.push(action('stage', '+', t('stage'), false))
          actions.push(action('discard', '↺', t('discardChanges'), true))
        }
        actions.push(action('copy', '⧉', t('copyPath'), false))

        return h(
          'div',
          {
            className: 'gitbar-row' + (busy ? ' gitbar-row-busy' : ''),
            role: 'button',
            tabIndex: 0,
            title: title,
            'aria-busy': busy ? 'true' : 'false',
            'aria-disabled': busy ? 'true' : 'false',
            onClick: function () {
              try {
                if (busy) return
                if (typeof props.onOpen === 'function') props.onOpen(file, group.key)
              } catch (error) {
                /* a broken handler must not break the list */
              }
            },
            onKeyDown: function (event) {
              try {
                if (!event) return
                if (event.key !== 'Enter' && event.key !== ' ' && event.keyCode !== 13 && event.keyCode !== 32) return
                if (busy) return
                if (typeof event.preventDefault === 'function') event.preventDefault()
                if (typeof props.onOpen === 'function') props.onOpen(file, group.key)
              } catch (error) {
                /* ignore */
              }
            }
          },
          h('span', { className: 'gitbar-badge ' + badgeToneClass(letter), 'aria-hidden': 'true' }, letter),
          h('span', { className: 'gitbar-file' }, parts.name || path),
          parts.dir ? h('span', { className: 'gitbar-dir', title: parts.dir }, parts.dir) : null,
          hasStats
            ? h(
              'span',
              { className: 'gitbar-stat' },
              additions !== null ? h('span', { className: 'gitbar-addstat' }, '+' + additions) : null,
              deletions !== null ? h('span', { className: 'gitbar-delstat' }, '−' + deletions) : null
            )
            : null,
          h('span', { className: 'gitbar-rowactions' }, actions)
        )
      } catch (error) {
        return h('div', { className: 'gitbar-row' }, toText(file.path))
      }
    }

    /** Grouped changed files with per-row git actions and inline confirms. */
    function ChangedFileList(props) {
      var t = props.t || translate
      var groups = props.groups
      var sessionId = toText(props.sessionId)
      var opHook = useState(null)
      var op = opHook[0]
      var setOp = opHook[1]
      var confirmHook = useState(null)
      var confirm = confirmHook[0]
      var setConfirm = confirmHook[1]
      var allHook = useState(false)
      var allBusy = allHook[0]
      var setAllBusy = allHook[1]
      var alive = useRef(true)
      var abortRef = useRef(null)

      useEffect(function () {
        alive.current = true
        return function () {
          alive.current = false
          try {
            if (abortRef.current) abortRef.current()
          } catch (error) {
            /* ignore */
          }
          abortRef.current = null
        }
      }, [])

      // Esc dismisses the inline confirm before anything else.
      var dismiss = function () {
        setConfirm(null)
      }
      useEffect(function () {
        if (!confirm) return undefined
        setActiveConfirmDismiss(dismiss)
        return function () {
          clearActiveConfirmDismiss(dismiss)
        }
      }, [confirm])

      function flash(text) {
        try {
          if (typeof props.onFlash === 'function') props.onFlash(toText(text))
        } catch (error) {
          /* ignore */
        }
      }

      function copyPath(path) {
        var text = toText(path)
        if (!text) return
        copyClientText(text, function (ok) {
          if (alive.current) flash(t(ok ? 'copiedPath' : 'copyFailed'))
        })
      }

      function send(url, body, kind, path) {
        setOp({ kind: kind, path: path })
        try {
          if (abortRef.current) abortRef.current()
        } catch (error) {
          /* ignore */
        }
        abortRef.current = requestJson(withQuery(url, [{ key: 'session', value: sessionId }]), { method: 'POST', body: JSON.stringify(body) }, function (result) {
          if (!alive.current) return
          abortRef.current = null
          setOp(null)
          if (result && result.ok === true) {
            setConfirm(null)
            try {
              if (typeof props.onChanged === 'function') props.onChanged()
            } catch (error) {
              /* ignore */
            }
            return
          }
          flash(operationErrorText(result && result.reason, result && result.detail))
        })
      }

      function stageAll() {
        if (allBusy || op) return
        setAllBusy(true)
        setConfirm(null)
        try {
          if (abortRef.current) abortRef.current()
        } catch (error) {
          /* ignore */
        }
        abortRef.current = requestJson(withQuery(STAGE_URL, [{ key: 'session', value: sessionId }]), { method: 'POST', body: JSON.stringify({ all: true }) }, function (result) {
          if (!alive.current) return
          abortRef.current = null
          setAllBusy(false)
          if (result && result.ok === true) {
            try {
              if (typeof props.onChanged === 'function') props.onChanged()
            } catch (error) {
              /* ignore */
            }
            return
          }
          flash(operationErrorText(result && result.reason, result && result.detail))
        })
      }

      function run(kind, file, group, side) {
        var path = toText(file && file.path)
        if (!path || allBusy || op) return
        if (kind === 'stage') return send(STAGE_URL, { paths: [path] }, kind, path)
        if (kind === 'unstage') return send(UNSTAGE_URL, { paths: [path] }, kind, path)
        if (kind === 'discard') return send(DISCARD_URL, { paths: [path] }, kind, path)
        if (kind === 'clean') return send(CLEAN_URL, { paths: [path] }, kind, path)
        if (kind === 'ours' || kind === 'theirs') return send(RESOLVE_URL, { paths: [path], side: side }, kind, path)
      }

      function onAction(kind, file, group) {
        try {
          var path = toText(file && file.path)
          if (!path) return
          if (kind === 'copy') {
            copyPath(path)
            return
          }
          if (kind === 'discard' || kind === 'clean') {
            setConfirm({ kind: kind, path: path })
            return
          }
          run(kind, file, group, kind === 'ours' ? 'ours' : kind === 'theirs' ? 'theirs' : undefined)
        } catch (error) {
          /* ignore */
        }
      }

      function confirmLabel() {
        if (!confirm) return ''
        var template = confirm.kind === 'clean' ? t('confirmDelete') : t('confirmDiscard')
        return toText(template).replace('{path}', confirm.path)
      }

      function runConfirmed() {
        if (!confirm) return
        var kind = confirm.kind
        var path = confirm.path
        setConfirm(null)
        run(kind, { path: path }, {}, kind === 'clean' ? undefined : undefined)
      }

      try {
        if (!groups || groups.length === 0) return h('div', { className: 'gitbar-empty' }, t('clean'))
        var nodes = []
        for (var groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
          var group = groups[groupIndex]
          var stageable = group.key === 'unstaged' || group.key === 'untracked' || group.key === 'conflict'
          nodes.push(
            h(
              'div',
              { className: 'gitbar-group', key: 'group-' + group.key },
              h('span', { className: 'gitbar-grouptitle' }, t(group.title)),
              stageable
                ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-groupstage',
                    title: t('stageAll'),
                    'aria-label': t('stageAll'),
                    disabled: allBusy || Boolean(op),
                    onClick: stageAll
                  },
                  t('stageAll')
                )
                : null
            )
          )
          for (var fileIndex = 0; fileIndex < group.files.length; fileIndex += 1) {
            var file = group.files[fileIndex]
            var path = toText(file && file.path)
            var rowBusy = Boolean(op && op.path === path) || allBusy
            nodes.push(
              h(ChangedFileRow, {
                key: group.key + ':' + path + ':' + fileIndex,
                t: t,
                file: file,
                group: group,
                busy: rowBusy,
                onOpen: props.onOpen,
                onAction: onAction
              })
            )
            if (confirm && confirm.path === path) {
              nodes.push(
                h(
                  'div',
                  { className: 'gitbar-confirm', key: 'confirm-' + group.key + ':' + path },
                  h('span', { className: 'gitbar-confirm-text' }, confirmLabel()),
                  h('button', { type: 'button', className: 'gitbar-btn', onClick: runConfirmed }, t('confirm')),
                  h('button', { type: 'button', className: 'gitbar-btn', onClick: dismiss }, t('cancel'))
                )
              )
            }
          }
        }
        return h('div', { className: 'gitbar-list' }, nodes)
      } catch (error) {
        return h('div', { className: 'gitbar-empty' }, t('error'))
      }
    }

    /** Recent commits, collapsed behind a disclosure button; each row opens the commit detail. */
    function CommitList(props) {
      var t = props.t || translate
      var commits = props.commits
      // Treat a missing open prop as "shown": the framework only mounts the
      // flow component when the workspace menu asks for it.
      var open = props.open !== false
      try {
        if (!commits || commits.length === 0) return null
        return h(
          'div',
          { className: 'gitbar-commits' },
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-commitstoggle',
              'aria-expanded': open ? 'true' : 'false',
              onClick: function () {
                try {
                  if (typeof props.onToggle === 'function') props.onToggle()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            h('span', { className: 'gitbar-commitstitle' }, t('commits') + ' · ' + commits.length),
            h(
              'span',
              { className: 'gitbar-commitschev' + (open ? ' gitbar-commitschev-open' : ''), 'aria-hidden': 'true' },
              '›'
            )
          ),
          h(
            'div',
            {
              className: 'gitbar-commits-shell' + (open ? ' gitbar-commits-shell-open' : ''),
              'aria-hidden': open ? 'false' : 'true'
            },
            h(
              'div',
              { className: 'gitbar-commits-clip' },
              h(
                'div',
                { className: 'gitbar-commitlist' },
                commits.map(function (commit, index) {
                  var safe = commit && typeof commit === 'object' ? commit : {}
                  var subject = toText(safe.subject)
                  return h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-commit',
                      key: 'commit-' + toText(safe.full || safe.hash) + '-' + index,
                      title: subject,
                      tabIndex: open ? 0 : -1,
                      onClick: function () {
                        try {
                          if (typeof props.onOpen === 'function') props.onOpen(safe)
                        } catch (error) {
                          /* ignore */
                        }
                      }
                    },
                    h('span', { className: 'gitbar-hash' }, toText(safe.hash)),
                    h('span', { className: 'gitbar-subject' }, subject),
                    h('span', { className: 'gitbar-when' }, formatWhen(safe.iso, safe.when))
                  )
                })
              )
            )
          )
        )
      } catch (error) {
        return null
      }
    }

    /** Reason text for the branch create/delete/rename actions. */
    function branchFailureText(t, reason) {
      var safe = toText(reason)
      if (safe === 'bad-branch') return t('branchBad')
      if (safe === 'branch-exists') return t('branchExists')
      if (safe === 'unmerged') return t('branchUnmerged')
      if (safe === 'checked-out') return t('branchCheckedOut')
      if (safe === 'current-branch') return t('branchCurrentRefused')
      if (safe === 'unknown-branch') return t('branchUnknown')
      if (safe === 'switch-failed') return t('branchSwitchFailed')
      if (safe === 'stash-failed') return t('branchStashFailed')
      if (safe === 'confirm-required') return t('stashConfirmRequired')
      if (safe === 'unknown-from') return t('worktreeUnknownFrom')
      if (safe === 'bad-tag') return t('tagBad')
      if (safe === 'tag-exists') return t('tagExists')
      return t('error')
    }

    /** Reason text for the stash and branch actions. */
    function stashReasonText(t, reason, detail) {      var safe = toText(reason)
      if (safe === 'bad-ref' || safe === 'unknown-stash') return t('stashUnknown')
      if (safe === 'conflict') return t('stashConflict')
      if (safe === 'not-a-repository') return t('notRepo')
      var line = githubDetailText(detail)
      return line || t('error')
    }

    /** The stash list: save the working tree, apply/pop, drop. */
    function StashView(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var token = toNumber(props.token) || 0
      var listingHook = useState(null)
      var listing = listingHook[0]
      var setListing = listingHook[1]
      var pendingHook = useState('')
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var messageHook = useState('')
      var message = messageHook[0]
      var setMessage = messageHook[1]
      var untrackedHook = useState(false)
      var untracked = untrackedHook[0]
      var setUntracked = untrackedHook[1]
      var confirmHook = useState('')
      var confirm = confirmHook[0]
      var setConfirm = confirmHook[1]
      var errorHook = useState('')
      var error = errorHook[0]
      var setError = errorHook[1]
      var noticeHook = useState('')
      var notice = noticeHook[0]
      var setNotice = noticeHook[1]
      var saveConfirmHook = useState(false)
      var saveConfirm = saveConfirmHook[0]
      var setSaveConfirm = saveConfirmHook[1]
      var alive = useRef(true)
      var abort = useRef(null)

      function load() {
        try {
          if (abort.current) abort.current()
        } catch (error2) {
          /* ignore */
        }
        abort.current = requestJsonShared(
          withQuery(STASHES_URL, [{ key: 'session', value: sessionId }]),
          function (result) {
            abort.current = null
            if (!alive.current) return
            if (result && result.ok === true) setListing({ ok: true, stashes: Array.isArray(result.stashes) ? result.stashes : [] })
            else setListing({ ok: false })
          }
        )
      }

      useEffect(function () {
        alive.current = true
        setSaveConfirm(false)
        load()
        return function () {
          alive.current = false
          try {
            if (abort.current) abort.current()
          } catch (error2) {
            /* ignore */
          }
          abort.current = null
        }
      }, [sessionId, token])

      function act(url, body, key, done) {
        if (pending !== '') return
        setPending(key)
        setError('')
        setNotice('')
        requestJson(
          withQuery(url, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: JSON.stringify(body || {}) },
          function (result) {
            if (!alive.current) return
            setPending('')
            if (!result || result.ok !== true) {
              setError(stashReasonText(t, result && result.reason, result && result.detail))
              load()
              return
            }
            if (typeof done === 'function') done(result)
            load()
          }
        )
      }

      function save() {
        setSaveConfirm(false)
        act(STASH_PUSH_URL, { message: message, includeUntracked: untracked }, 'save', function (result) {
          if (result.created === false) {
            setNotice(t('stashNothing'))
            return
          }
          setMessage('')
          setNotice(t('stashSaved'))
        })
      }

      function apply(ref, pop) {
        act(STASH_APPLY_URL, { ref: ref, pop: pop === true }, 'apply:' + ref, function (result) {
          setNotice(toText(t(pop ? 'stashPopped' : 'stashApplied')).replace('{ref}', toText(result.ref)))
        })
      }

      function drop(ref) {
        if (confirm !== ref) {
          setConfirm(ref)
          return
        }
        act(STASH_DROP_URL, { ref: ref }, 'drop:' + ref, function (result) {
          setConfirm('')
          setNotice(toText(t('stashDropped')).replace('{ref}', toText(result.ref)))
        })
      }

      try {
        var stashes = listing && listing.ok === true ? listing.stashes : []
        var rows = stashes.map(function (stash, index) {
          var ref = toText(stash.ref)
          var busy = pending !== ''
          return h(
            'div',
            { className: 'gitbar-stash-row', key: ref + '-' + index },
            h(
              'div',
              { className: 'gitbar-stash-main' },
              h('span', { className: 'gitbar-stash-ref' }, ref),
              h('span', { className: 'gitbar-stash-subject', title: toText(stash.subject) }, toText(stash.subject) || t('stashEmpty')),
              h('span', { className: 'gitbar-stash-when' }, toText(stash.when))
            ),
            h(
              'div',
              { className: 'gitbar-stash-actions' },
              h('button', { type: 'button', className: 'gitbar-btn', disabled: busy, onClick: function () { apply(ref, false) } }, t('stashApply')),
              h('button', { type: 'button', className: 'gitbar-btn', disabled: busy, onClick: function () { apply(ref, true) } }, t('stashPop')),
              h(
                'button',
                { type: 'button', className: 'gitbar-btn' + (confirm === ref ? ' gitbar-github-danger' : ''), disabled: busy, onClick: function () { drop(ref) } },
                confirm === ref ? t('stashDropConfirm') : t('stashDrop')
              )
            )
          )
        })
        var content
        if (!listing || listing.loading === true) content = h('div', { className: 'gitbar-empty' }, t('loading'))
        else if (listing.ok !== true) content = h('div', { className: 'gitbar-empty' }, t('error'))
        else if (rows.length === 0) content = h('div', { className: 'gitbar-empty' }, t('stashEmpty'))
        else content = h('div', { className: 'gitbar-stash-list' }, rows)

        return h(
          'div',
          { className: 'gitbar-stash', 'aria-busy': pending ? 'true' : 'false' },
          h(
            'div',
            { className: 'gitbar-stash-head' },
            h('span', { className: 'gitbar-stash-title' }, t('stashes')),
            h('span', { className: 'gitbar-spacer' }),
            h(
              'button',
              { type: 'button', className: 'gitbar-btn', title: t('refresh'), onClick: load },
              refreshGlyph()
            ),
            h(
              'button',
              { type: 'button', className: 'gitbar-btn', title: t('backToList'), onClick: function () { try { if (typeof props.onBack === 'function') props.onBack() } catch (error2) {} } },
              closeGlyph()
            )
          ),
          h(
            'div',
            { className: 'gitbar-stash-save' },
            h('input', {
              type: 'text',
              className: 'gitbar-github-input',
              value: message,
              placeholder: t('stashMessage'),
              'aria-label': t('stashMessage'),
              disabled: pending === 'save',
              onChange: function (event) { setMessage(event && event.target ? event.target.value : '') },
              onKeyDown: function (event) {
                try {
                  if (!event) return
                  if (event.key !== 'Enter' && event.keyCode !== 13) return
                  if (typeof event.preventDefault === 'function') event.preventDefault()
                  if (pending === '') setSaveConfirm(true)
                } catch (error2) { /* ignore */ }
              }
            }),
            h(
              'label',
              { className: 'gitbar-stash-check' },
              h('input', {
                type: 'checkbox',
                checked: untracked,
                disabled: pending === 'save',
                onChange: function (event) { setUntracked(Boolean(event && event.target && event.target.checked)) }
              }),
              t('stashIncludeUntracked')
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn gitbar-github-primary',
                disabled: pending === 'save' || saveConfirm,
                onClick: function () { setSaveConfirm(true) }
              },
              pending === 'save' ? t('loading') : t('stashSave')
            )
          ),
          saveConfirm
            ? h(
              'div',
              { className: 'gitbar-stash-saveconfirm', role: 'alert' },
              h('span', { className: 'gitbar-stash-saveconfirm-text' }, t('stashSaveConfirm')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn gitbar-github-primary',
                  disabled: pending === 'save',
                  onClick: save
                },
                t('stashSaveConfirmAction')
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn',
                  disabled: pending === 'save',
                  onClick: function () { setSaveConfirm(false) }
                },
                t('cancel')
              )
            )
            : null,
          error ? h('div', { className: 'gitbar-gp-error', role: 'alert' }, error) : null,
          notice ? h('div', { className: 'gitbar-wt-notice', role: 'status' }, notice) : null,
          content
        )
      } catch (error2) {
        return h('div', { className: 'gitbar-empty' }, t('error'))
      }
    }

    /** The branch picker, replacing the panel body while open. */
    function BranchPicker(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var token = toNumber(props.token) || 0
      var listingHook = useState(null)
      var listing = listingHook[0]
      var setListing = listingHook[1]
      var pendingHook = useState('')
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var failureHook = useState(null)
      var failure = failureHook[0]
      var setFailure = failureHook[1]
      var switchAbort = useRef(null)
      var alive = useRef(true)
      var newNameHook = useState('')
      var newName = newNameHook[0]
      var setNewName = newNameHook[1]
      var renameNameHook = useState('')
      var renameName = renameNameHook[0]
      var setRenameName = renameNameHook[1]
      var actionBusyHook = useState('')
      var actionBusy = actionBusyHook[0]
      var setActionBusy = actionBusyHook[1]
      var actionErrorHook = useState(null)
      var actionError = actionErrorHook[0]
      var setActionError = actionErrorHook[1]
      var confirmDeleteHook = useState('')
      var confirmDelete = confirmDeleteHook[0]
      var setConfirmDelete = confirmDeleteHook[1]
      var forceTargetHook = useState('')
      var forceTarget = forceTargetHook[0]
      var setForceTarget = forceTargetHook[1]
      var reloadHook = useState(0)
      var reload = reloadHook[0]
      var setReload = reloadHook[1]
      var tagsHook = useState([])
      var tags = tagsHook[0]
      var setTags = tagsHook[1]
      var tagNameHook = useState('')
      var tagName = tagNameHook[0]
      var setTagName = tagNameHook[1]
      var tagMessageHook = useState('')
      var tagMessage = tagMessageHook[0]
      var setTagMessage = tagMessageHook[1]
      var tagBusyHook = useState(false)
      var tagBusy = tagBusyHook[0]
      var setTagBusy = tagBusyHook[1]
      var tagErrorHook = useState('')
      var tagError = tagErrorHook[0]
      var setTagError = tagErrorHook[1]
      var tagNoticeHook = useState('')
      var tagNotice = tagNoticeHook[0]
      var setTagNotice = tagNoticeHook[1]
      var dirtyPromptHook = useState(null)
      var dirtyPrompt = dirtyPromptHook[0]
      var setDirtyPrompt = dirtyPromptHook[1]
      var stashConfirmHook = useState(null)
      var stashConfirm = stashConfirmHook[0]
      var setStashConfirm = stashConfirmHook[1]
      var branchQueryHook = useState('')
      var branchQueryState = branchQueryHook[0]
      var setBranchQueryState = branchQueryHook[1]

      useEffect(function () {
        alive.current = true
        return function () {
          alive.current = false
          try {
            if (switchAbort.current) switchAbort.current()
          } catch (error) {
            /* ignore */
          }
          switchAbort.current = null
        }
      }, [])

      useEffect(function () {
        setListing({ loading: true })
        return requestJsonShared(withQuery(BRANCHES_URL, [{ key: 'session', value: sessionId }]), function (payload) {
          if (payload.ok === true && payload.branches && typeof payload.branches.length === 'number') {
            setListing({ ok: true, current: toText(payload.current), branches: payload.branches })
          } else {
            setListing({ ok: false, reason: toText(payload.reason) })
          }
        })
      }, [sessionId, token, reload])

      useEffect(function () {
        return requestJsonShared(withQuery(TAGS_URL, [{ key: 'session', value: sessionId }]), function (result) {
          if (result && result.ok === true) setTags(Array.isArray(result.tags) ? result.tags : [])
        })
      }, [sessionId, reload])

      function choose(branchName, mode) {
        var name = toText(branchName)
        if (!name || pending) return
        if (listing && listing.ok === true && name === listing.current) return
        try {
          if (switchAbort.current) switchAbort.current()
        } catch (error) {
          /* ignore */
        }
        setFailure(null)
        setPending(name)
        switchAbort.current = requestJson(
          withQuery(SWITCH_URL, [{ key: 'session', value: sessionId }]),
          {
            method: 'POST',
            body: JSON.stringify({
              branch: name,
              mode: mode || undefined,
              confirmStash: mode === 'stash' ? true : undefined
            })
          },
          function (payload) {
            if (!alive.current) return
            setPending('')
            switchAbort.current = null
            if (payload.ok === true) {
              setDirtyPrompt(null)
              try {
                if (typeof props.onSwitched === 'function') props.onSwitched(toText(payload.branch) || name)
              } catch (error) {
                /* ignore */
              }
              return
            }
            if (toText(payload.reason) === 'dirty') {
              setStashConfirm(null)
              setDirtyPrompt({ branch: name, files: toNumber(payload.files) || 0 })
              return
            }
            setFailure({ reason: toText(payload.reason), detail: toText(payload.detail), stashed: payload.stashed === true })
          }
        )
      }

      function resolveDirty(mode) {
        if (!dirtyPrompt) return
        var prompt = dirtyPrompt
        setStashConfirm(null)
        setDirtyPrompt(null)
        if (prompt.create === true) createBranch(true, mode, prompt.branch)
        else choose(prompt.branch, mode)
      }

      function confirmStashSwitch() {
        if (!stashConfirm) return
        var prompt = stashConfirm
        setStashConfirm(null)
        setDirtyPrompt(null)
        if (prompt.create === true) createBranch(true, 'stash', prompt.branch)
        else choose(prompt.branch, 'stash')
      }

      function branchAction(url, body, done, onDirty) {
        if (actionBusy !== '') return
        setActionBusy(url)
        setActionError(null)
        requestJson(
          withQuery(url, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: JSON.stringify(body || {}) },
          function (result) {
            if (!alive.current) return
            setActionBusy('')
            if (!result || result.ok !== true) {
              if (toText(result && result.reason) === 'dirty' && typeof onDirty === 'function') {
                onDirty({ branch: toText(body && body.name), files: toNumber(result.files) || 0 })
                return
              }
              setActionError({ reason: toText(result && result.reason), detail: toText(result && result.detail) })
              if (toText(result && result.reason) === 'unmerged') setForceTarget(toText(body && body.name))
              return
            }
            setForceTarget('')
            setActionError(null)
            if (typeof done === 'function') done(result)
            setReload(function (value) { return value + 1 })
          }
        )
      }

      function createBranch(switchIt, mode, nameOverride) {
        var name = toText(nameOverride || newName).trim()
        if (name === '') {
          setActionError({ reason: 'bad-branch', detail: '' })
          return
        }
        branchAction(
          BRANCH_CREATE_URL,
          {
            name: name,
            from: listing && listing.ok === true ? toText(listing.current) : 'HEAD',
            switch: switchIt === true,
            mode: mode || undefined,
            confirmStash: mode === 'stash' ? true : undefined
          },
          function (result) {
            setNewName('')
            setDirtyPrompt(null)
            if (switchIt === true) {
              try {
                if (typeof props.onSwitched === 'function') props.onSwitched(toText(result.name) || name)
              } catch (error) {
                /* ignore */
              }
            }
          },
          function (prompt) {
            setStashConfirm(null)
            setDirtyPrompt({ branch: name, files: prompt.files, create: true })
          }
        )
      }

      function renameCurrent() {
        var to = toText(renameName).trim()
        if (to === '' || !listing || listing.ok !== true) {
          setActionError({ reason: 'bad-branch', detail: '' })
          return
        }
        branchAction(BRANCH_RENAME_URL, { from: toText(listing.current), to: to }, function () {
          setRenameName('')
        })
      }

      function deleteBranch(name, force) {
        branchAction(BRANCH_DELETE_URL, { name: name, force: force === true }, function () {
          setConfirmDelete('')
          setForceTarget('')
        })
      }

      function createTag() {
        var name = toText(tagName).trim()
        if (name === '' || tagBusy) return
        setTagBusy(true)
        setTagError('')
        setTagNotice('')
        requestJson(
          withQuery(TAG_CREATE_URL, [{ key: 'session', value: sessionId }]),
          {
            method: 'POST',
            body: JSON.stringify({
              name: name,
              message: toText(tagMessage).trim(),
              target: listing && listing.ok === true ? toText(listing.current) : 'HEAD'
            })
          },
          function (result) {
            if (!alive.current) return
            setTagBusy(false)
            if (!result || result.ok !== true) {
              setTagError(branchFailureText(t, result && result.reason))
              return
            }
            setTagName('')
            setTagMessage('')
            setTagNotice(toText(t('tagCreated')).replace('{name}', name))
            setReload(function (value) { return value + 1 })
          }
        )
      }

      try {
        var branches = listing && listing.ok === true ? listing.branches : []
        var branchSearchText = toText(branchQueryState).trim().toLowerCase()
        var visibleBranches = branchSearchText === ''
          ? branches
          : branches.filter(function (item) {
            return toText(item && item.name).toLowerCase().includes(branchSearchText)
          })
        var rows = []
        for (var index = 0; index < visibleBranches.length; index += 1) {
          var branch = visibleBranches[index] && typeof visibleBranches[index] === 'object' ? visibleBranches[index] : {}
          var name = toText(branch.name)
          var isCurrent = branch.current === true || name === (listing && listing.current)
          var isPending = pending === name
          rows.push(
            h(
              'div',
              {
                className: 'gitbar-picker-row',
                key: 'branch-' + name + '-' + index,
                style: { animationDelay: Math.min(index, ROW_STAGGER_CAP) * ROW_STAGGER_MS + 'ms' }
              },
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-branchrow',
                  disabled: pending !== '' || isCurrent,
                  'aria-current': isCurrent ? 'true' : undefined,
                  title: name,
                  onClick: function (boundName) {
                    return function () {
                      choose(boundName)
                    }
                  }(name)
                },
                h('span', { className: 'gitbar-check', 'aria-hidden': 'true' }, isCurrent ? '✓' : ''),
                h(
                  'span',
                  { className: 'gitbar-branchrow-main' },
                  h(
                    'span',
                    { className: 'gitbar-branchrow-name' },
                    name,
                    branch.upstream ? h('span', { className: 'gitbar-branchrow-up' }, toText(branch.upstream)) : null
                  ),
                  h('span', { className: 'gitbar-branchrow-sub' }, toText(branch.subject))
                ),
                isPending ? h('span', { className: 'gitbar-busy', 'aria-hidden': 'true' }) : null,
                h('span', { className: 'gitbar-branchrow-when' }, toText(branch.when))
              ),
              !isCurrent
                ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-branchdel' + (confirmDelete === name ? ' gitbar-branchdel-confirm' : ''),
                    title: t('branchDelete'),
                    'aria-label': t('branchDelete'),
                    disabled: actionBusy !== '',
                    onClick: function (boundName) {
                      return function () {
                        if (confirmDelete === boundName) deleteBranch(boundName, false)
                        else setConfirmDelete(boundName)
                      }
                    }(name)
                  },
                  confirmDelete === name ? t('branchDeleteConfirm') : '×'
                )
                : null
            )
          )
        }

        var failureNode = failure
          ? h(
            'div',
            { className: 'gitbar-picker-error', role: 'alert' },
            h('span', { className: 'gitbar-picker-errmsg' }, failure.stashed ? t('switchFailedStashed') : switchFailureText(failure.reason, t)),
            failure.detail ? h('pre', { className: 'gitbar-switch-detail' }, failure.detail) : null,
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                title: t('close'),
                'aria-label': t('close'),
                onClick: function () {
                  setFailure(null)
                }
              },
              closeGlyph()
            )
          )
          : null

        var dirtyNode = dirtyPrompt
          ? h(
            'div',
            { className: 'gitbar-switchdirty', role: 'alert' },
            h(
              'div',
              { className: 'gitbar-switchdirty-text' },
              stashConfirm
                ? toText(stashConfirm.create ? t('stashConfirmCreateTitle') : t('stashConfirmTitle')).replace(
                  '{branch}',
                  stashConfirm.branch
                )
                : toText(t('switchDirtyTitle')).replace('{n}', String(dirtyPrompt.files)) + ' · ' + dirtyPrompt.branch
            ),
            stashConfirm ? h('div', { className: 'gitbar-switchdirty-hint' }, t('stashConfirmHint')) : null,
            stashConfirm
              ? h(
                'div',
                { className: 'gitbar-switchdirty-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-primary',
                    disabled: pending !== '',
                    onClick: confirmStashSwitch
                  },
                  t('stashConfirmAction')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    disabled: pending !== '',
                    onClick: function () { setStashConfirm(null) }
                  },
                  t('cancel')
                )
              )
              : h(
                'div',
                { className: 'gitbar-switchdirty-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-primary',
                    disabled: pending !== '',
                    onClick: function () {
                      setStashConfirm({ branch: dirtyPrompt.branch, create: dirtyPrompt.create === true })
                    }
                  },
                  t('switchStashFirst')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    disabled: pending !== '',
                    onClick: function () { resolveDirty('direct') }
                  },
                  t('switchDirect')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    disabled: pending !== '',
                    onClick: function () {
                      setStashConfirm(null)
                      setDirtyPrompt(null)
                    }
                  },
                  t('cancel')
                )
              )
          )
          : null

        var opsNode = h(
          'div',
          { className: 'gitbar-branchops' },
          h('div', { className: 'gitbar-branchops-title' }, t('branchCreate')),
          h(
            'div',
            { className: 'gitbar-branchops-row' },
            h('input', {
              type: 'text',
              className: 'gitbar-github-input',
              value: newName,
              placeholder: t('branchNamePlaceholder'),
              'aria-label': t('branchCreate'),
              disabled: actionBusy !== '',
              onChange: function (event) {
                setNewName(event && event.target ? event.target.value : '')
              },
              onKeyDown: function (event) {
                try {
                  if (!event) return
                  if (event.key !== 'Enter' && event.keyCode !== 13) return
                  if (typeof event.preventDefault === 'function') event.preventDefault()
                  if (actionBusy === '') createBranch(false)
                } catch (error2) {
                  /* ignore */
                }
              }
            }),
            h(
              'button',
              { type: 'button', className: 'gitbar-btn', disabled: actionBusy !== '' || toText(newName).trim() === '', onClick: function () { createBranch(false) } },
              t('branchCreate')
            ),
            h(
              'button',
              { type: 'button', className: 'gitbar-btn gitbar-github-primary', disabled: actionBusy !== '' || toText(newName).trim() === '', onClick: function () { createBranch(true) } },
              t('branchCreateSwitch')
            )
          ),
          h(
            'div',
            { className: 'gitbar-branchops-row' },
            h('input', {
              type: 'text',
              className: 'gitbar-github-input',
              value: renameName,
              placeholder: t('branchRename'),
              'aria-label': t('branchRename'),
              disabled: actionBusy !== '',
              onChange: function (event) {
                setRenameName(event && event.target ? event.target.value : '')
              }
            }),
            h(
              'button',
              { type: 'button', className: 'gitbar-btn', disabled: actionBusy !== '' || toText(renameName).trim() === '', onClick: renameCurrent },
              t('branchRenameAction')
            )
          ),
          actionError
            ? h(
              'div',
              { className: 'gitbar-branchops-error', role: 'alert' },
              h('span', null, branchFailureText(t, actionError.reason)),
              actionError.detail ? h('span', { className: 'gitbar-branchops-detail' }, actionError.detail) : null,
              forceTarget
                ? h(
                  'button',
                  { type: 'button', className: 'gitbar-btn gitbar-github-danger', disabled: actionBusy !== '', onClick: function () { deleteBranch(forceTarget, true) } },
                  t('branchForceDelete')
                )
                : null
            )
            : null
        )

        var tagsNode = h(
          'div',
          { className: 'gitbar-branchops' },
          h('div', { className: 'gitbar-branchops-title' }, t('tags') + (tags.length > 0 ? ' · ' + tags.length : '')),
          h(
            'div',
            { className: 'gitbar-branchops-row' },
            h('input', {
              type: 'text',
              className: 'gitbar-github-input',
              value: tagName,
              placeholder: t('tagNamePlaceholder'),
              'aria-label': t('tagCreate'),
              disabled: tagBusy,
              onChange: function (event) {
                setTagName(event && event.target ? event.target.value : '')
              }
            }),
            h('input', {
              type: 'text',
              className: 'gitbar-github-input',
              value: tagMessage,
              placeholder: t('tagMessagePlaceholder'),
              'aria-label': t('tagMessagePlaceholder'),
              disabled: tagBusy,
              onChange: function (event) {
                setTagMessage(event && event.target ? event.target.value : '')
              }
            }),
            h(
              'button',
              { type: 'button', className: 'gitbar-btn', disabled: tagBusy || toText(tagName).trim() === '', onClick: createTag },
              t('tagCreate')
            )
          ),
          tagError ? h('div', { className: 'gitbar-branchops-error', role: 'alert' }, tagError) : null,
          tagNotice ? h('div', { className: 'gitbar-branchops-notice', role: 'status' }, tagNotice) : null,
          tags.length > 0
            ? h(
              'div',
              { className: 'gitbar-taglist' },
              tags.slice(0, 20).map(function (tag) {
                return h('span', { className: 'gitbar-tag', key: toText(tag.name), title: toText(tag.hash) }, toText(tag.name))
              })
            )
            : null
        )

        var content
        if (!listing || listing.loading === true) content = h('div', { className: 'gitbar-empty' }, t('loading'))
        else if (listing.ok !== true) content = h('div', { className: 'gitbar-empty' }, t('error'))
        else if (branches.length === 0) content = h('div', { className: 'gitbar-empty' }, t('noBranches'))
        else if (visibleBranches.length === 0) content = h('div', { className: 'gitbar-empty' }, t('branchNoMatch'))
        else content = h('div', { className: 'gitbar-picker-rows' }, rows)

        return h(
          'div',
          { className: 'gitbar-picker', 'aria-busy': pending ? 'true' : 'false' },
          h(
            'div',
            { className: 'gitbar-picker-head' },
            h('span', { className: 'gitbar-picker-title' }, t('switchBranch')),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                title: t('backToList'),
                'aria-label': t('backToList'),
                onClick: function () {
                  try {
                    if (typeof props.onClose === 'function') props.onClose()
                  } catch (error) {
                    /* ignore */
                  }
                }
              },
              closeGlyph()
            )
          ),
          h('input', {
            type: 'text',
            className: 'gitbar-github-input gitbar-branch-search',
            value: branchQueryState,
            placeholder: t('branchSearchPlaceholder'),
            'aria-label': t('branchSearchPlaceholder'),
            onChange: function (event) {
              setBranchQueryState(event && event.target ? event.target.value : '')
            }
          }),
          failureNode,
          dirtyNode,
          content,
          opsNode,
          tagsNode
        )
      } catch (error) {
        return h('div', { className: 'gitbar-empty' }, t('error'))
      }
    }

    /** The commit detail view: metadata, file stats, and the commit's patch. */
    function CommitDetail(props) {
      var t = props.t || translate
      var hash = toText(props.hash)
      var fallbackIso = toText(props.iso)
      var fallbackWhen = toText(props.when)
      var sessionId = toText(props.sessionId)
      var retryHook = useState(0)
      var retry = retryHook[0]
      var setRetry = retryHook[1]
      var payloadHook = useState(null)
      var payload = payloadHook[0]
      var setPayload = payloadHook[1]
      var copiedHook = useState(false)
      var copied = copiedHook[0]
      var setCopied = copiedHook[1]
      var copiedTimer = useRef(null)
      var alive = useRef(true)
      var replayBusyHook = useState('')
      var replayBusy = replayBusyHook[0]
      var setReplayBusy = replayBusyHook[1]
      var replayConfirmHook = useState('')
      var replayConfirm = replayConfirmHook[0]
      var setReplayConfirm = replayConfirmHook[1]
      var replayErrorHook = useState('')
      var replayError = replayErrorHook[0]
      var setReplayError = replayErrorHook[1]

      useEffect(function () {
        alive.current = true
        return function () {
          alive.current = false
          try {
            if (copiedTimer.current !== null) clearTimeout(copiedTimer.current)
          } catch (error) {
            /* ignore */
          }
          copiedTimer.current = null
        }
      }, [])

      useEffect(function () {
        setPayload({ loading: true })
        return requestJson(
          withQuery(COMMIT_URL, [{ key: 'session', value: sessionId }, { key: 'hash', value: hash }]),
          null,
          function (data) {
            if (data.ok === true && data.commit) setPayload({ ok: true, data: data })
            else setPayload({ ok: false, reason: toText(data.reason) })
          }
        )
      }, [hash, sessionId, retry])

      function copyHash() {
        var full = payload && payload.ok === true && payload.data.commit ? toText(payload.data.commit.full) : (toText(hash) || '')
        if (!full) return
        copyClientText(full, function (ok) {
          if (!ok || !alive.current) return
          setCopied(true)
          if (copiedTimer.current !== null) clearTimeout(copiedTimer.current)
          copiedTimer.current = setTimeout(function () {
            if (alive.current) setCopied(false)
          }, 1600)
        })
      }

      /**
       * A commit file row: hand the target to the capsule, which opens the
       * Sidebar review (or the in-panel review when it is unavailable) and
       * keeps the popover open.
       */
      function pickFile(targetFile, fullHash, shortHash) {
        var file = targetFile && typeof targetFile === 'object' ? targetFile : {}
        var path = toText(file.path)
        if (!path) return
        var target = {
          mode: 'commit',
          path: path,
          hash: toText(fullHash) || hash,
          hashShort: toText(shortHash) || (toText(fullHash) || hash).slice(0, 7),
          iso: fallbackIso,
          when: fallbackWhen,
          sessionId: sessionId
        }
        try {
          if (typeof props.onHandoff === 'function') props.onHandoff(target)
        } catch (error) {
          /* ignore */
        }
      }

      function goBack() {
        try {
          if (typeof props.onBack === 'function') props.onBack()
        } catch (error) {
          /* ignore */
        }
      }

      function replay(action) {
        if (replayBusy !== '') return
        if (replayConfirm !== action) {
          setReplayConfirm(action)
          return
        }
        setReplayConfirm('')
        setReplayBusy(action)
        setReplayError('')
        requestJson(
          withQuery(action === 'revert' ? REVERT_URL : CHERRY_PICK_URL, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: JSON.stringify({ hash: hash }) },
          function (result) {
            if (!alive.current) return
            setReplayBusy('')
            if (!result || result.ok !== true) {
              setReplayError(toText(result && result.reason) === 'conflict' ? t('replayConflict') : t('replayFailed'))
              return
            }
            goBack()
          }
        )
      }

      var backButton = h(
        'button',
        { type: 'button', className: 'gitbar-btn', title: t('backToList'), onClick: goBack },
        '←' + t('backToList')
      )

      try {
        if (!payload || payload.loading === true) {
          return h('div', { className: 'gitbar-commit-detail' }, backButton, h('div', { className: 'gitbar-empty' }, t('loading')))
        }
        if (payload.ok !== true) {
          return h(
            'div',
            { className: 'gitbar-commit-detail' },
            backButton,
            h(
              'div',
              { className: 'gitbar-empty' },
              h('div', null, t('error')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn',
                  onClick: function () {
                    setRetry(function (value) {
                      return value + 1
                    })
                  }
                },
                t('refresh')
              )
            )
          )
        }

        var data = payload.data || {}
        var commit = data.commit && typeof data.commit === 'object' ? data.commit : {}
        var files = data.files && typeof data.files.length === 'number' ? data.files : []
        var additions = toNumber(data.additions) || 0
        var deletions = toNumber(data.deletions) || 0
        var bodyText = toText(commit.body)
        var fullHash = toText(commit.full) || hash
        var shortHash = toText(commit.hash) || fullHash.slice(0, 7)

        var fileNodes = []
        for (var index = 0; index < files.length; index += 1) {
          var file = files[index] && typeof files[index] === 'object' ? files[index] : {}
          var path = toText(file.path)
          var fileAdd = toNumber(file.additions)
          var fileDel = toNumber(file.deletions)
          fileNodes.push(
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-filelink',
                key: 'commit-file-' + path + '-' + index,
                title: path,
                onClick: function (boundFile, boundHash, boundShort) {
                  return function () {
                    pickFile(boundFile, boundHash, boundShort)
                  }
                }(file, fullHash, shortHash)
              },
              h('span', { className: 'gitbar-addstat' }, '+' + (fileAdd === null ? 0 : fileAdd)),
              h('span', { className: 'gitbar-delstat' }, '−' + (fileDel === null ? 0 : fileDel)),
              h('span', { className: 'gitbar-filelink-path' }, path)
            )
          )
        }

        return h(
          'div',
          { className: 'gitbar-commit-detail' },
          h(
            'div',
            { className: 'gitbar-commit-head' },
            backButton,
            h('span', { className: 'gitbar-commit-hash', title: toText(commit.full) }, toText(commit.hash)),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                title: t('copyHash'),
                'aria-label': t('copyHash'),
                onClick: copyHash
              },
              copied ? t('copied') : t('copyHash')
            ),
            h('span', { className: 'gitbar-spacer' }),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                disabled: replayBusy !== '',
                onClick: function () { replay('cherry-pick') }
              },
              replayBusy === 'cherry-pick' ? t('loading') : replayConfirm === 'cherry-pick' ? t('cherryPickConfirm') : t('cherryPick')
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn gitbar-github-danger',
                disabled: replayBusy !== '',
                onClick: function () { replay('revert') }
              },
              replayBusy === 'revert' ? t('loading') : replayConfirm === 'revert' ? t('revertConfirm') : t('revert')
            )
          ),
          replayError ? h('div', { className: 'gitbar-gp-error', role: 'alert' }, replayError) : null,
          h('div', { className: 'gitbar-commit-subject' }, toText(commit.subject)),
          h(
            'div',
            { className: 'gitbar-commit-meta' },
            toText(commit.author) +
              (toText(commit.email) ? ' <' + toText(commit.email) + '>' : '') +
              ' · ' +
              formatWhen(commit.iso || fallbackIso, commit.when || fallbackWhen) +
              ' · +' +
              additions +
              ' −' +
              deletions
          ),
          bodyText ? h('div', { className: 'gitbar-commit-body', title: bodyText }, bodyText) : null,
          files.length > 0
            ? h('div', { className: 'gitbar-files' }, h('div', { className: 'gitbar-files-title' }, t('files') + ' · ' + files.length), fileNodes)
            : null
        )
      } catch (error) {
        return h('div', { className: 'gitbar-commit-detail' }, h('div', { className: 'gitbar-empty' }, t('error')))
      }
    }

    /** The unified diff body: per-file segments, line numbers, tints. */
    function DiffBody(props) {
      var t = props.t || translate
      var diff = props.diff

      try {
        if (!diff || diff.loading === true) return h('div', { className: 'gitbar-empty' }, t('loading'))
        if (diff.ok !== true) return h('div', { className: 'gitbar-empty' }, t('error'))
        var parsed = parseUnifiedDiff(diff.text)
        var filePaths = parsed.filePaths || []
        var rows = parsed.rows
        if (rows.length === 0) return h('div', { className: 'gitbar-empty' }, t('noDiff'))

        var capped = rows.length > MAX_DIFF_ROWS
        var visible = capped ? rows.slice(0, MAX_DIFF_ROWS) : rows

        // Group rows into per-file segments so multi-file patches get headings.
        var segments = []
        for (var index = 0; index < visible.length; index += 1) {
          var row = visible[index]
          var file = typeof row.file === 'number' ? row.file : 0
          if (segments.length === 0 || segments[segments.length - 1].file !== file) segments.push({ file: file, rows: [] })
          segments[segments.length - 1].rows.push(row)
        }

        function lineNode(lineRow, at) {
          var kind = lineRow.kind
          var lineClass = 'gitbar-line'
          if (kind === 'add') lineClass += ' gitbar-line-add'
          else if (kind === 'del') lineClass += ' gitbar-line-del'
          else if (kind === 'hunk') lineClass += ' gitbar-line-hunk'
          else if (kind === 'meta') lineClass += ' gitbar-line-meta'
          var signature = kind === 'add' ? '+' : kind === 'del' ? '-' : kind === 'hunk' || kind === 'meta' ? '' : ' '
          return h(
            'div',
            { className: lineClass, key: 'diff-' + at },
            h('span', { className: 'gitbar-ln', 'aria-hidden': 'true' }, lineRow.oldNo === null ? '' : String(lineRow.oldNo)),
            h('span', { className: 'gitbar-ln', 'aria-hidden': 'true' }, lineRow.newNo === null ? '' : String(lineRow.newNo)),
            kind === 'hunk' || kind === 'meta' ? null : h('span', { className: 'gitbar-sig', 'aria-hidden': 'true' }, signature),
            h('span', { className: 'gitbar-code' }, lineRow.text === '' ? ' ' : toText(lineRow.text))
          )
        }

        var multiFile = segments.length > 1
        var segmentNodes = []
        for (var segmentIndex = 0; segmentIndex < segments.length; segmentIndex += 1) {
          var segment = segments[segmentIndex]
          var segmentPath = filePaths[segment.file] || ''
          var segmentRows = []
          for (var rowIndex = 0; rowIndex < segment.rows.length; rowIndex += 1) {
            segmentRows.push(lineNode(segment.rows[rowIndex], rowIndex))
          }
          segmentNodes.push(
            h(
              'div',
              { className: 'gitbar-diff-file', key: 'segment-' + segmentIndex },
              multiFile && segmentPath ? h('div', { className: 'gitbar-diff-filehead' }, segmentPath) : null,
              h('div', { className: 'gitbar-difflines' }, segmentRows)
            )
          )
        }

        var summary = multiFile ? '' : diffSummaryText(parsed.summary, props.path)
        return h(
          'div',
          { className: 'gitbar-diff' },
          summary ? h('div', { className: 'gitbar-diffhead', key: 'diffhead' }, summary) : null,
          h('div', { className: 'gitbar-diff-files', key: 'files' }, segmentNodes),
          capped || diff.truncated === true ? h('div', { className: 'gitbar-foot', key: 'difffoot' }, t('truncated')) : null
        )
      } catch (error) {
        return h('div', { className: 'gitbar-empty' }, t('error'))
      }
    }

    /** In-panel diff review (the fallback path when the Sidebar is unavailable). */
    function DiffReview(props) {
      var t = props.t || translate
      var path = toText(props.path)
      var staged = props.staged === true
      var untracked = props.untracked === true
      var sessionId = toText(props.sessionId)
      var refreshToken = toNumber(props.token) || 0
      var hash = toText(props.hash)
      var hashShort = toText(props.hashShort)

      var diffHook = useState(null)
      var diff = diffHook[0]
      var setDiff = diffHook[1]
      var copiedHook = useState(false)
      var copied = copiedHook[0]
      var setCopied = copiedHook[1]
      var copiedTimer = useRef(null)
      var alive = useRef(true)

      useEffect(function () {
        alive.current = true
        return function () {
          alive.current = false
          try {
            if (copiedTimer.current !== null) clearTimeout(copiedTimer.current)
          } catch (error) {
            /* ignore */
          }
          copiedTimer.current = null
        }
      }, [])

      useEffect(function () {
        setDiff({ loading: true })
        if (!path) {
          setDiff({ ok: false })
          return function () {}
        }
        var url = hash
          ? withQuery(COMMIT_DIFF_URL, [
            { key: 'session', value: sessionId },
            { key: 'path', value: path },
            { key: 'hash', value: hash }
          ])
          : withQuery(DIFF_URL, [
            { key: 'session', value: sessionId },
            { key: 'path', value: path },
            { key: 'staged', value: staged ? '1' : '0' }
          ])
        return requestJson(url, null, function (payload) {
          if (payload.ok === true && typeof payload.diff === 'string') {
            setDiff({
              ok: true,
              text: payload.diff,
              truncated: payload.truncated === true,
              untracked: hash ? false : payload.untracked === true
            })
          } else {
            setDiff({ ok: false })
          }
        })
      }, [path, staged, sessionId, refreshToken, hash])

      function onCopy() {
        var text = diff && diff.ok === true ? toText(diff.text) : ''
        if (!text) return
        copyClientText(text, function (ok) {
          if (!ok || !alive.current) return
          setCopied(true)
          if (copiedTimer.current !== null) clearTimeout(copiedTimer.current)
          copiedTimer.current = setTimeout(function () {
            if (alive.current) setCopied(false)
          }, 1600)
        })
      }

      function onBack() {
        try {
          if (typeof props.onBack === 'function') props.onBack()
        } catch (error) {
          /* ignore */
        }
      }

      try {
        return h(
          'div',
          { className: 'gitbar-review' },
          h(
            'div',
            { className: 'gitbar-reviewhead' },
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                title: t('back'),
                'aria-label': t('back'),
                onClick: onBack
              },
              '←' + t('back')
            ),
            h('span', { className: 'gitbar-path', title: path }, path),
            staged ? h('span', { className: 'gitbar-chip' }, t('staged')) : null,
            untracked ? h('span', { className: 'gitbar-chip' }, t('untracked')) : null,
            hash ? h('span', { className: 'gitbar-chip', title: hash }, hashShort || hash.slice(0, 7)) : null,
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                title: t('copyDiff'),
                'aria-label': t('copyDiff'),
                onClick: onCopy
              },
              copied ? t('copied') : t('copyDiff')
            )
          ),
          h(DiffBody, { t: t, diff: diff, path: path })
        )
      } catch (error) {
        return h('div', { className: 'gitbar-empty' }, t('error'))
      }
    }

    /** The review header shared by the Sidebar body: path, mode chips, refresh, copy. */
    function ReviewHeader(props) {
      var t = props.t || translate
      try {
        var chips = []
        if (props.mode === 'commit') {
          if (props.hashShort) {
            chips.push(
              h(
                'span',
                { className: 'gitbar-chip gitbar-chip-commit', key: 'commit', title: toText(props.hash) || props.hashShort },
                t('commitChip') + ' ' + props.hashShort
              )
            )
          }
        } else {
          if (props.staged) chips.push(h('span', { className: 'gitbar-chip', key: 'staged' }, t('staged')))
          if (props.untracked) chips.push(h('span', { className: 'gitbar-chip', key: 'untracked' }, t('untracked')))
        }
        return h(
          'div',
          { className: 'gitbar-reviewhead' },
          props.onBack
            ? h(
              'button',
              { type: 'button', className: 'gitbar-btn', title: t('backToList'), onClick: props.onBack },
              '←' + t('backToList')
            )
            : null,
          h('span', { className: 'gitbar-path', title: props.path }, props.path || t('reviewTitle')),
          props.mode === 'commit' && (toText(props.iso) || toText(props.when))
            ? h('span', { className: 'gitbar-when' }, formatWhen(props.iso, props.when))
            : null,
          chips.length > 0 ? chips : null,
          h('span', { className: 'gitbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn',
              title: t('refresh'),
              'aria-label': t('refresh'),
              onClick: function () {
                try {
                  if (typeof props.onRefresh === 'function') props.onRefresh()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            refreshGlyph()
          ),
          props.showCopy === false
            ? null
            : h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                title: t('copyDiff'),
                'aria-label': t('copyDiff'),
                onClick: function () {
                  try {
                    if (typeof props.onCopy === 'function') props.onCopy()
                  } catch (error) {
                    /* ignore */
                  }
                }
              },
              props.copied ? t('copied') : t('copyDiff')
            )
        )
      } catch (error) {
        return h('div', { className: 'gitbar-reviewhead' }, h('span', { className: 'gitbar-path' }, t('error')))
      }
    }

    /** The guide-opened body: a hint plus the grouped working-tree changes. */
    function SidebarFileList(props) {
      var t = props.t || translate
      var state = props.state
      try {
        var hint = h('div', { className: 'gitbar-sidebar-hint' }, t('pickFileHint'))
        if (!state || state.loading === true) {
          return h('div', { className: 'gitbar-sidebar-list' }, hint, h('div', { className: 'gitbar-empty' }, t('loading')))
        }
        if (state.ok !== true) {
          return h('div', { className: 'gitbar-sidebar-list' }, hint, h('div', { className: 'gitbar-empty' }, t('error')))
        }
        var data = state.data && typeof state.data === 'object' ? state.data : {}
        if (data.ok !== true) {
          return h('div', { className: 'gitbar-sidebar-list' }, hint, h('div', { className: 'gitbar-empty' }, t('notRepo')))
        }
        return h(
          'div',
          { className: 'gitbar-sidebar-list' },
          hint,
          h(ChangedFileList, { t: t, groups: groupFiles(data), onOpen: props.onPick })
        )
      } catch (error) {
        return h('div', { className: 'gitbar-empty' }, t('error'))
      }
    }

    /** The Sidebar review tab body: driven by the module store, never animated in. */
    function SidebarReview(props) {
      var safe = props && typeof props === 'object' ? props : {}
      var t = typeof safe.t === 'function' ? safe.t : translate

      var storeHook = useState(function () {
        return gitbarReviewStore.get()
      })
      var storeTarget = storeHook[0]
      var setStoreTarget = storeHook[1]
      var selectedHook = useState(null)
      var selected = selectedHook[0]
      var setSelected = selectedHook[1]
      var listHook = useState(null)
      var listState = listHook[0]
      var setListState = listHook[1]
      var diffHook = useState(null)
      var diff = diffHook[0]
      var setDiff = diffHook[1]
      var refreshHook = useState(0)
      var refresh = refreshHook[0]
      var setRefresh = refreshHook[1]
      var copiedHook = useState(false)
      var copied = copiedHook[0]
      var setCopied = copiedHook[1]
      var copiedTimer = useRef(null)
      var alive = useRef(true)
      var sessionRef = useRef('')

      useEffect(function () {
        alive.current = true
        var unsubscribe = gitbarReviewStore.subscribe(function (next) {
          setStoreTarget(next)
        })
        setStoreTarget(gitbarReviewStore.get())
        return function () {
          alive.current = false
          try {
            unsubscribe()
          } catch (error) {
            /* ignore */
          }
          try {
            if (copiedTimer.current !== null) clearTimeout(copiedTimer.current)
          } catch (error) {
            /* ignore */
          }
          copiedTimer.current = null
        }
      }, [])

      // Prefer the slot's own navigation params when it hands them over.
      var fromProps = null
      try {
        var tabInfo = safe.tab && typeof safe.tab === 'object' ? safe.tab : null
        var navigation = tabInfo && tabInfo.navigation && typeof tabInfo.navigation === 'object' ? tabInfo.navigation : null
        if (!navigation && safe.navigation && typeof safe.navigation === 'object') navigation = safe.navigation
        if (navigation && navigation.params && typeof navigation.params === 'object') fromProps = navigation.params
      } catch (error) {
        fromProps = null
      }

      var external = fromProps || storeTarget || null
      var target = external || selected || null
      var mode = target && target.mode === 'commit' ? 'commit' : 'worktree'
      var targetPath = target ? toText(target.path) : ''
      var targetStaged = target ? target.staged === true : false
      var targetUntracked = target ? target.untracked === true : false
      var targetHash = target ? toText(target.hash) : ''
      var targetHashShort = target ? toText(target.hashShort) || targetHash.slice(0, 7) : ''
      var sessionId =
        toText(safe.sessionId) ||
        (external ? toText(external.sessionId) : '') ||
        (selected ? toText(selected.sessionId) : '') ||
        lastSidebarSessionId ||
        sessionRef.current
      if (sessionId) {
        lastSidebarSessionId = sessionId
        sessionRef.current = sessionId
      }

      var externalKey = external
        ? (external.mode === 'commit' ? 'commit' : 'worktree') + '|' + toText(external.path) + '|' + toText(external.hash)
        : ''

      // A hand-off from the capsule/commit detail wins over a local pick.
      useEffect(function () {
        if (externalKey) setSelected(null)
      }, [externalKey])

      var targetKey = target
        ? mode === 'commit'
          ? 'commit|' + targetPath + '|' + targetHash
          : 'worktree|' + targetPath + '|' + (targetStaged ? '1' : '0') + (targetUntracked ? 'u' : '')
        : ''

      // One diff request for the current target: /commit-diff for a commit target.
      useEffect(function () {
        if (!targetKey) {
          setDiff(null)
          return function () {}
        }
        setDiff({ loading: true })
        var url = mode === 'commit'
          ? withQuery(COMMIT_DIFF_URL, [
            { key: 'session', value: sessionId },
            { key: 'hash', value: targetHash },
            { key: 'path', value: targetPath }
          ])
          : withQuery(DIFF_URL, [
            { key: 'session', value: sessionId },
            { key: 'path', value: targetPath },
            { key: 'staged', value: targetStaged ? '1' : '0' }
          ])
        return requestJson(url, null, function (payload) {
          if (payload.ok === true && typeof payload.diff === 'string') {
            setDiff({ ok: true, text: payload.diff, truncated: payload.truncated === true })
          } else {
            setDiff({ ok: false })
          }
        })
      }, [targetKey, sessionId, refresh])

      // The guide-opened body lists the working tree when no hand-off is active.
      useEffect(function () {
        if (externalKey) return function () {}
        setListState({ loading: true })
        return requestJsonShared(withQuery(STATE_URL, [{ key: 'session', value: sessionId }]), function (payload) {
          if (payload && typeof payload === 'object' && (payload.ok === true || payload.ok === false)) {
            setListState({ ok: true, data: payload })
          } else {
            setListState({ ok: false })
          }
        })
      }, [externalKey, sessionId, refresh])

      function refreshAll() {
        setRefresh(function (value) {
          return value + 1
        })
      }

      function onCopy() {
        var text = diff && diff.ok === true ? toText(diff.text) : ''
        if (!text) return
        copyClientText(text, function (ok) {
          if (!ok || !alive.current) return
          setCopied(true)
          if (copiedTimer.current !== null) clearTimeout(copiedTimer.current)
          copiedTimer.current = setTimeout(function () {
            if (alive.current) setCopied(false)
          }, 1600)
        })
      }

      function pickFromList(file, groupKey) {
        try {
          var safeFile = file && typeof file === 'object' ? file : {}
          setSelected({
            mode: 'worktree',
            path: toText(safeFile.path),
            staged: groupKey === 'staged',
            untracked: groupKey === 'untracked' || safeFile.untracked === true,
            sessionId: sessionId
          })
        } catch (error) {
          /* keep the list */
        }
      }

      try {
        var header = h(ReviewHeader, {
          t: t,
          mode: mode,
          path: targetPath,
          staged: targetStaged,
          untracked: targetUntracked,
          hash: targetHash,
          hashShort: targetHashShort,
          iso: target ? toText(target.iso) : '',
          when: target ? toText(target.when) : '',
          onBack: !external && selected
            ? function () {
              setSelected(null)
            }
            : null,
          onRefresh: refreshAll,
          onCopy: onCopy,
          copied: copied,
          showCopy: !!targetPath
        })
        var body = targetPath
          ? h(DiffBody, { t: t, diff: diff, path: targetPath })
          : h(SidebarFileList, { t: t, state: listState, onPick: pickFromList })
        return h(
          'div',
          { className: 'gitbar-sidebar' },
          h('style', { key: 'gitbar-sidebar-style' }, CSS),
          header,
          h('div', { className: 'gitbar-sidebar-body' }, body)
        )
      } catch (error) {
        return h('div', { className: 'gitbar-panel' }, h('div', { className: 'gitbar-empty' }, t('error')))
      }
    }

    /** Slot wrapper that always hands the tab body a translator. */
    function SidebarReviewEntry(slotProps) {
      var merged = {}
      try {
        if (slotProps && typeof slotProps === 'object') {
          for (var key in slotProps) {
            if (Object.prototype.hasOwnProperty.call(slotProps, key)) merged[key] = slotProps[key]
          }
        }
      } catch (error) {
        merged = {}
      }
      merged.t = typeof merged.t === 'function' ? merged.t : translate
      return h(SidebarReview, merged)
    }

    // ── graph geometry: one SVG for the whole list ────────────────────────
    /** Module-level memory of the branch a detached checkout left behind. */
    var graphMemory = { previousBranch: '' }

    /** Muted lane palette: five theme-token lanes, three artwork lanes. */
    function laneColor(lane) {
      var index = toNumber(lane)
      if (index === null || index < 0) index = 0
      return 'var(--gitbar-lane-' + (index % LANE_COUNT) + ')'
    }

    /** full hash -> row index, for edge lookups. */
    function graphIndex(commits) {
      var map = {}
      for (var index = 0; index < commits.length; index += 1) {
        var commit = commits[index]
        if (commit && typeof commit.full === 'string') map[commit.full] = index
      }
      return map
    }

    /**
     * One geometry pass for the whole list: a cubic per visible parent edge, a
     * downward stub for parents outside the window, and the in-flight vertical
     * threads that keep every lane continuous between rows.
     */
    function graphGeometry(commits) {
      var rows = commits.length
      var height = rows * GRAPH_ROW_HEIGHT
      var index = graphIndex(commits)
      var edges = []
      var stubs = []
      var threads = []
      for (var band = 0; band < rows; band += 1) threads.push(typeof Set === 'function' ? new Set() : null)

      function dotOf(commit, row) {
        var lane = toNumber(commit && commit.lane)
        if (lane === null || lane < 0) lane = 0
        return { x: lane * GRAPH_LANE_WIDTH + GRAPH_LANE_WIDTH / 2, y: row * GRAPH_ROW_HEIGHT + GRAPH_DOT_Y, lane: lane }
      }

      for (var at = 0; at < rows; at += 1) {
        var commit = commits[at]
        if (!commit) continue
        var from = dotOf(commit, at)
        var parents = commit.parents && typeof commit.parents.length === 'number' ? commit.parents : []
        for (var parentAt = 0; parentAt < parents.length; parentAt += 1) {
          var to = index[parents[parentAt]]
          if (typeof to !== 'number' || to === at) {
            stubs.push({ x: from.x, y1: from.y, y2: Math.min(height, from.y + GRAPH_ROW_HEIGHT), lane: from.lane })
            continue
          }
          var target = dotOf(commits[to], to)
          edges.push({ x1: from.x, y1: from.y, x2: target.x, y2: target.y, lane: from.lane })
          // The parent's lane stays in flight across every band until its row.
          for (var through = at; through < to; through += 1) {
            if (threads[through] && typeof threads[through].add === 'function') threads[through].add(target.lane)
          }
        }
      }

      var lines = []
      for (var bandAt = 0; bandAt < rows - 1; bandAt += 1) {
        var set = threads[bandAt]
        if (!set || typeof set.forEach !== 'function') continue
        set.forEach(function (lane) {
          lines.push({
            x: lane * GRAPH_LANE_WIDTH + GRAPH_LANE_WIDTH / 2,
            y1: bandAt * GRAPH_ROW_HEIGHT + GRAPH_DOT_Y,
            y2: (bandAt + 1) * GRAPH_ROW_HEIGHT + GRAPH_DOT_Y,
            lane: lane
          })
        })
      }
      return { edges: edges, stubs: stubs, lines: lines, rows: rows, height: height }
    }

    function edgePath(edge) {
      var span = edge.y2 - edge.y1
      return 'M ' + edge.x1 + ' ' + edge.y1 +
        ' C ' + edge.x1 + ' ' + (edge.y1 + span * 0.45) +
        ', ' + edge.x2 + ' ' + (edge.y2 - span * 0.45) +
        ', ' + edge.x2 + ' ' + edge.y2
    }

    /** The whole lane picture: threads, edges, stubs, then dotted commits. */
    function GraphCanvas(props) {
      try {
        var commits = props.commits || []
        var geometry = props.geometry
        var columns = Math.max(1, Math.min(LANE_COUNT, toNumber(props.columns) || 1))
        var width = columns * GRAPH_LANE_WIDTH
        var nodes = []
        for (var lineAt = 0; lineAt < geometry.lines.length; lineAt += 1) {
          var line = geometry.lines[lineAt]
          nodes.push(
            h('line', {
              key: 'thread-' + lineAt,
              x1: line.x,
              y1: line.y1,
              x2: line.x,
              y2: line.y2,
              stroke: laneColor(line.lane),
              strokeWidth: 1.5,
              strokeLinecap: 'round'
            })
          )
        }
        for (var edgeAt = 0; edgeAt < geometry.edges.length; edgeAt += 1) {
          var edge = geometry.edges[edgeAt]
          nodes.push(
            h('path', {
              key: 'edge-' + edgeAt,
              d: edgePath(edge),
              stroke: laneColor(edge.lane),
              strokeWidth: 1.5,
              fill: 'none',
              strokeLinecap: 'round'
            })
          )
        }
        for (var stubAt = 0; stubAt < geometry.stubs.length; stubAt += 1) {
          var stub = geometry.stubs[stubAt]
          nodes.push(
            h('line', {
              key: 'stub-' + stubAt,
              x1: stub.x,
              y1: stub.y1,
              x2: stub.x,
              y2: stub.y2,
              stroke: laneColor(stub.lane),
              strokeWidth: 1.5,
              strokeLinecap: 'round'
            })
          )
        }
        for (var commitAt = 0; commitAt < commits.length; commitAt += 1) {
          var commit = commits[commitAt] || {}
          var lane = toNumber(commit.lane)
          if (lane === null || lane < 0) lane = 0
          nodes.push(
            h('circle', {
              key: 'dot-' + commitAt,
              cx: lane * GRAPH_LANE_WIDTH + GRAPH_LANE_WIDTH / 2,
              cy: commitAt * GRAPH_ROW_HEIGHT + GRAPH_DOT_Y,
              r: GRAPH_DOT_R,
              fill: laneColor(lane),
              stroke: 'var(--dsw-alias-bg-overlay)',
              strokeWidth: 1.5
            })
          )
        }
        return h(
          'svg',
          {
            className: 'gitbar-graph-canvas',
            width: width,
            height: geometry.height,
            viewBox: '0 0 ' + width + ' ' + geometry.height,
            'aria-hidden': 'true',
            focusable: 'false'
          },
          nodes
        )
      } catch (error) {
        return null
      }
    }

    // Pure SVG: memoize so status/pending changes in the parent do not rebuild it.
    var MemoGraphCanvas = typeof React.memo === 'function' ? React.memo(GraphCanvas) : GraphCanvas

    /** The graph table: toolbar (current ref, escape, refresh), status, rows, confirms. */
    function GraphTable(props) {
      var t = props.t || translate
      var payload = props.payload
      var data = payload && payload.ok === true && payload.data && typeof payload.data === 'object' ? payload.data : null
      var commits = data && data.commits && typeof data.commits.length === 'number' ? data.commits : []
      var columns = Math.max(1, Math.min(LANE_COUNT, toNumber(props.columns) || 1))
      var current = data ? toText(data.current) : ''
      var detached = Boolean(data && data.detached)
      var head = data ? toText(data.head) : ''
      var headFull = data ? toText(data.headFull) : ''
      var geometry = useMemo(function () {
        return graphGeometry(commits)
      }, [commits])
      var status = props.status
      var confirmRow = toText(props.confirmRow)
      var confirmKind = toText(props.confirmKind)

      // Keep the scroller keyboard-navigable: PageUp/PageDown/Home/End only.
      function onBodyKeyDown(event) {
        try {
          if (!event) return
          var target = event.target
          if (target && typeof target.closest === 'function' && target.closest('button,input,select,textarea,a')) return
          var node = props.listRef && props.listRef.current
          if (!node || typeof node.scrollTop !== 'number') return
          var key = event.key
          var code = event.keyCode
          var page = GRAPH_ROW_HEIGHT * GRAPH_PAGE_ROWS
          var top = toNumber(node.scrollTop) || 0
          if (key === 'PageDown' || code === 34) node.scrollTop = top + page
          else if (key === 'PageUp' || code === 33) node.scrollTop = Math.max(0, top - page)
          else if (key === 'Home' || code === 36) node.scrollTop = 0
          else if (key === 'End' || code === 35) node.scrollTop = toNumber(node.scrollHeight) || 0
          else return
          if (typeof event.preventDefault === 'function') event.preventDefault()
        } catch (error) {
          /* ignore */
        }
      }

      function scroller(children) {
        return h(
          'div',
          { className: 'gitbar-graph-body', ref: props.listRef, tabIndex: 0, onKeyDown: onBodyKeyDown },
          children
        )
      }

      // A long history opens at HEAD instead of at the top of the list.
      useEffect(function () {
        if (props.autoScroll !== true) return
        var effectHeadFull = props.payload && props.payload.ok === true && props.payload.data && typeof props.payload.data === 'object' ? toText(props.payload.data.headFull) : ''
        var node = props.listRef && props.listRef.current
        if (!node || typeof node.scrollTop !== 'number') return
        var headIndex = -1
        for (var at = 0; at < commits.length; at += 1) {
          var commit = commits[at] && typeof commits[at] === 'object' ? commits[at] : {}
          var refs = commit.refs && typeof commit.refs.length === 'number' ? commit.refs : []
          var rowIsHead = commit.isHead === true || (effectHeadFull !== '' && toText(commit.full) === effectHeadFull)
          for (var refAt = 0; !rowIsHead && refAt < refs.length; refAt += 1) {
            if (refs[refAt] && refs[refAt].kind === 'head') rowIsHead = true
          }
          if (rowIsHead) {
            headIndex = at
            break
          }
        }
        try {
          node.scrollTop = headIndex > 0 ? Math.max(0, headIndex * GRAPH_ROW_HEIGHT - GRAPH_ROW_HEIGHT) : 0
        } catch (error) {
          /* ignore */
        }
      }, [props.payload, props.autoScroll])

      try {
        var currentChip = !data
          ? h('span', { className: 'gitbar-chip gitbar-graph-current' }, t('loading'))
          : detached
            ? h(
              'button',
              {
                type: 'button',
                className: 'gitbar-chip gitbar-graph-current gitbar-graph-current-detached',
                title: t('headDetached') + ' ' + head,
                onClick: function () {
                  try {
                    if (typeof props.onOpenPicker === 'function') props.onOpenPicker()
                  } catch (error) {
                    /* ignore */
                  }
                }
              },
              t('headDetached') + ' ' + head
            )
            : h(
              'span',
              { className: 'gitbar-chip gitbar-graph-current', title: current },
              current || t('headDetached')
            )

        var searchNode = h(
          'div',
          { className: 'gitbar-graph-search' },
          h('input', {
            type: 'text',
            className: 'gitbar-graph-searchinput',
            value: toText(props.query),
            placeholder: t('searchPlaceholder'),
            'aria-label': t('searchPlaceholder'),
            autoComplete: 'off',
            spellCheck: false,
            onChange: function (event) {
              try {
                if (typeof props.onQueryChange === 'function') props.onQueryChange(event && event.target ? event.target.value : '')
              } catch (error) {
                /* ignore */
              }
            }
          }),
          toText(props.query)
            ? h(
              'button',
              {
                type: 'button',
                className: 'gitbar-graph-searchclear',
                title: t('clearSearch'),
                'aria-label': t('clearSearch'),
                onClick: function () {
                  try {
                    if (typeof props.onClearQuery === 'function') props.onClearQuery()
                  } catch (error) {
                    /* ignore */
                  }
                }
              },
              '×'
            )
            : null
        )

        var toolbar = h(
          'div',
          { className: 'gitbar-graph-toolbar' },
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn gitbar-graph-back',
              title: t('backToList'),
              'aria-label': t('backToList'),
              onClick: function () {
                try {
                  if (typeof props.onBack === 'function') props.onBack()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            '←' + t('backToList')
          ),
          currentChip,
          detached && props.escapeTarget
            ? h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn gitbar-graph-escape',
                title: t('backToBranch') + ' ' + props.escapeTarget,
                onClick: function () {
                  try {
                    if (typeof props.onEscape === 'function') props.onEscape(props.escapeTarget)
                  } catch (error) {
                    /* ignore */
                  }
                }
              },
              '← ' + t('backToBranch') + ' ' + props.escapeTarget
            )
            : null,
          searchNode,
          h('span', { className: 'gitbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-graph-commitbtn',
              title: t('autoCommit'),
              'aria-label': t('autoCommit'),
              onClick: function () {
                try {
                  if (typeof props.onCommit === 'function') props.onCommit()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            h('span', { className: 'gitbar-graph-commiticon', 'aria-hidden': 'true' }, '↑')
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn',
              title: t('refresh'),
              'aria-label': t('refresh'),
              onClick: function () {
                try {
                  if (typeof props.onRefresh === 'function') props.onRefresh()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            refreshGlyph()
          )
        )

        var statusNode = status && typeof status === 'object'
          ? h(
            'div',
            {
              className: 'gitbar-graph-status ' + (status.kind === 'ok' ? 'gitbar-graph-status-ok' : 'gitbar-graph-status-error'),
              role: 'status'
            },
            h(
              'div',
              { className: 'gitbar-graph-status-text' },
              h('div', null, toText(status.text)),
              status.detail ? h('pre', { className: 'gitbar-graph-status-detail' }, toText(status.detail)) : null
            ),
            status.kind === 'ok'
              ? null
              : h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn',
                  title: t('close'),
                  'aria-label': t('close'),
                  onClick: function () {
                    try {
                      if (typeof props.onDismissStatus === 'function') props.onDismissStatus()
                    } catch (error) {
                      /* ignore */
                    }
                  }
                },
                closeGlyph()
              )
          )
          : null

        var moreButton = props.hasMore === true
          ? h(
            'div',
            { className: 'gitbar-graph-morewrap' },
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-graph-more',
                disabled: props.loadingMore === true,
                'aria-busy': props.loadingMore === true ? 'true' : 'false',
                onClick: function () {
                  try {
                    if (typeof props.onLoadMore === 'function') props.onLoadMore()
                  } catch (error) {
                    /* ignore */
                  }
                }
              },
              props.loadingMore === true ? t('loadingMore') : t('loadMore')
            )
          )
          : null

        function openResult(commit) {
          try {
            if (typeof props.onOpenCommit === 'function') props.onOpenCommit(commit)
          } catch (error) {
            /* ignore */
          }
        }

        var body
        if (!payload || payload.loading === true) {
          var skeletons = []
          for (var skeleton = 0; skeleton < 3; skeleton += 1) {
            skeletons.push(
              h('div', { className: 'gitbar-graph-skeleton', key: 'skeleton-' + skeleton }, h('span', null), h('span', null), h('span', null))
            )
          }
          body = scroller([h('div', { className: 'gitbar-graph-empty', key: 'loading' }, t('loading'))].concat(skeletons))
        } else if (!data) {
          body = scroller(
            h(
              'div',
              { className: 'gitbar-graph-empty' },
              h('div', null, payload.reason === 'not-a-repository' ? t('notRepo') : t('error')),
              payload.reason && payload.reason !== 'not-a-repository'
                ? h('div', { className: 'gitbar-graph-reason' }, payload.reason)
                : null,
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn',
                  onClick: function () {
                    try {
                      if (typeof props.onRetry === 'function') props.onRetry()
                    } catch (error) {
                      /* ignore */
                    }
                  }
                },
                t('refresh')
              )
            )
          )
        } else if (data.filtered === true) {
          var resultTotal = toNumber(props.total)
          if (resultTotal === null) resultTotal = commits.length
          var resultNodes = []
          for (var resultAt = 0; resultAt < commits.length; resultAt += 1) {
            var resultCommit = commits[resultAt] && typeof commits[resultAt] === 'object' ? commits[resultAt] : {}
            resultNodes.push(
              h(
                'div',
                {
                  className: 'gitbar-graph-result',
                  role: 'button',
                  tabIndex: 0,
                  key: 'result-' + (toText(resultCommit.full) || resultAt),
                  title: toText(resultCommit.subject),
                  onClick: function (boundCommit) {
                    return function () {
                      openResult(boundCommit)
                    }
                  }(resultCommit),
                  onKeyDown: function (boundCommit) {
                    return function (event) {
                      try {
                        if (!event) return
                        if (event.key !== 'Enter' && event.key !== ' ' && event.keyCode !== 13 && event.keyCode !== 32) return
                        if (typeof event.preventDefault === 'function') event.preventDefault()
                        openResult(boundCommit)
                      } catch (error) {
                        /* ignore */
                      }
                    }
                  }(resultCommit)
                },
                h('span', { className: 'gitbar-graph-result-hash', title: toText(resultCommit.full) }, toText(resultCommit.hash)),
                h('span', { className: 'gitbar-graph-result-subject' }, toText(resultCommit.subject)),
                h('span', { className: 'gitbar-graph-result-author', title: toText(resultCommit.author) }, toText(resultCommit.author)),
                h('span', { className: 'gitbar-graph-result-when' }, formatWhen(resultCommit.iso, resultCommit.when))
              )
            )
          }
          body = scroller([
            h('div', { className: 'gitbar-graph-count', key: 'count' }, toText(t('resultCount')).replace('{n}', String(resultTotal))),
            commits.length === 0
              ? h('div', { className: 'gitbar-graph-empty', key: 'noresults' }, t('noResults'))
              : h('div', { className: 'gitbar-graph-results', key: 'results' }, resultNodes),
            moreButton
          ])
        } else if (data.empty === true || commits.length === 0) {
          body = scroller(h('div', { className: 'gitbar-graph-empty' }, t('emptyGraph')))
        } else {
          var items = []
          for (var at = 0; at < commits.length; at += 1) {
            var commit = commits[at] && typeof commits[at] === 'object' ? commits[at] : {}
            var full = toText(commit.full)
            var refs = commit.refs && typeof commit.refs.length === 'number' ? commit.refs : []
            var ordered = []
            for (var orderHead = 0; orderHead < refs.length; orderHead += 1) {
              var headRef = refs[orderHead] && typeof refs[orderHead] === 'object' ? refs[orderHead] : {}
              if (toText(headRef.kind) === 'head') ordered.push(headRef)
            }
            for (var orderBranch = 0; orderBranch < refs.length; orderBranch += 1) {
              var branchRef = refs[orderBranch] && typeof refs[orderBranch] === 'object' ? refs[orderBranch] : {}
              if (toText(branchRef.kind) === 'branch') ordered.push(branchRef)
            }
            for (var orderRemote = 0; orderRemote < refs.length; orderRemote += 1) {
              var remoteRef = refs[orderRemote] && typeof refs[orderRemote] === 'object' ? refs[orderRemote] : {}
              if (toText(remoteRef.kind) === 'remote') ordered.push(remoteRef)
            }
            for (var orderTag = 0; orderTag < refs.length; orderTag += 1) {
              var tagRef = refs[orderTag] && typeof refs[orderTag] === 'object' ? refs[orderTag] : {}
              if (toText(tagRef.kind) === 'tag') ordered.push(tagRef)
            }

            var chips = []
            for (var refAt = 0; refAt < ordered.length; refAt += 1) {
              var ref = ordered[refAt]
              var kind = toText(ref.kind)
              var name = toText(ref.name)
              var tone = kind === 'head'
                ? 'gitbar-graph-chip-head'
                : kind === 'branch'
                  ? (ref.current === true ? 'gitbar-graph-chip-current' : 'gitbar-graph-chip-branch')
                  : kind === 'tag'
                    ? 'gitbar-graph-chip-tag'
                    : 'gitbar-graph-chip-remote'
              chips.push(
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-graph-chip ' + tone,
                    key: 'ref-' + kind + '-' + name + '-' + refAt,
                    title: kind === 'tag' ? 'tag ' + name : (kind === 'remote' ? t('checkoutRemote') : name),
                    onClick: function (boundRef, boundCommit, event) {
                      return function (clickEvent) {
                        try {
                          if (clickEvent && typeof clickEvent.stopPropagation === 'function') clickEvent.stopPropagation()
                        } catch (error) {
                          /* ignore */
                        }
                        try {
                          if (typeof props.onChipClick === 'function') props.onChipClick(boundRef, boundCommit)
                        } catch (error) {
                          /* ignore */
                        }
                      }
                    }(ref, commit)
                  },
                  kind === 'tag' ? 'tag ' + name : name
                )
              )
            }

            var isHead = commit.isHead === true || (headFull !== '' && full === headFull)
            var headRefPresent = false
            for (var headAt = 0; headAt < refs.length; headAt += 1) {
              if (refs[headAt] && refs[headAt].kind === 'head') headRefPresent = true
            }
            if (headRefPresent) isHead = true
            // The local branch this row is the tip of, if any (the current one wins).
            var branchTip = null
            for (var branchAt = 0; branchAt < refs.length; branchAt += 1) {
              var candidateBranch = refs[branchAt]
              if (!candidateBranch || candidateBranch.kind !== 'branch') continue
              if (!branchTip || candidateBranch.current === true) branchTip = candidateBranch
              if (candidateBranch.current === true) break
            }
            var rowClass = 'gitbar-graph-row'
            if (headRefPresent) rowClass += ' gitbar-graph-row-head'
            if (isHead) rowClass += ' gitbar-graph-row-current'

            // Row click order: current row -> no-op, branch tip -> switch, else detach.
            var rowAction = isHead ? 'current' : branchTip ? 'branch' : 'detach'
            var rowBranchName = branchTip ? toText(branchTip.name) : ''
            var rowBranchCurrent = Boolean(branchTip && branchTip.current === true)

            items.push(
              h(
                'div',
                { className: 'gitbar-graph-item', key: 'item-' + (full || at) },
                h(
                  'div',
                  {
                    className: rowClass,
                    role: 'button',
                    tabIndex: 0,
                    style: { animationDelay: Math.min(at, GRAPH_STAGGER_CAP) * GRAPH_STAGGER_MS + 'ms' },
                    onClick: function (boundFull, boundAction, boundBranch, boundBranchCurrent) {
                      return function () {
                        try {
                          if (boundAction === 'current') {
                            if (typeof props.onCurrent === 'function') props.onCurrent()
                            return
                          }
                          if (boundAction === 'branch') {
                            if (typeof props.onBranchRow === 'function') props.onBranchRow(boundBranch, boundBranchCurrent)
                            return
                          }
                          if (typeof props.onRowClick === 'function') props.onRowClick(boundFull)
                        } catch (error) {
                          /* ignore */
                        }
                      }
                    }(full, rowAction, rowBranchName, rowBranchCurrent),
                    onKeyDown: function (boundFull, boundAction, boundBranch, boundBranchCurrent) {
                      return function (event) {
                        try {
                          if (!event) return
                          if (event.key !== 'Enter' && event.key !== ' ' && event.keyCode !== 13 && event.keyCode !== 32) return
                          if (typeof event.preventDefault === 'function') event.preventDefault()
                          if (boundAction === 'current') {
                            if (typeof props.onCurrent === 'function') props.onCurrent()
                            return
                          }
                          if (boundAction === 'branch') {
                            if (typeof props.onBranchRow === 'function') props.onBranchRow(boundBranch, boundBranchCurrent)
                            return
                          }
                          if (typeof props.onRowClick === 'function') props.onRowClick(boundFull)
                        } catch (error) {
                          /* ignore */
                        }
                      }
                    }(full, rowAction, rowBranchName, rowBranchCurrent)
                  },
                  h('span', { className: 'gitbar-graph-lane', 'aria-hidden': 'true' }),
                  h(
                    'span',
                    { className: 'gitbar-graph-desc' },
                    chips.length > 0 ? chips : null,
                    isHead ? h('span', { className: 'gitbar-graph-now', title: t('current') }, t('current')) : null,
                    h('span', { className: 'gitbar-graph-subject', title: toText(commit.subject) }, toText(commit.subject))
                  ),
                  h('span', { className: 'gitbar-graph-date', title: toText(commit.iso) || toText(commit.when) }, formatWhen(commit.iso, commit.when)),
                  h('span', { className: 'gitbar-graph-author', title: toText(commit.author) }, toText(commit.author)),
                  h('span', { className: 'gitbar-graph-hash', title: toText(commit.full) }, toText(commit.hash))
                ),
                confirmRow && confirmRow === full
                  ? h(
                    'div',
                    { className: 'gitbar-confirm' },
                    h(
                      'span',
                      { className: 'gitbar-confirm-text' },
                      (confirmKind === 'remote' ? t('checkoutRemote') : t('detachedCheckout')) + ' · ' + toText(commit.hash)
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn',
                        disabled: props.pending !== '',
                        onClick: function (boundFull) {
                          return function () {
                            try {
                              if (typeof props.onConfirm === 'function') props.onConfirm(boundFull)
                            } catch (error) {
                              /* ignore */
                            }
                          }
                        }(full)
                      },
                      t('confirm')
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn',
                        onClick: function () {
                          try {
                            if (typeof props.onCancel === 'function') props.onCancel()
                          } catch (error) {
                            /* ignore */
                          }
                        }
                      },
                      t('cancel')
                    )
                  )
                  : null
              )
            )
          }
          body = scroller([
            h(MemoGraphCanvas, { key: 'canvas', commits: commits, columns: columns, geometry: geometry }),
            h('div', { className: 'gitbar-graph-rows', key: 'rows' }, items),
            moreButton
          ])
        }

        return h('div', { className: 'gitbar-graph-table' }, toolbar, statusNode, props.dirtyNode, body)
      } catch (error) {
        return h(
          'div',
          { className: 'gitbar-graph-empty' },
          h('div', null, t('error')),
          h('div', { className: 'gitbar-graph-reason' }, String(error && error.message ? error.message : error))
        )
      }
    }

    /** The popover's graph mode: fetch, switch, escape, confirm, status. */
    function GraphView(props) {
      var safe = props && typeof props === 'object' ? props : {}
      var t = typeof safe.t === 'function' ? safe.t : translate
      var sessionId = toText(safe.sessionId) || lastCapsuleSessionId
      var token = toNumber(safe.token) || 0
      var stateBranch = toText(safe.stateBranch)
      var stateDetached = safe.stateDetached === true

      var payloadHook = useState(null)
      var payload = payloadHook[0]
      var setPayload = payloadHook[1]
      var refreshHook = useState(0)
      var refresh = refreshHook[0]
      var setRefresh = refreshHook[1]
      var statusHook = useState(null)
      var status = statusHook[0]
      var setStatus = statusHook[1]
      var pendingHook = useState('')
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var confirmHook = useState('')
      var confirmRow = confirmHook[0]
      var setConfirmRow = confirmHook[1]
      var confirmKindHook = useState('commit')
      var confirmKind = confirmKindHook[0]
      var setConfirmKind = confirmKindHook[1]
      var dirtySwitchHook = useState(null)
      var dirtySwitch = dirtySwitchHook[0]
      var setDirtySwitch = dirtySwitchHook[1]
      var stashConfirmHook = useState(null)
      var stashConfirm = stashConfirmHook[0]
      var setStashConfirm = stashConfirmHook[1]
      var retryOnceRef = useRef(false)
      var retryTimerRef = useRef(null)
      var previousHook = useState(graphMemory.previousBranch)
      var previousBranch = previousHook[0]
      var setPreviousBranch = previousHook[1]
      var branchesHook = useState(null)
      var branchList = branchesHook[0]
      var setBranchList = branchesHook[1]
      var branchesAsked = useRef(false)
      var alive = useRef(true)
      var statusTimer = useRef(null)
      var listRef = useRef(null)
      var ownScrollRef = useRef(null)
      var scrollRef = safe.scrollRef && typeof safe.scrollRef === 'object' ? safe.scrollRef : ownScrollRef
      var switchAbort = useRef(null)
      var headScrolled = useRef(scrollRef.current !== null)
      var hostPrevious = ''
      var query = toText(safe.query)
      var appliedQuery = toText(safe.appliedQuery)
      var loadedCount = toNumber(safe.loadedCount)
      if (loadedCount === null) loadedCount = 0
      var moreHook = useState(false)
      var loadingMore = moreHook[0]
      var setLoadingMore = moreHook[1]
      var moreAbort = useRef(null)
      var searchTimer = useRef(null)

      // Seed the remembered branch from the capsule's own state.
      useEffect(function () {
        if (stateDetached || !stateBranch) return
        if (graphMemory.previousBranch === stateBranch) return
        graphMemory.previousBranch = stateBranch
        setPreviousBranch(stateBranch)
      }, [stateBranch, stateDetached])

      // A new Session / token / query deserves a fresh one-shot retry; a retry
      // caused by `refresh` itself must not reset the guard (that would loop).
      useEffect(function () {
        retryOnceRef.current = false
        if (retryTimerRef.current !== null) {
          clearTimeout(retryTimerRef.current)
          retryTimerRef.current = null
        }
      }, [sessionId, token, appliedQuery])

      // One graph fetch per open, per refresh, and per applied search term.
      useEffect(function () {
        try {
          if (moreAbort.current) moreAbort.current()
        } catch (error) {
          /* ignore */
        }
        moreAbort.current = null
        setLoadingMore(false)
        setPayload({ loading: true })
        var baseLimit = loadedCount > GRAPH_LIMIT ? loadedCount : GRAPH_LIMIT
        if (baseLimit > GRAPH_MAX_LIMIT) baseLimit = GRAPH_MAX_LIMIT
        var pairs = [
          { key: 'session', value: sessionId },
          { key: 'limit', value: String(baseLimit) },
          { key: 'skip', value: '0' }
        ]
        if (appliedQuery !== '') pairs.push({ key: 'q', value: appliedQuery })
        // An explicit refresh (or a switch-triggered one) must not read a cached
        // snapshot: the user asked for the current graph.
        if (refresh > 0) pairs.push({ key: 'fresh', value: '1' })
        var dispose = requestJsonShared(withQuery(GRAPH_URL, pairs), function (data) {
          if (data && typeof data === 'object' && data.ok === true) {
            retryOnceRef.current = false
            setPayload({ ok: true, data: data })
            try {
              if (typeof props.onLoadedChange === 'function') {
                props.onLoadedChange(data.commits && typeof data.commits.length === 'number' ? data.commits.length : 0)
              }
            } catch (error) {
              /* ignore */
            }
            var fromHost = toText(data.previousBranch)
            if (fromHost) {
              graphMemory.previousBranch = fromHost
              setPreviousBranch(fromHost)
            } else if (data.detached !== true && toText(data.current) && graphMemory.previousBranch !== toText(data.current)) {
              graphMemory.previousBranch = toText(data.current)
              setPreviousBranch(toText(data.current))
            }
          } else if (data && data.reason === 'not-a-repository') {
            setPayload({ ok: false, reason: toText(data.reason) })
          } else if (!retryOnceRef.current) {
            retryOnceRef.current = true
            retryTimerRef.current = setTimeout(function () {
              retryTimerRef.current = null
              setRefresh(function (value) { return value + 1 })
            }, 900)
          } else {
            setPayload({ ok: false, reason: toText(data && data.reason) })
          }
          setConfirmRow('')
        })
        return function () {
          if (retryTimerRef.current !== null) {
            clearTimeout(retryTimerRef.current)
            retryTimerRef.current = null
          }
          if (typeof dispose === 'function') dispose()
        }
      }, [sessionId, refresh, token, appliedQuery])

      // 250ms debounce: only the last typed term becomes a request.
      useEffect(function () {
        var next = toText(query).trim()
        if (next === appliedQuery) return undefined
        try {
          if (searchTimer.current !== null) clearTimeout(searchTimer.current)
        } catch (error) {
          /* ignore */
        }
        searchTimer.current = setTimeout(function () {
          searchTimer.current = null
          if (!alive.current) return
          try {
            if (typeof props.onApplyQuery === 'function') props.onApplyQuery(next)
          } catch (error) {
            /* ignore */
          }
        }, GRAPH_SEARCH_DEBOUNCE_MS)
        return function () {
          try {
            if (searchTimer.current !== null) clearTimeout(searchTimer.current)
          } catch (error) {
            /* ignore */
          }
          searchTimer.current = null
        }
      }, [query, appliedQuery])

      // Restore the scroll position after a switch-driven refetch or after
      // returning from commit detail (which unmounts and remounts this view).
      // Only settle once the real payload arrived; a `{loading:true}` shell must
      // not consume (and clear) the saved position before rows exist.
      useEffect(function () {
        if (scrollRef.current === null) return
        if (!payload || payload.ok !== true || !payload.data || typeof payload.data !== 'object') return
        var node = listRef.current
        if (node) {
          try {
            node.scrollTop = scrollRef.current
          } catch (error) {
            /* ignore */
          }
        }
        scrollRef.current = null
      }, [payload])

      // Only the first successful load auto-scrolls to HEAD; later refreshes keep the offset.
      useEffect(function () {
        if (!payload || payload.ok !== true) return
        if (headScrolled.current) return
        headScrolled.current = true
      }, [payload])

      // Stop everything this mode started when it unmounts.
      useEffect(function () {
        alive.current = true
        return function () {
          alive.current = false
          try {
            if (statusTimer.current !== null) clearTimeout(statusTimer.current)
          } catch (error) {
            /* ignore */
          }
          statusTimer.current = null
          try {
            if (searchTimer.current !== null) clearTimeout(searchTimer.current)
          } catch (error) {
            /* ignore */
          }
          searchTimer.current = null
          try {
            if (moreAbort.current) moreAbort.current()
          } catch (error) {
            /* ignore */
          }
          moreAbort.current = null
          try {
            if (switchAbort.current) switchAbort.current()
          } catch (error) {
            /* ignore */
          }
          switchAbort.current = null
        }
      }, [])

      var data = payload && payload.ok === true && payload.data && typeof payload.data === 'object' ? payload.data : null
      var detached = Boolean(data && data.detached)
      hostPrevious = data ? toText(data.previousBranch) : ''
      var branchNames = []
      if (branchList && branchList.ok === true && branchList.branches && typeof branchList.branches.length === 'number') {
        for (var branchAt = 0; branchAt < branchList.branches.length; branchAt += 1) {
          var branch = branchList.branches[branchAt]
          var name = toText(branch && branch.name)
          if (name && branchNames.indexOf(name) < 0) branchNames.push(name)
        }
      }

      // The escape needs the local list only when nothing was remembered.
      useEffect(function () {
        if (!detached || hostPrevious || previousBranch) return function () {}
        if (branchesAsked.current) return function () {}
        branchesAsked.current = true
        setBranchList({ loading: true })
        return requestJsonShared(withQuery(BRANCHES_URL, [{ key: 'session', value: sessionId }]), function (result) {
          if (result.ok === true && result.branches && typeof result.branches.length === 'number') {
            setBranchList({ ok: true, branches: result.branches })
          } else {
            setBranchList({ ok: false })
          }
        })
      }, [detached, hostPrevious, previousBranch, sessionId])

      // previousBranch from the Host -> our memory -> main -> master -> first local -> none.
      var escapeTarget = ''
      if (detached) {
        if (hostPrevious) escapeTarget = hostPrevious
        else if (previousBranch) escapeTarget = previousBranch
        else if (branchNames.length > 0) {
          if (branchNames.indexOf('main') >= 0) escapeTarget = 'main'
          else if (branchNames.indexOf('master') >= 0) escapeTarget = 'master'
          else escapeTarget = branchNames[0]
        }
      }

      function noteOk(text) {
        setStatus({ kind: 'ok', text: text })
        try {
          if (statusTimer.current !== null) clearTimeout(statusTimer.current)
        } catch (error) {
          /* ignore */
        }
        statusTimer.current = setTimeout(function () {
          if (alive.current) setStatus(null)
        }, FLASH_MS)
      }

      function rememberScroll() {
        try {
          scrollRef.current = listRef.current && typeof listRef.current.scrollTop === 'number' ? listRef.current.scrollTop : null
        } catch (error) {
          scrollRef.current = null
        }
      }

      function loadMore() {
        if (loadingMore) return
        var currentData = payload && payload.ok === true && payload.data && typeof payload.data === 'object' ? payload.data : null
        if (!currentData || currentData.hasMore !== true) return
        var skip = currentData.commits && typeof currentData.commits.length === 'number' ? currentData.commits.length : 0
        setLoadingMore(true)
        try {
          if (moreAbort.current) moreAbort.current()
        } catch (error) {
          /* ignore */
        }
        var pairs = [
          { key: 'session', value: sessionId },
          { key: 'limit', value: String(GRAPH_LIMIT) },
          { key: 'skip', value: String(skip) }
        ]
        if (appliedQuery !== '') pairs.push({ key: 'q', value: appliedQuery })
        moreAbort.current = requestJson(withQuery(GRAPH_URL, pairs), null, function (result) {
          if (!alive.current) return
          moreAbort.current = null
          setLoadingMore(false)
          if (!(result && result.ok === true)) {
            setStatus({ kind: 'error', text: t('loadMoreFailed') })
            return
          }
          setPayload(function (previous) {
            if (!(previous && previous.ok === true && previous.data && typeof previous.data === 'object')) return previous
            var merged = {}
            var key
            for (key in result) {
              if (Object.prototype.hasOwnProperty.call(result, key)) merged[key] = result[key]
            }
            var oldCommits = previous.data.commits && typeof previous.data.commits.length === 'number' ? previous.data.commits : []
            var newCommits = result.commits && typeof result.commits.length === 'number' ? result.commits : []
            merged.commits = oldCommits.concat(newCommits)
            return { ok: true, data: merged }
          })
          try {
            if (typeof props.onLoadedChange === 'function') {
              var alreadyLoaded = currentData.commits && typeof currentData.commits.length === 'number' ? currentData.commits.length : 0
              var addedLoaded = result.commits && typeof result.commits.length === 'number' ? result.commits.length : 0
              props.onLoadedChange(alreadyLoaded + addedLoaded)
            }
          } catch (error) {
            /* ignore */
          }
        })
      }

      function postSwitch(body, token2) {
        try {
          if (switchAbort.current) switchAbort.current()
        } catch (error) {
          /* ignore */
        }
        setPending(token2)
        setStatus(null)
        switchAbort.current = requestJson(
          withQuery(SWITCH_URL, [{ key: 'session', value: sessionId }]),
          {
            method: 'POST',
            body: JSON.stringify(
              body && body.mode === 'stash' ? Object.assign({}, body, { confirmStash: true }) : body
            )
          },
          function (result) {
            if (!alive.current) return
            switchAbort.current = null
            setPending('')
            if (result && result.ok === true) {
              setDirtySwitch(null)
              var branchName = result.branch ? toText(result.branch) : ''
              if (branchName) {
                graphMemory.previousBranch = branchName
                setPreviousBranch(branchName)
              }
              noteOk(t('switched') + ' ' + (branchName || toText(result.hash) || toText(result.detach).slice(0, 7)))
              setConfirmRow('')
              rememberScroll()
              setRefresh(function (value) {
                return value + 1
              })
              try {
                if (typeof props.onSwitched === 'function') props.onSwitched()
              } catch (error) {
                /* ignore */
              }
              return
            }
            if (toText(result && result.reason) === 'dirty') {
              setStashConfirm(null)
              setDirtySwitch({ branch: toText(body && body.branch), files: toNumber(result.files) || 0 })
              return
            }
            setStatus({
              kind: 'error',
              text: result && result.stashed === true ? t('switchFailedStashed') : switchFailureText(toText(result && result.reason), t),
              detail: toText(result && result.detail)
            })
          }
        )
      }

      function resolveDirtySwitch(mode) {
        if (!dirtySwitch) return
        var branch = dirtySwitch.branch
        setStashConfirm(null)
        setDirtySwitch(null)
        postSwitch({ branch: branch, mode: mode }, 'branch:' + branch)
      }

      function confirmStashSwitch() {
        if (!stashConfirm) return
        var branch = stashConfirm.branch
        setStashConfirm(null)
        setDirtySwitch(null)
        postSwitch({ branch: branch, mode: 'stash', confirmStash: true }, 'branch:' + branch)
      }

      function onChipClick(ref, commit) {
        var kind = toText(ref && ref.kind)
        var name = toText(ref && ref.name)
        var full = toText(commit && commit.full)
        if (kind === 'head') {
          noteOk(t('current'))
          return
        }
        if (kind === 'branch') {
          if (ref && ref.current === true) noteOk(t('current'))
          else postSwitch({ branch: name, mode: 'ask' }, 'branch:' + name)
          return
        }
        if (kind === 'remote') {
          if (full) {
            setConfirmKind('remote')
            setConfirmRow(full)
          }
          return
        }
        if (full) {
          setConfirmKind('commit')
          setConfirmRow(full)
        }
      }

      function onRowClick(full) {
        if (!full) return
        setConfirmKind('commit')
        setConfirmRow(full)
      }

      function onConfirm(full) {
        if (!full) return
        postSwitch({ detach: toText(full) }, 'detach:' + toText(full))
      }

      try {
        var columns = Math.max(1, Math.min(LANE_COUNT, toNumber(data && data.columns) || 1))
        var laneWidth = columns * GRAPH_LANE_WIDTH + GRAPH_LANE_INSET
        var dirtyNode = dirtySwitch
          ? h(
            'div',
            { className: 'gitbar-switchdirty gitbar-graph-dirty', role: 'alert' },
            h(
              'div',
              { className: 'gitbar-switchdirty-text' },
              stashConfirm
                ? toText(t('stashConfirmTitle')).replace('{branch}', stashConfirm.branch)
                : toText(t('switchDirtyTitle')).replace('{n}', String(dirtySwitch.files)) + ' · ' + dirtySwitch.branch
            ),
            stashConfirm ? h('div', { className: 'gitbar-switchdirty-hint' }, t('stashConfirmHint')) : null,
            stashConfirm
              ? h(
                'div',
                { className: 'gitbar-switchdirty-actions' },
                h(
                  'button',
                  { type: 'button', className: 'gitbar-btn gitbar-github-primary', onClick: confirmStashSwitch },
                  t('stashConfirmAction')
                ),
                h(
                  'button',
                  { type: 'button', className: 'gitbar-btn', onClick: function () { setStashConfirm(null) } },
                  t('cancel')
                )
              )
              : h(
                'div',
                { className: 'gitbar-switchdirty-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-primary',
                    onClick: function () { setStashConfirm({ branch: dirtySwitch.branch }) }
                  },
                  t('switchStashFirst')
                ),
                h(
                  'button',
                  { type: 'button', className: 'gitbar-btn', onClick: function () { resolveDirtySwitch('direct') } },
                  t('switchDirect')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    onClick: function () {
                      setStashConfirm(null)
                      setDirtySwitch(null)
                    }
                  },
                  t('cancel')
                )
              )
          )
          : null
        return h(
          'div',
          { className: 'gitbar-graph', style: { '--gitbar-lane-w': laneWidth + 'px' } },
          h(GraphTable, {
            t: t,
            payload: payload,
            columns: columns,
            dirtyNode: dirtyNode,
            confirmRow: confirmRow,
            confirmKind: confirmKind,
            pending: pending,
            status: status,
            escapeTarget: escapeTarget,
            autoScroll: headScrolled.current !== true,
            listRef: listRef,
            onRefresh: function () {
              rememberScroll()
              setRefresh(function (value) {
                return value + 1
              })
            },
            onRetry: function () {
              setRefresh(function (value) {
                return value + 1
              })
            },
            onEscape: function (target) {
              if (target) postSwitch({ branch: toText(target) }, 'escape:' + toText(target))
            },
            onOpenPicker: function () {
              try {
                if (typeof props.onOpenPicker === 'function') props.onOpenPicker()
              } catch (error) {
                /* ignore */
              }
            },
            onBack: function () {
              try {
                if (typeof props.onBack === 'function') props.onBack()
              } catch (error) {
                /* ignore */
              }
            },
            onCommit: function () {
              try {
                if (typeof props.onCommit === 'function') props.onCommit()
              } catch (error) {
                /* ignore */
              }
            },
            query: query,
            onQueryChange: function (next) {
              try {
                if (typeof props.onQueryChange === 'function') props.onQueryChange(toText(next))
              } catch (error) {
                /* ignore */
              }
            },
            onClearQuery: function () {
              try {
                if (typeof props.onClearQuery === 'function') props.onClearQuery()
              } catch (error) {
                /* ignore */
              }
            },
            filtered: Boolean(data && data.filtered === true),
            total: data ? toNumber(data.total) : null,
            hasMore: Boolean(data && data.hasMore === true),
            loadingMore: loadingMore,
            onLoadMore: loadMore,
            onOpenCommit: function (commit) {
              rememberScroll()
              if (typeof props.onOpenCommit === 'function') props.onOpenCommit(commit, 'graph')
            },
            onCurrent: function () {
              noteOk(t('current'))
            },
            onRowClick: onRowClick,
            onBranchRow: function (name, isCurrent) {
              if (!name) return
              if (isCurrent) {
                noteOk(t('current'))
                return
              }
              postSwitch({ branch: name }, 'branch:' + name)
            },
            onChipClick: onChipClick,
            onConfirm: onConfirm,
            onCancel: function () {
              setConfirmRow('')
            },
            onDismissStatus: function () {
              try {
                if (statusTimer.current !== null) clearTimeout(statusTimer.current)
              } catch (error) {
                /* ignore */
              }
              statusTimer.current = null
              setStatus(null)
            }
          })
        )
      } catch (error) {
        return h(
          'div',
          { className: 'gitbar-graph' },
          h(
            'div',
            { className: 'gitbar-graph-empty' },
            h('div', null, t('error')),
            h('div', { className: 'gitbar-graph-reason' }, String(error && error.message ? error.message : error))
          )
        )
      }
    }

    // ── sidebar registration (tab type + body) ────────────────────────────
    var sidebarRegistered = false
    var lastSidebarSessionId = ''

    function serviceOf(ctx, name) {
      var service = null
      try {
        if (ctx && typeof ctx.get === 'function') service = ctx.get(name)
      } catch (error) {
        service = null
      }
      if (!service) {
        try {
          service = ctx && ctx[name] ? ctx[name] : null
        } catch (error) {
          service = null
        }
      }
      return service || null
    }

    function sidebarTabDefinition() {
      return {
        id: REVIEW_TYPE_ID,
        kind: REVIEW_KIND,
        patterns: [REVIEW_PATTERN, REVIEW_PAGE_ADDRESS],
        priority: 'extension',
        title: function () {
          return translate('reviewTitle')
        },
        canOpen: function (address) {
          return typeof address === 'string' &&
            (address === REVIEW_PAGE_ADDRESS || address.indexOf(REVIEW_ADDRESS_PREFIX) === 0)
        },
        keepMounted: true,
        guide: [
          {
            id: 'review',
            order: 40,
            title: function () {
              return translate('reviewGuideTitle')
            },
            description: function () {
              return translate('reviewGuideDescription')
            }
          }
        ]
      }
    }

    /**
     * Register the review tab type and its body once. Returns false when the
     * sidebar registries are absent, so the in-popover review stays the fallback.
     */
    function registerSidebarSurfaces(ctx) {
      if (sidebarRegistered) return true
      if (!ctx || !ctx.slots || typeof ctx.slots.inject !== 'function' || typeof ctx.slots.register !== 'function') return false
      var tabs = serviceOf(ctx, 'sidebarRightTabs')
      if (!tabs || typeof tabs.register !== 'function') return false
      try {
        var registerReview = function () {
          return tabs.register(sidebarTabDefinition())
        }
        if (typeof ctx.effect === 'function') ctx.effect(registerReview, 'dsh-git-bar: review tab type')
        else registerReview()
      } catch (error) {
        return false
      }
      sidebarRegistered = true
      try {
        var registerReviewBody = function () {
          return ctx.slots.inject('sidebar.right.pane.tab', function () {
            return ctx.slots.register({ name: 'sidebar.right.pane.tab', key: REVIEW_TYPE_ID }, SidebarReviewEntry)
          })
        }
        if (typeof ctx.effect === 'function') ctx.effect(registerReviewBody, 'dsh-git-bar: review tab body')
        else registerReviewBody()
      } catch (error) {
        /* the in-popover review stays the fallback */
      }
      return true
    }

    function sidebarController() {
      return serviceOf(rootCtx, 'sidebarRight')
    }

    /**
     * Options for one resource open: replace an active guide tab, and an active
     * review tab, so repeated hand-offs reuse a single review tab. Never
     * replaces any other plugin's tab.
     */
    function sidebarOpenOptions(params, ownKind) {
      var options = { params: params && typeof params === 'object' ? params : {} }
      var right = sidebarController()
      if (!right) return options
      var active = null
      try {
        active = typeof right.active === 'function' ? right.active() : null
      } catch (error) {
        active = null
      }
      try {
        var activeId = active && typeof active === 'object' ? toText(active.id) : ''
        var activeKind = active && typeof active === 'object'
          ? toText(active.kind) || (active.record && typeof active.record === 'object' ? toText(active.record.kind) : '')
          : ''
        if (activeId && (activeKind === 'guide' || activeKind === ownKind)) options.replaceTab = activeId
      } catch (error) {
        /* junk from active(): open normally */
      }
      return options
    }

    /**
     * Hand a review target off to the Sidebar; false means the caller must
     * fall back to the in-popover review.
     */
    function openSidebarReview(target) {
      if (!sidebarRegistered) return false
      var right = sidebarController()
      if (!right || typeof right.openResource !== 'function') return false
      try {
        gitbarReviewStore.set(target)
        if (target && typeof target.sessionId === 'string' && target.sessionId) lastSidebarSessionId = target.sessionId
        var params = target && target.mode === 'commit'
          ? { mode: 'commit', path: target.path, hash: target.hash, hashShort: target.hashShort, iso: toText(target.iso), when: toText(target.when) }
          : { mode: 'worktree', path: target.path, staged: target.staged === true, untracked: target.untracked === true }
        right.openResource(REVIEW_ADDRESS, sidebarOpenOptions(params, REVIEW_KIND))
        return true
      } catch (error) {
        return false
      }
    }

    // ── panel ─────────────────────────────────────────────────────────────
    /** The expanded popover: header, counts, picker/list/commit/review body, commits. */
    /** wip/<yyyyMMdd-HHmm>, the default branch offered for a detached HEAD. */
    function defaultWipBranch() {
      try {
        var now = new Date()
        function pad(value) {
          return (value < 10 ? '0' : '') + String(value)
        }
        return 'wip/' + String(now.getFullYear()) + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes())
      } catch (error) {
        return 'wip'
      }
    }

    /**
     * The auto-commit sheet: a message, an optional detached-HEAD branch, and
     * one-shot push credentials. User-triggered only; credentials live in this
     * component's state and die with it (never stored, never reused).
     */
    // ── GitHub: account card, login (PAT / device flow), clone workspace ───
    function githubUrl(pathname, sessionId, extra) {
      var pairs = [{ key: 'session', value: toText(sessionId) }]
      if (extra && extra.length > 0) pairs = pairs.concat(extra)
      return withQuery(GITHUB_BASE + pathname, pairs)
    }

    function githubDetailText(detail) {
      var line = toText(detail).split('\n')[0]
      if (line.length > 120) line = line.slice(0, 120) + '…'
      return line
    }

    function githubCheckStateText(t, run) {
      var conclusion = toText(run && run.conclusion).toLowerCase()
      var status = toText(run && run.status).toLowerCase()
      if (conclusion === 'success') return t('githubCheckSuccess')
      if (conclusion === 'failure') return t('githubCheckFailure')
      if (conclusion === 'cancelled') return t('githubCheckCancelled')
      if (conclusion === 'skipped') return t('githubCheckSkipped')
      if (conclusion === 'timed_out') return t('githubCheckTimedOut')
      if (conclusion === 'neutral') return t('githubCheckNeutral')
      if (conclusion === 'action_required') return t('githubCheckActionRequired')
      if (conclusion === 'stale') return t('githubCheckStale')
      if (conclusion === 'startup_failure') return t('githubCheckStartupFailure')
      if (status === 'in_progress') return t('githubCheckInProgress')
      if (status === 'queued') return t('githubCheckQueued')
      if (status === 'requested') return t('githubCheckRequested')
      if (status === 'waiting') return t('githubCheckWaiting')
      if (status === 'pending') return t('githubCheckPending')
      if (status === 'completed') return conclusion || t('githubCheckCompleted')
      return toText(run && (run.conclusion || run.status))
    }

    function githubReviewStateText(t, state) {
      var value = toText(state).toUpperCase()
      if (value === 'APPROVED') return t('githubReviewApproved')
      if (value === 'CHANGES_REQUESTED') return t('githubReviewChangesRequested')
      if (value === 'COMMENTED') return t('githubReviewCommented')
      if (value === 'DISMISSED') return t('githubReviewDismissed')
      if (value === 'PENDING') return t('githubReviewPending')
      return toText(state)
    }

    function githubLoadErrorText(t, reason, fallback) {
      var safe = toText(reason)
      if (safe === 'rate-limit') return t('githubRateLimited')
      if (safe === 'forbidden') return t('githubForbidden')
      if (safe === 'bad-credentials') return t('githubBadCredentials')
      if (safe === 'bad-repo') return t('githubRepoNotFound')
      if (safe === 'review-rejected') return t('githubPrReviewRejected')
      if (safe === 'bad-event') return t('error')
      if (safe === 'bad-message') return t('githubNeedBody')
      if (safe === 'body-too-long' || safe === 'title-too-long') return t('githubTextTooLong')
      if (safe === 'bad-title') return t('githubNeedTitle')
      if (safe === 'not-actionable') return t('githubRunActionFail')
      if (safe === 'bad-action') return t('githubRunActionFail')
      if (safe === 'issues-disabled') return t('githubIssuesDisabled')
      if (safe === 'payload-too-large') return t('githubPayloadTooLarge')
      if (safe === 'timeout') return t('githubTimeout')
      if (safe === 'not-signed-in') return t('githubReposSignIn')
      if (safe === 'run-not-found') return t('githubActionRunNotFound')
      if (safe === 'pr-not-found') return t('githubPrNotFound')
      if (safe === 'issue-not-found') return t('githubIssueNotFound')
      if (safe === 'network') return t('githubNetworkFailed')
      return t(fallback || 'error')
    }

    /** Cap markdown source so huge external bodies/comments cannot stall rendering. */
    function clampMarkdownSource(source, limit) {
      var text = toText(source)
      var max = Number(limit) > 0 ? Number(limit) : 4000
      return text.length > max ? text.slice(0, max) + '\n…' : text
    }

    /** Render a GitHub description as safe markdown blocks; empty becomes the hint. */
    function githubMarkdownBody(source, emptyText, key) {
      var text = toText(source)
      if (text.trim() === '') return h('div', { className: 'gitbar-pr-bodytext', key: key }, emptyText)
      return h('div', { className: 'gitbar-md gitbar-md-body', key: key }, renderMarkdownBlocks(clampMarkdownSource(text, 20000), { disableImages: true }))
    }

    /** Render a comment/review body as safe markdown blocks. */
    function githubCommentBody(source, key) {
      var text = toText(source)
      if (text.trim() === '') return null
      return h('div', { className: 'gitbar-md gitbar-pr-comment-body', key: key }, renderMarkdownBlocks(clampMarkdownSource(text, 4000), { disableImages: true }))
    }

    function githubPrErrorText(t, reason, detail) {
      var safe = toText(reason)
      var extra = toText(detail)
      var suffix = extra ? '：' + extra : ''
      if (safe === 'not-signed-in') return t('githubReposSignIn')
      if (safe === 'bad-repo') return t('githubRepoBadName')
      if (safe === 'not-found') return t('githubRepoNotFound')
      if (safe === 'bad-title' || safe === 'incomplete') return t('githubPrIncomplete')
      if (safe === 'title-too-long') return t('githubPrTitleTooLong')
      if (safe === 'bad-branch' || safe === 'same-branch') return t('githubPrBranchInvalid')
      if (safe === 'body-too-long') return t('githubPrBodyTooLong')
      if (safe === 'pr-not-found') return t('githubPrNotFound')
      if (safe === 'issue-not-found') return t('githubIssueNotFound')
      if (safe === 'not-an-issue') return t('githubNotAnIssue')
      if (safe === 'bad-method') return t('githubPrBadMethod')
      if (safe === 'already-merged') return t('githubPrMergedCannotChange')
      if (safe === 'payload-too-large') return t('githubPrPayloadTooLarge')
      if (safe === 'rate-limit') return t('githubRateLimited') + suffix
      if (safe === 'forbidden') return t('githubForbidden') + suffix
      if (safe === 'bad-credentials') return t('githubBadCredentials')
      if (safe === 'invalid-pr') return t('githubPrInvalid') + suffix
      if (safe === 'not-mergeable') return t('githubPrNotMergeable') + suffix
      if (safe === 'not-open') return t('githubPrNotOpen')
      return t('error') + suffix
    }

    function resolveWorkspaceServices() {
      var workspaces = null
      var uiWorkspace = null
      try {
        if (rootCtx && typeof rootCtx.get === 'function') {
          workspaces = rootCtx.get('workspaces')
          uiWorkspace = rootCtx.get('uiWorkspace')
        }
      } catch (error) {
        workspaces = null
        uiWorkspace = null
      }
      if (!workspaces || typeof workspaces.create !== 'function') return null
      if (!uiWorkspace || typeof uiWorkspace.openWorkspace !== 'function') return null
      return { workspaces: workspaces, uiWorkspace: uiWorkspace }
    }

    function resolveUiWorkspace() {
      try {
        if (rootCtx && typeof rootCtx.get === 'function') {
          var ui = rootCtx.get('uiWorkspace')
          if (ui && typeof ui === 'object') return ui
        }
      } catch (error) {
        /* ignore */
      }
      return null
    }

    // ── GitHub clone panel (independent overlay, opened from the hero slot) ──
    /**
     * Hero-row entry, in the same place the official forge option sits (the
     * right end of the workspace/mode row). It reads the current branch so the
     * create button says which branch the worktree will start from — matching
     * the official "基于 <branch> / 新建工作树" pair. With the official service
     * mounted it only opens the manager, because creation belongs to DSH there.
     */
    /**
     * Composer-dock progress for the first-message worktree: the current phase
     * while it is created, then retry/cancel when the attempt failed.
     */
    function WorktreeProgressBar(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var stateHook = useState(null)
      var state = stateHook[0]
      var setState = stateHook[1]
      var busyHook = useState(false)
      var busy = busyHook[0]
      var setBusy = busyHook[1]
      var aliveRef = useRef(true)
      var timerRef = useRef(null)

      useEffect(function () {
        aliveRef.current = true
        var abort = null
        var idleSince = Date.now()
        var stopped = false
        function schedule(delay) {
          if (!aliveRef.current || stopped) return
          if (timerRef.current) clearTimeout(timerRef.current)
          timerRef.current = setTimeout(poll, delay)
        }
        function poll() {
          if (!sessionId || !aliveRef.current || stopped) return
          try {
            if (typeof document !== 'undefined' && document && document.hidden === true) {
              schedule(3000)
              return
            }
          } catch (error2) {
            /* treat as visible */
          }
          try {
            if (abort) abort()
          } catch (error2) {
            /* ignore */
          }
          abort = requestJson(
            withQuery(WORKTREE_STATUS_URL, [{ key: 'session', value: sessionId }]),
            null,
            function (result) {
              abort = null
              if (!aliveRef.current) return
              if (result && result.ok === true) {
                setState(function (previous) {
                  // Stay render-free while idle: only a real request matters.
                  if (!previous && result.creating !== true && result.failed !== true) return previous
                  return result
                })
              }
              var active = Boolean(result && result.ok === true && (result.creating === true || result.failed === true))
              if (active) idleSince = Date.now()
              var idle = Date.now() - idleSince
              // The first-message worktree is requested seconds before this dock
              // mounts; five idle minutes means there is nothing left to watch.
              if (!active && idle > 300000) {
                stopped = true
                return
              }
              schedule(active ? 1500 : idle > 60000 ? 15000 : 4000)
            }
          )
        }
        poll()
        return function () {
          aliveRef.current = false
          if (timerRef.current) clearTimeout(timerRef.current)
          try {
            if (abort) abort()
          } catch (error2) {
            /* ignore */
          }
        }
      }, [sessionId])

      if (!state || (!state.creating && !state.failed)) return null
      var phase = state.phase === 'prepare'
        ? t('worktreePhasePrepare')
        : state.phase === 'checkout'
          ? t('worktreePhaseCheckout')
          : state.phase === 'enter' ? t('worktreePhaseEnter') : ''

      function retry() {
        if (busy) return
        setBusy(true)
        requestJson(
          withQuery(WORKTREE_CREATE_URL, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: '{}' },
          function (result) {
            if (!aliveRef.current) return
            setBusy(false)
            if (!result || result.ok !== true) {
              setState({
                ok: true,
                creating: false,
                failed: true,
                error: result && result.reason ? result.reason : 'git-error'
              })
              return
            }
            setState({ ok: true, creating: false, failed: false })
          }
        )
      }

      function cancel() {
        if (busy) return
        setBusy(true)
        requestJson(
          withQuery(WORKTREE_CANCEL_URL, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: '{}' },
          function () {
            if (!aliveRef.current) return
            setBusy(false)
            setState(null)
          }
        )
      }

      try {
        if (state.creating) {
          return h(
            'div',
            { className: 'gitbar-wtp', role: 'status' },
            h('span', { className: 'gitbar-wtp-dot', 'aria-hidden': 'true' }),
            h('span', { className: 'gitbar-wtp-text' }, t('worktreeProgressTitle') + (phase ? ' · ' + phase : ''))
          )
        }
        return h(
          'div',
          { className: 'gitbar-wtp gitbar-wtp-failed', role: 'alert' },
          h(
            'span',
            { className: 'gitbar-wtp-text', title: toText(state.error) },
            toText(t('worktreeProgressFailed')).replace(
              '{detail}',
              worktreeReasonText(t, state.error, state.error)
            )
          ),
          h('button', { type: 'button', className: 'gitbar-btn', disabled: busy, onClick: retry }, t('worktreeRetry')),
          h('button', { type: 'button', className: 'gitbar-btn', disabled: busy, onClick: cancel }, t('cancel'))
        )
      } catch (error2) {
        return null
      }
    }

    /**
     * New Session row: the official-style worktree checkbox, left of the clone
     * entry. Checking it asks the Host to create a worktree from the current
     * branch when the first message arrives, so that turn already runs in the
     * new checkout. With the official service mounted this entry is absent:
     * the capsule carries the worktree manager instead.
     */
    function WorktreeEntry(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var infoHook = useState(null)
      var info = infoHook[0]
      var setInfo = infoHook[1]
      var checkedHook = useState(false)
      var checked = checkedHook[0]
      var setChecked = checkedHook[1]
      var busyHook = useState(false)
      var busy = busyHook[0]
      var setBusy = busyHook[1]
      var errorHook = useState('')
      var error = errorHook[0]
      var setError = errorHook[1]
      var aliveRef = useRef(true)

      useEffect(function () {
        aliveRef.current = true
        var abort = null
        if (!sessionId) {
          setInfo(null)
          return undefined
        }
        abort = requestJsonShared(
          withQuery(WORKTREES_URL, [{ key: 'session', value: sessionId }]),
          function (result) {
            abort = null
            if (!aliveRef.current) return
            setInfo(result && result.ok === true ? result : null)
            // The Host remembers the request across a page reload.
            if (result && result.ok === true && result.request) {
              setChecked(result.request.pending === true)
            }
          }
        )
        return function () {
          aliveRef.current = false
          try {
            if (abort) abort()
          } catch (error2) {
            /* ignore */
          }
          abort = null
        }
      }, [sessionId])

      function toggle(next) {
        if (sessionId === '' || busy) return
        var branch = info && info.ok === true ? toText(info.currentBranch) : ''
        setBusy(true)
        setError('')
        var url = next ? WORKTREE_REQUEST_URL : WORKTREE_CANCEL_URL
        requestJson(
          withQuery(url, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: JSON.stringify(next ? { from: branch } : {}) },
          function (result) {
            if (!aliveRef.current) return
            setBusy(false)
            if (!result || result.ok !== true) {
              setError(worktreeReasonText(t, result && result.reason, result && result.detail))
              setChecked(false)
              return
            }
            setChecked(next)
          }
        )
      }

      try {
        if (!info || info.ok !== true) return null
        // Light mode: creation belongs to the official service, and the
        // worktree manager already lives in the capsule.
        if (info.official === true) return null
        var branch = toText(info.currentBranch)
        var baseLabel = branch === ''
          ? t('worktreeBasedOnHead')
          : toText(t('worktreeBasedOn')).replace('{branch}', branch)
        return h(
          'span',
          { className: 'gitbar-hero-wt-root' },
          h('style', { key: 'gitbar-worktree-style' }, CSS),
          h(
            'label',
            {
              className: 'gitbar-hero-wt',
              title: t('worktreeCheckHint')
            },
            h('input', {
              type: 'checkbox',
              className: 'gitbar-hero-wt-box',
              checked: checked,
              disabled: busy,
              'aria-label': t('worktrees'),
              onChange: function (event) {
                toggle(Boolean(event && event.target && event.target.checked))
              }
            }),
            h('span', { className: 'gitbar-hero-wt-text' }, t('worktrees'))
          ),
          checked ? h('span', { className: 'gitbar-hero-wt-base', title: baseLabel }, baseLabel) : null,
          error !== '' ? h('span', { className: 'gitbar-hero-wt-error', role: 'alert' }, error) : null
        )
      } catch (error2) {
        return null
      }
    }

    function GithubCloneEntry(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var openHook = useState(false)
      var open = openHook[0]
      var setOpen = openHook[1]

      useEffect(function () {
        var unsubscribe = gitbarGithubPanelStore.subscribe(function (next) {
          if (!next || next.open !== true) setOpen(false)
        })
        return function () {
          try {
            unsubscribe()
          } catch (error) {
            /* ignore */
          }
        }
      }, [])

      // Switching sessions must not leave a modal open over another conversation.
      useEffect(function () {
        setOpen(false)
        try {
          closeGithubClonePanel()
        } catch (error) {
          /* ignore */
        }
      }, [sessionId])

      function closeEntryPanel() {
        setOpen(false)
        try {
          closeGithubClonePanel()
        } catch (error) {
          /* ignore */
        }
      }

      try {
        var button = h(
          'button',
          {
            type: 'button',
            className: 'gitbar-hero-clone',
            title: t('githubCloneEntry'),
            'aria-label': t('githubCloneEntry'),
            onClick: function () {
              try {
                openGithubClonePanel(props.sessionId)
              } catch (error) {
                /* ignore */
              }
              setOpen(true)
            }
          },
          h('span', { className: 'gitbar-hero-clone-icon', 'aria-hidden': 'true' }, '⌥'),
          t('githubCloneEntry')
        )
        var styleNode = h('style', { key: 'gitbar-dialog-style' }, CSS)
        if (!open) return h('span', { className: 'gitbar-hero-clone-root' }, styleNode, button)
        return h(
          'span',
          { className: 'gitbar-hero-clone-wrap' },
          styleNode,
          button,
          h(GithubClonePanel, {
            t: t,
            sessionId: sessionId || lastCapsuleSessionId,
            prefillRepo: toText((gitbarGithubPanelStore.get() || {}).repo),
            onClose: closeEntryPanel
          })
        )
      } catch (error) {
        return null
      }
    }

    function GithubClonePanel(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)

      var statusHook = useState(null)
      var status = statusHook[0]
      var setStatus = statusHook[1]
      var statusLoadingHook = useState(true)
      var statusLoading = statusLoadingHook[0]
      var setStatusLoading = statusLoadingHook[1]
      var errorHook = useState('')
      var error = errorHook[0]
      var setError = errorHook[1]
      var addressHook = useState('')
      var address = addressHook[0]
      var setAddress = addressHook[1]
      var previewHook = useState(null)
      var preview = previewHook[0]
      var setPreview = previewHook[1]
      var folderHook = useState('')
      var folderDraft = folderHook[0]
      var setFolderDraft = folderHook[1]
      var folderTimer = useRef(null)
      var previewPendingHook = useState(false)
      var previewPending = previewPendingHook[0]
      var setPreviewPending = previewPendingHook[1]
      var dirPendingHook = useState(false)
      var dirPending = dirPendingHook[0]
      var setDirPending = dirPendingHook[1]
      var rootEditHook = useState(false)
      var rootEdit = rootEditHook[0]
      var setRootEdit = rootEditHook[1]
      var rootDraftHook = useState('')
      var rootDraft = rootDraftHook[0]
      var setRootDraft = rootDraftHook[1]
      var rePreviewHook = useState('')
      var rePreviewRepo = rePreviewHook[0]
      var setRePreviewRepo = rePreviewHook[1]
      var repoQueryHook = useState('')
      var repoQuery = repoQueryHook[0]
      var setRepoQuery = repoQueryHook[1]
      var reposHook = useState(null)
      var repos = reposHook[0]
      var setRepos = reposHook[1]
      var pendingHook = useState('')
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var loginOpenHook = useState(false)
      var loginOpen = loginOpenHook[0]
      var setLoginOpen = loginOpenHook[1]
      var loginPatHook = useState('')
      var loginPat = loginPatHook[0]
      var setLoginPat = loginPatHook[1]
      var loginPendingHook = useState(false)
      var loginPending = loginPendingHook[0]
      var setLoginPending = loginPendingHook[1]
      var jobHook = useState(function () {
        return gitbarCloneStore.get()
      })
      var job = jobHook[0]
      var setJob = jobHook[1]
      var networkHook = useState(function () {
        return githubNetworkCache.data
      })
      var network = networkHook[0]
      var setNetwork = networkHook[1]
      var networkAbort = useRef(null)
      var dialogRef = useRef(null)
      var closedRef = useRef(false)
      useEffect(function () {
        var repo = toText(props.prefillRepo).trim()
        if (!repo) return undefined
        setAddress(repo)
        requestPreview(repo)
        return undefined
      }, [])

      var modeHook = useState('dialog')
      var mode = modeHook[0]
      var setMode = modeHook[1]
      var modeRef = useRef('dialog')
      var noticeHook = useState('')
      var notice = noticeHook[0]
      var setNotice = noticeHook[1]
      var alive = useRef(true)
      var requestAbort = useRef(null)
      var noticeTimer = useRef(null)
      var reposAbort = useRef(null)
      var searchTimer = useRef(null)

      var signedIn = Boolean(status && status.ok === true && status.signedIn === true)
      var account = status && status.account && typeof status.account === 'object' ? status.account : null
      var cloneRoot = status && status.config && typeof status.config.cloneRoot === 'string' ? status.config.cloneRoot : ''

      useEffect(function () {
        var unsubscribe = gitbarCloneStore.subscribe(function (next) {
          setJob(next)
        })
        setJob(gitbarCloneStore.get())
        return function () {
          try {
            unsubscribe()
          } catch (error2) {
            /* ignore */
          }
        }
      }, [])

      useEffect(function () {
        networkAbort.current = fetchGithubNetwork(sessionId, false, function (result) {
          if (!alive.current) return
          networkAbort.current = null
          setNetwork(result || null)
        })
        return function () {
          try {
            if (networkAbort.current) networkAbort.current()
          } catch (error2) {
            /* ignore */
          }
          networkAbort.current = null
        }
      }, [sessionId])

      useEffect(function () {
        alive.current = true
        return function () {
          alive.current = false
          closeDialogNode()
          try {
            if (requestAbort.current) requestAbort.current()
          } catch (error2) {
            /* ignore */
          }
          requestAbort.current = null
          try {
            if (reposAbort.current) reposAbort.current()
          } catch (error2) {
            /* ignore */
          }
          reposAbort.current = null
          try {
            if (searchTimer.current !== null) clearTimeout(searchTimer.current)
          } catch (error2) {
            /* ignore */
          }
          searchTimer.current = null
          try {
            if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
          } catch (error2) {
            /* ignore */
          }
          noticeTimer.current = null
          try {
            if (folderTimer.current !== null) clearTimeout(folderTimer.current)
          } catch (error2) {
            /* ignore */
          }
          folderTimer.current = null
        }
      }, [])

      function flash(text) {
        var message = toText(text)
        if (!message) return
        if (typeof props.onFlash === 'function') {
          try {
            props.onFlash(message)
          } catch (error2) {
            /* ignore */
          }
          return
        }
        setNotice(message)
        try {
          if (noticeTimer.current !== null) clearTimeout(noticeTimer.current)
        } catch (error2) {
          /* ignore */
        }
        noticeTimer.current = setTimeout(function () {
          noticeTimer.current = null
          if (alive.current) setNotice('')
        }, FLASH_MS)
      }

      function copyText(value) {
        var text = toText(value)
        if (!text) return
        copyClientText(text, function (ok) {
          if (alive.current) flash(t(ok ? 'copiedPath' : 'copyFailed'))
        })
      }

      function send(url, body, done) {
        try {
          if (requestAbort.current) requestAbort.current()
        } catch (error2) {
          /* ignore */
        }
        requestAbort.current = requestJson(url, { method: 'POST', body: JSON.stringify(body || {}) }, function (result) {
          if (!alive.current) return
          requestAbort.current = null
          done(result && typeof result === 'object' ? result : {})
        })
      }

      function loadStatus() {
        setStatusLoading(true)
        try {
          if (requestAbort.current) requestAbort.current()
        } catch (error2) {
          /* ignore */
        }
        requestAbort.current = requestJson(withQuery(GITHUB_STATUS_URL, [{ key: 'session', value: sessionId }]), null, function (result) {
          if (!alive.current) return
          requestAbort.current = null
          setStatusLoading(false)
          if (result && result.ok === true) setStatus(result)
          else setStatus({ ok: false })
        })
      }

      useEffect(function () {
        loadStatus()
        return undefined
      }, [sessionId])

      function loadRepos() {
        var query = toText(repoQuery).trim()
        setRepos({ loading: true })
        try {
          if (reposAbort.current) reposAbort.current()
        } catch (error2) {
          /* ignore */
        }
        reposAbort.current = requestJson(
          withQuery(GITHUB_REPOS_URL, [
            { key: 'session', value: sessionId },
            { key: 'q', value: query },
            { key: 'limit', value: String(GITHUB_REPO_LIMIT) }
          ]),
          null,
          function (result) {
            if (!alive.current) return
            reposAbort.current = null
            if (result && result.ok === true) {
              setRepos({ ok: true, repos: result.repos && typeof result.repos.length === 'number' ? result.repos : [] })
              return
            }
            var detail = githubDetailText(result && result.detail) || toText(result && result.reason) || t('error')
            setRepos({ ok: false, error: toText(t('githubReposFailed')).replace('{detail}', detail) })
          }
        )
      }

      useEffect(function () {
        if (!signedIn) return undefined
        try {
          if (searchTimer.current !== null) clearTimeout(searchTimer.current)
        } catch (error2) {
          /* ignore */
        }
        searchTimer.current = setTimeout(function () {
          searchTimer.current = null
          if (!alive.current) return
          loadRepos()
        }, GITHUB_SEARCH_DEBOUNCE_MS)
        return function () {
          try {
            if (searchTimer.current !== null) clearTimeout(searchTimer.current)
          } catch (error2) {
            /* ignore */
          }
          searchTimer.current = null
        }
      }, [signedIn, repoQuery])

      function requestPreview(repoOverride, folderOverride) {
        var name = toText(repoOverride !== undefined && repoOverride !== null ? repoOverride : address).trim()
        if (!name) {
          setError(t('githubRepoRequired'))
          return
        }
        var folder = toText(folderOverride !== undefined && folderOverride !== null ? folderOverride : folderDraft).trim()
        var payload = { repo: name }
        if (folder) payload.folder = folder
        setPreviewPending(true)
        setError('')
        setPreview(null)
        send(githubUrl('/clone/preview', sessionId), payload, function (result) {
          setPreviewPending(false)
          if (result.ok !== true) {
            setError(toText(result.reason) === 'bad-repo' ? t('githubBadRepo') : cloneReasonText(t, result.reason, result.detail))
            return
          }
          setAddress(toText(result.repo) || name)
          var resolvedFolder = toText(result.folder)
          setFolderDraft(resolvedFolder)
          setPreview({
            repo: toText(result.repo) || name,
            kind: toText(result.kind),
            root: toText(result.root),
            folder: resolvedFolder,
            suggested: toText(result.suggested),
            folderIsCustom: result.folderIsCustom === true,
            path: toText(result.path),
            exists: result.exists === true,
            signedIn: result.signedIn === true
          })
        })
      }

      function onFolderChange(value) {
        var next = toText(value)
        setFolderDraft(next)
        try {
          if (folderTimer.current !== null) clearTimeout(folderTimer.current)
        } catch (error2) {
          /* ignore */
        }
        var repoName = toText(preview && preview.repo) || toText(address)
        folderTimer.current = setTimeout(function () {
          folderTimer.current = null
          if (!alive.current) return
          requestPreview(repoName, next.trim())
        }, 300)
      }

      function startClone(repoName) {
        var name = toText(repoName).trim()
        if (!name) return
        setPending('clone')
        setError('')
        setPreview(null)
        var cloneRootValue = toText(preview && preview.root)
        var cloneFolderValue = toText(preview && preview.folder)
        var clonePayload = { repo: name, background: true }
        if (cloneRootValue) clonePayload.root = cloneRootValue
        if (cloneFolderValue) clonePayload.folder = cloneFolderValue
        send(githubUrl('/clone', sessionId), clonePayload, function (result) {
          setPending('')
          if (result.ok !== true) {
            setError(cloneReasonText(t, result.reason, result.detail))
            return
          }
          setAddress(name)
          if (toText(result.id)) {
            gitbarCloneStore.set({
              id: toText(result.id),
              session: sessionId,
              repo: toText(result.repo) || name,
              root: toText(result.root),
              path: toText(result.path),
              folder: toText(result.folder),
              state: toText(result.state) || 'queued',
              percent: 0,
              stage: 'starting',
              startedAt: Date.now(),
              result: null,
              reason: '',
              detail: '',
              needsSignIn: result.needsSignIn === true
            })
            return
          }
          flash(t('githubCloneDone'))
        })
      }

      function saveRootValue(value, repoToPreview) {
        setPending('config')
        setError('')
        send(githubUrl('/config', sessionId), { cloneRoot: toText(value).trim() }, function (result) {
          setPending('')
          if (result.ok === true) {
            setRootEdit(false)
            loadStatus()
            flash(t('githubSaved'))
            if (repoToPreview) requestPreview(repoToPreview)
            return
          }
          setError(githubDetailText(result && result.detail) || t('githubSettingsFailed'))
        })
      }

      function fallbackRootEdit(repoName) {
        setRePreviewRepo(toText(repoName))
        setRootDraft(preview ? toText(preview.root) : cloneRoot)
        setRootEdit(true)
      }

      function changeDir() {
        if (!preview || dirPending) return
        var repoName = toText(preview.repo)
        setError('')
        var ui = props.services && props.services.uiWorkspace ? props.services.uiWorkspace : resolveUiWorkspace()
        if (ui && typeof ui.pickDirectory === 'function') {
          setDirPending(true)
          Promise.resolve()
            .then(function () {
              return ui.pickDirectory()
            })
            .then(
              function (picked) {
                if (!alive.current) return
                setDirPending(false)
                var chosen = toText(picked).trim()
                if (!chosen) return
                saveRootValue(chosen, repoName)
              },
              function () {
                if (!alive.current) return
                setDirPending(false)
                fallbackRootEdit(repoName)
              }
            )
          return
        }
        fallbackRootEdit(repoName)
      }

      function openWorkspace(path) {
        if (!path) return
        var services =
          props.services && props.services.workspaces && props.services.uiWorkspace
            ? props.services
            : resolveWorkspaceServices()
        if (!services || !services.workspaces || typeof services.workspaces.create !== 'function' || !services.uiWorkspace || typeof services.uiWorkspace.openWorkspace !== 'function') {
          copyText(path)
          flash(t('githubClonePathCopied'))
          return
        }
        setPending('open')
        Promise.resolve()
          .then(function () {
            return services.workspaces.create({ path: path })
          })
          .then(function (workspace) {
            var id = workspace && (workspace.id || workspace.workspaceId) ? workspace.id || workspace.workspaceId : ''
            if (!id) throw new Error('no-workspace-id')
            return Promise.resolve(services.uiWorkspace.openWorkspace(id))
          })
          .then(
            function () {
              if (!alive.current) return
              setPending('')
              flash(t('githubWorkspaceOpened'))
              if (typeof props.onClose === 'function') props.onClose()
            },
            function () {
              if (!alive.current) return
              setPending('')
              copyText(path)
              flash(t('githubClonePathCopied'))
            }
          )
      }

      function loginWithPat() {
        var token = toText(loginPat).trim()
        if (!token) return
        setLoginPending(true)
        setError('')
        clearGithubPrCaches()
        send(githubUrl('/login', sessionId), { token: token }, function (result) {
          setLoginPending(false)
          setLoginPat('')
          if (result.ok !== true) {
            var detail = githubDetailText(result && result.detail)
            setError(
              toText(result.reason) === 'bad-credentials'
                ? t('githubBadCredentials')
                : toText(t('githubLoginFailed')).replace('{detail}', detail || toText(result.reason) || t('error'))
            )
            return
          }
          setLoginOpen(false)
          setStatus(result)
          flash(t('githubSignedIn'))
        })
      }

      function retestNetwork() {
        try {
          if (networkAbort.current) networkAbort.current()
        } catch (error2) {
          /* ignore */
        }
        networkAbort.current = fetchGithubNetwork(sessionId, true, function (result) {
          if (!alive.current) return
          networkAbort.current = null
          setNetwork(result || null)
        })
      }

      function closeDialogNode() {
        var element = dialogRef.current
        if (!element) return
        if (element.open === true) {
          try {
            element.close()
          } catch (error2) {
            /* ignore */
          }
        }
      }

      function attachDialog(node) {
        dialogRef.current = node
        if (!node) return
        // Exactly one rendering path: either the native dialog or the overlay.
        if (typeof node.show !== 'function') {
          modeRef.current = 'legacy'
          setMode('legacy')
          return
        }
        if (node.open === true) return

        function fallBack() {
          try {
            if (typeof node.close === 'function') node.close()
          } catch (error3) {
            /* ignore */
          }
          dialogRef.current = null
          modeRef.current = 'legacy'
          setMode('legacy')
        }

        function attempt(allowRetry) {
          try {
            node.show()
          } catch (error2) {
            // The dialog may not be connected on the first frame; retry once.
            if (allowRetry && typeof requestAnimationFrame === 'function') {
              try {
                requestAnimationFrame(function () {
                  attempt(false)
                })
                return
              } catch (error3) {
                /* ignore */
              }
            }
            fallBack()
            return
          }
          // show() can fail silently; verify the modal layer actually opened.
          if (node.open !== true) {
            if (allowRetry && typeof requestAnimationFrame === 'function') {
              try {
                requestAnimationFrame(function () {
                  attempt(false)
                })
                return
              } catch (error3) {
                /* ignore */
              }
            }
            fallBack()
          }
        }

        attempt(true)
      }

      function handleDialogKeyDown(event) {
        // Non-modal dialogs never emit cancel, so Esc is handled here.
        try {
          if (!event || (event.key !== 'Escape' && event.key !== 'Esc')) return
          if (typeof event.preventDefault === 'function') event.preventDefault()
        } catch (error2) {
          return
        }
        if (alive.current) close()
      }

      // Two diagnostics snapshots shortly after opening (never on close).
      useEffect(function () {
        var first = null
        var settled = null
        function report(tagName, delay) {
          return setTimeout(function () {
            if (!alive.current) return
            try {
              reportClonePanelOpen(tagName, modeRef.current, sessionId, dialogRef.current)
            } catch (error2) {
              /* ignore */
            }
          }, delay)
        }
        try {
          first = report('clone-panel-open', CLONE_DIAGNOSTIC_DELAY_MS)
          settled = report('clone-panel-settled', CLONE_DIAGNOSTIC_SETTLED_MS)
        } catch (error2) {
          first = null
          settled = null
        }
        return function () {
          try {
            if (first !== null) clearTimeout(first)
          } catch (error2) {
            /* ignore */
          }
          try {
            if (settled !== null) clearTimeout(settled)
          } catch (error2) {
            /* ignore */
          }
          first = null
          settled = null
        }
      }, [])

      // The panel must not block the page: a click outside just closes it.
      useEffect(function () {
        try {
          if (typeof document === 'undefined' || !document || typeof document.addEventListener !== 'function') return undefined
        } catch (error2) {
          return undefined
        }
        function handleOutside(event) {
          var element = dialogRef.current
          if (!element) return
          var target = event && event.target ? event.target : null
          try {
            if (target && typeof element.contains === 'function' && element.contains(target)) return
          } catch (error2) {
            /* ignore */
          }
          if (alive.current) close()
        }
        // Non-modal show() does not move focus, so Esc must be caught globally.
        function handleKey(event) {
          try {
            if (!event || (event.key !== 'Escape' && event.key !== 'Esc')) return
            if (typeof event.preventDefault === 'function') event.preventDefault()
          } catch (error2) {
            return
          }
          if (alive.current) close()
        }
        document.addEventListener('pointerdown', handleOutside, true)
        document.addEventListener('keydown', handleKey, true)
        return function () {
          try {
            document.removeEventListener('pointerdown', handleOutside, true)
          } catch (error2) {
            /* ignore */
          }
          try {
            document.removeEventListener('keydown', handleKey, true)
          } catch (error2) {
            /* ignore */
          }
        }
      }, [])

      function handleDialogClose() {
        if (alive.current) close()
      }

      function close() {
        if (closedRef.current) return
        closedRef.current = true
        if (typeof props.onClose === 'function') props.onClose()
      }

      try {
        var body = []
        var panelNetworkBad = Boolean(network && (network.ok !== true || !(network.github && network.github.reachable === true)))
        body.push(
          h(
            'div',
            { className: 'gitbar-gp-net' + (panelNetworkBad ? ' gitbar-gp-net-error' : ''), key: 'net' },
            h('span', { className: 'gitbar-github-net-text' }, githubNetworkText(t, network)),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-github-net-btn',
                title: t('githubNetworkRetest'),
                'aria-label': t('githubNetworkRetest'),
                onClick: retestNetwork
              },
              t('githubNetworkRetest')
            )
          )
        )
        if (error) {
          body.push(h('div', { className: 'gitbar-gp-error', key: 'error', role: 'alert' }, error))
          // A failed preview (usually an unusable clone root) must still leave
          // a way to change that root: the preview block that normally owns
          // "修改" is not rendered when the preview itself failed.
          if (!preview) {
            body.push(
              h(
                'div',
                { className: 'gitbar-clone-row', key: 'clone-root' },
                h('span', { className: 'gitbar-clone-label' }, t('githubCloneRoot')),
                h('span', { className: 'gitbar-clone-value', title: cloneRoot }, cloneRoot || '—'),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    onClick: function () {
                      fallbackRootEdit(toText(address))
                    }
                  },
                  t('githubCloneRootChange')
                )
              ),
              rectRootEditor(t, rootEdit, rootDraft, setRootDraft, pending, setRootEdit, function () {
                saveRootValue(rootDraft, rePreviewRepo)
                setRePreviewRepo('')
              })
            )
          }
        }
        if (notice) body.push(h('div', { className: 'gitbar-gp-hint', key: 'notice', role: 'status' }, notice))

        if (statusLoading && !status) {
          body.push(h('div', { className: 'gitbar-gp-empty', key: 'loading' }, t('loading')))
        } else if (status && status.ok !== true) {
          body.push(
            h('div', { className: 'gitbar-gp-empty', key: 'status-error' }, t('error')),
            h(
              'div',
              { className: 'gitbar-gp-actions', key: 'status-retry' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn',
                  onClick: function () {
                    loadStatus()
                  }
                },
                t('refresh')
              )
            )
          )
        } else if (status) {
          if (signedIn) {
            body.push(
              h(
                'div',
                { className: 'gitbar-gp-account', key: 'account' },
                h('span', { className: 'gitbar-gp-account-name' }, toText(account && account.login) || t('github')),
                h('span', { className: 'gitbar-gp-hint' }, t('githubSignedIn'))
              ),
              h(
                'div',
                { className: 'gitbar-gp-search', key: 'search' },
                h('input', {
                  type: 'text',
                  className: 'gitbar-github-input',
                  value: repoQuery,
                  placeholder: t('githubReposPlaceholder'),
                  'aria-label': t('githubReposPlaceholder'),
                  autoComplete: 'off',
                  spellCheck: false,
                  disabled: pending === 'clone',
                  onChange: function (event) {
                    setRepoQuery(event && event.target ? event.target.value : '')
                  }
                })
              )
            )
            if (repos && repos.loading === true) {
              body.push(h('div', { className: 'gitbar-gp-empty', key: 'repos-loading' }, t('loading')))
            } else if (repos && repos.ok === false) {
              body.push(h('div', { className: 'gitbar-gp-error', key: 'repos-error' }, repos.error))
            } else if (repos && repos.ok === true) {
              var repoRows = []
              var list = repos.repos && typeof repos.repos.length === 'number' ? repos.repos : []
              for (var repoAt = 0; repoAt < list.length; repoAt += 1) {
                var entry = list[repoAt] && typeof list[repoAt] === 'object' ? list[repoAt] : {}
                var fullName = toText(entry.fullName)
                if (!fullName) continue
                repoRows.push(
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-gp-repo',
                      key: 'repo-' + fullName,
                      title: fullName,
                      onClick: function (boundName) {
                        return function () {
                          setAddress(boundName)
                          requestPreview(boundName)
                        }
                      }(fullName)
                    },
                    h('span', { className: 'gitbar-gp-repo-name' }, fullName),
                    entry.private === true ? h('span', { className: 'gitbar-gp-tag' }, t('githubPrivate')) : null,
                    toText(entry.description) ? h('span', { className: 'gitbar-gp-repo-desc' }, toText(entry.description)) : null
                  )
                )
              }
              body.push(
                repoRows.length > 0
                  ? h('div', { className: 'gitbar-gp-repos', key: 'repos' }, repoRows)
                  : h('div', { className: 'gitbar-gp-empty', key: 'repos-empty' }, t('githubCloneReposNoMatch'))
              )
            }
          } else {
            body.push(
              h(
                'div',
                { className: 'gitbar-gp-account', key: 'account' },
                h('span', { className: 'gitbar-gp-account-name' }, t('github')),
                h('span', { className: 'gitbar-gp-hint' }, t('githubClonePanelSignInHint')),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    onClick: function () {
                      setLoginOpen(function (value) {
                        return !value
                      })
                    }
                  },
                  t('githubGoSignIn')
                )
              )
            )
          }

          // Repository address input: works signed out and for any git URL.
          body.push(
            h(
              'div',
              { className: 'gitbar-gp-address', key: 'address' },
              h('span', { className: 'gitbar-gp-label' }, t('githubAddressLabel')),
              h('input', {
                type: 'text',
                className: 'gitbar-github-input',
                value: address,
                placeholder: t('githubAddressPlaceholder'),
                'aria-label': t('githubAddressLabel'),
                autoComplete: 'off',
                spellCheck: false,
                disabled: pending === 'clone' || previewPending,
                onChange: function (event) {
                  setAddress(event && event.target ? event.target.value : '')
                },
                onKeyDown: function (event) {
                  try {
                    if (!event) return
                    if (event.key !== 'Enter' && event.keyCode !== 13) return
                    if (typeof event.preventDefault === 'function') event.preventDefault()
                    requestPreview()
                  } catch (error2) {
                    /* ignore */
                  }
                }
              }),
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn gitbar-github-primary',
                  disabled: pending === 'clone' || previewPending || toText(address).trim() === '',
                  onClick: function () {
                    requestPreview()
                  }
                },
                previewPending ? t('loading') : t('githubPreviewAction')
              )
            )
          )

          if (previewPending) {
            body.push(h('div', { className: 'gitbar-gp-empty', key: 'preview-loading' }, t('loading')))
          } else if (preview) {
            body.push(
              h(
                'div',
                { className: 'gitbar-clone', key: 'preview' },
                h(
                  'div',
                  { className: 'gitbar-clone-row gitbar-gp-folder', key: 'folder' },
                  h('span', { className: 'gitbar-clone-label' }, t('githubCloneFolder')),
                  h('input', {
                    type: 'text',
                    className: 'gitbar-github-input',
                    value: folderDraft,
                    placeholder: preview.suggested || t('githubCloneFolderPlaceholder'),
                    'aria-label': t('githubCloneFolder'),
                    autoComplete: 'off',
                    spellCheck: false,
                    disabled: pending === 'clone' || dirPending,
                    onChange: function (event) {
                      onFolderChange(event && event.target ? event.target.value : '')
                    },
                    onKeyDown: function (event) {
                      try {
                        if (!event) return
                        if (event.key !== 'Enter' && event.keyCode !== 13) return
                        if (typeof event.preventDefault === 'function') event.preventDefault()
                        try {
                          if (folderTimer.current !== null) clearTimeout(folderTimer.current)
                        } catch (error2) {
                          /* ignore */
                        }
                        folderTimer.current = null
                        requestPreview(toText(preview.repo), toText(folderDraft).trim())
                      } catch (error2) {
                        /* ignore */
                      }
                    }
                  })
                ),
                h(
                  'div',
                  { className: 'gitbar-clone-row', key: 'path' },
                  h('span', { className: 'gitbar-clone-label' }, t('githubClonePreview')),
                  h('span', { className: 'gitbar-clone-value', title: preview.path }, preview.path),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      title: t('copyPath'),
                      'aria-label': t('copyPath'),
                      onClick: function () {
                        copyText(preview.path)
                      }
                    },
                    '⧉'
                  )
                ),
                preview.exists ? h('div', { className: 'gitbar-clone-error' }, t('githubCloneExists')) : null,
                h('div', { className: 'gitbar-gp-hint' }, t('githubCloneScope')),
                preview.signedIn === false ? h('div', { className: 'gitbar-gp-hint' }, t('githubCloneAnonymous')) : null,
                rectRootEditor(t, rootEdit, rootDraft, setRootDraft, pending, setRootEdit, function () {
                  saveRootValue(rootDraft, rePreviewRepo)
                  setRePreviewRepo('')
                }),
                h(
                  'div',
                  { className: 'gitbar-gp-actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-primary',
                      disabled: pending === 'clone' || dirPending || preview.exists === true,
                      onClick: function () {
                        startClone(preview.repo)
                      }
                    },
                    t('githubCloneConfirm')
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn',
                      disabled: dirPending,
                      onClick: changeDir
                    },
                    t('githubCloneChangeDir')
                  )
                )
              )
            )
          }

          if (job && toText(job.id)) {
            var jobState = toText(job.state)
            var jobPath = toText(job.path) || cloneJoinPath(cloneRoot, cloneFolderName(job.repo))
            if (jobState === 'done') {
              body.push(
                h(
                  'div',
                  { className: 'gitbar-clone', key: 'job' },
                  h(
                    'div',
                    { className: 'gitbar-clone-row' },
                    h('span', { className: 'gitbar-clone-done' }, t('githubCloneDone')),
                    h('span', { className: 'gitbar-clone-value', title: jobPath }, jobPath)
                  ),
                  h(
                    'div',
                    { className: 'gitbar-gp-actions' },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn gitbar-github-primary',
                        disabled: pending === 'open',
                        onClick: function () {
                          openWorkspace(jobPath)
                        }
                      },
                      pending === 'open' ? t('githubCreating') : t('githubCreateWorkspace')
                    )
                  )
                )
              )
            } else if (jobState === 'failed') {
              body.push(
                h(
                  'div',
                  { className: 'gitbar-clone', key: 'job' },
                  job.needsSignIn === true
                    ? h('div', { className: 'gitbar-clone-error' }, t('githubCloneNeedsSignIn'))
                    : h('div', { className: 'gitbar-clone-error' }, cloneReasonText(t, job.reason, job.detail)),
                  h(
                    'div',
                    { className: 'gitbar-gp-actions' },
                    job.needsSignIn === true
                      ? h(
                        'button',
                        {
                          type: 'button',
                          className: 'gitbar-btn gitbar-github-primary',
                          onClick: function () {
                            setLoginOpen(true)
                          }
                        },
                        t('githubGoSignIn')
                      )
                      : null,
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn',
                        disabled: previewPending,
                        onClick: function () {
                          requestPreview(toText(job.repo))
                        }
                      },
                      t('githubCloneRetry')
                    )
                  )
                )
              )
            } else {
              var rawPercent = toNumber(job.percent)
              var clonePercent = rawPercent === null ? 0 : Math.max(0, Math.min(100, rawPercent))
              body.push(
                h(
                  'div',
                  { className: 'gitbar-clone', key: 'job' },
                  h(
                    'div',
                    { className: 'gitbar-clone-row' },
                    h(
                      'span',
                      { className: 'gitbar-clone-meta' },
                      cloneStageText(t, job.stage || jobState) + (clonePercent > 0 ? ' ' + clonePercent + '%' : '…')
                    ),
                    h('span', { className: 'gitbar-spacer' }),
                    h('span', { className: 'gitbar-clone-value', title: jobPath }, jobPath)
                  ),
                  h('div', { className: 'gitbar-clone-bar' }, h('span', { className: 'gitbar-clone-fill', style: { width: clonePercent + '%' } }))
                )
              )
            }
          }

          if (loginOpen) {
            body.push(
              h(
                'div',
                { className: 'gitbar-gp-login', key: 'login' },
                h('div', { className: 'gitbar-github-hint' }, t('githubPatHint')),
                h(
                  'div',
                  { className: 'gitbar-gp-actions' },
                  h('input', {
                    type: 'password',
                    className: 'gitbar-github-input',
                    value: loginPat,
                    placeholder: 'ghp_…',
                    'aria-label': t('githubPatLabel'),
                    autoComplete: 'off',
                    spellCheck: false,
                    disabled: loginPending,
                    onChange: function (event) {
                      setLoginPat(event && event.target ? event.target.value : '')
                    }
                  }),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-primary',
                      disabled: loginPending || toText(loginPat).trim() === '',
                      onClick: loginWithPat
                    },
                    t('githubPanelSignIn')
                  )
                ),
                h('div', { className: 'gitbar-github-hint' }, t('githubPanelLoginHint'))
              )
            )
          }
        }

        var card = h(
          'div',
          {
            className: 'gitbar-gp',
            role: 'dialog',
            style: {
              display: 'flex',
              flexDirection: 'column',
              width: '100%',
              maxHeight: 'min(78vh,620px)',
              boxSizing: 'border-box',
              background: 'var(--dsw-alias-bg-overlay)',
              border: '1px solid var(--dsw-alias-border-l2)',
              borderRadius: 12,
              boxShadow: '0 12px 32px color-mix(in srgb, var(--dsw-alias-label-primary) 20%, transparent)',
              color: 'var(--dsw-alias-label-primary)',
              fontSize: '12.5px',
              lineHeight: 1.45,
              overflow: 'hidden',
              textAlign: 'left',
              position: 'relative',
              zIndex: 2147483647
            },
            'aria-label': t('githubClonePanelTitle'),
            'aria-modal': 'true',
            onMouseDown: function (event) {
              try {
                if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
              } catch (error2) {
                /* ignore */
              }
            }
          },
          h(
            'div',
            { className: 'gitbar-gp-head' },
            h('span', { className: 'gitbar-gp-title' }, t('githubClonePanelTitle')),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                title: t('close'),
                'aria-label': t('close'),
                onClick: close
              },
              '×'
            )
          ),
          h('div', { className: 'gitbar-gp-body' }, body)
        )

        modeRef.current = mode

        // Native dialog only; the overlay branch below is mutually exclusive.
        if (mode !== 'legacy') {
          return h(
            'dialog',
            {
              ref: attachDialog,
              className: 'gitbar-gp-dialog',
              style: {
                position: 'fixed',
                inset: 'auto',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%,-50%)',
                margin: 0,
                padding: 0,
                border: 0,
                background: 'transparent',
                maxWidth: 'none',
                maxHeight: 'none',
                width: 'min(520px, calc(100vw - 32px))',
                height: 'auto',
                overflow: 'visible',
                boxSizing: 'border-box',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 2147483647
              },
              'aria-label': t('githubClonePanelTitle'),
              onKeyDown: handleDialogKeyDown,
              onClose: handleDialogClose
            },
            h('style', { key: 'gitbar-dialog-css' }, CSS),
            card
          )
        }

        // Fallback for engines without show().
        return h(
          'div',
          {
            className: 'gitbar-gp-overlay',
            role: 'presentation',
            style: {
              position: 'fixed',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              zIndex: 2147483647
            },
            onMouseDown: function (event) {
              try {
                if (!event) return
                if (event.target !== event.currentTarget) return
                close()
              } catch (error2) {
                /* ignore */
              }
            }
          },
          h('style', { key: 'gitbar-dialog-css' }, CSS),
          card
        )
      } catch (error2) {
        return null
      }
    }

    /** Inline clone-root editor shown inside the confirm area. */
    function rectRootEditor(t, rootEdit, rootDraft, setRootDraft, pending, setRootEdit, onSave) {
      if (!rootEdit) return null
      return h(
        'div',
        { className: 'gitbar-gp-address' },
        h('span', { className: 'gitbar-gp-label' }, t('githubCloneRoot')),
        h('input', {
          type: 'text',
          className: 'gitbar-github-input',
          value: rootDraft,
          placeholder: '/path/to/clones',
          'aria-label': t('githubCloneRoot'),
          autoComplete: 'off',
          spellCheck: false,
          disabled: pending === 'config',
          onChange: function (event) {
            setRootDraft(event && event.target ? event.target.value : '')
          }
        }),
        h(
          'button',
          {
            type: 'button',
            className: 'gitbar-btn',
            disabled: pending === 'config',
            onClick: function () {
              setRootEdit(false)
            }
          },
          t('cancel')
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'gitbar-btn gitbar-github-primary',
            disabled: pending === 'config',
            onClick: onSave
          },
          pending === 'config' ? t('githubSaving') : t('githubSave')
        )
      )
    }

    function formatAgoText(t, timestamp, nowValue) {
      var at = toNumber(timestamp)
      if (at === null) return ''
      var delta = Math.max(0, (toNumber(nowValue) || Date.now()) - at)
      var minutes = Math.floor(delta / 60000)
      if (minutes < 1) return t('githubAgoJustNow')
      if (minutes < 60) return toText(t('githubAgoMinutes')).replace('{n}', String(minutes))
      var hours = Math.floor(minutes / 60)
      if (hours < 24) return toText(t('githubAgoHours')).replace('{n}', String(hours))
      var days = Math.floor(hours / 24)
      return toText(t('githubAgoDays')).replace('{n}', String(days))
    }

    function githubTimeText(t, value) {
      var text = toText(value)
      if (text === '') return ''
      var ms = Date.parse(text)
      return isFinite(ms) ? formatAgoText(t, ms, Date.now()) : text
    }

    function githubDurationText(startedAt, completedAt) {
      var start = Date.parse(toText(startedAt))
      var end = Date.parse(toText(completedAt))
      if (!isFinite(start) || !isFinite(end) || end < start) return ''
      var seconds = Math.round((end - start) / 1000)
      if (seconds < 60) return String(seconds) + 's'
      var minutes = Math.floor(seconds / 60)
      var rest = seconds % 60
      if (minutes < 60) return String(minutes) + 'm ' + String(rest) + 's'
      return String(Math.floor(minutes / 60)) + 'h ' + String(minutes % 60) + 'm'
    }

    function formatCountdownText(ms) {
      var total = Math.max(0, Math.floor((toNumber(ms) || 0) / 1000))
      var minutes = Math.floor(total / 60)
      var seconds = total % 60
      return String(minutes) + ':' + (seconds < 10 ? '0' : '') + String(seconds)
    }

    function GitHubSection(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var pageMode = props.pageMode === true
      var latestPushedAt = toNumber(props.latestPushedAt)
      var avatarSize = toNumber(props.avatarSize)
      if (avatarSize === null || avatarSize < 16) avatarSize = pageMode ? 40 : 24
      var panelProfile = props.profile && typeof props.profile === 'object' ? props.profile : null
      var status = props.status && props.status.ok === true ? props.status : null
      var signedIn = Boolean(status && status.signedIn === true)
      var account = status && status.account && typeof status.account === 'object' ? status.account : null
      var deviceInfo = status && status.device && typeof status.device === 'object' ? status.device : null
      var deviceReady = deviceInfo ? deviceInfo.ready !== false : true
      var deviceIsCustom = Boolean(deviceInfo && deviceInfo.custom === true)
      var savedClientId = status && status.config && typeof status.config.deviceClientId === 'string' ? status.config.deviceClientId : ''
      var shippedHint = deviceInfo && deviceReady && !deviceIsCustom
        ? h('div', { className: 'gitbar-github-hint', key: 'dev-shipped' }, t('githubDeviceShipped'))
        : null

      var expandedHook = useState(false)
      var expanded = expandedHook[0]
      var setExpanded = expandedHook[1]
      var modeHook = useState('pat')
      var mode = modeHook[0]
      var setMode = modeHook[1]
      var patHook = useState('')
      var pat = patHook[0]
      var setPat = patHook[1]
      var pendingHook = useState('')
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var errorHook = useState('')
      var error = errorHook[0]
      var setError = errorHook[1]
      var deviceHook = useState(null)
      var device = deviceHook[0]
      var setDevice = deviceHook[1]
      var deviceStateHook = useState('')
      var deviceState = deviceStateHook[0]
      var setDeviceState = deviceStateHook[1]
      var clientIdHook = useState('')
      var clientId = clientIdHook[0]
      var setClientId = clientIdHook[1]
      var clientFormHook = useState(false)
      var clientFormOpen = clientFormHook[0]
      var setClientFormOpen = clientFormHook[1]
      var cloneOpenHook = useState(false)
      var cloneOpen = cloneOpenHook[0]
      var setCloneOpen = cloneOpenHook[1]
      var configPendingHook = useState(false)
      var configPending = configPendingHook[0]
      var setConfigPending = configPendingHook[1]
      var nowHook = useState(Date.now())
      var now = nowHook[0]
      var setNow = nowHook[1]
      var patOpenHook = useState(false)
      var patOpen = patOpenHook[0]
      var setPatOpen = patOpenHook[1]
      var patVisibleHook = useState(false)
      var patVisible = patVisibleHook[0]
      var setPatVisible = patVisibleHook[1]
      var netPendingHook = useState(false)
      var netPending = netPendingHook[0]
      var setNetPending = netPendingHook[1]
      var refreshPendingHook = useState(false)
      var refreshPending = refreshPendingHook[0]
      var setRefreshPending = refreshPendingHook[1]
      var logoutConfirmHook = useState(false)
      var logoutConfirm = logoutConfirmHook[0]
      var setLogoutConfirm = logoutConfirmHook[1]
      var ghInfoHook = useState(null)
      var ghInfo = ghInfoHook[0]
      var setGhInfo = ghInfoHook[1]
      var ghPendingHook = useState(false)
      var ghPending = ghPendingHook[0]
      var setGhPending = ghPendingHook[1]
      var logoutTimer = useRef(null)
      var countdownTimer = useRef(null)
      var accountOpenHook = useState(false)
      var accountOpen = accountOpenHook[0]
      var setAccountOpen = accountOpenHook[1]
      var avatarBrokenHook = useState(false)
      var avatarBroken = avatarBrokenHook[0]
      var setAvatarBroken = avatarBrokenHook[1]
      var accountDialogRef = useRef(null)
      var alive = useRef(true)
      var requestAbort = useRef(null)
      var deviceAbort = useRef(null)
      var deviceOpenAbort = useRef(null)
      var deviceTimer = useRef(null)
      var deviceFailures = useRef(0)
      var deviceRef = useRef(null)

      useEffect(function () {
        alive.current = true
        return function () {
          alive.current = false
          try {
            if (requestAbort.current) requestAbort.current()
          } catch (error2) {
            /* ignore */
          }
          requestAbort.current = null
          try {
            if (deviceAbort.current) deviceAbort.current()
          } catch (error2) {
            /* ignore */
          }
          deviceAbort.current = null
          try {
            if (deviceOpenAbort.current) deviceOpenAbort.current()
          } catch (error2) {
            /* ignore */
          }
          deviceOpenAbort.current = null
          try {
            if (deviceTimer.current !== null) clearTimeout(deviceTimer.current)
          } catch (error2) {
            /* ignore */
          }
          deviceTimer.current = null
          deviceRef.current = null
          deviceFailures.current = 0
          try {
            if (logoutTimer.current !== null) clearTimeout(logoutTimer.current)
          } catch (error2) {
            /* ignore */
          }
          logoutTimer.current = null
          try {
            if (countdownTimer.current !== null) clearInterval(countdownTimer.current)
          } catch (error2) {
            /* ignore */
          }
          countdownTimer.current = null
          try {
            var accountNode = accountDialogRef.current
            if (accountNode && accountNode.open === true && typeof accountNode.close === 'function') accountNode.close()
          } catch (error2) {
            /* ignore */
          }
          accountDialogRef.current = null
        }
      }, [])

      // Host echoes the saved client id via config.deviceClientId.
      useEffect(function () {
        setClientId(savedClientId)
      }, [savedClientId])

      function flash(text) {
        try {
          if (typeof props.onFlash === 'function') props.onFlash(toText(text))
        } catch (error2) {
          /* ignore */
        }
      }

      function openExternal(url) {
        var href = safeHttpUrl(url)
        if (!href) return
        if (!openExternalUrl(href)) {
          notifyLinkCopy(href, t, flash)
        }
      }

      function send(url, body, done) {
        try {
          if (requestAbort.current) requestAbort.current()
        } catch (error2) {
          /* ignore */
        }
        requestAbort.current = requestJson(url, { method: 'POST', body: JSON.stringify(body || {}) }, function (result) {
          if (!alive.current) return
          requestAbort.current = null
          done(result && typeof result === 'object' ? result : {})
        })
      }

      function copyDeviceCode(code, onResult) {
        var text = toText(code)
        if (!text) {
          if (typeof onResult === 'function') onResult(false)
          return false
        }
        copyClientText(text, function (ok) {
          if (typeof onResult === 'function') onResult(ok)
        })
        return true
      }

      function openDevicePage(url) {
        var target = toText(url)
        if (!target) return
        try {
          if (deviceOpenAbort.current) deviceOpenAbort.current()
        } catch (error2) {
          /* ignore */
        }
        var fallback = function () {
          openExternalUrl(target)
        }
        try {
          deviceOpenAbort.current = requestJson(
            githubUrl('/device/open', sessionId),
            { method: 'POST', body: JSON.stringify({ url: target }) },
            function (result) {
              if (!alive.current) return
              deviceOpenAbort.current = null
              if (result && result.ok === true) return
              fallback()
            }
          )
        } catch (error2) {
          fallback()
        }
      }

      function openDeviceAgain() {
        var current = deviceRef.current
        var details = device || {}
        if (!current) return
        copyDeviceCode(details.userCode)
        openDevicePage(toText(details.verificationUriComplete) || toText(details.verificationUri))
      }

      function sendDevice(body, done) {
        try {
          if (deviceAbort.current) deviceAbort.current()
        } catch (error2) {
          /* ignore */
        }
        deviceAbort.current = requestJson(githubUrl('/device/poll', sessionId), { method: 'POST', body: JSON.stringify(body) }, function (result) {
          if (!alive.current) return
          deviceAbort.current = null
          done(result && typeof result === 'object' ? result : {})
        })
      }

      function loginErrorText(result) {
        var safe = toText(result && result.reason)
        var detail = githubDetailText(result && result.detail)
        var reason = detail || safe
        if (safe === 'bad-credentials') reason = t('githubBadCredentials')
        if (safe === 'network') reason = t('githubNetworkError')
        return toText(t('githubLoginFailed')).replace('{detail}', reason || t('error'))
      }

      function stopDevice() {
        deviceRef.current = null
        deviceFailures.current = 0
        setDevice(null)
        setDeviceState('')
        try {
          if (deviceTimer.current !== null) clearTimeout(deviceTimer.current)
        } catch (error2) {
          /* ignore */
        }
        deviceTimer.current = null
        try {
          if (deviceAbort.current) deviceAbort.current()
        } catch (error2) {
          /* ignore */
        }
        deviceAbort.current = null
      }

      function schedulePoll(overrideSeconds) {
        var current = deviceRef.current
        if (!current || !current.id) return
        try {
          if (deviceTimer.current !== null) clearTimeout(deviceTimer.current)
        } catch (error2) {
          /* ignore */
        }
        var wait = toNumber(overrideSeconds)
        if (wait === null || wait < 1) wait = toNumber(current.interval)
        if (wait === null || wait < 1) wait = 5
        deviceTimer.current = setTimeout(function () {
          deviceTimer.current = null
          var still = deviceRef.current
          if (!alive.current || !still) return
          sendDevice({ id: still.id }, function (result) {
            if (!deviceRef.current) return
            var state = toText(result.state)
            if (result.ok !== true) {
              var failedReason = toText(result.reason)
              if (failedReason === 'network') {
                deviceFailures.current += 1
                if (deviceFailures.current >= 5) {
                  stopDevice()
                  setError(t('githubDeviceNetwork'))
                  return
                }
                setError(t('githubDeviceNetwork'))
                setDeviceState('retrying')
                schedulePoll(3)
                return
              }
              stopDevice()
              if (failedReason === 'expired' || failedReason === 'unknown-flow') {
                setError(t('githubDeviceRestart'))
                return
              }
              if (failedReason === 'denied') {
                setError(t('githubDeviceDenied'))
                return
              }
              if (failedReason === 'missing-client-id') {
                setError(t('githubDeviceMissingClientId'))
                return
              }
              setError(t('githubDeviceFailed'))
              return
            }
            deviceFailures.current = 0
            if (state === 'done') {
              stopDevice()
              clearGithubPrCaches()
              setExpanded(false)
              setError('')
              setPending('')
              // Host sends the complete status with the done poll; use it directly
              // so scopes/mcp are correct immediately (no stale local assembly).
              var doneStatus = result.status && typeof result.status === 'object' && result.status.ok === true ? result.status : null
              if (doneStatus && typeof props.onStatus === 'function') {
                props.onStatus(doneStatus)
              } else if (typeof props.onReload === 'function') {
                props.onReload()
              } else if (doneStatus) {
                /* nothing else to do */
              }
              flash(t('githubSignedIn'))
              return
            }
            if (state === 'expired' || state === 'denied') {
              stopDevice()
              setError(t(state === 'expired' ? 'githubDeviceExpired' : 'githubDeviceDenied'))
              return
            }
            if (state === 'slow-down') {
              still.interval = (toNumber(still.interval) || 5) + 5
              setDeviceState('slow-down')
            } else {
              setDeviceState('pending')
            }
            schedulePoll()
          })
        }, wait * 1000)
      }

      function startDevice() {
        deviceFailures.current = 0
        setPending('device')
        setError('')
        setDeviceState('')
        // Open the verification page synchronously from the click handler so a
        // slow device-code request never delays the browser (and popup blockers
        // still see a user gesture). The code appears in the panel moments later.
        openDevicePage(GITHUB_DEVICE_PAGE)
        send(githubUrl('/device/start', sessionId), {}, function (result) {
          setPending('')
          if (result.ok !== true) {
            setError(
              toText(result.reason) === 'missing-client-id'
                ? t('githubDeviceMissingClientId')
                : toText(t('githubLoginFailed')).replace('{detail}', githubDetailText(result.detail) || toText(result.reason) || t('error'))
            )
            return
          }
          var id = toText(result.id)
          if (!id) {
            setError(t('error'))
            return
          }
          var interval = toNumber(result.interval)
          var userCode = toText(result.userCode)
          var verificationUri = toText(result.verificationUri)
          var completeUri = toText(result.verificationUriComplete)
          deviceRef.current = { id: id, interval: interval === null ? 5 : interval }
          setDevice({
            id: id,
            userCode: userCode,
            verificationUri: verificationUri,
            verificationUriComplete: completeUri,
            autoNotice: userCode ? toText(t('githubDeviceAutoOpened')).replace('{code}', userCode) : '',
            expiresAt: toNumber(result.expiresAt)
          })
          setDeviceState('pending')
          setMode('device')
          if (userCode) copyDeviceCode(userCode)
          schedulePoll()
        })
      }

      function loginWithPat() {
        var token = toText(pat).trim()
        if (!token) {
          setError(t('githubPatRequired'))
          return
        }
        setPending('login')
        setError('')
        clearGithubPrCaches()
        send(githubUrl('/login', sessionId), { token: token }, function (result) {
          setPending('')
          // One-shot token: never keep it in component state.
          setPat('')
          if (result.ok === true) {
            setExpanded(false)
            if (typeof props.onStatus === 'function') props.onStatus(result)
            else if (typeof props.onReload === 'function') props.onReload()
            flash(t('githubSignedIn'))
            return
          }
          setError(loginErrorText(result))
        })
      }

      function logout() {
        clearGithubPrCaches()
        setPending('logout')
        setError('')
        send(githubUrl('/logout', sessionId), {}, function (result) {
          setPending('')
          setExpanded(false)
          setPat('')
          stopDevice()
          if (result.ok === true && typeof props.onStatus === 'function') {
            props.onStatus({ ok: true, signedIn: false, account: null, tokenKind: null, connectedAt: null, config: status && status.config ? status.config : {} })
          } else if (typeof props.onReload === 'function') {
            props.onReload()
          }
        })
      }

      // The change-request panel reads PRs through the host's `gh`. Loading its
      // status is cheap and read-only; syncing writes this plugin's token into
      // `gh`'s own credential store, so it only runs when the user asks.
      function loadGithubCli() {
        requestJson(githubUrl('/gh', sessionId), null, function (result) {
          if (!alive.current) return
          setGhInfo(result && typeof result === 'object' ? result : null)
        })
      }

      function syncGithubCli() {
        if (ghPending) return
        setGhPending(true)
        setError('')
        send(githubUrl('/gh', sessionId), {}, function (result) {
          if (!alive.current) return
          setGhPending(false)
          if (result && result.ok === true) {
            setGhInfo(result)
            flash(t('githubGhSynced'))
            return
          }
          if (result && (result.reason === 'gh-missing' || result.reason === 'not-signed-in')) {
            setGhInfo(result)
            flash(result.reason === 'gh-missing' ? t('githubGhMissing') : t('githubGhNotSignedIn'))
            return
          }
          var detail = githubDetailText(result && result.detail)
          setError(toText(t('githubGhFailed')).replace('{detail}', detail || toText(result && result.reason) || t('error')))
          loadGithubCli()
        })
      }

      function saveClientId(forceEmpty) {
        if (configPending) return
        var value = forceEmpty === true ? '' : toText(clientId).trim()
        setConfigPending(true)
        setError('')
        send(githubUrl('/config', sessionId), { deviceClientId: value }, function (result) {
          setConfigPending(false)
          if (result.ok === true) {
            setClientId(value)
            setClientFormOpen(false)
            if (typeof props.onReload === 'function') props.onReload()
            flash(t('githubClientIdSaved'))
            return
          }
          var detail = githubDetailText(result && result.detail)
          setError(detail || t('githubSettingsFailed'))
        })
      }

      // Ask the Host what `gh` knows once a signed-in panel is shown; the answer
      // only gates the bridge button, so a failure stays silent.
      useEffect(function () {
        if (!signedIn) {
          setGhInfo(null)
          return undefined
        }
        loadGithubCli()
        return undefined
      }, [signedIn])

      // 1s tick while the device code is waiting (drives the countdown).
      useEffect(function () {
        if (!device || toNumber(device.expiresAt) === null) return undefined
        function tick() {
          setNow(Date.now())
        }
        tick()
        try {
          countdownTimer.current = setInterval(tick, 1000)
        } catch (error2) {
          countdownTimer.current = null
        }
        return function () {
          try {
            if (countdownTimer.current !== null) clearInterval(countdownTimer.current)
          } catch (error2) {
            /* ignore */
          }
          countdownTimer.current = null
        }
      }, [device && device.id, device && device.expiresAt])

      useEffect(function () {
        if (!accountOpen) return undefined
        function handleOutside(event) {
          var element = accountDialogRef.current
          if (!element) return
          var target = event && event.target ? event.target : null
          try {
            if (target && typeof element.contains === 'function' && element.contains(target)) return
          } catch (error2) {
            /* ignore */
          }
          closeAccountDialog()
        }
        function handleKey(event) {
          try {
            if (!event || (event.key !== 'Escape' && event.key !== 'Esc')) return
            if (typeof event.preventDefault === 'function') event.preventDefault()
          } catch (error2) {
            return
          }
          closeAccountDialog()
        }
        try {
          if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
            document.addEventListener('pointerdown', handleOutside, true)
            document.addEventListener('keydown', handleKey, true)
          }
        } catch (error2) {
          /* ignore */
        }
        return function () {
          try {
            document.removeEventListener('pointerdown', handleOutside, true)
          } catch (error2) {
            /* ignore */
          }
          try {
            document.removeEventListener('keydown', handleKey, true)
          } catch (error2) {
            /* ignore */
          }
        }
      }, [accountOpen])

      function cancelLogoutConfirm() {
        try {
          if (logoutTimer.current !== null) clearTimeout(logoutTimer.current)
        } catch (error2) {
          /* ignore */
        }
        logoutTimer.current = null
        setLogoutConfirm(false)
      }

      function closeAccountDialog() {
        var element = accountDialogRef.current
        if (element && element.open === true) {
          try {
            element.close()
          } catch (error2) {
            /* ignore */
          }
        }
        setAccountOpen(false)
      }

      function attachAccountDialog(node) {
        accountDialogRef.current = node
        if (!node) return
        if (typeof node.show !== 'function') return
        if (node.open !== true) {
          try {
            node.show()
          } catch (error2) {
            setAccountOpen(false)
          }
        }
      }

      function openAccountDialog() {
        setExpanded(true)
        setAccountOpen(true)
      }

      function handleCompactKeyDown(event) {
        try {
          if (!event) return
          if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar' && event.keyCode !== 13 && event.keyCode !== 32) return
          if (typeof event.preventDefault === 'function') event.preventDefault()
        } catch (error2) {
          return
        }
        openAccountDialog()
      }

      function handleAccountDialogKeyDown(event) {
        try {
          if (!event || (event.key !== 'Escape' && event.key !== 'Esc')) return
          if (typeof event.preventDefault === 'function') event.preventDefault()
        } catch (error2) {
          return
        }
        closeAccountDialog()
      }

      function armLogoutConfirm() {
        setLogoutConfirm(true)
        try {
          if (logoutTimer.current !== null) clearTimeout(logoutTimer.current)
        } catch (error2) {
          /* ignore */
        }
        logoutTimer.current = setTimeout(function () {
          logoutTimer.current = null
          if (alive.current) setLogoutConfirm(false)
        }, 3000)
      }

      try {
        var scopes = []
        try {
          var rawScopes = status && status.scopes !== undefined && status.scopes !== null ? status.scopes : null
          if (Array.isArray(rawScopes)) {
            scopes = rawScopes.map(function (entry) {
              return toText(entry)
            })
          } else if (typeof rawScopes === 'string') {
            scopes = rawScopes.split(/[\s,]+/).filter(function (entry) {
              return entry !== ''
            })
          }
        } catch (error3) {
          scopes = []
        }
        var hasWorkflowScope = scopes.indexOf('workflow') >= 0
        var tokenKind = toText(status && status.tokenKind)
        var connectedAt = toNumber(status && status.connectedAt)
        var mcpConfigured = Boolean(status && status.mcp && status.mcp.configured === true)
        var nowMs = toNumber(now) || Date.now()
        var agoText = formatAgoText(t, connectedAt, nowMs)
        var loginName = signedIn && account ? toText(account.login) : ''
        var loginRealName = signedIn && account ? toText(account.name) : ''
        var avatarText = signedIn && account ? (toText(account.login).slice(0, 1) || 'G').toUpperCase() : 'GH'
        var avatarUrl = signedIn && account ? toText(account.avatarUrl) : ''

        var caret = h(
          'button',
          {
            type: 'button',
            className: 'gitbar-github-caret',
            title: expanded ? t('close') : t('githubSignIn'),
            'aria-label': expanded ? t('close') : t('githubSignIn'),
            'aria-expanded': expanded ? 'true' : 'false',
            onClick: function () {
              setExpanded(function (value) {
                return !value
              })
              setError('')
            }
          },
          expanded ? '▾' : '▸'
        )

        var badge = h(
          'span',
          {
            className: 'gitbar-github-badge' + (signedIn ? ' gitbar-github-badge-ok' : '') + (status ? '' : ' gitbar-github-badge-muted'),
            key: 'badge'
          },
          h('span', { className: 'gitbar-github-badge-dot', 'aria-hidden': 'true' }),
          signedIn ? t('githubBadgeConnected') : status ? t('githubBadgeSignedOut') : t('githubLoadingStatusShort')
        )

        var rows = [
          h(
            'div',
            { className: 'gitbar-github-head' + (pageMode ? ' gitbar-github-head-page' : ''), key: 'head' },
            h(
              'span',
              { className: 'gitbar-github-head-titles' },
              h('span', { className: 'gitbar-github-title' }, t('github')),
              pageMode ? h('span', { className: 'gitbar-github-subtitle' }, t('githubPanelSubtitle')) : null
            ),
            badge,
            h('span', { className: 'gitbar-spacer' }),
            signedIn || pageMode ? null : caret
          )
        ]

        var network = props.network && typeof props.network === 'object' ? props.network : null
        var networkBad = Boolean(network && (network.ok !== true || !(network.github && network.github.reachable === true)))
        var netRow = h(
          'div',
          { className: 'gitbar-github-net', key: 'net' },
          h(
            'span',
            { className: 'gitbar-github-net-text' + (networkBad ? ' gitbar-github-net-error' : '') },
            githubNetworkText(t, network)
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-github-net-btn',
              title: t('githubNetworkRetest'),
              'aria-label': t('githubNetworkRetest'),
              disabled: netPending,
              onClick: function () {
                if (netPending) return
                setNetPending(true)
                var finished = false
                function finish(result) {
                  if (finished || !alive.current) return
                  finished = true
                  setNetPending(false)
                  flash(githubRetestText(t, result))
                }
                try {
                  if (typeof props.onNetworkReload === 'function') props.onNetworkReload(finish)
                  else finish(null)
                } catch (error3) {
                  finish(null)
                }
              }
            },
            netPending ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
            netPending ? t('githubRetestPending') : t('githubNetworkRetest')
          )
        )
        if (!signedIn) rows.push(netRow)
        var accountBody = null
        if (signedIn && !pageMode) {
          rows.push(
            h(
              'div',
              { className: 'gitbar-github-compact-row', key: 'compact' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-github-compact' + (hasWorkflowScope ? '' : ' gitbar-github-compact-warn'),
                  title: t('githubAccountOpen'),
                  'aria-label': t('githubAccountOpen'),
                  'aria-expanded': accountOpen ? 'true' : 'false',
                  onClick: openAccountDialog,
                  onKeyDown: handleCompactKeyDown
                },
                h(
                  'span',
                  { className: 'gitbar-github-avatar gitbar-github-avatar-24', 'aria-hidden': 'true' },
                  avatarUrl && !avatarBroken ? h('img', { src: avatarUrl, alt: '', loading: 'lazy', onError: function () { setAvatarBroken(true) } }) : avatarText
                ),
                h('span', { className: 'gitbar-github-account-dot' + (hasWorkflowScope ? '' : ' gitbar-github-account-dot-warn'), 'aria-hidden': 'true' }),
                h('span', { className: 'gitbar-github-compact-chevron', 'aria-hidden': 'true' }, '▸')
              )
            )
          )
        }

        if (expanded || pageMode) {
          var content = []
          if (error) {
            content.push(h('div', { className: 'gitbar-github-error', key: 'error', role: 'alert' }, error))
          }
          // Fallback entry when conversation.hero.options is unavailable.
          if (props.cloneEntry === true && typeof props.onOpenClonePanel === 'function') {
            content.push(
              h(
                'div',
                { className: 'gitbar-github-actions', key: 'clone-entry' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    onClick: function () {
                      setExpanded(false)
                      setCloneOpen(true)
                      try {
                        if (typeof props.onOpenClonePanel === 'function') props.onOpenClonePanel()
                      } catch (error3) {
                        /* ignore */
                      }
                    }
                  },
                  t('githubCloneEntry')
                )
              )
            )
          }

          if (!status) {
            content.push(
              h('div', { className: 'gitbar-github-skeleton', key: 'loading' },
                h('span', { className: 'gitbar-github-skeleton-dot', 'aria-hidden': 'true' }),
                t('githubLoadingStatus')
              )
            )
          } else if (!signedIn) {
            // 1. primary CTA: browser sign-in
            content.push(
              h(
                'div',
                { className: 'gitbar-github-cta', key: 'cta' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-primary gitbar-github-cta-btn',
                    disabled: pending === 'device' || !deviceReady,
                    onClick: startDevice
                  },
                  pending === 'device' ? t('loading') : t('githubUseBrowser')
                ),
                h('div', { className: 'gitbar-github-hint' }, t('githubSignInBrowserHint')),
                pageMode ? h('div', { className: 'gitbar-github-hint' }, t('githubPanelSignedOutHint')) : null
              )
            )
            if (!deviceReady) {
              content.push(h('div', { className: 'gitbar-github-hint', key: 'dev-off' }, t('githubDeviceUnavailable')))
            }
            shippedHint && deviceReady ? content.push(shippedHint) : null

            // 2. device flow steps
            if (device) {
              var expiresMs = toNumber(device.expiresAt)
              var remainingMs = expiresMs === null ? null : Math.max(0, expiresMs - nowMs)
              var remainingText = remainingMs === null ? '' : formatCountdownText(remainingMs)
              content.push(
                h(
                  'div',
                  { className: 'gitbar-github-steps', key: 'device' },
                  h(
                    'div',
                    { className: 'gitbar-github-step gitbar-github-step-on', key: 's1' },
                    h('span', { className: 'gitbar-github-step-index' }, '1'),
                    h(
                      'div',
                      { className: 'gitbar-github-step-body' },
                      h('div', { className: 'gitbar-github-step-title' }, t('githubStepOpened')),
                      device.autoNotice ? h('div', { className: 'gitbar-github-hint' }, device.autoNotice) : null,
                      device.verificationUri
                        ? h(
                          'div',
                          { className: 'gitbar-github-actions' },
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'gitbar-btn gitbar-github-btn',
                              onClick: openDeviceAgain
                            },
                            t('githubDeviceReopen')
                          ),
                          h(
                            'a',
                            {
                              className: 'gitbar-github-link',
                              href: device.verificationUri,
                              target: '_blank',
                              rel: 'noreferrer noopener',
                              title: device.verificationUri
                            },
                            device.verificationUri
                          )
                        )
                        : h(
                          'div',
                          { className: 'gitbar-github-actions' },
                          h(
                            'button',
                            { type: 'button', className: 'gitbar-btn gitbar-github-btn', onClick: openDeviceAgain },
                            t('githubDeviceReopen')
                          )
                        )
                    )
                  ),
                  h(
                    'div',
                    { className: 'gitbar-github-step gitbar-github-step-on', key: 's2' },
                    h('span', { className: 'gitbar-github-step-index' }, '2'),
                    h(
                      'div',
                      { className: 'gitbar-github-step-body' },
                      h('div', { className: 'gitbar-github-step-title' }, t('githubStepCode')),
                      h(
                        'div',
                        { className: 'gitbar-github-code-row' },
                        h('code', { className: 'gitbar-github-code-big', title: device.userCode }, device.userCode),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'gitbar-btn gitbar-github-btn',
                            title: t('copy'),
                            'aria-label': t('copy'),
                            onClick: function () {
                              copyDeviceCode(device.userCode, function (ok) {
                                flash(t(ok ? 'githubCodeCopied' : 'copyFailed'))
                              })
                            }
                          },
                          '⧉'
                        )
                      ),
                      h('div', { className: 'gitbar-github-hint' }, t('githubCodeCopied'))
                    )
                  ),
                  h(
                    'div',
                    { className: 'gitbar-github-step gitbar-github-step-on gitbar-github-step-wait', key: 's3' },
                    h('span', { className: 'gitbar-github-step-index' }, '3'),
                    h(
                      'div',
                      { className: 'gitbar-github-step-body' },
                      h(
                        'div',
                        { className: 'gitbar-github-step-title' },
                        h('span', { className: 'gitbar-github-pulse', 'aria-hidden': 'true' }),
                        t('githubWaitingAuth')
                      ),
                      remainingText
                        ? h(
                          'div',
                          { className: 'gitbar-github-hint' },
                          toText(t('githubCodeExpires')).replace('{time}', remainingText)
                        )
                        : null
                    )
                  ),
                  h(
                    'div',
                    { className: 'gitbar-github-actions gitbar-github-actions-end' },
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn',
                        onClick: function () {
                          stopDevice()
                          setError('')
                        }
                      },
                      t('cancel')
                    )
                  )
                )
              )
            }

            // 3. secondary: PAT
            content.push(h('div', { className: 'gitbar-github-sep', key: 'sep-pat' }))
            content.push(
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-github-disclosure',
                  key: 'pat-toggle',
                  'aria-expanded': patOpen ? 'true' : 'false',
                  onClick: function () {
                    setPatOpen(function (value) {
                      return !value
                    })
                  }
                },
                patOpen ? '▾' : '▸',
                t('githubPatSecondary')
              )
            )
            if (patOpen) {
              content.push(
                h('div', { className: 'gitbar-github-hint', key: 'pat-hint' }, t('githubPatHint')),
                h(
                  'div',
                  { className: 'gitbar-github-actions', key: 'pat-row' },
                  h('input', {
                    type: patVisible ? 'text' : 'password',
                    className: 'gitbar-github-input',
                    value: pat,
                    placeholder: 'ghp_…',
                    'aria-label': t('githubPatLabel'),
                    autoComplete: 'off',
                    spellCheck: false,
                    disabled: pending === 'login',
                    onChange: function (event) {
                      setPat(event && event.target ? event.target.value : '')
                    },
                    onKeyDown: function (event) {
                      try {
                        if (!event) return
                        if (event.key !== 'Enter' && event.keyCode !== 13) return
                        if (typeof event.preventDefault === 'function') event.preventDefault()
                        loginWithPat()
                      } catch (error3) {
                        /* ignore */
                      }
                    }
                  }),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      title: t('githubPatReveal'),
                      'aria-label': t('githubPatReveal'),
                      onClick: function () {
                        setPatVisible(function (value) {
                          return !value
                        })
                      }
                    },
                    patVisible ? '🙈' : '👁'
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-primary',
                      disabled: pending === 'login' || toText(pat).trim() === '',
                      onClick: loginWithPat
                    },
                    t('githubPatSignIn')
                  )
                ),
                h('div', { className: 'gitbar-github-hint', key: 'pat-scope' }, t('githubPatScopeHint'))
              )
            }

            // 4. advanced: custom OAuth client id
            content.push(
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-github-disclosure',
                  key: 'adv-toggle',
                  'aria-expanded': clientFormOpen ? 'true' : 'false',
                  onClick: function () {
                    setClientFormOpen(function (value) {
                      return !value
                    })
                  }
                },
                clientFormOpen ? '▾' : '▸',
                t('githubAdvanced')
              )
            )
            if (clientFormOpen) {
              content.push(
                h(
                  'div',
                  { className: 'gitbar-github-actions', key: 'dev-client' },
                  h('input', {
                    type: 'text',
                    className: 'gitbar-github-input',
                    value: clientId,
                    placeholder: t('githubClientIdPlaceholder'),
                    'aria-label': t('githubClientIdLabel'),
                    autoComplete: 'off',
                    spellCheck: false,
                    disabled: configPending,
                    onChange: function (event) {
                      setClientId(event && event.target ? event.target.value : '')
                    }
                  }),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      disabled: configPending,
                      onClick: function () {
                        saveClientId(false)
                      }
                    },
                    configPending ? t('githubSaving') : t('githubSave')
                  )
                ),
                deviceIsCustom
                  ? h(
                    'div',
                    { className: 'gitbar-github-hint', key: 'dev-custom-active' },
                    h('span', null, t('githubClientIdActive')),
                    h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn gitbar-github-btn',
                        disabled: configPending,
                        onClick: function () {
                          saveClientId(true)
                        }
                      },
                      t('githubClientIdReset')
                    )
                  )
                  : null,
                h('div', { className: 'gitbar-github-hint', key: 'dev-client-hint' }, t('githubClientIdHint'))
              )
            }
          } else {
            var accountStats = null
            if (pageMode && panelProfile) {
              var compactStats = [
                ['githubStatFollowers', panelProfile.followers],
                ['githubStatFollowing', panelProfile.following],
                ['githubStatPublicRepos', panelProfile.publicRepos],
                ['githubStatPrivateRepos', panelProfile.privateRepos],
                ['githubStatGists', panelProfile.publicGists]
              ]
              accountStats = h('div', { className: 'gitbar-github-stats-inline', key: 'stats-inline' }, compactStats.map(function (pair) {
                var count = toNumber(pair[1])
                var display = String(count === null ? 0 : count)
                return h('span', { className: 'gitbar-github-stat-inline', key: 'stat-inline-' + pair[0] }, display + ' ' + toText(t(pair[0])))
              }))
            }
            content.push(
              h(
                'div',
                { className: 'gitbar-github-account', key: 'account' },
                h(
                  'span',
                  { className: 'gitbar-github-avatar', style: { width: avatarSize, height: avatarSize, fontSize: Math.max(10, Math.round(avatarSize * 0.4)) }, 'aria-hidden': 'true' },
                  avatarUrl ? h('img', { src: avatarUrl, alt: '', loading: 'lazy' }) : avatarText
                ),
                h('span', { className: 'gitbar-github-name' }, loginName || t('github')),
                loginRealName && loginRealName !== loginName
                  ? h('span', { className: 'gitbar-github-meta', title: loginRealName }, loginRealName)
                  : null,
                pageMode && toText(panelProfile && panelProfile.bio)
                  ? h('span', { className: 'gitbar-github-bio-inline', title: toText(panelProfile.bio) }, toText(panelProfile.bio))
                  : null,
                h('span', { className: 'gitbar-spacer' }),
                pageMode && accountStats ? accountStats : null,
                h(
                  'span',
                  { className: 'gitbar-github-badge gitbar-github-badge-ok' },
                  h('span', { className: 'gitbar-github-badge-dot', 'aria-hidden': 'true' }),
                  t('githubBadgeConnected')
                )
              )
            )

            if (pageMode && panelProfile) {
              var profileLines = []
              // One compact details row: company · location · blog · twitter · joined · latest push.
              var detailBits = []
              if (toText(panelProfile.company)) detailBits.push(h('span', { className: 'gitbar-github-detail', key: 'company' }, toText(panelProfile.company)))
              if (toText(panelProfile.location)) detailBits.push(h('span', { className: 'gitbar-github-detail', key: 'location' }, toText(panelProfile.location)))
              var blog = toText(panelProfile.blog)
              if (blog) {
                detailBits.push(h('button', { type: 'button', className: 'gitbar-github-link-btn', key: 'blog', title: blog, onClick: function () { openExternal(blog) } }, blog))
              }
              var twitter = toText(panelProfile.twitter)
              if (twitter) {
                var twitterHandle = twitter.charAt(0) === '@' ? twitter : '@' + twitter
                detailBits.push(h('button', { type: 'button', className: 'gitbar-github-link-btn', key: 'twitter', title: twitterHandle, onClick: function () { openExternal('https://twitter.com/' + twitter.replace(/^@/, '')) } }, twitterHandle))
              }
              var createdAt = toText(panelProfile.createdAt)
              if (createdAt) {
                var joined = ''
                try {
                  var joinedDate = new Date(createdAt)
                  if (!isNaN(joinedDate.getTime())) joined = joinedDate.getFullYear() + '-' + ('0' + (joinedDate.getMonth() + 1)).slice(-2)
                } catch (error3) {
                  joined = ''
                }
                if (joined) detailBits.push(h('span', { className: 'gitbar-github-detail', key: 'joined' }, toText(t('githubJoinedAt')).replace('{when}', joined)))
              }
              if (latestPushedAt !== null) {
                detailBits.push(h('span', { className: 'gitbar-github-detail', key: 'latest-push' }, toText(t('githubLatestPush')).replace('{when}', formatAgoText(t, latestPushedAt, Date.now()))))
              }
              if (detailBits.length) profileLines.push(h('div', { className: 'gitbar-github-profile-details', key: 'details' }, detailBits))
              // Organisations: always visible, with scope-aware states.
              var orgs = Array.isArray(panelProfile.orgs) ? panelProfile.orgs : []
              var canReadOrgs = panelProfile.canReadOrgs === true
              var orgChildren = []
              if (orgs.length > 0) {
                var orgRows = orgs.slice(0, 8).map(function (org, orgIndex) {
                  return h(GithubOrgItem, {
                    key: 'org-' + orgIndex + '-' + toText(org),
                    login: toText(org),
                    onOpen: function (login) {
                      openExternal('https://github.com/' + login)
                    }
                  })
                })
                if (orgs.length > 8) orgRows.push(h('span', { className: 'gitbar-github-profile-org', key: 'org-more' }, '+' + String(orgs.length - 8)))
                orgChildren.push(h('div', { className: 'gitbar-github-orgs-list', key: 'orgs-list' }, orgRows))
              } else {
                orgChildren.push(h('div', { className: 'gitbar-github-hint', key: 'orgs-empty' }, t('githubOrgsEmpty')))
              }
              profileLines.push(
                h('div', { className: 'gitbar-github-profile-orgs', key: 'orgs-row' },
                  h('span', { className: 'gitbar-github-meta-label' }, t('githubOrgsTitle')),
                  h('div', { className: 'gitbar-github-orgs-list' }, orgChildren)
                )
              )
              if (panelProfile.hireable === true) {
                profileLines.push(h('div', { className: 'gitbar-github-profile-hireable', key: 'hireable' }, h('span', { className: 'gitbar-github-chip gitbar-github-chip-ok' }, t('githubHireable'))))
              }
              if (profileLines.length) content.push(h('div', { className: 'gitbar-github-profile', key: 'profile' }, profileLines))
            }

            var meta = []
            meta.push(
              h(
                'div',
                { className: 'gitbar-github-meta-item', key: 'kind' },
                h('div', { className: 'gitbar-github-meta-label' }, t('githubMetaTokenKind')),
                h('div', { className: 'gitbar-github-meta-value' }, tokenKind === 'device' ? t('githubTokenKindDevice') : t('githubTokenKindPAT'))
              )
            )
            meta.push(
              h(
                'div',
                { className: 'gitbar-github-meta-item', key: 'since' },
                h('div', { className: 'gitbar-github-meta-label' }, t('githubMetaSignedIn')),
                h(
                  'div',
                  { className: 'gitbar-github-meta-value', title: agoText ? toText(t('githubSignedInAgo')).replace('{when}', agoText) : '' },
                  agoText || '-'
                )
              )
            )
            meta.push(
              h(
                'div',
                { className: 'gitbar-github-meta-item gitbar-github-meta-wide', key: 'scopes' },
                h('div', { className: 'gitbar-github-meta-label' }, t('githubScopesTitle')),
                h(
                  'div',
                  { className: 'gitbar-github-chips' },
                  h('span', { className: 'gitbar-github-chip' }, 'repo'),
                  h('span', { className: 'gitbar-github-chip' }, 'read:user'),
                  hasWorkflowScope
                    ? h('span', { className: 'gitbar-github-chip' }, 'workflow')
                    : h('span', { className: 'gitbar-github-chip gitbar-github-chip-error', title: t('githubWorkflowWarn') }, t('githubScopeMissingWorkflow'))
                )
              )
            )
            // MCP is optional and needs a process environment variable at startup,
            // so the row only appears when the server is actually configured.
            if (mcpConfigured) {
              meta.push(
                h(
                  'div',
                  { className: 'gitbar-github-meta-item', key: 'mcp' },
                  h('div', { className: 'gitbar-github-meta-label' }, 'MCP'),
                  h('div', { className: 'gitbar-github-meta-value' }, t('githubMcpOn'))
                )
              )
            }
            content.push(h('div', { className: 'gitbar-github-meta-grid', key: 'meta' }, meta))

            // GitHub CLI bridge: the change-request panel signs in through `gh`,
            // not through this plugin, so one click copies this grant over.
            var ghRow = null
            if (signedIn) {
              var ghKnown = ghInfo && typeof ghInfo === 'object'
              var ghAvailable = Boolean(ghKnown && ghInfo.available === true)
              var ghSignedIn = Boolean(ghKnown && ghInfo.signedIn === true)
              var ghLogin = toText(ghKnown && ghInfo.login)
              var ghStateText = !ghKnown
                ? ''
                : !ghAvailable
                  ? t('githubGhMissing')
                  : ghSignedIn
                    ? toText(t('githubGhReady')).replace('{login}', ghLogin || 'gh')
                    : t('githubGhNotSignedIn')
              ghRow = h(
                'div',
                { className: 'gitbar-github-gh', key: 'gh' },
                h(
                  'div',
                  { className: 'gitbar-github-gh-line' },
                  h('span', { className: 'gitbar-github-gh-label' }, t('githubGhTitle')),
                  h(
                    'span',
                    {
                      className: 'gitbar-github-gh-state' + (ghSignedIn ? ' gitbar-github-gh-state-ok' : ''),
                      title: ghKnown && toText(ghInfo.path) ? toText(ghInfo.path) : ''
                    },
                    ghStateText || '…'
                  ),
                  h('span', { className: 'gitbar-spacer' }),
                  ghAvailable || !ghKnown
                    ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn gitbar-github-btn',
                        disabled: ghPending || !ghAvailable,
                        onClick: syncGithubCli
                      },
                      ghPending ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                      ghPending ? t('githubGhSyncing') : t('githubGhSync')
                    )
                    : null
                ),
                h(
                  'div',
                  { className: 'gitbar-github-hint' },
                  !ghKnown ? '' : !ghAvailable ? t('githubGhMissingHint') : t('githubGhHint')
                )
              )
              content.push(ghRow)
            }

            if (!hasWorkflowScope) {
              content.push(
                h(
                  'div',
                  { className: 'gitbar-github-warn', key: 'wf-warn', role: 'status' },
                  h('span', { className: 'gitbar-github-warn-text' }, t('githubWorkflowWarn')),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-primary',
                      disabled: pending === 'device' || !deviceReady,
                      onClick: startDevice
                    },
                    t('githubRelogin')
                  )
                )
              )
            }

            content.push(h('div', { className: 'gitbar-github-sep', key: 'sep-actions' }))
            if (logoutConfirm) {
              content.push(
                h(
                  'div',
                  { className: 'gitbar-github-actions gitbar-github-actions-end', key: 'logout-confirm' },
                  h('span', { className: 'gitbar-github-danger-text' }, t('githubLogoutConfirm')),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn',
                      onClick: function () {
                        cancelLogoutConfirm()
                      }
                    },
                    t('cancel')
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-danger',
                      disabled: pending === 'logout',
                      onClick: function () {
                        cancelLogoutConfirm()
                        logout()
                      }
                    },
                    t('githubConfirmExit')
                  )
                )
              )
            } else {
              content.push(
                h(
                  'div',
                  { className: 'gitbar-github-actions gitbar-github-actions-end', key: 'actions' },
                  typeof props.onOpenFullPanel === 'function'
                    ? h(
                      'button',
                      {
                        type: 'button',
                        className: 'gitbar-btn gitbar-github-btn',
                        onClick: function () {
                          try {
                            props.onOpenFullPanel()
                          } catch (error3) {
                            /* ignore */
                          }
                        }
                      },
                      t('githubPanelOpenFull')
                    )
                    : null,
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      disabled: pending !== '' || refreshPending,
                      onClick: function () {
                        if (refreshPending) return
                        setRefreshPending(true)
                        var finished = false
                        function finish() {
                          if (finished || !alive.current) return
                          finished = true
                          setRefreshPending(false)
                          flash(t('githubRefreshed'))
                        }
                        try {
                          if (typeof props.onReload === 'function') props.onReload(finish)
                          else finish()
                        } catch (error3) {
                          finish()
                        }
                      }
                    },
                    refreshPending ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null,
                    refreshPending ? t('githubRefreshPending') : t('githubRefresh')
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-btn',
                      disabled: pending === 'device' || !deviceReady,
                      onClick: startDevice
                    },
                    t('githubRelogin')
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-danger',
                      disabled: pending === 'logout',
                      onClick: armLogoutConfirm
                    },
                    t('githubSignOut')
                  )
                )
              )
            }
          }

          if (signedIn) {
            content.unshift(netRow)
            if (pageMode) rows.push(h('div', { className: 'gitbar-github-panel', key: 'panel' }, content))
            else accountBody = content
          } else {
            rows.push(h('div', { className: 'gitbar-github-panel', key: 'panel' }, content))
          }
        }

        if (!pageMode && signedIn && accountOpen && accountBody) {
          rows.push(
            h(
              'dialog',
              {
                ref: attachAccountDialog,
                className: 'gitbar-gp-dialog',
                'aria-label': t('githubAccountPanelTitle'),
                onKeyDown: handleAccountDialogKeyDown,
                style: {
                  position: 'fixed',
                  inset: 'auto',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%,-50%)',
                  margin: 0,
                  padding: 0,
                  border: 0,
                  background: 'transparent',
                  maxWidth: 'none',
                  maxHeight: 'none',
                  width: 'min(520px, calc(100vw - 32px))',
                  height: 'auto',
                  overflow: 'visible',
                  boxSizing: 'border-box',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 2147483647
                }
              },
              h('style', { key: 'gitbar-account-css' }, CSS),
              h(
                'div',
                { className: 'gitbar-gp gitbar-github-account-panel', role: 'dialog', 'aria-modal': 'true' },
                h(
                  'div',
                  { className: 'gitbar-gp-head' },
                  h('span', { className: 'gitbar-gp-title' }, t('githubAccountPanelTitle')),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn',
                      title: t('close'),
                      'aria-label': t('close'),
                      onClick: closeAccountDialog
                    },
                    '×'
                  )
                ),
                h('div', { className: 'gitbar-gp-body' }, accountBody)
              )
            )
          )
        }

        if (cloneOpen) {
          rows.push(h('style', { key: 'gitbar-dialog-style' }, CSS))
          rows.push(
            h(GithubClonePanel, {
              key: 'clone-panel',
              t: t,
              sessionId: sessionId || lastCapsuleSessionId,
              onClose: function () {
                setCloneOpen(false)
                try {
                  closeGithubClonePanel()
                } catch (error3) {
                  /* ignore */
                }
              }
            })
          )
        }
        return h('div', { className: 'gitbar-github' }, rows)
      } catch (error2) {
        return null
      }
    }

    function CommitPanel(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var detached = props.detached === true

      var countsAll = toNumber(props.countsAll)
      if (countsAll === null) countsAll = 0
      var countsStaged = toNumber(props.countsStaged)
      if (countsStaged === null) countsStaged = 0
      var ahead = toNumber(props.ahead)
      if (ahead === null) ahead = 0
      var upstream = toText(props.upstream)
      var stagedOnlyHook = useState(false)
      var stagedOnly = stagedOnlyHook[0]
      var setStagedOnly = stagedOnlyHook[1]
      var canCommit = stagedOnly ? countsStaged > 0 : countsAll > 0
      var canPush = countsAll > 0 || ahead > 0 || upstream === ''

      var messageHook = useState('')
      var message = messageHook[0]
      var setMessage = messageHook[1]
      var branchHook = useState(defaultWipBranch())
      var branch = branchHook[0]
      var setBranch = branchHook[1]
      var userHook = useState('git')
      var username = userHook[0]
      var setUsername = userHook[1]
      var passwordHook = useState('')
      var password = passwordHook[0]
      var setPassword = passwordHook[1]
      var phaseHook = useState('form')
      var phase = phaseHook[0]
      var setPhase = phaseHook[1]
      var committedHook = useState(null)
      var committed = committedHook[0]
      var setCommitted = committedHook[1]
      var statusHook = useState(null)
      var status = statusHook[0]
      var setStatus = statusHook[1]
      var pendingHook = useState('')
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var alive = useRef(true)
      var commitAbort = useRef(null)
      var pushAbort = useRef(null)
      var pushFailureHook = useState(false)
      var pushFailure = pushFailureHook[0]
      var setPushFailure = pushFailureHook[1]
      var pushBlockedHook = useState(false)
      var pushBlocked = pushBlockedHook[0]
      var setPushBlocked = pushBlockedHook[1]
      var followTagsHook = useState(false)
      var followTags = followTagsHook[0]
      var setFollowTags = followTagsHook[1]
      var forceHook = useState(false)
      var forceWithLease = forceHook[0]
      var setForceWithLease = forceHook[1]
      var forceConfirmedHook = useState(false)
      var forceConfirmed = forceConfirmedHook[0]
      var setForceConfirmed = forceConfirmedHook[1]
      var undoHook = useState(false)
      var undoConfirm = undoHook[0]
      var setUndoConfirm = undoHook[1]
      var undoPendingHook = useState(false)
      var undoPending = undoPendingHook[0]
      var setUndoPending = undoPendingHook[1]
      var undoAbort = useRef(null)

      useEffect(function () {
        alive.current = true
        return function () {
          alive.current = false
          try {
            if (commitAbort.current) commitAbort.current()
          } catch (error) {
            /* ignore */
          }
          commitAbort.current = null
          try {
            if (pushAbort.current) pushAbort.current()
          } catch (error) {
            /* ignore */
          }
          pushAbort.current = null
          try {
            if (undoAbort.current) undoAbort.current()
          } catch (error) {
            /* ignore */
          }
          undoAbort.current = null
          // One-shot credentials never outlive the panel.
          try {
            setPassword('')
          } catch (error) {
            /* ignore */
          }
        }
      }, [])

      // Esc dismisses the undo confirm before closing the sheet.
      useEffect(function () {
        if (!undoConfirm) return undefined
        var dismiss = function () {
          setUndoConfirm(false)
        }
        setActiveConfirmDismiss(dismiss)
        return function () {
          clearActiveConfirmDismiss(dismiss)
        }
      }, [undoConfirm])

      function lastCommitInfo() {
        var safe = props.lastCommit && typeof props.lastCommit === 'object' ? props.lastCommit : {}
        var short = toText(safe.hash) || toText(safe.short) || (toText(safe.full) || '').slice(0, 7)
        var subject = toText(safe.subject)
        if (subject.length > 48) subject = subject.slice(0, 48) + '…'
        return { short: short, subject: subject }
      }

      function undoLastCommit() {
        if (undoPending) return
        setUndoPending(true)
        setStatus(null)
        try {
          if (undoAbort.current) undoAbort.current()
        } catch (error) {
          /* ignore */
        }
        undoAbort.current = requestJson(
          withQuery(UNDO_COMMIT_URL, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: '{}' },
          function (result) {
            if (!alive.current) return
            undoAbort.current = null
            setUndoPending(false)
            setUndoConfirm(false)
            if (result && result.ok === true) {
              try {
                if (typeof props.onUndone === 'function') props.onUndone(result)
              } catch (error) {
                /* ignore */
              }
              return
            }
            setStatus({ tone: 'error', text: operationErrorText(result && result.reason, result && result.detail) })
          }
        )
      }

      function detailLine(detail) {
        var line = toText(detail).split('\n')[0]
        if (line.length > 120) line = line.slice(0, 120) + '…'
        return line
      }

      function pushReasonText(reason, detail) {
        var safe = toText(reason)
        if (safe === 'no-remote') return t('pushNoRemote')
        if (safe === 'out-of-date') return t('pushOutOfDate')
        if (safe === 'workflow-scope') return t('pushWorkflowScope')
        if (safe === 'detached') return t('pushDetached')
        var line = detailLine(detail)
        return line || t('pushIncomplete')
      }

      function failureText(reason, detail) {
        var safe = toText(reason)
        if (safe === 'workflow-scope') return t('pushWorkflowScope')
        if (safe === 'nothing-to-commit') return t('nothingToCommit')
        if (safe === 'conflicted') return t('commitConflicts')
        if (safe === 'invalid-branch') return t('invalidBranch')
        if (safe === 'branch-exists') return t('branchExists')
        if (safe === 'not-a-repository') return t('notRepo')
        if (safe === 'detached') return t('detachedNeedsBranch')
        if (safe === 'nothing-to-push') return t('nothingToPush')
        var line = detailLine(detail)
        return line || t('commitFailed')
      }

      function closePanel() {
        try {
          setPassword('')
        } catch (error) {
          /* ignore */
        }
        try {
          if (typeof props.onClose === 'function') props.onClose()
        } catch (error) {
          /* ignore */
        }
      }

      function submit(shouldPush) {
        if (pending !== '') return
        if (shouldPush === true ? !canPush : !canCommit) return
        if (shouldPush === true && forceWithLease && !forceConfirmed) {
          setForceConfirmed(true)
          setStatus({ tone: 'warn', text: t('pushForceConfirm') })
          return
        }
        setForceConfirmed(false)
        setPending('commit')
        setPushFailure(false)
        setPushBlocked(false)
        setStatus(null)
        var body = { message: toText(message).trim(), push: shouldPush === true }
        if (shouldPush === true && followTags) body.followTags = true
        if (shouldPush === true && forceWithLease) body.forceWithLease = true
        if (stagedOnly) body.stagedOnly = true
        if (detached) body.branch = toText(branch).trim()
        try {
          if (commitAbort.current) commitAbort.current()
        } catch (error) {
          /* ignore */
        }
        commitAbort.current = requestJson(
          withQuery(AUTO_COMMIT_URL, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: JSON.stringify(body) },
          function (result) {
            if (!alive.current) return
            commitAbort.current = null
            setPending('')
            if (result && result.ok === true) {
              var short = toText(result.short)
              var subject = toText(result.subject)
              var committedNow = result.committed === true
              setCommitted({ short: short, subject: subject, committed: committedNow })
              if (result.pushed === true) {
                try {
                  if (typeof props.onDone === 'function') props.onDone(result)
                } catch (error) {
                  /* ignore */
                }
                return
              }
              // The commit landed; tell the capsule to refresh once, then deal
              // with the push in this panel.
              try {
                if (typeof props.onCommitted === 'function') props.onCommitted(result)
              } catch (error) {
                /* ignore */
              }
              if (result.needsCredentials === true) {
                setPhase('credentials')
                setStatus(null)
                return
              }
              setPhase('retry')
              if (toText(result.pushReason) === 'workflow-scope') {
                setPushBlocked(true)
                setPushFailure(true)
              }
              setStatus({
                tone: 'warn',
                text:
                  (committedNow && short ? t('committed') + ' ' + short + ' · ' : '') +
                  t('pushIncomplete') + t('pushReasonSep') + pushReasonText(result.pushReason, result.pushDetail)
              })
              return
            }
            var failedReason = toText(result && result.reason)
            if (failedReason === 'workflow-scope') {
              setPushBlocked(true)
              setPushFailure(true)
            }
            if (failedReason === 'push-failed' || (result && result.needsCredentials === true)) setPushFailure(true)
            setStatus({ tone: 'error', text: failureText(failedReason, result && result.detail) })
          }
        )
      }

      function retryPush() {
        if (pending !== '') return
        setPushFailure(false)
        setPending('push')
        setStatus(null)
        var body = {}
        var user = toText(username).trim()
        if (user) body.username = user
        if (toText(password)) body.password = toText(password)
        if (followTags) body.followTags = true
        if (forceWithLease) body.forceWithLease = true
        try {
          if (pushAbort.current) pushAbort.current()
        } catch (error) {
          /* ignore */
        }
        pushAbort.current = requestJson(
          withQuery(PUSH_URL, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: JSON.stringify(body) },
          function (result) {
            if (!alive.current) return
            pushAbort.current = null
            setPending('')
            if (result && result.ok === true) {
              try {
                if (typeof props.onPushed === 'function') props.onPushed(result, toText(branch))
              } catch (error) {
                /* ignore */
              }
              return
            }
            if (toText(result && result.reason) === 'push-failed') setPushFailure(true)
            setStatus({ tone: 'error', text: pushReasonText(result && result.reason, result && result.pushDetail) })
            if (result && result.needsCredentials === true) setPhase('credentials')
          }
        )
      }

      try {
        var busy = pending !== ''
        var retryMode = phase === 'credentials' || phase === 'retry'
        var children = []

        children.push(
          h(
            'div',
            { className: 'gitbar-commitpanel-head', key: 'head' },
            h('span', { className: 'gitbar-commitpanel-title' }, t('autoCommit')),
            h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                title: t('close'),
                'aria-label': t('close'),
                onClick: closePanel
              },
              closeGlyph()
            )
          )
        )

        if (!retryMode && toText(props.githubLogin)) {
          children.push(
            h(
              'label',
              { className: 'gitbar-commitpanel-identity', key: 'identity' },
              h('input', {
                type: 'checkbox',
                checked: props.githubIdentity === true,
                disabled: busy,
                'aria-label': toText(t('githubIdentityLine')).replace('{login}', toText(props.githubLogin)),
                onChange: function (event) {
                  try {
                    if (typeof props.onGithubIdentity === 'function') {
                      props.onGithubIdentity(Boolean(event && event.target && event.target.checked))
                    }
                  } catch (error) {
                    /* ignore */
                  }
                }
              }),
              h('span', null, toText(t('githubIdentityLine')).replace('{login}', toText(props.githubLogin)))
            )
          )
        }

        if (!retryMode) {
          children.push(
            h(
              'label',
              { className: 'gitbar-commitpanel-field', key: 'message' },
              h('span', { className: 'gitbar-commitpanel-label' }, t('commitMessage')),
              h('textarea', {
                className: 'gitbar-commitpanel-input',
                rows: 2,
                maxLength: 300,
                placeholder: t('commitMessagePlaceholder'),
                value: message,
                disabled: busy,
                onChange: function (event) {
                  try {
                    setMessage(event && event.target ? event.target.value : '')
                  } catch (error) {
                    /* ignore */
                  }
                }
              })
            )
          )
        }

        if (!retryMode && detached) {
          children.push(
            h(
              'label',
              { className: 'gitbar-commitpanel-field', key: 'branch' },
              h('span', { className: 'gitbar-commitpanel-label' }, t('branchLabel')),
              h('input', {
                type: 'text',
                className: 'gitbar-commitpanel-input',
                value: branch,
                disabled: busy,
                placeholder: 'wip/20240101-1200',
                onChange: function (event) {
                  try {
                    setBranch(event && event.target ? event.target.value : '')
                  } catch (error) {
                    /* ignore */
                  }
                }
              }),
              h('span', { className: 'gitbar-commitpanel-hint' }, t('detachedBranchHint'))
            )
          )
        }

        if (retryMode && committed && committed.committed !== false && committed.short) {
          children.push(
            h('div', { className: 'gitbar-commitpanel-note', key: 'note' }, t('committed') + ' ' + committed.short)
          )
        }

        if (retryMode) {
          children.push(
            h(
              'div',
              { className: 'gitbar-commitpanel-hint', key: 'credhint' },
              t('credentialHint')
            )
          )
          children.push(
            h(
              'label',
              { className: 'gitbar-commitpanel-field', key: 'user' },
              h('span', { className: 'gitbar-commitpanel-label' }, t('credentialUser')),
              h('input', {
                type: 'text',
                className: 'gitbar-commitpanel-input',
                value: username,
                disabled: busy,
                autoComplete: 'off',
                onChange: function (event) {
                  try {
                    setUsername(event && event.target ? event.target.value : '')
                  } catch (error) {
                    /* ignore */
                  }
                }
              })
            )
          )
          children.push(
            h(
              'label',
              { className: 'gitbar-commitpanel-field', key: 'password' },
              h('span', { className: 'gitbar-commitpanel-label' }, t('credentialPassword')),
              h('input', {
                type: 'password',
                className: 'gitbar-commitpanel-input',
                value: password,
                disabled: busy,
                autoComplete: 'off',
                spellCheck: false,
                onChange: function (event) {
                  try {
                    setPassword(event && event.target ? event.target.value : '')
                  } catch (error) {
                    /* ignore */
                  }
                }
              })
            )
          )
        }

        if (!retryMode && canPush && countsAll === 0 && ahead > 0) {
          children.push(
            h(
              'div',
              { className: 'gitbar-commitpanel-hint', key: 'pushonly' },
              t('pushOnlyHint').replace('{n}', String(ahead))
            )
          )
        }

        if (status && status.text) {
          children.push(
            h(
              'div',
              {
                className: 'gitbar-commitpanel-status gitbar-commitpanel-status-' + (status.tone === 'warn' ? 'warn' : status.tone === 'ok' ? 'ok' : 'error'),
                role: 'status',
                key: 'status'
              },
              status.text
            )
          )
        }

        if (pushFailure) {
          children.push(
            h(
              'div',
              { className: 'gitbar-commitpanel-net', key: 'net' },
              h('span', null, toText(t('githubNetworkRow')).replace('{text}', githubNetworkText(t, props.githubNetwork))),
              h(
                'button',
                {
                  type: 'button',
                  onClick: function () {
                    try {
                      if (typeof props.onRetestNetwork === 'function') props.onRetestNetwork()
                    } catch (error) {
                      /* ignore */
                    }
                  }
                },
                t('githubNetworkRetest')
              )
            )
          )
        }

        var actions = []
        if (!retryMode) {
          actions.push(
            h(
              'button',
              {
                type: 'button',
                key: 'undo',
                className: 'gitbar-commitpanel-undo',
                title: t('undoCommit'),
                disabled: busy || undoPending,
                onClick: function () {
                  setUndoConfirm(true)
                }
              },
              t('undoCommit')
            )
          )
          actions.push(h('span', { className: 'gitbar-spacer', key: 'undogap' }))
          actions.push(
            h(
              'button',
              {
                type: 'button',
                key: 'only',
                className: 'gitbar-btn gitbar-commitpanel-btn',
                disabled: busy || !canCommit,
                title: canCommit ? t('commitOnly') : t('nothingToCommit'),
                onClick: function () {
                  submit(false)
                }
              },
              t('commitOnly')
            )
          )
          actions.push(
            h(
              'button',
              {
                type: 'button',
                key: 'push',
                className: 'gitbar-btn gitbar-commitpanel-btn gitbar-commitpanel-primary',
                disabled: busy || !canPush,
                title: canPush ? t('pushNow') : t('nothingToPush'),
                onClick: function () {
                  submit(true)
                }
              },
              t('pushNow')
            )
          )
          actions.push(
            h(
              'button',
              {
                type: 'button',
                key: 'cancel',
                className: 'gitbar-btn gitbar-commitpanel-btn',
                disabled: busy,
                onClick: closePanel
              },
              t('cancel')
            )
          )
        } else {
          if (!pushBlocked) {
          actions.push(
            h(
              'button',
              {
                type: 'button',
                key: 'retry',
                className: 'gitbar-btn gitbar-commitpanel-btn gitbar-commitpanel-primary',
                disabled: busy,
                onClick: retryPush
              },
              t('retryPush')
            )
          )
          }
          actions.push(
            h(
              'button',
              {
                type: 'button',
                key: 'close',
                className: 'gitbar-btn gitbar-commitpanel-btn',
                disabled: busy,
                onClick: closePanel
              },
              t('close')
            )
          )
        }
        if (undoConfirm) {
          var undoInfo = lastCommitInfo()
          children.push(
            h(
              'div',
              { className: 'gitbar-confirm', key: 'undoconfirm' },
              h(
                'span',
                { className: 'gitbar-confirm-text' },
                toText(t('confirmUndo')).replace('{short}', undoInfo.short).replace('{subject}', undoInfo.subject)
              ),
              h('button', { type: 'button', className: 'gitbar-btn', disabled: undoPending, onClick: undoLastCommit }, t('confirm')),
              h('button', { type: 'button', className: 'gitbar-btn', disabled: undoPending, onClick: function () { setUndoConfirm(false) } }, t('cancel'))
            )
          )
        }
        children.push(
          h(
            'div',
            { className: 'gitbar-pushoptions', key: 'commitoptions' },
            h(
              'label',
              { className: 'gitbar-stash-check' },
              h('input', {
                type: 'checkbox',
                checked: stagedOnly,
                disabled: busy,
                onChange: function (event) {
                  setStagedOnly(Boolean(event && event.target && event.target.checked))
                }
              }),
              t('commitStagedOnly')
            ),
            stagedOnly && countsStaged === 0 ? h('span', { className: 'gitbar-pushoptions-warn' }, t('nothingStaged')) : null
          )
        )
        if (canPush) {
          children.push(
            h(
              'div',
              { className: 'gitbar-pushoptions', key: 'pushoptions' },
              h(
                'label',
                { className: 'gitbar-stash-check' },
                h('input', {
                  type: 'checkbox',
                  checked: followTags,
                  disabled: busy,
                  onChange: function (event) {
                    setFollowTags(Boolean(event && event.target && event.target.checked))
                  }
                }),
                t('pushFollowTags')
              ),
              h(
                'label',
                { className: 'gitbar-stash-check' },
                h('input', {
                  type: 'checkbox',
                  checked: forceWithLease,
                  disabled: busy,
                  onChange: function (event) {
                    var next = Boolean(event && event.target && event.target.checked)
                    setForceWithLease(next)
                    setForceConfirmed(false)
                  }
                }),
                t('pushForceWithLease')
              ),
              forceWithLease ? h('span', { className: 'gitbar-pushoptions-warn' }, t('pushForceConfirm')) : null
            )
          )
        }
        children.push(h('div', { className: 'gitbar-commitpanel-actions', key: 'actions' }, actions))

        return h(
          'div',
          {
            className: 'gitbar-commitpanel',
            role: 'dialog',
            'aria-label': t('autoCommit'),
            'aria-busy': busy ? 'true' : 'false'
          },
          children
        )
      } catch (error) {
        return null
      }
    }

    /** Branch + tag picker inside the git capsule panel. */
    function RefSwitcher(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var refsHook = useState(null)
      var refs = refsHook[0]
      var setRefs = refsHook[1]
      var openHook = useState(false)
      var open = openHook[0]
      var setOpen = openHook[1]
      var menuPosHook = useState(null)
      var menuPos = menuPosHook[0]
      var setMenuPos = menuPosHook[1]
      var pendingHook = useState(false)
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var rootRef = useRef(null)
      var alive = useRef(true)
      var abort = useRef(null)
      var menuRef = useRef(null)

      function load() {
        try {
          if (abort.current) abort.current()
        } catch (error) {
          /* ignore */
        }
        abort.current = requestJson(
          withQuery('/dsh-git-bar/refs', [{ key: 'session', value: sessionId }]),
          null,
          function (result) {
            if (!alive.current) return
            abort.current = null
            if (result && result.ok === true) setRefs(result)
          }
        )
      }

      useEffect(function () {
        alive.current = true
        load()
        return function () {
          alive.current = false
          try {
            if (abort.current) abort.current()
          } catch (error) {
            /* ignore */
          }
          abort.current = null
        }
      }, [sessionId])

      useEffect(function () {
        if (!open) return undefined
        function onPointerDown(event) {
          var node = rootRef.current
          var target = event && event.target ? event.target : null
          try {
            if (node && target && typeof node.contains === 'function' && node.contains(target)) return
          } catch (error) {
            /* ignore */
          }
          setOpen(false)
        }
        try {
          if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
            document.addEventListener('pointerdown', onPointerDown, true)
          }
        } catch (error) {
          /* ignore */
        }
        return function () {
          try {
            if (typeof document !== 'undefined' && document && typeof document.removeEventListener === 'function') {
              document.removeEventListener('pointerdown', onPointerDown, true)
            }
          } catch (error) {
            /* ignore */
          }
        }
      }, [open])

      useEffect(function () {
        if (!open) return undefined
        var element = menuRef.current
        try {
          if (element && typeof element.show === 'function' && element.open !== true) element.show()
        } catch (error) {
          /* already open */
        }
        return function () {
          try {
            if (element && typeof element.close === 'function' && element.open === true) element.close()
          } catch (error) {
            /* ignore */
          }
        }
      }, [open])

      function switchTo(body, label) {
        if (pending) return
        setPending(true)
        requestJson(
          withQuery('/dsh-git-bar/switch', [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: JSON.stringify(body) },
          function (result) {
            if (!alive.current) return
            setPending(false)
            if (result && result.ok === true) {
              setOpen(false)
              load()
              if (typeof props.onSwitched === 'function') props.onSwitched(label)
            } else if (typeof props.onFlash === 'function') {
              props.onFlash(t('switchFailed'))
            }
          }
        )
      }

      var branches = refs && Array.isArray(refs.branches) ? refs.branches : []
      var tags = refs && Array.isArray(refs.tags) ? refs.tags : []
      var currentName = refs && typeof refs.current === 'string' && refs.current !== '' ? refs.current : toText(props.label)
      if (refs && refs.detached === true && typeof refs.tag === 'string' && refs.tag !== '') {
        currentName = refs.tag
      }
      var branchItems = branches.map(function (branch) {
        var name = toText(branch && branch.name)
        return h(
          'button',
          {
            type: 'button',
            className: 'gitbar-refmenu-item' + (branch && branch.current ? ' gitbar-refmenu-item-current' : ''),
            key: 'b-' + name,
            title: name,
            onClick: function () {
              switchTo({ branch: name }, name)
            }
          },
          name,
          branch && branch.current ? h('span', { className: 'gitbar-refmenu-now' }, t('current')) : null
        )
      })
      var tagItems = tags.map(function (tag) {
        var name = toText(tag && tag.name)
        return h(
          'button',
          {
            type: 'button',
            className: 'gitbar-refmenu-item gitbar-refmenu-item-tag',
            key: 't-' + name,
            title: (toText(tag && tag.hash) ? toText(tag.hash) + ' · ' : '') + name,
            onClick: function () {
              switchTo({ detach: name }, name)
            }
          },
          name
        )
      })
      return h(
        'span',
        { className: 'gitbar-refctl', ref: rootRef },
        h(
          'button',
          {
            type: 'button',
            className: 'gitbar-branchbtn',
            title: t('switchRef'),
            'aria-expanded': open ? 'true' : 'false',
            'aria-haspopup': 'menu',
            onClick: function () {
              if (open) {
                setOpen(false)
                return
              }
              var nextPos = { left: 8, top: 8 }
              try {
                var node = rootRef.current
                var rect = node && typeof node.getBoundingClientRect === 'function' ? node.getBoundingClientRect() : null
                var winW = typeof window !== 'undefined' ? window.innerWidth || 1200 : 1200
                var winH = typeof window !== 'undefined' ? window.innerHeight || 800 : 800
                if (rect) {
                  nextPos = {
                    left: Math.max(8, Math.min(rect.left, winW - 360)),
                    top: Math.max(8, Math.min(rect.bottom + 6, winH - 380)),
                  }
                }
              } catch (error) {
                nextPos = { left: 8, top: 8 }
              }
              setMenuPos(nextPos)
              setOpen(true)
            }
          },
          h('span', { className: 'gitbar-branchbtn-label' }, currentName || 'HEAD'),
          caretGlyph(open)
        ),
        open
          ? h(
            'dialog',
            {
              ref: menuRef,
              className: 'gitbar-panel gitbar-refmenu-dialog',
              role: 'menu',
              onCancel: function (event) {
                try {
                  if (event && typeof event.preventDefault === 'function') event.preventDefault()
                } catch (error) {
                  /* ignore */
                }
                setOpen(false)
              },
              style: { position: 'fixed', left: String(menuPos ? menuPos.left : 8) + 'px', top: String(menuPos ? menuPos.top : 8) + 'px', margin: 0, padding: 0, border: 0, background: 'transparent', maxWidth: 'none', maxHeight: 'none', zIndex: 2147483647 },
            },
            h(
              'div',
              { className: 'gitbar-refmenu' },
              h(
                'div',
                { className: 'gitbar-refmenu-col' },
                h('div', { className: 'gitbar-refmenu-title' }, t('branchesLabel')),
                branchItems.length > 0 ? branchItems : h('div', { className: 'gitbar-refmenu-empty' }, '—')
              ),
              h(
                'div',
                { className: 'gitbar-refmenu-col' },
                h('div', { className: 'gitbar-refmenu-title' }, t('tagsLabel')),
                tagItems.length > 0 ? tagItems : h('div', { className: 'gitbar-refmenu-empty' }, '—')
              ),
              pending ? h('span', { className: 'gitbar-spin', 'aria-hidden': 'true' }) : null
            )
          )
          : null
      )
    }

    // ── worktrees ────────────────────────────────────────────────────────
    function worktreeReasonText(t, reason, detail) {
      var safe = toText(reason)
      if (safe === 'bad-branch') return t('worktreeBadBranch')
      if (safe === 'branch-exists') return t('worktreeBranchExists')
      if (safe === 'path-exists') return t('worktreePathExists')
      if (safe === 'unknown-from') return t('worktreeUnknownFrom')
      if (safe === 'main-worktree') return t('worktreeMainWorktree')
      if (safe === 'dirty') return t('worktreeDirty')
      if (safe === 'locked') return t('worktreeLockedWorktree')
      if (safe === 'not-listed') return t('worktreeNotListed')
      if (safe === 'not-a-repository') return t('worktreeNotRepo')
      if (safe === 'already-main') return t('worktreeAlreadyMain')
      if (safe === 'already-current') return t('worktreeAlreadyCurrent')
      if (safe === 'path-missing') return t('worktreeMissing')
      if (safe === 'branch-missing') return t('worktreeBranchMissing')
      if (safe === 'session-busy') return t('worktreeSessionBusy')
      var line = githubDetailText(detail)
      return line ? toText(t('worktreeFailed')).replace('{detail}', line) : t('error')
    }

    /** Display-only join for the target-directory preview. */
    function worktreeJoin(base, leaf) {
      var root = toText(base).replace(/[\\/]+$/, '')
      var child = toText(leaf)
      if (root === '') return child
      if (child === '') return root
      return root + (root.indexOf('\\') >= 0 ? '\\' : '/') + child
    }

    /** Folder name the Host derives for a new branch (mirrors sanitizeCloneFolder). */
    function worktreeFolderOf(branch) {
      var text = toText(branch).trim().replace(/[\\/:*?"<>|]/g, '-').replace(/^\.+/, '').replace(/\.+$/, '')
      return text.length > 80 ? text.slice(0, 80) : text
    }

    /**
     * Repository-level worktree manager. With DSH's own worktree service on
     * (forge bundle) it only lists, opens and cleans up; without it the panel
     * also creates new branch + checkout pairs.
     */
    function WorktreeView(props) {
      var t = props.t || translate
      var sessionId = toText(props.sessionId)
      var dataHook = useState(null)
      var data = dataHook[0]
      var setData = dataHook[1]
      var loadingHook = useState(true)
      var loading = loadingHook[0]
      var setLoading = loadingHook[1]
      var errorHook = useState('')
      var error = errorHook[0]
      var setError = errorHook[1]
      var noticeHook = useState('')
      var notice = noticeHook[0]
      var setNotice = noticeHook[1]
      var pendingHook = useState('')
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var confirmHook = useState('')
      var confirmPath = confirmHook[0]
      var setConfirmPath = confirmHook[1]
      var createHook = useState(false)
      var createOpen = createHook[0]
      var setCreateOpen = createHook[1]
      var branchHook = useState('')
      var branch = branchHook[0]
      var setBranch = branchHook[1]
      var fromHook = useState('HEAD')
      var from = fromHook[0]
      var setFrom = fromHook[1]
      var branchOptionsHook = useState([])
      var branchOptions = branchOptionsHook[0]
      var setBranchOptions = branchOptionsHook[1]
      var aliveRef = useRef(true)
      var abortRef = useRef(null)

      function load() {
        try {
          if (abortRef.current) abortRef.current()
        } catch (error2) {
          /* ignore */
        }
        abortRef.current = null
        abortRef.current = requestJsonShared(
          withQuery(WORKTREES_URL, [{ key: 'session', value: sessionId }]),
          function (result) {
            abortRef.current = null
            if (!aliveRef.current) return
            setLoading(false)
            if (!result || result.ok !== true) {
              setError(worktreeReasonText(t, result && result.reason, result && result.detail))
              return
            }
            setError('')
            setData(result)
          }
        )
      }

      useEffect(function () {
        aliveRef.current = true
        setLoading(true)
        setNotice('')
        setConfirmPath('')
        load()
        return function () {
          aliveRef.current = false
          try {
            if (abortRef.current) abortRef.current()
          } catch (error2) {
            /* ignore */
          }
          abortRef.current = null
        }
      }, [sessionId, props.token])

      // The base-branch picker mirrors the official menu: recent local branches,
      // with the current one marked.
      useEffect(function () {
        if (!createOpen) return undefined
        var abort = requestJson(
          withQuery(BRANCHES_URL, [{ key: 'session', value: sessionId }]),
          null,
          function (result) {
            if (result && result.ok === true && Array.isArray(result.branches)) setBranchOptions(result.branches)
          }
        )
        return function () {
          try {
            abort()
          } catch (error2) {
            /* ignore */
          }
        }
      }, [createOpen, sessionId])

      function post(url, payload, key, onDone) {
        setPending(key)
        setError('')
        setNotice('')
        requestJson(
          withQuery(url, [{ key: 'session', value: sessionId }]),
          { method: 'POST', body: JSON.stringify(payload || {}) },
          function (result) {
            if (!aliveRef.current) return
            setPending('')
            if (!result || result.ok !== true) {
              setError(worktreeReasonText(t, result && result.reason, result && result.detail))
              load()
              return
            }
            if (typeof onDone === 'function') onDone(result)
            load()
          }
        )
      }

      function openAsWorkspace(path) {
        var target = toText(path)
        if (target === '') return
        var services =
          props.services && props.services.workspaces && props.services.uiWorkspace
            ? props.services
            : resolveWorkspaceServices()
        if (
          !services ||
          typeof services.workspaces.create !== 'function' ||
          !services.uiWorkspace ||
          typeof services.uiWorkspace.openWorkspace !== 'function'
        ) {
          copyClientText(target)
          setNotice(t('worktreeNoServices'))
          return
        }
        setPending('open')
        setError('')
        setNotice('')
        Promise.resolve()
          .then(function () {
            return services.workspaces.create({ path: target })
          })
          .then(function (workspace) {
            var id = workspace && (workspace.id || workspace.workspaceId) ? workspace.id || workspace.workspaceId : ''
            if (!id) throw new Error('workspace-id-missing')
            return services.uiWorkspace.openWorkspace(id)
          })
          .then(function () {
            if (aliveRef.current) setPending('')
          })
          .catch(function () {
            if (aliveRef.current) {
              setPending('')
              setError(t('worktreeOpenFailed'))
            }
          })
      }

      function createWorktree() {
        var name = toText(branch).trim()
        if (name === '') {
          setError(t('worktreeBadBranch'))
          return
        }
        post(WORKTREE_ADD_URL, { branch: name, from: toText(from).trim() || 'HEAD' }, 'create', function (result) {
          setCreateOpen(false)
          setBranch('')
          setFrom('HEAD')
          setNotice(toText(t('worktreeCreated')).replace('{branch}', toText(result && result.branch) || name))
          openAsWorkspace(result && result.path)
        })
      }

      function removeWorktree(path) {
        post(WORKTREE_REMOVE_URL, { path: toText(path) }, 'remove', function () {
          setConfirmPath('')
          setNotice(t('worktreeRemoved'))
        })
      }

      function continueInProject() {
        post(WORKTREE_CONTINUE_URL, {}, 'continue', function (result) {
          setConfirmPath('')
          setNotice(toText(t('worktreeContinued')).replace('{path}', toText(result && result.path)))
        })
      }

      function enterWorktree(path) {
        post(WORKTREE_ENTER_URL, { path: toText(path) }, 'enter', function (result) {
          setConfirmPath('')
          setNotice(toText(t('worktreeEntered')).replace('{path}', toText(result && result.path)))
        })
      }

      function pruneWorktrees() {
        post(WORKTREE_PRUNE_URL, {}, 'prune', function (result) {
          var count = result && Array.isArray(result.pruned) ? result.pruned.length : 0
          setNotice(toText(t('worktreePruned')).replace('{count}', String(count)))
        })
      }

      function backfillWorktrees() {
        post(WORKTREE_BACKFILL_URL, {}, 'backfill', function (result) {
          var count = result && typeof result.registered === 'number' ? result.registered : 0
          setNotice(toText(t('worktreeBackfilled')).replace('{n}', String(count)))
        })
      }

      function restoreWorktree(path) {
        post(WORKTREE_RESTORE_URL, { path: toText(path) }, 'restore', function (result) {
          setNotice(toText(t('worktreeRestored')).replace('{path}', toText(result && result.path)))
        })
      }

      var official = Boolean(data && data.official === true)
      var rows = data && Array.isArray(data.worktrees) ? data.worktrees : []
      var prunable = rows.filter(function (row) {
        return row.prunable === true
      }).length
      var folder = worktreeFolderOf(branch)
      var targetPreview = data && data.worktreeDir ? worktreeJoin(data.worktreeDir, folder || '<name>') : ''
      var fromOptions = [{ name: 'HEAD', current: false }].concat(branchOptions)
      if (from !== '' && !fromOptions.some(function (option) { return option.name === from })) {
        fromOptions.unshift({ name: from, current: false })
      }

      try {
        var toolbar = h(
          'div',
          { className: 'gitbar-wt-toolbar' },
          h('span', { className: 'gitbar-wt-title' }, t('worktrees')),
          rows.length > 0 ? h('span', { className: 'gitbar-wt-count' }, String(rows.length)) : null,
          h('span', { className: 'gitbar-spacer' }),
          prunable > 0
            ? h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn',
                disabled: pending !== '',
                onClick: pruneWorktrees
              },
              pending === 'prune' ? t('worktreeRemoving') : t('worktreePrune')
            )
            : null,
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn',
              disabled: pending !== '',
              onClick: backfillWorktrees
            },
            pending === 'backfill' ? t('worktreeBackfilling') : t('worktreeBackfill')
          ),
          official
            ? null
            : h(
              'button',
              {
                type: 'button',
                className: 'gitbar-btn gitbar-github-primary',
                disabled: pending !== '',
                onClick: function () {
                  setFrom(toText(data && data.currentBranch) || 'HEAD')
                  setCreateOpen(function (value) {
                    return !value
                  })
                }
              },
              t('worktreeCreate')
            )
        )

        var createForm =
          createOpen && !official
            ? h(
              'div',
              { className: 'gitbar-wt-create' },
              h(
                'div',
                { className: 'gitbar-wt-field' },
                h('span', { className: 'gitbar-gp-label' }, t('worktreeBranch')),
                h('input', {
                  type: 'text',
                  className: 'gitbar-github-input',
                  value: branch,
                  placeholder: t('worktreeBranchPlaceholder'),
                  'aria-label': t('worktreeBranch'),
                  autoComplete: 'off',
                  spellCheck: false,
                  disabled: pending === 'create',
                  onChange: function (event) {
                    setBranch(event && event.target ? event.target.value : '')
                  },
                  onKeyDown: function (event) {
                    try {
                      if (!event) return
                      if (event.key !== 'Enter' && event.keyCode !== 13) return
                      if (typeof event.preventDefault === 'function') event.preventDefault()
                      if (pending !== 'create') createWorktree()
                    } catch (error2) {
                      /* ignore */
                    }
                  }
                })
              ),
              h(
                'div',
                { className: 'gitbar-wt-field' },
                h('span', { className: 'gitbar-gp-label' }, t('worktreeFrom')),
                h(
                  'select',
                  {
                    className: 'gitbar-github-input',
                    value: from,
                    'aria-label': t('worktreeFrom'),
                    disabled: pending === 'create',
                    onChange: function (event) {
                      setFrom(event && event.target ? event.target.value : '')
                    }
                  },
                  fromOptions.map(function (option) {
                    return h(
                      'option',
                      { value: option.name, key: option.name },
                      option.name === 'HEAD'
                        ? t('worktreeFromHead')
                        : option.name + (option.current ? ' · ' + t('worktreeCurrent') : '')
                    )
                  })
                )
              ),
              h('div', { className: 'gitbar-gp-hint' }, t('worktreeFromHint')),
              h(
                'div',
                { className: 'gitbar-wt-target' },
                h('span', { className: 'gitbar-gp-label' }, t('worktreeTarget')),
                h('span', { className: 'gitbar-wt-target-path', title: targetPreview }, targetPreview)
              ),
              h(
                'div',
                { className: 'gitbar-wt-create-actions' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn gitbar-github-primary',
                    disabled: pending === 'create' || toText(branch).trim() === '',
                    onClick: createWorktree
                  },
                  pending === 'create' ? t('worktreeCreating') : t('worktreeCreateOpen')
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    disabled: pending === 'create',
                    onClick: function () {
                      setCreateOpen(false)
                    }
                  },
                  t('cancel')
                )
              )
            )
            : null

        var list = []
        if (loading) {
          list.push(h('div', { className: 'gitbar-empty', key: 'loading' }, t('loading')))
        } else if (rows.length === 0) {
          list.push(h('div', { className: 'gitbar-empty', key: 'empty' }, t('worktreeEmpty')))
        } else {
          for (var index = 0; index < rows.length; index += 1) {
            var row = rows[index]
            var confirming = confirmPath === row.path
            var actions = [
              h(
                'button',
                {
                  type: 'button',
                  className: 'gitbar-btn',
                  key: 'open',
                  disabled: pending !== '',
                  onClick: function (bound) {
                    return function () {
                      openAsWorkspace(bound)
                    }
                  }(row.path)
                },
                t('worktreeOpenWorkspace')
              ),
            ]
            if (row.current !== true && row.exists !== false) {
              actions.push(
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    key: 'switch',
                    disabled: pending !== '',
                    onClick: row.main === true
                      ? continueInProject
                      : function (bound) {
                        return function () {
                          enterWorktree(bound)
                        }
                      }(row.path)
                  },
                  row.main === true ? t('worktreeContinue') : t('worktreeEnter')
                )
              )
            } else if (row.main !== true) {
              actions.push(
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    key: 'continue',
                    disabled: pending !== '',
                    onClick: continueInProject
                  },
                  t('worktreeContinue')
                )
              )
            }
            if (row.exists === false) {
              actions.push(
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    key: 'restore',
                    disabled: pending !== '',
                    onClick: function (bound) {
                      return function () {
                        restoreWorktree(bound)
                      }
                    }(row.path)
                  },
                  t('worktreeRestore')
                )
              )
            }
            if (row.main !== true) {
              actions.push(
                confirming
                  ? h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn gitbar-github-danger',
                      key: 'remove',
                      disabled: pending !== '',
                      onClick: function (bound) {
                        return function () {
                          removeWorktree(bound)
                        }
                      }(row.path)
                    },
                    pending === 'remove' ? t('worktreeRemoving') : t('worktreeRemove')
                  )
                  : h(
                    'button',
                    {
                      type: 'button',
                      className: 'gitbar-btn',
                      key: 'remove',
                      disabled: pending !== '',
                      onClick: function (bound) {
                        return function () {
                          setConfirmPath(bound)
                        }
                      }(row.path)
                    },
                    t('worktreeRemove')
                  )
              )
            }
            if (confirming) {
              actions.push(
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    key: 'cancel',
                    disabled: pending !== '',
                    onClick: function () {
                      setConfirmPath('')
                    }
                  },
                  t('cancel')
                )
              )
            }
            list.push(
              h(
                'div',
                { className: 'gitbar-wt-row' + (row.main === true ? ' gitbar-wt-row-main' : ''), key: row.path },
                h(
                  'div',
                  { className: 'gitbar-wt-line' },
                  h(
                    'span',
                    { className: 'gitbar-wt-branch', title: toText(row.branch) || toText(row.head) },
                    toText(row.branch) || t('worktreeDetached')
                  ),
                  row.main === true ? h('span', { className: 'gitbar-chip gitbar-wt-chip' }, t('worktreeCurrent')) : null,
                  row.locked === true ? h('span', { className: 'gitbar-chip gitbar-wt-chip gitbar-wt-chip-warn' }, t('worktreeLocked')) : null,
                  row.prunable === true ? h('span', { className: 'gitbar-chip gitbar-wt-chip gitbar-wt-chip-error' }, t('worktreePrunable')) : null,
                  row.exists === false ? h('span', { className: 'gitbar-chip gitbar-wt-chip gitbar-wt-chip-error' }, t('worktreeMissing')) : null,
                  h('span', { className: 'gitbar-spacer' }),
                  toText(row.shortHead) ? h('span', { className: 'gitbar-wt-hash', title: toText(row.head) }, toText(row.shortHead)) : null
                ),
                h('div', { className: 'gitbar-wt-path', title: toText(row.path) }, toText(row.path)),
                confirming
                  ? h(
                    'div',
                    { className: 'gitbar-confirm' },
                    h('span', { className: 'gitbar-confirm-text' }, t('worktreeRemoveConfirm'))
                  )
                  : null,
                h('div', { className: 'gitbar-wt-actions' }, actions)
              )
            )
          }
        }

        return h(
          'div',
          { className: 'gitbar-wt' },
          toolbar,
          error ? h('div', { className: 'gitbar-gp-error', role: 'alert' }, error) : null,
          notice ? h('div', { className: 'gitbar-wt-notice', role: 'status' }, notice) : null,
          official ? h('div', { className: 'gitbar-gp-hint' }, t('worktreeOfficialHint')) : null,
          createForm,
          h('div', { className: 'gitbar-wt-list' }, list),
          official ? null : h('div', { className: 'gitbar-gp-hint' }, t('worktreeFullHint'))
        )
      } catch (error2) {
        return h('div', { className: 'gitbar-empty' }, t('error'))
      }
    }

    function GitPanel(props) {
      var t = props.t || translate
      var data = props.data
      var view = props.view && typeof props.view === 'object' ? props.view : LIST_VIEW
      var pos = props.pos || { top: 56, right: 12, width: 460, maxHeight: 480 }
      var mode = view.mode === 'branches' || view.mode === 'commit' || view.mode === 'review' || view.mode === 'graph' || view.mode === 'worktrees' || view.mode === 'stash' ? view.mode : 'list'
      var state = data && data.ok === true ? data : null
      var briefState = Boolean(state && state.brief === true)
      var notRepo = Boolean(data && data.ok === false)
      // The graph search + pagination state lives here, so opening a commit
      // detail (which unmounts GraphView) keeps the typed query.
      var graphQueryHook = useState('')
      var graphQuery = graphQueryHook[0]
      var setGraphQuery = graphQueryHook[1]
      var graphAppliedHook = useState('')
      var graphApplied = graphAppliedHook[0]
      var setGraphApplied = graphAppliedHook[1]
      var graphLoadedHook = useState(0)
      var graphLoaded = graphLoadedHook[0]
      var setGraphLoaded = graphLoadedHook[1]
      var graphScrollRef = useRef(null)

      useEffect(function () {
        setGraphQuery('')
        setGraphApplied('')
        setGraphLoaded(0)
      }, [props.sessionId])

      var searchEsc = function () {
        try {
          if (mode !== 'graph') return false
          if (toText(graphQuery).trim() === '') return false
          var doc = typeof document !== 'undefined' ? document : null
          var active = doc && doc.activeElement ? doc.activeElement : null
          if (!active) return false
          var activeClass = typeof active.className === 'string' ? active.className : ''
          if (activeClass.indexOf('gitbar-graph-searchinput') < 0) return false
          setGraphQuery('')
          setGraphApplied('')
          setGraphLoaded(0)
          return true
        } catch (error) {
          return false
        }
      }
      useEffect(function () {
        setActiveSearchEsc(searchEsc)
        return function () {
          clearActiveSearchEsc(searchEsc)
        }
      }, [mode, graphQuery, props.sessionId])

      var style = {
        position: 'fixed',
        top: String(pos.top) + 'px',
        right: String(pos.right) + 'px',
        left: 'auto',
        width: String(pos.width) + 'px',
        maxHeight: String(pos.maxHeight) + 'px',
        zIndex: 2147483000
      }

      try {
        var counts = (state && state.counts) || {}
        var commits = state && state.commits && typeof state.commits.length === 'number' ? state.commits : []
        var branchLabel = state
          ? state.detached
            ? 'HEAD@' + toText(state.head)
            : toText(state.branch) || toText(state.head) || 'HEAD'
          : notRepo
            ? t('notRepo')
            : t('error')

        var headBits = []
        if (state && state.detached) headBits.push(h('span', { className: 'gitbar-chip', key: 'detached' }, t('detached')))
        if (state && state.upstream) {
          if (toNumber(state.ahead) > 0) {
            headBits.push(h('span', { className: 'gitbar-ahead', key: 'ahead', title: t('ahead') }, '↑' + toNumber(state.ahead)))
          }
          if (toNumber(state.behind) > 0) {
            headBits.push(h('span', { className: 'gitbar-behind', key: 'behind', title: t('behind') }, '↓' + toNumber(state.behind)))
          }
          headBits.push(h('span', { className: 'gitbar-upstream', key: 'upstream', title: toText(state.upstream) }, toText(state.upstream)))
        }

        var branchControl = h(RefSwitcher, {
          key: 'ref-switcher',
          t: t,
          sessionId: props.sessionId,
          label: branchLabel,
          head: state && state.head,
          detached: state && state.detached,
          onSwitched: props.onSwitched,
          onFlash: props.onFlash
        })

        var headRow = h(
          'div',
          { className: 'gitbar-panelhead', key: 'head' },
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-headglyph gitbar-graph-open',
              title: mode === 'graph' ? t('backToList') : t('openGraph'),
              'aria-label': mode === 'graph' ? t('backToList') : t('openGraph'),
              onClick: function () {
                try {
                  if (typeof props.onOpenGraph === 'function') props.onOpenGraph()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            graphGlyph(13)
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-headglyph gitbar-graph-open' + (mode === 'worktrees' ? ' gitbar-graph-on' : ''),
              title: mode === 'worktrees' ? t('backToList') : t('openWorktrees'),
              'aria-label': mode === 'worktrees' ? t('backToList') : t('openWorktrees'),
              onClick: function () {
                try {
                  if (typeof props.onOpenWorktrees === 'function') props.onOpenWorktrees()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            worktreeGlyph(13)
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-headglyph gitbar-graph-open' + (mode === 'stash' ? ' gitbar-graph-on' : ''),
              title: mode === 'stash' ? t('backToList') : t('stashes'),
              'aria-label': mode === 'stash' ? t('backToList') : t('stashes'),
              onClick: function () {
                try {
                  if (typeof props.onOpenStashes === 'function') props.onOpenStashes()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            stashGlyph(13)
          ),
          branchControl,
          headBits.length > 0 ? h('span', { className: 'gitbar-headmeta' }, headBits) : null,
          h('span', { className: 'gitbar-spacer' }),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn',
              title: t('refresh'),
              'aria-label': t('refresh'),
              onClick: function () {
                try {
                  if (typeof props.onRefresh === 'function') props.onRefresh()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            refreshGlyph()
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'gitbar-btn',
              title: t('close'),
              'aria-label': t('close'),
              onClick: function () {
                try {
                  if (typeof props.onClose === 'function') props.onClose()
                } catch (error) {
                  /* ignore */
                }
              }
            },
            closeGlyph()
          )
        )

        var flashRow = props.flash ? h('div', { className: 'gitbar-flash', key: 'flash', role: 'status' }, toText(props.flash)) : null

        var chips = []
        if (mode === 'list') {
          if (toNumber(counts.staged) > 0) chips.push(h('span', { className: 'gitbar-chip', key: 'chip-staged' }, t('staged') + ' ' + toNumber(counts.staged)))
          if (toNumber(counts.unstaged) > 0) chips.push(h('span', { className: 'gitbar-chip', key: 'chip-unstaged' }, t('unstaged') + ' ' + toNumber(counts.unstaged)))
          if (toNumber(counts.untracked) > 0) chips.push(h('span', { className: 'gitbar-chip', key: 'chip-untracked' }, t('untracked') + ' ' + toNumber(counts.untracked)))
          if (toNumber(counts.conflicted) > 0) {
            chips.push(h('span', { className: 'gitbar-chip gitbar-chip-error', key: 'chip-conflict' }, t('conflict') + ' ' + toNumber(counts.conflicted)))
          }
        }
        var chipsRow = chips.length > 0 ? h('div', { className: 'gitbar-chips', key: 'chips' }, chips) : null

        var body
        if (mode === 'branches') {
          body = h(BranchPicker, {
            t: t,
            sessionId: props.sessionId,
            token: props.branchesToken,
            onSwitched: props.onSwitched,
            onClose: props.onTogglePicker
          })
        } else if (mode === 'commit') {
          body = h(CommitDetail, {
            t: t,
            sessionId: props.sessionId,
            hash: view.hash,
            iso: view.iso,
            when: view.when,
            onBack: props.onCommitBack,
            onHandoff: props.onCommitFile
          })
        } else if (mode === 'review') {
          body = h(DiffReview, {
            t: t,
            path: view.path,
            hash: toText(view.hash),
            hashShort: toText(view.hashShort),
            staged: view.staged === true,
            untracked: view.untracked === true,
            sessionId: props.sessionId,
            token: props.token,
            onBack: props.onBack
          })
        } else if (mode === 'graph') {
          body = h(GraphView, {
            t: t,
            sessionId: props.sessionId,
            token: props.graphToken,
            stateBranch: state && state.detached !== true ? toText(state.branch) : '',
            stateDetached: Boolean(state && state.detached),
            onSwitched: props.onGraphSwitched,
            onOpenPicker: props.onOpenPicker,
            onBack: props.onBack,
            onCommit: props.onCommitPanel,
            query: graphQuery,
            appliedQuery: graphApplied,
            loadedCount: graphLoaded,
            onQueryChange: function (next) {
              setGraphQuery(toText(next))
            },
            onApplyQuery: function (next) {
              setGraphApplied(toText(next).trim())
              setGraphLoaded(0)
            },
            onClearQuery: function () {
              setGraphQuery('')
              setGraphApplied('')
              setGraphLoaded(0)
            },
            onLoadedChange: function (count) {
              var loaded = toNumber(count)
              setGraphLoaded(loaded === null ? 0 : loaded)
            },
            scrollRef: graphScrollRef,
            onOpenCommit: props.onOpenCommit
          })
        } else if (mode === 'worktrees') {
          body = h(WorktreeView, {
            t: t,
            sessionId: props.sessionId,
            token: props.worktreeToken
          })
        } else if (mode === 'stash') {
          body = h(StashView, {
            t: t,
            sessionId: props.sessionId,
            token: props.stashToken,
            onBack: function () {
              try {
                if (typeof props.onBack === 'function') props.onBack()
              } catch (error) {
                /* ignore */
              }
            }
          })
        } else if (notRepo) {
          body = h(
            'div',
            { className: 'gitbar-empty' },
            h('div', null, t('notRepo')),
            toText(data && data.cwd) ? h('div', { className: 'gitbar-muted', style: { marginTop: 4 } }, toText(data && data.cwd)) : null
          )
        } else if (!state) {
          body = h('div', { className: 'gitbar-empty' }, props.failed === true ? t('error') : t('loading'))
        } else if (briefState) {
          // A collapsed-mode brief payload carries no files yet: wait for the
          // full fetch that the open effect already kicked off.
          body = h('div', { className: 'gitbar-empty' }, t('loading'))
        } else {
          body = [
            // Clone entry fallback when conversation.hero.options is unavailable.
            props.cloneEntry === true && typeof props.onOpenClonePanel === 'function'
              ? h(
                'div',
                { className: 'gitbar-clone-entry-row', key: 'clone-entry' },
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'gitbar-btn',
                    onClick: function () {
                      try {
                        props.onOpenClonePanel()
                      } catch (error) {
                        /* ignore */
                      }
                    }
                  },
                  t('githubCloneEntry')
                )
              )
              : null,
            h(ChangedFileList, {
              key: 'files',
              t: t,
              groups: groupFiles(state),
              sessionId: props.sessionId,
              onOpen: props.onOpenFile,
              onChanged: props.onListChanged,
              onFlash: props.onFlash
            })
          ]
        }

        var bodyNode = h(
          'div',
          {
            className: 'gitbar-body' + (mode === 'graph' ? ' gitbar-body-graph' : '') + (props.bodyAnim ? ' ' + props.bodyAnim : ''),
            key: 'body-' + (toNumber(props.bodyKey) || 0),
            onAnimationEnd: function (event) {
              try {
                if (!event || event.target !== event.currentTarget) return
                if (typeof props.onBodyAnimEnd === 'function') props.onBodyAnimEnd()
              } catch (error) {
                /* ignore */
              }
            }
          },
          body
        )

        var children = [headRow]
        if (flashRow) children.push(flashRow)
        if (chipsRow) children.push(chipsRow)
        children.push(bodyNode)
        if (mode === 'list' && commits.length > 0 && !briefState) {
          children.push(
            h(CommitList, {
              key: 'commits',
              t: t,
              commits: commits,
              open: props.commitsOpen === true,
              onToggle: props.onToggleCommits,
              onOpen: props.onOpenCommit
            })
          )
        }
        if (props.commitPanelOpen === true) {
          children.push(
            h(CommitPanel, {
              key: 'commitpanel',
              t: t,
              sessionId: props.sessionId,
              detached: Boolean(state && state.detached),
              lastCommit: state && state.commits && state.commits.length > 0 ? state.commits[0] : null,
              onUndone: props.onCommitUndone,
              githubNetwork: props.githubNetwork,
              onRetestNetwork: props.onGithubNetworkReload,
              githubLogin: props.github && props.github.ok === true && props.github.signedIn === true && props.github.account ? toText(props.github.account.login) : '',
              githubIdentity: Boolean(props.github && props.github.ok === true && props.github.config && props.github.config.useGithubIdentity === true),
              onGithubIdentity: props.onGithubIdentity,
              countsAll: toNumber(state && state.counts && state.counts.all) || 0,
              countsStaged: toNumber(state && state.counts && state.counts.staged) || 0,
              ahead: toNumber(state && state.ahead) || 0,
              upstream: state ? toText(state.upstream) : '',
              onClose: props.onCloseCommitPanel,
              onDone: props.onCommitDone,
              onCommitted: props.onCommitCommitted,
              onPushed: props.onPushDone
            })
          )
        }

        var panel = h(
          'div',
          {
            className: 'gitbar-panel' + (props.panelClass ? ' ' + props.panelClass : ''),
            style: style,
            role: 'dialog',
            'aria-label': t('changes'),
            'data-dsh-git-bar': 'panel',
            onAnimationEnd: function (event) {
              try {
                if (!event || event.target !== event.currentTarget) return
                if (typeof props.onPanelEntered === 'function') props.onPanelEntered()
              } catch (error) {
                /* ignore */
              }
            }
          },
          children
        )
        return Guard
          ? h(
            Guard,
            { fallback: h('div', { className: 'gitbar-panel', style: style, role: 'dialog' }, h('div', { className: 'gitbar-empty' }, t('error'))) },
            panel
          )
          : panel
      } catch (error) {
        return h('div', { className: 'gitbar-panel', style: style, role: 'dialog' }, h('div', { className: 'gitbar-empty' }, t('error')))
      }
    }

    /**
     * The registered slot entry: compact pill + anchored popover.
     * Hooks are unconditional; every listener, timer, observer and request is
     * torn down, and the render body cannot throw into the slot.
     */
    function GitCapsule(props) {
      var safeProps = props && typeof props === 'object' ? props : {}
      var t = typeof safeProps.t === 'function' ? safeProps.t : translate
      var sessionId = sessionIdOf(safeProps)

      var sessionRef = useRef(sessionId)
      sessionRef.current = sessionId
      var rootRef = useRef(null)
      var triggerRef = useRef(null)
      var stateAbortRef = useRef(null)
      var containingBlockRef = useRef(null)
      var mountedRef = useRef(true)
      var closeTimerRef = useRef(null)
      var flashTimerRef = useRef(null)
      var settleRef = useRef(null)
      var previousCountRef = useRef(-1)

      var dataHook = useState(null)
      var data = dataHook[0]
      var setData = dataHook[1]
      var failedHook = useState(false)
      var failed = failedHook[0]
      var setFailed = failedHook[1]
      var openHook = useState(false)
      var open = openHook[0]
      var setOpen = openHook[1]
      var closingHook = useState(false)
      var closing = closingHook[0]
      var setClosing = closingHook[1]
      var enteredHook = useState(false)
      var entered = enteredHook[0]
      var setEntered = enteredHook[1]
      var posHook = useState(null)
      var pos = posHook[0]
      var setPos = posHook[1]
      var viewHook = useState(LIST_VIEW)
      var view = viewHook[0]
      var setView = viewHook[1]
      var commitReturnViewRef = useRef(LIST_VIEW)
      var commitsHook = useState(false)
      var commitsOpen = commitsHook[0]
      var setCommitsOpen = commitsHook[1]
      var tokenHook = useState(0)
      var token = tokenHook[0]
      var setToken = tokenHook[1]
      var branchesTokenHook = useState(0)
      var branchesToken = branchesTokenHook[0]
      var setBranchesToken = branchesTokenHook[1]
      var graphTokenHook = useState(0)
      var graphToken = graphTokenHook[0]
      var setGraphToken = graphTokenHook[1]
      var worktreeTokenHook = useState(0)
      var worktreeToken = worktreeTokenHook[0]
      var setWorktreeToken = worktreeTokenHook[1]
      var stashTokenHook = useState(0)
      var stashToken = stashTokenHook[0]
      var setStashToken = stashTokenHook[1]
      var wideMode = Boolean(view && (view.mode === 'graph' || view.mode === 'worktrees'))
      var viewMode = view && typeof view.mode === 'string' ? view.mode : 'list'
      var flashHook = useState('')
      var flash = flashHook[0]
      var setFlash = flashHook[1]
      var pulseHook = useState(false)
      var pulse = pulseHook[0]
      var setPulse = pulseHook[1]
      var bodyAnimHook = useState('')
      var bodyAnim = bodyAnimHook[0]
      var setBodyAnim = bodyAnimHook[1]
      var bodyKeyHook = useState(0)
      var bodyKey = bodyKeyHook[0]
      var setBodyKey = bodyKeyHook[1]
      var pendingHook = useState(true)
      var pending = pendingHook[0]
      var setPending = pendingHook[1]
      var retryTimerRef = useRef(null)
      var retryIndexRef = useRef(0)
      var pendingSinceRef = useRef(Date.now())
      var settledRef = useRef(false)
      var slowTimerRef = useRef(null)
      var slowActiveRef = useRef(false)
      var githubHook = useState(null)
      var githubStatus = githubHook[0]
      var setGithubStatus = githubHook[1]
      var githubAbortRef = useRef(null)
      var networkHook = useState(null)
      var githubNetwork = networkHook[0]
      var setGithubNetwork = networkHook[1]
      var networkAbortRef = useRef(null)
      var networkSeqRef = useRef(0)
      var commitPanelHook = useState(false)
      var commitPanelOpen = commitPanelHook[0]
      var setCommitPanelOpen = commitPanelHook[1]

      function clearRetryTimer() {
        try {
          if (retryTimerRef.current !== null) clearTimeout(retryTimerRef.current)
        } catch (error) {
          /* ignore */
        }
        retryTimerRef.current = null
      }

      /** One step of the 400/800/1600/3000/5000ms backoff (~10s total). */
      function scheduleRetry() {
        var index = retryIndexRef.current
        if (index >= RETRY_DELAYS.length) return false
        retryIndexRef.current = index + 1
        clearRetryTimer()
        retryTimerRef.current = setTimeout(function () {
          retryTimerRef.current = null
          if (!mountedRef.current) return
          try {
            loadRef.current(true)
          } catch (error) {
            /* ignore */
          }
        }, RETRY_DELAYS[index])
        return true
      }

      function clearSlowRetry() {
        slowActiveRef.current = false
        try {
          if (slowTimerRef.current !== null) clearTimeout(slowTimerRef.current)
        } catch (error) {
          /* ignore */
        }
        slowTimerRef.current = null
      }

      /** While nothing definitive arrived, keep a quiet retry every 30s. */
      function scheduleSlowRetry() {
        if (slowTimerRef.current !== null) return
        slowActiveRef.current = true
        slowTimerRef.current = setTimeout(function () {
          slowTimerRef.current = null
          if (!mountedRef.current) return
          try {
            loadRef.current(true)
          } catch (error) {
            /* ignore */
          }
        }, SLOW_RETRY_MS)
      }

      // Mirror the module-level clone job so the popover can be closed while the
      // poll keeps running here (the capsule outlives the panel).

      function loadGithubStatus() {
        try {
          if (githubAbortRef.current) githubAbortRef.current()
        } catch (error) {
          /* ignore */
        }
        githubAbortRef.current = requestJson(
          withQuery(GITHUB_STATUS_URL, [{ key: 'session', value: sessionRef.current }]),
          null,
          function (result) {
            if (!mountedRef.current) return
            githubAbortRef.current = null
          try {
            if (networkAbortRef.current) networkAbortRef.current()
          } catch (error) {
            /* ignore */
          }
          networkAbortRef.current = null
            if (result && typeof result === 'object' && result.ok === true) setGithubStatus(result)
            else setGithubStatus({ ok: false })
          }
        )
      }

      function loadGithubNetwork(force) {
        try {
          if (networkAbortRef.current) networkAbortRef.current()
        } catch (error) {
          /* ignore */
        }
        networkSeqRef.current += 1
        var networkSeq = networkSeqRef.current
        networkAbortRef.current = fetchGithubNetwork(sessionRef.current, force === true, function (result) {
          if (!mountedRef.current || networkSeq !== networkSeqRef.current) return
          networkAbortRef.current = null
          setGithubNetwork(result || null)
        })
      }

      function onGithubStatus(result) {
        if (result && typeof result === 'object' && result.ok === true) setGithubStatus(result)
        else loadGithubStatus()
      }

      function onGithubIdentity(next) {
        var wanted = next === true
        setGithubStatus(function (previous) {
          if (!(previous && previous.ok === true)) return previous
          var config = previous.config && typeof previous.config === 'object' ? previous.config : {}
          var copy = {}
          for (var key in config) {
            if (Object.prototype.hasOwnProperty.call(config, key)) copy[key] = config[key]
          }
          copy.useGithubIdentity = wanted
          return {
            ok: true,
            signedIn: previous.signedIn === true,
            account: previous.account || null,
            tokenKind: previous.tokenKind || null,
            connectedAt: previous.connectedAt || null,
            config: copy
          }
        })
        requestJson(
          withQuery(GITHUB_CONFIG_URL, [{ key: 'session', value: sessionRef.current }]),
          { method: 'POST', body: JSON.stringify({ useGithubIdentity: wanted }) },
          function (result) {
            if (!mountedRef.current) return
            if (result && result.ok === true && result.config) {
              setGithubStatus(function (previous) {
                if (!(previous && previous.ok === true)) return previous
                var next2 = {}
                for (var key in previous) {
                  if (Object.prototype.hasOwnProperty.call(previous, key)) next2[key] = previous[key]
                }
                next2.config = result.config
                return next2
              })
              return
            }
            flashMessage(t('githubSettingsFailed'))
            loadGithubStatus()
          }
        )
      }

      function loadState(brief) {
        try {
          if (stateAbortRef.current) stateAbortRef.current()
        } catch (error) {
          /* ignore */
        }
        stateAbortRef.current = null
        var session = toText(sessionRef.current)
        // Without a Session id the Host could only answer for its own cwd.
        if (!session) {
          setPending(true)
          setFailed(false)
          return
        }
        var stateUrl = brief === true
          ? withQuery(STATE_URL, [
            { key: 'session', value: session },
            { key: 'brief', value: '1' }
          ])
          : withQuery(STATE_URL, [{ key: 'session', value: session }])
        stateAbortRef.current = requestJsonShared(stateUrl, function (payload) {
          if (!mountedRef.current) return
          var reason = toText(payload && payload.reason)
          if (!payload || payload.ok !== true) {
            var withinWindow = Date.now() - pendingSinceRef.current < RETRY_WINDOW_MS
            var retryable = reason === 'session-pending' || (reason === 'not-a-repository' && withinWindow)
            if (retryable && scheduleRetry()) {
              // After a settled result a transient pending must not blank the pill.
              if (!settledRef.current) setPending(true)
              return
            }
            if (reason === 'session-pending') {
              // Still not ready after the window: settle on the neutral failure.
              settledRef.current = true
              clearRetryTimer()
              setPending(false)
              setData({ ok: false, reason: 'not-a-repository', detail: toText(payload && payload.detail) })
              setFailed(false)
              scheduleSlowRetry()
              return
            }
          }
          settledRef.current = true
          clearRetryTimer()
          setPending(false)
          if (!payload || payload.ok !== true) scheduleSlowRetry()
          else clearSlowRetry()
          if (payload.ok === true || payload.ok === false) {
            setData(payload)
            setFailed(false)
          } else {
            setFailed(true)
            scheduleSlowRetry()
          }
        })
      }
      var loadRef = useRef(loadState)
      loadRef.current = loadState

      function clearCloseTimer() {
        try {
          if (closeTimerRef.current !== null) clearTimeout(closeTimerRef.current)
        } catch (error) {
          /* ignore */
        }
        closeTimerRef.current = null
      }

      function clearFlashTimer() {
        try {
          if (flashTimerRef.current !== null) clearTimeout(flashTimerRef.current)
        } catch (error) {
          /* ignore */
        }
        flashTimerRef.current = null
      }

      function finishClose() {
        clearCloseTimer()
        setOpen(false)
        setClosing(false)
        setEntered(false)
        setView(LIST_VIEW)
        setCommitsOpen(false)
        setBodyAnim('')
      }

      // 1. Mount/unmount bookkeeping: stop in-flight work and every timer.
      useEffect(function () {
        mountedRef.current = true
        var unwatchMotion = watchReducedMotion()
        return function () {
          mountedRef.current = false
          try {
            unwatchMotion()
          } catch (error) {
            /* ignore */
          }
          clearCloseTimer()
          clearFlashTimer()
          clearRetryTimer()
          clearSlowRetry()
          try {
            if (githubAbortRef.current) githubAbortRef.current()
          } catch (error) {
            /* ignore */
          }
          githubAbortRef.current = null
          try {
            if (stateAbortRef.current) stateAbortRef.current()
          } catch (error) {
            /* ignore */
          }
          stateAbortRef.current = null
        }
      }, [])

      // 2. Fetch on mount and whenever the Session changes.
      useEffect(function () {
        if (sessionId) lastCapsuleSessionId = sessionId
        pendingSinceRef.current = Date.now()
        retryIndexRef.current = 0
        settledRef.current = false
        clearRetryTimer()
        clearSlowRetry()
        setPending(true)
        setData(null)
        setFailed(false)
        setView(LIST_VIEW)
        setCommitsOpen(false)
        setBodyAnim('')
        clearFlashTimer()
        setFlash('')
        loadRef.current(true)
        loadGithubStatus()
        loadGithubNetwork(false)
        return function () {
          try {
            if (stateAbortRef.current) stateAbortRef.current()
          } catch (error) {
            /* ignore */
          }
          stateAbortRef.current = null
        }
      }, [sessionId])

      // 3. Fetch whenever the panel opens.
      useEffect(function () {
        if (!open || closing) return undefined
        loadRef.current(false)
        loadGithubStatus()
        loadGithubNetwork(false)
        return undefined
      }, [open])

      // 4. Poll: 20s collapsed, 5s expanded, paused while the tab is hidden.
      useEffect(function () {
        var timer = null
        function tick() {
          try {
            if (typeof document !== 'undefined' && document.hidden === true) return
          } catch (error) {
            /* treat as visible */
          }
          if (slowActiveRef.current) return
          loadRef.current(!open)
        }
        function arm() {
          if (timer !== null) {
            try {
              clearInterval(timer)
            } catch (error) {
              /* ignore */
            }
            timer = null
          }
          timer = setInterval(tick, open ? POLL_EXPANDED : POLL_COLLAPSED)
        }
        function onVisibility() {
          try {
            if (typeof document !== 'undefined' && document.hidden === true) return
          } catch (error) {
            /* treat as visible */
          }
          tick()
          arm()
        }
        arm()
        try {
          document.addEventListener('visibilitychange', onVisibility)
        } catch (error) {
          /* ignore */
        }
        return function () {
          try {
            document.removeEventListener('visibilitychange', onVisibility)
          } catch (error) {
            /* ignore */
          }
          if (timer !== null) {
            try {
              clearInterval(timer)
            } catch (error) {
              /* ignore */
            }
          }
          timer = null
        }
      }, [open])

      // 5. Keep the fixed popover anchored to the pill.
      useEffect(function () {
        if (!open) return undefined
        function update(remeasure) {
          try {
            var element = triggerRef.current
            if (!element) return
            if (remeasure === true) containingBlockRef.current = fixedContainingBlock(element)
            setPos(computeAnchor(element, containingBlockRef.current, wideMode))
          } catch (error) {
            /* keep the last position */
          }
        }
        function onResize() {
          update(true)
        }
        function onScroll() {
          update(false)
        }
        // Track the column while the right Sidebar opens/closes: the pill moves
        // left, so a single measurement would leave the panel covering it.
        var settleFrames = []
        var settleTimers = []
        function settleAnchor() {
          update(true)
          try {
            if (typeof requestAnimationFrame === 'function') {
              for (var frameAt = 0; frameAt < 10; frameAt += 1) {
                settleFrames.push(
                  requestAnimationFrame(function () {
                    update(true)
                  })
                )
              }
            }
          } catch (error) {
            /* frames are best-effort */
          }
          try {
            settleTimers.push(setTimeout(function () {
              update(true)
            }, 180))
            settleTimers.push(setTimeout(function () {
              update(true)
            }, 360))
          } catch (error) {
            /* timers are best-effort */
          }
        }
        settleRef.current = settleAnchor
        var observer = null
        try {
          var pill = triggerRef.current
          var host = pill && pill.parentElement ? pill.parentElement : pill
          if (host && typeof ResizeObserver === 'function') {
            observer = new ResizeObserver(function () {
              update(true)
            })
            observer.observe(host)
          }
        } catch (error) {
          observer = null
        }
        update(true)
        try {
          window.addEventListener('resize', onResize)
          window.addEventListener('scroll', onScroll, true)
        } catch (error) {
          /* ignore */
        }
        return function () {
          settleRef.current = null
          for (var frameIndex = 0; frameIndex < settleFrames.length; frameIndex += 1) {
            try {
              if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(settleFrames[frameIndex])
            } catch (error) {
              /* ignore */
            }
          }
          settleFrames.length = 0
          for (var timerIndex = 0; timerIndex < settleTimers.length; timerIndex += 1) {
            try {
              clearTimeout(settleTimers[timerIndex])
            } catch (error) {
              /* ignore */
            }
          }
          settleTimers.length = 0
          try {
            if (observer) observer.disconnect()
          } catch (error) {
            /* ignore */
          }
          observer = null
          try {
            window.removeEventListener('resize', onResize)
            window.removeEventListener('scroll', onScroll, true)
          } catch (error) {
            /* ignore */
          }
        }
      }, [open, wideMode])

      // 6. Close on outside click or Escape.
      useEffect(function () {
        if (!open) return undefined
        function onPointerDown(event) {
          try {
            var root = rootRef.current
            var target = event ? event.target : null
            if (root && target && typeof root.contains === 'function' && root.contains(target)) return
            closePanel()
          } catch (error) {
            finishClose()
          }
        }
        function onKeyDown(event) {
          try {
            if (!event) return
            var key = event.key
            if (key === 'Escape' || key === 'Esc' || event.keyCode === 27) {
              if (popLevel()) {
                if (typeof event.preventDefault === 'function') event.preventDefault()
                if (typeof event.stopPropagation === 'function') event.stopPropagation()
                return
              }
              closePanel()
              if (triggerRef.current && typeof triggerRef.current.focus === 'function') triggerRef.current.focus()
            }
          } catch (error) {
            /* ignore */
          }
        }
        try {
          document.addEventListener('mousedown', onPointerDown, true)
          document.addEventListener('keydown', onKeyDown, true)
        } catch (error) {
          /* ignore */
        }
        return function () {
          try {
            document.removeEventListener('mousedown', onPointerDown, true)
            document.removeEventListener('keydown', onKeyDown, true)
          } catch (error) {
            /* ignore */
          }
        }
      }, [open, closing, viewMode, commitPanelOpen])

      // 7. Pulse the pill's count when the number changes.
      useEffect(function () {
        try {
          var state = data && data.ok === true ? data : null
          if (!state) return undefined
          var total = toNumber((state.counts || {}).all)
          if (total === null) return undefined
          var previous = previousCountRef.current
          previousCountRef.current = total
          if (previous < 0 || previous === total || REDUCED_MOTION) return undefined
          setPulse(true)
          var timer = setTimeout(function () {
            if (mountedRef.current) setPulse(false)
          }, motionMs(120))
          return function () {
            try {
              clearTimeout(timer)
            } catch (error) {
              /* ignore */
            }
          }
        } catch (error) {
          return undefined
        }
      }, [data])

      function closePanel() {
        setCommitPanelOpen(false)
        if (!open || closing) return
        if (motionMs(PANEL_EXIT_MS) === 0) {
          finishClose()
          return
        }
        setClosing(true)
        clearCloseTimer()
        closeTimerRef.current = setTimeout(function () {
          if (mountedRef.current) finishClose()
        }, PANEL_EXIT_MS)
      }

      function onToggle() {
        try {
          if (closing) {
            clearCloseTimer()
            setClosing(false)
            setEntered(false)
            return
          }
          if (open) {
            closePanel()
            return
          }
          clearCloseTimer()
          setEntered(false)
          var element = triggerRef.current
          containingBlockRef.current = fixedContainingBlock(element)
          setPos(computeAnchor(element, containingBlockRef.current))
          setView(LIST_VIEW)
          setCommitsOpen(false)
          setBodyAnim('')
          setOpen(true)
        } catch (error) {
          setOpen(true)
        }
      }

      // The hero-row "工作树" entry drives this capsule (same row) instead of
      // carrying a second copy of the manager.
      useEffect(function () {
        var unsubscribe = gitbarWorktreePanelStore.subscribe(function (next) {
          try {
            if (!next || next.open !== true) return
            var wanted = toText(next.sessionId)
            if (wanted !== '' && wanted !== toText(sessionRef.current)) return
            closeWorktreePanel()
            clearCloseTimer()
            setEntered(false)
            var element = triggerRef.current
            containingBlockRef.current = fixedContainingBlock(element)
            setPos(computeAnchor(element, containingBlockRef.current, true))
            setView({ mode: 'worktrees' })
            setCommitsOpen(false)
            setBodyAnim('')
            setBodyKey(function (value) { return value + 1 })
            setWorktreeToken(function (value) { return value + 1 })
            setOpen(true)
          } catch (error) {
            /* ignore */
          }
        })
        return function () {
          try {
            unsubscribe()
          } catch (error) {
            /* ignore */
          }
        }
      }, [])

      function onRefresh() {
        loadRef.current()
        if (view && view.mode === 'review') setToken(function (value) { return value + 1 })
        if (view && view.mode === 'branches') setBranchesToken(function (value) { return value + 1 })
        if (view && view.mode === 'graph') setGraphToken(function (value) { return value + 1 })
        if (view && view.mode === 'worktrees') setWorktreeToken(function (value) { return value + 1 })
        if (view && view.mode === 'stash') setStashToken(function (value) { return value + 1 })
      }

      function onTogglePicker() {
        try {
          setView(view && view.mode === 'branches' ? LIST_VIEW : { mode: 'branches' })
        } catch (error) {
          setView(LIST_VIEW)
        }
      }

      function onOpenGraph() {
        try {
          var leavingGraph = Boolean(view && view.mode === 'graph')
          setView(leavingGraph ? LIST_VIEW : { mode: 'graph' })
          setBodyAnim(motionMs(DETAIL_MS) === 0 ? '' : leavingGraph ? 'gitbar-body-back' : 'gitbar-body-forward')
          setBodyKey(function (value) { return value + 1 })
        } catch (error) {
          setView(LIST_VIEW)
        }
      }

      function onOpenWorktrees() {
        try {
          var leaving = Boolean(view && view.mode === 'worktrees')
          setView(leaving ? LIST_VIEW : { mode: 'worktrees' })
          setBodyAnim(motionMs(DETAIL_MS) === 0 ? '' : leaving ? 'gitbar-body-back' : 'gitbar-body-forward')
          setBodyKey(function (value) { return value + 1 })
          if (!leaving) setWorktreeToken(function (value) { return value + 1 })
        } catch (error) {
          setView(LIST_VIEW)
        }
      }

      function onOpenStashes() {
        try {
          var leaving = Boolean(view && view.mode === 'stash')
          setView(leaving ? LIST_VIEW : { mode: 'stash' })
          setBodyAnim(motionMs(DETAIL_MS) === 0 ? '' : leaving ? 'gitbar-body-back' : 'gitbar-body-forward')
          setBodyKey(function (value) { return value + 1 })
          if (!leaving) setStashToken(function (value) { return value + 1 })
        } catch (error) {
          setView(LIST_VIEW)
        }
      }

      /** Escape pops one level: any sub-body returns to the list first. */
      function popLevel() {
        try {
          if (activeSearchEsc && activeSearchEsc()) return true
          if (activeConfirmDismiss) {
            activeConfirmDismiss()
            return true
          }
          if (commitPanelOpen) {
            setCommitPanelOpen(false)
            return true
          }
          if (viewMode !== 'list') {
            if (viewMode === 'commit' && typeof onCommitBack === 'function') {
              onCommitBack()
              return true
            }
            setView(LIST_VIEW)
            setBodyAnim(motionMs(DETAIL_MS) === 0 ? '' : 'gitbar-body-back')
            setBodyKey(function (value) { return value + 1 })
            return true
          }
        } catch (error) {
          return false
        }
        return false
      }

      function onListChanged() {
        try {
          loadRef.current(false)
        } catch (error) {
          /* ignore */
        }
      }

      function onCommitUndone(result) {
        try {
          setCommitPanelOpen(false)
          var safe = result && typeof result === 'object' ? result : {}
          flashMessage(t('undone') + (toText(safe.undone) ? ' ' + toText(safe.undone) : ''))
          loadRef.current(false)
          setGraphToken(function (value) { return value + 1 })
        } catch (error) {
          /* the commit is already undone */
        }
      }

      function onGraphSwitched() {
        try {
          loadRef.current()
        } catch (error) {
          /* ignore */
        }
      }

      function onOpenCommitPanel() {
        try {
          setCommitPanelOpen(true)
        } catch (error) {
          /* ignore */
        }
      }

      function onCloseCommitPanel() {
        try {
          setCommitPanelOpen(false)
        } catch (error) {
          /* ignore */
        }
      }

      /** Commit accepted by the panel: close it and celebrate. */
      function onCommitDone(result) {
        try {
          setCommitPanelOpen(false)
          var safe = result && typeof result === 'object' ? result : {}
          var short = toText(safe.short)
          var subject = toText(safe.subject)
          if (subject.length > 48) subject = subject.slice(0, 48) + '…'
          if (safe.committed === false) {
            flashMessage(t('pushedCount').replace('{n}', String(toNumber(safe.ahead) || 0)))
          } else if (safe.pushed === true) {
            flashMessage(t('committedPushed') + (short ? ' ' + short : '') + (subject ? ' · ' + subject : ''))
          } else {
            flashMessage(t('committed') + (short ? ' ' + short : ''))
          }
          loadRef.current()
          setGraphToken(function (value) { return value + 1 })
        } catch (error) {
          /* the commit itself already happened */
        }
      }

      /** Partial success: the commit exists, the panel explains the push. */
      function onCommitCommitted(result) {
        try {
          var safe = result && typeof result === 'object' ? result : {}
          if (toText(safe.createdBranch)) setBranchesToken(function (value) { return value + 1 })
          loadRef.current()
        } catch (error) {
          /* ignore */
        }
      }

      /** A retried push landed: close and flash where it went. */
      function onPushDone(result, branchName) {
        try {
          setCommitPanelOpen(false)
          var safe = result && typeof result === 'object' ? result : {}
          var where = toText(safe.upstream) || toText(branchName)
          flashMessage(t('pushed') + (where ? ' · ' + where : ''))
          loadRef.current()
          setGraphToken(function (value) { return value + 1 })
        } catch (error) {
          /* the push itself already happened */
        }
      }

      function onSwitched(branchName) {
        try {
          setBranchesToken(function (value) { return value + 1 })
          setView(LIST_VIEW)
          loadRef.current()
          flashMessage(t('switched') + ' ' + toText(branchName))
        } catch (error) {
          /* the switch itself already happened */
        }
      }

      function onOpenCommit(commit, fromMode) {
        try {
          var safe = commit && typeof commit === 'object' ? commit : {}
          var hash = toText(safe.full) || toText(safe.hash)
          if (!hash) return
          commitReturnViewRef.current = fromMode === 'graph' ? { mode: 'graph' } : LIST_VIEW
          setView({ mode: 'commit', hash: hash, iso: toText(safe.iso), when: toText(safe.when) })
          setBodyAnim(motionMs(DETAIL_MS) === 0 ? '' : 'gitbar-body-forward')
          setBodyKey(function (value) { return value + 1 })
        } catch (error) {
          /* stay on the list */
        }
      }

      function onCommitBack() {
        var returnView = commitReturnViewRef.current && commitReturnViewRef.current.mode === 'graph' ? { mode: 'graph' } : LIST_VIEW
        commitReturnViewRef.current = LIST_VIEW
        setView(returnView)
        setBodyAnim(motionMs(DETAIL_MS) === 0 ? '' : 'gitbar-body-back')
        setBodyKey(function (value) { return value + 1 })
        loadRef.current()
      }

      function onBodyAnimEnd() {
        setBodyAnim('')
      }

      function onOpenFile(file, groupKey) {
        try {
          var target = file && typeof file === 'object' ? file : {}
          var path = toText(target.path)
          if (!path) return
          handToReview({
            mode: 'worktree',
            path: path,
            staged: groupKey === 'staged',
            untracked: groupKey === 'untracked' || target.untracked === true,
            sessionId: sessionRef.current
          })
        } catch (error) {
          /* stay on the list */
        }
      }

      function onCommitFile(target) {
        try {
          var safe = target && typeof target === 'object' ? target : {}
          var path = toText(safe.path)
          if (!path) return
          handToReview({
            mode: 'commit',
            path: path,
            hash: toText(safe.hash),
            hashShort: toText(safe.hashShort),
            iso: toText(safe.iso),
            when: toText(safe.when),
            sessionId: sessionRef.current
          })
        } catch (error) {
          /* ignore */
        }
      }

      /**
       * One hand-off path for both review kinds: open the Sidebar tab (or the
       * in-panel review when it is unavailable) and keep the popover open, so
       * the next file is one click away; the flash confirms where it went.
       */
      function handToReview(review) {
        var handed = false
        try {
          handed = openSidebarReview(review)
        } catch (error) {
          handed = false
        }
        if (handed) {
          flashMessage(t('reviewOpened'))
          try {
            if (settleRef.current) settleRef.current()
          } catch (error) {
            /* ignore */
          }
          return
        }
        setView({
          mode: 'review',
          path: review.path,
          hash: review.hash,
          hashShort: review.hashShort,
          staged: review.staged === true,
          untracked: review.untracked === true
        })
        setToken(function (value) { return value + 1 })
      }

      function flashMessage(text) {
        try {
          setFlash(toText(text))
          clearFlashTimer()
          flashTimerRef.current = setTimeout(function () {
            if (mountedRef.current) setFlash('')
          }, FLASH_MS)
        } catch (error) {
          /* ignore */
        }
      }

      function onBack() {
        setView(LIST_VIEW)
        loadRef.current()
      }

      try {
        var state = data && data.ok === true ? data : null
        var notRepo = Boolean(data && data.ok === false)
        var counts = (state && state.counts) || {}
        var all = toNumber(counts.all) || 0
        var conflicts = toNumber(counts.conflicted) || 0

        var dotClass = 'gitbar-dot'
        if (failed) dotClass += ' gitbar-dot-error'
        else if (conflicts > 0) dotClass += ' gitbar-dot-error'
        else if (all > 0) dotClass += ' gitbar-dot-warn'

        var countClass = 'gitbar-count'
        if (conflicts > 0) countClass += ' gitbar-count-error'
        else if (all > 0) countClass += ' gitbar-count-warn'
        if (pulse) countClass += ' gitbar-pulse'

        var pillBranch = ''
        if (pending) pillBranch = '…'
        else if (state) {
          pillBranch = state.detached ? 'HEAD@' + toText(state.head) : toText(state.branch) || toText(state.head)
        }

        var title = pending ? t('identifyingWorkspace') : pillTitle(state, notRepo, failed)

        var pill = h(
          'button',
          {
            type: 'button',
            ref: triggerRef,
            className: 'gitbar-pill' + (open ? ' gitbar-pill-open' : ''),
            title: title,
            'aria-label': title,
            'aria-haspopup': 'true',
            'aria-expanded': open ? 'true' : 'false',
            onClick: onToggle
          },
          h('span', { className: 'gitbar-glyph', 'aria-hidden': 'true' }, branchGlyph(12)),
          pending
            ? h('span', { className: 'gitbar-branch gitbar-branch-muted' }, pillBranch)
            : notRepo
              ? h('span', { className: 'gitbar-branch gitbar-branch-muted' }, t('notRepo'))
              : pillBranch
                ? h('span', { className: 'gitbar-branch' }, pillBranch)
                : null,
          h('span', { className: dotClass, 'aria-hidden': 'true' }),
          state ? h('span', { className: countClass }, String(all)) : null
        )

        var panelClass = stateFor(open || closing, closing).className
        if (entered && panelClass === 'gitbar-panel-anim') panelClass = ''

        var panel = null
        if ((open || closing) && pos) {
          panel = h(GitPanel, {
            key: 'panel',
            t: t,
            data: data,
            failed: failed,
            pos: pos,
            view: view,
            token: token,
            branchesToken: branchesToken,
            graphToken: graphToken,
            worktreeToken: worktreeToken,
            stashToken: stashToken,
            sessionId: sessionId,
            commitsOpen: commitsOpen,
            flash: flash,
            panelClass: panelClass,
            bodyAnim: bodyAnim,
            bodyKey: bodyKey,
            onToggleCommits: function () {
              setCommitsOpen(function (value) { return !value })
            },
            onClose: closePanel,
            onRefresh: onRefresh,
            onBack: onBack,
            onOpenFile: onOpenFile,
            onOpenCommit: onOpenCommit,
            onCommitBack: onCommitBack,
            onCommitFile: onCommitFile,
            onTogglePicker: onTogglePicker,
            onOpenGraph: onOpenGraph,
            onOpenWorktrees: onOpenWorktrees,
            onOpenStashes: onOpenStashes,
            github: githubStatus,
            githubNetwork: githubNetwork,
            onGithubNetworkReload: function () {
              loadGithubNetwork(true)
            },
            cloneEntry: heroRegistered !== true,
            onOpenClonePanel: function () {
              openGithubClonePanel(sessionRef.current)
            },
            onGithubStatus: onGithubStatus,
            onGithubReload: loadGithubStatus,
            onGithubIdentity: onGithubIdentity,
            commitPanelOpen: commitPanelOpen,
            onListChanged: onListChanged,
            onFlash: flashMessage,
            onCommitUndone: onCommitUndone,
            onCommitPanel: onOpenCommitPanel,
            onCloseCommitPanel: onCloseCommitPanel,
            onCommitDone: onCommitDone,
            onCommitCommitted: onCommitCommitted,
            onPushDone: onPushDone,
            onOpenPicker: onTogglePicker,
            onGraphSwitched: onGraphSwitched,
            onSwitched: onSwitched,
            onBodyAnimEnd: onBodyAnimEnd,
            onPanelEntered: function () {
              setEntered(true)
            }
          })
        }

        return h(
          'span',
          { className: 'gitbar-root', ref: rootRef },
          h('style', { key: 'gitbar-style' }, CSS),
          pill,
          panel
        )
      } catch (error) {
        // Last resort: keep a harmless pill; the hero entry owns the clone dialog.
        return h('span', { className: 'gitbar-root' }, h('style', { key: 'gitbar-style' }, CSS), h('span', { className: 'gitbar-pill', title: translate('error') }, branchGlyph(12)))
      }
    }

    // ── plugin registration ───────────────────────────────────────────────
    function apply(ctx) {
      // The sidebar owns the panel-row button, so a right-click on its padding or
      // label never reaches the slot component. Capture it here: any button that
      // contains our glyph is our row.
      try {
        if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
          var onSidebarContextMenu = function (event) {
            try {
              if (!event || event.defaultPrevented) return
              var target = event.target
              var button = target && typeof target.closest === 'function' ? target.closest('button') : null
              if (!button || typeof button.querySelector !== 'function') return
              if (!button.querySelector('.gitbar-side-icon')) return
              if (typeof event.preventDefault === 'function') event.preventDefault()
              if (typeof event.stopPropagation === 'function') event.stopPropagation()
              var rect = null
              try {
                if (typeof button.getBoundingClientRect === 'function') rect = button.getBoundingClientRect()
              } catch (error) {
                rect = null
              }
              gitbarSideMenuStore.set({ open: true, x: toNumber(event.clientX) || 0, y: toNumber(event.clientY) || 0, rect: rect })
            } catch (error) {
              /* a broken click must not break the rail */
            }
          }
          document.addEventListener('contextmenu', onSidebarContextMenu, true)
          if (ctx && typeof ctx.effect === 'function') {
            ctx.effect(function () {
              return function () {
                try {
                  document.removeEventListener('contextmenu', onSidebarContextMenu, true)
                } catch (error) {
                  /* ignore */
                }
              }
            })
          }
        }
      } catch (error) {
        /* outside a browser document */
      }
      try {
        requestJson(withQuery(LOCAL_BASE + '/roots', [{ key: 'session', value: lastCapsuleSessionId }]), null, function (result) {
          if (result && result.ok === true && result.config && (result.config.uiMode === 'local' || result.config.uiMode === 'github')) {
            gitbarUiModeStore.set({ mode: result.config.uiMode, config: result.config })
          }
        })
      } catch (error) {
        /* the persisted mode is optional */
      }
      // Warm the local scan cache in the background so the panel is instant the
      // first time the user switches to it.
      try {
        var warmLocal = function () {
          requestJson(LOCAL_BASE + '/repos', null, function (result) {
            if (result && result.ok === true && Array.isArray(result.repos)) {
              gitbarLocalViewCache.scan = { repos: result.repos, scanned: result.scanned || null }
              gitbarLocalViewCache.scanAt = Date.now()
            }
          })
        }
        // Delay the optional repository scan until boot has settled and the page
        // is visible; it must never compete with the first paint.
        var warmTimer = setTimeout(function () {
          try {
            if (typeof document !== 'undefined' && document.hidden === true) return
          } catch (error) {
            /* treat as visible */
          }
          warmLocal()
        }, 5000)
        if (ctx && typeof ctx.effect === 'function') {
          ctx.effect(function () {
            return function () {
              clearTimeout(warmTimer)
            }
          })
        }
      } catch (error) {
        /* preloading is optional */
      }
      try {
        rootCtx = ctx || null
        bindTranslator()
        if (!ctx || !ctx.slots || typeof ctx.slots.inject !== 'function' || typeof ctx.slots.register !== 'function') return

        ctx.slots.inject(SLOT, function () {
          return ctx.slots.register(
            { name: SLOT, id: ENTRY_ID, order: 40 },
            function (slotProps) {
              var merged = {}
              try {
                if (slotProps && typeof slotProps === 'object') {
                  for (var key in slotProps) {
                    if (Object.prototype.hasOwnProperty.call(slotProps, key)) merged[key] = slotProps[key]
                  }
                }
              } catch (error) {
                merged = {}
              }
              merged.t = translate
              return h(GitCapsule, merged)
            }
          )
        })

        // New-conversation hero: the official place next to the workspace picker.
        // List slots only: single slots are owned by the host and must not be taken over.
        try {
          ctx.slots.inject(HERO_SLOT, function () {
            return ctx.slots.register(
              { name: HERO_SLOT, id: ENTRY_ID + ':github-clone', order: HERO_ORDER },
              function (slotProps) {
                var heroProps = {}
                try {
                  if (slotProps && typeof slotProps === 'object') {
                    for (var heroKey in slotProps) {
                      if (Object.prototype.hasOwnProperty.call(slotProps, heroKey)) heroProps[heroKey] = slotProps[heroKey]
                    }
                  }
                } catch (error) {
                  heroProps = {}
                }
                heroProps.t = translate
                heroProps.sessionId = toText(heroProps.sessionId)
                return h(GithubCloneEntry, heroProps)
              }
            )
          })
          heroRegistered = true
        } catch (error) {
          heroRegistered = false
        }

        // Second hero entry: the git capsule itself (list slot, same component as the header).
        try {
          ctx.slots.inject(HERO_SLOT, function () {
            return ctx.slots.register(
              { name: HERO_SLOT, id: ENTRY_ID + ':hero-capsule', order: 20 },
              function (slotProps) {
                var capsuleProps = {}
                try {
                  if (slotProps && typeof slotProps === 'object') {
                    for (var capsuleKey in slotProps) {
                      if (Object.prototype.hasOwnProperty.call(slotProps, capsuleKey)) capsuleProps[capsuleKey] = slotProps[capsuleKey]
                    }
                  }
                } catch (error) {
                  capsuleProps = {}
                }
                capsuleProps.t = translate
                capsuleProps.sessionId = toText(capsuleProps.sessionId) || lastCapsuleSessionId
                return h(GitCapsule, capsuleProps)
              }
            )
          })
        } catch (error) {
          /* the hero capsule is optional */
        }

        // Third hero entry: worktrees, between the clone button and the capsule.
        // List slot only; it just asks the capsule to open its worktree view.
        try {
          ctx.slots.inject(HERO_SLOT, function () {
            return ctx.slots.register(
              { name: HERO_SLOT, id: ENTRY_ID + ':worktrees', order: 8 },
              function (slotProps) {
                var worktreeProps = {}
                try {
                  if (slotProps && typeof slotProps === 'object') {
                    for (var worktreeKey in slotProps) {
                      if (Object.prototype.hasOwnProperty.call(slotProps, worktreeKey)) worktreeProps[worktreeKey] = slotProps[worktreeKey]
                    }
                  }
                } catch (error) {
                  worktreeProps = {}
                }
                worktreeProps.t = translate
                worktreeProps.sessionId = toText(worktreeProps.sessionId) || lastCapsuleSessionId
                return h(WorktreeEntry, worktreeProps)
              }
            )
          })
        } catch (error) {
          /* the hero worktree entry is optional */
        }

        // Composer dock: first-message worktree progress, retry and cancel.
        try {
          var DOCK_SLOT = 'conversation.input.dock'
          ctx.slots.inject(DOCK_SLOT, function () {
            return ctx.slots.register(
              { name: DOCK_SLOT, id: ENTRY_ID + ':worktree-progress', order: 6 },
              function (slotProps) {
                var dockProps = {}
                try {
                  if (slotProps && typeof slotProps === 'object') {
                    for (var dockKey in slotProps) {
                      if (Object.prototype.hasOwnProperty.call(slotProps, dockKey)) dockProps[dockKey] = slotProps[dockKey]
                    }
                  }
                } catch (error) {
                  dockProps = {}
                }
                dockProps.t = translate
                dockProps.sessionId = sessionIdOf(dockProps) || lastCapsuleSessionId
                return h(WorktreeProgressBar, dockProps)
              }
            )
          })
        } catch (error) {
          /* the dock progress is optional */
        }

        // Session header: a dedicated GitHub avatar entry (list slot, order 60).
        try {
          ctx.slots.inject(SLOT, function () {
            return ctx.slots.register(
              { name: SLOT, id: ENTRY_ID + ':github-avatar', order: 60 },
              function (slotProps) {
                var avatarProps = {}
                try {
                  if (slotProps && typeof slotProps === 'object') {
                    for (var avatarKey in slotProps) {
                      if (Object.prototype.hasOwnProperty.call(slotProps, avatarKey)) avatarProps[avatarKey] = slotProps[avatarKey]
                    }
                  }
                } catch (error) {
                  avatarProps = {}
                }
                avatarProps.t = translate
                avatarProps.sessionId = toText(avatarProps.sessionId) || lastCapsuleSessionId
                return h(GithubAvatarEntry, avatarProps)
              }
            )
          })
        } catch (error) {
          /* the header avatar is optional */
        }

        // New-session options row: one-line suggestion above the workspace/mode row.
        try {
          ctx.slots.inject('conversation.hero.options', function () {
            return ctx.slots.register(
              { name: 'conversation.hero.options', id: ENTRY_ID + ':suggestions', order: 5 },
              function (slotProps) {
                var suggestionProps = {}
                try {
                  if (slotProps && typeof slotProps === 'object') {
                    for (var suggestionKey in slotProps) {
                      if (Object.prototype.hasOwnProperty.call(slotProps, suggestionKey)) suggestionProps[suggestionKey] = slotProps[suggestionKey]
                    }
                  }
                } catch (error) {
                  suggestionProps = {}
                }
                suggestionProps.t = translate
                suggestionProps.sessionId = toText(suggestionProps.sessionId) || lastCapsuleSessionId
                return h(WorkspaceSuggestionDock, suggestionProps)
              }
            )
          })
        } catch (error) {
          /* the composer dock is optional */
        }

        // Left plugin rail: the account page + its sidebar entry (official keys).
        try {
          ctx.slots.inject('main', function () {
            return ctx.slots.register(
              { name: 'main', key: GITHUB_PANEL_ID },
              function (slotProps) {
                var pageProps = {}
                try {
                  if (slotProps && typeof slotProps === 'object') {
                    for (var pageKey in slotProps) {
                      if (Object.prototype.hasOwnProperty.call(slotProps, pageKey)) pageProps[pageKey] = slotProps[pageKey]
                    }
                  }
                } catch (error) {
                  pageProps = {}
                }
                pageProps.t = translate
                pageProps.sessionId = toText(pageProps.sessionId) || lastCapsuleSessionId
                return h(GitbarMainPanel, pageProps)
              }
            )
          })
        } catch (error) {
          /* the account page is optional */
        }

        try {
          var sidebarDispose = null
          function registerSidebarEntry() {
            try {
              if (sidebarDispose) sidebarDispose()
            } catch (error) {
              /* ignore */
            }
            sidebarDispose = null
            try {
              sidebarDispose = ctx.slots.register(
                {
                  name: 'sidebar.panellist',
                  id: GITHUB_PANEL_ID,
                  order: 50,
                  label: function () {
                    return gitbarSidebarLabel(translate)
                  }
                },
                GithubPanelIcon
              )
            } catch (error) {
              sidebarDispose = null
            }
          }
          ctx.slots.inject('sidebar.panellist', function () {
            registerSidebarEntry()
          })
          var unsubscribeUiMode = gitbarUiModeStore.subscribe(function () {
            registerSidebarEntry()
          })
          if (typeof ctx.effect === 'function') {
            ctx.effect(function () {
              return function () {
                try {
                  unsubscribeUiMode()
                } catch (error) {
                  /* ignore */
                }
                try {
                  if (sidebarDispose) sidebarDispose()
                } catch (error) {
                  /* ignore */
                }
                sidebarDispose = null
              }
            }, 'dsh-git-bar: ui mode switching')
          }
        } catch (error) {
          /* the sidebar entry is optional */
        }

        // Stop the background clone poller with the plugin.
        try {
          if (typeof ctx.effect === 'function') {
            ctx.effect(function () {
              return function () {
                stopClonePolling()
              }
            }, 'dsh-git-bar: github clone polling')
          }
        } catch (error) {
          /* ignore */
        }

        // Right Sidebar review tab: the type and its body are registered once.
        // When the registries are missing the popover review stays the fallback.
        var registered = false
        try {
          registered = registerSidebarSurfaces(ctx)
        } catch (error) {
          registered = false
        }
        if (!registered) {
          try {
            if (typeof ctx.inject === 'function') {
              ctx.inject(['sidebarRightTabs'], function (scope) {
                try {
                  registerSidebarSurfaces(scope && typeof scope.get === 'function' ? scope : ctx)
                } catch (error) {
                  /* the fallback stays available */
                }
              })
            }
          } catch (error) {
            /* ignore */
          }
        }
      } catch (error) {
        /* a broken apply must never take the web client down */
      }
    }

    var api = { inject: ['slots'], apply: apply }
    try {
      Object.defineProperty(api, '__dshGitBarTest', {
        value: {
          prDetailExpandState: prDetailExpandState,
          prDetailCollapseState: prDetailCollapseState,
          prDetailLoadedState: prDetailLoadedState,
          prCommentsBeginState: prCommentsBeginState,
          prCommentsLoadedState: prCommentsLoadedState,
          renderMarkdownBlocks: renderMarkdownBlocks,
          safeHttpUrl: safeHttpUrl,
          githubMarkdownBody: githubMarkdownBody,
          githubCommentBody: githubCommentBody,
          clampMarkdownSource: clampMarkdownSource,
          copyClientText: copyClientText,
          openExternalUrl: openExternalUrl,
          githubDurationText: githubDurationText,
          githubLoadErrorText: githubLoadErrorText,
          RepoIssuesSection: RepoIssuesSection,
          RepoPullsSection: RepoPullsSection,
          RepoActionsSection: RepoActionsSection,
          RepoReleasesSection: RepoReleasesSection
        },
        enumerable: false
      })
    } catch (error) {
      /* test hooks are optional */
    }
    try {
      Object.defineProperty(api, Symbol.toStringTag, { value: 'Module' })
    } catch (error) {
      /* ignore */
    }
    return api
  }
})

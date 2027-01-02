# 更新日志

本文件记录面向使用者的版本变化。工程细节与踩坑记录见 [`docs/WORKLOG.md`](docs/WORKLOG.md)。
版本遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [2.11.1] - 2027-01-02

### 修复

- **`/dsh-git-bar/sync` 缺少方法门禁**：该只读路由此前接受任意方法，非 GET 会被当作写请求清空读缓存并执行读取；
  现在仅允许 GET/HEAD，其余返回 `405 method-not-allowed`。
- 测试：daily 新增 `POST /sync` 被拒用例。18 个测试文件全过。

## [2.11.0] - 2027-01-02

### 新增

- **仓库 Fork**（MINOR：新增写操作入口）：仓库详情头部新增「Fork」按钮，点击 fork 到当前账号，成功后提示
  「已 Fork 到 owner/name」；本身已是 fork 的仓库按钮禁用；422（例如已存在同名 fork）映射为「已是 fork 仓库」。
- **只重跑失败作业**（补齐已有后端能力）：失败的 Actions 运行行新增「只重跑失败作业」，调用
  `rerun_failed`，与「重新运行」「取消运行」并列。
- Host：新增 `POST /dsh-git-bar/github/fork`（`{ name }`），调用 GitHub `POST /repos/{o}/{r}/forks`。
- 测试：pulls 新增 fork 端点、映射、422、无效仓库四项；client-render 新增失败运行出现「只重跑失败作业」并发出
  `rerun_failed` 的交互用例；契约测试补路由与 UI 检查。18 个测试文件全过。

## [2.10.0] - 2027-01-02

### 新增

- **同步状态面板**（MINOR：新增只读视图）：胶囊展开面板新增「同步状态」，点开列出待推送 / 待拉取的提交
  （短哈希 + 主题，各最多 20 条，显示 ahead/behind 数量）；本地与上游一致、没有上游、游离 HEAD、读取失败各有说明。
  面板默认收起，只有点开时才请求。
- Host：新增 `GET /dsh-git-bar/sync?session=`：返回 branch/upstream/ahead/behind/outgoing/incoming；
  无上游 `no-upstream`、游离 HEAD `detached`；走 800ms 读缓存。
- 测试：daily 用真实远端验证 incoming/outgoing 两个方向；client-render 验证「未展开不请求、展开后请求并渲染」；
  契约测试补路由与 UI 检查。18 个测试文件全过。

## [2.9.1] - 2027-01-02

### 修复（独立审计）

- **Star 状态在详情缓存里过期**：仓库详情有 60s 缓存，star 成功后只更新了当前面板，重新打开会显示旧状态并导致
  重复 PUT。现在同时修补 `detailCache`；打开另一仓库时清空 star 错误；关闭详情时中止在途的 star 请求；
  迟到响应会校验仓库名，避免把 A 的星标结果写到 B 上。
- **成功提示被随后的刷新清掉**：新建 Issue、重新运行/取消运行、新建 PR、合并、关闭/重开 PR 都在提示后立刻刷新列表，
  而列表加载会重置 `notice`，导致提示一闪而过（新建 Issue 与重跑几乎看不到）。现在先刷新再写提示。
- **合并提示里的分支名为空**：合并成功后 `onSwitched()` 未传参，父层拼出「已切换 」；现在传回 `result.current`。
- **Stash 预览串位**：apply/pop/drop 会让 `stash@{N}` 索引平移，已展开的预览可能显示到别的条目上；操作成功后收起预览。
- 测试：client-render 新增「新建 Issue 提示在刷新后仍可见」「重跑提示在刷新后仍可见」「合并回调收到当前分支名」
  三个回归用例。18 个测试文件全过。

## [2.9.0] - 2027-01-02

### 新增

- **仓库 Star / 取消 Star**（MINOR：新增写操作入口）：仓库详情头部新增 ★/☆ 按钮，点击切换当前账号对仓库的 star，
  成功后按钮与提示同步更新，失败显示专用错误；详情加载时并行查询 `GET /user/starred/{owner}/{repo}` 得到初始状态
  （权限不足时为未知，按钮禁用）。
- Host：新增 `POST /dsh-git-bar/github/star`（`{ name, star }`），按 `star` 走 PUT/DELETE
  `/user/starred/{owner}/{repo}`；无效仓库 `bad-repo`、404 同样映射 `bad-repo`。
- 测试：pulls 新增 PUT/DELETE 端点、返回状态、无效仓库、404 四项；github 详情的 mock 队列补计用户 star 状态请求；
  契约测试补路由与 UI 检查。18 个测试文件全过。

## [2.8.0] - 2027-01-02

### 新增

- **仓库代码搜索**（MINOR：新增能力）：仓库详情新增「代码搜索」区块，输入关键词回车或点搜索，列出匹配文件路径与
  代码片段（最多 3 段/文件，可加载更多），点击打开 GitHub 对应文件；空结果、限流、无权限均有专用提示。
- Host：新增 `GET /dsh-git-bar/github/search?name=&q=&page=`，调用 GitHub `/search/code`
  （自动加 `repo:owner/name` 限定，每页 20 条）：空查询 `missing-query`、超长 `query-too-long`、
  422 `bad-query`、403/429 `rate-limit`；只保留有 path/htmlUrl 的条目，10s 读缓存。
- 测试：pulls 新增查询作用域、结果映射/空行丢弃、空查询、超长查询、422、403 六项；
  client-render 新增输入→搜索→渲染命中的交互用例；契约测试补路由与 UI 检查。18 个测试文件全过。

## [2.7.0] - 2027-01-02

### 新增

- **Stash 内容预览**（MINOR：新增只读能力）：stash 列表中每条新增「查看 / 收起」，就地展开补丁内容（等宽、可滚动、
  超长截断），不需要先 apply/pop；失败显示专用提示。补丁优先带 `--include-untracked`（git 2.35+），
  旧 git 自动回退到普通 `stash show`。
- Host：新增 `GET /dsh-git-bar/stash/diff?session=&index=`：index 仅接受 0–99 整数（`bad-number`），
  不存在的 stash 返回 `stash-not-found`，补丁超过 200KB 截断并标记 `truncated`。
- 测试：daily 新增补丁内容、非法 index、缺失 stash、POST 拒绝四项；client-render 新增「点查看只拉 diff、
  不触发 apply」交互用例；契约测试补路由与 UI 检查。18 个测试文件全过。

## [2.6.0] - 2027-01-02

### 新增

- **本地分支合并**（MINOR：新增写操作入口）：分支选择器里每个非当前分支新增「合并到当前」按钮，需二次点击确认；
  成功后提示「已合并 / 已快进合并」，并刷新分支列表与胶囊状态。
- Host：新增 `POST /dsh-git-bar/merge`（`{ branch }`）：校验分支名（拒绝 `-` 开头与空白/特殊字符）、
  `detached` 拒绝、当前分支 `already-current`、未知分支 `unknown-branch`；有未解决冲突时先拒绝；
  `git merge --no-edit` 失败且产生冲突时返回 `conflicts` + 冲突文件列表（合并保留在工作区，可用既有
  冲突解决/丢弃流程处理），其他失败返回 `merge-failed` + git 原始输出。
- 测试：daily 新增快进合并、当前分支、未知分支、`--upload-pack` 注入、缺参、冲突六项真实仓库用例；
  client-render 新增分支选择器的确认两步、POST 内容、成功提示与冲突提示交互用例；契约测试补路由与 UI 检查。
  18 个测试文件全过。

## [2.5.3] - 2027-01-02

### 测试与修复

- **新增客户端渲染 / 交互测试（`test/client-render.test.mjs`）**：用内置的微型 React 运行时 + 桩 fetch 真正挂载
  `RepoIssuesSection` / `RepoPullsSection` / `RepoActionsSection`，再点击界面上的「详情」「发表评论」「批准」
  「重新运行」并断言发出的请求。此前的纯函数测试无法发现「按钮里引用了不存在的变量」这类缺陷（v2.5.2 的
  致命 Issue 评论 bug 正是如此），这层测试可以拦住它。
- 其余随本版修复：
  - 写操作失败原因映射：`bad-message` / `body-too-long` / `title-too-long` / `bad-title` /
    `not-actionable` / `bad-action` / `issues-disabled` / `payload-too-large` / `timeout` 均有专用中英文提示；
  - `REQUEST_CHANGES` 增加 20000 字符本地预检；
  - Actions 任一操作进行中时禁用所有行的重跑/取消，操作成功后保留正在查看的运行详情；
  - 建 Issue 时 GitHub 410（禁用 Issues）映射为 `issues-disabled`。
- 测试：18 个测试文件全过（`npm test` 自动发现新文件）。

## [2.5.2] - 2027-01-02

### 修复（独立审计）

- **致命**：Issue 评论按钮传给 `submitIssueComment` 的是未绑定的 `number`（该作用域里行内变量叫
  `issueNumber`），点击会抛 `ReferenceError`，v2.5.0 的 Issue 评论 UI 实际无法发出任何请求。已改为
  `submitIssueComment(issueNumber)`，并加契约回归断言防止再次写错变量。
- **切换行时草稿串号**：展开另一个 PR / Issue 时清空评论草稿、提交状态与错误，避免把给 #1 写的文字发到 #2。
- **写操作失败文案**：`githubLoadErrorText` 增加 `bad-message` / `body-too-long` / `title-too-long` /
  `bad-title` / `not-actionable` / `bad-action` / `issues-disabled` / `payload-too-large` / `timeout`
  的中英文专用提示，不再一律显示通用错误。
- **Issue 写操作同步防重**：新增 `issueBusyRef`，同一 tick 的双击不会重复建 Issue/发评论；发起前中止上一个在途
  写请求，避免回调互相清空引用导致卸载时无法取消。
- **Actions**：任一运行操作进行中时禁用所有行的重跑/取消；操作成功后刷新列表但保留正在看的运行详情
  （`keepDetail`），不再把用户刚展开的详情收起。
- **评审长度**：`REQUEST_CHANGES` 也做 20000 字符本地预检。
- Host：GitHub 410（仓库禁用 Issues）在建 Issue 时映射为 `issues-disabled`。
- 测试：pulls 新增 410 映射；契约测试新增变量绑定、错误映射、同步忙锁与 `keepDetail` 断言；17 个测试文件全过。

## [2.5.1] - 2027-01-02

### 修复

- `f9d3c1` 级问题自查（写操作回归）：
  - **Issue 评论后详情被关闭**：原来调用 `toggleIssueDetail` 会在已展开状态下收起；抽出 `loadIssueDetail(number, { keepDetail })`，
    评论成功后保留详情并刷新评论；
  - **Issue 评论 404 文案错误**：Host 的评论处理器支持传入 `notFoundReason`，`/issue/comment` 现在返回
    `issue-not-found`（此前误报 PR 不存在）；
  - **卸载时未中止写请求**：Issues 与 Actions 区在仓库切换/卸载时会中止在途的创建/评论/重跑请求并清空引用
    （此前可能对已卸载组件 setState 或留下悬挂请求）。
- 测试：pulls 新增 Issue 评论 404 → issue-not-found；契约测试补详情刷新、`issueActionAbort` 与 Host 映射检查；
  17 个测试文件全过。

## [2.5.0] - 2027-01-02

### 新增

- **Issues 板块可写**（MINOR：新增写操作入口）：
  - 工具条新增「新建 Issue」：标题（≤256）+ 可选 Markdown 描述，创建成功后收起表单、刷新列表并提示
    「已创建 Issue #N」；
  - Issue 详情底部新增评论框，发表后重新拉取该 Issue 详情，评论立即出现。
- Host：新增 `POST /dsh-git-bar/github/issue/create`（`{ name, title, body }`，空标题 `bad-title`、
  超长标题 `title-too-long`、超长正文 `body-too-long`）与 `POST /dsh-git-bar/github/issue/comment`
  （复用评论处理器，空正文 `bad-message`）。
- 测试：pulls 新增建 Issue 的标题/正文、返回映射、空标题、超长标题、Issue 评论、空评论六项；
  契约测试补两条 Host 路由与新建/评论函数检查；17 个测试文件全过。

## [2.4.0] - 2027-01-02

### 新增

- **Actions 运行控制**（MINOR：新增写操作入口）：运行列表每行按状态显示「重新运行」（已完成）或「取消运行」
  （进行中/排队中，需再次点击确认）；请求成功后刷新列表并提示，失败显示专用文案。
- Host：新增 `POST /dsh-git-bar/github/actions/act`（`{ name, runId, action }`），支持
  `rerun` / `rerun_failed` / `cancel` 三个动作，分别调用 GitHub 的 rerun、rerun-failed-jobs、cancel 接口；
  未知动作 `bad-action`、坏 runId `bad-number`、409/422 → `not-actionable`、404 → `run-not-found`。
- 测试：pulls 新增 rerun/rerun-failed/cancel 端点、未知动作、坏 runId、409 映射、GET 拒绝七项；
  契约测试补 Host 路由与两个按钮检查；17 个测试文件全过。

## [2.3.0] - 2027-01-02

### 新增

- **PR 就地评审**（MINOR：新增写操作入口）：讨论区评论框旁新增「批准」「请求修改」按钮，复用同一段 Markdown 文本作为
  评审说明；批准可不填说明，请求修改必须填写；成功后提示「已批准该 PR」/「已提交请求修改评审」并刷新讨论列表。
- Host：新增 `POST /dsh-git-bar/github/pr/review`（`{ name, number, event, body }`），event 仅接受
  APPROVE / REQUEST_CHANGES / COMMENT；COMMENT 或 REQUEST_CHANGES 缺正文返回 `bad-message`，
  非法 event `bad-event`，GitHub 422 → `review-rejected`（附专用文案）。
- 测试：pulls 新增批准事件、请求修改带说明、缺说明、非法 event、422 映射、GET 拒绝六项；契约测试补
  Host 路由与两个按钮检查；17 个测试文件全过。

## [2.2.0] - 2027-01-02

### 新增

- **PR 讨论区就地发表评论**（MINOR：新增写操作入口）：PR 行内详情底部新增 Markdown 评论输入框与「发表评论」按钮，
  成功后清空草稿、提示「评论已发表」并强制刷新讨论列表；空内容与超过 20000 字符在客户端先行拦截，
  失败原因走既有错误文案。顺带修正 2.0.7 幽灵条目（该版本未发布，其修复已随 2.1.0 发布）。
- Host：新增 `POST /dsh-git-bar/github/pr/comment`（`{ name, number, body }`），调用 GitHub issue comments
  接口，返回 id/author/body/createdAt/htmlUrl；空正文 `bad-message`、超长 `body-too-long`、缺 PR
  `pr-not-found`；写请求走既有同源校验与缓存失效。
- 测试：pulls 新增评论 POST 的 URL/正文、返回映射、空正文、超长、坏编号、404、非 POST 七项；契约测试补
  Host 路由与评论框检查；17 个测试文件全过。

## [2.1.1] - 2026-12-30

### 安全加固

- **同源检查不再对 `Origin: null` / 非 http(s) / 缺少 Host 放行**（PATCH）：`requestSameOrigin` 原先遇到
  `origin === '' / 'null'`、非 http(s) 或缺少 Host 时直接返回 true；现在 `null`（sandbox/file 文档）、
  不可解析/非 http(s) origin 以及有 Origin 但无 Host 均拒绝，只有 http(s) 且 origin.host 与 Host 一致才放行。
  无 Origin 的非浏览器/内部请求仍保持兼容。
- 测试：pulls 新增 `Origin: null`、`file://` 两种跨源写入被拒的用例；契约测试补守卫检查；17 个测试文件全过。

## [2.1.0] - 2026-12-30

### 新增

- **Releases 状态快捷筛选**（MINOR：新增筛选能力）：Releases 区新增「全部 / 正式 / 预发布 / 草稿」四个状态 tab，
  与本地搜索叠加过滤；`aria-pressed` 标记当前状态，无匹配继续显示既有提示；切换仓库重置为全部。
- 测试：契约测试补状态 tab 文案、`releaseState` 分支与 `.gitbar-release-filters` 检查；17 个测试文件全过。

## [2.0.6] - 2026-12-30

### 安全修复

- **修复 Windows 本地终端命令注入（High）**：`openLocalTerminal` 原先把目录路径直接拼进
  `cmd.exe /k "title … && cd /d ${target}"`；Windows 文件夹名可包含 `&` / `%`，可借此执行额外命令。
  现在改为 `spawn('cmd.exe', ['/c', 'start', '""', 'cmd.exe'], { cwd: target, ... })`，完全不在命令行
  中插入路径；新终端仍从目标目录打开。
- 测试：契约测试断言不再出现 `cd /d ${target}` 或 `title` 插值，并要求以 `cwd: target` 启动；17 个测试文件全过。

## [2.0.5] - 2026-12-30

### 维护

- **版本规则调整：跟随 DSH 更新属于 MINOR**（PATCH：流程文档）：`docs/VERSIONING.md` 明确 MAJOR 只用于完全重写
  底层架构；跟随 DSH 运行时版本的兼容更新（包括更新 `engines.dsh`、适配新服务/事件/槽位，即使旧 DSH 不再可安装）
  按 MINOR（第二位 +1）处理。历史 `v2.0.0` 作为已发布的一次性例外保留，不回滚/不重发。
- 测试：契约测试补版本规则关键词检查；17 个测试文件全过。

## [2.0.4] - 2026-12-29

### 修复

- **工作树会话钩子不再依赖 HTTP 路由注册成功**（PATCH）：`apply` 现在先安装 `installWorktreeHooks`（`agent/inbox/inserted`、`agent/pre-step`、`workspace/session-archived`），再尝试注册 Web 路由；无 `webServer` 的 Headless 组合或路由冲突时，新会话工作树创建与归档清理仍能正常工作。日志调用也加上保护，避免日志服务异常影响启动。
- 测试：startup 的「无 webServer」「路由冲突」两个场景改为断言工作树钩子仍被安装；契约测试检查钩子安装顺序；17 个测试文件全过。

## [2.0.3] - 2026-12-29

### 修复

- **分页列表开始新请求时清除旧提示**（PATCH）：PR、Issues、Actions、Releases 四处在刷新或加载更多开始时重置 `notice`，避免「加载更多 … 失败」或旧的复制提示在成功刷新/重试后仍残留。
- 测试：契约测试检查四处 load-start 状态都包含 `notice: ''`；17 个测试文件全过。

## [2.0.2] - 2026-12-29

### 修复

- **`/github/status` 只读方法门禁**（PATCH：安全/一致性）：该路由此前位于 GitHub 方法守卫之前，PUT/PATCH/DELETE 会被执行并误计入写操作；现在仅允许 GET/HEAD，其余返回 `405 method-not-allowed`。客户端原本使用 GET，无行为回归。
- 测试：pulls 新增 `PUT /github/status` 返回 405 且 `GET` 仍正常的用例；契约测试补该守卫；17 个测试文件全过。

## [2.0.1] - 2026-12-28

### 修复

- **工作树归档清理适配 DSH 0.4 事件**（PATCH）：DSH 0.4 的 Event 目录中归档通知为
  `workspace/session-archived(request: { sessionId })`（parallel），不再列出旧的 `workspace/archive-notice`。
  `installWorktreeHooks` 改听新事件：从 `request.sessionId`（兼容裸 id）启动 `cleanupArchivedWorktree`，
  注册后立即返回、不阻塞归档写队列；清理失败仅捕获忽略（best effort）。
- 测试：契约测试与 startup 测试更新为新事件检查；17 个测试文件全过。

## [2.0.0] - 2026-12-28

### ⚠️ 不兼容变更：DSH 0.4.0-rc.1

- **更新 `engines.dsh` 为 `^0.4.0-rc.1`**（MAJOR：不再支持 0.3.x 旧运行时）。DSH 已升级到 0.4.0-rc.1，
  旧声明 `^0.3.0-rc.4` 会触发 `incompatible-version` 并被安装门禁拒绝；这是按严格 SemVer 的破坏兼容变更。
- 兼容性核对（基于运行中 0.4.0-rc.1 的实时 Inspector 与升级指南）：
  - `workingDirectory`（`defaultDirectory`/`get`/`set`）、`sessions.get`、`agents.get`、`webServer.register`、
    `credentials`、`loader` 仍为可用服务且签名匹配；`agent/inbox/inserted`、`agent/pre-step` 事件仍存在。
  - 复核了 `v0.3.0-rc.4` 的 credentials-required/session-directory-readers、`v0.4.0-alpha.1` 的
    cordis-event-options/workspace-client-environments、`v0.4.0-alpha.2` 的 explicit-hostid-workspace-files：
    插件不使用被移除的 `/client/directories`、`workspaceFiles` RPC 或 `IWorkspaces` 实现；`ctx.on` 仅两参数调用；
    未受这些迁移影响。
- 其他随版本带入：README 指向 `docs/VERSIONING.md`，并把 `CHANGELOG.md`、`docs/VERSIONING.md`、
  `docs/WORKLOG.md` 纳入 npm tarball，修复包内文档链接缺失。
- 测试：17 个测试文件全过；契约测试门禁改为 DSH 0.4 范围。

## [1.44.4] - 2026-12-28

### 维护

- **版本校验与发布包文档完整性**（PATCH：发布流程/打包）：`scripts/check-version.mjs` 要求 README 包含指向 `docs/VERSIONING.md` 的链接，防止发布时丢失严格版本规则入口；同时把 `CHANGELOG.md`、`docs/VERSIONING.md`、`docs/WORKLOG.md` 加入 `package.json` 的 `files`，修复 npm 包内 README 引用文档缺失的问题。
- 测试：契约测试同步检查该规则；`npm pack --dry-run` 确认新增文档均已打入 tarball；17 个测试文件全过。

## [1.44.3] - 2026-12-28

### 舒适度

- **筛选输入框关闭自动补全/拼写标记**（PATCH）：Actions 与 Releases 的筛选输入框新增 `autoComplete: 'off'` 与
  `spellCheck: false`，避免浏览器自动补全下拉和红波浪线干扰列表筛选；不改变筛选逻辑。
- 测试：契约测试补两处属性检查；17 个测试文件全过。

## [1.44.2] - 2026-12-28

### 修复

- **无效仓库错误文案明确化**（PATCH）：`githubLoadErrorText` 将 Host 的 `bad-repo` 映射到 `githubRepoNotFound`（仓库不存在或无权访问），不再落到通用错误。
- 测试：client-smoke / 契约测试补 `bad-repo` 映射断言；17 个测试文件全过。

## [1.44.1] - 2026-12-28

### 测试

- **GitHub 读缓存失败不缓存的回归测试**（PATCH：测试）：`github-cache` 新增 GitHub 500 失败后下一次相同读必须重新 fetch 并成功的用例，锁定 `cachedGithubRead` 只缓存 `ok === true` 的语义。
- 17 个测试文件全过。

## [1.44.0] - 2026-12-28

### 新增

- **Releases 行一键复制标签**（MINOR：新增操作入口）：Releases 每行新增「复制标签」按钮，调用回调式
  `copyClientText(tag, ...)` 复制 tag 名称；成功提示「已复制标签」，失败提示 `copyFailed`，与现有剪贴板反馈一致。
- 测试：契约测试补复制标签按钮与文案检查；17 个测试文件全过。

## [1.43.10] - 2026-12-28

### 修复

- **PR / Issue 不存在时显示专用错误文案**（PATCH）：`githubLoadErrorText` 新增 `pr-not-found` → `githubPrNotFound`、
  `issue-not-found` → `githubIssueNotFound` 映射，不再落到通用错误；未知原因仍使用调用方 fallback。
- 测试：client-smoke 新增错误文案映射用例；契约测试补两项断言；17 个测试文件全过。

## [1.43.9] - 2026-12-28

### 文档

- **安全边界与启动健壮性文档同步**（PATCH：文档）：README 补充「GitHub 来源 Markdown 不自动加载远程图片」、
  外部内容截断、外链 `noopener,noreferrer` 与启动降级（空上下文/服务查询/定时器/effect 异常不阻断 DSH 启动）说明。
- 17 个测试文件全过；`npm run check` 通过。

## [1.43.8] - 2026-12-28

### 修复

- **加载更多失败不再清空已加载列表**（PATCH）：PR、Issues、Actions、Releases 四个分页区在 append 请求失败且已有数据时，
  保留原列表并显示「加载更多 … 失败，已保留已加载的列表」提示，不再切到整块错误态导致列表消失；首次加载失败仍显示错误+重试。
- 测试：契约测试补四处 append 保留逻辑与 4 个提示词条检查；17 个测试文件全过。

## [1.43.7] - 2026-12-27

### 舒适度

- **Actions 步骤耗时**（PATCH：现有步骤列表信息完善）：运行详情里的每个步骤在名称与状态之间显示自身耗时
  （复用 `githubDurationText(startedAt, completedAt)`，`42s` / `2m 30s` / `1h 5m`）；未开始/无时间的步骤不显示
  耗时；步骤名可收缩省略，避免挤压耗时与状态列。
- 测试：client-smoke 新增耗时格式化用例（秒/分/时/空值与倒序时间返回空）；契约测试补步骤耗时渲染检查；
  17 个测试文件全过。

## [1.43.6] - 2026-12-26

### 维护

- **Actions run ID 能力边界说明与回归测试**（PATCH：文档/测试校正）：明确 `runId` 接受 1–20 位正整数且
  ≤ `Number.MAX_SAFE_INTEGER`（覆盖当前 GitHub 约 10^10 级大整数 ID），超过上限返回 `bad-number`，不再宣称
  支持超出 JS 安全整数范围的任意 64 位值；pulls 新增 `9007199254740993` 拒绝且不触发 fetch 的用例。
- 17 个测试文件全过。

## [1.43.5] - 2026-12-26

### 维护

- **发布 tag 与版本号强校验**（PATCH：发布流程安全）：`scripts/check-version.mjs` 在 `GITHUB_REF_TYPE=tag`
  时要求 `GITHUB_REF_NAME === 'v' + package.json version`，tag 与包版本不一致会让 `npm run check` 直接失败，
  阻止错误 tag 进入发布作业；本地运行不受影响。
- 测试：契约测试补 tag/version 守卫检查；更新 docs/VERSIONING.md 发布前检查说明；17 个测试文件全过。

## [1.43.4] - 2026-12-26

### 修复

- **启动路径全量防护**（PATCH：不影响 DSH 启动）：`apply(ctx)` 对空/非对象 ctx 直接安全返回；
  `cleanupGithubEnvToken()`、`ctx.get('loader')` / `ctx.get('webServer')`、`setTimeout`、`ctx.effect()`
  均加 try/catch。清理失败不阻断启动；MCP 延迟挂载在 `ctx.effect` 抛错时清除定时器并释放连接；
  服务查询抛错按无服务处理并安全返回；日志调用也包错，避免启动阶段异常外泄。
- 测试：startup 新增服务查询抛错、`ctx.effect` 抛错、空 ctx 三个场景；契约测试补启动守卫检查；17 个测试文件全过。

## [1.43.3] - 2026-12-26

### 舒适度

- **详情展开按钮补充无障碍状态**（PATCH：现有控件无障碍修复）：PR、Issue、Actions 运行、Releases 四处的「详情/收起」
  按钮新增 `aria-expanded`（`'true'`/`'false'`），屏幕阅读器可感知展开状态；不改变交互或视觉。
- 测试：契约测试补四处 `aria-expanded` 表达式检查；17 个测试文件全过。

## [1.43.2] - 2026-12-26

### 修复

- **全部剪贴板操作统一等待真实结果**（PATCH：消除误报成功）：
  - 提交哈希复制、两处差异复制、设备码复制、路径复制、设置页复制都改为调用回调式 `copyClientText`；
    仅成功时才显示「已复制」/`copiedPath`/`githubCodeCopied`，失败显示 `copyFailed`；不再直接调用
    `navigator.clipboard.writeText` 后立即报成功，也统一获得 `execCommand` 兜底。
  - 链接打开失败时的复制提示改走 `notifyLinkCopy`：成功提示 `githubLinkCopied`，失败提示 `copyFailed`；
    `copyDeviceCode(code, onResult)` 改为薄封装，设备登录页复制按钮回调更新 flash。
- 测试：契约测试要求 `copyClientTextLegacy` / `notifyLinkCopy` / 回调式 `copyDeviceCode` / 各复制点回调，
  且客户端不再直接出现 `navigator.clipboard.writeText(`；17 个测试文件全过。

## [1.43.1] - 2026-12-26

### 修复

- **图谱滚动恢复真正生效**：图谱加载时先写入 `{loading:true}` 占位，旧恢复逻辑会在这个占位阶段消耗并清空保存的
  滚动位置；现在只在 `payload.ok === true` 且携带真实 data 后才恢复并清理，同时保留错误重试位置。
  Esc 关闭提交详情改为调用图谱感知的 `onCommitBack()`，不再绕过恢复逻辑回到普通列表。
- **GitHub 文件浏览器也遵守不自动加载远程图片**：`renderFilePreviewBody` 接收选项并在 `kind === 'github'`
  时传 `{ disableImages: true }`，GitHub 仓库的 Markdown 文件预览不再自动请求远程图片；本地文件预览不变。
- **路由缓存 single-flight 增加 epoch 校验**：`cachedRoute` 的 `routeInflight` 条目记录 epoch，仅复用同一
  epoch 的进行中请求；写操作递增 epoch 后新读不再加入写前请求，避免拿到变更前状态。
- **GitHub 读步骤方法门禁收紧**：将 GET 白名单抽为 `githubReadSteps`，只有 GET/HEAD（以及原有的 POST 双用
  步骤 `client-log` / `gh` 的 POST）被允许；PUT/DELETE/PATCH 读步骤返回 405，不再执行读处理或误清缓存。
- 测试：pulls 新增 Releases 路由 PUT 被拒且不触发 fetch；契约测试更新图谱 guard/Esc、文件预览选项、
  `cachedRoute` epoch、`githubReadSteps` 检查；17 个测试文件全过。

## [1.43.0] - 2026-12-26

### 新增

- **Releases 本地筛选**（MINOR：新增筛选能力）：Releases 区新增「筛选 Release（标签/标题/作者/说明/状态）」
  输入框，按 tag、标题、作者、发布说明、草稿/预发布状态过滤已加载的 Releases；无匹配时提示
  「没有匹配的 Release」；加载更多/刷新保持筛选词，切换仓库重置。
- 测试：契约测试补 `githubReleasesSearchPlaceholder` / `githubReleasesNoMatch` / `visibleReleases` 检查；
  17 个测试文件全过。

## [1.42.3] - 2026-12-26

### 安全加固

- **GitHub 来源 Markdown 不再自动加载远程图片**（PATCH：隐私/安全加固）：`renderMarkdownBlocks` 新增可选
  `{ disableImages: true }`，图片语法只渲染为显式安全链接（`🖼 alt`，仍经 `markdownSafeUrl` + `markdownOpenLink`），
  不再发起远程图片请求，避免 PR/Issue/评论/发布说明/README 预览中的追踪像素泄露访问与 IP。
  覆盖 `githubMarkdownBody`、`githubCommentBody`、`renderGithubMarkdown`；本地文件预览保持原样。
- 测试：client-smoke 新增禁用图片时渲染为安全链接、GitHub 评论不产生 `<img>` 的断言；契约测试补选项与调用点检查；
  17 个测试文件全过。

## [1.42.2] - 2026-12-26

### 修复

- **剪贴板 Promise 拒绝时回退旧复制路径**（PATCH）：`navigator.clipboard.writeText()` 异步拒绝时，
  `copyClientText` 不再直接失败，而是尝试 `textarea + execCommand('copy')` 兜底；仍然失败才报告 `false`，
  成功才显示「已复制」。抽出 `copyClientTextLegacy` 复用于无 Clipboard API 与异步拒绝两条路径。
- 文档：[docs/WORKLOG.md](docs/WORKLOG.md) 第 9 节测试表更新为当前全部 17 个测试文件的真实覆盖。
- 测试：client-smoke 新增「clipboard 拒绝 + document 兜底」用例；契约测试补 legacy 兜底检查；17 个测试文件全过。

## [1.42.1] - 2026-12-26

### 修复

- **图谱进提交详情再返回：回到图谱并恢复滚动位置**（PATCH：体验修复）：从图谱行打开提交详情时记住滚动位置并标记
  来源；返回时回到图谱（从普通提交列表进入仍返回列表），恢复之前的滚动位置而不是回到顶部；有保存位置时跳过
  「首次自动滚到 HEAD」。图谱搜索词与已加载分页继续由 `GitPanel` 保留；滚动位置用 `GitPanel` 的共享 ref
  跨卸载保存，并修复图谱挂载时因 `payload` 尚未返回就清空保存位置的竞态。
- 测试：契约测试补共享 ref、来源标记、`props.onOpenCommit(commit, 'graph')` 与 `!payload` 保护；
  17 个测试文件全过。

## [1.42.0] - 2026-12-26

### 新增

- **Releases 行内发布说明**（MINOR：新增可展开的发布说明能力）：Releases 行新增「详情 / 收起」按钮，
  展开后以已有安全 Markdown 渲染器显示发布说明（`githubMarkdownBody`，空说明显示「没有发布说明」，
  过长内容沿用 20000 字符截断与 `markdownSafeUrl` 协议限制）；刷新列表时收起旧说明。
- **Releases 标记去重**：草稿/预发布改为独立 chip（两者同时成立时都显示），作者与时间只留在元信息行，
  不再在文字里重复显示标记。
- Host：`githubReleaseSummary` 新增 `body` 字段（最多 20000 字符），列表缓存随之返回。
- 测试：pulls 断言 release body；契约测试补「详情/收起/空说明/Markdown 渲染/刷新收起」检查；17 个测试文件全过。

## [1.41.2] - 2026-12-26

### 修复

- **GitHub 读缓存合并并发相同请求**（PATCH：性能/限流保护）：`cachedGithubRead` 新增
  `githubReadInflight` single-flight（按缓存 key + epoch），同一时刻打开多个入口时只向 GitHub
  发一次请求，其余调用共享结果；写操作递增 epoch 后不会复用旧请求；结束后仅清理自己注册的条目。
- 测试：`github-cache` 新增「两个并发相同 reads 只消耗一次 fetch」用例；契约测试补 single-flight 检查；
  17 个测试文件全过。

## [1.41.1] - 2026-12-25

### 修复

- **外链打开不再误判为弹窗被拦截**：`window.open(url, '_blank', 'noopener,noreferrer')` 按规范成功时也返回
  `null`，旧代码把 `null` 当作被拦截，导致每次点击 GitHub/Release/评论链接都额外复制链接并提示「已复制链接」。
  新增统一 `openExternalUrl`（仍使用 `noopener,noreferrer` + `safeHttpUrl`）：只有环境缺失或 `window.open`
  抛错才走复制兜底；并替换 PR/Issue/Actions/Releases/仓库/提交/Markdown/设备登录等 12 处重复逻辑。
- 测试：client-smoke 新增 `openExternalUrl` 用例（null 返回视为已请求、危险 URL 不调用、抛错返回失败）；
  契约测试确保只剩一处 `window.open`；17 个测试文件全过。

## [1.41.0] - 2026-12-25

### 新增

- **GitHub Releases 只读区**（MINOR：新增数据区/路由）：仓库详情新增独立 `RepoReleasesSection`，按页展示
  Releases（每页 10 条，加载更多），显示 tag、标题、草稿/预发布标记、作者与时间；点击经 `safeHttpUrl`
  打开 GitHub Release 页面（窗口被拦截时复制链接并提示）。
- Host 新增 `GET /dsh-git-bar/github/releases?name=owner/repo&page=1`：GET 白名单、10s 读缓存
  （`gh-releases|...`），字段 id/tagName/name/draft/prerelease/author/publishedAt/createdAt/htmlUrl，返回
  page/perPage/hasMore/releases；校验 repo、带 token 请求 GitHub。
- 测试：pulls 新增 Releases 列表映射、分页、bad-repo 用例；契约测试补 Host 路由与 `RepoReleasesSection`；
  17 个测试文件全过。

## [1.40.2] - 2026-12-25

### 修复

- **代码块复制反馈不再误报成功**：`copyClientText` 新增可选结果回调，等待 `navigator.clipboard.writeText()` 的 Promise；
  被拒绝时返回 `false`，`MarkdownCodeBlock` 只有真正复制成功才显示「已复制」，并在卸载时忽略迟到的 Promise 回调。
  （修复 DSH 0.3.0-rc.5 环境下剪贴板权限被拒时仍显示成功的问题。）
- 测试：client-smoke 新增 clipboard 拒绝回调断言；契约测试更新；17 个测试文件全过。

## [1.40.1] - 2026-12-24

### 维护

- **严格版本规则落地**：新增 `docs/VERSIONING.md`（严格 SemVer 判定顺序：MAJOR 破坏兼容 / MINOR 新增能力 /
  PATCH 修复与维护；拿不准选 PATCH；同批取最高级；历史版本不重写），并加入发布前版本校验脚本
  `scripts/check-version.mjs`（`npm run check` 会执行）：包版本必须是严格 `MAJOR.MINOR.PATCH`、CHANGELOG 顶部
  版本与包版本一致、README 锁定版本与离线包名同步。
- README 发布流程指向新规则文档；只改文档/测试/CI 也按 PATCH 发版（本版即 PATCH）。
- 17 个测试文件全过。

## [1.40.0] - 2026-12-24

### 舒适度

- **Markdown 代码块一键复制**：新增 `MarkdownCodeBlock` 组件，PR/Issue 正文与评论、评审及文件预览中的
  围栏代码块右上角显示「复制」按钮；点击复制原始代码文本，1.6 秒内显示「已复制」并自动恢复，卸载时清理定时器。
  复制失败不显示成功反馈。
- 测试：client-smoke 新增代码块渲染 copy 按钮/pre 断言；契约测试补 `MarkdownCodeBlock` 与 `.gitbar-md-copy`；
  17 个测试文件全过。

## [1.39.0] - 2026-12-24

### 修复与加固

- **修复 Actions 运行详情无法打开真实运行**（高）：`githubActionsRunDetail` 原先复用 PR 编号校验
  （上限 2^31-1），而 GitHub Actions run ID 是 64 位大整数（常见 ~10^10）。新增独立 `githubRunId`
  校验（正安全整数 / 1–20 位数字串，拒绝小数、非数字、0），真实 run ID 可正常请求详情。
- **Actions 刷新时收起旧详情**：刷新运行列表（非加载更多）会中止进行中的详情请求，并重置 `expanded` /
  `runDetail` 等状态，不再在刷新后显示过期的 jobs/steps。
- **Markdown 稳健性**：新增 `clampMarkdownSource`（正文 20000 字符、评论/评审 4000 字符截断并加 `…`），
  防止超长外部正文拖慢渲染；Markdown 图片加 `referrerPolicy: 'no-referrer'`，且只接受 http(s) 链接。
- 测试：pulls 新增 5123456789 大 run ID、小数 runId 用例；client-smoke 新增图片安全属性与截断断言；
  契约测试补 `githubRunId` 与刷新重置检查；17 个测试文件全过。

## [1.38.0] - 2026-12-24

### 舒适度

- **评论 / 评审正文 Markdown 渲染**：PR 讨论里的评论与评审正文、Issue 详情里的评论正文改用同一安全
  Markdown 渲染器（`githubCommentBody` → `renderMarkdownBlocks`）；空正文返回 null 不占位。
  仍经 `markdownSafeUrl` 限制链接协议。
- 测试：client-smoke 新增评论 Markdown / 空评论断言；契约测试补 `githubCommentBody` 与
  `.gitbar-pr-comment-body.gitbar-md`；17 个测试文件全过。

## [1.37.0] - 2026-12-24

### 舒适度

- **PR / Issue 正文 Markdown 渲染**：PR 行内详情与 Issue 详情的正文改用已有安全 Markdown 渲染器
  （`renderMarkdownBlocks`：标题、列表、代码块、强调、引用、链接），不再只显示 `pre-wrap` 纯文本；
  空正文仍显示「没有描述」。链接仍经 `markdownSafeUrl` / `safeHttpUrl` 只允许 http(s)。
- 测试：client-smoke 新增 Markdown 块渲染、javascript 链接拒绝、`safeHttpUrl` 与空正文提示断言；
  契约测试补 `githubMarkdownBody` 与 `.gitbar-md-body`；17 个测试文件全过。

## [1.36.0] - 2026-12-23

### 舒适度

- **Actions 本地筛选**：Actions 区新增「筛选运行（流程/分支/事件/状态）」输入框，按标题、流程名、分支、事件、
  状态或运行编号过滤已加载的运行；无匹配时显示「没有匹配的运行」。
- 契约测试补 Actions 筛选；17 个测试文件全过。

## [1.35.0] - 2026-12-23

### 舒适度

- **Actions 状态本地化补全**：新增 requested（已请求）/ waiting（等待中）/ pending（待运行）/
  action_required（需要处理）/ stale（已过期）/ startup_failure（启动失败）的中英文显示。
- **Actions 数量与 job 跳转**：标题显示已加载/总数（`N / total`，仅总数更大时）；每个 job 增加「打开」按钮，
  点击打开 GitHub 上该 job 的页面（经 `safeHttpUrl` 校验）。
- 契约测试补状态映射、数量显示与 job 跳转；17 个测试文件全过。

## [1.34.0] - 2026-12-23

### 功能

- **GitHub Actions 运行详情只读视图**：
  - Host `GET /github/actions/run?name=owner/repo&runId=100`：读取 run 摘要 + `jobs`（最多 50 个，name/status/conclusion/
    startedAt/completedAt/htmlUrl + steps 的 name/status/conclusion），返回 `jobsError`（jobs 失败不影响主体）；
    不存在返回 `run-not-found`；10 秒读缓存。
  - 客户端 Actions 行增加「详情 / 收起」：展开后显示各 job 的状态、耗时与步骤列表（步骤名 + 本地化状态），
    展示 `githubDurationText` 计算的耗时（秒/分/时）；无任务/加载失败有提示。
- 测试：pulls 测试补 actions detail URL、run/jobs/steps 字段、非法 runId、run-not-found；契约测试补详情 UI；
  17 个测试文件全过。

## [1.33.0] - 2026-12-22

### 功能

- **GitHub Actions 运行只读列表**：仓库详情新增 Actions 区（位于 Issues 之后）：
  - Host `GET /github/actions/runs?name=owner/repo&page=1`：每页 10 条运行，映射 id/runNumber/attempt/
    name/title/event/status/conclusion/branch/headSha/htmlUrl/createdAt/updatedAt，返回 page/hasMore/totalCount；
    10 秒读缓存。
  - 客户端独立 `RepoActionsSection`：刷新、加载更多、点击运行打开 GitHub Actions 页面；状态复用检查结论
    本地化（通过/失败/进行中/排队中/取消/跳过/超时等），失败复用限流/权限/网络分类与重试。
- 测试：pulls 测试补 Actions URL、字段映射、第二页与路径校验；契约测试补 Actions 区；17 个测试文件全过。

## [1.32.1] - 2026-12-22

### 文档与版本对齐（发布前总检）

- README 更新到 DSH **0.3.0-rc.4** / `engines.dsh: ^0.3.0-rc.4`，去掉旧的 0.2.1-rc.5 与 `<0.3.0` 说明。
- README 的 GitHub MCP 行修正为当前实现：token 存 DSH 凭据库、Host 运行时挂载远程 MCP，不再声称写入
  Harness 家目录 `.env`；补充环境变量路径与 `DSH_GIT_BAR_MCP=off`。
- README 安全边界补充：Web 路由 `auth: 'required'`、同源/512KB 限制、路径与 `http(s)` 链接策略。
- README 测试数量改为 17 个测试文件；更新 GitHub PR / Issues 功能行（讨论、评论/评审、详情）。
- 契约测试新增文档一致性检查：README/CHANGELOG 当前版本、DSH 兼容范围、MCP/安全文案不得回退。
- 17 个测试文件全过，`npm run check` 通过。

## [1.32.0] - 2026-12-22

### 可测试性与回归保护

- **PR 详情/讨论状态纯函数化**：把展开、收起、详情返回、评论开始、评论返回的状态转换抽成
  `prDetailExpandState` / `prDetailCollapseState` / `prDetailLoadedState` / `prCommentsBeginState` /
  `prCommentsLoadedState`，组件内统一使用；这些纯函数通过非枚举的 `__dshGitBarTest` 测试钩子暴露。
  - `test/client-smoke.test.mjs` 新增 8 条状态断言：打开时清空旧评论、缓存详情立即显示但讨论仍加载、
    只接受当前 PR 的迟到评论/详情、切换 PR 不串号、收起清空、显式刷新清旧评论、失败原因保留。
  - 契约测试新增：展开必须先写入 `prDetailExpandState` 再 `loadPrComments(number)`，防止上次的评论串号回归。
- **并发缓存竞态测试**：`test/github-cache.test.mjs` 使用可延迟的 fetch，验证写操作进行中读取会绕过缓存且不写缓存，
  写完成后读取重新拉取最新数据，而不是写前旧值。
- 行为保持不变；17 个测试文件全过，`npm run check` 通过。

## [1.31.1] - 2026-12-22

### 修复（安全与稳定性复查）

- **PR 讨论串号**：展开 PR 时 `loadPrComments(number)` 原先在 `setPr({expanded:number})` 之前调用，守卫
  `previous.expanded !== number` 使评论状态更新全部失效——打开新 PR 会短暂/持续显示上一个 PR 的评论，缓存命中时
  甚至完全不变。现在先写入展开状态与清空旧评论，再加载评论；收起时同时中止评论请求并清空状态。
- **Issue 详情字段与列表不一致**：`/github/issue` 之前用评论数组覆盖了 Issue 摘要里的 `comments` 数值，
  与 `/github/issues` 的 `comments` 计数含义冲突。现在 `comments` 保持数字计数，评论数组改为 `commentList`
  （最多 50 条）；客户端详情改为读取 `commentList`，测试同步更新。
- **写操作期间的缓存竞态**：新增模块级 `routeMutationDepth`；任何写请求执行期间，`cachedRoute` /
  `cachedGithubRead` 都绕过读写缓存，写请求结束（finally）再次清空并递增 epoch，避免读到并缓存写前旧数据。
- **设备登录/登出未清客户端缓存**：新增 `clearGithubPrCaches()`，设备登录完成与 GitHub 设置页登出现在也会清空
  PR 列表/详情/讨论缓存（此前仅 PAT 登录与账户页登出会清）。
- **并发刷新共用 refresh token**：`githubAccessToken` 改为同步建立 single-flight 任务（在第一个 await 前赋值），
  并发请求只刷新一次；新增 `githubAuthGeneration`，若刷新完成前发生登录/登出则丢弃结果（写入后也会再检查并回滚
  仍属于本次刷新的旧 grant），避免旧 grant 覆盖新状态。新增并发刷新测试。
- **评审接口失败不再伪装为空**：`/github/pr/comments` 的 reviews 请求失败时返回 `reviewsError`，界面显示
  「评审加载失败」（保留已加载的评论），不再显示「暂无评论或评审」；新增对应测试。
- **GitHub 响应体读取失败/非法 JSON**：`githubRequest` 不再吞掉 `response.text()` 异常或把非空畸形 2xx JSON
  当作 `{ok:true,data:null}`；分别返回 `reason:'network'` / `reason:'bad-response'`，避免 Issues/PR 列表被误判为
  空并缓存。新增对应测试；17 个测试文件全过。

## [1.31.0] - 2026-12-22

### 舒适度

- **讨论时间友好显示**：新增 `githubTimeText`，PR 评论/评审时间、Issue 评论时间与 Issues 列表更新时间
  统一按「刚刚 / N 分钟前 / N 小时前 / N 天前」显示（无法解析时回退原文）。
- **展示更多讨论内容**：PR 行内详情最多显示 20 条评论 + 20 条评审（原来各 10 条），Issue 详情最多显示 50 条
  已加载评论（原来 10 条）；列表区域保持限高滚动。
- 契约测试补时间格式化与展示上限；17 个测试文件全过。

## [1.30.0] - 2026-12-22

### 功能与舒适度

- **Issue 详情只读视图**：
  - Host `GET /github/issue?name=owner/repo&number=12`：并行读取 issue 与最多 50 条评论，返回正文、标签、
    评论（author/body/createdAt/htmlUrl）；PR 编号返回 `not-an-issue`，不存在返回 `issue-not-found`，
    走 10 秒读缓存。评论接口失败时主体仍返回并带 `commentsError`。
  - 客户端 Issues 列表每行增加「详情 / 收起」按钮：展开显示全部标签、正文、最新评论（最多 10 条，
    作者/时间可点击打开 GitHub 评论页）；评论加载失败显示错误提示。
- 测试：pulls 测试补 issue 详情请求/字段、PR 编号拒绝、非法编号；契约测试补详情 UI 与路由；17 个测试文件全过。

## [1.29.0] - 2026-12-22

### 舒适度

- **PR 标签**：`githubPrSummary` 增加 `labels`（最多 10 个），PR 列表行内展示前 3 个标签。
- **检查与评审状态本地化**：PR 详情的 check 结论（success/failure/cancelled/skipped/timed_out/neutral/
  in_progress/queued）与评审状态（APPROVED/CHANGES_REQUESTED/COMMENTED/DISMISSED/PENDING）按中文/英文显示，
  不再显示 GitHub 原始大写值。
- 测试：pulls 测试补 PR labels 映射；契约测试补标签与状态本地化；17 个测试文件全过。

## [1.28.0] - 2026-12-22

### 功能

- **GitHub Issues 只读列表**：仓库详情中新增 Issues 区（位于 PR 区之后）：
  - Host `GET /github/issues?name=owner/repo&state=open|closed&page=1`：每页 30 条，GitHub Issues API 中的
    PR 条目会被过滤掉；返回 number/title/state/author/labels/comments/createdAt/updatedAt/htmlUrl/hasMore；
    走 10 秒读缓存。
  - 客户端独立 `RepoIssuesSection`：open/closed 标签、刷新、本地筛选（标题/作者/标签/编号）、加载更多、
    点击在浏览器打开 GitHub Issue；错误复用限流/权限/网络分类与重试。
- 测试：pulls 测试补 issues 列表 URL、PR 过滤、字段映射、closed 第二页与路径校验；契约测试补 Issues 区；
  17 个测试文件全过。

## [1.27.0] - 2026-12-22

### 安全与舒适度

- **统一外部链接安全校验**：新增 `safeHttpUrl`，仅允许 `http(s)://`；应用到仓库主页（GitHub API 的 `homepage`
  可为任意字符串）、分支/标签/commit 链接、Markdown 链接、克隆面板外部链接以及 PR 文件/检查/讨论链接。
- **GitHub 读取错误分类**：仓库列表与贡献图出错时区分限流、权限不足、令牌无效、未登录与网络失败，
  不再一律显示「网络检测失败」。
- 契约测试补外部链接守卫与读取错误映射；17 个测试文件全过。

## [1.26.0] - 2026-12-22

### 舒适度

- **PR 行内统计**：PR 列表行内展示新增/删除行数（`+N -M`）与评论数（`N 条评论`），数据来自列表接口已有字段。
- **PR 讨论缓存与刷新**：客户端按仓库 + 编号缓存评论/评审 15 秒，与列表/详情缓存一起在写操作、登录/登出时清空；
  讨论标题旁增加「刷新」按钮，强制重新读取。
- **讨论跳转**：评论作者/时间与评审作者/状态/时间变为可点击按钮，在浏览器打开 GitHub 对应的评论/评审页面
  （复用 `openLink` 的 http(s) 协议校验）。
- 测试：契约测试补 PR 讨论缓存/刷新、行内统计与可点击标题；17 个测试文件全过。

## [1.25.1] - 2026-12-20

### DSH 0.3.0-rc.4 兼容

- `cordis.patch.yml` 的 `!!js` 必须是真正的 YAML 标签标量（之前是带引号的字符串）。DSH 0.3 的
  Cordis Loader 1.0.0-rc.9 会再次校验 entry options，带引号的 `'!!js ...'` 会报
  `disabled must be a boolean`；现在改成 `disabled: !!js "!process.env..."` 与 `Authorization: !!js '...'`。
- `engines.dsh` 更新为 `^0.3.0-rc.4`（当前运行时）。
- 审核 webServer 0.3 路由准入：显式声明 `auth: 'required'`（默认也是 required），不允许匿名访问。
- `dsh-git-bar/github-mcp` 行不再因 entry 校验失败而被跳过；bundle 安装恢复 `application: applied`。
- 17 个测试文件全过。

## [1.25.0] - 2026-12-20

### 功能与舒适度

- **PR 讨论只读视图**：新增 `GET /github/pr/comments?name=owner/repo&number=9`，读取 issue 评论（最多 50）与
  PR 评审（最多 30，author/state/body/submittedAt）；走 10 秒读缓存。PR 行内详情展开后自动加载并显示
  「讨论 · N」列表（作者、时间/评审状态、正文）；评论接口失败降级为错误提示，不影响详情。
- **分支选择器筛选**：BranchPicker 顶部增加「筛选分支…」输入框，按名称过滤；无匹配有提示。
- **外部链接协议校验**：`openLink` / `openPrUrl` 仅接受 `http(s)://` URL，拒绝异常协议。
- 测试：pulls 测试补 `pr/comments` 正反例；契约测试补评论 UI 与分支筛选；17 个测试文件全过。

## [1.24.0] - 2026-12-20

### 性能与舒适度

- **GitHub 只读接口缓存**：`github/repos`、`github/repo`、`github/tree`、`github/file`、`github/profile`、
  `github/activity`、`github/contributions`、`github/pulls`、`github/pr/detail` 走 10 秒共享读缓存（只缓存
  `ok:true`，按 URL 键）；任何非 GET 请求清空并递增 epoch；`github/repo?fresh=1` 可绕过（手动重试带 fresh）。
  沿用 `DSH_GIT_BAR_DISABLE_ROUTE_CACHE=1` 开关。
- **GitHub 账号页重绘减负**：去掉每 30 秒 `setNowTick` 触发的整页重渲染（相对时间改按 `Date.now()` 计算），
  账号状态轮询 30s → 60s。
- **错误反馈**：仓库详情错误文案区分 `rate-limit` / `forbidden` / `bad-credentials` / `network`。
- 新增 `test/github-cache.test.mjs`（缓存命中与写操作失效）；17 个测试文件全过。

## [1.23.2] - 2026-12-20

### 复查修复

- `RepoPullsSection` 的 `key` 带上仓库全名：切换仓库时连同未完成的 PR 请求/确认状态一起重置，避免一帧旧列表。
- Stash 保存确认条在 `sessionId`/`token` 变化时自动收起，不会带到新会话。
- 复查确认 pointer-events 修复顺序与其它 `.gitbar-gp-dialog` 用户（`gitbar-gp` 子节点）无回归；未发现其他缺陷。
- 16 个测试文件全过，`git diff --check` 干净。

## [1.23.1] - 2026-12-20

### 修复

- **GitHub 仓库详情无法点击/滚动**：共享的 `.gitbar-gp-dialog{pointer-events:none}` 被判给仓库详情对话框，
  但它没有 `.gitbar-gp` 子节点来恢复 `pointer-events:auto`。现在给 `.gitbar-repo-dialog` 加
  `pointer-events:auto`（内联样式同样设置），并把 `.gitbar-repo-body` 设为 `flex:1 1 auto` 保证可滚动。
- 同样修复 `.gitbar-clone-progress-dialog`（克隆进度对话框同样缺 `.gitbar-gp` 子节点，按钮此前不可点）。
- 契约测试新增仓库详情 dialog 的可交互性/滚动兜底检查；16 个测试文件全过。

## [1.23.0] - 2026-12-18

### 安全与舒适度

- **手动保存 stash 增加确认**：Stash 面板点「保存当前改动」/在说明框回车后不再立即执行，先显示确认条
  「确认将当前改动保存到 stash？」；确认后才调用 `stash/push`，取消关闭确认条。
- **PR 详情文件/检查可点击**：改动文件与检查项变为按钮，点击在浏览器打开 GitHub 对应页面（弹窗被拦截时复制链接）；
  `/github/pr/detail` 的 files 增加 `blobUrl`。
- 测试：契约测试补手动 stash 确认与 PR 详情链接；16 个测试文件全过。

## [1.22.0] - 2026-12-18

### 功能与性能

- **PR 详情补全**：`/github/pr/detail` 现在同时返回改动文件（最多 50 个：文件名、状态、增删行数）和
  head 提交的 check-runs（最多 20 个：名称、状态、结论）；文件或检查接口失败不影响 PR 主体详情。
- PR 行内详情展示文件列表与检查状态（通过/失败/进行中着色），正文下方限高滚动。
- **PR 详情缓存**：客户端按仓库 + 编号缓存 30 秒，行内详情与合并预检共用；新建/合并/关闭/重开或登录/登出
  清空，减少重复 GitHub API 调用。
- 测试：pulls 测试补文件/检查请求、失败降级与缓存相关契约；16 个测试文件全过。

## [1.21.0] - 2026-12-18

### 安全与舒适度

- **通用请求大小保护**：所有非 GET/HEAD 请求在读取前检查 `Content-Length`，超过 512KB 直接返回 413
  `payload-too-large`；PR 路由对无长度（chunked）的超限 body 仍返回 `payload-too-large`。
- **GitHub 内容路径校验**：`github/tree` 与 `github/file` 拒绝 `.`/`..` 路径段与超长段（`bad-path`），
  避免 contents API 路径穿越；之前只有仓库名做了校验。
- **PR 行内详情**：每条 PR 增加「详情」按钮，展开后读取 `/github/pr/detail`，显示可合并/冲突/blocked
  状态与 PR 正文（纯文本、滚动区域）；再次点击收起。
- **标签创建反馈**：分支面板创建标签成功后显示「已创建标签 <name>」，失败仍显示具体原因。

## [1.20.0] - 2026-12-16

### 功能与性能

- **PR 区块完整隔离**：列表/确认/错误/详情状态全部搬进 `RepoPullsSection`，展开合并确认、翻页、筛选都只重渲染
  PR 区，不再带动 GitHub 账号页（仓库列表、资料、贡献图、仓库详情）重渲染。
- **合并前预检**：点合并先请求 `GET /github/pr/detail`，确认条显示「正在检查合并状态… / 可合并 / 存在冲突 /
  被保护或检查阻止」；冲突或 blocked 时合并按钮禁用。详情接口同时返回 PR 正文与目标仓库默认分支。
- **PR 分页与筛选**：列表每页 30 条，底部「加载更多」按页追加；顶部搜索框按标题/作者/分支/编号过滤已加载的 PR。
- **GitHub 错误分类**：`githubRequest` 识别 403/429 限流（返回 `reason:'rate-limit'` + 重试/剩余/重置头），
  客户端区分「限流」「权限不足（需要 repo 权限）」「令牌无效」「请求内容过大」。
- **读取超限明确化**：请求体超过 512KB 时 PR 接口返回 `payload-too-large`，不再静默变成 `bad-repo` 之类错误。
- **同源保护**：所有非 GET/HEAD 路由检查 `Origin`（http/https 必须匹配 `Host`）与 `Sec-Fetch-Site: cross-site`，
  跨站 POST 返回 403 `bad-origin`；无 Origin、`Origin: null` 与非 http(s) 的桌面端来源保持放行。
- 测试：新增 `test/client-smoke.test.mjs`（用 React/slot 桩执行 client.js 并调用 `apply`，验证模块注册、
  插槽注册、apply 不抛异常）；pulls 测试补分页、详情、限流/权限、超大请求体、同源/跨站；16 个测试文件全过。

## [1.19.0] - 2026-12-16

### 功能与性能

- **PR 关闭/重新打开**：开放 PR 行增加「关闭」，已关闭未合并的 PR 行增加「重新打开」；都先显示确认条，
  确认后调用 `POST /github/pr/state`（PATCH GitHub），已合并的 PR 不允许改状态。
- **PR 列表缓存**：仓库 PR 列表在客户端缓存 15 秒（每个仓库/状态最多 32 条），重开详情瞬间显示；
  新建/合并/关闭/重开以及登录/登出都会清空，刷新按钮与操作后重新加载都带 `fresh` 绕过。
- **新建 PR 表单隔离重渲染**：PR 表单拆成 `PrCreateForm` 子组件，输入标题/描述只重渲染这个小组件，
  不再带动整个 GitHub 账号页（仓库列表、资料、贡献图）重渲染。
- Host：新增 `POST /github/pr/state`（`{name, number, state: open|closed}`；严格校验编号/仓库，
  已合并 `already-merged`，不存在 `pr-not-found`，同状态返回 `unchanged:true` 不发 PATCH）。
- 测试：pulls 测试补关闭、重开、同状态 no-op、已合并拒绝、PR 404；契约测试补 PR 状态路由、列表缓存与
  表单隔离检查；15 个测试文件全过。

## [1.18.1] - 2026-12-16

### 复核修复

- 标题超长返回 `title-too-long`（客户端输入框 `maxLength=256`），不再误报「字段缺失」。
- 合并方式只接受 `merge|squash|rebase`，未知值返回 `bad-method`；PR 编号必须是整数，拒绝 bool/数组。
- 不存在的 PR 返回 `pr-not-found`；草稿 PR 不显示合并按钮。
- 分支删除遇到 422「does not exist」按已删除处理，只有受保护分支才报 `protected`；比较默认分支后再决定是否删除。
- 切换会话时清理 PR 的 pending/busy 状态，不会卡在 Loading/Merging。
- 请求体上限 512KB（含多字节字符的长 PR 描述不会被截断）。

## [1.18.0] - 2026-12-16

### 新功能

- **GitHub Pull requests**：GitHub 账号面板的仓库详情新增 PR 区块：
  - 列出 `open` / `closed` PR（编号、标题、作者、源/目标分支、草稿；点击在浏览器打开）。
  - **新建 PR**：源分支、目标分支、标题、描述、草稿；目标分支默认仓库默认分支，源分支默认首个非默认分支。
  - **合并 PR**：先展开确认条，再选 `merge` / `squash` / `rebase` 并确认；可选「合并后删除源分支」。
    只在同仓库、非目标分支、非保护分支时删除；fork、保护分支、删除失败都不会让已成功的合并报错。
- Host 新路由：`GET /github/pulls`、`POST /github/pr/create`、`POST /github/pr/merge`。PR 编号、仓库名、分支名、
  标题/描述长度都有校验；仓库名拒绝 `.`/`..` 段，避免 API 路径穿越。
- 测试：新增 `test/pulls.test.mjs`（mock GitHub API：列表/创建/合并/已合并/405/受保护分支/fork/关闭/未登录/路径穿越/
  超长标题/非法合并方式），15 个测试文件全过；PR UI 与路由加了契约检查。

## [1.17.1] - 2026-12-14

### 体验与安全

- **显式刷新绕过缓存**：图谱刷新/切换后的重新加载会带 `fresh=1`，Host 直接执行而不读 800ms 快照，避免「点了刷新还是旧图」。
  `/state` 也支持 `fresh=1`。
- **旧客户端兜底**：若仍运行未升级的客户端、以单次点击触发 stash，Host 返回的 `confirm-required` 现在显示为
  「需要再次确认 stash，请重试」，不再落到通用错误。
- **共享请求的同步完成**：`requestJsonShared` 在 `fetch` 不可用、请求同步结束的极端情况下也会回调
  `{ok:false, reason:'no-fetch'}`，不会让订阅者悬空等待。
- 测试：缓存测试增加 `fresh=1` 绕过检查；14 个测试文件全过。

## [1.17.0] - 2026-12-14

### 性能

- **Host 路由短缓存**：`/state`、`/graph`、`/branches`、`/tags`、`/stashes`、`/worktrees` 使用 800ms 读穿缓存；
  同一请求在途时合并为一个 git 读取。任何非 GET 请求都会清空缓存（用 epoch 防止在途旧结果回填），手动 git
  操作最多 800ms 后可见。可用 `DSH_GIT_BAR_DISABLE_ROUTE_CACHE=1` 关闭。
- **客户端请求合并**：新增 `requestJsonShared`，同一个 GET URL 的并发调用共享一次 fetch；最后一个订阅者离开
  才 abort。已接入 state / graph / branches / tags / stashes / worktrees。
- **子组件重渲染**：`GraphTable` 的 `graphGeometry(commits)` 改为 `useMemo`，`GraphCanvas` 用 `React.memo`
  包装；状态/待定变化不再重建 SVG 线程图。
- 测试：新增 `test/cache.test.mjs`（命中、TTL 过期、写操作失效），其余测试默认关闭路由缓存以保证确定性；
  14 个测试文件全过。

## [1.16.0] - 2026-12-13

### 改进

- **自动 stash 增加二级确认**：分支面板切分支、新建分支并切换、图谱切分支，点「先 stash 再切换」后不再立即执行，
  而是显示「确认 stash 当前改动并切换到 <branch>？」以及「改动会存入 stash，可在 Stash 面板恢复」，再点
  「确认 stash 并继续」才真正 stash。
- **Host 层同样强制**：`switch`/`branch/create` 的 `mode:'stash'` 必须带 `confirmStash:true`，否则返回
  `confirm-required`，不会 stash、不会建分支；手动 stash 保存不受影响。
- 测试：新增未确认时拒绝 stash 且不建分支、确认后正常 stash/切换的检查；契约测试覆盖确认文案与 Host 标志。

## [1.15.0] - 2026-12-13

### 改进

- **旧工作树自动登记**：第一次列出某个仓库的工作树时，自动扫描 `.agents/worktrees` 下分支形如
  `dsh-<8位>-<4位>` 且尚未登记的工作树，按分支里的 Session 前缀写入登记表；之后会话归档即可自动清理，
  不需要再点「登记旧工作树」。每个仓库每进程只扫一次，手动按钮保留为补扫。
- 只认插件生成的路径与分支形状，普通分支、手动工作树、主检出不碰；脏的/锁定的只在归档时跳过，不会删除。
- 测试：`/worktrees` 列出即完成登记、随后归档按前缀清理，无需手动操作。

## [1.14.4] - 2026-12-13

### 修复

- **`dirtySwitch is not defined`**：图谱的脏工作区提示被放进了子组件 `GraphTable`，却读取了父组件 `GraphView` 的
  local state。现在 `GraphTable` 只通过 `props.dirtyNode` 接收，`GraphView` 负责构造提示并调用 `resolveDirtySwitch`。
- 新增契约测试：`GraphTable` 源码区间内不允许出现 `dirtySwitch`/`setDirtySwitch`，并检查 `props.dirtyNode` 与
  `dirtyNode: dirtyNode` 的接线，防止同类作用域错误回归。
- 该错误只发生在打开图谱时的组件渲染，不影响 DSH 启动；Host 启动冒烟测试仍全过。

## [1.14.3] - 2026-12-13

### 修复

- **图谱渲染异常也会显示原因**：GraphTable / GraphView 的 catch 不再只给「读取失败」，会把 `error.message` 以小字显示，
  便于区分「请求失败」与「渲染异常」。
- 修复远端 `refs/remotes/origin/HEAD` 被显示成多余的 `origin` 标签（`%(refname:short)` 对远程 HEAD 返回 `origin`，
  之前只按 `/HEAD` 后缀判断而漏掉）。

## [1.14.2] - 2026-12-13

### 修复

- **图谱偶发「读取失败」**：GraphView 在请求失败（非「不是 git 仓库」）时会静默**自动重试一次**（900ms），
  避免插件重装/路由短暂不可用期间留下永久错误态；失败超过一次才显示错误。
- 图谱的 Session id 增加 `lastCapsuleSessionId` 兜底，且错误态会附带一行实际 `reason`，便于定位。
- 自动重试只对 `refresh` 生效一次，不会形成重试循环；会话/搜索词切换时重新武装。

## [1.14.1] - 2026-12-13

### 性能

- 工作树创建进度轮询在连续 5 分钟无活动后**彻底停止**（原来闲置后仍每 15s 请求一次）：第一条消息的工作树只可能在会话
  开始后的几秒内创建，长期会话不再为这个进度条保留后台请求。切换会话会重新开始。

## [1.14.0] - 2026-12-13

### 稳定性与性能

- **客户端请求看门狗**：所有 `requestJson` 默认 120s 超时（可传 `timeoutMs`），超时主动 abort 并回调
  `reason:'timeout'`，按钮不会再无限转圈；卸载时同时清定时器与请求。
- **Host 响应安全**：`send` 检查 `headersSent`/`writableEnded`，客户端断开导致的重复写不再抛异常；`readBody` 监听
  `aborted`，断连上传不会让路由永久挂起。
- **事件与后台任务**：`apply` 对 `installWorktreeHooks` 也加了 try/catch；LLM 建议生成失败不再产生未处理 rejection；
  建议缓存加上 200 条上限（原来只靠 TTL，过期条目不会释放）。
- **工作树查询**：`collectWorktrees` 复用一次 `git worktree list`（原来调两次），并对每个检出并行 `stat`，检出多时
  少一个 git 子进程和串行等待。
- **启动与轮询**：本地仓库预热扫描从 900ms 延后到 5s 且页面隐藏时跳过；GitHub 面板的 30s 轮询在页面隐藏时不再请求。
- **分支脏切换快照**：先 stash 后建分支的提示现在记住当时的分支名，避免用户改输入框后建错分支。
- **归档清理**：会话归档时同时丢弃未消费的第一条消息工作树请求，避免 Map 残留。
- 测试：新增「事件注册失败不冒泡」「归档清掉 pending 请求」两条检查；13 个测试文件全过。

## [1.13.0] - 2026-12-13

### 功能

- **附注标签**：标签区新增「说明」输入；填写后创建附注标签（`git tag -a`），留空仍是轻量标签；成功后可继续创建下一个。
- **旧工作树登记**：工作树面板新增「登记旧工作树」——扫描 `<主检出>/.agents/worktrees` 下、分支形如
  `dsh-<8位>-<4位>` 且尚未登记的工作树，按分支里的 Session 前缀登记；会话归档时按前缀清理干净且未锁定的旧工作树，
  不再需要手动删。只认插件生成的路径与分支形状，普通分支与手动工作树不受影响。
- 测试：`test/worktree.test.mjs` 覆盖登记只收生成形状、归档按前缀清理、普通分支保留；契约测试覆盖附注标签输入与
  backfill 路由。

## [1.12.1] - 2026-12-13

### 修复与性能

- **启动安全**：Host 的 `webServer.register` 包进 try/catch，路由冲突只记 warn，不再让插件加载失败；新增
  `test/startup.test.mjs` 覆盖有/无 webServer、注册抛错、hooks 注册与无事件 ctx。
- **轮询优化**：工作树创建进度改为自适应——创建/失败时 1.5s，空闲 4s，闲置超过 1 分钟 15s，页面隐藏 3s 且不发请求；
  空闲时不再触发无意义重渲染。胶囊自身的轮询本来就有 visibility 处理。
- **修复**：`branch/create` 的 stash 模式改为「先建分支、再 stash」，建分支失败时不会先把改动藏起来；图谱切换失败且
  已 stash 时会明确提示「改动已存入 stash」；补 `stash-failed` 文案。

## [1.12.0] - 2026-12-13

### 功能

- **图谱切分支也接入脏工作区保护**：图谱里点分支切换时，若有未提交改动，先显示「先 stash 再切换 / 直接切换 / 取消」，
  与分支面板一致。
- **新建分支并切换同样保护**：`branch/create` 在 `switch:true` 且工作区有改动时先返回 `dirty`，客户端复用同一个提示；
  `mode:'stash'` 会先 `git stash push -u` 再建分支并切换。
- 测试：`test/daily.test.mjs` 增加 create+switch 的 dirty/stash 两条路径；契约测试覆盖图谱与新建分支的提示复用。

## [1.11.0] - 2026-12-13

### 功能

- **切换分支的脏工作区保护**：分支面板切分支时若有未提交改动，先返回改动数量，由用户选择「先 stash 再切换 / 直接切换 /
  取消」；stash 用 `git stash push -u`（含未跟踪文件），切换失败会说明改动已在 stash 里。图谱等其他调用方保持原来的直接
  切换，不受影响。
- **仅提交已暂存**：提交面板新增「仅提交已暂存」——不再 `git add -A`，只提交 index 里已有的文件，未暂存改动留在工作区；
  暂存区为空返回 `nothing-staged`。
- 测试：覆盖 `switch` 的 dirty/stash/direct 三种路径，以及 `auto-commit` 的 staged-only 提交与空暂存拒绝。

## [1.10.0] - 2026-12-13

### 功能

- **标签面板**：分支面板新增标签区——列出最近标签（名称 + 短哈希）、输入名称即可在**当前分支**创建标签（附注/轻量由
  是否填写说明决定 Host 已支持，UI 先建轻量标签）；重名与非法名有明确提示。
- **推送选项**：提交面板新增「包含标签」（`--follow-tags`）与「强制推送（with-lease）」（`--force-with-lease`）；
  强制推送需要再次点击「推送」确认，选项会透传到 `auto-commit` 与 `push` 两条路径。
- Host：`autoCommit` 把 `followTags` / `forceWithLease` 透传给 `pushCommitted`。

## [1.9.1] - 2026-12-12

### 修复

- 自动创建成功后**先写归档登记再清 `pending`**，避免调用方在登记落盘前看到 `pending=false`（v1.9.0 的
  「archive: dirty worktree retained」测试因此在慢磁盘上抢跑，tag 未发布）。

## [1.9.0] - 2026-12-12

### 功能

- **分支管理**：分支面板新增「新建分支」（可选创建并切换）、「重命名当前分支」、行内删除（当前分支与被其他工作树占用的
  分支拒绝；未合并分支需再次确认后强制删除）。
- **Stash**：胶囊头部新增 stash 入口：保存当前改动（可选包含未跟踪文件）、查看列表、应用 / 弹出 / 删除；有冲突时
  stash 保留并提示去文件列表解决。
- **提交重放**：提交详情新增 Cherry-pick / Revert（二次确认；冲突提示去文件列表解决）。
- **推送选项**：`POST /dsh-git-bar/push` 接受 `followTags`（`--follow-tags`）与 `forceWithLease`
  （`--force-with-lease`），为下一步的推送选项 UI 准备好 Host 侧。
- 测试：新增 `test/daily.test.mjs`，覆盖分支创建/重命名/删除（含未合并与强制）、stash 保存/列表/弹出/空改动、
  标签创建/重名/列表、cherry-pick 与 revert。

## [1.8.0] - 2026-12-12

### 功能

- **工作树创建进度与失败重试**：新会话勾选工作树后，输入框上方出现进度条（准备 → 创建检出 → 切换目录）；创建失败时
  保留失败原因并给出「重试 / 取消」，重试会在会话空闲时立即重新创建并切换，不再只能等下一条消息。Host 新增
  `POST /dsh-git-bar/worktree/create`，`GET /dsh-git-bar/worktree/status` 增加 `failed` / `phase` / `branch`。
- **归档时清理工作树**：本插件为会话自动创建的工作树记录在 `worktrees.json`（`DSH_PROFILE_DIR/data/dsh-git-bar`，
  可用 `DSH_GIT_BAR_DATA_DIR` 覆盖）；`workspace/archive-notice` 时只清理该会话对应的、干净且未锁定的检出，
  脏/锁定/已丢失的保留或忘记录，不碰手工创建的检出。
- **重建丢失的检出**：面板里目录已不存在的登记行新增「重建检出」，按登记的分支（或游离 HEAD）重新 `git worktree add`；
  分支已删除返回 `branch-missing`。
- **创建时选分支**：新建工作树的「起点」从文本框改为最近本地分支下拉菜单，当前分支带标记，另含「当前 HEAD」；
  打开表单时默认当前分支。
- 测试补充：阶段/失败保留/立即重试、归档清理（干净/脏/已丢失）、重建检出、分支选择器契约与 i18n 完整性。

## [1.7.5] - 2026-12-12

### 修复

- **「打开为工作区」按钮显示英文**：`worktreeOpenWorkspace` 漏了中英文词条，补上；契约测试新增「每个 `t('worktree…')`
  键必须在两本字典里都有定义」，以后漏词条会直接失败。
- **切换后反馈不明确**：「回到项目目录 / 在此工作树继续」成功后，面板顶部用成功色显示结果和新目录的完整路径；
  切换是即时生效的，不需要再发一条消息（会话标题栏的路径可能等下一次界面事件才刷新）。

### 功能

- **「在此工作树继续」**：工作树面板里，非当前检出的行新增该动作，把当前会话的工作目录切到那个工作树（工作树必须存在且
  已登记，会话空闲时执行）；这样在主检出和任意工作树之间可以来回切换，不再只有单向的「回到项目目录」。
- Host 新增 `POST /dsh-git-bar/worktree/enter`，返回 `already-current` / `not-listed` / `path-missing` / `session-busy`。

## [1.7.4] - 2026-12-12

### 功能

- **回到项目目录**：工作树管理面板里，当前会话所在的工作树行新增「回到项目目录」——把会话的工作目录切回仓库的主检出，
  工作树与分支保留。只在会话空闲时执行（回合进行中返回 `session-busy`），切回后面板会刷新为「主检出」。
- Host 新增 `POST /dsh-git-bar/worktree/continue`；同时修正了从工作树内部打开管理面板时的「主检出」标记、新建默认目录与
  删除保护：一律以 `git worktree list` 的第一项（主检出）为准，而不是当前会话所在的工作树。
- 自测补充：`test/worktree.test.mjs` 覆盖「工作树 → 主检出」切换、已在主检出、会话未加载三种情况。

## [1.7.3] - 2026-12-10

### 变更

- **新会话页的工作树改成官方式勾选**：工作树入口移到「从 GitHub 克隆」左边；完整版显示「☐ 工作树」，勾选后显示
  「基于 <当前分支>」，表示本会话的第一条消息会在新工作树里运行。Host 在消息进入 Agent inbox 时以 maintenance 创建
  worktree（分支名 `dsh-<会话前 8 位>-<4 位随机>`）并切换工作目录，所以这一轮的工具调用已经在新检出里；创建失败则留在
  原检出继续，不阻塞消息。
- **轻量版不再单独显示工作树入口**：官方 worktree 服务挂载时，工作树相关内容全部收进新会话页的胶囊面板（列表 / 打开
  为工作区 / 手动移除 / 清理失效登记），避免与官方的新建能力重复。
- Host 新增 `POST /dsh-git-bar/worktree/request`、`POST /dsh-git-bar/worktree/cancel`、`GET /dsh-git-bar/worktree/status`；
  `GET /dsh-git-bar/worktrees` 额外返回当前 Session 的 `request`，刷新页面后勾选状态不丢。

## [1.7.2] - 2026-12-10

### 变更

- **新会话页的「新建工作树」与官方对齐**：工作树入口留在工作区/模式选择器那一行的右端（与官方 forge 的
  「新建工作树」同一位置），左侧先显示 `基于 <当前分支>`（游离时「基于当前 HEAD」），右侧「新建工作树」以该分支为
  起点打开创建表单；官方 worktree 服务启用时只显示 `工作树` 管理入口，不重复官方的新建能力。
- Host 的 `GET /dsh-git-bar/worktrees` 额外返回 `currentBranch` / `currentHead` / `detached`，供新会话行显示基准分支。

## [1.7.1] - 2026-12-10

### 功能

- **工作树管理**：胶囊头部新增「工作树」入口（新会话页的工作区行也有一枚快捷入口），列出当前仓库的全部
  `git worktree`（路径、分支/游离 HEAD、短哈希、主检出、锁定、失效登记），并支持：
  - **打开为工作区**：把任意工作树目录注册成 DSH 工作区并打开一个新会话；
  - **移除**：只针对非主检出、未锁定的工作树，二次确认；有未提交改动时由 Git 拒绝并翻译成「先提交或丢弃」，
    分支与提交保留；
  - **清理失效登记**：目录被手动删除后，用 `git worktree prune -v` 清掉登记。
- **按官方能力分两种形态**：Host 通过 `ctx.get('worktrees')` 判断 DSH 官方 worktree 服务（forge 套件）是否启用——
  - **已启用（轻量版）**：只做列表、打开、手动移除、清理失效登记，补官方没有的仓库级管理；新建仍走新会话页的
    「新建工作树」或 `create_worktree` 工具；
  - **未启用（完整版）**：额外提供「新建工作树」表单（分支名、起点默认 `HEAD`、目标目录预览），默认建在仓库的
    `.agents/worktrees/<分支>` 并自动写 `.gitignore`，建好后直接打开为新工作区。
- Host 新增 4 条路由：`GET /dsh-git-bar/worktrees`、`POST /dsh-git-bar/worktree/add`、`POST /dsh-git-bar/worktree/remove`、
  `POST /dsh-git-bar/worktree/prune`；全部复用无 shell 的固定 argv，分支名过 `git check-ref-format --branch`，
  删除只接受当前实际登记的工作树路径。
- 自测：`test/worktree.test.mjs` 覆盖 porcelain 解析、官方服务探测、新建（默认目录/起点/重名/非法分支/占用路径）、
  移除（主检出/锁定/未登记/脏工作树/干净工作树）与 prune。

## [1.6.6] - 2026-12-10

### 修复

- **克隆到盘符根目录失败（`EPERM: operation not permitted, mkdir 'E:\'`）**：以前每次克隆前都无条件 `mkdir(root)`，
  Windows 对已存在的盘符根目录会返回 EPERM。现在先检查：已存在的目录直接使用、绝不 `mkdir`；只有缺失的目录才按需创建。
  同时接受 `E:` 这种只写盘符的输入（按 `E:\` 处理）。
- **明确可克隆范围**：克隆预览会先校验根目录——必须是本机可写目录，或其最近的已存在父级可写；文件、不可写目录、非法路径
  在预览和保存配置时就返回 `root-not-directory` / `root-unwritable` / `invalid-root` 并给出来源原因；克隆卡片显示
  「可克隆到本机任意可写目录（默认 `~/dsh-workspaces`），盘符根目录可直接作为父目录」。
- **克隆根目录编辑器**：修好 `rectRootEditor` 少传翻译函数导致点「修改」不渲染的问题；预览失败（多半是根目录不可用）时
  面板仍保留「克隆根目录 + 修改」入口，不会卡住。

### 变更

- **建议栏每次进入新会话只显示一条建议**：移除每 30–150 秒换一条的轮播逻辑；进入/切换会话时只挑一条并保持不变，
  后台大模型结果到达时若同一条仍存在也保持原样，不再出现「多条建议滚动展出」。

## [1.6.3] - 2026-12-09

### 修复

- **建议栏不再「固定 / 慢几拍」**：位置从「按屏幕坐标计算、只在窗口缩放时重算的 `fixed` 定位」改成**钉在工作区/模式行的布局里**——
  该行成为定位容器，建议栏绝对定位在它上方 10px。于是：
  - 输入框变高（多行草稿、附件预览）、窗口缩放、左右侧栏开合导致会话列变宽/变窄时，建议栏与输入区**在同一帧一起移动**，
    不再滞后、不再错位；
  - 宽度改为跟随输入区（最多 760px），不再按视口宽度计算；
  - 去掉了挂载时机、测量延迟与 `resize` 监听，首帧就是正确位置（以前会先跳到左上角再回来）。
- 契约测试新增两条护栏：建议栏必须是布局锚定（不得再出现 `position:fixed` 或视口测量代码），防止以后改回旧方案。
- **`github.com` 直连兜底**：系统 DNS 把 `github.com` 解析到坏地址（`api.github.com` 却正常）时，设备登录自动改用已知
  边缘 IP 重试（SNI 仍是 `github.com`）；设备验证页立即打开，并复用 TLS 连接，少一次握手。
- **GitHub CLI 同步**：登录后可在 GitHub 卡片里点「同步到 GitHub CLI」，token 只经 stdin 交给
  `gh auth login --with-token`（不进 argv、不进环境变量），让「变更请求 / 工作树」面板共用这次登录；找不到 `gh`
  或未登录时给出行内提示，不影响插件自身的登录状态。

## [1.6.2] - 2026-12-07

### 修复

- 建议首屏响应进一步加快：远端 GitHub 元数据查询最多等待 700ms，超时则先返回工作区/Git 内容建议，不再阻塞首屏。

## [1.6.1] - 2026-12-07

### 修复

- **建议生成延迟/重复调用**：Host 端新增按工作区路径缓存（5 分钟）：
  - 同一工作区的新会话直接复用缓存，不再每次开新会话调用大模型；
  - 首次进入某个工作区时立即返回规则建议（`llmPending: true`），同时在后台调用大模型；
  - 客户端收到 `llmPending` 后每 1.5 秒轻量轮询（最多 8 次），大模型结果就绪后替换规则建议，避免首屏空白和长时间等待。
- 客户端只在结果不含 `llmPending` 时写入 2 分钟本地缓存。

## [1.6.0] - 2026-12-07

### 功能

- **建议改为调用大模型生成**：Host 通过 `ctx.get('llm')` + `agentDefaultModel.currentSelection()` 使用当前默认模型，
  将工作区/远端上下文（分支、最近提交、未提交文件、远端跟踪提交、README/package/TODO 扫描结果）整理为提示词，
  要求模型输出最多 3 条带 `title/detail/prompt/source` 的 JSON 建议。
- 大模型调用失败、超时（12 秒）、未配置模型或返回非法 JSON 时，自动回退到原有规则建议，保证建议条不空白。
- 生成结果会去掉 Markdown 代码围栏后解析，detail 保留来源说明，prompt 可直接填入对话框。

## [1.5.9] - 2026-12-07

### 功能

- **最近改动驱动建议**：新增读取当前分支最近 5 条提交，生成 `continue-recent` 建议，detail 引用最近 3 条提交的短哈希与标题；
- **工作区改动审查**：有未提交改动时生成 `review-workspace`，detail 列出具体改动文件并建议逐项检查 diff、边界条件、错误处理、兼容性和测试覆盖；
- **远端最近提交**：读取 `origin/HEAD` 指向的远端跟踪分支最近 5 条提交，生成 `remote-recent`，提示判断哪些提交尚未进入本地分支、是否需要拉取/合并/cherry-pick。

## [1.5.8] - 2026-12-07

### 功能

- **内容级建议**：不再只看 Git 状态，新增工作区内容扫描：
  - 扫描 README 标题，缺失安装/使用/测试章节时建议补文档；
  - 读取 package.json，按 test/check/lint 脚本建议运行验证，或提示补最小测试脚本；
  - 扫描源码 TODO/FIXME/HACK，生成具体文件与行号的待办建议；
  - 无明确待办时按源码文件清单建议梳理模块边界与最小改动范围；
  - 登录 GitHub 时读取远端仓库描述、主题和开放 issue 数，生成远端内容建议。
- 这些内容建议与 Git 状态建议一起参与排序，最多展示 6 条。

## [1.5.7] - 2026-12-07

### 功能

- **非 Git 工作区也提供建议**：以前 suggestions 只读取 Git 信号，非 Git 工作区直接返回空列表；现在检测目录内容后生成通用建议：
  梳理工作区、运行测试/依赖检查（有 package.json）、完善 README、检查源码结构、制定执行计划。
- `GET /dsh-git-bar/suggestions` 支持可选的 `cwd` 查询参数（只读诊断/测试用），便于验证非 Git 工作区路径。

## [1.5.6] - 2026-12-07

### 修复

- **建议详细描述进一步细化**：detail 补充分支名、具体涉及文件、最近提交、远端分支/标签等上下文，并给出分步骤的处理建议。
- **填入对话框的提示词细化**：prompt 改为可执行的完整指令，包含检查 diff、归类改动、运行测试、汇报结果等明确步骤。
- **Hero 间距进一步拉开**：除了 CSS 规则外，运行时直接给 `composerHero`、`heroWorkspaceRow`、`composerStack`、HeroShell stack/root 写入 inline spacing，确保不同 DSH 版本/CSS 层级下都生效。

## [1.5.5] - 2026-12-05

### 修复

- **解释增加来源与详细建议**：每条 detail 统一以「来源：当前工作区 / 远端 Git」开头，正文补充分支、文件、远端分支/标签等上下文，
  并给出先列检查清单、逐步执行、记录结果的后续动作，整体约 2–3 句话。
- **布局间距加强**：对 `composerHero`、`heroWorkspaceRow`、`composerStack` 以及 HeroShell 的 stack/root 增加 `!important`
  间距规则，进一步拉开 logo/标题/工作区行与输入框的距离。

## [1.5.4] - 2026-12-05

### 修复

- **悬停出现两行解释**：去掉建议按钮/来源图标上的原生 `title` 属性（浏览器延迟弹出的 tooltip），只保留自定义悬停解释。
- **解释内容增强**：每条建议的 detail 增加分支名、改动文件、最近提交、远端仓库/分支/标签等上下文，约两句话，参考截图内容。
- **布局留白**：为 Hero 的 `composerHero`、`heroWorkspaceRow` 和 `composerStack` 增加间距，拉开 logo/标题与输入框区域的距离。

## [1.5.3] - 2026-12-05

### 修复

- **建议位置真正移到工作区/模式选择行上方**：从 `conversation.input.dock`（位于该行下方）改注册到
  `conversation.hero.options`，并采用 fixed 定位按 `heroWorkspaceRow` 的屏幕坐标计算位置，居中显示在该行上方 10px。
- **悬停解释**：鼠标悬停建议时显示 `detail` 文案（一两句话的简短解释），并保持高亮。
- 补充 harness v176 悬停解释断言。

## [1.5.2] - 2026-12-04

### 界面

- **建议位置**：继续位于输入区上方，增加上下留白并保持水平居中，与上方工作区/模式行拉开距离。
- **初始亮度降低**：默认文字透明度约 88%，来源图标更淡；悬停时提亮为正常文字色，并显示详情。
- **来源图标**：当前工作区使用 Git 分支图标；远端 Git 改为 GitHub 标志（不再使用地球）。
- **点击后行为**：点击建议会把提示词填入输入框，同时隐藏该建议条（与参考图一致），下一轮刷新时再出现。

## [1.5.1] - 2026-12-04

### 界面

- **建议条去掉外框**：不再使用带边框/背景的建议框，改为纯文本行；悬停通过文字变蓝 + 下划线高亮，不再有盒子感。
- **建议字号加大**：建议标题 13px，提示 10.5px。
- **来源图标**：建议前显示来源图标——文件夹表示「来自当前工作区」，地球表示「来自远端 Git」，悬停图标显示来源说明。

## [1.5.0] - 2026-12-04

### 功能

- **新会话后续建议**：在工作区新会话的输入框上方显示一行建议（来自当前工作区 Git 状态与远端仓库信息）。
  - 只在新会话（`SessionSnapshot.blank`）显示；
  - 悬停高亮并显示一句简短详情；
  - 点击通过 `InputActions.captureInsertion()` + `insertText()` 把建议提示词填入对话框；
  - 概率刷新（约 45–90 秒，65% 概率换一条），建议列表按 Session 缓存 2 分钟并预取，切换会话/重进时即时显示；
  - Host 新增 `GET /dsh-git-bar/suggestions?session=`，根据改动数、ahead/behind、最近提交、远端、标签等生成最多 6 条建议。

## [1.4.66] - 2026-12-02

### 修复

- **分支/标签列表真正打不开的根因**：`menuPos` 状态被误插入到 GitHub 账号页组件，`RefSwitcher` 内没有 `setMenuPos`，
  点击时抛出 `ReferenceError: setMenuPos is not defined`。已把状态移到 `RefSwitcher` 内部，并补充 harness 用例
  （v175b：RefSwitcher 按钮点击后确实渲染顶层 dialog + 两列菜单）。
- 同时保留 v1.4.65 的侧栏同款图谱 logo、6px 间距和顶层 dialog 渲染。

## [1.4.65] - 2026-12-02

### 修复

- **图谱 logo 与左栏本地 Git 图标一致**：改用同一套 SVG（三节点 + 分支连线），并与右侧分支按钮拉开 6px。
- **分支/标签菜单打不开**：菜单从普通 `div` 改为原生 `<dialog>` 顶层显示，避免被胶囊面板的 `overflow:hidden/will-change`
  裁切；打开时按按钮坐标定位，关闭/Esc 正常收起。

## [1.4.64] - 2026-12-02

### 修复

- **图谱 logo 恢复为真正的 Git 图谱图标**：由六个小方块改为节点 + 连线的图谱形状（可点击打开/关闭图谱）。
- **分支/标签菜单不再被胶囊高度裁切**：菜单改为 `position:fixed` 并按按钮位置计算坐标，最大高度取决于视口（70vh），
  列内独立滚动；不再受胶囊展开面板的 `max-height/overflow` 限制。

## [1.4.63] - 2026-12-02

### 修复

- **文件状态颜色不显示**：M/A/D/R/U/冲突改用明确的 VS Code 风格 `rgb(...)` 颜色（M 琥珀、A/U 绿、D/! 红、R 蓝），不再被主题 token 同化成白色。
- **状态标记悬停提示**：悬停显示「已修改 / 新增 / 删除 / 重命名 / 未跟踪 / 冲突」。
- **胶囊图谱入口**：移除额外添加的图谱按钮；直接点击最左侧的图谱 logo 打开/关闭图谱，分支/标签控制仍在其右侧。
- **标签/分支菜单行高**：下拉项高度与内边距增大，标签不再拥挤；本地详情标签也增加了行高。
- **游离 HEAD 显示标签名**：`/refs` 增加 `git describe --tags --exact-match HEAD` 的 `tag` 字段，胶囊优先显示标签名而不是 `HEAD@<hash>`。

## [1.4.62] - 2026-12-02

### 功能

- **终端窗口标题显示仓库名**：打开本地仓库终端时执行 `title <仓库目录名>`，不再使用固定标题。
- **文件预览标注 Git 状态**：本地文件树按 `git status --porcelain` 在文件名右侧显示 M/A/D/R/U 等状态标记，并带颜色。
- **文件预览顶部路径优化**：面包屑改为「📁 仓库 › 目录」；预览头部把目录弱化、文件名加粗显示。
- **胶囊分支/标签栏重构**：移除此前额外的选择栏；原「打开图谱」按钮改为分支/标签控制，显示当前分支（游离时显示标签），
  点开分两列列出分支与标签；图谱入口移到它左侧的图谱小图标。

## [1.4.61] - 2026-12-02

### 修复

- **VS Code 配色真正生效**：关键词蓝色、字符串鲑红、数字浅绿、注释绿色、正文浅灰，全部使用 `rgb(...)` 明度值，
  不再依赖可能被主题同化的语义 token。
- **仓库详情底色过亮**：GitHub 仓库详情卡片与本地 Git 详情对话框统一改用 `--dsw-alias-bg-layer-1` 深色底。
- **嵌套面板不再露出上一级边缘**：打开文件浏览器时隐藏仓库详情对话框（保持状态），关闭文件浏览器后恢复显示，
  同一时刻只看到一级面板。
- **标签确认位置**：确认按钮改为直接出现在所点击标签按钮的下方，不再出现在整个标签列表底部。
- **终端窗口标题**：命令行内执行 `title dsh-git-bar`，不再显示 `\\` 之类的异常标题。

## [1.4.60] - 2026-12-02

### 修复

- **文件预览背景太亮**：预览对话框、正文与代码区统一改用 DSH 深色层 token（`--dsw-alias-bg-layer-1`），不再透出浅色底。
- **代码没有颜色区分**：重写预览高亮器，按 VS Code 配色思路区分关键字（橙）、字符串（绿）、数字（蓝）、注释（灰斜体），
  并保留行号；颜色全部使用主题 token。
- **Markdown 预览观感差**：为文件预览增加 Markdown 排版样式（标题层级、列表、引用、代码块、表格、链接）。
- **标签切换增加二级确认**：点击标签不再立即切换，在标签下方弹出「切换到标签 ...？」确认条，确认后才执行 checkout。
- **终端打开报「Windows 找不到 dsh-git-bar」**：`cmd start` 的第一个参数必须是空标题 `""`，之前把 `dsh-git-bar` 当成了程序名；
  已修正为 `start "" cmd.exe /k cd /d <路径>`。

## [1.4.59] - 2026-12-02

### 修复

- **打开文件浏览器会关掉仓库详情**：仓库详情的「点击外部关闭」现在会忽略文件浏览器对话框内的点击，嵌套面板可正常操作。
- **文件预览全部是纯文本**：Markdown 文件按 Markdown 渲染；代码文件带行号与轻量语法着色（关键字/字符串/注释，使用主题 token）。
- **标签可切换**：本地详情里的标签现在可点击，检出该标签（游离 HEAD）；分支仍可切换。
- **胶囊面板加入分支/标签切换**：会话右上角 Git 胶囊面板顶部新增「分支 / 标签」下拉，切换后刷新面板；Host 新增 `GET /refs`。
- **终端按钮没反应 / 提示显示在上一级面板**：终端改用 `cmd.exe start` 打开真实控制台窗口；本地详情的拉取/抓取/终端/切换结果改为在详情面板内显示，不再落到被遮住的外层面板。
- **星标按钮太小**：星标点击区与字号增大（26×26、18px）。

## [1.4.58] - 2026-12-02

### 功能

- **文件树 + 文件内容预览**：GitHub 仓库详情与本地 Git 详情都新增「浏览文件」按钮，打开文件浏览器——
  面包屑目录导航、目录/文件列表（目录在前）、右侧等宽字体内容预览，支持二进制提示、超长截断提示与加载/错误态。
  Host 新增 `GET /github/tree`、`GET /github/file`、`GET /local/tree`、`GET /local/file`。
- **本地仓库快捷操作**：详情标题行提供「拉取」「抓取」「终端」；分支列表对非当前分支提供「切换」。
  Host 新增 `POST /local/git`（fetch/pull/checkout）与 `POST /local/terminal`；操作成功后自动刷新详情与图谱（`/local/state?fresh=1`）。
- **收藏与目录分组**：本地 Git 列表支持星标收藏（保存到配置 `localFavorites`），列表按「收藏」+ 各扫描根目录分组展示。

## [1.4.57] - 2026-12-01

### 修复

- **克隆完成时在非 GitHub 面板也会强制跳转**：之前只用「侧栏模式 = GitHub」判断，用户实际可能在设置、其他面板或会话中。
  现在改为检查当前**激活面板 id 是否就是 GitHub 账号页**（`layout.panelInfo.activePanelId === 'dsh-git-bar-github'`）且模式为 github；
  只有此时才自动跳转。其他情况下仅静默创建该路径的工作区，使其出现在工作区栏，不切换用户当前页面。

## [1.4.56] - 2026-12-01

### 修复

- **选择目录后进度出现太慢**：点击「克隆」立即在该仓库行显示「准备中…」占位，选定目录后无缝切换为真实进度。
- **进度卡在 100%**：Host 的克隆任务完成状态是 `done`，客户端此前只认 `finished`，导致一直按「进行中」渲染。
  现在 `done` 与 `finished` 同样视为完成，并触发工作区创建与自动跳转。
- **仓库详情面板滚动方式**：详情面板改为固定高度（82vh），内部「改动文件 / 最近提交 / 分支 / 图谱」各自独立滚动，
  整个面板不再整体滚动，避免滚动一个模块把其他模块顶出视野。

## [1.4.55] - 2026-12-01

### 界面

- **克隆进度改到仓库行内**：点击「克隆」选定目录后，不再弹居中面板；进度条直接显示在该仓库按钮下方，
  包含进度条、百分比与阶段文字。
- **进度持久**：克隆任务保存在模块级 store 中，切换面板（例如去「本地 Git」再回来）后进度仍在并继续更新；
  完成后显示「克隆完成」。
- **完成后静默建工作区**：克隆结束自动在 DSH 创建工作区；如果用户此刻停在 GitHub 页面，会自动跳转到该工作区的新会话。

## [1.4.54] - 2026-12-01

### 修复

- **Windows CI 本地扫描测试误报（1.4.53 因此未发布）**：Windows 临时目录可能用 8.3 短路径（`RUNNER~1`）而 git 返回长路径
  （`runneradmin`），严格路径相等判断会拒绝真实仓库。扫描校验改为「`rev-parse --is-inside-work-tree` 为 true 且
  顶层目录名与候选目录名一致」，既排除伪造 `.git`，又不受 Windows 路径拼写影响。

## [1.4.53] - 2026-12-01

### 修复

- **较长的 Git 图谱显示不全**：详情图谱改为请求最近 100 条提交，取消容器 340px 限高裁剪，随面板整体滚动。
- **本地 Git 面板滚动丢失**：`GitbarMainPanel` 新增 `gitbar-main-host` 宿主样式（`height:100%; min-height:0; overflow:hidden`），
  页面恢复整页滚动。
- **GitHub 克隆按钮一直「读取中」**：改为点击克隆后先调用 `uiWorkspace.pickDirectory()` 选择目标文件夹，
  再以 `background:true` 发起克隆，并弹出**克隆进度面板**（仓库名、目标路径、进度条、百分比/阶段，完成后可直接打开工作区）；
  不再依赖此前卡住的克隆面板状态读取。
- **本地扫描把非 git 目录（如 ROBOTAC）当成仓库**：扫描命中 `.git` 条目后现在会执行 `git rev-parse --show-toplevel`
  校验，并且要求该目录就是仓库顶层；子模块指针或伪造的 `.git` 文件不会再被收录。

## [1.4.52] - 2026-12-01

### 修复

- **「添加目录」改用与克隆面板「修改目录」相同的原生目录选择器**：通过 `uiWorkspace.pickDirectory()` 调起系统的文件夹选择界面
  （真正选中文件夹并返回路径）；只有该服务不可用时才退回打开文件管理器。
- **GitHub 账号页的「克隆」按钮没反应**：克隆面板此前只挂在胶囊组件里，账号页搬到侧栏后没有宿主，按钮打开了 store 却没人渲染。
  现在 `GitbarMainPanel` 订阅 `gitbarGithubPanelStore` 并渲染 `GithubClonePanel`，克隆按钮恢复正常。

### 界面

- **本地仓库详情的「分支」区增加标签**：显示「分支 (N)」与「标签 (N)」两组，标签按最近提交排序（最多 60 个），
  悬停显示短哈希。

## [1.4.51] - 2026-12-01

### 修复

- **目录输入为空点「添加目录」**：不再弹出文件夹选择框，直接**打开系统文件资源管理器**（Windows Explorer / macOS Finder /
  Linux 文件管理器），并提示「复制文件夹路径粘贴到输入框后点添加」。
- **仓库详情排版**：「改动文件」移到右栏与「分支」同列，固定高度（220px）可滚动；「最近提交」在左栏占满高度并可滚动；
  右栏「分支 / 仓库信息」也限高滚动。
- **复制分支名**：不再在上一级面板弹「已复制」提示，按钮本身在 1.2 秒内变成 **✓** 表示复制成功。

## [1.4.50] - 2026-12-01

### 界面

- **选目录改为资源管理器风格**：Windows 下不再用旧式 `FolderBrowserDialog`，改用 Explorer 风格的
  `OpenFileDialog`（可像文件管理器一样浏览，进入目标文件夹后点「打开」即取该目录）。
- **仓库详情面板居中**：悬浮面板改为屏幕正中（`translate(-50%, -50%)`，宽 1100px、最高 86vh）。
- **Git 图谱与胶囊一致**：详情里的图谱改用胶囊同一套 `GraphCanvas` + `gitbar-graph-row` 泳道渲染
  （连线、色点、分支/标签芯片、作者/时间/短哈希列），不再是简化圆点列表。
- **详情排版重做**：GitHub 风格两栏布局——左栏上「改动文件」下「最近提交」，右栏「分支 / 仓库信息 / 远端」，
  底部整宽「Git 图谱」；面板内边距与分隔线统一，窄屏自动单列。

## [1.4.49] - 2026-12-01

### 修复

- **右键菜单位置**：原生 `<dialog>` 的 UA 样式通过 `inset: auto` 覆盖了我们设置的 `left/top`，所以菜单总跑到别处。
  现在显式设置 `right/bottom: auto`，菜单严格贴在**左栏按钮正下方**（不左移、不遮挡按钮）。
- **「添加目录」在输入为空时**：现在会打开系统的**文件夹选择对话框**（Windows FolderBrowserDialog / macOS choose folder /
  Linux zenity），选中后自动加入扫描目录并立即扫描；新增 Host 路由 `POST /local/pick-folder`。

### 界面

- **仓库详情改为悬浮面板**：点击仓库不再跳转整页，而是弹出类似胶囊展开的**独立面板**（原生 dialog 顶层，锚定在点击行附近，
  宽 1040px、最高 82vh、可滚动），内容包含改动文件、最近提交、分支/远端、Git 图谱；Esc / 点外部 / × 关闭。
- **预加载与缓存**：插件启动后预热本机扫描缓存；本地 Git 页面用客户端缓存秒开并在后台刷新；仓库详情在鼠标悬停/聚焦时预取，
  再次打开直接命中缓存（20 秒 TTL）；Host 侧 `/local/state` 与 `/local/graph` 也加了 15 秒缓存。

## [1.4.48] - 2026-12-01

### 修复

- **右键菜单仍然定位错误**：图标自身的 `onContextMenu` 在文档捕获监听之后又执行了一次，把锚定位置覆盖成了鼠标坐标。
  现在图标处理器在菜单已打开时直接返回，位置只由捕获监听按「侧栏行矩形」计算。
- **「打开文件夹」只提示不执行**：Windows 下 fallback `explorer.exe` 带了 `windowsHide: true`，把资源管理器窗口也隐藏了。
  已移除该选项（Electron `shell.openPath` 仍优先尝试）。
- **「添加目录」无反馈**：加入目录成功后现在会提示「已添加目录，正在扫描…」并立即进入扫描状态。

### 功能

- **本地仓库详情增加 Git 图谱与远端**：
  - 详情页下方新增「Git 图谱」：按 `git log --all --topo-order` 渲染泳道色点、短哈希、分支/标签芯片与提交信息；
  - 侧栏「仓库信息」增加远端列表（所有 remote 的名称与 URL，若有多条）。
  - 新 Host 路由 `GET /local/graph?path=&limit=`（返回 `collectGraph` 的完整数据）；`/local/state` 增加 `remotes` 数组。

## [1.4.47] - 2026-12-01

### 修复

- **Windows CI 上本地详情测试误报**：`git rev-parse --show-toplevel` 在 Windows 上返回长路径（`runneradmin`），
  而测试临时目录是 8.3 短路径（`RUNNER~1`），字符串比较失败。测试改为只比较尾部目录名（大小写不敏感），
  功能本身不变（Host 已统一 `resolvePath` 归一化）。

## [1.4.46] - 2026-12-01

### 界面

- **右键菜单位置**：不再跟随鼠标，改为**锚定在左栏那一行的正下方**（左边缘对齐、下方不够时向上翻），观感更自然。
- **本地 Git 面板可滚动**：面板根容器 `height:100%; overflow-y:auto`，长列表和详情都能滚到底。
- **去掉「创建工作区」**：本地仓库行不再创建/打开 Harness 工作区；行尾按钮改为 **「打开文件夹」**（在系统文件管理器中打开，
  走新 Host 路由 `POST /local/open`）与「复制路径」。点击行本身不再触发工作区创建。
- **点击仓库显示本地 Git 详情**：GitHub 风格多列布局——「改动文件」「最近提交」「分支 / 仓库信息」三列（宽屏三列、
  中屏两列、窄屏单列），顶部有返回、刷新与分支/ahead/behind 信息；数据来自新 Host 路由 `GET /local/state?path=`。

## [1.4.45] - 2026-11-30

### 修复

- **右键侧栏图标没有反应**：两个原因一起修——
  1. 侧栏的面板行是它自己的 `<button>`，图标只是里面的一小段，右键落在行的内边距或文字上时事件到不了图标组件。
     现在 `apply` 里挂了一个捕获阶段的 `contextmenu` 监听：任何包含我们图标（`.gitbar-side-icon`）的按钮被右键，
     都会打开模式菜单；
  2. 菜单原来是一个 `position: fixed` 的普通 div，被侧栏容器的 `overflow`/`transform` 裁剪或重新定位，
     看起来就像没弹出。现在菜单改用原生 `<dialog>` + `show()` 渲染在顶层（top layer），不会被裁剪，
     Esc / 点外部 / 滚动仍然关闭。

## [1.4.44] - 2026-11-30

### 修复

- **CI 在 Windows 上偶发失败（`refresh: …` 四项）**：运行时 MCP 自动挂载的启动定时器会在测试中途触发，
  在测试上下文里读取凭据并消耗掉 mock 的 HTTP 响应，导致 token 刷新相关断言失败。现在挂载前先确认
  `loader` 与 `ctx.plugin` 存在（测试/无 loader 的宿主直接跳过，不读凭据、不起定时器），
  并且所有 Host 测试显式设置 `DSH_GIT_BAR_MCP=off`。

## [1.4.43] - 2026-11-30

### 功能

- **侧栏图标支持右键切换面板**：左键仍然打开 GitHub 账号页；右键弹出菜单，可在 **GitHub** 与 **本地 Git** 之间切换。
  切换后侧栏的图标与文字（GitHub / 本地 Git）立即改变，主面板同步切换，不需要刷新页面；选择会保存到配置，重启后保持。
- **新增「本地 Git」面板**：扫描本机 git 仓库并列表展示——
  - 目录管理：chips 显示扫描目录（可删除），输入框可添加新目录，添加后立即重扫；
  - 列表：仓库名、当前分支、`N 处改动`、远端地址、最近提交（信息 + 相对时间）；
  - 操作：点行或「打开工作区」把该仓库建成工作区并打开，「复制路径」一键复制；
  - 搜索（名称/路径/远端）+ 排序（最近提交/名称）、刷新、「扫描达到上限」提示、空态/错误态。
- 新增 Host 路由：`POST /local/scan`（深度/时限有界的仓库扫描）、`GET /local/repos`（缓存结果）、`GET /local/roots`；
  配置增加 `uiMode` 与 `localScanRoots`。

## [1.4.42] - 2026-11-30

### 界面

- **点击仓库行直接在系统浏览器打开该仓库网页**（GitHub 禁止被 iframe 嵌入：`x-frame-options: deny` /
  `frame-ancestors 'none'`，所以不采用内嵌网页的方案）；鼠标点击与键盘 Enter 都生效，弹窗被拦截时自动复制链接并提示。
- 行尾按钮相应调整：**「打开」换成「详情」**（打开原有的仓库详情面板），「克隆」保持不变；两个按钮都不会触发行点击。
- 详情面板能力完全保留：元数据、分支/标签、最近提交（可收起）、README Markdown 渲染、60 秒缓存。

## [1.4.41] - 2026-11-30

### 功能

- **仓库详情显示分支与标签**：元信息下方新增两个可折叠 chip 组——「分支 (N)」（默认分支带「默认」标）与
  「标签 (N)」，默认折叠显示前 6 个，展开可见全部（最多 30 个）；点分支打开 GitHub 目录页，点标签打开对应
  release 页，悬停显示短 SHA。
- **README 改为真正的 Markdown 渲染**（此前是纯文本）：支持标题、段落、粗体/斜体/删除线、行内代码、围栏代码块
  （带语言标识）、引用、有序/无序列表（可嵌套）、GFM 表格（含对齐）、分隔线、链接、自动链接、图片与 SVG 外链安全处理；
  原始 HTML 一律按文本转义，危险协议不会进入 `href`/`src`，外链在新窗口打开且不导航当前页。
  README 上限提升到 20000 字符（Host 同步）。
- **「最近提交」可收起**：标题行点击折叠/展开，默认展开，带 120ms 过渡；重新打开详情时恢复展开。

## [1.4.40] - 2026-11-30

### 功能

- **仓库可点击查看详情**：在「我的仓库」里点任意一行（或键盘 Enter）打开仓库详情卡片：
  - 标题 `owner/repo` 与描述，元信息 chips（公开/私有、archived、fork、默认分支、★、⑂、开放 issue、大小、license）；
  - topics 标签、操作（克隆 / 在浏览器打开 / 复制克隆地址 / 打开主页）；
  - 「最近提交」最多 6 条（短 SHA、描述、作者、相对时间，点击打开提交页）；
  - 「README」预览（等宽字体、超长截断提示、无 README 有空态）；
  - 加载 / 失败（不存在、名字非法）+ 重试；详情按仓库缓存 60 秒，页面刷新时清空。
- 新增 Host 路由 `GET /github/repo?name=owner/repo`（仓库元数据 + 最近提交 + README，只读）。

## [1.4.39] - 2026-11-26

### 界面

- **仓库与活跃合并成一页**：去掉「仓库 / 活跃」两个 Tab，页面自上而下固定为
  **紧凑账户卡 → 贡献热力图 → 我的仓库**，滚动浏览即可，不再需要切换。
- **删除「最近活动」时间线**（连同它的数据请求）：刷新时的并发请求从 6 个降到 5 个，
  页面更省流量也更快。
- **账户卡压缩约三分之一并补充信息**：
  - 第一行：56px 头像 + 登录名 / 姓名 / 一行 bio + 「已连接」徽标，关注 / 粉丝 / 公开仓库 / 私有仓库 / Gists
    改成**紧凑横排**（如「12 粉丝」），不再是五个大卡片；
  - 第二行：单行元信息——登录方式 · 已登录时长 · 权限 chips · MCP（仅已配置时）；
  - 第三行：公司 · 所在地 · 博客 · Twitter · 加入时间 · **最近推送**（新内容，取仓库列表里最新的推送时间）；
  - 组织区块紧随其后（有组织显示头像行，空显示「暂无组织」）。

## [1.4.38] - 2026-11-26

### 功能

- **安装后自动配置 GitHub MCP**：Host 半在启动后（以及登录 / 重新授权 / 退出时）用**凭据库里的 token**
  在进程内挂载 GitHub 官方远程 MCP 服务器（`https://api.githubcopilot.com/mcp/`），工具以 `mcp__github__*` 出现。
  用户**不需要**设置任何环境变量，也不需要重启后手动配置；退出登录会自动卸载。
  仍然支持环境变量方式（设置 `DSH_GIT_BAR_GITHUB_TOKEN` 时以声明式行为准，避免重复注册）；
  需要关闭自动挂载可设 `DSH_GIT_BAR_MCP=off`。
- 面板的 MCP 状态改为读取真实挂载情况：`configured` / `source`（`runtime` / `env` / `none`）。

## [1.4.37] - 2026-11-26

### 界面

- **组织为空时显示「暂无组织」**：组织区块恢复常显，空列表给一行灰色占位（不再显示缺少 scope / 需要组织批准的说明）。
- **未配置 MCP 时不再提示**：MCP 那一行只在确实配置了服务器时显示「已配置」；未配置时整行隐藏，
  不再出现「需在进程环境设 DSH_GIT_BAR_GITHUB_TOKEN」。

## [1.4.36] - 2026-11-26

### 界面

- **侧边栏名称**：插件栏里的「GitHub 账号」改为「GitHub」。
- **账号页可滚动**：页面自身 `overflow-y: auto`（`height:100%`），仓库列表去掉内层滚动条，整页一起滚，
  长列表不再被截断。
- **贡献热力图铺满宽度**：周列与月份行改成等分栅格（`repeat(53, minmax(0,1fr))`），格子按 `aspect-ratio` 自适应，
  热力图与右侧内容同宽（窄屏时不再需要横向滚动）。
- **最近活动不再显示「推送 0 个提交」**：GitHub 的公开事件流已经不再返回提交数量，推送事件改为显示
  「推送分支 main 到 owner/repo」（只有在确实拿到数量时才显示「推送 N 个提交」）。
- **组织为空时不再提示**：按你的要求，组织区块只在确实读到组织时显示，空列表保持静默（不再出现
  「缺少 read:org / 暂无组织 / 需要组织批准」等说明）。

## [1.4.35] - 2026-11-26

### 界面

- **账号页彻底铺满**：去掉页面级 `max-width`，左右内边距改为随窗口自适应（`clamp(16px, 2.5vw, 40px)`）；
  账户卡内部改为「资料 | 统计」两栏栅格，右侧空间不再浪费。
- **仓库列表两列**：`grid-template-columns: repeat(auto-fill, minmax(340px,1fr))`，宽屏自动两列、窄屏单列。
- **账户信息更丰富**：关注 / 粉丝 / 公开仓库 / 私有仓库 / Gists 改为**统计卡片**（大数字 + 标签），
  与 bio、公司/所在地、博客/Twitter、组织、加入时间并列排布。
- **组织为空时给出可操作解释**：当 token 能读成员关系（`read:org` 已授权）但 GitHub 仍返回 0 个组织时，
  面板说明「私有组织成员关系需要组织批准本 OAuth App，或把成员身份设为公开」，并提供「打开组织访问设置」按钮。

## [1.4.34] - 2026-11-26

### 修复

- **重测仍报「网络不可达」**：页面的 `loadNetwork(done)` 调用完成回调时没有把响应传出去，回调收到 `undefined`
  就只能判失败。现在透传探测结果，提示会显示「proxy · 246ms」这类真实值。
- **重新授权后组织仍提示缺少 read:org**：`/github/profile` 的 `canReadOrgs`/`orgsSource` 在客户端被丢弃，
  组织区块因此永远走「缺少 scope」分支。现在把它们合并进 profile 状态，并在登录/重新授权成功后自动重拉 profile。
- **头像面板关闭动画不生效**：`.gitbar-avatar-panel` 的入场 `animation` 声明在样式表中位于关闭规则之后，
  同优先级下把关闭动画覆盖了。关闭规则改为更高优先级的 `.gitbar-panel.gitbar-avatar-panel-closing`，
  入场动画加 `:not(...)` 互斥，时长对齐 140ms。

### 界面

- **账号页真正改为上下排版并放宽宽度**：此前残留的横向栅格规则在样式表后面覆盖了纵向规则（左侧固定 320px、
  右侧留白过多）。现在统一为纵向堆叠，页面最大宽度从 760px 提升到 **1180px**、左右内边距 28px，
  账户卡占满整行，仓库/活跃区在其下方铺满宽度。

## [1.4.33] - 2026-11-26

### 修复

- **贡献热力图拿不到数据**：`github.com/users/<login>/contributions` 经 Electron 网络栈在本机代理下会失败
  （`fetch failed`）。现在优先走自建的代理隧道拉取 HTML，失败才回落到 Electron fetch。
- **组织列表为空但被标成「可读」**：私有组织接口返回空数组时误判为「member」。现在空列表会回落到公开组织接口
  （`/users/<login>/orgs`），并正确设置 `orgsSource`，面板据此显示「缺少 read:org / 暂无组织」。

## [1.4.32] - 2026-11-26

### 界面

- **账号页改为上下排版**：账户卡占满宽度（内部左侧资料 / 右侧统计），下方是「仓库 / 活跃」Tab 区。
- **活跃 Tab 换成 GitHub 官网样式的贡献热力图**：过去一年 7 行 × 约 53 列，5 档绿色强度、月份与星期标签、
  `Less → More` 图例、总贡献数，格子悬停显示「N 次贡献 · 日期」，窄屏可横向滚动；热力图下方保留「最近活动」时间线。
  数据来自新路由 `GET /github/contributions`（解析 GitHub 公开贡献日历，缓存 5 分钟）。
- **组织区块始终可见**：有组织时显示组织头像行（点击打开组织主页）；缺少 `read:org` 权限时提示
  「授权缺少 read:org，读不到组织」并给出「重新授权」；能读但没有组织时显示「暂无组织」。
  设备流登录的 scope 现在包含 `read:org`（重新授权后生效）。
- **修复「重测」总是报「网络不可达」**：改为直接使用回调返回的探测结果（`proxy.mode` / `latencyMs` / `reachable`），
  不再读旧状态。
- **头像面板**：再次点击头像即可关闭，关闭时播放 120ms 淡出+缩小动画（reduced-motion 下立即关闭）。

## [1.4.31] - 2026-11-26

### 界面

- **「刷新 / 重测」现在有明确反馈**：点击后按钮禁用并显示旋转图标与「刷新中… / 重测中…」，完成后 flash
  「已刷新 / 已重测：正常 · 320ms」；账号页顶部新增「上次刷新：X 前」并按 30 秒刷新。
  修复了 `loadRepos` 成功分支漏回调导致刷新按钮永久卡在「刷新中…」的问题，并给并发刷新加了 8 秒兜底。
- **账号信息更丰富**：左栏新增「组织」区块（头像 + 名称，点击打开组织主页）；右栏改为 **「仓库 / 活跃」两个 Tab**：
  - 仓库：保留过滤 / 排序 / 搜索 / 克隆 / 打开，按要求**不再标注语言**（语言色点、语言名、主要语言汇总都已移除）；
  - 活跃：`/github/activity` 提供最近公开事件，顶部是「最近 N 条活动 · 推送 ×4 · 创建 ×2…」统计，下面是时间线
    （推送 / 创建 / Issue / PR / Star / Fork / 评论 / Release / 删除 等 10 类事件，含仓库与相对时间），
    空态与未登录态分开展示。
- **平滑动画**：锚定面板 150ms 淡入 + 轻微位移缩放，页面分区 120ms 依次淡入、列表行 140ms 错峰出现，
  按钮/chips 120ms 过渡；全部受 `prefers-reduced-motion` 约束（归零）。

## [1.4.30] - 2026-11-26

### 界面

- **右上角头像改成胶囊式锚定面板**（不再弹独立对话框）：点击头像在下方展开与 git 胶囊同款的浮层卡片，
  空间不足自动翻到上方、左右夹在视口内、跟随窗口 resize 重算；点外部 / Esc / 切会话即关闭。
- **账号页信息更丰富**：
  - 左栏补上关注 / 粉丝 / 公开仓库 / 私有仓库 / Gists 统计行、博客与 Twitter 链接、所属组织 chips、可雇佣徽标；
  - 右栏「我的仓库」支持 **全部 / 公开 / 私有 / 已归档** 过滤与 **最近推送 / 名称 / 星标** 排序，每行显示语言色点+语言名、
    ★/⑂ 数字、推送时间、archived/fork 徽标与前 3 个 topics，并给出「主要语言 top3」汇总；空态区分未登录 / 无仓库 /
    搜索无结果 / 过滤无结果；窄屏（<900px）自动上下堆叠。
- Host 的 `/github/repos` 与 `/github/profile` 同步返回上述字段（语言、星标、fork、归档、topics、组织等）。

## [1.4.29] - 2026-11-26

### 界面

- **GitHub 账号页改两栏，补上仓库信息**：左栏是账户资料（64px 头像、bio、公司/所在地/博客、加入时间、登录方式、
  权限 chips、MCP、连接状态、刷新/重新授权/退出）；右栏「我的仓库」把账号持有的仓库列出来——
  统计行（共 N 个 · 公开 X · 私有 Y）、本地搜索、每行显示公开/私有、描述、更新时间，并提供「克隆」（打开克隆面板
  **自动预填该仓库并预览**）与「打开」（浏览器打开仓库）两个动作。
- **会话右上角新增 GitHub 头像**：24px 圆形头像 + 状态点（灰=未登录 / 绿=已连接 / 黄=缺 workflow），
  点击弹出账号摘要（未登录时直接给登录入口），可「打开完整面板」跳到左侧账号页，也能刷新状态或退出登录。
- 新增 Host 路由 `GET /github/profile`（bio、公司、所在地、粉丝/关注、公开/私有仓库数、加入时间等）。

## [1.4.28] - 2026-11-26

### 界面

- **GitHub 登录信息搬进左侧插件栏**：新增侧边栏图标（`sidebar.panellist`，id `dsh-git-bar-github`）与对应的独立页面
  （`main` 面板），点图标即可打开「GitHub 账号」控制面板：未登录时的浏览器登录 / PAT / 高级设置，等待授权时的三步提示，
  已登录时的账户信息、权限 chips、MCP 状态、连接状态与刷新 / 重新授权 / 退出登录全在这里。
  图标右下角有状态点：灰=未登录、绿=已连接、黄=已连接但缺 `workflow`。
- **胶囊面板做减法**：GitHub 区块（头像、账号详情、登录、连接行）从 git 胶囊里整体移除，胶囊只保留分支/变更/提交/图谱/审查，
  不再挤占空间；提交时用到的登录身份改为静默读取，不占版面。

## [1.4.27] - 2026-11-26

### 修复

- **重新授权后短暂显示「无 workflow」**：设备流完成时 Host 只回 `{ok, account}`，客户端拿局部字段拼状态，`scopes` 一时是旧的；
  现在 Host 的 `device/poll` 完成响应直接带上**完整 status 与授权 scope**（取自 token 响应的 `scope` 字段，比 `/user` 的
  响应头更准），客户端直接采用；旧 Host 则回退为重新拉 `/github/status`，不再拼装。

### 界面

- **已登录时面板只显示头像**：胶囊面板里的 GitHub 区块收缩为 24px 圆形头像（右下角状态点；缺 `workflow` 时为黄点），
  点击头像打开**第二级面板**（原生 `<dialog>`，标题「GitHub 账号」）查看完整账号信息与操作（刷新 / 重新授权 / 退出登录，
  退出仍是行内二次确认）；Esc、点外部、× 均可关闭，关闭后回到头像。

## [1.4.26] - 2026-11-26

### 界面

- **GitHub 卡片按登录状态重做**：
  - **未登录**：一眼可见的整宽「用浏览器登录」主按钮 + 权限说明；PAT 与自定义 Client ID 降为折叠入口；
  - **等待授权**：三步卡片（已打开浏览器 / 验证码大字 + 复制 / 等待确认），带脉冲提示与**剩余有效期倒计时**；
  - **已登录**：头像 + 登录名 + 「已连接」徽标，两列信息（登录方式、已登录相对时间、权限 chips、MCP 状态），
    缺 `workflow` 权限时红色 chip + 警告条 + 「重新授权」；
  - **加载中**：骨架文案「正在读取登录状态…」，不再先闪一下「未登录」；
  - 「退出登录」改为**行内二次确认**（3 秒无操作自动还原），避免误点。

## [1.4.25] - 2026-11-26

### 重要修复（会阻止 DSH 启动）

- **不再把 GitHub token 写进 `~/.dsh/.env`**。Harness 0.2.1-rc.5 只允许 `DSH_GIT_BAR_GITHUB_TOKEN`
  从**启动进程的环境变量**接收，`.env` 里出现该字段会直接中止启动；1.4.24 及更早版本在登录/刷新 token 时会写这行，
  导致 DSH 起不来（日志里是启动中止，且卸掉插件也无法恢复，因为 `.env` 已被写脏）。
  现在插件只做**清理**：加载时、登录后、退出时移除任何遗留的 `DSH_GIT_BAR_GITHUB_TOKEN=` 行，其余键
  （如 `MAGPIE_GATEWAY_KEY`）原样保留；token 只存在凭据库/0600 文件里。
- **git 子进程环境消毒**：父进程若只导出 `GIT_CONFIG_COUNT` 而缺少配套的 `GIT_CONFIG_KEY_n`
  （本机桌面进程就是这样），任何 git 命令都会报 `missing config key GIT_CONFIG_KEY_0`。
  插件的所有 git 调用（普通命令、push、clone）现在都会剔除 `GIT_CONFIG_COUNT` / `GIT_CONFIG_KEY_n` /
  `GIT_CONFIG_VALUE_n` 再执行，不再受父进程影响；测试侧同样处理。
- 契约测试新增两条护栏：插件不得出现写 `.env` 的代码、git 调用必须经过 `sanitizeGitEnv`。

### 说明

- GitHub MCP 若需要启用：把 `DSH_GIT_BAR_GITHUB_TOKEN` 设成**用户环境变量**（或启动 DSH 的终端里的环境变量），
  重启 DSH 即可；**不要再写进 `.env`**。

## [1.4.24] - 2026-11-25

### 修复

- 浏览器登录的自带验证码链接：GitHub 的 device code 响应不一定返回 `verification_uri_complete`（本项目的 OAuth App
  就不返回），现在 Host 会用 `verification_uri?user_code=…` 自己拼出预填链接，浏览器打开即带验证码。

### 工程

- **CI 自动发布**：仓库已配置 `NPM_TOKEN` secret；`v*` tag 推送后由 `publish to npm` 作业带 provenance 发布
  （实测 v1.4.23 由 CI 发布成功，sigstore 透明日志可查）。README 的发布流程已同步更新。

## [1.4.23] - 2026-11-25

### 新增

- **浏览器登录自动化**：点「用浏览器登录」后立刻**自动打开浏览器**（用 GitHub 的 `verification_uri_complete`
  深链，验证码已预填）并把**验证码复制到剪贴板**；面板里同时大字显示验证码、提供「复制」与「重新打开浏览器」按钮。
  打开走 Host 的 `POST /github/device/open`（Electron `shell.openExternal`，只放行 `https://github.com/login/device*`），
  失败时退回 `window.open`，再失败保留可点链接；任何一步失败都不会中断轮询。

## [1.4.22] - 2026-11-25

### 修复

- **浏览器登录改走自建代理隧道**：经系统代理访问 `github.com/login/*` 时，Electron 的网络栈每隔几次就会丢连接
  （`fetch failed`），这是授权后登录失败的真正原因。Host 现在用 `node:http` 的 CONNECT + `node:tls` 自建一条
  一次性 HTTPS 隧道（仍优先，失败再回落到 Electron fetch），实测 6/6 轮询全部成功、单次 0.8–1.5 秒。
- 设备流轮询改为「失败立刻重试一次」，不再叠加退避等待，登录更快。

## [1.4.21] - 2026-11-25

### 修复

- 设备流轮询对瞬时网络失败的内部重试从 1 次提高到 **3 次**（500ms / 1500ms 退避）。经代理访问
  `github.com/login/oauth/access_token` 偶发首次连接被丢弃，实测约每 4~6 次轮询会有 1 次失败，
  现在基本在 Host 内部就恢复了，面板不会闪「网络不稳定」。

## [1.4.20] - 2026-11-25

### 修复

- **浏览器登录授权后误报「未配置 Client ID」**：设备流轮询偶发一次网络抖动（`fetch failed`）时，客户端把任何失败
  都当成 `missing-client-id` 并中止登录。现在 Host 会内部重试一次，客户端也按原因分流：网络问题显示
  「网络暂时不稳定，正在重试…」并每 3 秒重试（连续 5 次才停止）；`expired`/`unknown-flow` 提示「登录码已失效，
  请重新登录」；只有真正缺配置时才显示「未配置 Client ID」。

## [1.4.19] - 2026-11-25

### 变更

- **浏览器登录额外申请 `workflow` 作用域**：之前用 OAuth App 登录推不了修改 `.github/workflows/*` 的提交
  （GitHub 报 `refusing to allow an OAuth App to create or update workflow … without workflow scope`）。
  现在设备流登录会申请 `repo read:user workflow`，可以正常推送 workflow 文件。
  **已有的登录需要「退出 → 重新用浏览器登录」一次才会拿到新作用域**（PAT 请自备含 `workflow` 的 token）。

## [1.4.18] - 2026-11-25

### 修复

- **推送被 GitHub 拒绝时不再误报「远端有新提交」**：OAuth App 的 token 缺少 `workflow` 作用域时，推送任何修改
  `.github/workflows/*` 的提交会被 `remote rejected` 拒绝，旧逻辑把含 "rejected" 的错误一律当成 `out-of-date`。
  现在单独识别为 `workflow-scope`，面板明确提示「当前 GitHub 授权缺少 workflow 权限，请改用 SSH 推送或重新授权」，
  并且不再提供误导性的「重试推送」按钮。

## [1.4.17] - 2026-11-25

### 修复

- **推送/克隆不再一律强加代理**：检测到系统代理时改为**先直连、失败再走代理**。TUN 模式（本机就是）下 git 直连
  GitHub 更快更稳，而强制走 HTTP 代理会出现 `schannel: failed to receive handshake, SSL/TLS connection failed`；
  只有网络类错误（`unable to access`、TLS/handshake、connection refused、超时等）才重试另一条通道，
  认证失败与非快进冲突不会盲目重试。

## [1.4.16] - 2026-11-24

### 新增

- **克隆目标文件夹默认取仓库名**（不再带所有者前缀），并在确认区**可编辑**：改名字 300ms 后重新预览，
  清空则交给 Host 自动避让重名；目标已存在且非空时行内红字提示并禁用「确认克隆」；改父目录后保留已输入的名字。
- 重名不再直接失败：Host 会自动挑选 `<name>`、`<name>-2`、`<name>-3`…
- **新会话界面显示 git 胶囊**：在工作区是 git 仓库时，新会话的那一行也会出现胶囊（`conversation.hero.options`
  追加注册，list 插槽，与 header 里同一个组件）。

## [1.4.15] - 2026-11-24

### 修复

- 面板被**输入框（composer）**盖住：dialog/卡片/兜底遮罩统一提到最高层级（`z-index: 2147483647`），并在
  `show()` 之后校验 `dialog.open`，静默失败或抛错时在下一帧重试、仍失败则切回遮罩渲染，避免「看不见/被压住」。
- 诊断扩到两档（150ms / 600ms），新增 `dialog{open,modal,rects}`、`card{rect,scrollHeight,clientHeight}`、
  卡片上中下三点的 `elementsFromPoint` 命中栈与页面上所有 dialog 的开合与矩形。

## [1.4.14] - 2026-11-24

### 修复

- **面板在新会话页变成「浏览器默认 dialog 外观」**：诊断日志显示 dialog 的 `position` 是 `absolute`（应为 `fixed`），
  说明 `.gitbar-*` 样式根本没生效——所有样式原本只随**胶囊**子树挂载，而新会话 hero 页没有胶囊。
  现在样式随宿主走：入口组件始终渲染一份 `<style>`，`<dialog>` 自身也带一份；并把 dialog/卡片的关键样式
  内联兜底（定位、宽度、背景、边框、圆角、阴影），不再依赖 class 命中。

## [1.4.13] - 2026-11-24

### 修复

- 克隆面板**只保留一条渲染路径**：`dialog` 与旧遮罩互斥（`show()` 失败时先关掉并卸载 dialog，再切回遮罩），
  避免透明 dialog 残留在面板之上吞点击/遮住内容；dialog 容器 `pointer-events:none`、卡片 `pointer-events:auto`
  作为兜底。
- 新增客户端诊断通道 `POST/GET /dsh-git-bar/github/client-log`：面板打开 150ms 后上报实测数据（模式、视口、
  面板矩形、14 层祖先的 transform/filter/contain/z-index、中心点的命中元素），渲染问题可以从磁盘日志精确定位。

## [1.4.12] - 2026-11-24

### 修复

- **面板不再阻塞页面**：`<dialog>` 从 `showModal()` 改为**非模态** `show()`——仍在 top layer（不受祖先 transform 影响），
  但页面不再 inert，面板开着也能直接点其他会话；切换会话时面板自动关闭。Esc（document 级，不依赖焦点）与
  点击面板外部都会关闭，且不会吞掉这次点击。
- **面板内容布局恢复**：dialog 宽度改为 `min(520px, calc(100vw - 32px))`——此前 `width:auto` 与卡片 `width:100%`
  形成循环百分比，导致卡片塌缩、内容看起来「和以前不一样」。

## [1.4.11] - 2026-11-24

### 修复

- 「连接」探测更稳：改为 GET `api.github.com/rate_limit`（带 User-Agent、8s 超时），失败再退回 `github.com`；
  任何 <500 的响应都算连通（401/403 只说明未认证），返回里带上探测通道（api/html）。

## [1.4.10] - 2026-11-24

### 修复

- **克隆面板终于在哪儿都弹对了**：之前用 `position: fixed` 的遮罩渲染在 hero 行/胶囊子树里，祖先带 `transform` 时
  fixed 会退化成相对该祖先定位，表现为「按钮原地展开一块没渲染好的面板」，切一次会话换了宿主才正常。现在改用
  **原生 `<dialog>` + `showModal()`**（浏览器 top layer，天然不受祖先 transform/裁剪影响），遮罩用
  `::backdrop` + `--dsw-alias-bg-mask-1`；Esc 与关闭按钮都同步真实 dialog 与面板状态。
- 切换到其他会话时面板**自动关闭**（不再残留）；`showModal` 不可用的老环境自动退回旧的 fixed 遮罩渲染。
- 删除 v1.4.8/v1.4.9 的胶囊宿主与 `shell.overlay` 渲染路径，面板只由一个宿主渲染，避免双渲染与状态分叉。

## [1.4.9] - 2026-11-24

### 新增

- **推送/克隆自动走系统代理**：git 不读桌面的网络栈，系统代理下 https 远端会超时（而 GitHub API 走 Electron
  fetch 却正常）。Host 现在自动检测代理（Electron `resolveProxy` → Windows 注册表 → 环境变量），并只在**这一条**
  git 命令上用 `-c http.proxy=… -c https.proxy=…`，不改任何 git 全局配置。
- **连接状态可见**：新增 `GET /github/network`，返回代理模式/地址、GitHub 可达性与延迟、当前仓库的推送方式
  （https/ssh）。面板里三处展示并可「重测」：GitHub 卡片「连接」行、克隆面板顶部紧凑行、提交面板**推送失败时**
  的错误条下方（区分网络问题还是权限问题）。

### 修复

- 新会话页点「从 GitHub 克隆」弹不出/渲染异常：胶囊在 hero 页走兜底渲染分支时不再丢失面板宿主，
  现在正常分支由胶囊宿主渲染、兜底分支由入口本地渲染，两种情况都能立即出面板。

## [1.4.8] - 2026-11-23

### 修复

- **点「从 GitHub 克隆」后必须切一次会话才出现面板**：面板此前挂在 `shell.overlay`，而新会话页的 AppFrame
  在没有会话挂载时不会渲染该层。现在面板改由**会话头部胶囊宿主**渲染（`clonePanelHost` + `ClonePanelHost`），
  胶囊在所有会话页常驻且订阅 store，点击即出现；hero 按钮只负责触发，胶囊未挂载的极端场景才退回入口本地渲染。
- **配色对齐**：遮罩改用主题 token `--dsw-alias-bg-mask-1`（不再用文字色混灰，亮色主题下发乌），卡片尺寸/阴影/
  圆角/字号与胶囊面板一致（`bg-overlay` + `border-l2` + 12px 圆角 + `min(520px,100%)`）。

## [1.4.7] - 2026-11-23

### 修复

- **回滚 v1.4.6 的「添加工作区」接管**：`conversation.hero.workspace.directoryFlow` 与
  `sidebar.workspaces.directoryFlow` 是系统目录选择器占用的 **single 插槽**，我们注册进去会让
  `@deepseek-ai/dsh-client-ui-directory-picker-native` 启动失败；Web 启动要求每个前端 entry 都激活，
  于是一个 entry 失败就导致**整个界面、所有插件面板消失**。现已完全移除这两个注册。
- 克隆入口回到 `conversation.hero.options`（新会话界面工作区选择器同一行右侧的「从 GitHub 克隆」按钮）；
  克隆面板仍注册在 `shell.overlay`，点击**立即**出现（保留 v1.4.6 的渲染修复）。
- 契约测试新增静态护栏：client.js 不得出现 `conversation.hero.workspace` / `sidebar.workspaces` /
  `main.conversation` 等 single 插槽名，防止再次踩坑。

## [1.4.6] - 2026-11-23

### 变更

- **入口进入「添加工作区」流程**：工作区按钮 →「添加工作区…」现在会打开一个小面板，两行选项——
  「选择本地文件夹…」（保持原有系统目录选择器）与「从 GitHub 克隆…」。选择克隆时，克隆完成后由框架
  自动在该目录**建立工作区**，无需再点一次。
- 克隆面板改为注册在 `shell.overlay`，**点击立即出现**（此前要先点一下别的对话才渲染）。
- 克隆面板在「添加工作区」流程里显示「克隆并建立工作区」，并支持「返回」回到两行菜单；独立打开时仍是
  「创建并打开工作区」。
- 两个 directory-flow 插槽都注册失败时，退回胶囊 GitHub 卡片里的「从 GitHub 克隆」兜底入口。

## [1.4.5] - 2026-11-23

### 变更

- **「从 GitHub 克隆工作区」从胶囊搬到新会话界面**：胶囊里的 GitHub 卡片现在只负责登录与账户（头像、退出、PAT/浏览器登录、
  自定义 Client ID），不再常驻克隆区。
- 新会话界面的工作区选择行新增 **「从 GitHub 克隆」** 入口，点击打开一个**独立面板**：搜索自己的仓库或粘贴任意
  git 地址 → 预览并确认目标目录（可弹系统目录选择器修改）→ 后台克隆并显示真实进度 → 完成后「创建并打开工作区」。
- 克隆轮询搬到插件模块层：**关闭面板后任务继续**，重新打开能看到进度与结果。

## [1.4.4] - 2026-11-23

### 新增

- **克隆前先确认**：点克隆会先显示「将克隆到 `<路径>`」，可 **[确认克隆]** 或 **[修改目录]**（弹系统目录选择器）；
  目录已存在且非空时会警告「会被拒绝」；未登录时提示「只能克隆公开仓库」。
- **支持任意 git 地址**：`owner/repo`、`github.com/owner/repo`、GitHub 的 https/SSH 地址，以及 GitLab、Bitbucket
  等任何 git URL 都可以粘贴克隆；GitHub 地址会归一化出 owner/name，其余按仓库名建目录。
- **未登录也能克隆公开仓库**：不再强制先登录；只有私有仓库失败时才提示「需要登录才能克隆私有仓库」并可一键去登录。
- 新增 `POST /github/clone/preview`（返回 root/folder/path/exists/signedIn），克隆失败新增 `needsSignIn` 标记。

## [1.4.3] - 2026-11-23

### 新增

- **克隆体验**：卡片里常驻显示克隆根目录与目标文件夹预览（`<root>\<owner>-<repo>`），可原地修改根目录；
  克隆改为**后台任务**（`POST /github/clone {background:true}` + `GET /github/clone/status`），面板里显示真实的
  git 百分比与阶段（计数/压缩/接收对象/解析差异）、目标路径；**关闭面板后任务继续**，重新打开能看到进度、
  成功路径（点「打开工作区」才建会话）、失败原因与「重试」。

### 修复

- 并行跑测试时 askpass 临时目录断言会误报（统计了全机器的临时目录），CI 的 ubuntu 任务因此随机失败；
  现在目录名带进程号、断言只统计本进程。

## [1.4.2] - 2026-11-23

### 修复

- **系统代理下浏览器登录失败**：Host 的 GitHub 请求改用 Electron `net.fetch`（Chromium 网络栈，自动读取系统代理），
  CLI 或测试环境自动回退 Node `fetch`。此前直连 `github.com` 超时（`fetch failed`），而 `api.github.com` 可用，
  所以只有 device flow 受影响。

## [1.4.1] - 2026-11-23

### 新增

- **浏览器登录开箱即用**：插件内置项目自己的 OAuth App Client ID（device flow 的 client id 是公开信息，
  不需要 client secret），装好就能点「用浏览器登录」——面板给出 8 位码与链接，授权即登录，不必人人自建 App。
- **自定义 Client ID**：想用自己的 OAuth App 时，可在卡片里填写并保存（`POST /github/config`），保存后即时生效，
  也可一键「重置为内置应用」。
- **token 自动续期**：device flow 返回的 `refresh_token` 与过期时间会存进 grant；调用前发现临近过期会自动换新
  （GitHub 每次刷新都会轮换 refresh token，插件整份替换）。刷新失败时接口返回 `reauth-required`，面板提示重新登录。
  带过期时间的 PAT 也会记录到期时间。

### 修复

- 浏览器登录在缺少 OAuth App 时不再是一个报错死路：面板改为显示说明 + 「改用 PAT」入口，且不会发出任何
  `/device/start` 请求；`/github/status` 增加 `device{ready,custom,shipped}` 供面板判断。

## [1.4.0] - 2026-11-23

### 新增

- **GitHub 登录**：面板顶部新增 GitHub 卡片，支持 **Personal Access Token** 或 **OAuth Device Flow**
  （8 位码 + 浏览器授权）。token 存进 DSH 凭据库（grant 记录），任何路由都不返回它；也可用插件数据目录里
  权限 0600 的兜底文件。
- **以 GitHub 身份提交/推送**：登录后插件创建的提交使用 `<名字> <id+login@users.noreply.github.com>` 作作者与
  提交者（提交面板可一键关掉）；推送用登录 token 经临时 askpass 认证，SSH 远端只在这一次推送里改写成 HTTPS，
  remote 配置不动。
- **从 GitHub 新建工作区**：卡片里搜索仓库或手填 `owner/repo`，克隆到 `~/dsh-workspaces/<owner>-<repo>`
  （根目录可改），随后自动创建工作区并打开新会话；非空目标目录会被拒绝，不会覆盖已有文件。
- **GitHub MCP**：随包附带一行 `@deepseek-ai/dsh-mcp-client`（官方远程 `https://api.githubcopilot.com/mcp/`），
  授权头取 `DSH_GIT_BAR_GITHUB_TOKEN`；登录后写入 Harness 家目录 `.env`，**重启 DSH** 后会话里出现
  `mcp__github__*` 工具，退出登录即清除。
- 新增 8 条 `/github/*` 路由（status / login / logout / device/start / device/poll / repos / clone / config）。

### 测试

- `test/github.test.mjs`（53 项）：测试里用 mock `fetch` 驱动 GitHub API，覆盖 PAT 登录、坏 token、设备流
  的 pending/slow-down/approved、仓库列表与过滤、克隆（本地 bare 仓库）、`target-exists`、配置校验、
  以 GitHub 身份提交、关闭身份开关、带 token 的提交+推送、退出登录后拒绝克隆。
- `test/contract.test.mjs` 增加 GitHub 契约：8 条路由、身份 helper、askpass 传递、SSH 改写、token 不进
  argv、patch 里没有 token 字面量、MCP 行由变量 gate。

## [1.3.2] - 2026-11-22

### 修复

- **Git 图谱的时间列显示成 2001 年**：图谱接口把 `--date=format:%m/%d %H:%M` 生成的 `%ad`（如
  `11/22 10:56`，不含年份）当成了 ISO 时间返回，浏览器 `Date.parse` 会把它解析成 2001-11-22。
  现在改为返回严格 ISO（`%aI`），图谱时间列恢复为本地化相对时间（如「12 分钟前」），
  `test/graph-search.test.mjs` 增加了对应回归断言（ISO 格式 + 年份合理性）。

## [1.3.1] - 2026-11-22

### 修复

- 从图谱搜索结果进入提交详情后返回，搜索词与结果不再被清空。
- 搜索框内按 `Esc` 先清空搜索（保持图谱），输入为空时才按原层序返回列表。

### 变更

- GitHub 仓库已改名为 `dsh-git-bar`，`repository` / `homepage` / `bugs` 与 README 里的安装地址同步更新
  （旧地址由 GitHub 自动重定向，已安装的用户无需改动）。

## [1.3.0] - 2026-11-22

### 新增

- Git 图谱搜索：工具条搜索框按「提交信息 / 作者 / 哈希」过滤（大小写不敏感，范围是最近 1000 条提交），
  结果为扁平列表，点条目直接打开提交详情。
- 图谱「加载更多」：按页追加更早的提交（单页上限提高到 500），不打断滚动位置。
- 触摸设备上改动文件行的操作图标常显（`@media (pointer: coarse)`），不再依赖 hover。

## [1.2.0] - 2026-11-22

### 新增

- 改动文件行上的操作：**暂存 / 取消暂存 / 丢弃改动 / 删除未跟踪文件 / 复制相对路径**，
  危险操作都要经过行内二次确认（不使用浏览器 `confirm`）。
- 冲突文件行可直接「用我方」或「用对方」解决冲突并标记解决。
- 分组标题旁的「全部暂存」按钮。
- 提交面板里新增「撤销上次提交」（`reset --soft`，改动保留在暂存区，需二次确认）。
- Host 新增 6 条文件操作路由：`stage` / `unstage` / `discard` / `clean` / `resolve` / `undo-commit`；
  路径逐条校验并与 `git status` 交叉核对（未跟踪只能删除、冲突只能取一边），误用不会破坏工作区。

## [1.1.2] - 2026-11-21

### 新增

- 离线自测入库（`test/*.test.mjs`，`npm test` 一条命令跑 6 组、约 12 秒）与 GitHub Actions：
  双平台（ubuntu / windows）跑语法检查 + 自测，打 tag 时自动发布 npm；`npm publish` 前也会先跑检查与自测。
- 新增 `docs/WORKLOG.md`（工作记录：时间线、关键决策、事故根因、验证策略、路线图）与本文件。

### 变更

- 收起状态的胶囊改用轻量轮询（`/state?brief=1`）：跳过 `--numstat` 与 `git log`，每轮 git 子进程从 4 个降到 2 个。
- 提交时间做本地化：Host 返回 ISO 时间戳，界面显示「2 小时前」而不是 git 的英文 "2 hours ago"。
- 启动识别的退避重试用尽后转后台慢重试（每 30 秒），工作区晚就绪时胶囊会自己恢复，不必手动点一下。

## [1.1.1] - 2026-11-20

### 修复

- 刚启动 DSH 时胶囊误报「不是 git 仓库」：Host 在会话/工作区尚未就绪时不再退回进程默认目录，而是返回
  `session-pending`；客户端等拿到 sessionId 后按 400/800/1600/3000/5000ms 退避重试，未得出确定结论前
  显示 `…`（悬停「正在识别工作区」）。

### 变更

- 提交面板主按钮「提交并推送」改为「推送」，并按当前状态自动降级：
  有未提交改动 → 提交后推送；无改动但有未推送提交 → 直接推送；两者都没有 → 提示「没有可推送的改动」。
- 干净但有未推送提交时，面板提示「当前无未提交改动，将直接推送 N 个提交」。
- 新增失败原因 `nothing-to-push`。

## [1.1.0] - 2026-11-20

### 新增

- 「自动提交」从列表底部大按钮改为 **Git 图谱工具条里的小图标按钮**，点击弹出操作面板：
  - 提交描述输入，**留空则自动生成** Conventional Commit 信息（文档→`docs`、测试→`test`、其余→`chore`）；
  - 「仅提交」「提交并推送」两个操作，失败时面板内联提示、不关闭；
  - 游离 HEAD 下会先按面板中填写的分支名（默认 `wip/<yyyyMMdd-HHmm>`）创建分支再提交，**原分支指针不动**。
- 推送需要凭据时，面板就地变成**一次性凭据输入**（用户名 + 密码/令牌）：只用于这一次推送，
  经临时 askpass 辅助程序交给 git（不进命令行参数），用完立即删除，不落盘、不保存。
- 新增 `POST /dsh-git-bar/push` 路由（只推送，供凭据重试）。

## [1.0.4] - 2026-11-20

### 变更

- 「自动提交」连带推送到远端：有上游走配置的上游，没有则 `push --set-upstream <origin 或首个远端> <分支>`。
- 推送失败时本地提交保留，并按原因分类提示（无远端 / 远端有新提交 / git 原始报错首行）。
- 网络命令带 `GIT_TERMINAL_PROMPT=0` 等变量，凭据缺失时立即失败而不是卡在交互提示。

## [1.0.3] - 2026-11-20

### 修复

- 修复 README 中文乱码（由 PowerShell 按系统 GBK 编码读取 UTF-8 导致，1.0.2 的 npm 包受影响）。

## [1.0.2] - 2026-11-20

### 新增

- 「最近提交」展开/收起、「进入提交详情」、「进入/退出 Git 图谱」三处补齐平滑过渡（180ms，
  尊重系统 `prefers-reduced-motion`）。
- 列出改动文件的底部新增「自动提交」按钮（用户点击触发，自动生成提交信息提交全部改动）。

## [1.0.1] - 2026-11-18

### 修复

- 仓库被重新初始化或克隆后没有配置上游时，胶囊也能显示 `origin/<分支>` 与 `↑ahead ↓behind`
  （Host 在 `@{upstream}` 为空时回退到同名远程跟踪分支）。

## [1.0.0] - 2026-11-18

### 新增

- 首个发布版本。会话标题栏右上角的 Git 胶囊：
  - 分支名与改动计数，圆点按状态着色（干净 / 有改动 / 有冲突），游离 HEAD 显示 `HEAD@<短哈希>`；
  - 展开面板：上游与 `↑ahead ↓behind`、分组文件列表（已暂存 / 未暂存 / 未跟踪 / 冲突）、最近提交；
  - 点文件在右侧栏「Git 审查」标签里查看差异，面板保持打开；右侧栏「开始」页有「代码审查」卡片；
  - 点分支名切换为 **Git 图谱**：单画布连线、泳道、`HEAD`/分支/远程/标签芯片、纵向滚动与键盘翻页；
  - 点图谱中的分支芯片切换分支；点远程/标签芯片或非顶点行，确认后检出为游离 HEAD；游离状态可一键回到原分支；
  - 点提交名查看提交详情（元信息、增删统计、文件清单），点文件进该提交该文件的审查；
  - 全部交互有平滑动效并遵守 `prefers-reduced-motion`。

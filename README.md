# dsh-git-bar · DSH 的 Git 胶囊

给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）Web GUI 加一枚**会话标题栏右上角的 Git 胶囊**：一眼看到当前工作区的分支与改动，点开看改动文件、最近提交，点分支名看**带连线泳道的 Git 图谱**并切分支/切版本，分支列表可一键把任意本地分支合并进当前分支，点文件把差异送进**右侧栏审查**。

> 纯本地插件：不联网、不上传代码、不读凭据；只在本机用 `git` 读你的仓库，写操作仅限「切分支 / 检出某个提交（先确认）」。

---

## 功能一览

| 位置 | 能力 |
| --- | --- |
| 胶囊（收起） | 分支名 + 改动数；圆点按状态着色（干净 / 有改动 / 有冲突）；游离 HEAD 时显示 `HEAD@<短哈希>` |
| 胶囊（展开） | 上游与 `↑ahead ↓behind`、分组文件列表（已暂存 / 未暂存 / 未跟踪 / 冲突）、`最近提交`；20s/5s 自动刷新，切会话立即重取 |
| 图谱工具条的「自动提交」小按钮 | 点开一个操作面板：可填提交描述（**留空自动生成** Conventional Commit 信息），两个操作「仅提交」和「推送」。**推送会按当前状态自动选择**：有未提交改动 → 先提交再推送；没有改动但有未推送提交 → 直接推送；两者都没有 → 提示「没有可推送的改动」。推送默认当前分支（有上游走上游，否则 `push --set-upstream`）；需要凭据时面板变成一次性凭据输入（用户名 + 密码/令牌），只用于这一次推送、不落盘不保存。游离 HEAD 下会先按面板里填的分支名建分支再提交，原分支指针不动 |
| 点分支名 | 同一面板切成 **Git 图谱**（宽度 720px，右边缘不动）：单画布连线、泳道、`HEAD`/分支/远程/标签芯片、当前行高亮与「当前」标记、纵向滚动与 `PageUp/PageDown/Home/End`；工具条可搜索（信息/作者/哈希，大小写不敏感）并在底部「加载更多」分页追加 |
| 图谱搜索 | 输入后 250ms 防抖查询，结果为扁平列表（短哈希 · 信息 · 作者 · 本地化时间），点条目直接进提交详情；从图谱进入提交详情后返回仍回到图谱，保留搜索词、已加载分页与滚动位置；清空搜索回到图谱 |
| 点图谱里的分支芯片 | 直接切换分支 |
| 点图谱里的远程/标签芯片，或非顶点行 | 确认条 → 检出为游离 HEAD |
| 游离 HEAD | 工具条 `← 回到分支 <名字>`（Host 从 reflog 推断）+「游离 HEAD」芯片就地打开分支选择器 |
| 点提交名 | 提交详情：哈希、作者、时间、`+N −M`、文件清单（不内嵌补丁）；点文件进该提交的该文件审查 |
| 点改动文件 | 在右侧栏「Git 审查」标签里打开差异，**面板保持打开**并自动让位，方便连续点下一个 |
| 改动文件行操作 | 悬停或键盘聚焦出现一组小图标：**暂存 / 取消暂存 / 丢弃改动 / 删除未跟踪文件 / 复制相对路径**；冲突行是**用我方 / 用对方**；丢弃、删除都要行内二次确认（不用浏览器弹窗）。分组标题旁有「全部暂存」 |
| 提交面板 | 底部还有「撤销上次提交」（`reset --soft`，改动退回暂存区，需确认） |
| **GitHub 登录** | 面板顶部一张 GitHub 卡片：未登录可点「登录 GitHub」，支持 **Personal Access Token 粘贴** 或 **OAuth Device Flow**（显示 8 位码，浏览器授权后自动完成）；登录后显示头像与登录名，可退出 |
| **以 GitHub 身份提交/推送** | 登录后插件创建的提交使用 `<名字> <id+login@users.noreply.github.com>` 作为作者与提交者；推送用登录 token 通过临时 askpass 助手认证（SSH 远端只在这一次推送里改写成 HTTPS，remote 配置不动）。提交面板显示「将以 `<login>` 身份提交」并可随时关掉 |
| **从 GitHub 新建工作区** | 卡片里可搜索自己的仓库（或手填 `owner/repo`），点「克隆并打开」：Host 克隆到 `~/dsh-workspaces/<owner>-<repo>`（默认；根目录可改成**本机任意可写目录**，盘符根目录如 `E:\` 可直接作为父目录），随后自动建工作区并打开一个新会话 |
| **GitHub MCP** | 登录后 token 保存在 DSH 凭据库（启动时会清理旧版本遗留的 `.env` 行）；Host 通过 `@deepseek-ai/dsh-mcp-client` 在运行时挂载 GitHub 官方远程 MCP（`https://api.githubcopilot.com/mcp/`），会话里出现 `mcp__github__*` 工具；也可用环境变量 `DSH_GIT_BAR_GITHUB_TOKEN` 走 `cordis.patch.yml` 的声明行（`DSH_GIT_BAR_MCP=off` 关闭运行时挂载）；退出登录会清理运行时连接与凭据 |
| 右侧栏「开始」页 | 一张「代码审查」卡片：没选文件时列出现有改动，点一条即审查 |
| 新会话的建议行 | 输入框上方一行建议（来自当前工作区的 Git 状态与远端仓库）：**每次进入新会话只展示一条**（不轮播），悬停显示详细解释，点击把提示词填入对话框。位置锚定在输入区布局里——输入框变高、左右侧栏开合、窗口缩放时**同一帧跟着走**，不会滞后或停在原地 |
| **工作树管理** | 胶囊头部的「工作树」按钮（新会话页工作区行也有入口）列出仓库全部检出：路径、分支/游离 HEAD、短哈希、主检出/锁定/失效登记；可**打开为工作区**、**移除**（非主检出、未锁定，二次确认，脏工作树拒绝）、**清理失效登记**；首次列出时自动**登记旧工作树**（旧版本创建、未登记的 `dsh-*` 工作树按 Session 前缀补登记，归档时自动清理；手动按钮可补扫）。官方 worktree 已启用时只做这些补全；未启用时还能**新建**（分支 + 起点 + 默认 `.agents/worktrees/<分支>`，建完直接开新工作区） |
| **分支管理** | 分支面板可新建分支（可选创建并切换）、重命名当前分支、删除分支（当前分支与被其他工作树占用的拒绝；未合并需再次确认后强制删除）；同面板列出标签并可在当前分支创建标签（填写说明即为附注标签） |
| **Stash** | 胶囊头部的 stash 入口：保存当前改动（可选包含未跟踪文件）、查看列表、预览补丁（不应用）、应用 / 弹出 / 删除；冲突时 stash 保留并提示去文件列表解决 |
| **提交重放** | 提交详情可 Cherry-pick / Revert（二次确认；冲突提示去文件列表解决） |
| **推送选项** | 提交面板的「包含标签」「强制推送（with-lease）」；强制推送需再次点击推送确认 |
| **切分支保护** | 有未提交改动时切分支（分支面板、图谱、新建分支并切换）先询问：「先 stash 再切换 / 直接切换 / 取消」；选 stash 后还要再确认一次才会执行 |
| **仅提交已暂存** | 提交面板可切换「仅提交已暂存」，只提交 index 中的文件，未暂存改动保留 |

所有过渡（展开/收起、`最近提交` 展开、进入提交详情、进入/退出图谱、图谱行入场、确认条、悬停、计数变化）都是平滑动画，并且遵守系统 `prefers-reduced-motion`；只有「进入审查」这一刻是瞬时的。

## 安装

在 DSH 的 **设置 → 插件 → 添加**（或 `plugin_manager` 工具）里，任选一种：

| 方式 | 输入 |
| --- | --- |
| **同步状态** | 展开面板里的「同步状态」列出待推送 / 待拉取提交（最多各 20 条），无上游或游离 HEAD 有说明；点击才加载 |
| **性能** | Host 对 state/graph/branches/tags/stashes/worktrees 做 800ms 读穿缓存并在写操作后清空；客户端同一 GET 请求合并；图谱 SVG 使用 memo |
| **GitHub PR** | GitHub 账号面板的仓库详情列出 open/closed PR（每页 30 条，可加载更多/本地筛选），行内详情显示标签、正文（Markdown）、改动文件、检查状态与讨论（评论/评审，可刷新、可跳转 GitHub、可就地发表评论、批准或请求修改）；可新建、合并（预检 mergeable + 确认，可选删除源分支）、关闭/重新打开；PR/详情/讨论各有 15s/30s/15s 缓存，整个区块独立渲染 |
| **GitHub Issues** | 仓库详情内只读 Issues 区：open/closed、每页 30 条加载更多、本地筛选（标题/作者/标签/编号）、标签与评论数、新建 Issue、行内详情（正文（Markdown）/标签/评论/就地评论/跳转 GitHub 评论）；独立组件与状态 |
| **GitHub Actions** | 仓库详情内只读 Actions 区：每页 10 条运行、状态/结论本地化（通过/失败/进行中/排队等）、流程名/分支/事件/时间、本地筛选（流程/分支/事件/状态）、加载更多、点击打开 GitHub Actions 页面；行内「详情」展开 jobs、耗时与步骤（每个步骤也显示自身耗时），job 可打开 GitHub 页面；运行行可一键「重新运行」/「只重跑失败作业」/「取消运行」（取消需二次确认）；独立组件与状态 |
| **仓库 Fork** | 仓库详情头部一键 Fork 到当前账号，成功后提示新仓库名；本身是 fork 时按钮禁用 |
| **仓库 Star** | 仓库详情头部一键 Star / 取消 Star，按钮显示 ★/☆ 与当前状态（`aria-pressed`），失败有提示 |
| **GitHub 代码搜索** | 仓库详情内搜索框：关键词限定在当前仓库（GitHub code search），每页 20 条、可加载更多，显示文件路径与命中片段，点击打开 GitHub；限流/无权限有专用提示 |
| **GitHub Releases** | 仓库详情内只读 Releases 区：每页 10 条、加载更多、全部/正式/预发布/草稿状态 tab、本地筛选（标签/标题/作者/说明/状态）、tag/标题/草稿/预发布标记/作者/时间，行内「复制标签」一键复制 tag；「详情」以 Markdown 展开发布说明（空说明提示）；点击打开 GitHub Release 页面（被拦截时复制链接并提示）；独立组件与 10s 读缓存（含最多 20000 字符正文） |
| npm 包（已发布） | `dsh-git-bar`（跟随 latest），或锁定版本 `dsh-git-bar@2.11.1` |
| GitHub 仓库 | `git+https://github.com/zhangxuesong-06/dsh-git-bar.git` |
| 本地目录（开发） | `link:<仓库绝对路径>` |
| 离线包 | `file:<仓库绝对路径>/dsh-git-bar-2.11.1.tgz` |

对应的工具调用：

```text
plugin_manager  action=install_bundle  target=dsh-git-bar
plugin_manager  action=install_bundle  target=git+https://github.com/zhangxuesong-06/dsh-git-bar.git
plugin_manager  action=install_bundle  target=link:<仓库绝对路径>
```

安装后 bundle 通过 DSH 的 HMR 生效；**但升级或首次安装后请重启一次 DSH**——浏览器半边是「物化」加载的，
只刷新页面不会换上新代码（Host 半边则会热替换）。用 `link:` 安装时改代码只需对 `include:dsh-git-bar`
做一次「停用 → 启用」；registry / git 安装的是打包副本，改动需要重新发版或重新安装。

> 开发提示：不要把 profile 指向仓库目录的 `link:` 安装与 pnpm 的 install/remove 混用——在 Windows 上
> pnpm 处理这种 junction 时可能连带删除链接目标里的内容（本项目曾因此丢失 `.git` 元数据，靠 refs/对象恢复）。
> 稳妥做法是 `npm pack` 后装 tarball，或发布 `--tag next` 的预发布版本来联调。

要求：

- DSH **0.4.0-rc.1** 或兼容版本（`engines.dsh: ^0.4.0-rc.1`；用到了 `webServer`、`sessions`、`workingDirectory`、`agents`、`sidebarRightTabs`、`sidebarRight` 这些扩展点）；不再支持 0.3.x 旧运行时；
- 有 Web 载体（`ctx.webServer`）——桌面版与 `dsh web` 都有；Headless 组合下插件会自动降级为不注册路由；
- 本机 `git` 2.x（应用进程 PATH 里找不到时会再试常见安装路径，也可用环境变量 `DSH_GIT_BIN` 指定）；
- 「自动提交」的**推送**步骤优先使用应用进程可见的 git 凭据（SSH key/agent、或 HTTPS remote + credential helper）；
  没有可用凭据时，面板会就地变成一次性凭据输入（用户名 + 密码/令牌），只用于这一次推送、用完即删；也可能直接
  显示「推送未完成：<git 原始报错>」——此时本地提交已经生成，只是没推上去。
- HTTPS 推送 GitHub/GitLab 时，密码位置要填 **Personal Access Token**（这些平台已不接受账号密码）；SSH 推送时填私钥口令。

## 工作原理

```
浏览器半边 client.js                 Host 半边 index.js
─────────────────────                ──────────────────────────────
conversation.session.header          会话 ID → ctx.sessions.get(id)
  .utilities 注册胶囊                → ctx.workingDirectory.get(session)
面板 / 图谱 / 提交详情               → 本机 git（无 shell 的固定 argv）
右侧栏「Git 审查」标签体             → 私有 HTTP 路由（同源 JSON）
        │                                        ▲
        └──────────── fetch /dsh-git-bar/* ──────────┘
```

| 路由 | 作用 |
| --- | --- |
| `GET /dsh-git-bar/state?session=` | 分支、HEAD、上游、ahead/behind、状态条目（含 `--numstat`）、最近提交（短/完整哈希）；会话/工作区尚未就绪时返回 `{ok:false, reason:'session-pending'}`（客户端会短暂重试，不会误判成「不是 git 仓库」） |
| `GET /dsh-git-bar/diff?session=&path=&staged=` | 单文件统一差异（未跟踪文件合成「新文件」差异） |
| `GET /dsh-git-bar/branches?session=` | 本地分支列表（当前分支标记、上游、最后一条提交） |
| `POST /dsh-git-bar/switch` | `{branch}` 切分支 / `{detach}` 检出为游离 HEAD；拒绝 `-` 开头、未知目标、有冲突的工作区，git 报错原样回传 |
| `GET /dsh-git-bar/graph?session=&limit=&skip=&q=` | 提交图（`--all --topo-order`）：父提交、泳道、`HEAD`/分支/远程/标签装饰、`headFull`、`isHead`、`previousBranch`。`skip` 用于「加载更多」（追加分页）；`q` 切换为搜索（匹配提交信息 / 作者 / 哈希，大小写不敏感，范围是最近 1000 条），返回 `filtered`/`total`/`hasMore`，此时泳道无意义、按扁平列表渲染 |
| `GET /dsh-git-bar/commit?session=&hash=` | 单提交元信息、逐文件增删、完整补丁 |
| `GET /dsh-git-bar/commit-diff?session=&hash=&path=` | 单提交里某个文件的补丁 |
| `POST /dsh-git-bar/auto-commit` | 由用户点击触发：body `{message?, push?, branch?, username?, password?}`。`message` 为空则自动生成提交信息。**有改动时**：提交（`push:true` 则随后推送，有上游走上游，否则 `push --set-upstream`）；**无改动但 `push:true` 且存在未推送提交时**：不提交、直接推送，返回 `committed:false` 与 `ahead`；**无改动也无未推送提交时**：`reason:'nothing-to-push'`（`push:false` 时是 `nothing-to-commit`）。游离 HEAD 提交需要 `branch`，先 `switch -c` 再提交（原分支指针不动）。返回 `committed`/`short`/`subject`/`branch`/`createdBranch`/`ahead`/`pushed`/`pushReason`/`pushDetail`/`upstream`/`needsCredentials`；拒绝冲突、非法或已存在的分支名；从不 force push、不 amend、不重写历史 |
| `POST /dsh-git-bar/push` | 只推送不提交，body `{username?, password?}`：面板拿到 `needsCredentials` 后用一次性凭据重试；返回 `ok`/`pushed`/`reason`/`pushDetail`/`upstream` |
| `POST /dsh-git-bar/stage` | 由用户点击触发：body `{paths:[…]}` 暂存指定文件，或 `{all:true}` 暂存全部 |
| `POST /dsh-git-bar/unstage` | 取消暂存（`{paths}` 或 `{all:true}`）；刚 `add` 的新文件会回到未跟踪 |
| `POST /dsh-git-bar/discard` | 丢弃已跟踪文件的工作区改动（从 HEAD 恢复索引与工作区）；未跟踪路径会被拒绝（`untracked-needs-clean`） |
| `POST /dsh-git-bar/clean` | 删除未跟踪文件（`git clean -f`，只接受未跟踪路径；已跟踪返回 `tracked-needs-discard`） |
| `POST /dsh-git-bar/resolve` | 冲突文件取一边：`{paths, side:'ours'\|'theirs'}`，取完自动标记解决；非冲突路径返回 `not-conflicted` |
| `POST /dsh-git-bar/undo-commit` | 撤销上一次提交（`reset --soft HEAD~1`，改动保留在暂存区）；只有一条提交时返回 `no-previous-commit` |
| `GET /dsh-git-bar/worktrees` | 列出 `git worktree list --porcelain` 的全部检出：`path`/`branch`/`head`/`shortHead`/`detached`/`locked`/`lockReason`/`prunable`/`main`/`exists`，并带 `official`（DSH 官方 worktree 服务是否启用）、`currentBranch`/`currentHead`（新会话行显示基准分支用）、`request`（当前 Session 的勾选请求）与 `worktreeDir`（默认新建位置） |
| `POST /dsh-git-bar/worktree/request` | body `{from?}`：登记「本 Session 第一条消息在新工作树里跑」；`from` 为空则基于 HEAD。Host 在 `agent/inbox/inserted` 时创建并切换工作目录，失败则留在原检出 |
| `POST /dsh-git-bar/worktree/cancel` | 撤回该 Session 的勾选请求；第一条消息之前有效 |
| `GET /dsh-git-bar/worktree/status` | 返回请求状态 `{pending, creating, created, error}`，供新会话行恢复勾选 |
| `POST /dsh-git-bar/worktree/add` | body `{branch, from?, path?}`：从 `from`（默认 `HEAD`）建新分支与新检出，默认路径 `<仓库>/.agents/worktrees/<分支>`（首次创建写 `.gitignore`）。分支过 `check-ref-format`，重名返回 `branch-exists`，占用返回 `path-exists`，坏起点 `unknown-from` |
| `POST /dsh-git-bar/worktree/remove` | body `{path}`：只接受当前登记的非主检出、未锁定工作树；有未提交改动返回 `dirty`（分支与提交保留）；主检出 `main-worktree`、未登记 `not-listed` |
| `POST /dsh-git-bar/worktree/prune` | 清理目录已不存在的登记（`git worktree prune -v`），返回 `pruned` 行 |
| `POST /dsh-git-bar/worktree/continue` | 把当前 Session 的工作目录从它所在的工作树切回仓库主检出（`workspace.set`，通过 Agent maintenance 执行）；工作树与分支保留，已在主检出返回 `already-main`，会话忙/未加载返回 `session-busy` |
| `POST /dsh-git-bar/worktree/enter` | body `{path}`：把当前 Session 的工作目录切到一个已登记、目录存在的工作树；已是该检出返回 `already-current`，未登记 `not-listed`，目录不存在 `path-missing`，会话忙 `session-busy` |
| `POST /dsh-git-bar/worktree/backfill` | 扫描 `<主检出>/.agents/worktrees` 下分支形如 `dsh-<8位>-<4位>` 的旧工作树并按 Session 前缀登记；返回 `registered`/`paths`。只登记插件生成的形状，普通分支与手动工作树不动 |
| `POST /dsh-git-bar/worktree/create` | 立即为当前 Session 创建并进入待处理的工作树（进度条的重试按钮）；会话忙返回 `session-busy`，失败返回原因并保留请求 |
| `POST /dsh-git-bar/worktree/restore` | body `{path}`：为已登记但目录不存在的检出重新 `git worktree add`（按分支或游离 HEAD）；分支已删除 `branch-missing`，目录已存在 `path-exists` |
| `GET /dsh-git-bar/worktree/status` | 返回 `{pending, creating, failed, phase, branch, from, created, error}`；进度条据此显示阶段与重试 |
| `POST /dsh-git-bar/branch/create` | body `{name, from?, switch?}`：新建本地分支，`switch` 时切过去；重名 `branch-exists`、坏名 `bad-branch` |
| `POST /dsh-git-bar/branch/delete` | body `{name, force?}`：删除分支；当前分支 `current-branch`、未合并 `unmerged`、被工作树占用 `checked-out` |
| `POST /dsh-git-bar/branch/rename` | body `{from, to}`：重命名分支；重名 `branch-exists` |
| `GET /dsh-git-bar/stashes` | 列出 stash（ref / 时间 / 说明） |
| `GET /dsh-git-bar/stash/diff?index=0` | 预览单个 stash 的补丁（`--include-untracked`，旧 git 自动回退；超过 200KB 截断） |
| `POST /dsh-git-bar/stash/push` | body `{message?, includeUntracked?}`：保存当前改动，无改动返回 `created:false` |
| `POST /dsh-git-bar/stash/apply` | body `{ref, pop?}`：应用或弹出；冲突返回 `conflict`（stash 保留） |
| `POST /dsh-git-bar/stash/drop` | body `{ref}`：删除 stash |
| `GET /dsh-git-bar/tags` | 列出标签（名称 / 短哈希） |
| `POST /dsh-git-bar/tag/create` | body `{name, target?, message?}`：创建轻量或附注标签 |
| `POST /dsh-git-bar/cherry-pick` | body `{hash}`：cherry-pick 一个提交；冲突 `conflict` |
| `POST /dsh-git-bar/revert` | body `{hash}`：revert 一个提交；冲突 `conflict` |
| `GET /dsh-git-bar/github/status` | 登录状态：`signedIn`、`account`（登录名/名字/ID/头像/主页/邮箱）、`tokenKind`（`pat` / `device`）、`scopes`、`mcp.configured`、`config`（`cloneRoot` / `deviceClientId` / `useGithubIdentity`）。**从不返回 token 本身** |
| `POST /dsh-git-bar/github/login` | body `{token}`：用 `GET /user` 校验后以 **grant 记录**存进 DSH 凭据库（`dsh-git-bar/github-token`）；坏 token 返回 `bad-credentials`，网络失败返回 `network` |
| `POST /dsh-git-bar/github/logout` | 删除 grant、清掉 Harness 家目录 `.env` 里的 token 变量 |
| `POST /dsh-git-bar/github/device/start` | 未配置 `deviceClientId` 时返回 `missing-client-id`；否则向 `github.com/login/device/code` 申请，返回 `userCode`/`verificationUri`/`interval`/`expiresAt`，`device_code` 只留在 Host 内存 |
| `POST /dsh-git-bar/github/device/poll` | body `{id}`：`state` 为 `pending`（含 `retryAfter`）/`slow-down`/`done`（附 `account`）；`expired`、`denied`、`unknown-flow`、`bad-credentials` 都是错误原因 |
| `GET /dsh-git-bar/github/repos?q=&limit=` | 登录账户可推送的仓库（`/user/repos`，按更新时间倒序，最多 100 条），可按名称/描述过滤 |
| `POST /dsh-git-bar/github/clone` | body `{repo, branch?, root?}`：`owner/repo` 或 URL；克隆到 `cloneRoot`（默认 `~/dsh-workspaces`，目录名 `<owner>-<repo>`），`root` 可以是本机任意可写目录（盘符根目录如 `E:\` 也可以，`E:` 等价于 `E:\`），token 经临时 askpass 走 HTTPS。错误：`not-signed-in`/`bad-repo`/`target-exists`/`not-found`/`auth-failed`/`root-unwritable`/`root-not-directory`/`invalid-root`/`clone-failed` |
| `POST /dsh-git-bar/github/config` | 改 `cloneRoot` / `deviceClientId` / `useGithubIdentity`；client id 非法时 `invalid-config` |
| `GET /dsh-git-bar/health` | 存活探针 |

安全约束：`path` 必须是仓库内相对路径（拒绝绝对路径、盘符、`..`）；`hash` 只接受十六进制；分支/标签名必须来自
`git for-each-ref` 的实际结果（新分支名另经 `git check-ref-format --branch` 校验）；仓库根由 `git rev-parse --show-toplevel`
解析，浏览器从不直接指定目录。写操作只有三种：切分支、检出为游离 HEAD、**用户点击触发的自动提交/推送**
（没有任何后台定时提交，也不 force push）。推送时设置 `GIT_TERMINAL_PROMPT=0` 等变量避免卡在交互提示；一次性密码
经 Host 写入临时 askpass 辅助程序交给 git（不出现在 argv 里），推送结束立即删除，不落盘、不保存。

## GitHub 集成

登录后插件才具备「以你的身份提交/推送」和「从 GitHub 克隆仓库当工作区」两项能力；不登录时所有 git 功能照旧（推送遇到需要凭据时会退回原来的一次性凭据面板）。

### 登录

- **Personal Access Token（最快）**：GitHub → Settings → Developer settings → Personal access tokens 建一个带 `repo` 权限的
  token（私有仓库读写；只操作公开仓库也要它来推送），粘进卡片即可。token 只在这一次请求里经过浏览器，之后只存在于
  Host 的凭据库里。
- **OAuth Device Flow（不用手建 token）**：插件内置了本项目自己的 OAuth App Client ID，装好就能点「用浏览器登录」——
  面板给出 8 位码与 `https://github.com/login/device` 链接，输入码、授权（`repo` + `read:user`）即可。
  Client ID 是公开信息（device flow 不用 client secret），所以随包分发是安全的；如果你更想用自己的 OAuth App，
  在 GitHub → Settings → Developer settings → OAuth Apps 新建并**勾选 Enable Device Flow**，把 Client ID 填进卡片即可覆盖内置值。

### 安全边界

- token 存进 **DSH 凭据服务**（`dsh-git-bar/github-token` 的 grant 记录）；该服务不可用时退回插件数据目录里的
  `github-token.json`（权限 0600）。**任何路由都不返回 token**，浏览器只在登录那一次 POST 里见过它；
- 浏览器登录拿到的 token 如果带过期时间（GitHub 的「Expire user access tokens」或带过期日的 PAT），
  插件会在调用前自动用 `refresh_token` 续期；续期失败时接口返回 `reauth-required`，面板提示重新登录；
- 推送认证走**临时 askpass 辅助程序**（写完即删），token 不出现在 argv；SSH 远端仅在这一条命令里通过
  `url.https://github.com/.insteadOf` 改写成 HTTPS，仓库的 remote 配置不变；
- 提交身份用 GitHub 的 noreply 地址（`<id>+<login>@users.noreply.github.com`），避免泄露真实邮箱；提交面板里可以关掉；
- 登录后 token 也会写进 **Harness 家目录的 `.env`**（`~/.dsh/.env`，权限 0600）供 MCP 行读取；退出登录会删掉那一行。

### 从 GitHub 新建工作区

卡片里搜索仓库（或手填 `owner/repo`）→「克隆并打开」：克隆到 `cloneRoot/<owner>-<repo>`（默认 `~/dsh-workspaces`，
root 可在卡片里改），然后调用 DSH 的 `workspaces.create({path})` + `uiWorkspace.openWorkspace(id)` 打开一个新会话。
非空的目标目录会被拒绝（`target-exists`），不会覆盖你已有的文件。

**可克隆范围**：本机任意可写目录都能作为根目录——包括盘符根目录（`E:\` 或只写 `E:`，仓库会落到 `E:\<owner>-<repo>`）。
不存在的根目录会按需创建，但要求最近的已存在父级可写；文件、不可写目录、非法路径会在预览/保存时直接给出原因，不会等到克隆中途报
`EPERM`。默认根目录是 `~/dsh-workspaces`。

### 工作树（worktree）

新会话页的工作树入口在「从 GitHub 克隆」左边，按 DSH 官方 worktree 服务（forge 套件的 `ctx.get('worktrees')`）分两种形态：

- **完整版（官方服务未挂载）**：显示「☐ 工作树」；勾选后旁边出现 `基于 <当前分支>`（游离 HEAD 时「基于当前 HEAD」），
  表示本会话的第一条消息会在新工作树里运行。发送第一条消息时 Host 在 Agent inbox 阶段创建 worktree（分支名
  `dsh-<会话前 8 位>-<4 位随机>`，默认 `.agents/worktrees/<分支>`，首次创建写 `.gitignore`），并把工作目录切到新检出，
  所以这一轮的工具调用已经在新目录里；输入框上方会显示「准备 → 创建检出 → 切换目录」的进度。创建失败时进度条保留原因并给出
  「重试 / 取消」，重试会在会话空闲时立即重新创建；这一轮本身仍留在原检出继续，不阻塞消息。取消勾选即撤回请求。
- **轻量版（官方服务已挂载）**：新会话行不显示单独的工作树按钮，工作树相关内容全部收进胶囊面板——列表 / 打开为工作区 /
  手动移除 / 清理失效登记，补官方没有的仓库级管理；新建仍用官方的「新建工作树」或 `create_worktree` 工具。

胶囊头部的「工作树」按钮（任何会话都可用）同样打开这个管理面板：列出 `git worktree list` 里的所有检出（路径、分支、
短哈希、主检出/锁定/失效登记），可打开为工作区、移除（仅非主检出、未锁定，脏工作树拒绝）、`git worktree prune`；
目录已不存在的登记行可以「重建检出」（按登记的分支或游离 HEAD 重新检出）。会话可以在主检出与任意工作树之间来回切换：
当前检出所在行显示「回到项目目录」，其他行显示「在此工作树继续」，切换即时生效（会话忙时不可用），成功后顶部提示会带上
目标路径。新建工作树时「起点」是最近本地分支的下拉菜单，当前分支带标记，也可选「当前 HEAD」。

自动创建的工作树会记录在 `DSH_PROFILE_DIR/data/dsh-git-bar/worktrees.json`（可用 `DSH_GIT_BAR_DATA_DIR` 覆盖）：
会话归档时只清理该会话对应、干净且未锁定的检出；脏工作树、锁定项和手工创建的检出都不会被碰。

### GitHub MCP

包里的 `cordis.patch.yml` 额外插入一行 `@deepseek-ai/dsh-mcp-client`（`serverName: github`，指向
`https://api.githubcopilot.com/mcp/`），授权头从 `DSH_GIT_BAR_GITHUB_TOKEN` 读，**没有该变量时整行是 disabled**。
所以：登录 → **重启一次 DSH** → 会话里出现 `mcp__github__*` 工具（建 issue、查 PR、搜代码等）；退出登录会清掉变量，
下次启动即不再连接。不想用 MCP 的话，把它从 patch 里删掉即可，其余功能不受影响。

## 仓库结构

仓库根目录就是 **npm 包本体**（这样 `npm publish` 与 `git+https://…` 两种安装都能直接工作）：

```
.
├── package.json           # 包清单：dsh.bundle 补丁 + dsh.client（platform: web）+ scripts
├── cordis.patch.yml       # 插入 Host 行 + GitHub MCP 行（后者无 token 变量时 disabled）
├── index.js               # Host 半边：会话目录 → git → HTTP 路由（含提交/推送/GitHub）
├── client.js              # 浏览器半边：胶囊 / 面板 / 图谱 / 提交面板 / 审查 / GitHub 卡片（纯 JS，仅 require('react')）
├── locale/en.json         # 插件管理页显示名与描述
├── locale/zh.json
├── icon.svg               # 插件图标（原始绘制）
├── scripts/sync-mirror.mjs # 发版后同步国内镜像并校验 integrity
├── test/*.test.mjs        # 离线自测：真实临时仓库 + mock ctx + mock GitHub API
├── .github/workflows/ci.yml # CI：双平台 check + test，打 tag 时发布 npm
├── README.md              # 本文件（npm 页也会展示）
├── CHANGELOG.md           # 版本变化
├── LICENSE
├── .gitignore
└── docs/
    ├── PLUGIN.md          # 插件级深文档：交互细节、实现要点、可调参数
    └── WORKLOG.md         # 工作记录：时间线、决策、事故根因、验证策略、路线图
```

## 开发与调试

- 语法检查：`npm run check`（等价 `node --check index.js && node --check client.js`）。
- 自测：`npm test`（`node --test`，18 个测试文件（含用假 React 渲染并点击真实按钮的客户端交互测试））。测试会在临时目录里造真实 git 仓库
  （含 bare 远端、冲突、游离 HEAD、无上游、凭据 askpass 等场景），用 mock 的 `ctx`/`req`/`res` 直接驱动
  Host 路由，用 mock 的 `fetch` 驱动 GitHub 路由，不需要启动 DSH 也不需要联网。首次贡献代码前建议先跑一遍。
- 打包预览：`npm pack --dry-run`（应只包含运行需要的 10 个文件：运行代码、cordis patch、locale、icon、README、PLUGIN 文档与 LICENSE；测试不随包发布）。
- 热重载：`plugin_manager action=set_plugin target=include:dsh-git-bar enabled=false` 再 `enabled=true`，Host 与浏览器两半都会换成磁盘上的最新文件（仅 `link:` 安装时跟随磁盘）。
- 浏览器半边的约束：`window.__ModuleLoader__.load({ id, factory })` 形式（`id` 必须等于包名 `dsh-git-bar`）、只用
  `require('react')`、无 JSX/`import`、样式只用主题 token（`--dsw-alias-*`）、`<style>` 渲染在组件自身子树内、所有 effect 成对清理。
- 审查标签体拿不到 `useTabInfo()`，所以审查目标放在模块内可订阅 store 里；右侧栏不可用时自动回退到面板内审查。
- 完整开发史、事故根因与路线图见 [`docs/WORKLOG.md`](docs/WORKLOG.md)；版本变化见 [`CHANGELOG.md`](CHANGELOG.md)。

## 发布

**版本号规则见 [`docs/VERSIONING.md`](docs/VERSIONING.md)（严格 SemVer）**：破坏兼容 → MAJOR，新增功能/入口 → MINOR，
其余修复、加固、性能、兼容修复、文档/测试 → PATCH；拿不准选 PATCH，同批取最高级。自 v1.40.0 之后执行，
历史版本不回改。

打 tag 即由 CI 发布（带 npm provenance），不需要本地 `npm publish`：

```bash
# 按 docs/VERSIONING.md 判定级别并同步 package.json / CHANGELOG / README
npm run check                            # 语法检查 + 版本一致性校验（scripts/check-version.mjs）
git commit -am "chore: release vX.Y.Z"
git tag -a vX.Y.Z -m "dsh-git-bar vX.Y.Z"
git push origin main --tags              # 触发 CI：双平台测试 → publish to npm
npm run sync-mirror                      # 发布后同步国内镜像（见下），否则镜像用户会装到旧版本
```

工作流 `.github/workflows/ci.yml` 的行为：

- `push` 到 main 或 `pull_request`：跑 ubuntu + windows 的 `check` 与 `test`；
- `push` tag（`v*`）：测试通过后由 `publish to npm` 作业发布，使用仓库 secret `NPM_TOKEN`，
  并附带 `--provenance`（sigstore 透明日志可查）；
- 发布前会 `npm view` 查这个版本是否已在 npm 上，**已存在就跳过发布**（补推历史 tag 不会变红）；
- 手工发布仍可用 `npm publish`（需要本机 `~/.npmrc` 里的 npm token），但会绕过 provenance。

- `package.json` 已声明 `engines.dsh`（`^0.4.0-rc.1`）：DSH 安装前会按它做兼容性门禁，超出范围会被拒绝；
- 版本号严格遵循 [`docs/VERSIONING.md`](docs/VERSIONING.md)，DSH 的 registry 安装锁定精确版本；
- **发布后务必同步国内镜像**：DSH 的插件安装在官方源之后会退到 `registry.npmmirror.com`，镜像有延迟，
  延迟期间镜像用户会解析到旧版本。`npm run sync-mirror` 会触发镜像同步并轮询到 `latest` 指到本版本、
  且校验和与官方一致（实测镜像同步后 tarball 的 `integrity` 与官方完全相同）。

## 安全边界

- **绝不写 ~/.dsh/.env**：Harness 的启动环境只从进程环境接收 DSH_GIT_BAR_GITHUB_TOKEN，把该字段写进 .env
  会让 DSH 直接启动失败（1.4.24 及更早版本踩过，详见 CHANGELOG.md 与 docs/WORKLOG.md）。插件只负责清理遗留行。
- GitHub MCP 有两条路径：在面板里登录 GitHub 后，Host 从 DSH 凭据库读取 token 并在**运行时**挂载远程 MCP
  （无需 `.env`，退出登录会清理连接）；或者把 `DSH_GIT_BAR_GITHUB_TOKEN` 设为**用户/进程环境变量**后重启 DSH，
  由随包的 `cordis.patch.yml` 声明行挂载（`DSH_GIT_BAR_MCP=off` 可关闭运行时路径）。
- Web 路由在 DSH 0.3 中显式声明 `auth: 'required'`（只有已认证的页面会话可调用）；此外 Host 对非 GET 请求检查
  `Origin` / `Host` 同源与 512KB 请求体上限，GitHub 内容路径拒绝 `.`/`..` 段，外部链接只允许 `http(s)`。
- **GitHub 来源 Markdown 不自动加载远程图片**（PR/Issue 正文与评论、评审、Release 说明、GitHub README/Markdown 文件预览）：
  图片语法只渲染为需用户主动点击的安全链接，避免追踪像素；本地文件预览仍可显示图片。外部正文/评论分别按 20k/4k 字符截断。
  所有外链经 `openExternalUrl` 使用 `noopener,noreferrer` 打开，复制兜底只在环境不支持打开时触发。
- **启动健壮性**：Host `apply` 防御性处理空上下文、可选服务查询、定时器与 `ctx.effect` 异常；路由冲突、工作树钩子失败或
  清理失败都会降级而不阻断 DSH 启动。

## 常见问题

**在别的机器上搜 `dsh-git-bar`，显示/装到的是旧版本？**

两种可能，都不是包本身的问题：

1. **国内镜像滞后**（最常见）：那台机器的 DSH（pnpm）走了 `registry.npmmirror.com`，镜像还没同步到最新版。
   如果是这种情况，任选一种拿最新版：
   - 插件页直接输完整版本号：`dsh-git-bar@<最新版本>`
   - 用 GitHub 地址：`git+https://github.com/zhangxuesong-06/dsh-git-bar.git`
   - 用官方 tarball：`https://registry.npmjs.org/dsh-git-bar/-/dsh-git-bar-<版本>.tgz`
   - 或者把那台机器的源改回官方：`npm config set registry https://registry.npmjs.org`
2. **插件市场索引没收录/收录的是另一位作者的同类插件**：DSH 的「插件市场」读的是第三方维护的索引 JSON，
   与本仓库无关；市场里确实存在另一个同名的 GitHub 插件（`mjnhmd/dsh-git-bar`），那不是本项目。
   以 **npm 包名 `dsh-git-bar`** 或本仓库地址为准。

**插件会自动更新吗？**

不会。DSH 目前**没有插件自动更新机制**（自动更新的是 DSH 应用自身，走 electron-updater）。插件升级的方式是：

1. 在插件页/`plugin_manager` 里对 `dsh-git-bar` 重新安装（registry 安装锁定精确版本，所以需要指定新版本或重装）；
2. 重新安装后**刷新页面**；如果页面仍是旧版本或样式异常，**重启一次 DSH**——浏览器半边由 DSH 模块加载器加载，
   只刷新页面不一定替换已缓存的旧模块。

装好后可以用 `/dsh-git-bar/health` 与插件页显示的版本号确认。

## 演示数据（可删）

为了演示分支/图谱，本仓库附带：

- 分支 `demo/graph`：两个文档提交 + 一次合并，用来演示分叉泳道；
- 标签 `v0.1.0`。

不需要时：

```bash
git branch -D demo/graph
git tag -d v0.1.0
```

## 卸载

```text
plugin_manager  action=remove_bundle  target=dsh-git-bar
```

或在「设置 → 插件」里停用 `Git 胶囊`。

## 已知限制

- 「右栏审查」只在本机 Web 载体 + 存在会话面时可用；否则回退为胶囊内的审查视图。
- 图谱一次最多 120 条提交、最多 8 条泳道；更早的历史不画。
- 同一类标签只有一份：再点别的文件会聚焦同一个审查标签并换成新目标。
- 远程分支可以被检出成游离 HEAD，但不会替你创建本地跟踪分支。
- 主题 token 由宿主题提供；`color-mix()` 需要较新的 Chromium（老引擎上仅剩高亮左边框，不影响功能）。

## 许可

[MIT](LICENSE) © 2026 dsh-git-bar contributors

你可以自由使用、修改、分发（包括商用），只需在所有副本或实质部分中保留上面的版权与许可声明；软件按「现状」
提供，不带任何担保。想换成个人或公司名义，只改 `LICENSE` 第一行的版权持有人即可（已发布的 MIT 授权不可撤回，
但版权署名可以在后续提交里更正）。


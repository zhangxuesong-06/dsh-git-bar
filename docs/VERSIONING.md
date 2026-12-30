# 版本号规则（严格 SemVer）

本项目遵循 [语义化版本 2.0.0](https://semver.org/lang/zh-CN/)，版本号为 `MAJOR.MINOR.PATCH`。
本规则自 2026-12-24（v1.40.0 之后）起执行；历史版本已经由 npm/DSH 精确锁定，不回改、不重打 tag。
2026-12-30 起补充：**跟随 DSH 运行时版本的兼容更新属于 MINOR（第二位）**，即使需要提高 `engines.dsh`
最低版本、旧 DSH 不再能安装；只有完全重写底层架构才升 MAJOR。历史 `v2.0.0` 是此前按通用 SemVer
判定的一次性例外，已发布无法回收；此后按本规则执行。

## 判定顺序

从高到低匹配，满足第一条即停：

1. **MAJOR（底层重写）**：`x.0.0`
   - 完全重写底层架构（例如整体替换 Host/Client 的数据层或路由/持久化模型，旧版本无法与新版共存）；
   - 不再用于普通的 DSH 版本跟随升级；跟随 DSH 运行时版本的兼容更新按下述 MINOR 处理。

2. **MINOR（跟随 DSH 更新或新增能力）**：`x.y.0`（第二位 +1）
   - **跟随 DSH 运行时版本的兼容更新**：更新 `engines.dsh`、适配新 DSH 的服务/事件/槽位，即使因此提高
     最低支持版本、旧 DSH 不再能安装，也属于 MINOR；
   - 新增用户可见的功能、操作入口、按钮、筛选器、设置、命令、面板/区块、路由或公开字段；
   - 新增一种外部数据类型/来源的只读支持（如新增 Issues / Actions / Releases 区）；
   - 向后兼容地增强现有能力（例如为现有 Markdown 增加一键复制、为列表增加筛选）。
   - 判定只看是否跟随了 DSH 版本，或新增了「原来没有的入口/能力/公开契约」；只是把已有功能做得更正确、
     更好看或更快，不算 MINOR。

3. **PATCH（修复与维护）**：`x.y.z`
   - 修 bug、修安全漏洞、安全加固/收紧校验（不新增功能入口）、性能优化（行为不变）；
   - 在不改变 DSH 版本适配范围的前提下，让已有功能在 DSH/GitHub 新变化后继续正常工作；
   - 只改文档、测试、CI、打包、版本对齐、内部重构。

4. **拿不准时选 PATCH**（避免版本号膨胀）。同一批改动混合多个级别时取最高级别。

## 预发布与元数据

- 预发布仅用于发布前验证：`1.2.0-rc.1`（SemVer 优先级低于同版本正式版）；正常发布不使用预发布后缀。
- 不使用 build metadata（`+...`）。
- `package.json` 里的版本不带 `v` 前缀；git tag 用 `vX.Y.Z`。

## 示例

| 改动 | 版本级别 |
| --- | --- |
| 修仓库详情对话框无法点击 | PATCH |
| 修 PR 讨论串到上一个 PR、修复竞态/刷新 | PATCH |
| 修真实 64 位 Actions run ID 被 2^31 上限拒绝 | PATCH |
| 安全加固（Origin 校验、路径校验、外链协议、无 referrer） | PATCH |
| 只为正确显示而补状态文案、标签、数量、时间格式 | PATCH |
| 新增 GitHub Issues 只读区、Actions 运行详情 | MINOR |
| 新增 PR 分页/搜索、Actions 本地筛选、Markdown 一键复制 | MINOR |
| 跟随 DSH 升到 0.4.x 并更新 `engines.dsh`（即使旧 DSH 不能再装） | MINOR |
| 完全重写底层数据层/路由模型，旧版本无法共存 | MAJOR |
| 普通地改变 `comments` 字段类型、删路由且没有兼容层 | MAJOR（破坏兼容，仍按底层契约整体替换处理） |

## 发布前检查

- `npm run check` 现在还会运行 `scripts/check-version.mjs`：校验 `package.json` 是严格 semver、`CHANGELOG.md` 顶部版本与包版本一致、`README.md` 中锁定版本与离线包名同步；在 tag 触发的 CI 中还会校验 `GITHUB_REF_NAME === 'v' + 包版本`。
- tag 必须等于 `v` + `package.json` 版本，且 npm 上同版本不存在；工作流 tag 发布会自动执行测试与 `publish to npm`。
- 发布后执行 `npm run sync-mirror` 并确认镜像 integrity 与官方一致。

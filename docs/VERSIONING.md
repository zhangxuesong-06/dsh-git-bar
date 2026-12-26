# 版本号规则（严格 SemVer）

本项目遵循 [语义化版本 2.0.0](https://semver.org/lang/zh-CN/)，版本号为 `MAJOR.MINOR.PATCH`。
本规则自 2026-12-24（v1.40.0 之后）起执行；历史版本已经由 npm/DSH 精确锁定，不回改、不重打 tag。

## 判定顺序

从高到低匹配，满足第一条即停：

1. **MAJOR（破坏兼容）**：`x.0.0`
   - 删除、重命名或改变公开路由、Host/Client 导出、配置项、持久化数据格式、返回字段的类型/含义，且旧调用方无法兼容；
   - 提高最低支持的 DSH 或 Node 版本，导致原本可用的环境无法安装/启动；
   - 任何让已有行为在调用方不修改的情况下不再正确的变更。

2. **MINOR（新增能力）**：`1.x.0`
   - 新增用户可见的功能、操作入口、按钮、筛选器、设置、命令、面板/区块、路由或公开字段；
   - 新增一种外部数据类型/来源的只读支持（如新增 Issues / Actions / Releases 区）；
   - 向后兼容地增强现有能力（例如为现有 Markdown 增加一键复制、为列表增加筛选）。
   - 判定只看是否新增了「原来没有的入口/能力/公开契约」；只是把已有功能做得更正确、更好看或更快，不算 MINOR。

3. **PATCH（修复与维护）**：`x.y.z`
   - 修 bug、修安全漏洞、安全加固/收紧校验（不新增功能入口）、性能优化（行为不变）；
   - 兼容性修复：让已有功能在 DSH/GitHub 新变化后继续正常工作，不新增能力；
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
| 改变 `comments` 字段类型、删路由、提高 `engines.dsh` 最低版本并使旧环境不可用 | MAJOR |

## 发布前检查

- `npm run check` 现在还会运行 `scripts/check-version.mjs`：校验 `package.json` 是严格 semver、`CHANGELOG.md` 顶部版本与包版本一致、`README.md` 中锁定版本与离线包名同步；在 tag 触发的 CI 中还会校验 `GITHUB_REF_NAME === 'v' + 包版本`。
- tag 必须等于 `v` + `package.json` 版本，且 npm 上同版本不存在；工作流 tag 发布会自动执行测试与 `publish to npm`。
- 发布后执行 `npm run sync-mirror` 并确认镜像 integrity 与官方一致。

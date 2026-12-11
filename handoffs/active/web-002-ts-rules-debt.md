---
id: web-002-ts-rules-debt
status: OPEN
owner: zcode
base_commit: c1fc05a
platforms_required:
  - any
writable_paths:
  - exdevai.toml
  - webview/scripts/ci-auth.mjs
  - webview/scripts/content-sources.cjs
  - webview/scripts/prerender.mjs
  - webview/src/dev/apps/ArticleViewer/components/ActionPanel/index.tsx
  - webview/src/dev/apps/ArticleViewer/components/PreviewArea/index.tsx
  - webview/src/dev/apps/Color/components/ColorPickerWithSliders.tsx
  - webview/src/dev/apps/Color/components/EmbeddedIroPicker.tsx
  - webview/src/dev/apps/Color/components/InlineColorPicker.tsx
  - webview/src/dev/apps/Color/components/IroColorInfoPicker.tsx
  - webview/src/dev/apps/Color/components/IroColorPicker.tsx
  - webview/src/dev/apps/Color/components/IroLayoutExamples.tsx
  - webview/src/dev/apps/Color/components/LayoutColorAdjuster.tsx
  - webview/src/dev/apps/Color/components/MultiColorPickers.tsx
  - webview/src/dev/apps/Color/hooks/useIntegratedColorState.ts
  - webview/src/dev/apps/Color/state/useColorState.ts
  - webview/src/dev/apps/Color/utils/color.ts
  - webview/src/dev/apps/Settings/components/NetworkSourcesSettings.tsx
  - webview/src/dev/apps/Settings/index.tsx
  - webview/src/dev/apps/SvgReactConverter/utils/svgUtils.ts
  - webview/src/dev/apps/WechatCoverMaker/hooks/useComposedCover.ts
  - webview/src/dev/apps/WechatDraft/components/DraftInfoPanel/index.tsx
  - webview/src/dev/apps/WechatDraft/components/DraftInfoPanel/shared.tsx
  - webview/src/dev/apps/WechatDraft/components/DraftList/index.tsx
  - webview/src/dev/apps/WechatDraft/components/DraftPreview/PicMessageImages.tsx
  - webview/src/dev/apps/WechatDraft/components/DraftPreview/index.tsx
  - webview/src/dev/apps/WechatDraft/components/WechatApiErrorCard.tsx
  - webview/src/dev/apps/WechatDraft/hooks/localArticles.ts
  - webview/src/dev/apps/WechatDraft/index.tsx
  - webview/src/dev/apps/WechatMaterial/components/MaterialDetail.tsx
  - webview/src/dev/apps/WechatMaterial/components/UploadButton.tsx
  - webview/src/dev/apps/WechatMaterial/hooks/useMaterialLibrary.ts
  - webview/src/dev/apps/WechatMaterial/index.tsx
  - webview/src/dev/apps/WechatMaterial/utils.ts
  - webview/src/dev/desktop/files.ts
  - webview/src/dev/desktop/http.ts
  - webview/src/dev/desktop/runtime.ts
  - webview/src/dev/navigation/expubNavConfig.tsx
  - webview/src/dev/pubComponents/PureHTML/Timeline.tsx
  - webview/src/dev/router/routeComponents.tsx
  - webview/src/dev/utils/consoleLogger.ts
  - webview/src/dev/wechatApi/errors.ts
  - webview/vite.config.ts
readonly_specs:
  - AGENTS.md
  - handoffs/README.md
  - .agents/skills/exdevai/SKILL.md
---

## 1. ORDER（仅 Planner / 人类可写，Worker 只读）

### 目标

清掉四条 TS 内置规则（`ts-no-typeof`、`ts-no-not-isnil`、`ts-no-nullish`、`ts-no-nil-compare`）在现有已跟踪代码上的全部存量
（2026-12-11 实测 63 处、42 个文件），然后把这四条规则加进 `exdevai.toml` 的 `[guards].rules`，
使 `exdevai check` 在 11 条内置规则下通过。依据是用户 2026-12-11 的裁决「只清 TS 规则 63 处」。

### 唯一施工依据

根 `AGENTS.md`「规范」一节（es-toolkit：`isNil` / `isNotNil` 判空、`defaultTo` 兜底、`isString` / `isFunction` 判型，
不手写 `typeof`）与 `exdevai rules list` 的规则说明。开工先把本工单的 `status` 改为 `IN_PROGRESS`。

### 明确不做（Non-goals）

- **不改行为，只做等价替换**。两个已知不等价的陷阱：
  - `defaultTo` 把 NaN 也当空值——值可能是 NaN 的地方不换成 `defaultTo`，改用 `isNil` 三元；
  - `a ??= f()` 是惰性求值，换成 `if (isNil(a)) a = f()`，不换成每次都调用 `f()` 的 `defaultTo(a, f())`。
- 以下位置保留原写法、在行内加 `exdevai:allow-<规则名>` 与一句理由，不硬改：`typeof window` 这类对未声明全局的探测
  （根 `AGENTS.md` 写明的唯一例外）；在依赖装好之前就要运行的脚本（`webview/scripts/ci-auth.mjs` 是 `preinstall`，引不了 es-toolkit）。
- 不动 lint 的存量（`no-explicit-any` 等），不重构、不改命名、不顺手改别的行。
- 改同一个文件时先补导入再改用法，每次落盘后的文件都必须是能运行的（开发窗口是活的，每次落盘都会热更新）。
- 不 `git push`。

### 验收门禁

- 四条规则加进 `exdevai.toml` 后 `exdevai check` → rc=0（11 条内置规则）
- `exdevai verify web` → rc=0（类型检查基线保持 0）
- `exdevai scope handoffs/active/web-002-ts-rules-debt.md` 的输出里不得出现越界路径
  （用户联调中的 `webview/pnpm-lock.yaml`、`webview/pnpm-workspace.yaml` 两个未提交改动除外，它们不属于任何工单）
- `git diff --stat` 只落在写锁内的文件
- 收尾时 `git status --porcelain` 里只剩上述两个文件

### 决策边界

- 某一处换写法会改变行为、又没有等价的写法：停手，在该处保留原写法并加行内豁免与理由，在 `RECEIPT` 里逐条列出。
- 需要改写锁之外的文件：停手置 `status: BLOCKED`，在下方 `RECEIPT` 写明等裁决。

## 2. RECEIPT（仅 Worker 填报）

- **交付提交**：`<sha>`
- **跨平台验收矩阵**：

| 平台 | 运行环境 | 验收 commit | 门禁结果 | 结论 |
|---|---|---|---|---|
| any |  |  |  | PENDING |

- **写锁自检**：`exdevai scope` → `rc=?`
- **待裁决 / 阻塞项**：
- **建议上游同步的规则或 Spec 变更**：

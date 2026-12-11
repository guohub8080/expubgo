---
id: web-002-ts-rules-debt
status: READY_FOR_REVIEW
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

- **交付提交**：本工单所在的那次提交（`git log -1 --format=%h -- handoffs/active/web-002-ts-rules-debt.md`）；签发提交是 `7b240d6`
- **跨平台验收矩阵**：

| 平台 | 运行环境 | 验收 commit | 门禁结果 | 结论 |
|---|---|---|---|---|
| any | darwin/arm64 | 交付提交 | `exdevai check` 6/6（11 条内置规则）；`exdevai verify web` rc=0；`exdevai verify lint` 476 个问题，与改前持平（100 error + 376 warning，无新增）；`exdevai scope` rc=1（越界的只有下述两个联调文件） | PASS |

- **写锁自检**：`exdevai scope` → `rc=1`。46 个变更路径里 44 个在写锁内；越界的两个是 `webview/pnpm-lock.yaml` 与
  `webview/pnpm-workspace.yaml`（用户联调套件用的本地 `link:` 覆盖，不属于任何工单，未 add）
- **63 处的改法**：
  - `!isNil` → `isNotNil`：6 处
  - 与 null / undefined 直接比较：47 处。44 处换成 `isNil` / `isNotNil`；3 处另有等价写法，见下
  - `??`：7 处。6 处换 `defaultTo`（值都是字符串或条数，不会是 NaN）；`routeComponents.tsx` 的 `pending ??= load()`
    是惰性求值，换成 `if (isNil(pending)) { pending = load()… }`，不换成每次都调用 `load()` 的 `defaultTo`
  - `typeof`：3 处。`expubNavConfig.tsx` 换 `isString`；`IroLayoutExamples.tsx` 的「真值且是函数」换 `isFunction`；
    1 处保留并豁免，见下
- **不引 es-toolkit 的三处**（等价改写，仍然零依赖）：
  - `webview/scripts/ci-auth.mjs`（`preinstall`，跑在依赖装好之前）：`token !== undefined && token.length > 0` →
    `token && token.length > 0`，三个分支（无令牌 / 有令牌 / 空令牌）实跑过
  - `webview/scripts/content-sources.cjs` 与 `webview/vite.config.ts` 这对同源的别名解析：`while (exec() !== null)` 循环 →
    `for…of matchAll`（两处一起改，保持同源）；两个 cjs 脚本实跑 rc=0，开发服务重启后别名解析输出不变
- **行内豁免（逐条）**：
  - `webview/src/dev/utils/consoleLogger.ts`：`typeof window !== 'undefined'`，`exdevai:allow-ts-no-typeof`——
    未声明的全局只能用 `typeof` 探测，直接引用会抛 ReferenceError（根 `AGENTS.md` 写明的唯一例外）
- **过程记录**：
  - 同一个文件都是先补导入再改用法，每次落盘后代码可运行
  - 验证期间 `exdevai verify web` 出现过一次瞬时 rc=2，与本仓无关：隔壁套件仓当时正在重新构建（`dist` 先清空后编译，
    见根 `AGENTS.md` 已知坑），随后连跑三次 rc=0
  - 保存 `webview/vite.config.ts` 让开发服务自动重启了四次，站长的窗口会闪
- **待裁决 / 阻塞项**：
  - `exdevai verify lint` 仍是 rc=1（存量 476 个问题），本次按裁决不清理
- **建议上游同步的规则或 Spec 变更**：无

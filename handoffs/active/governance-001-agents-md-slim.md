---
id: governance-001-agents-md-slim
status: OPEN
owner: zcode
base_commit: 88dcb35
platforms_required:
  - any
writable_paths:
  - AGENTS.md
  - devDocs/agents/**
  - exdevai.toml
readonly_specs:
  - devDocs/PLUGIN_SPEC.md
  - handoffs/README.md
  - .agents/skills/exdevai/SKILL.md
---

## 1. ORDER（仅 Planner / 人类可写，Worker 只读）

### 目标

根 `AGENTS.md` 里「桌面版（Tauri）与双构建隔离」一节的按主题细则（草稿箱、素材库、封面制作、微信接口通道、
桌面壳窗口细节）原样搬进 `devDocs/agents/` 下的主题文档，根文件降到工具加载时的截断线（约 100 KiB）以内，
并在原位留「动什么、先读哪一份」的索引；同时把「工作流」一节改成显式 add 的提交纪律、写明 exdevai 的用法，
`exdevai.toml` 的根文件上限相应调低。

依据是用户 2026-12-11 的四项裁决：激活 Git Hooks（已执行 `git config core.hooksPath .githooks`）、
细则搬到 devDocs、提交纪律改成显式 add、另开工单清 TS 规则存量（不在本单）。

### 唯一施工依据

用户在会话里的上述裁决，以及同类先例 music12 的 `0558d37`（搬移不是改写）。开工先把本工单的 `status` 改为 `IN_PROGRESS`。

### 明确不做（Non-goals）

- 不改写被搬移的文字：旧文件的行按区间原样进新文档，只允许把挤在一行里的整段按小标题拆成条目
  （只插入换行与项目符号，拆开后必须能逐字还原）。
- 不拆其它章节，不拆成各级子目录的 `AGENTS.md`。
- 不改 `exdevai.toml` 里除 `[agents]` 两个上限以外的内容（四条有存量的 TS 规则由另一张工单处理）。
- 不 `git push`。

### 验收门禁

- 机械核对：旧 `AGENTS.md` 的每一个非空行，要么逐字出现在新根文件里，要么逐字出现在 `devDocs/agents/` 的某一份里；
  例外只有「工作流」一节被改写的行与新增的索引行，需逐条列出
- `exdevai check` → rc=0
- `exdevai verify web` → rc=0
- 根 `AGENTS.md` 的 LF 字节数 < 102,400
- `exdevai scope handoffs/active/governance-001-agents-md-slim.md` 的输出里不得出现越界路径
  （用户联调中的 `webview/pnpm-lock.yaml`、`webview/pnpm-workspace.yaml` 两个未提交改动除外，它们不属于任何工单）
- 收尾时 `git status --porcelain` 里只剩上述两个文件

### 决策边界

- 发现被搬移的文字本身有错、或需要改写锁之外的文件：停手置 `status: BLOCKED`，在下方 `RECEIPT` 写明等裁决。

## 2. RECEIPT（仅 Worker 填报）

- **交付提交**：`<sha>`
- **跨平台验收矩阵**：

| 平台 | 运行环境 | 验收 commit | 门禁结果 | 结论 |
|---|---|---|---|---|
| any |  |  |  | PENDING |

- **写锁自检**：`exdevai scope` → `rc=?`
- **待裁决 / 阻塞项**：
- **建议上游同步的规则或 Spec 变更**：

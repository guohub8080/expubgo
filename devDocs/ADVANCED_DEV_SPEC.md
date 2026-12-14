# ADVANCED_DEV_SPEC — 高级开发（独立开发服务器接入规格）

「高级开发」把 **ExPubGo 工作台壳子** 与 **文章/交互组件开发工程** 彻底解耦：开发者在独立工程里运行一台「高级开发服务器」（提供 TSX/React 编译、HMR、活组件渲染与源码回写），ExPubGo 通过标准协议连接该服务器，提供统一的活预览画布、微信交互仿真、XRay 实时调参，以及一键拍平出货到本地草稿箱或微信云端草稿箱。

状态：**草案（2026-12-14，待拍板文末五条待定项后定稿）**。

---

## 1. 定位与职责边界

### 两条线彻底分开

| 维度 | 本地草稿箱（`/wechat-local-draft`） | 高级开发（规划中） |
|---|---|---|
| 目标场景 | 直接写/改纯静态 HTML，随时随地预览与复制 | 用 React / TSX + `expub-tool` + `expub-svg` 开发复杂排版与交互 SVG |
| 运行依赖 | 零服务器、零构建、纯浏览器离线可用 | 连接一台「高级开发服务器」（本机 / 局域网 / 远程） |
| 编辑方式 | 内嵌 Monaco HTML 编辑器 | 开发者使用自己的 IDE（WebStorm / VS Code / Cursor 等）+ HMR |
| XRay 透视调参 | **不支持**（静态 HTML 无组件数据绑定） | **完整支持**（活组件 `useXRay` → 跨 iframe 同步 → 实时 patch / 回写源码） |
| 产物去向 | 复制富文本 / HTML、推送微信云端草稿 | 一键拍平 → 转存「本地草稿箱」/ 推「微信云端草稿箱」/ 落盘 `index.json` |

### 四条设计原则

1. **壳子零编译负担**：ExPubGo 主仓不引入用户文章源码、不耦合私有组件包（如 `@guohub8080/expub-svg`），所有编译、依赖解析与 HMR 100% 归开发服务器。
2. **数据面复用既有协议，不重复造轮子**：预览 iframe 内的高度自适应、元数据上报、图片点击弹窗、SVG 时钟定格、鼠标→触摸桥、XRay 通道与成品 HTML 提取，**全部直接复用 `@guohub8080/expub-tool/protocol` 已定型的 `article` 族 `postMessage` 协议**；本规格仅在之上补齐「壳 ⇄ 服务器」的控制面协议。
3. **Web 与桌面同协议**：底层统一走标准 HTTP JSON + SSE + iframe `postMessage`，网页版和 Tauri 桌面版共享同一套前端代码。桌面版只额外提供「选本地目录托管启停进程」的便利层。
4. **单向出货回流生态**：高级开发产出的文章经拍平后，必须是标准 `I_WechatArticle`（或纯静态 HTML），可直接落进「本地草稿箱」与「微信云端草稿箱」，离开开发服务器也能独立流转。

---

## 2. 用语

| 词 | 意思 |
|---|---|
| 壳子（Workbench） | ExPubGo 的「高级开发」页面，负责连接管理、列表展示、预览外壳、XRay 检查器与出货动作 |
| 开发服务器（Dev Server） | 跑在文章工程里的本地/远程服务（典型实现为 Vite 插件或独立 CLI），负责编译、HMR、控制面接口与活预览页 |
| 端点（Endpoint） | 一组可保存的连接配置：`{ id, name, baseUrl, token? }` |
| 条目（Entry） | 开发服务器暴露的一篇可预览文章或独立组件页面，对应一个源文件路径与一个活预览 URL |
| 控制面（Control Plane） | 壳子 ⇄ 开发服务器之间的 HTTP JSON + SSE 通道（前缀 `/__expub/`），管发现、列表、事件、持久化与拍平 |
| 数据面（Data Plane） | 壳子 ⇄ 预览 iframe 之间的 `postMessage` 通道（复用 `expub-tool/protocol`），管高度、交互仿真、XRay 实时调参与提取 HTML |

---

## 3. 怎么连接（连接模型、安全与生命周期）

### 3.1 两种连接方式（底层同一套协议）

1. **手动连接（V1 必做，Web 版与 Tauri 桌面版通用）**
   - 开发者在自己的文章工程中启动开发服务器（例如 `pnpm dev`），终端打印监听地址与可选 Token（如 `http://127.0.0.1:4321`）。
   - 在 ExPubGo「高级开发」页填写/选择端点（亦支持 URL 参数快捷拉起，如 `?server=http://127.0.0.1:4321`），点击连接即可接入。
   - 支持保存多个常用端点（持久化在 `localStorage`），切换工程无需重输地址。
2. **桌面端目录托管（V2 增强，Tauri 专属）**
   - 在 Tauri 桌面版中，用户选择本地文章工程目录，壳子识别工程配置后由 Rust 侧代为拉起开发服务器子进程、解析 stdout 中的端口与随机 Token，然后自动走方式 1 接入；切换工程或退出应用时自动回收子进程。

### 3.2 连接握手与重连状态机

```text
disconnected ─(点击连接/自动重连)→ connecting
  │  1. GET /__expub/info      校验 protocolVersion 与 capabilities
  │  2. GET /__expub/entries   拉取分组与条目清单
  │  3. EventSource /__expub/events  建立 SSE 长连接
  ▼
connected ──(选中条目)──→ 挂载 <iframe src="{baseUrl}{entry.previewPath}">
  │                        iframe 内 mountExPubSource() 打通数据面 postMessage
  ├─(SSE 断开/服务端重启)→ reconnecting（指数退避 1s→2s→5s，保留当前选中条目 ID，连回后自动刷新）
  └─(版本不兼容/401/不可达)→ error（展示人话排查提示与重试按钮）
```

### 3.3 鉴权与跨域（安全边界）

- **鉴权（防局域网误改源码）**：
  - 仅监听 `127.0.0.1` 时默认免 Token（也可开启）；一旦绑定非回环地址（如 `0.0.0.0`），服务端**必须**生成随机 Token。
  - HTTP 请求统一带 `Authorization: Bearer <token>`；浏览器原生 `EventSource` 与 `<iframe>` 无法自定义 Header，通过一次 `POST /__expub/session`（带 Bearer Token）换取仅限该源有效的短期 `HttpOnly` Cookie，或使用短效一次性 `?ticket=<opaque>`（绝不把长期 Token 持久留在浏览器历史与日志里）。
- **CORS 与 Chrome Private Network Access（PNA）**：
  - 开发服务器对 `/__expub/*` 与预览页返回标准跨域头，并对 `OPTIONS` 预检返回：
    - `Access-Control-Allow-Origin: <请求 Origin>`（携带凭据时不写 `*`）
    - `Access-Control-Allow-Credentials: true`
    - `Access-Control-Allow-Headers: Content-Type, Authorization`
    - `Access-Control-Allow-Methods: GET, POST, OPTIONS`
    - `Access-Control-Allow-Private-Network: true`（允许公网 HTTPS 部署的 ExPubGo 访问本机 `127.0.0.1`）
- **HTTPS 混合内容现实约束**：
  - 现代浏览器将 `http://localhost` / `http://127.0.0.1` 视为安全上下文，HTTPS 网页版 ExPubGo 可直接连本机开发服务器并嵌入其 iframe。
  - 若连接**局域网/远程 IP**，HTTPS 网页版会被浏览器拦明文 `http://` iframe；此类跨机场景要求远程服务启用 HTTPS（自签/反向代理）或改用 Tauri 桌面版 / SSH 本地端口转发。

---

## 4. 怎么协议（双通道协议规格）

协议分成**控制面**与**数据面**两层，职责零重叠；所有消息遵循「收到未知字段/未知事件静默忽略」的前向兼容原则。

### 4.1 控制面协议（壳 ⇄ 开发服务器，HTTP JSON + SSE，前缀 `/__expub/`）

当前控制面协议版本：`protocolVersion: 1`。

#### ① `GET /__expub/info` — 握手与能力发现

```json
{
  "protocolVersion": 1,
  "serverName": "expub-dev-server",
  "serverVersion": "0.1.0",
  "project": {
    "id": "my-wechat-articles",
    "name": "我的交互文章工程",
    "rootHint": "~/Projects/my-wechat-articles"
  },
  "capabilities": {
    "hmr": true,
    "xray": true,
    "xrayPersist": true,
    "flatten": true,
    "openInIde": false
  }
}
```

- 壳子按 `capabilities` 决定显示或置灰对应按钮（如 `xrayPersist: false` 时，「写回源码」按钮提示当前服务端未启用回写，仍可导出 JSON）。

#### ② `GET /__expub/entries` — 分组与开发条目清单

```json
{
  "groups": [
    {
      "id": "default",
      "name": "默认分组",
      "avatar": "/__expub/assets/avatar.png",
      "theme": { "spine": ["#1e3a8a", "#172554"], "cover": ["#2563eb", "#1d4ed8"] }
    }
  ],
  "entries": [
    {
      "id": "2026-national-day",
      "groupId": "default",
      "title": "国庆交互长图",
      "subtitle": "副标题 / 微信摘要",
      "author": "作者名",
      "stamp": "2026-10-01 09:00:00",
      "cover": { "url": "https://..." },
      "tags": ["SVG", "长图"],
      "sourcePath": "src/articles/2026-national-day/index.tsx",
      "previewPath": "/__expub/preview/2026-national-day",
      "hasStaticSnapshot": true
    }
  ]
}
```

- `previewPath` 是相对服务器 `baseUrl` 的活预览路由（壳子拼成 `${baseUrl}${previewPath}` 放进 iframe）。
- 仅含一条分组时 `groups` 可只有一项；列表按 `stamp` 倒序或服务端给定顺序呈现。

#### ③ `GET /__expub/events` — SSE 实时事件流

响应 `Content-Type: text/event-stream`，支持以下事件（每条 `data` 为 JSON）：

| `event` 名 | 载荷 | 壳子响应 |
|---|---|---|
| `entries-changed` | `{ reason: "add" \| "remove" \| "update", entryIds?: string[] }` | 重新拉取 `/__expub/entries` 更新左栏，不打断当前预览 |
| `build-status` | `{ status: "idle" \| "building" \| "error", entryId?: string, error?: { message, file?, line?, column?, frame? } }` | 顶条状态灯切为编译中/报错；报错时中栏叠加可读错误栈而不白屏 |
| `entry-meta-updated` | `{ entryId: string }` | 同步更新左栏标题/时间戳 |
| `heartbeat` | `{ ts: number }` | 保活（建议每 20s 一次），超时判定断线进入 `reconnecting` |

#### ④ `POST /__expub/xray/persist` — XRay 活值回写持久化

由壳子（或预览页内的 `persistEntries` 适配器）调用，把当前调好的 `I_XrayEntry[]` 落盘：

- 请求：
  ```json
  {
    "entryId": "2026-national-day",
    "entries": [
      { "key": "tipHotzone", "properties": { "key": "tipHotzone", "x": 36, "y": 48, "w": 120, "h": 80 } }
    ]
  }
  ```
- 响应：
  ```json
  {
    "ok": true,
    "modifiedFiles": ["src/articles/2026-national-day/xray.data.json"],
    "summary": "已更新 1 组条目（3 个字段）"
  }
  ```
- 写盘成功后由服务端文件监听自动触发 Vite HMR，iframe 内组件用落盘值完成无缝对齐。

#### ⑤ `POST /__expub/flatten` — 拍平为标准微信文章对象

将条目按生产态渲染拍平为 `I_WechatArticle`（复现 `toStaticArticle` 语义），可选同时落盘 `index.json`：

- 请求：`{ "entryId": "2026-national-day", "writeToDisk": false }`
- 响应：
  ```json
  {
    "ok": true,
    "article": { "id": "...", "title": "...", "stamp": "...", "cover": {}, "jsx": [] },
    "html": "<section>...</section>",
    "writtenPath": "src/articles/2026-national-day/index.json",
    "warnings": []
  }
  ```
- 壳子收到 `article` 后必须先过 `@guohub8080/expub-tool/protocol` 的 `validateWechatArticle`（展示微信规范提醒，但不阻断用户检查）。

#### ⑥ 可选能力端点（按 `capabilities` 声明启用）

- `POST /__expub/open-editor`：`{ sourcePath, line?, column? }` → 唤起本机 IDE 打开源码对应行。

---

### 4.2 数据面协议（壳 ⇄ 预览 iframe，直接复用 `@guohub8080/expub-tool/protocol`）

预览页只需挂载 `@guohub8080/expub-tool/protocol` 已有的 `mountExPubSource()`，即可全部打通：

| 方向 | 既有消息常量 | 在「高级开发」里的用途 |
|---|---|---|
| 源页 → 壳 | `expub-article-height` | 自动同步内容高度，iframe 零内部滚动条 |
| 源页 → 壳 | `expub-article-meta` | 活组件更新标题/摘要/封面时实时回填壳子检查器 |
| 源页 → 壳 | `expub-article-img-click` | 触发壳子的图片点击放大模拟（`ImgPopSim`） |
| 源页 → 壳 | `expub-article-xray-entries` | 源页 `xrayStore` 变更时推送全量 `I_XrayEntry[]` 到壳子 XRay 面板 |
| 壳 → 源页 | `expub-article-xray-update` | `patch`（实时改参）/ `reset`（回滚原值）/ `persist`（触发源页 `persistEntries` 调 `/__expub/xray/persist`） |
| 壳 → 源页 | `expub-article-get-html` | 提取 iframe 当前实时渲染的成品 HTML（含当前未落盘的 XRay 活值，用于秒级复制富文本或转存本地草稿） |
| 壳 → 源页 | `expub-article-svg-clock` | `freeze(sec)` / `unfreeze()` 冻结或定点回放 SMIL 动画 |
| 壳 → 源页 | `expub-touch-bridge` | 开关桌面鼠标→手机 `touchstart`/`touchend` 模拟桥 |
| 双向扩展 | `expub-event` | 开放事件信封：V1 先承载「XRay 元素高亮框选（`xray-highlight`）」与「iframe 内点选元素反选检查器（`xray-select`）」，成熟后再升专用消息 |

> **XRay 框选高亮跨 iframe 的做法**：因为壳子无法跨域直接读 iframe 内 DOM 节点，框选覆盖层渲染在源页 runtime 内部（调用 `xrayStore.getNode(key)` 精准贴合元素），壳子仅发选中/悬停的 `key`，源页反选时发回 `key`。坐标系 100% 对齐，不受滚动与边距偏移影响。

---

## 5. 支持什么（能力矩阵与分期）

### V1 — 核心开发闭环（先打穿「连上 → 实时看 → XRay 调参 → 出货」）

- **服务器连接管理**：增删改/切换多个服务器端点、Token 鉴权、SSE 状态灯与自动重连。
- **三栏开发工作台**（延续 ExPubGo 统一三栏骨架）：
  - 左栏：当前服务器状态条 + 分组筛选 + 实时文章条目列表（SSE 自动增删刷新、搜索、状态徽标）。
  - 中栏：零滚动条自适应高度的活预览 iframe + 宽度/边距/画布色/虚线边框 + 编译错误可读浮层 + 保滚动位刷新。
  - 右栏：
    - **预览控制**：宽/边距/底色/边框、图片弹窗模拟、SVG 时钟冻结与定点秒数、鼠标→触摸桥；
    - **XRay 透视检查器**：复用现有字段形态分发（数值、Pivot 九宫格、四数贝塞尔曲线），实时 `patch` / `reset` / 导出 JSON 对账 / 一键「写回源码（`persist`）」；
    - **微信规范预检**：对提取结果运行 `validateWechatArticle`，标出会被微信编辑器剥离的标签/属性。
- **三路出货**：
  1. **一键复制富文本 / HTML 源码**（直接粘贴进微信公众号后台）；
  2. **一键转存「本地草稿箱」**（拍平静态 HTML + 标题/摘要/封面写入本地草稿存储，离线可继续微调）；
  3. **一键推送「微信云端草稿箱」**（桌面端直连既有微信草稿 API；网页端支持浏览器扩展注入）。
- **标准 Vite 开发服务器插件**：文章工程零样板代码，只需按约定写 `defineStaticArticle(...)`，挂一行插件跑 `pnpm dev` 即满足全部控制面 + 数据面协议。

### V2 — 体验与自动化增强

- **Tauri 桌面端本地目录托管**：选文件夹一键启动/停止开发服务器、内置精简终端日志抽屉。
- **iframe 双向拾取与可视化拖拽**：在预览画布直接点选或拖动 XRay 锚点/热区，实时同步右栏数值。
- **IDE 源码跳转**：点击文章或 XRay 条目直接唤起 WebStorm / VS Code / Cursor 跳到定义行。
- **微信编辑器改写体检**：按 `WECHAT_WRITING_GUIDE.md` 规则标出导入期/保存期会被改写的属性与潜在坑。

### 明确不做（Non-Goals）

- 不在「高级开发」里内置多文件代码编辑器（代码写作交给专业 IDE + AI 编码工具，壳子专注预览、调参、仿真与出货）。
- 不把用户私有文章或私有组件库塞进 ExPubGo 主仓构建。
- 不给「本地草稿箱」加回 XRay 或服务器依赖，保持两套工作流界限分明。

---

## 6. 是怎么做的（三仓落地方案）

### 6.1 协议单一事实源（`@guohub8080/expub-tool/protocol`）

- 新增纯 TS、零 React 模块 `src/expub-protocol/devServer.ts`（随 `./protocol` 导出）：
  - 导出控制面全部 TypeScript 类型（`I_DevServerInfo`、`I_DevServerEntriesResponse`、`T_DevServerSseEvent`、`I_DevServerPersistRequest/Response`、`I_DevServerFlattenRequest/Response`）；
  - 导出运行时校验器 `validateDevServerInfo()`、`validateDevServerEntries()`，壳子握手时先过闸再入状态。
- 复用已有 `mountExPubSource()` / `shell.ts` / `xrayStore`；仅按需扩展 iframe 侧轻量 XRay 高亮框渲染（零条目零开销）。

### 6.2 开发服务器实现（Vite 插件为主体）

开发服务器不重写打包器——直接站在 **Vite Dev Server** 的肩膀上，用中间件 + 虚拟模块即可完整实现：

```text
用户文章工程（标准 Vite + React + TS 仓库）
├── vite.config.ts            ← 挂一行 expubDevPlugin({ articlesDir: 'src/articles' })
├── package.json              ← 依赖 @guohub8080/expub-tool（及可选 @guohub8080/expub-svg）
└── src/articles/
    └── 2026-national-day/
        ├── index.tsx         ← export default defineStaticArticle({ title, cover, jsx })
        └── xray.data.json    ← 可选：存放 useXRay 常量，供 persist 无损写回
```

插件内部做四件事：

1. **目录扫描 + 监听**：启动时扫 `articlesDir` 下的 `index.tsx`（及可选分组配置）建索引，挂 Vite `server.watcher` 在增删改时通过 `/__expub/events` 推 SSE。
2. **控制面中间件**：在 Vite `configureServer` 里挂载 `/__expub/info`、`/entries`、`/events`、`/session`、`/xray/persist`、`/flatten`，统一处理 Token 鉴权与 CORS/PNA 响应头。
3. **零样板虚拟预览页（`/__expub/preview/:id`）**：
   - 浏览器/iframe 访问该路由时返回极简 HTML 并加载虚拟模块 `virtual:expub-dev-preview/:id`；
   - 虚拟模块内部导入目标 `index.tsx`，把 `article.jsx` 渲染进 `#expub-article-root`，自动调用 `mountExPubSource({ getExportRoot, persistEntries })`、`reportMeta()` 与 `markReady()`；
   - 原生享有 Vite React Fast Refresh（改代码毫秒级热更新，不丢滚动位置与状态）。
4. **拍平与持久化**：
   - `/__expub/xray/persist`：把 XRay 活值原子写入对应条目的数据文件（或源码），触发 HMR；
   - `/__expub/flatten`：借助 `toStaticArticle` 将条目渲染拍平为 `I_WechatArticle`（并在 `writeToDisk: true` 时写回同目录 `index.json`）。

### 6.3 壳子侧实现（`expubgo`）

- 新增独立页面模块 `webview/src/dev/apps/WechatAdvancedDev/`：
  - `store/useAdvancedDevStore.ts`：端点列表持久化、连接状态机、SSE 订阅、当前选中条目、远端 XRay 条目列表（来自 `MSG_XRAY_ENTRIES`，不再碰本地同页 `xrayStore`）。
  - `services/devServerClient.ts`：封装 `/__expub/info`、`/entries`、`/events`、`/xray/persist`、`/flatten` 与 Bearer/Session 鉴权。
  - `components/DevServerIframePreview.tsx`：中栏自适应高度 iframe 容器，挂接 `subscribeExPubReports`、`sendExPubSvgClock`、`sendExPubTouchBridge`、`sendExPubXrayUpdate`、`requestExPubHtml`，并在构建报错时展示可读错误栈。
  - `components/AdvancedDevActionPanel.tsx`：右栏复用 `PanelTabBar` / `PanelCard` / `SectionHead` 与共享 XRay 检查器组件，提供「复制富文本 / 转存本地草稿箱 / 推云端草稿箱 / XRay 写回源码」操作。
  - `components/ServerConnectDialog.tsx`：端点配置弹窗（地址、名称、Token、连通性自检）。

---

## 7. 待定项（请拍板后定稿）

1. **开发服务器插件的归属**：
   - **建议**：新建独立轻量包 `@guohub8080/expub-dev-server`（提供 Vite 插件 + 可选 `npx expub-dev` CLI），让 `@guohub8080/expub-tool` 保持纯浏览器/运行时工具、不背 Vite/Node 依赖。
   - 备选：直接作为 `@guohub8080/expub-tool/dev-server` 子路径。
2. **XRay「写回源码（`persist`）」V1 的实现方式**：
   - **建议**：V1 走「同目录 `xray.data.json` 原子写回 + 面板一键复制最新 JSON」双轨（零风险、永不破坏 TS 格式与注释）；V2 再按需补 TS AST 直接改 `.tsx` 常量。
   - 备选：V1 就直接做 TS AST 回写 `.tsx`。
3. **入口路由与专区归属**：
   - **建议**：路由 `/wechat-advanced-dev`，卡片名称「高级开发」，放在「微信公众号专区」里紧挨「本地草稿箱」。
   - 备选：放进通用工具区，路由 `/advanced-dev`。
4. **与现有内置 `ArticleViewer` / `publishers/` 的过渡策略**：
   - **建议**：过渡期先并行保留 `ArticleViewer`，等「高级开发」跑通真实文章开发与出货闭环后再决定归档或移除旧内置 `publishers/` 链路。
5. **Tauri 桌面端自动拉起子进程的节奏**：
   - **建议**：V1 先落地「连接已运行的开发服务器（地址 + Token）」完整闭环（Web 与桌面同享），V2 再补 Tauri 选本地文件夹托管启停进程与日志面板。

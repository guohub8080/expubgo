# HTML_DEV_SPEC — `html-dev` 高级开发接入规格（独立开发服务器协议）

`html-dev`（路由 `/html-dev`）是面向**通用静态 HTML / SVG** 的高级开发工作台，**与微信不绑定**——微信公众号推文、HTML 邮件（EDM）、独立交互 SVG 页面、静态网页片段均可使用。

核心架构把 **ExPubGo 工作台壳子** 与 **开发者的源码工程服务器** 彻底解耦：开发者自己决定如何启动、用什么框架启动服务；**只由 ExPubGo 记录对方服务地址（`baseUrl`）**，由 ExPubGo 主动发起连接、拉取条目、挂载活预览 iframe 并主动发送控制与数据指令，对方无需知道 ExPubGo 的地址。

状态：**已定**（2026-12-14）。五项架构裁决（含去微信绑定、命名 `html-dev`、单向寻址、XRay V1 仅做数据传输、Tauri 2 V1 零 Rust 改动）均已由站长拍板，记录见文末「定稿记录」。

---

## 1. 定位与职责边界

### 与「本地草稿箱」的分工

| 维度 | 本地草稿箱（`/wechat-local-draft`） | 高级开发（`/html-dev`） |
|---|---|---|
| 定位 | 微信生态内的纯本地静态 HTML 草稿管理 | **平台无关**的 HTML / SVG 活组件高级开发工作台（微信 / 邮件 / 网页通用） |
| 运行依赖 | 零服务器、零构建、纯离线可用 | 连接一台开发者自行运行的开发服务器（Vite / Node / 任意合规服务） |
| 编辑方式 | 内嵌 Monaco HTML 编辑器 | 开发者用自己的 IDE + 热更新（HMR） |
| XRay 透视调参 | **不支持** | **支持**（V1 完整打通跨 iframe 实时数据传输） |
| 产物与校验 | 面向公众号富文本与草稿 | 通用静态 HTML / SVG（默认零平台拦截；主动投递微信时再按需过微信规则检查） |

### 五条设计原则

1. **平台无关，与微信解耦**：`html-dev` 的一等产物是通用静态 HTML / SVG，不假定文章必须发往微信公众号（邮件、网页等场景同等支持）；微信专属能力（规范检查、转存本地草稿、推微信云端草稿）只作为可选下游出货动作。
2. **单向寻址，ExPubGo 主动连接**：只由 ExPubGo 知道并保存对方服务器的 `baseUrl`（及可选 Token），所有请求与控制指令都由 ExPubGo 主动发出；对方服务器完全不需要知道 ExPubGo 的地址。
3. **服务器完全由开发者自决**：ExPubGo 不插手、不托管、不拉起开发者的本地进程；协议只约束 HTTP / SSE / `postMessage` 边界，官方提供 `@guohub8080/expub-tool/dev-server` 作为参考 Vite 插件（做好 tree-shaking），但任何按本规格实现的自建服务器都能无缝接入。
4. **数据面直接复用既有协议**：预览 iframe 内的高度自适应、元数据上报、图片弹窗、SVG 时钟冻结、鼠标→触摸桥、XRay 条目同步与 patch 回流、HTML 提取，**全部复用 `@guohub8080/expub-tool/protocol` 已有的 `article` 族 `postMessage` 协议**；本规格仅补齐「壳 ⇄ 服务器」的控制面协议。
5. **Web 与 Tauri 2 桌面端同协议、零分叉**：V1 桌面端不增新 Rust 命令、不引入进程管理；协议层面直接避开 WKWebView 的 Origin 与 Cookie 限制，使网页版与打包桌面版共用同一套前端直连逻辑。

---

## 2. 用语

| 词 | 意思 |
|---|---|
| 壳子（ExPubGo `/html-dev`） | 主动发起连接与发送指令的一端，负责端点管理、条目列表、预览画布、XRay 调参面板与出货动作 |
| 目标服务器（Dev Server） | 开发者自行启动并监听的服务端（提供 `baseUrl`），负责编译、HMR、控制面接口与活预览页 |
| 端点（Endpoint） | 保存在 ExPubGo 的一条服务器配置：`{ id, name, baseUrl, token? }` |
| 条目（Entry） | 目标服务器暴露的一条真实预览路由及其文章元数据，对应服务器上的相对路由路径 `previewPath`（如 `/aieco/8E8D...`） |
| 控制面（Control Plane） | ExPubGo 主动请求目标服务器的 HTTP JSON + SSE 通道（前缀 `/__expub__/`） |
| 数据面（Data Plane） | ExPubGo ⇄ 预览 iframe 之间的 `postMessage` 通道（复用 `@guohub8080/expub-tool/protocol`） |

---

## 3. 怎么连接（连接模型、Tauri 2 兼容与安全）

### 3.1 连接流程

1. 开发者自行启动自己的开发服务器，得到一个地址（如 `http://127.0.0.1:4321`、局域网 `http://192.168.x.x:4321` 或远程 `https://...`）与可选 Token。
2. 在 ExPubGo `/html-dev` 中添加或选择端点（也支持 URL 参数快捷拉起 `?server=http://127.0.0.1:4321`），点击连接：
   ```text
   disconnected ─(连接)→ connecting
     │  1. GET  /__expub__/info      握手：校验 protocolVersion 与 capabilities
     │  2. GET  /__expub__/entries   拉取分组与条目清单
     │  3. (若有 token) POST /__expub__/ticket  换取短效票据（供 SSE / iframe 使用）
     │  4. GET  /__expub__/events    建立 SSE 实时事件流
     ▼
   connected ──(选中条目)──→ 挂载 <iframe src="{baseUrl}{entry.previewPath}">
     │                        iframe 内 mountExPubSource() 打通 postMessage 数据面
     ├─(SSE 断开/服务重启)→ reconnecting（指数退避 1s→2s→5s，保留选中条目，连回自动刷新）
     └─(版本不兼容/401/不可达)→ error（人话排查提示 + 重试）
   ```
3. 支持在 `localStorage` 中保存多个端点，随时切换工程或环境。

### 3.2 Web 与 Tauri 2 打包版直连硬约束（必守）

Tauri 2 现有配置已满足直连前提（`tauri.conf.json` 已设 `csp: null`，`Info.plist` 已开启 `NSAllowsArbitraryLoadsInWebContent: true`），V1 **零 Rust 改动**，但服务端协议必须遵守以下三条以保证 macOS WKWebView / Windows WebView2 与公网 HTTPS 网页版全部畅通：

1. **CORS 动态回显 `Origin`（必须放行 `tauri://localhost`）**：
   - macOS Tauri 2 打包版的页面 `Origin` 为 `tauri://localhost`，Windows 为 `http://tauri.localhost` / `https://tauri.localhost`。
   - 服务端对 `/__expub__/*` 响应与 `OPTIONS` 预检必须回显请求 `Origin`（或返回 `*`），不可硬编码只放行 `http://localhost`；并附带：
     - `Access-Control-Allow-Headers: Content-Type, Authorization`
     - `Access-Control-Allow-Methods: GET, POST, OPTIONS`
     - `Access-Control-Allow-Private-Network: true`（允许公网 HTTPS 部署的 ExPubGo 访问本机 `127.0.0.1`）
2. **鉴权禁止依赖跨协议 Cookie（WKWebView ITP 必拦）**：
   - 普通 `fetch` 请求统一通过请求头 `Authorization: Bearer <token>` 鉴权；
   - 原生 `EventSource` 与 `<iframe>` 无法自定义 Header：需要鉴权时，壳子先用 Bearer Token 调一次 `POST /__expub__/ticket` 换一枚短效不透明票据 `{ ticket, expiresAt }`，以 `?ticket=<ticket>` 挂在 `/__expub__/events` 与预览页 URL 上（断线重连自动重换；本机免鉴权模式完全跳过）。
3. **浏览器混合内容边界**：
   - 公网 HTTPS 网页版可直连本机 `http://localhost` / `http://127.0.0.1`；若连接局域网/远程明文 `http://192.168.x.x`，公网 HTTPS 网页版会受浏览器混合内容拦截，此时用远程 HTTPS 或 Tauri 2 桌面版即可直通。

---

## 4. 怎么协议（双通道协议规格）

协议分为**控制面**与**数据面**两层，职责零重叠；所有结构遵守「收到未知字段/未知事件静默忽略」的前向兼容约定。

### 4.1 控制面协议（ExPubGo → 目标服务器，HTTP JSON + SSE，前缀 `/__expub__/`）

当前控制面协议版本：`protocolVersion: 1`。

#### ① `GET /__expub__/info` — 握手与能力发现

```json
{
  "protocolVersion": 1,
  "serverName": "expub-dev-server",
  "serverVersion": "0.1.0",
  "project": {
    "id": "my-html-project",
    "name": "我的 HTML/SVG 工程",
    "avatar": "/avatar.png",
    "description": "可选简介"
  },
  "capabilities": {
    "hmr": true,
    "flatten": false,
    "authRequired": false,
    "sse": true
  }
}
```

- `capabilities` 按实声明，壳子据此开关对应交互，不强求所有自定义服务器实现全部可选端点。
- **服务端零 XRay 职责、绝不修改源码**：XRay 完全在 ExPubGo 宿主前端内存中运行（组件 `useXRay` → 宿主 `xrayStore` → 右栏检查器 / 画布拖拽 → 复制 HTML 或复制 JSON）；本地开发服务器**不声明 `xray` 能力、不接收任何 XRay 变更事件、绝不回写或修改开发者的源码文件**。
- **最小自建服务器（不限语言、不限框架、零 `entriesDir` 约束）**只需提供 3 样东西：`GET /__expub__/info`（返回名字/头像/能力）、`GET /__expub__/entries`（返回有哪些内容与各自预览路径）、以及对应的预览页（挂载 `mountExPubSource()` 即可把 HTML 和 XRay 吐给 ExPubGo）；`/__expub__/events`（SSE）与 `/__expub__/ticket` 均为可选增强。

#### ② `POST /__expub__/ticket` — 短效票据兑换（仅 `authRequired: true` 时使用）

- 请求头：`Authorization: Bearer <token>`
- 响应：`{ "ticket": "<opaque-short-lived-token>", "expiresAt": 1765700000000 }`

#### ③ `GET /__expub__/entries` — 分组与条目清单

```json
{
  "groups": [
    { "id": "2026", "name": "2026" },
    { "id": "参考模板", "name": "参考模板" }
  ],
  "entries": [
    {
      "id": "8E8D8D39AC11B085BB0191D5AF477892",
      "groupId": "2026",
      "title": "国庆特辑",
      "subtitle": "可选摘要或说明",
      "author": "AIECO",
      "stamp": "2026-10-01 08:00:00",
      "cover": { "url": "https://..." },
      "tags": ["节日", "SVG"],
      "sourcePath": "articles/2026/国庆/index.tsx",
      "previewPath": "/aieco/8E8D8D39AC11B085BB0191D5AF477892"
    }
  ]
}
```

- 服务器将自己持有的所有预览路由一次性通过 `entries` 下发给前端，每条的 `previewPath` 即目标服务器上的真实 HTTP 路由（供独立浏览器直访），`payloadPath`（缺省 `/__expub__/payload/<id>`）供 ExPubGo 壳子拉取**零 iframe 原生直挂载荷**。
- `cover`、`subtitle`、`author`、`tags`、`sourcePath` 均为可选字段（邮件/纯 SVG 场景无需硬凑微信字段）。

#### ④ `GET /__expub__/payload/:entryId` — 零 iframe 原生直挂载荷

- **形态 A（`kind: "html"`，任意语言/框架自建服务或静态 `.html` 条目）**：
  ```json
  {
    "kind": "html",
    "entryId": "newsletter-2026-q4",
    "html": "<section>...</section>",
    "css": "可选作用域样式",
    "meta": { "title": "Q4 邮件与长图模板" }
  }
  ```
- **形态 B（`kind: "module"`，Vite / React TSX 活组件服务）**：
  ```json
  {
    "kind": "module",
    "entryId": "8E8D8D39AC11B085BB0191D5AF477892",
    "factoryCode": "export default function createExPubHtmlDevEntry(__expub_rt__) { ... }",
    "css": "可选作用域样式",
    "meta": { "title": "国庆 · 升国旗" }
  }
  ```
  - 工厂代码将 `react`、`react/jsx-runtime`、`react-dom` 与 `@guohub8080/expub-tool/xray` 外部化至 `__expub_rt__`，静态媒体外置为 `__expub_rt__.resolveAsset("/...")`；
  - 壳子执行工厂函数后，将组件**直接挂入宿主自身的 `<article ref={previewContentRef}>` 容器（零 `<iframe>`、零 `postMessage`）**，可选 `css` 自动包裹在 `@scope ([data-expub-htmldev-scope="<id>"])` 中隔离。

#### ⑤ `GET /__expub__/events` — SSE 实时事件流

响应 `Content-Type: text/event-stream`，`data` 为 JSON：

| `event` 名 | 载荷 | 壳子响应 |
|---|---|---|
| `entries-changed` | `{ reason: "add" \| "remove" \| "update", entryIds?: string[] }` | 重新拉取 `/__expub__/entries` 刷新左栏，不打断当前预览 |
| `build-status` | `{ status: "idle" \| "building" \| "error", entryId?: string, error?: { message, file?, line?, column?, frame? } }` | 更新状态灯；报错时在中栏叠加清晰错误栈 |
| `heartbeat` | `{ ts: number }` | 保活（建议 20s 一次），超时进入 `reconnecting` |

#### ⑥ `POST /__expub__/flatten` — 可选：服务端拍平导出（`capabilities.flatten === true`）

- 请求：`{ "entryId": "newsletter-2026-q4", "writeToDisk": false }`
- 响应：
  ```json
  {
    "ok": true,
    "html": "<section>...</section>",
    "staticBody": [],
    "meta": { "id": "...", "title": "...", "stamp": "..." },
    "writtenPath": "src/entries/newsletter-2026-q4/index.json",
    "warnings": []
  }
  ```
- 若服务器未实现 `/flatten`（`flatten: false`），壳子直接读取自身画布 `<article>` 的实时 `innerHTML` 秒级提取成品 HTML（含当前活态 XRay 参数）。

---

### 4.2 零 iframe 原生 DOM 数据通道（同文档直连，零 `postMessage`）

由于条目直接挂载在 ExPubGo 宿主自身的 `<article ref={previewContentRef}>` DOM 内，并通过 `__expub_rt__` 共享同一个 React 与 `xrayStore` 实例，所有交互能力均**原生同文档直连**：

| 能力 | 零 iframe 实现机制 |
|---|---|
| 字体、主题与防盗链 | 天然继承宿主无衬线字体栈与主窗口 Service Worker 代理，彻底告别 iframe 字体回退与焦点丢失 |
| XRay 面板与画布拖拽 | 远端组件 `useXRay` 直接写入宿主 `xrayStore`，60fps 同步驱动右栏面板并原生支持 `<XRayLayoutLayer>` 画布框选拖拽调位 |
| 图片点击放大（`ImgPopSim`） | 页面级监听 `previewContentRef` 内图片点击（`resolvePreviewableImgSrc` 过滤），无跨帧焦点断层，`Esc` 原生即关 |
| SVG 时钟与触摸合成桥 | `useExPubSvgClock` 与 `mousedown/up → touchstart/end` 合成桥直接作用于 `previewContentRef` |
| 复制富文本 / 源码 / 转存草稿 | 直接同步读取 `previewContentRef.current.innerHTML`，零延迟 |

---

## 5. 支持什么（V1 范围与非目标）

### V1 核心能力

1. **多端点连接管理**：添加/编辑/删除/切换目标服务器端点（`baseUrl` + 可选 Token）、状态灯、SSE 自动重连。
2. **三栏开发工作台（`/html-dev`）**：
   - 左栏：当前服务器连接状态 + 分组筛选 + 实时条目列表（SSE 自动增删刷新、搜索）。
   - 中栏：**零 `<iframe>` 原生 `<article>` 画布**（与内置预览和 `expub-book` 同构），支持画布宽度/边距/底色/虚线框切换、保存即热重载（保留滚动位与活态调参值）、`<XRayLayoutLayer>` 画布框选拖拽与编译错误提示浮层。
   - 右栏：
     - **画布与仿真**：宽/边距/底色/边框、图片点击放大模拟、SVG 时钟冻结与定点秒数、鼠标→触摸桥；
     - **XRay 数据通道面板**：接收 `expub-article-xray-entries` 实时展示字段控件，支持实时 `patch`、`reset` 与导出 JSON（V1 只做数据传输，不做源码写回）；
     - **通用出货**：一键复制 HTML 源码、一键复制富文本、导出 `.html` 文件；
     - **可选微信下游**：一键转存到「本地草稿箱」、按需运行微信合规检查（不强制拦截普通 HTML/邮件/SVG 开发）。
3. **官方参考 Vite 插件（`@guohub8080/expub-tool/dev-server`）**：
   - 独立子路径导出，做好 tree-shaking，`vite` 为 optional `peerDependency`，纯浏览器消费方零 Node/Vite 依赖；
   - 与 `expub-mdx` 分开，需要 MDX 时在工程 Vite 配置里直接组合 `[react(), pluginExPubMdx(), expubDevPlugin()]`（MDX 接入方案后续单独讨论）。

### 明确不做（V1 Non-Goals）

- 不在 ExPubGo / Tauri 里托管、选目录或拉起用户的开发服务器进程（服务器完全由开发者自行决定）。
- V1 不做 XRay 源码 AST 回写或强制落盘格式（仅打通协议数据传输与 JSON 导出）。
- 不内置多文件代码编辑器。
- 不动现有内置 `ArticleViewer` 与 `publishers/`（过渡期并行保留）。
- 不给「本地草稿箱」引入 XRay 或服务器依赖。

---

## 6. 是怎么做的（两仓落地方案）

### 6.1 `expub-tool`（协议唯一事实源 + 可选 Vite 插件）

1. **控制面协议模块（`src/expub-protocol/devServer.ts`，随 `./protocol` 导出，纯 TS 零 React）**：
   - 导出控制面全部类型（`I_DevServerInfo`、`I_DevServerCapabilities`、`I_DevServerEntriesResponse`、`T_DevServerSseEvent`、`I_DevServerTicketResponse`、`I_DevServerFlattenRequest/Response`）；
   - 导出运行时校验器 `validateDevServerInfo()`、`validateDevServerEntries()`。
2. **官方参考 Vite 插件（`src/dev-server/index.ts`，独立子路径 `@guohub8080/expub-tool/dev-server`）**：
   - 通过 `vite.config.ts` 的 `preserveModules` + `package.json` 的 `./dev-server` 子路径严格隔离，不进入 `.` / `./protocol` / `./html` / `./smil` 等浏览器入口；
   - **对齐旧版 `publisher` 模式并升级为路由驱动服务器**：
     - 自动探测工程根目录 `publisher.config.{ts,js,mjs}`（读取 `publisherId`、`publisherName`、`avatar`、`articleDir`、`alias`，自动将 `alias` 注入 Vite `resolve.alias`，并将本地 `avatar` 文件托管在 `/__expub__/avatar`）；
     - 递归目录发现 100% 沿用旧版 `articlesLoader` 的 `scanFolder` 规则：含 `index.{tsx,jsx,mdx,html}` 的文件夹视为单个文章单位并立即停止向下递归（内部 `components/`、子组件文件绝不误扫），不含 `index.*` 的目录无限层递归发现单文件文章（如 `参考模板/AIECO模板1.tsx`）与子分类目录（自动剥离 `[NN]` 排序前缀）；
     - 运行时通过 Vite `server.ssrLoadModule`（带 `mtime` 缓存与静态回退）直接读取文章模块导出的真实对象 `{ id, title, stamp（兼容 Dayjs 实例与字符串）, subtitle, author, category, tag/tags, cover, jsx }`，自动跳过默认导出不是文章对象的辅助组件；
     - 一等支持显式 `routes` 路由表（既可绑定 `entry` 文件由插件挂载渲染，也可不传 `entry` 直接将宿主 SPA / React Router 自有路由上报给前端）；
     - 每篇文章挂载为服务器上的真实 HTTP 路由（默认 `/<publisherId>/<id>`，同时保留 `/__expub__/preview/:id` 兼容别名），当工程根无自有 `index.html` 时，`GET /` 自动呈现可视化服务器路由总览页；
   - `configureServer` 注册 `/__expub__/info`、`/avatar`、`/entries`、`/events`、`/ticket`、`/flatten` 中间件（统一处理动态 CORS + PNA + Bearer/Ticket 鉴权）；
   - 借助 Vite `server.watcher` 在条目或 `publisher.config.*` 增删改时广播 SSE `entries-changed` 与 `build-status`。

### 6.2 `expubgo`（`/html-dev` 工作台壳子）

- 新增独立模块 `webview/src/dev/apps/HtmlDev/`（路由 `/html-dev/:serverId?/:entryId?`，位于通用工具/开发分组，不绑死微信公众号专区）：
  - `store/useHtmlDevStore.ts`：端点列表持久化、连接状态机、SSE 订阅状态与热重载计数；
  - `services/htmlDevClient.ts`：封装 `/__expub__/info`、`/entries`、`/payload/:id`、`/ticket`、`/events`、`/flatten` 与 Bearer/Ticket 鉴权（纯 `fetch` + `EventSource`，Web 与 Tauri 2 通用）；
  - `components/HtmlDevCanvasPreview.tsx`：零 iframe 原生 `<article>` 画布容器，加载 HTML 片段或通过 Blob ESM 执行远端工厂模块（注入宿主 React 与 `xrayStore`），外层包裹 `<XRayLayoutLayer>`；
  - `components/HtmlDevActionPanel.tsx`：复用 `PanelTabBar` / `PanelCard` / `SectionHead` 与 XRay 检查器 UI，直接读写宿主 `xrayStore`、`svgClockRef` 与 `previewContentRef` DOM；
  - `components/EndpointDialog.tsx`：服务器端点增删改与连通性测试弹窗。

---

## 7. 定稿记录（2026-12-14）

站长对草案全部五项待定逐一拍板定稿：

1. **插件归属与 MDX 关系**：放 `@guohub8080/expub-tool/dev-server` 子路径并做好 tree-shaking；与 `expub-mdx` 保持分开、通过 Vite 插件组合（MDX 后续再讨论）。
2. **XRay 范围**：V1 不做源码回写，只把跨 iframe 协议数据传输打通（快照同步 + `patch`/`reset` 回流 + JSON 导出）。
3. **命名、路由与定位**：定名为 `html-dev`（路由 `/html-dev`），**与微信不绑定**，定位为通用静态 HTML / SVG 高级开发工作台（邮件、网页、微信均适用）。
4. **旧内置 `ArticleViewer` / `publishers/`**：过渡期并行保留。
5. **服务器托管与寻址方向**：开发服务器完全由开发者自行决定与启动，ExPubGo 不插手进程管理；**只由 ExPubGo 记录对方地址并主动连接与发送指令**，Tauri 2 在 V1 零 Rust 改动，靠动态 CORS（放行 `tauri://localhost`）+ 无 Cookie 短效 `ticket` 保障桌面与网页同协议直连。

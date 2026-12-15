# HTML_DEV_SPEC — 微信高级开发 / 订阅源 `__expub__` 协议规格

「微信高级开发」（路由 `/html-dev`，位于「微信公众号专区」）把 **ExPubGo 工作台壳子** 与 **开发者的本地开发服 / 静态订阅源（如 GitHub Pages、R2、Nginx）** 彻底解耦：

- **寻址方向唯一**：仅由 ExPubGo 记录目标源基地址（`baseUrl`），由 ExPubGo 主动发起纯 HTTP/HTTPS `GET` 请求；目标源无需知道 ExPubGo 的地址。
- **动态开发服与静态 GitHub Pages 100% 同形**：无自定义请求头、无 Token、无长连接（零 CORS `OPTIONS` 预检，HTTPS 自身提供传输加密；如需私密订阅可直接使用带随机路径段的 HTTPS 子路径）。
- **四文件分层（展示 Meta / 搜索索引 / 重型正文彻底分离）**：单篇几 MB 的交互 SVG/TSX 代码绝不进入目录分页和搜索索引，点开哪篇才按需拉哪篇。

状态：**已定**（2026-12-15）。

---

## 1. 协议目录树（全套纯 `GET`，所有相对路径统一相对 `<baseUrl>/__expub__/`）

```text
<baseUrl>/
└── __expub__/
    ├── info.json                         # ① 账号身份 + 总篇数 / 每页条数 / 总页数（恒 < 1KB）
    ├── avatar.png                        #    可选：本地托管的账号头像（路径由 info.json 指定）
    └── wechat/
        ├── pages/
        │   ├── 1.json                    # ② 第 1 页文章列表 Meta（不含正文代码）
        │   └── 2.json                    #    第 2 页文章列表 Meta（滚到底自动续拉）
        ├── search.json                   # ③ 可选：全量极瘦搜索索引（不含封面与代码，点搜索框才拉一次）
        └── articles/
            └── <articleId>.json          # ④ 重型单篇文章正文载荷（O(1) 直取，点开时才下载）
```

> **为什么统一带 `.json` 后缀并相对 `<baseUrl>` 拼接**：
> 1. GitHub Pages 对 `.json` 原生返回 `Content-Type: application/json` 并自动开启 Brotli/Gzip 压缩，而无后缀文件会回落为不压缩的 `application/octet-stream`；
> 2. 所有路径拼在用户填写的 `<baseUrl>` 后（如 `https://user.github.io/my-pub/__expub__/info.json`），天然兼容 GitHub Pages 仓库子路径部署；
> 3. 用户在 ExPubGo 输入框误粘贴 `/__expub__/info.json` 或 `/__expub__/info` 时，`normalizeDevServerBaseUrl()` 自动剥离还原为 `<baseUrl>`。

---

## 2. 四个接口 JSON 格式

### ① `GET <baseUrl>/__expub__/info.json` — 账号信息与分页总览

```json
{
  "protocol": "expub",
  "version": 1,
  "account": {
    "id": "aieco",
    "name": "AIECO",
    "avatar": "avatar.png",
    "description": "可选简介"
  },
  "wechat": {
    "total": 128,
    "pageSize": 50,
    "totalPages": 3,
    "searchIndex": "wechat/search.json"
  }
}
```

- `protocol` 必须为 `"expub"`，`version` 当前为 `1`（用于识别目标是否为合法 ExPub 协议服务）。
- **无 `groups` 冗余层**：书架切号已按账号隔离，文章如有分类直接写在单篇文章的可选 `category` / `tags` 字段里。
- **`pageSize` 完全由服务端/打包端自定义**：协议不写死每页条数；客户端只认 `totalPages`，做到「服务端管网络分页、客户端管界面渲染」（小页自动补拉铺满首屏、大页前端渐进挂载 DOM、跨页合并按 `article.id` 去重）。
- `wechat.searchIndex` 为可选字段；若省略或 404，前端自动退化为搜索已载入的分页列表。

### ② `GET <baseUrl>/__expub__/wechat/pages/<page>.json` — 列表分页 Meta（从 `1` 开始）

```json
{
  "page": 1,
  "totalPages": 3,
  "articles": [
    {
      "id": "8E8D8D39AC11B085BB0191D5AF477892",
      "title": "国庆 · 升国旗",
      "stamp": "2026-10-01 08:00:00",
      "subtitle": "可选摘要",
      "author": "AIECO",
      "category": "2026",
      "tags": ["AIECO", "国庆"],
      "cover": {
        "url": "https://mmbiz.qpic.cn/...",
        "crops": {
          "picCrop_235_1": [0, 0.2, 1, 0.625],
          "picCrop_1_1": [0, 0, 1, 1]
        }
      }
    }
  ]
}
```

### ③ `GET <baseUrl>/__expub__/wechat/search.json` — 可选：全量极瘦搜索索引

```json
{
  "articles": [
    {
      "id": "8E8D8D39AC11B085BB0191D5AF477892",
      "title": "国庆 · 升国旗",
      "stamp": "2026-10-01 08:00:00",
      "subtitle": "可选摘要",
      "author": "AIECO",
      "category": "2026",
      "tags": ["AIECO", "国庆"],
      "text": "可选：剥离所有 HTML/SVG 标签后的短纯文本摘录"
    }
  ]
}
```

- 彻底不含 `cover` 与几 MB 的正文代码；平时浏览不请求，仅用户点开搜索框时按需拉取一次并缓存于内存。

### ④ `GET <baseUrl>/__expub__/wechat/articles/<articleId>.json` — 单篇正文载荷（O(1) 直取）

- **形态 A（`kind: "html"`，纯静态托管或任意语言服务端）**：
  ```json
  {
    "kind": "html",
    "id": "newsletter-2026-q4",
    "html": "<section>...</section>",
    "css": "可选作用域样式",
    "meta": { "title": "Q4 模板", "cover": { "url": "https://mmbiz.qpic.cn/..." } }
  }
  ```
- **形态 B（`kind: "module"`，Vite 活组件开发服）**：
  ```json
  {
    "kind": "module",
    "id": "8E8D8D39AC11B085BB0191D5AF477892",
    "factoryCode": "export default function createExPubHtmlDevEntry(__expub_rt__) { ... }",
    "css": "可选作用域样式",
    "meta": { "title": "国庆 · 升国旗" }
  }
  ```
  - 工厂模块将 `react`、`react/jsx-runtime`、`react-dom` 与 `@guohub8080/expub-tool/xray` 外部化至 `__expub_rt__`，静态媒体外置为 `__expub_rt__.resolveAsset("/...")`；
  - ExPubGo 直接挂入宿主自身的 `<article ref={previewContentRef}>` 容器（**零 `<iframe>`、零 `postMessage`**），原生支持前端内存 `useXRay` 60fps 拖拽调参（服务端零 XRay 职责、绝不修改源码）与 `ExPubPlugin` 一键发送至公众号编辑器。

---

## 3. Web 与 Tauri 2 直连约束

- **CORS 放行**：服务端只需对 `/__expub__/*` 及静态资源返回 `Access-Control-Allow-Origin: *`（或回显 `Origin`）与 `Access-Control-Allow-Private-Network: true`。因为客户端不附带任何自定义请求头，所有请求均为浏览器 Simple `GET`，**零 `OPTIONS` 预检开销**。
- **ExPubPlugin 联动**：网页端自动探测并发射 `v4` 协议（`expub-plugin-hello` / `expub-plugin-inject`），Tauri 桌面端按约定展示置灰按钮，复用原版 `ActionPanel`（封面裁剪、源码 `cover` 热更新自动同步、发送前非微信图床提醒）。

---

## 4. 两仓实现位置

- **`expub-tool`（`0.8.0`）**：
  - `src/expub-protocol/devServer.ts`：协议常量、类型、GitHub Pages 子路径安全 URL 拼接器与校验器（随 `./protocol` 导出，纯 TS 零 React）；
  - `src/dev-server/index.ts`：参考 Vite 插件 `expubDevPlugin({ pageSize?, isEnableSearchIndex?, ... })`（独立 `./dev-server` 子路径，tree-shaking 隔离，含 `mtime` 缓存与 `publisher.config.ts` 自动识别）。
- **`expubgo`**：
  - `webview/src/dev/apps/HtmlDev/services/htmlDevClient.ts`：四接口纯 `GET` 客户端；
  - `webview/src/dev/apps/HtmlDev/store/useHtmlDevStore.ts`：端点持久化、分页合并去重（`mergeUniqueArticles`）与按需搜索索引状态；
  - `webview/src/dev/apps/HtmlDev/components/HtmlDevSideList.tsx`：分页自动补拉、滚动翻页、渐进 DOM 挂载与懒加载全量搜索；
  - `webview/src/dev/apps/HtmlDev/components/HtmlDevCanvasPreview.tsx`：O(1) 直取正文载荷并零 iframe 挂载至 `<article>`。

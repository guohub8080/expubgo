# AGENTS.md

为在本仓库（**expubgo** —— Web 应用 + 桌面壳；GitHub 仓库 [guohub8080/expubgo](https://github.com/guohub8080/expubgo)）中工作的 AI agent 提供指引。

**仓库布局（2026-12-06 起）**：根目录是桌面工程（`src-tauri/` + 转发用的根 `package.json`），网页内容全部在 `webview/` 子目录（独立的 Vite 工程）。**本文凡写 `src/…`、`scripts/…`、`publishers/…`、`plugins/…` 或配置文件名而未特别说明的，都相对 `webview/`**。详见「桌面版（Tauri）与双构建隔离」。

## 命令

包管理器：**pnpm**（本机 10.23.0，回归定版，实测 install/build/预渲染全绿）。测试使用 Node 内置 `node:test`（零新增依赖，位于 `webview/tests/`）。

**版本策略（10.23.0，勿升 11/12）**：刻意**不设 `packageManager` 字段**——四镜像平台读它会走 corepack 路径，而各平台 corepack 兼容性不可控；CI 统一 `npm install -g pnpm@10.23.0`。**12 系禁用**：其供应链检查（minimumReleaseAge/trustPolicy）查包元数据不携带 npmrc 凭据，对私有 GitHub Packages 必 401；10.30.3 纯 JS 版另有 Node 启动死循环。lockfile 9.0 格式任何 pnpm ≥10 可读。本机版本自管理已写死关闭（`~/Library/Preferences/pnpm/rc` 的 `manage-package-manager-versions=false`）。升级/换版本：`npm install -g pnpm@<版本> --registry=https://registry.npmmirror.com`（npmjs 直连慢）。

**两个包根，各装一次**：`pnpm install`（根，只装 Tauri CLI）+ `pnpm -C webview install`（Web 工程）。两者互相独立，不是 pnpm workspace。

```bash
pnpm dev                  # 启动 Vite 开发服务器（固定端口 6768，自动清理占用进程）
pnpm build                # 本地调试构建（产物 → dist/）
pnpm build:github-pages   # GitHub Pages 专属（base: /expubgo/，产物 → github-pages/）
pnpm lint                 # ESLint（--max-warnings 0）
pnpm test                 # 纯逻辑单测（等同 pnpm test:unit，node:test，~1s）
pnpm test:build           # 构建产物不变量与 Tauri 配置检查（需先 pnpm build）
pnpm test:hydration       # Playwright 预渲染水合与核心页冒烟（需先 pnpm build）
PUBLISHERS=<name> pnpm pkg  # 选择性构建：只打包指定 publisher 的单文件产物（dist-single-html/，不走预渲染）
pnpm tauri dev            # 桌面开发：Rust 壳 + 带 DESKTOP=true 的 6768 服务，打开桌面窗口
pnpm tauri build          # 桌面出包：先构建 webview/dist-desktop，产物 → src-tauri/target/release/bundle/
```

Web 命令在仓库根执行时由根 `package.json` **原样转发**到 `webview/`（命令名、行为、产物目录都不变）；进 `webview/` 直接跑效果相同。

构建产物按平台各建各出（`BUILD_OUT_DIR` 注入产物目录，命令/目录同名一一对应）：

| 平台 | 构建命令 | 产物目录 | base | 部署机制 | 地址 |
|---|---|---|---|---|---|
| GitHub Pages | `pnpm build:github-pages`（别名 `pnpm gh`） | `github-pages/` | `/expubgo/` | deploy.yml（push 自动触发，Pages 工作流） | guohub8080.github.io/expubgo/ |
| Cloudflare Pages | `pnpm build:cloudflare-pages` | `cloudflare-pages/` | `/` | deploy-mirrors.yml（CI 构建后 wrangler 推送） | expubgo.pages.dev |
| Netlify | `pnpm build:netlify-pages` | `netlify-pages/` | `/` | deploy-mirrors.yml（CI 构建后 netlify-cli 推送） | expubgo.netlify.app |
| Vercel | `pnpm build:vercel-pages` | `vercel-pages/` | `/` | deploy-mirrors.yml（CI 构建后 vercel CLI 推送；Git 已断开转纯推送模式） | expubgo.vercel.app |

本地默认 `pnpm build` → `dist/`（日常调试用）。CF/Netlify 转 CI 推送的原因：其 Git 自动构建的 auto-install 先于一切用户配置，无法注入私有包认证（pnpm 不展开项目级凭据）。当前四份产物中仅 GitHub 的 base 不同，其余三份相同——结构上先分开，各平台可独立演化（如注入 VITE_* 镜像标识）。产物目录均已 gitignore，仓库永远只有源码。

路由是 **BrowserRouter 真路径**（无井号，`/home` 即地址），资源 base 根域镜像为绝对 `/`（预渲染产生嵌套目录页，`./` 相对基准会在深层路径错层；单文件模式独占 `./`）。**单文件 pkg 产物保留 hash 路由**（file:// 双击直开无服务器，真路径无文件可命中；`__SINGLE_FILE__` 构建期常量分流，见 `router/index.tsx`）。

**未知路径/深链回退**（四镜像各异）：GH Pages / Cloudflare 以 各产物目录的 `404.html`（预渲染 404 设计）应答未知路径，浏览器路由在**原 URL** 水合——未匹配渲染 NotFound 404 页（apps/NotFound.tsx，含回首页/返回上页按钮，不自动跳转），`/view/:netPublisher/:netArticle` 动态参数路由（网络文章）由 loader 拉取文章对象后渲染；CF/Netlify 经 `_redirects`、Vercel 经 `vercel.json` 将 `/view/*` 分流到壳（200）。**hash 时代的外部分享链接**（`/#/x`）由各页注入的遗留重定向脚本折算成 `/x`（见 prerender.mjs 的 legacyHashRedirect）。

## 预渲染水合管线（pnpm build 尾段）

`vite build` 之后 `scripts/prerender.mjs` 追加一个 SSG pass，**无新依赖**（react-router v7 官方 SSR API + react-dom/server）：

- **共享路由树**：`src/dev/router/routes.tsx` 导出 `mainRoutes`（纯数据）——浏览器侧 `router/index.tsx` 用 `createHashRouter` 消费，预渲染侧 `scripts/prerender/entry.server.tsx` 用 `createStaticHandler/createStaticRouter/StaticRouterProvider` 消费。同树保证水合结构对齐
- **两端渲染同一棵树**：路由树之外的外框也必须一致——浏览器端 `App.tsx` 与预渲染入口 `entry.server.tsx` 都走 `src/dev/AppFrame.tsx`（路由器 + 全局挂件，目前只有 Toaster）。客户端渲染了、预渲染 HTML 里却没有的节点（或反过来），React 19 都判为水合失败并丢掉预渲染内容整页重渲。2026-11-28 之前线上每个内页都报 `Minified React error #418`，根因就是预渲染入口只渲染了路由器、Toaster 的容器只在浏览器端出现。**新增全局挂件只加进 AppFrame**，不要在 App.tsx 里另写
- **验证水合用带结尾斜杠的网址**（如 `/expubgo/settings/`）：`vite preview` 对不带斜杠的网址回退的是空白壳，走普通渲染、根本不水合，「零报错」是假象；GitHub Pages 总是 301 到带斜杠的形式。判据：`#root` 带 `data-prerendered="true"`、控制台没有 `Hydration failed` / `#418`；更硬的判据是页面刚解析时给根下的节点打个 JS 属性标记，加载后确认还是同一个节点。要看具体哪个节点对不上，打一个 React 开发版的诊断构建：`GITHUB_PAGES=true BUILD_OUT_DIR=dist-debug NODE_ENV=development pnpm exec vite build --configLoader native`，再同样环境跑 `node scripts/prerender.mjs`——开发版会打印「+ 客户端 / - 服务器」的节点对比（看完删掉 dist-debug）
- **逐路径产出**：`listPrerenderPaths()` 从路由树静态枚举叶子路径（跳过参数段/通配/index 重定向），每条渲染成 `<产物目录>/<path>/index.html`（模板=构建壳，`#root` 带 `data-prerendered="true"`，加载屏标记被替换）。`main.tsx` 据此分流：`hydrateRoot`（预渲染页）或 `createRoot`（壳页/404）
- **hash 桥已退役，遗留 hash 重定向也已删除**（2026-12-06 站长裁定不兼容旧版）：hash 路由时代的老分享链接（`#/x`、`#/view/...`）不再被折算成真路径，按原样访问、多半落 404
- **404 兜底**：`<产物目录>/404.html` = 纯壳，宿主以它应答未知路径 → 浏览器路由在原 URL 水合（动态参数路由直渲染，未匹配渲染 NotFound 404 页——404.html 只是引导壳，404 界面本体是水合后的 React 组件）；Vercel/Netlify 另有 200 回退配置（vercel.json / _redirects）
- **优雅回落**：单页渲染失败只跳过该路径（回落 SPA 行为），`prerender.mjs` 里的 `EXCLUDE` 收录已知不可渲染页
- **SSR 构建**（`vite.prerender.config.ts`）：别名/define 与浏览器构建共享（`vite.config.ts` 导出），`dedupe: ['react','react-dom','react-router']` 必抄（link 包双 React 实例坑），`ssr.noExternal: true`（前端 ESM 包的无扩展名导入 Node 解析不了）。**资源命名也共用**（`assetFileNames`，`vite.config.ts` 导出）：预渲染会把图片等资源的 URL 写进 HTML，两边各自起名时同一文件路径不同（曾是 `assets/png/x.png` 对 `assets/x.png`），水合时 `src` 对不上——React 不改写这类属性，页面上留下的是预渲染那条取不到的路径（首页头像曾因此指向不存在的文件）
- **Node 垫片**（`scripts/prerender/shims.node.ts`）：window/document/navigator 等最小桩（es-toolkit 规范：defaultTo/isNil），必须保持 entry.server 的第一条 import

**组件约定**：`createPortal` 在 SSR 里直接抛错——portal 组件必须挂载守卫（`useState(false)` + `useEffect` 置位，SSR 渲染 null），参照 `BookSide.tsx`；套件 `ExPubSiteNavPanel` 已内置守卫；**不要**用 `!isUndefined(document)` 判断（预渲染 Node 有 DOM 垫片，判断会误判）。

## 架构

### 目录结构

- `src-tauri/`（仓库根）—— 桌面壳（Rust）：`tauri.conf.json`、`Info.plist`（合并进 .app 的属性表）、`capabilities/default.json`（权限逐项放行）、`src/lib.rs`
- `package.json`（仓库根）—— 转发 Web 命令 + `tauri` 命名空间，只装 `@tauri-apps/cli`
- `webview/`（仓库根）—— 独立的 Vite 工程：自己的 `package.json` / 锁文件 / `node_modules` / `.npmrc`。下三条及后文所有相对路径都在它里面
- `src/dev/` —— 主 React 应用（apps、components、stores、router、styles、utils、shadcn UI、pubComponents 发布组件库、pubUtils 发布工具）
- `src/books/{Name}/` —— 纯内容的「书」章节，由约定式 loader 发现
- `publishers/{name}/` —— 内容源（文章 + components + publisher.config.ts），目录不入库
- `plugins/{id}/` —— 本地插件（`plugin.config.ts` 登记 + `index.tsx` 那一页，可带 `icon.tsx`），目录不入库；目录里放了 `publisher.config.ts` 的插件顺带是内容源（协议见 `devDocs/PLUGIN_SPEC.md`）
- `src/dev/articles/` —— 文章系统核心（articlesLoader、publisher 注册）
- `src/dev/desktop/` —— 桌面能力接缝与运行时（见「桌面版与双构建隔离」）
- `devDocs/`（仓库根）—— 开发文档。`PLUGIN_SPEC.md` 是先定清楚的本地插件协议（独立登记、独立一页，目录不入库。**已定**，2026-12-08 站长把七条待定全按建议定下，记录在文末；动插件相关的东西前先读它，改协议先改它）。`agents/` 是从本文件搬出去的按主题细则（桌面壳、微信接口通道、草稿箱、素材库、封面制作各一份，原样搬移、文字未改），入口见「桌面版」一节的索引

> 微信交互组件/SMIL 生成器另有独立工具库 `@guohub8080/expub-tool`（私有，仓在 `/Users/guo/WebstormProjects/expub-tool`）。
> - **协议单一事实源**：消息名 / `PROTOCOL_VERSION` / 载荷类型一律来自 `@guohub8080/expub-tool/protocol`（React 绑定在 `/protocol-hook`、调参通道在 `/xray`）；本仓与 expub-plugin 都只消费、不手抄，改协议先改 tool 再两边同步 bump
> - **正式消费（现行）**：package.json 依赖 `^0.3.0`（`/protocol`、`/protocol-hook`、`/xray` 是 0.3.0 新增子路径，0.2.x 装不出本仓现在用的 API），走 `.npmrc` 的 GitHub Packages 注册表；认证经环境变量 `NODE_AUTH_TOKEN`（classic PAT 勾 read:packages）——CI 工作流已引用 `secrets.NODE_AUTH_TOKEN`（需在仓库 Settings → Secrets and variables → Actions 配置），Cloudflare Pages 在项目环境变量配置；本地安装前 `export NODE_AUTH_TOKEN=<PAT>`。**禁止把 `link:` 写进 package.json / 提交带 `link:` 的锁文件**（CI 无隔壁仓库，链接悬空必炸）
> - **本地敏捷开发**：`webview/pnpm-workspace.yaml` 里 `overrides: '@guohub8080/expub-tool': link:../../expub-tool` 把依赖直指隔壁仓库（link 路径相对该文件，Web 工程在 `webview/` 下所以是两层 `../`；expub-plugin 同款机制，且其 override 不入库）；expub-tool 改代码后先 `pnpm run build` 刷新 dist，本仓才可见。**该 override 与随之写进 lockfile 的 `link:` 条目只属于本地链路，入库即 CI 悬空**（⚠ 2026-12-06 核实：`3487f49` 起这两个文件已带着 `link:` 入库、尚未推送——实测 CI 上 pnpm 不报错但留下悬空链接，构建会挂；处理方式待站长定，见「已知坑」）
> - 新代码优先从包导入（如 `@guohub8080/expub-tool/smil` 的 getEaseBezier）；`src/dev/pubUtils/getBezier` 是同源历史副本，存量引用不改
> - **XRay 数据通道库体在 `@guohub8080/expub-tool/xray`**（`xrayStore`/`useXRay`/`useXrayEntries`/词典/解值器）：宿主直接 import（无薄包装层），面板 UI 由本仓 `XRayLayoutLayer` + `ActionPanel` 实现；库内不做 dev 门控（`import.meta.env` 烤进 dist 会带死生产值）
> - link 走 realpath：若从包里引入 **React 组件** 出现 hooks 双实例报错，需在 vite.config.ts 加 `resolve.dedupe: ['react', 'react-dom']`（xray 迁入起包首次带 React 代码，dedupe 已常驻 vite.config）

### 路由

`createHashRouter`（**react-router v7，注意 import 来自 `react-router` 而非 `react-router-dom`**），定义在 `src/dev/router/index.tsx`；路径常量在 `src/dev/router/paths.ts`。布局链：`HashRouter → MainLayout (Navigation + Outlet + Background) → page | BookLayout`。

**懒加载约定**：Home、Settings、MainLayout（含 Navigation）首屏急加载；其余页面一律 `lazy()` + `Suspense`（Lazy 包装 + LoadingFallback）。未匹配路由重定向到 `/home/`。

### Book 系统（ExBookGo）

`UserDocument` / `SvgToolFunctions` 已迁到 suite 的 `createExBookGoManifest` + `loadExBookGoBook`：

- 路由骨架/manifest：`src/dev/exbookgo/books.tsx`
- 路由生成：`src/dev/exbookgo/routes.tsx`
- book loader 结果/子路由 context：`src/dev/exbookgo/ExBookGoRoute.tsx`
- 页面桥接：`src/dev/exbookgo/ExBookGoPage.tsx`
- 布局 preset：`src/dev/exbookgo/layout.ts`（expubgo 自己的 735/650/280/15/40；suite 不知道这些值）

启动时只同步加载书根/章节 info 和文章 loader key；文章正文由 book 父路由 loader 里的 `loadExBookGoBook` 异步加载。因此 Home/Settings/view 的主 bundle 不含 book 正文。书根内约定：

```
src/books/{Name}/
  info.tsx                    # 书籍配置（default export）
  [NN]Category/
    info.tsx                  # 章节配置
    [N]article.tsx            # 也可以是 .md / .mdx
```

- 书籍配置固定 `info.tsx`，必须 `default export`；`data/` 只放站点自己的配置/组件，不参与 suite 解析。
- TSX 文章默认导出组件，也兼容旧 `{ title, jsx }`；MD/MDX 由站点 `renderArticle` 包 `MDXProviderWrapper`。
- 新增/迁移一本书：在 `books.tsx` 增加书根 key + 该书自己的 glob；无需手写 loader。
- 布局默认值由 `EXPUBGO_LAYOUT_PRESET` 提供，`ExBookGoPage` 用 `resolveExPubLayout` 合并 Settings；不要把 expubgo 的数值写回 suite。
- `SvgComponentsDoc` 暂留旧 `BookLayout`/loader，后续再迁。
- **CSS 隔离**：`src/dev/styles/suitekit.css` 用 `@layer expub-suitekit, theme, base, components, utilities` 把套件 CSS 压到最低优先级；且它只由 book 父路由的 `loader` 动态 import，不进入 `main.tsx`，所以 Home/Settings/view 初始 CSS 不含套件样式。这样套件的 `.border-b` 等通用 utilities 不会覆盖站点响应式类（曾把 ActionPanel 头部 `lg:border-b-0` 盖掉）。`--expub-*` 在 `global.css` 末尾 alias 到站点 `--color-*`。
- **Navbar modal**：`Navigation` 仍保留品牌/胶囊/actions/book-toc；中间导航面板已改用 suite `ExPubSiteNavPanel`，遮罩、modal/sheet、portal、ESC、body 锁滚动由套件负责。**导航栏窄屏紧凑形态（2026-12-07）**：断点 550 在 `MainLayout` 的 `NAVBAR_COMPACT_BREAKPOINT` 一处声明——视口窄于它时字标收起只剩图标，中区胶囊并入行内、紧跟图标左对齐（套件 `centerInlineBreakpoint` + 品牌槽状态的 `isCompact`，两件事同一次渲染切换）；550 及以上字标显示、胶囊居中。整个应用最窄按 400 设计。
- **Navbar items**：`src/dev/navigation/expubNavConfig.tsx` 是独立配置，和 Home cards 解耦；`NavigationPanel` 只负责点击导航，渲染交给 `ExPubSiteNavList`；本地插件用 `pluginNavItems` 作为独立分组（「插件」），没有插件时这一组为空、自动不显示。

### 文章系统（expubgo 特有）

文章的唯一内容形状是**微信文章对象**（描述信息 + 封面 + 正文 `jsx`，定义是 tool 的 `I_WechatArticle`，`expub-protocol/wechatArticle.ts`）。命名一律 `WechatArticle`，正文字段叫 `jsx`、不叫 tree（站长两次定名：这个就是微信专属的，小红书 / 微博日后再说）。正文这棵树归 tool 的 staticHtml 协议管（子路径 `/static-html`，规则见 tool 的 `devDocs/STATIC_HTML_SPEC.md`）：协议只管树的形状、生成、解析，不查内容；微信自己的规则（禁用标签、`on*`、脚本地址、嵌套 512、正文不能为空）叠在上面那一层。三条内容通道（内置示例 / publisher / 网络源）同形，壳子只读它、不再执行文章代码。

- **文章单位** = 含 `index.json` 的文件夹，`index.json` 即文章对象（由 `pnpm gen:articles` 从同目录的 `index.tsx` 生成）。`src/dev/articles/articlesLoader.tsx` 用 `validateWechatArticle` 把关，不合法直接抛错（文章文件是转换产物，坏了是构建问题，不带病进壳子）。TSX / MDX 源文件不再被加载器扫描——那是书写期的源码；旧写法的 TSX 文章冻结为 `*.tsx.disabled`，不做旧格式加载器（国庆已迁到 `defineStaticArticle` 新写法并解冻）
- **书写期（作者侧）**：`defineStaticArticle({ …描述信息, cover, jsx })` 声明 + `toStaticArticle({ source })` 在真实浏览器里渲染、等到位（字体 / 图片 / DOM 稳定）后拍平进同一个 `jsx` 字段，两个函数在 `@guohub8080/expub-tool/html`（2026-12-08 从 `defineWechatArticle` / `toWechatArticle` 换名，旧名已删、全仓无残留）。拍的是结果不是过程：中间的计算不进树，读图算出来的宽高在树里只有数。**转换末尾不校验、不拦任何内容**（生成端什么都不拦），拦在加载器那一侧。行为留不下来：事件、定时器、组件状态不进正文（拍平那一刻是什么样就是什么样），交互靠 SMIL 事件基；`useEffect` 里 `setProperty(…, 'important')` 写进 DOM 的样式会在正文里（React 的 style 对象写 `!important` 会被静默丢弃）。**等到位（2026-12-08 站长定）**：effect 里发起的加载类异步都等——拍的时候临时接管加载入口记账（给图片设 `src`，赋值或 `setAttribute` 都算；`fetch`；XHR），拍完恢复，所以 `getImgSizeByDefault` 那类在 DOM 外读图片尺寸的也等得到，文章不用改；定时器不等；到上限（8 秒）还有加载没完成就报错、不产出
- **转换命令 `pnpm gen:articles [路径片段…]`**（`scripts/build-articles.mjs` + 浏览器侧 `src/dev/articles/convertArticleSources.ts`）：把转换入口连同全部文章源打成一个小产物（复用 `vite.config.ts` 的别名、构建期常量、React 插件；按生产形态编译，文章里的 `import.meta.env.DEV` 为 false；库模式打包不替换 `process.env.NODE_ENV`，脚本里自己写死 production），无头浏览器打开后逐篇 `toStaticArticle`，结果写回各文章目录的 `index.json`（内容没变不落盘）。**转换不拦内容**：不合微信规则的文章 `gen:articles` 照样产出，要到加载器的 `validateWechatArticle` 才报。**没到位是另一回事**：到上限（8 秒）还有图片或请求没完成，这篇文章报错、不产出（`正文没到位：还有 2 张图片、1 个请求没完成`），命令以非零码退出——产物要进仓库，不写半成品。源码 `index.tsx` 与产物 `index.json` 并存，**改了源码就重跑，`index.json` 随源码一起提交**——构建只读 JSON，不在 CI 里转换。文章源清单在 `articleSources.generated.ts`（`pnpm gen:pub` 的第二份产物，gitignore；清单的归一与「取默认导出」在 `articleSourceMap.ts`，转换脚本与透视模式共用），发现规则与加载器同源（各 publisher 的 `articleDir` 下 `index.tsx`，`PUBLISHERS` 过滤与构建一致）。调试留产物：`GEN_ARTICLES_KEEP=1`。实测国庆 0.5s 转完，与整篇人工核对过的那份逐字节相同
- **封面**：`cover = { url, crops? }`，`crops = { picCrop_235_1, picCrop_1_1 }`（2.35:1 与 1:1 两档，[x1,y1,x2,y2] 0–1 相对原图；微信后台叫「图文封面（2.35:1）」900×383 与「图文封面（1:1）」383×383。**两档不另起叫法**——2026-12-07 站长定：比例和尺寸本身就说明了是哪一档，界面上不写「主图 / 次图」，也不写「大图 / 小图」，标签只写用途（文章封面 / 分享卡片与列表）并带上比例与尺寸；注释里提到两档直接写比例。「次条」是一条推送里第 2 篇及以后的位置说法，与封面无关）两张要么都给要么都不给，都不给 = 微信官方居中裁剪；只给一张过不了校验
- **渲染**：`generateArticleRoutes()` 为每篇本地文章生成静态路由 `/view/<publisherId>/<id>`，文章对象挂在路由 `handle.article`（`ArticleRouteHandle`）；中栏 `PreviewArea` 用 `useMatches()` 取到它，`serializeWechatArticleJsx(article.jsx)` 后经 `dangerouslySetInnerHTML` 整段写进 `<article>`——没有包裹层，容器 `innerHTML` 即文章原样（复制 / 发送 / 取图都读这个容器）。预渲染只产出外框 + 加载占位（`ArticleViewer` 是懒加载，服务端不等 chunk），正文在浏览器里挂载后才有——与改造前一致
- **命名空间在序列化结果里不可见**：渲染正文时 `svg` 自身进 SVG 命名空间、`foreignObject` 自身留在 SVG 只把子节点切回 HTML、其余随父。建错了序列化出来字节完全相同（`<foreignObject>`），症状是整块 0×0——验证只能看渲染结果（几何 / 像素），逐字节比对发现不了
- glob 分支经生成文件（见下节）配合 `__PUB_<NAME>__` 构建期常量做选择性构建（未启用 publisher 的分支被 tree-shake）
- `src/dev/plugins/pluginsLoader.tsx` —— 本地插件的加载器：三个通配 glob 发现 `plugins/<id>/` 下的 `plugin.config.ts`（登记）、`index.tsx`（这一页）、`icon.tsx`（可省），登记成首页卡片、导航「插件」分组里的一条、路由 `plugins/<id>`（懒加载写法与其他功能页相同）。登记不合格的（清单没有默认导出、缺 `id`、`id` 与目录名不一致、缺 `name`、找不到 `index.tsx`）报一行并跳过，不让壳子跟着起不来。通配路径里不含插件名字，所以前端不需要生成的分支文件。**旧的「publisher 专属工具」**（`publisher.config.ts` 的 `tools` 字段、`tools/<toolId>/`、`toolIcon.tsx`）与读它的加载器已于 2026-12-08 删除，不留兼容、旧地址 `tools/<publisherId>/<toolId>` 不跳转：要一页自己的界面就做成插件（协议见 `devDocs/PLUGIN_SPEC.md`）

### Publisher 选择性构建（expubgo 特有）

```
PUBLISHERS=<p1>,<p2>       逗号分隔目录名；不传 = 全部启用
PUBLISHERS_MODE=include|exclude
```

**内容源有两个根**（2026-12-08 起）：`publishers/<name>/`，以及 `plugins/<id>/` 下放了 `publisher.config.ts` 的目录（插件顺带是内容源）。`publishers/` 是纯内容根——非隐藏子目录必须带 `publisher.config.ts`，缺了直接报错；`plugins/` 下没带它的只是一个插件，不算内容源。两个根下同名直接报错。

- **扫描规则只写一处**：`scripts/content-sources.cjs`（内容源名单、插件清单、别名、冲突检查），`generate-publisher-branches.cjs` 与 `sync-publisher-tsconfig.cjs` 共用；`vite.config.ts` 自带同一份的 TS 写法（它归 `tsconfig.node.json` 单独检查，不引脚本），改规则要两边一起改
- **别名两处来源、两处都可省**：内容配置 `publisher.config.ts` 与插件清单 `plugin.config.ts` 里的 `alias` 对象（`{ "@别名": "./相对路径" }`，键值两侧的引号单双都认，路径以配置所在目录为基准），生成 @短路径 别名。同一个别名只在一处声明；具体别名在各私有配置中，公共代码不含目录名。`vite.config.ts` 的 `generateContentAliases()` 与 sync 脚本的 `collectAliases` 各读一遍，两种冲突都直接报错：与静态别名重复、被另一份配置先用
- `scripts/sync-publisher-tsconfig.cjs` 把同一份别名同步进 `tsconfig.publisher.json`（插件别名并进这个文件，不另起）；`tsconfig.app.json` **extends** 该文件，三处别名因此保持一致。新增静态别名要同时改 vite.config 和 sync 脚本的 STATIC_PATHS。
- **公共代码零目录名（隐私约定）**：`vite.config.ts` 的 `ALL_PUBLISHERS` 由扫描两个根动态得出；按名字拆分的 `import.meta.glob` 分支（含 `__PUB_<NAME>__` 守卫）全部在 **生成文件** `src/dev/articles/publisherBranches.generated.tsx`（gitignore，由 `pnpm gen:pub` / 构建链现场生成，没有内容源时生成空对象版本）。`articlesLoader` / `SideList` / `PublisherAccountManager` 只 import 生成文件的导出。本地插件那一页不经过生成文件——加载器用通配 glob 发现。**任何公共文件都不得出现 publisher 或插件的真实目录名**（文档示例用 `<name>`、`@demo` 占位）。
- 新增内容源的完整流程：建 `publishers/<name>/` 目录 + `publisher.config.ts`，然后跑 `pnpm sync:paths && pnpm gen:pub`（dev/build 链会自动跑）——无需改任何公共代码。
- 新增本地插件的完整流程（协议见 `devDocs/PLUGIN_SPEC.md`）：建 `plugins/<id>/` 目录 + `plugin.config.ts`（`id` 必须等于目录名、`name` 必填）+ `index.tsx`（那一页的默认导出），卡片、导航、路由 `/plugins/<id>` 自动出来，**不需要生成任何文件**；图标可选（`icon.tsx`，default 导出 ReactNode）。插件是开发服务启动（或构建）时扫进去、带着一起打包的，**不做热插拔**（站长 2026-12-08：「不用那么精确，不需要支持热插拔。就是可以带着这个东西一起打包罢了」）：加了、删了插件目录或改了清单后重启开发服务，启动与构建链会自动重跑两个脚本。插件目录下的代码不在壳子的 typecheck 范围（`tsconfig.app.json` 只 include `src`，与从前的 publisher 工具一样），能不能编过靠开发服务与构建说话
- **改壳子里可能被插件用到的接口时，连本地的私有目录一起搜**：`plugins/`、`publishers/` 不入库，`git grep` 搜不到它们的调用处。2026-12-06 预览 store 去掉一个 set 方法时，一个插件页面的调用没跟着改，那一页打不开了两天没人发现（2026-12-08 做插件改造的实物验证时才查出来，已在插件里对齐现在的写法）

### 桌面版（Tauri）与双构建隔离

仓库根是桌面工程，网页内容全在 `webview/`。同一份网页代码出两种产物：**纯 Web 包**（四镜像部署，不含任何桌面专属代码）与**桌面包**（`src-tauri/` 壳 + 嵌入的 `webview/dist-desktop`）。

| 目标 | 命令 | 做了什么 |
|---|---|---|
| Web | `pnpm dev` / `pnpm build` / 四镜像 / `pkg` | 根原样转发到 webview，行为与产物目录不变 |
| 桌面开发 | `pnpm tauri dev` | 跑 `pnpm -C webview dev:desktop`（Vite 带 `DESKTOP=true`），6768 起来后打开桌面窗口；同一个 6768 用浏览器也能开 |
| 桌面出包 | `pnpm tauri build` | 跑 `pnpm -C webview build:desktop`（`DESKTOP=true`，产物 `dist-desktop/`，**不走预渲染**），再编译 Rust，产物在 `src-tauri/target/release/bundle/` |

**按主题的细则在 `devDocs/agents/`**（索引只指路，不复述正文；动哪一块，先读对应的那一份）：

| 要动什么 | 先读 |
|---|---|
| `src-tauri/` 壳：窗口外观与自绘窗口控制、滚动条、应用图标、启动底色、打包版行为与取证、开发窗口里埋探针 | `devDocs/agents/desktop-shell.md` |
| `src/dev/wechatApi/`（微信接口通道）与草稿的写入模型 | `devDocs/agents/wechat-api.md` |
| 草稿箱页 `apps/WechatDraft` | `devDocs/agents/wechat-draft.md` |
| 素材库页 `apps/WechatMaterial` 与素材库选择器 | `devDocs/agents/wechat-material.md` |
| 封面制作页 `apps/WechatCoverMaker` | `devDocs/agents/wechat-cover-maker.md` |

**隔离靠三层，缺一不可**：

1. **构建期常量 `__DESKTOP__`**：`vite.config.ts` 按 `DESKTOP=true` 注入，纯 Web 构建恒为 `false`，桌面分支随构建裁掉（机制同 `__PUB_<NAME>__`）。**`vite.prerender.config.ts` 必须同步定义成 `'false'`**——应用模块在顶层读它，不定义则预渲染的 Node 端抛 ReferenceError。
2. **接缝唯一**：应用代码只 `import { IS_DESKTOP, isDesktopRuntime, loadDesktopRuntime } from '@dev/desktop'`（`src/dev/desktop/index.ts`）。真正触碰桌面 API 的代码只放 `src/dev/desktop/` 其余文件（`runtime.ts` 或更深），且只能经 `loadDesktopRuntime()` 动态引入。ESLint `no-restricted-imports` 禁止应用代码引入 `@tauri-apps/*`（含子路径）或深入桌面目录。
3. **纯净闸门 `webPurityGate`**（`vite.config.ts`，非桌面构建启用）：`generateBundle` 里检查产物模块图，出现 `src/dev/desktop/` 的非接缝文件或 `@tauri-apps/` 模块即构建失败。「纯 Web 包零桌面代码」是被检查的不变量，不靠「打包器应该会裁掉」——实测去掉接缝守卫后构建立即失败并列出泄漏模块。

**怎么用**：

- 桌面专属入口（按钮 / 菜单项 / 路由）：`IS_DESKTOP && …` 守卫。体积大的桌面页面用懒加载路由，动态引入放在守卫后，纯 Web 构建不产出该分块。
- web 专属、桌面不该出现的入口：`!IS_DESKTOP && …` 反向守卫（例：ActionPanel 的「发送至插件」——桌面壳里没有浏览器扩展）。
- `IS_DESKTOP` 为真不代表在桌面壳里：`pnpm tauri dev` 的 6768 也会被普通浏览器打开，那里没有桌面运行时。调桌面 API 前用 `isDesktopRuntime()` 判定。
- 新增桌面能力：`src-tauri/src/lib.rs` 注册插件 / 命令 → `src-tauri/capabilities/default.json` 逐项放行权限 → `runtime.ts` 包装 → 应用经接缝调用。Tauri 的 JS 包装在 webview（`@tauri-apps/api` + 按需的 `@tauri-apps/plugin-*`），只会进桌面包。
- 必须早于一切渲染的桌面声明（例：整页请求不带 Referer）写在 `main.tsx` 的 `isDesktopRuntime()` 分支里同步执行，不要放进 `runtime.ts`——它是动态引入的，晚于首帧。纯 Web 构建里这个分支随 `IS_DESKTOP` 裁掉，改完用 `grep -r <专属标记> webview/dist` 复核确实没留痕迹。
- 能不进 Rust 就不进：壳子代码每改一次，开发模式都要等重编；窗口还得改成手动创建才能挂初始化脚本。声明类、配置类的桌面行为优先放 `main.tsx` 的桌面分支或 `src-tauri/Info.plist`，改完在 `pnpm tauri dev` 里即时生效。注意出包例外不了：网页产物嵌在二进制里，`pnpm tauri build` 只要网页内容变了，主程序就要重编一遍（Release 约 2 分钟，机器负载高时更久）。

**现状**：Tauri 2.13，应用标识 `top.guohub.expubgo`，窗口默认 1440×900（三栏布局需要 ≥1340）。只做了 macOS 本机出包；未做签名 / 公证 / 自动更新 / 桌面出包 CI。已接的桌面行为：外链交给系统浏览器（`tauri-plugin-opener`；应用里的 `target="_blank"` 与 `window.open` 都由 `runtime.ts` 接管）、**跨域请求走 Rust 侧**（`tauri-plugin-http`；微信配置页验证凭据与草稿箱读写用，放行范围 `https://api.weixin.qq.com/*` 与图床 `https://mmbiz.qpic.cn/*`（图床那条给封面制作取微信图的字节用）；应用侧经接缝 `fetchHttpTextDesktop`（取文本）/ `fetchHttpBytesDesktop`（取二进制，素材图片）/ `fetchHttpFormDesktop`（表单上传）调用——微信接口不允许网页跨域直连，浏览器里的 fetch 会被 CORS 拦死）、**无边框外观**（系统标题栏融入窗口、红绿灯由 Rust 侧藏掉、导航栏行末是自绘窗口控制条，见下文）、**关窗只隐藏 + 点程序坞图标恢复**（`lib.rs` 拦 `CloseRequested` 调 `prevent_close` 后 `hide()`，`RunEvent::Reopen` 且无可见窗口时 `unminimize` + `show` + `set_focus`；退出走 Cmd+Q）。最后这条不能省：桌面框架在 macOS 上默认关窗后进程留在程序坞，却不处理程序坞图标的重开事件，不拦的话窗口关了就找不回来。**保存文件与写系统剪贴板（2026-12-08，封面制作用；站长：「桌面版肯定换成 rust 插件，这样能力更强」）**：`tauri-plugin-dialog`（`save` 弹系统「存储为」）、`tauri-plugin-fs`（`writeFile`）、`tauri-plugin-clipboard-manager`（`writeImage`，给的是 PNG 字节；解码靠壳子给 `tauri` 开的 `image-png` 特性，不开要到运行时才报「expected RGBA image data, found raw bytes」）。权限只要三条：`dialog:allow-save`、`fs:allow-write-file`、`clipboard-manager:allow-write-image`——对话框选中的路径由对话框插件自己加进文件插件的作用域，不必预先写死目录。应用侧经接缝 `saveFileDesktop` / `copyImageDesktop` 调用：没有桌面运行时（纯 Web 构建、或桌面版的页面开在普通浏览器里）返回 null，调用方退回浏览器下载与浏览器剪贴板。**本机的 cargo 是 huacnlee 分支版（2026-12-08 应站长要求装）**：`~/.cargo/bin/cargo` 是 `cargo 1.102.0 (huacnlee/cargo 0.103.0-2)`，依赖编进 `~/.cargo/targets/shared-deps/` 跨项目复用（桌面壳整编 2 分 13 秒一次性，之后只重编应用本身、改一行 7.6 秒）；`--target-dir` 一类配置被它忽略；带 launchd 守护（rustup 把官方 cargo 装回去会被换回来）、关了 rustup 自更新；官方代理留在 `~/.cargo/bin/cargo.rustup`，还原跑安装脚本的 `--uninstall`。

**微信图床图片（桌面版自带，不靠扩展）**：图床按 Referer 白名单放行——带非微信来源只给 140×140 占位图，空来源给真图。桌面壳里没有浏览器扩展去补请求头，系统网页视图也不给拦截 https 请求的接口，所以走「不带来源」这条路。靠两处配置成立，网页内容零改动（文章里的图片地址不动）：

1. `webview/src/dev/main.tsx` 在渲染前同步插入 `<meta name="referrer" content="no-referrer">`（带 `data-expubgo="referrer-policy-desktop"` 标记），整页请求不带 Referer。
2. `src-tauri/Info.plist` 声明 `NSAllowsArbitraryLoadsInWebContent`：打包后的 `.app` 默认只允许网页内容走 https，不加这一项，文章里的 `http://` 微信图会直接加载失败（0×0）。它只放开网页视图发出的请求，应用自身的连接不受影响。

实测（2026-12-06）：修复前文章 6 张图有 3 张占位图，另 3 张靠源码里逐张写的 `referrerpolicy` 属性；修复后开发模式与打包版都是 6 张真图，打包版里 http 的局域网源也能拉取。初始化脚本在 Rust 里同样能做（`WebviewWindowBuilder::initialization_script`，窗口须 `create: false` 改手动创建），效果相同，但每改一次都要重编 Rust，所以放网页侧。**不要**改写图片地址或做中间人代理（破坏预览页纯度）。局限：依赖图床「空来源放行」的现状，哪天它改了规则，壳里没有浏览器扩展那种补真 Referer 的手段。

**系统网页视图没有触摸事件构造器（2026-12-07 实测）**：桌面壳里 `TouchEvent` 未定义（`new TouchEvent` 报 `Can't find variable: TouchEvent`），`Touch` 同样拿不到。要合成触摸事件的地方（SVG 交互文章的鼠标→触摸桥）不能只靠「先试 Touch 再退 TouchEvent」——两层都会抛，监听器当场中断、一次都派发不出去。SMIL 的事件基按事件名监听、不认事件类，兜底是派发同名的普通事件（`new Event('touchend', { bubbles: true })`）。浏览器里两个构造器都在，走原路。

**路线图**（每族开工前先与站长定细节，不在本次范围）：本地文件直连（读写 / 监听 publishers 文章源）、系统能力（富文本剪贴板走官方插件的 `writeHtml`、窗口状态等）、替代浏览器插件的发送通道（内嵌编辑器 / 本地桥接服务 / 仅剪贴板，待选型）。

### 网络连接制度（内容源协议 —— 已实施）

> 与插件制度**并行**而非替代。三条数据通道均已落地，字段契约以载荷形态陈述（不绑定上游实现）。

**核心**：壳子与内容彻底分离。expubgo 公开部署后是**纯引擎壳子**——部署的是渲染能力而非内容，部署后终身无需为内容重新构建；任何人在部署后的网页上配置自己的内容源，即可让它渲染自己的内容（数据留在各自本地，不进壳子仓库/服务器）。内容在源端更新，壳子刷新即得。

**三层内容通道**：

1. **内置内容**（`src/books/`、`src/dev/articles/examples/`）——公开示例，随壳子构建（示例文章现为冻结态，见「文章系统」）
2. **内容插件制度**（`publishers/`，以及 `plugins/` 下带了 `publisher.config.ts` 的目录，本地）——本地开发/私用模式照旧，文章对象文件编译进本地构建
3. **网络制度**（运行时）——壳子动态接收任意 HTTP 内容源，拉取文章对象后自己渲染

**文章对象与清单契约（实现无关）**——壳子只认形状，不关心上游是 JSX / MDX / 手写常量：

- **文章对象** = 描述信息（`id` / `title` / `stamp` 必填字符串；`subtitle?` / `author?` / `tag?` / `category?` / `cover?`）+ `jsx` 正文（元素节点 `{ tag, attrs?, children? }`，文本是裸字符串，属性与 style 按落盘写法原样）。单一事实源 = tool 的 `I_WechatArticle`；校验 `validateWechatArticle` 同时是安全边界——禁 script / style / iframe 等元素、`on*` 属性、脚本地址（形状归协议 `parseStaticHtml`，内容规则在微信那一层）
- **cover**：`{ url }` 或 `{ url, crops }`——crops 键对齐微信 `picCrop_235_1`/`picCrop_1_1`（[x1,y1,x2,y2] 0–1 相对原图），两张要么都给要么都不给，缺 = 官方居中
- **manifest**：源根 `manifest.json`，schema 的单一事实源 = tool 的 `manifest.ts`（`I_NetworkManifest`，本仓不存副本）；文章条目用 `file` 指向文章对象 JSON（相对源根），stamp 精确到秒。清单只带列表级描述，正文打开时才拉
- **发送至插件的封面契约**：`pendingInject.cover = { oriImgUrl, picCrop_235_1?, picCrop_1_1? }`——oriImgUrl 必须 mmbiz 域（发送侧校验），crops 条件携带（缺则不发）。单一事实源 = tool 的 `I_InjectCover`（插件仓 `lib/messages.ts` 只 re-export，不手抄），四种组合（双缺/只大图/只小图/双全）插件各有消化路径

**渲染方式（没有 iframe）**：网络文章由 `/view/:netPublisher/:netArticle` 参数路由的 loader（`apps/ArticleViewer/routes.tsx` 的 `networkArticleLoader`）按清单 `file` 拉取文章对象（`fetchWechatArticle`，带校验），中栏与本地文章同一条渲染路径。地址查不到任何登记文章 → 该路由自带的「暂无文章」占位页；查得到但拉取 / 校验失败 → 中栏显示失败原因。刷新直达时清单缓存是空的，loader 先 `ensureNetworkManifests()` 把已存源的清单接上再解析。

**与插件的协议**（postMessage，origin 校验插件侧；`PROTOCOL_VERSION`（当前 v4）与载荷类型以 `@guohub8080/expub-tool/protocol` 为准）：

| 消息 | 方向 | 用途 |
|---|---|---|
| `expub-plugin-hello` → `-ack` | 壳↔插件 content script | 插件存在探测（ack 带 protocolVersion/extVersion，与数据通道解耦） |
| `expub-plugin-inject` → `-ack` | 壳↔插件 | 发送文章载荷（title/subtitle/html/articleId/timestamp/cover，reqId 配对） |

文章不再跨源渲染，**壳子不再消费 iframe 协议族**（height / meta / get-html / svg-clock / touch-bridge / xray-update / event 信封）：复制、发送、冻结时间线、鼠标桥、图片查看器全部作用在壳子自己画出来的 DOM 上。这些消息的定义暂留 tool 的协议层（`mountExPubSource` 等）未删，壳子已无引用，清理另行安排。xray 调参走「透视模式临时渲染源码」：文章对象是静态快照（没有 `useXRay` 播种），开启透视后 `PreviewArea` 经 `liveArticleSource.ts`（仅 `import.meta.env.DEV`，清单动态引入、生产构建不进包）取同目录的 JSX 源挂到中栏，关闭回到静态成品；调整不落盘，面板「复制全部调整信息」后贴回源码再跑 `pnpm gen:articles`。网络文章没有源码，仍是静态成品（XRay 区标明中栏当前来源）。

**要点**：

- **连接方向**：壳子永远是 HTTP 客户端。`pub:push` 打开 `壳子地址/settings?source=<源地址>` 自动连接——一键直连收在设置页的「网页连接」分区（`NetworkSourcesSettings` 读到 `source` 参数就填入并连接一次，随后把参数从网址去掉，刷新不会重连），没有独立的 connect 页
- **产物形态**：文章对象 JSON（`jsx` 里的 style 即微信最终形态）。**不做**浏览器端编译/远程 ESM——用户端自己决定怎么写怎么转换，壳子零上游知识
- **CORS**：吃跨域的只有两处 fetch（manifest 与文章 JSON）。GitHub Pages 对静态资源统一带 `Access-Control-Allow-Origin: *`（文章 JSON 实测），可直接当源的宿主
- **工具页走本地插件**（`plugins/<id>/`，见 `devDocs/PLUGIN_SPEC.md`），网络制度只覆盖文章
- **浏览器约束**：本机源用 `localhost`/`127.0.0.1`；本地源 server 带 `Access-Control-Allow-Origin: *` + `Access-Control-Allow-Private-Network: true`
- **源配置存储**：localStorage（atomWithStorage），互不可见
- **源侧模板仓库**：原 `pub:serve` 产出的是完整 HTML + postMessage 上报，需改为产出文章对象 JSON（浏览器内跑 `toStaticArticle` 再静态托管）；现状待改

### 状态管理：统一 Jotai（禁止 Zustand）

状态库统一使用 **Jotai** —— 所有新增状态都用 Jotai atom（atom 放在拥有它的功能模块旁）。`immer` 可用于不可变更新。

- 持久化用 `atomWithStorage`，**一个字段一个 key**（如 `global-settings.theme`）。
- 非 React 调用点（loader、api 拦截器）用 `getDefaultStore()` 的 get/set，或模块导出的兼容对象（见 `globalSettingsStore.getState()` 模式）。
- 兼容旧调用方的 store（useGlobalSettings、useColorControl、useArticleViewerStore 等）以「atom 为状态本体 + 薄 hook 暴露旧 API」的方式存在；**不要再新增 Zustand store**（依赖已移除）。
- `src/dev/utils/migrateZustandStorage.ts`：一次性把旧 Zustand persist 单 key 迁到 Jotai 多 key，在 main.tsx 顶部调用。新增曾用 zustand 的历史 key 迁移时在这里补条目。

### UI 栈

- **Tailwind CSS v4** + **shadcn/ui**（new-york 风格）+ **Base UI (`@base-ui/react`)** 原语
- **Lucide React** 图标；`cn()` 在 `@shadcn/lib/utils`（clsx + tailwind-merge）
- shadcn 组件：`src/dev/shadcn/components/ui/`；MDX 样式化组件：`src/dev/components/mdx/`
- shadcn 配置在 `components.json`（别名指向 `@/dev/shadcn/...`）
- **按 shadcn 官方技能的规矩组合（2026-12-08 站长：「你看看有没有 shadcn 设计的 skill」；技能文档 ui.shadcn.com/docs/skills，源码在 shadcn-ui/ui 仓的 `skills/shadcn`）**：卡片配齐 `CardHeader`（`CardTitle` / `CardDescription` / `CardAction`）+ `CardContent` + `CardFooter`；分段用 `Separator`，比例 / 状态用 `Badge`，空状态用 `Empty`（`empty.tsx` 是照官方 new-york-v4 源码加的，只改引入路径）；间距用 `flex` + `gap-*`，尺寸用 `size-*`；颜色只用语义色，不手写 `dark:` 覆盖
- **界面组件尽量 `select-none`（2026-12-08 站长定：「你尽量让组件都是select none」）**：点了就动作的界面文字不该被顺手选中（连点、拖动时高亮一片）。两层：①全局——`src/dev/styles/global.css` 的 base 层给 `button`、`[role="button"]`、`[role="tab"]`、`[role="menuitem"]`、`[role="option"]`、`[role="switch"]`、`[role="checkbox"]`、`[role="radio"]`、`summary` 等控件角色统一加了不可选中，全应用生效；②组件——不是控件角色的说明文字、徽章、状态句、缩略图区、分页器，由组件自己加 `select-none`（封面弹窗一片与草稿箱右栏的共用小零件已加：`CoverConfigDialog` 的标题与底部按钮条、`CoverSourceRow`、`CoverCropEditor` 的抬头与坐标说明、`CoverPickerDialog` 的来源行、`MaterialImagePicker` 的状态句与缩略图区、shadcn `Pagination` 的页码与省略号、`PanelSection` 的状态徽章、`Field` 的标签行、`DirtyBar` 的说明、编排稿的篇目行、`MaterialPager` 的按钮组）。**输入框不受影响**：祖先不可选中时，输入框里的字照样能全选、拖选、双击选词（2026-12-08 在 Chromium 与 WebKit 各实测一次），所以组件根上整块加也行；**例外只有要复制的正文**（文章内容、代码、报错原文、可复制块）——别包进不可选中的范围，必要时用 `select-text` 还原
- **搜索框要有底（2026-12-08 站长问「搜索全部素材名称为什么是透明的」，随后「要动」）**：共用的 `Input` 浅色模式下是透明底（`bg-transparent`，只在深色模式填 `dark:bg-input/30`），直接摆在页面底上时只看得见一圈细边。全应用五处搜索框（素材库页、草稿箱左栏、选本地文章弹窗、文章搜索弹窗、素材库选择器弹窗）统一在调用处补 `border-border/70 bg-background`，与素材库页同一行的翻页按钮同一种质感；深色模式不受影响（`dark:bg-input/30` 照旧）。摆在白底卡片 / 弹窗里的几处浅色模式下看着与从前一样，补底是为了换一个底色时不再变透明。表单里的普通输入框不动

### 样式架构（五层规范，新组件强制遵循）

| 层 | 工具 | 用途 |
|---|---|---|
| ① 设计 Token | CSS Variables（`@theme` + themes.css） | 颜色、字号、圆角、间距等全局标量 |
| ② 静态 UI | Tailwind | 布局、排版、断点、hover、离散状态 |
| ③ 实时动态标量 | React inline style 写 CSS 变量 | 坐标、缩放、透明度、进度等高频值 |
| ④ 动画/手势 | Motion for React | spring、drag、layout 过渡、enter/exit |
| ⑤ 复杂 CSS/SVG | CSS Modules / @emotion | keyframes、深层 selector、3D |

**Emotion 定位**：存量兼容层（pubComponents 大量使用 css prop），新代码不作为默认。**核心规则**：JS 计算数值 → 写入 CSS 变量 → CSS/Tailwind 消费变量；不要把高频变化的数值传给 Emotion 插值。

**CSS 变量命名**：全局 token 用 `--color-* / --radius-* / --font-*`（定义在 :root / [data-theme]）；组件动态变量一律带组件名前缀，定义在需要的最小 DOM 子树上。

### 主题系统

主题通过 `<html>` 上的 `data-theme` 属性设置（**不是** class）。支持 light、dark、system 等。CSS 变量使用 **oklch** 色彩空间。Google 色板在 `@assets/colors/googleColors`。

### 字体系统（免流量懒加载）

字体资产**不在本仓库**，由外部字体仓库经多 CDN 分发（源清单、缓存语义与更新流程见 `webfontLoader.ts` 顶部注释）。**不要把字体文件提交进本仓库**。

- **加载架构**：核心模块 `src/dev/store/useGlobalSettings/webfontLoader.ts`。默认**纯系统字体栈、零字体流量**；只有启用了某个 web 字体才按族懒注入该族 CSS（`font-display: swap` 渐进增强）。
- **五层 CDN 延迟赛马**：assets.guohub.top/font（R2 自有域名；桶同时绑的 font.guohub.top 已解绑——其 CDN 曾缓存无 CORS 头的旧响应）→ guohub-fonts.pages.dev → guohub8080.github.io/guohub-fonts → jsDelivr 主域 → fastly（兜底）；首选 800ms 内成功则其余源零请求，全败回落系统栈。
- **新增字体族**：字体产物在外部字体仓库就绪后，本仓库 `webfontLoader.ts` 的 WEBFONT_REGISTRY 加一行 + `webfontCatalog.ts` 补目录条目（key 必须与 CSS `font-family` 名一致）。
- 字体目录数据（`webfontCatalog.ts`）驱动 Settings 页的 `FontSelect` 分组下拉；站长默认字体在 `defaultValues.ts` 配置。

### 路径别名

在 `vite.config.ts`、`scripts/sync-publisher-tsconfig.cjs`（STATIC_PATHS → tsconfig.publisher.json）两处配置一致 —— 新增别名时两处都要同步。`tsconfig.app.json` extends `tsconfig.publisher.json` 自动继承。

主要别名：`@` → `src/`，`@dev`、`@apps`、`@comps`、`@assets`、`@utils`、`@api`、`@styles`、`@shadcn`、`@books`、`@mdx`、`@pub-html`、`@sns`、`@pub-utils`、`@svg-anim`、`@book-svg-tool`、`@book-comps`、`@articles`、`@publishers`，以及各内容源与本地插件在私有配置里声明的动态别名（扫描得出，不用手加）。可解析扩展名 `[".ts", ".tsx", ".js", ".jsx", ".mdx", ".md"]`。

## 规范

### 类型与空值判断：统一用 es-toolkit（禁止 lodash）

**所有源码一律用 [es-toolkit](https://es-toolkit.slash.me/)，禁止 lodash**（依赖已移除）。

- **isXxx 谓词**统一从 `es-toolkit/predicate` 导入（isNil、isNotNil、isUndefined、isString、isNumber、isFunction、isDate、isPlainObject 等）
- **禁止手写 typeof/全等判型判空**：`typeof x === 'string'` → `isString(x)`、`typeof x === 'number'` → `isNumber(x)`、`x === void 0` / `x === undefined` 判空 → `isNil(x)`（同时覆盖 null，patch 场景语义更安全）——新代码出现手写 typeof 判型即违规（实测反复违犯，写代码前先想 es-toolkit）
- **仅 predicate 没有的**才用 `/compat`：`defaultTo`、`isArray`、`isEmpty`、`isInteger`、`isObject`，以及 lodash 兼容函数 `range/max/round/random/chunk`
- 一个文件同时用到两类时分两行写（predicate 一行、compat 一行）
- 非空判断用 `isNotNil`（类型守卫），判断为空仍用 `isNil`
- 空值默认用 `defaultTo(x, fallback)`，禁止 `??`
- 主动赋空值用 `void 0`，禁止直接写 `undefined`（注意区分：**赋**空值用 void 0，**判**空值用 isNil）
- **范围含测试与脚本**（2026-12-07 站长指出）：冒烟脚本、假后端、临时脚本一律照此——不因为是测试代码就手写 `typeof` 判型或拿 `||` 兜底；仓库外的脚本从工程装好的 es-toolkit 取，接法见草稿箱一节的冒烟说明

### 路径导入规范

- **禁止超过两层的相对路径**（`../../../`）；必须用路径别名
- 同目录/相邻目录允许 `./Component`、`../Component`

### 其他

- **语言**：UI 文案、内容和大部分注释都是**中文**。
- **布尔量以 `is` 开头**（2026-12-06 站长定）：布尔变量、布尔状态字段、返回布尔的函数一律 `isXxx`（如 `isVisible`、`isSvgMouseBridge`），对应的 setter 写 `setIsXxx`。**改名方式是纯加前缀、不改词序**：带动词的照加（`hasAlpha → isHasAlpha`、`enableAlpha → isEnableAlpha`），`shouldXxx → isShouldXxx`。`webview/src/dev` 下的应用代码已于 2026-12-06 全量改完（`3734f57`、`990a4e6`），新写的直接照此命名。**下列保持原名，不要"顺手改正"**：
  - **落盘对象的字段**——它们是本地存储的形状，改名等于重置用户已存的设置（`ColorControlState.enableAlpha`、`SvgConverterSettings` 的各开关字段、`PropDetailConfig.required`）；本地存储键同理不动
  - **描述外部数据的字段**——协议线格式、第三方回执里的名字（如插件回执的 `ok`）
  - **别人的属性名**——组件库与浏览器 API 的 prop（`checked`、`open`、`readOnly`、`aria-invalid`、`firesTouchEvents`）
  - **构建常量**（`__PUB_*__`、`__SINGLE_FILE__`）、通用逻辑函数（`and` / `or`）、单字母参数
- **Web 部分是纯浏览器应用**，按 Web 标准开发，注意移动端浏览器兼容；桌面专属能力只经 `@dev/desktop` 接缝进入（见「桌面版（Tauri）与双构建隔离」），纯 Web 构建里不得出现任何桌面代码。

## 微信公众号兼容（expubgo 核心领域）

### HTML/CSS 白名单限制

微信会**过滤删除**：所有 `position`（relative/absolute/fixed/sticky）、`calc()`、部分伪元素。支持：flex 布局全套、盒模型、颜色背景、文字属性、`aspect-ratio`、`object-fit`、`opacity`、`background-image`。

**替代方案**：元素叠加用**负 margin**（logo 容器占固定高度 + 内容 `marginTop: -高度` 向上偏移）；定位用 flex；calc 用百分比。

### 第三方 HTML → React 组件转换规范

- 语义化标签替换：`<div>` → `<section>`；`<a>`/`<button>` → `<section>`/`<span>`（去交互），语义属性（data-testid 等）提取到注释，保留 aria-label
- 样式合并：按类顺序合并 CSS 类，内联样式最后覆盖，全部转 `CSSProperties` 对象
- 颜色/单位保持原始格式（rgb/十六进制/hsl 原样）；数字无单位、字符串带单位
- SVG 图标直接内联固定尺寸
- 组件文件结构：组件代码在前，`==== Styles ====` 分隔注释后集中放样式对象；相似样式用展开运算符继承
- 转换后的参考文件命名 `参考.tsx`，放在原始 `参考.md` 同目录

### SVG 白名单

微信公众号 SVG 属性有严格白名单（《中华人民共和国融媒体SVG交互设计技术规范》，参考 fudan.design/svg.html）。白名单数据在 `src/dev/pubUtils/genSvgKeySplines/svgAttrWhiteList.ts`。

### 预览页纯度原则（强制）

**预览页面必须原样呈现文章内容（尤其 mmbiz 原始直链）。** 用户的「复制」按钮逻辑 = 页面有什么就复制什么，直接粘贴进微信编辑器发布：

- **禁止**用 vite transform、运行时 replace 等任何方式改写页面里的资源 URL——页面被改写 = 复制产物被污染 = 发布废品（曾因此导致粘贴微信后整篇空白）
- 图片预览问题的解决层在 **vite server**（`/api/wechat-img` 代理，转发时补 Referer）；且 mmbiz 页面内直载大多可行，只有部分账号桶的图校验 Referer
- 复制到微信前的唯一合法变换 = **无变换**

**dev 预览的防盗链修复（现行方案）**：`public/sw-mmbiz.js` Service Worker（由 `src/dev/main.tsx` 仅在 `import.meta.env.DEV` 注册）在网络层把页面发出的 `mmbiz.qpic.cn` 请求透明转发到 `/api/wechat-img` 代理（vite 代理补微信 Referer）。页面 DOM 的链接不动，复制产物保持原样；真图/占位判别不能只看 `onload`（防盗链占位图也是 200，~2KB JPEG），要比对字节数或 PNG magic。

**适用范围（站长定规）**：上述 SW/代理方案只服务文章预览。**微信封面制作（WechatCoverMaker）不走 `/api/wechat-img` 代理与 SW 转发**——工具内 mmbiz 图的加载/预览全部由浏览器插件完成，壳子零代理依赖，勿给封面工具接代理通道。本地上传/拖拽同为纯浏览器能力（File API + objectURL），**无服务器参与**。桌面版取微信图的字节走 http 通道（Rust 侧发出，2026-12-08）；纯浏览器里读不到微信图像素，只能预览。

## 安全区

整个 UI 围绕安全区构建。`index.html` 的 viewport meta 保留 `viewport-fit=cover` 兼容 PWA/全屏，同时顶部安全区统一走套件 `--expub-safe-area-top` 变量（`auto` 策略下普通浏览器网页自动为 `0px`，仅 `standalone`/`fullscreen` 启用系统 `env(safe-area-inset-top)`，设置页亦支持 `system` 与 `custom` 0–120px 手动像素）；`<main>` 吸收 bottom/left/right。新增全屏/fixed/sticky 表面时先拿安全区对照检查。

## 工作流

### 提交与推送纪律

- **每次对话或任务结束后 commit 当前未提交的改动，但显式 add——禁止 `git add -A`、`git add .`、`git add -u`、`git commit -a`**（2026-12-11 用户裁决，接入 exdevai 起生效：当初用 `-A` 只是为了防遗漏，防遗漏改由提交后的检查承担）。做法：
  1. 提交前 `git status --short` 看清全部改动，按关注点分组（一个关注点一个提交），逐组 `git add <目录或文件>`；
  2. 提交前 `git diff --cached --stat` 核对暂存集与意图一致；
  3. 提交后 `git status --porcelain` 不为空就逐条处理：属于本次任务的补 add 再提交；不该提交的（用户正在改的文件、写锁外的改动、没定稿的东西，如本地联调用的 `link:` 覆盖）如实汇报，**不要塞进别的提交**；
  4. 有 `IN_PROGRESS` 工单时先 `exdevai scope`：写锁外的改动不要 add（pre-commit 钩子会拦越界的暂存）。
- 提交信息遵循 **Conventional Commits**（如 `feat(...)`、`refactor(...)`），中文，正文写清动机与验证结果。
- **只 commit、不 push**：绝对禁止 `git push`（除非用户当次明确授权）。pre-push 钩子会拦推送，人类推送带 `EXDEVAI_ALLOW_PUSH=1`；AI 不得自行设置该变量，也不得用 `--no-verify` 绕过。

### commit 与检查分开

- **commit 就直接 commit，不做类型检查**：类型检查是专门动作，跑 `pnpm typecheck`（两份配置：应用源码 + Vite 配置文件）；它也是构建链的一环，构建失败即类型不过。
- **不要每次改动后都跑 `pnpm build`**：全量 `pnpm build` 仅在大范围重构、依赖变更、或用户明确要求时才跑。
- **提交时的钩子只跑治理检查**（`exdevai check` 与暂存区写锁校验，不到一秒），不跑 eslint / tsc；lint / tsc 是独立动作（`exdevai verify web` / `verify lint`），推送或发版前自行跑一次。若误留预存 lint error 的旧文件，`pnpm lint` 全量跑时再修。

### exdevai：工单、写锁与临时文件

- 本仓库接入 exdevai（`exdevai.toml`、`handoffs/`），Git Hooks 已激活（`core.hooksPath=.githooks`）：每次提交自动跑 `exdevai check` 与暂存区写锁校验。执行提交的终端要能找到 `exdevai`（装在 `~/go/bin`）。
- 接手任务先 `exdevai handoff status`：有 `IN_PROGRESS` 工单时只改它的 `writable_paths` 之内的文件；新任务先 `exdevai handoff new <id> --write "<glob,...>"` 签发。工单会进公开仓库，不得出现 publisher 或插件的真实目录名。
- 门禁用 `exdevai verify <target>`，目标定义在 `exdevai.toml`：`web`（类型检查）、`lint`、`desktop`（`cargo check`）、`site`（全站构建）、`docs`（`exdevai check`）。
- 临时文件（探针、缓存、日志、临时脚本）放仓库内已忽略的 `dev_temp/`，不写系统临时目录 `/tmp`。
- **根 `AGENTS.md` 有尺寸上限**（`exdevai.toml` 的 `[agents]`）：工具加载本文件时，约 100 KB 之后的内容会被截断、进不了会话（2026-12-11 实测），所以字节上限设在截断线以内。到顶了就把按主题的细则写进 `devDocs/agents/` 对应的那一份，本文件只留指针，不要调大上限。

### 已知坑（实测踩过）

- **corepack shim 残留会自写 `packageManager` 字段**（10-29 实测）：node 升到 26（fnm 接管）后，PATH 里旧 Homebrew node 23 Cellar 的 corepack shim（`/opt/homebrew/Cellar/node/23.11.0/bin/pnpm`）仍打头——它见项目无 `packageManager` 就 auto-pin 写入 `pnpm@12.10.0`，还在 pnpm-lock.yaml 头部插 `packageManagerDependencies` + `@pnpm/exe.*@12.10.0` 平台包块，且 corepack 缓存拉取失败后直接 `Cannot find module .../corepack/v1/pnpm/12.10.0/bin/pnpm.cjs` 崩掉。修法：`git restore package.json pnpm-lock.yaml`（node_modules 的 `.modules.yaml` 记录上次写入者，未变即无需重装）+ 旧 Cellar 里 `corepack disable` + 当前 node `npm i -g pnpm@10.23.0`。症状「pnpm 全线报 MODULE_NOT_FOUND / package.json 冒出 packageManager」先查 `which -a pnpm`。机器上仍残留两个 12.10.0（`/opt/homebrew/bin/pnpm`、`~/Library/pnpm/bin/pnpm`），均被 PATH 更前的 fnm 全局压制，留着无害但别误用。
- **Mimosa hook 会拦截 commit**：高危误报（如构建产物里的模式匹配）或预存问题会阻断提交。工作区根目录的 `.mimosa/`、`.video_agent/` 已 gitignore；被拦时按 hook 提示修复后重试。`git add -A` 不会加它们（已忽略）。
- **根 `tsconfig.json` 是 solution 式空壳**（files:[] + references）：`npx tsc --noEmit`（无 -p）检查不到任何东西；真实验证是 `pnpm typecheck`。构建链曾用裸 `tsc`，因此一直空转（实际检查 0 个文件，类型错误从不拦构建）；2026-11-27 起构建链改跑 `pnpm typecheck`。
- **类型错误基线为 0**（2026-11-27 清零，此前约 133–158 条）：`pnpm typecheck` 必须 0 报错，新增即回归。清零时顺带修掉几处运行时真 bug——SVG 转换器的 `preserveMode` 等 7 个设置字段在 store 里不存在（恒为 undefined，现已在 store 补全并读取时与默认值合并）、浮动预设的参数名不对（`duration` 应为 `durationSeconds`，各预设时长被忽略）、`genAnimateScaleSimple` / `genAnimateSkewXSimple` 引用了不存在的变量（一调即崩）、取色器 `new iro.ColorPicker()` 与库的类型声明不符。项目是 `strict: false`（家族各站一致，空值不查）：`atom<T | null>(null)` 会被 Jotai 的「读取函数」重载接走、atom 被推成只读且拿不到 setter——可空 atom 的初值要走具名常量（见 `apps/WechatMaterial/store/useWechatMaterialStore.ts` 的 `materialCountAtom`），不要写回字面量 `null`。
- **套件依赖走 git 地址**（`github:guohub8080/expub-suitekit#v0.0.1`，私有仓库；2026-11-27 从 `link:` 切过来，安装、typecheck、134 页预渲染、开发与生产冒烟都实测过）：套件装在站点自己的 `node_modules` 里、从站点解析 peer 依赖，只有一份 `react-router`。升版本 = 改 `#` 后面的 tag 和 `expub-suitekit.config.json` 的 `suitekitVersion`，再 `pnpm install`（lockfile 记的是哈希，tag 往前走不会自动生效）；套件仓的 `pnpm suitekit:check --member ../expubgo` 校验两者一致。**`link:` 只用于本地联调套件源码**：临时改成 `link:../expub-suitekit`，用完改回；不要提交带 `link:` 的 package.json 和 lockfile（CI 没有隔壁仓库）。**联调的两个坑（2026-12-07 实测）**：① 开发服务器只在启动时做依赖预打包——先起的开发服务 + 后做的 link，套件 JS 仍是链接前的预打包旧版（样式是直接引入的所以照常生效，极易误判成「套件改动没生效」）；套件 JS 改完后要删 `webview/node_modules/.vite` 再 `touch webview/vite.config.ts`（原地重启、重新预打包，此后套件按链接源码走、改动可热更新），只 touch 配置不清缓存不够。② 套件的 `pnpm build` 先清空 `dist` 再编译，类型错误时 `dist` 是空的、本仓开发窗口当场断供（报 `Can't resolve '@guohub8080/expub-suitekit/…'`）——套件侧先 typecheck 再 build。**CI 尚未就绪**：套件仓库是私有的，CI 上克隆它需要凭证，而 `scripts/ci-auth.mjs` 目前只给 npm registry 配了 `NODE_AUTH_TOKEN`、没有给 git 配——推送本仓前要先解决。仍然有效的三件事（10-07 后没构建部署，三个问题叠了三周才暴露）：①`vite.config.ts` 与 `vite.prerender.config.ts` 共用导出的 `suiteContentPlugins`（套件插件 + 书清单），各写一份必然漂移；②`resolve.dedupe` 含 `react` / `react-dom` / `react-router`——git 地址安装时用不上，但临时切 `link:` 时必须有（套件从自己的 `node_modules` 解析 peer 依赖，站点里会有第二份，生产白屏、预渲染报「must be used within a data router」，开发服务器不暴露）；③预渲染页在浏览器里不重跑路由 loader，`main.tsx` 须在 `hydrateRoot` 前 `await preloadExBookGoForHydration()`，否则书页水合后报错。路由 loader 的返回值必须可序列化（React Router 会把它写进 HTML）。
- **MDX 行内代码里反斜杠不能转义反引号**：代码片段会提前结束，后面的 `{…}` 被当表达式求值（`svg-keys` 曾因此报 `v is not defined`，被误记为打包器缺陷）。要出现反引号用双反引号包裹，**且两端各留一个空格**：闭合反引号串的长度必须与开头相等，内容自带的反引号紧贴闭合符时会连成一串（1 + 2 = 3 个），对不上就整段不成码、花括号照样被求值（2026-11-27 第一次修就漏在这里）。正确写法：

  ```md
  | `` (v) => `${v.x} ${v.y}` `` |
  ```

- 改了套件或构建管线后要跑一次真实的生产构建 + 预渲染：开发服务器全绿不代表生产可用。
- **`getImgSizeAsync`/`getImgSizeByDefault` 在普通函数里调 hook**（渲染期无条件调用的既有模式），带 eslint-disable 注释，重构时注意保持调用时序。
- 改 `package.json`/`vite.config.ts` 等配置文件用 Write/Edit 工具，Bash 直接写会被 Mimosa PreToolUse 拦截；**Bash sed 改 *.ts/tsx 也会被拦**，源码改动一律走 Edit 工具。
- **vite 8 dev 下 define 不做静态替换**（实测 + 源码确认）：`__PUB_*__` 等自定义常量在 dev 由 clientInjections 插件以**全局变量**注入 `/@vite/client` 引的 env.mjs（`const defines = {...}` 挂 globalThis），build 才是静态替换。**curl 拉模块看到裸标识符是预期行为不是失效**——验证 define 要看浏览器 `window.__PUB_*` 或 env.mjs 内容；用 curl 判断 define 会误诊（曾因此白查一场"define 回归"）。
- **文章路由用文章对象的 `id`（哈希式大写 ID），不是中文目录名**：`/view/<publisherId>/<ID>` 才是合法 URL，`/view/<publisherId>/中文目录名` 落到「暂无文章」占位页（地址查不到登记文章，不报错）——排查"文章打不开"先 `getAllArticleIds()` 对 ID，别怀疑路由/define。另注意 dev server 重启可能吃到 node_modules/.vite 的陈旧转换缓存（vite 7 时代 define 静态替换的旧产物），表现为"旧 URL 能开、新 URL 不能"的假回归，重启无效时删缓存目录再起。
- **Portal 不要兜底挂 `document.body`**（2026-12-06 实测，切 Tab 整页左右跳动的根因）：XRay 面板的宿主只在「文章配置」Tab 里，切到「预览配置」时 Portal 回落到 body，静态元素落在文档流末尾把文档撑高 18px → 短页面的滚动条随切 Tab 出现/消失 → 顶栏、三栏全部横向挪动半个滚动条宽。宿主不在就不渲染。同页第二处是右栏的滚动容器：两个 Tab 内容一长一短，占位滚动条环境下 `overflow-y-auto` 会让两段内容宽度相差一个滚动条宽。曾改 `overflow-y-scroll` 常驻来消除，被站长否掉（不要常驻滚动条），现保持 `overflow-y-auto` 按需出现——两段内容整块替换，宽度差没有同屏对比。`scrollbar-gutter: stable` 没采用：占位滚动条环境下它多半连空轨道一起画出来（推断，未在真机验证）。
- **自定义 `@keyframes` 禁止占用 Tailwind 默认动画名（`spin`/`ping`/`pulse`/`bounce`）**（实测）：keyframes 同名是**全局覆盖**——SideList 内联 `<style>` 曾为选中卡片光晕定义 `@keyframes spin` 带 `translate(-50%,-50%)`（绝对定位居中写法），把 Tailwind 的纯 rotate `spin` 整个篡名，全应用 `animate-spin` 的 flex 行内图标（Loader2/RefreshCw）被拽偏半身，症状「转圈图标飘到上边」。已改名 `spin-glow` 修复。自建关键帧一律起专名（`spin-glow`/`spin-xxx`），要默认行为就直接用 `animate-spin` 别重定义。
- **publisher id 不得与网络源撞车**（实测）：本地 `publishers/guohub/` 的 `publisherId` 原为 `"fkg"`，与网络源（fkg-wechat manifest）的 publisher id 同名——统一 articleMap 同 id 合并后，Home 点进「方块郭的想象工厂」路由解析错乱、中栏空白。已把本地 id 改为 `"guohub"`（对齐文件夹名；网络侧 `fkg` 是 URL/书签锚不能动）。**已建自动检测**（`networkSources.collectPublisherIdCollisions` + `articlesLoader.getLocalPublisherIds`）：添加源时撞车直接拒绝接入（NetworkSourceError 报人话），刷新/重连时 console.error + 首页常态未连接卡片提示（`NetworkStatusCard`，悬停展开原因、点按锚点进设置页「网页连接」；重连失败一律不走 toast，状态记在 `networkSourceStatusAtom`）；新增本地 publisher 仍需自查 id 不与已连网络源重名。
- **`.gitignore` 里带斜杠的规则锚定在仓库根**（2026-12-06 搬迁实测）：`publishers/*`、`src/dev/articles/*.generated.*` 这类规则在 Web 工程迁入 `webview/` 后必须加 `webview/` 前缀，否则私有 publisher 内容与含本地目录名的生成文件会立刻变成未跟踪文件——`git add -A` 一把梭就会把私有内容提交进公开仓库。搬迁后先用 `git status --short | grep -v '^R'` 确认没有任何 publisher / generated 文件可见再提交。
- **带路径的产物比对要按「内容多重集」配对**（2026-12-06 实测）：多个不同模块会共用同一个分块名（两个 `AbsoluteMode`、七个 `_1_introduction`…），按「去哈希的文件名」一对一配对会把同名兄弟分块拿去互比，凭空多出十几个「差异」。正确做法：按去哈希名分组，组内比归一化内容的多重集。另：分块哈希含模块路径，工程换目录后哈希名会连锁全变，但内容不变——不要拿文件名判等价。同次还查明两处与搬迁无关的「差异」：Tailwind 会扫描整个 Vite 根目录，根目录下 CI 工作流里的 `permissions: contents: read` 曾被误当类名生成一条没人用的 `.contents`（迁出根目录后自然消失）；推文工具页预渲染含 `Date.now()+Math.random()` 的节点 ID，每次构建都不同。
- **`__DESKTOP__` 等 define 在 dev 下是全局变量、build 才静态替换**（见前文「vite 8 dev 下 define 不做静态替换」）：所以「桌面代码被裁掉」只是构建产物的性质，dev 服务器里靠 `__DESKTOP__` 运行时求值短路。验证纯净性一律看构建产物与 `webPurityGate`，别在 dev 下用 curl 找标识符下结论。
- **`clearScreen` 在 Vite 8 是顶层配置项**，写在 `server` 里过不了类型检查（`ServerOptions` 上没有它）。
- **ESLint 8.57 的 `no-restricted-imports`：`paths` 条目只匹配包的本名，不匹配子路径**（2026-12-06 实测）：`{ name: '@tauri-apps/api' }` 拦不住 `@tauri-apps/api/core`。子路径要靠 `patterns`（通配）兜住，`paths` 只负责给出可读提示；`patterns` 数组在 8.x 里只收字符串，顶层也不能写 `message`。改这条规则后必须做反向测试（临时文件里写上子路径导入，确认被拦）。
- **预渲染 SSR 构建要定义所有「模块顶层会读」的构建期常量**：浏览器构建与预渲染构建各有一份 `define`，新增常量时两边都要加（`__DESKTOP__` 在预渲染配置里固定为 `'false'`），漏掉的表现是预渲染时 ReferenceError。
- **`.app` 受系统传输安全策略约束，开发模式不受**（2026-12-06 实测）：打包后网页内容默认只能走 https，`http://` 图片与局域网源直接失败（图片是 0×0，不是占位图）；`pnpm tauri dev` 跑的是非打包进程，同样的内容能加载，所以这类问题只在包里出现。解法是 `src-tauri/Info.plist` 的 `NSAllowsArbitraryLoadsInWebContent`，经 `tauri.conf.json` 的 `bundle.macOS.infoPlist` 合并——这个字段只收 plist 文件路径，写内联对象会报「is not of types "null", "string"」。
- **微信图床的拒绝看状态码分不出来**：非白名单来源拿到的也是 200，内容是 140×140 JPEG 占位图（`cache-control: no-cache`，所以来源修正后重新加载即恢复）；空来源与微信自家来源给真图。判断图片有没有被拒要看尺寸。
- **`tauri.conf.json` 的窗口配置没有初始化脚本字段**：要挂初始化脚本只能 `"create": false` 后在 `setup` 里经 `WebviewWindowBuilder::from_config` 手动建窗；而 `webview_windows()` 等方法在 `tauri::Manager` trait 上，删探测代码时别把 `use tauri::Manager;` 一并删了（撤临时命令后出包编译失败过一次）。
- **出包末尾打 dmg 偶发失败**：`hdiutil: couldn't unmount … - Resource busy`（机器高负载时出现过一次）。此时 `.app` 已生成，只是命令以非零退出，重跑即可。
- **无头 WebKit 用的是悬浮滚动条，复现不了占位滚动条环境**（2026-12-06 实测）：站长机器上桌面窗口的滚动条占 8px 布局宽度（`window.innerWidth` 比 `documentElement.clientWidth` 大 8），无头 WebKit 里两者相等，`scrollbar-gutter` 也不生效。要模拟就在页面里注入 `::-webkit-scrollbar { width: 8px }` 自绘滚动条，它同样占位。Playwright 不收 `-key value` 形式的启动参数，环境变量也改不了滚动条样式。涉及「滚动条出现 / 消失导致宽高变化」的结论，自绘模拟只能作参考，最终要在桌面窗口里看。
- **桌面窗口和浏览器是两套本地存储**：面板开关（鼠标桥、透视模式、记住位置等 `pub-editor.*`）在桌面窗口里从默认值起步，浏览器里开过的不会带过来。排查「某个开关不生效」先读存储核实：开发窗口在 `~/Library/WebKit/expubgo/WebsiteData/**/LocalStorage/localstorage.sqlite3`，打包版在 `~/Library/WebKit/top.guohub.expubgo/…`。值是 UTF-16，拷贝一份出来读，别直接开正在用的库。
- **触摸触发的 SVG 文章，自动化复现要先触发**：动画事件基是 `touchend`，落在文章自己的触摸热区上；桌面鼠标要先开「文章配置 → SVG 专属配置（默认折叠）→ 移动端触摸模拟」，面板把 mousedown / mouseup 转成 touchstart / touchend 再派发给命中的节点。透视模式下注册了透视的元素被虚线框盖住，鼠标按上去是拖框，不触发触摸模拟。刚加载的静止态复现不出动画进行中的问题。
- **`IntersectionObserver` 只报「进出」，不报「一直都在」**（2026-12-07 素材库冒烟实测）：滚动加载写成「哨兵进入视口就取下一页」时，首屏到位那一刻哨兵本来就在视口里，不会再触发，滚动加载一次都不启动。要把「在附近」存成状态，列表每变一次（首屏到了、追加了一页、换类型）重新判断；这个效果的依赖里别收 `isFetchingMore` 这类每次请求都翻的字段，否则失败一次就无限重试。
- **文件输入框的 `files` 是活引用**（同日实测）：`const files = input.files; input.value = '';` 之后再读 `files` 已经是空列表，选了文件等于没选。先 `Array.from` 取成数组再清空。
- **列表「整体重拉」必须让在途的分页请求作废**（同日实测）：换类型 / 刷新 / 换账号时不清在途请求，旧的「下一页」回来得晚会追加进新列表、旧的刷新结果会把新列表盖掉。给列表一个代号，每次整体重拉换代，所有写列表的地方按代号丢弃。
- **`strict: false` 下可空 atom 的初值要走具名常量**（同日实测）：`atom<I_X | null>(null)` 会被 Jotai 的「读取函数」重载接走、变成只读 atom，类型检查不报错，等到往里写才炸。写成 `const NO_X: I_X | null = null; atom<I_X | null>(NO_X)`。
- **开发热更新慢不是文件监听死了**（2026-12-07 实测）：这台 macOS 27 上 fsevents 原生绑定会把改动事件压后 14–30 秒才送（有时更久），表现成「改完等半分钟才热更新」。`webview/vite.config.ts` 已关掉 `server.watch.useFsEvents`（逐文件的 fs.watch 是 0.3 秒级）。再遇到热更新慢：先 `curl http://localhost:6768/src/…` 看服务端模块是不是新代码——是新的就只是窗口还没刷；重启开发服务是最后手段（站长的窗口会闪一下）。
- **冒烟的假后端要照真后端的行为写**（同日踩到）：「截短到 N 条」做成了滑动窗口（永远给前 N 条），删掉窗口里一条、第 N+1 条就顶进来，总数永远不变，页面显示「共 41 个」是对的，却查了半天页面。假后端的截短要把超出的条目藏起来，删一条少一条。脚本断言的预期值要从场景算（删了几条、传了几条），别顺手写死。
- **提示条不能压住导航栏**（2026-12-07 站长指出，并定「完全避开导航栏再留 6px 间距」）：提示容器（`AppFrame.tsx` 里的 `Toaster`）默认贴着窗口上沿，第一条提示的盒子直接落在导航栏里（导航栏各窗口宽度下都是 56px）。**容器里第一条提示的盒子就贴着容器上沿，没有额外留白**——我第一版按「还有 16px 留白」把容器定在 48px，结果盒子顶进导航栏下沿 8px。现在的写法是常量相加：`NAVBAR_HEIGHT`（56）+ `TOASTER_GAP`（6）= 容器上沿 62px，实测提示条盒子上沿 62px、离导航栏 6px。别改回默认，也别凭印象减留白，量一下盒子再定。这个内联样式两端（浏览器与预渲染）必须一致，所以只能写死数值。
- **拖动类的冒烟断言要等动画停稳**（2026-12-07 裁切冒烟踩到）：弹窗打开有一段缩放动画，动画途中量的尺寸比停稳后差零点几个像素，按它算出来的拖动位移就不准（0.4872 变成 0.4871）。打开弹窗后等 500ms 再量。

## 联系方式

作者：guohub@foxmail.com · Bilibili：@方块郭

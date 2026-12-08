# AGENTS.md

为在本仓库（**expubgo** —— Web 应用 + 桌面壳；GitHub 仓库 [guohub8080/expubgo](https://github.com/guohub8080/expubgo)）中工作的 AI agent 提供指引。

**仓库布局（2026-12-06 起）**：根目录是桌面工程（`src-tauri/` + 转发用的根 `package.json`），网页内容全部在 `webview/` 子目录（独立的 Vite 工程）。**本文凡写 `src/…`、`scripts/…`、`publishers/…`、`plugins/…` 或配置文件名而未特别说明的，都相对 `webview/`**。详见「桌面版（Tauri）与双构建隔离」。

## 命令

包管理器：**pnpm**（本机 10.23.0，回归定版，实测 install/build/预渲染全绿）。**没有配置测试框架**。

**版本策略（10.23.0，勿升 11/12）**：刻意**不设 `packageManager` 字段**——四镜像平台读它会走 corepack 路径，而各平台 corepack 兼容性不可控；CI 统一 `npm install -g pnpm@10.23.0`。**12 系禁用**：其供应链检查（minimumReleaseAge/trustPolicy）查包元数据不携带 npmrc 凭据，对私有 GitHub Packages 必 401；10.30.3 纯 JS 版另有 Node 启动死循环。lockfile 9.0 格式任何 pnpm ≥10 可读。本机版本自管理已写死关闭（`~/Library/Preferences/pnpm/rc` 的 `manage-package-manager-versions=false`）。升级/换版本：`npm install -g pnpm@<版本> --registry=https://registry.npmmirror.com`（npmjs 直连慢）。

**两个包根，各装一次**：`pnpm install`（根，只装 Tauri CLI）+ `pnpm -C webview install`（Web 工程）。两者互相独立，不是 pnpm workspace。

```bash
pnpm dev                  # 启动 Vite 开发服务器（固定端口 6768，自动清理占用进程）
pnpm build                # 本地调试构建（产物 → dist/）
pnpm build:github-pages   # GitHub Pages 专属（base: /expubgo/，产物 → github-pages/）
pnpm lint                 # ESLint（--max-warnings 0）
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
- `devDocs/`（仓库根）—— 先定清楚的开发文档：`PLUGIN_SPEC.md`（本地插件协议：独立登记、独立一页，目录不入库。**已定**，2026-12-08 站长把七条待定全按建议定下，记录在文末；动插件相关的东西前先读它，改协议先改它）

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

打包后深链接刷新由 Tauri 的 `index.html` 回退兜住，真路径路由不用改；打包版里 Service Worker 注册不了（`navigator.serviceWorker` 存在，但脚本地址必须是 http/https，`tauri://` 来源上注册直接报 TypeError——2026-12-06 实测；本项目唯一的 SW 是 dev 用的微信图代理，不受影响）。

**微信图床图片（桌面版自带，不靠扩展）**：图床按 Referer 白名单放行——带非微信来源只给 140×140 占位图，空来源给真图。桌面壳里没有浏览器扩展去补请求头，系统网页视图也不给拦截 https 请求的接口，所以走「不带来源」这条路。靠两处配置成立，网页内容零改动（文章里的图片地址不动）：

1. `webview/src/dev/main.tsx` 在渲染前同步插入 `<meta name="referrer" content="no-referrer">`（带 `data-expubgo="referrer-policy-desktop"` 标记），整页请求不带 Referer。
2. `src-tauri/Info.plist` 声明 `NSAllowsArbitraryLoadsInWebContent`：打包后的 `.app` 默认只允许网页内容走 https，不加这一项，文章里的 `http://` 微信图会直接加载失败（0×0）。它只放开网页视图发出的请求，应用自身的连接不受影响。

实测（2026-12-06）：修复前文章 6 张图有 3 张占位图，另 3 张靠源码里逐张写的 `referrerpolicy` 属性；修复后开发模式与打包版都是 6 张真图，打包版里 http 的局域网源也能拉取。初始化脚本在 Rust 里同样能做（`WebviewWindowBuilder::initialization_script`，窗口须 `create: false` 改手动创建），效果相同，但每改一次都要重编 Rust，所以放网页侧。**不要**改写图片地址或做中间人代理（破坏预览页纯度）。局限：依赖图床「空来源放行」的现状，哪天它改了规则，壳里没有浏览器扩展那种补真 Referer 的手段。

**系统网页视图没有触摸事件构造器（2026-12-07 实测）**：桌面壳里 `TouchEvent` 未定义（`new TouchEvent` 报 `Can't find variable: TouchEvent`），`Touch` 同样拿不到。要合成触摸事件的地方（SVG 交互文章的鼠标→触摸桥）不能只靠「先试 Touch 再退 TouchEvent」——两层都会抛，监听器当场中断、一次都派发不出去。SMIL 的事件基按事件名监听、不认事件类，兜底是派发同名的普通事件（`new Event('touchend', { bubbles: true })`）。浏览器里两个构造器都在，走原路。

**微信接口通道与草稿箱（2026-12-07，同日从只读改为编排与编辑）**：`src/dev/wechatApi/` 是公众号官方接口的统一出口，桌面专用。`callWechatApi` 管调用：稳定版凭据按账号缓存在内存（两小时有效、提前一分钟作废、不落盘，同账号并发共用一次获取），凭据中途失效自动换新重试一次；官方错误码转一句人话（`parseWechatApiError`，40164 会抽出本机出口 IP；失败对象带官方 `code`（本地判定的失败没有））；path 自带查询段时凭据用 `&` 接（表单上传的 `?type=image`）；官方标注 GET 的接口传 `method: 'GET'`（不带请求体，如素材计数），不指望接口网关对请求方法的宽容。`callWechatApiForm` 同上，请求体是一个文件。分文件：`drafts.ts`（列表、详情、整篇更新、新建、删除，与写入用的篇对象 `toDraftArticlePayload`——以接口返回的原始篇对象为底，只回传写入认的字段，界面不认识的字段原样带回，只读的 `url` / `thumb_url` / `show_cover_pic` 不传）、`material.ts`（按素材 id 取素材的二进制——草稿封面的原图、图片消息的配图都走它；接口取回图片不带内容类型，按文件头认出是哪一种图）、`localArticle.ts`（本地文章 → 写入用的篇对象）、`materials.ts`（素材库：分页列表、各类计数、上传、删除，与上传前的本地判断 `resolveMaterialUpload`）。账号凭据仍由微信配置页存取（`wechatApiAccountsAtom`）。

**草稿的写入模型**：一条草稿 = 一次推送（`articles` 数组按顺序发，首篇是头条，多图文没有摘要）；写入只有三种粒度——新建（`draft/add`）、按篇整篇覆盖（`draft/update`，标题与正文必填，每次都传整篇）、整条删除（`draft/delete`，不可撤销；已不存在的按成功处理）。**没有单篇增删、调序的接口**：编排（调序 / 并入 / 移出 / 删除）= 新建一条 + 删旧的，草稿 id 会变；顺序永远是先新建后删除（新建失败时旧草稿不动）。**移出与删除是两回事**（2026-12-08 站长：「都要，删除和移出都做」）：移出 = 并入的反向（站长：「既然有并入，也有单独移出吧？」；界面上的叫法 2026-12-09 起是「提取」），被移出的篇同步后**单独成为一条草稿**（记在编排稿的 `movedOut` 里；同步前可放回——落回移出时的位置——也可改成删除）；删除 = 同步后这一篇不写进新草稿，微信草稿箱里就没有它了（只有写前快照）。重建时先建这条、再给移出的篇逐篇建，**全部建好才删旧草稿**（移出的篇此刻只在旧草稿里，没建出来就删旧草稿，这一篇就丢了）；新建到一半失败，把这一次新建出来的全删掉，旧草稿不动，直接重试即可。并进来还没同步的篇点「移出」只是从篇目里拿掉——它的原草稿还原封不动留着，不另建。只剩一篇的草稿不给移出、不给删除；新推送里没有「移出」；删除篇目里的一篇时，它自己未同步的信息修改一并作废（那一行已经不在了，留着只会拦住同步）。**封面必须用永久素材 id**：草稿箱不传图，封面只认素材库的素材 id（做法见草稿箱页一节；素材 id 只认 id、塞地址实测 40007）；两档裁剪不给就是官方居中裁。**图床地址不能带来源取**（带非微信来源只给 140×140 占位图）：界面上的图一律 `<img referrerPolicy="no-referrer">`，不经桌面通道。**未核实**（官方文档与实况对不上，写接口在真账号上的结果只有站长本人点过才知道）：文档写正文「必须少于 2 万字符」，而真实草稿正文 20.4 万字符；每条草稿最多几篇文档没写（公众平台编辑器是 8 篇）。所以界面不替微信做长度预判，接口拒绝时原话显示。

**草稿箱页**在 `apps/WechatDraft`（路由 `wechat-draft[/<mediaId>[/<篇序号>]]`，`new` 是新推送的地址段；导航「内容与手册」组与首页卡片都有，图标是站长给的琥珀文件夹 SVG（`icon.tsx`），条目颜色取图标主体 `#FFCA28`），三栏与文章预览页同构。**分栏大小与文章预览页同源**（2026-12-09 站长：「这个界面为什么不模仿 wechat（原来 view）的那个分栏大小呢」）：布局常量 `WECHAT_DRAFT_LAYOUT` 取自那一页的 `ARTICLE_VIEWER_LAYOUT`，中栏上限宽 650；中栏画布的宽度、内边距、画布颜色读文章预览页的预览设置（右栏的宽度滑杆调的也是同一个值），草稿箱不再有自己的预览宽度。**中栏只渲染草稿正文本身，别的一律不画，也不自己加内外边距**（同日站长：「中间只负责渲染内容本身，其他的一律不渲染，也不自酌主张弄 margin/padding，就是原生的」）：画布里直接是正文的 HTML，不套标题、公众号名、更新时间、徽章、「阅读原文」、其余篇目列表，也不改字号行高颜色——换篇在左栏的卡片上点；没正文可画时（未选中 / 新推送 / 取数中 / 失败）才出占位。`/tmp/expubgo-tools/draftbox_cover_smoke.cjs` 里靠 `article h1` 等待与核对标题的那十处因此过期（还没改：要改成看地址或右栏的标题框），再跑它之前先改。**左栏顶部与素材库页头同款，分两行**（`DraftList`）：第一行是横铺满整行的身份条——头像不可点、公众号名（下一行小字 AppID，草稿总数徽章在名称旁）在左，行末右缘是**只有图标**的「切换公众号」下拉（`aria-label` / `title` 保留中文说明；当前项打勾、末项「添加公众号」）；第二行是搜索框 + 新建 + 刷新（抽屉形态多一个关闭）。一个账号都没有时第一行只剩一个铺满整行的「添加公众号」按钮。左栏是**索引**不是预览（照发送的样子预览在中栏），**一次推送正好是一张卡**（`DraftPushCard`，`rounded-xl bg-background` + 极轻投影、**不描边**；2026-12-08 站长：「多个文章的并一个卡片啊，一次推送就是一个大卡」）：不管这条草稿里有 1 篇还是 8 篇，都只是「一张卡里 1 张或 8 张纸」的差别——**卡的边界就是分组边界**，所以 2 篇紧接 1 篇、2 篇紧接 2 篇、任意组合相邻，两条永远各自成卡（卡与卡之间 16px `gap-4`——站长：「所有卡片间距都是一样的」；卡内只隔一条 `divide-border/70` 浅分线），不会连成一片。卡片自己不裁切（选中的那一篇的外描边要伸得出卡片），首尾两篇各自圆角（`rounded-t-xl` / `rounded-b-xl`）。**区分卡片靠底色不靠描边**：列表区是一条浅灰底槽（`bg-[color-mix(in_oklab,var(--color-muted),var(--color-border)_45%)]`，亮色主题约 #EEEEEE），卡片纯白浮在底槽上，左栏外框里不再套一圈内框；页头两行是白底 + 分线。卡里每一篇（`DraftArticleRow`）**版式照公众号后台原生的样子**（2026-12-08 站长：「就做成微信的原生的那种吧」「头条的图就是 2.35：1；如果是次条，那么就是只在左边放一个有 margin 的方形 1:1 的图，然后右边是题目和 Description」；同日先做过「封面一行（两档拼成一整块）+ 标题 + 副标题」的每篇同形版式，以及「每篇一张卡 + 连线 + 左侧蓝条」的选中方案，都被否——后者「感觉这个视觉方案很乱」）：**头条（第一篇）是通栏大图，只放 2.35:1 这一档**，贴着卡片的上、左、右（`aspect-ratio: 2.35 / 1`），下面是标题与副标题；**次条是横排**——左边一个四周留 8px 的 1:1 小方块（`m-2 size-[60px] rounded-lg`），右边是标题与副标题。两档的图与裁剪数据照旧各是各的，这里只是各取一档来显示（站长：「以上还是只是改的是渲染展示，而不是原始数据」）。封面**按原图裁**：每一篇按 `thumb_media_id` 经 `useMaterialImage` 取原图（有缓存，同一张素材只取一次；所以打开草稿箱那一页是每篇一次 `material/get_material`），原图没取回、或这篇没有素材 id 时先拿 `thumb_url` 顶着（`coverSourceOf` + `draftCoverStyle`）；标题 13px/19px、最多两行（单篇的推送取整条草稿的标题，`draftTitleOf`）；副标题 = 接口的 `digest`（11px，与标题只隔 2px；头条里**不截断、自动换行**——站长同日：「margin-top 再小一些而且不需要超长截断，因为这本身就补偿」；次条的小方块旁边最多两行），没有摘要就不占这一行。此外什么都不写：不写时间、不带「图片消息」角标，不写「头条 / 次条」，也不写「N 篇」：一条推送里有几篇，看卡里有几篇。**选中 = 正在看的那一篇外侧一圈 4px 的蓝色描边**（`z-10 outline-4 outline-primary`；outline 不占位置、不是 border——站长：「蓝色边框翻倍，成 4pixel 描边，而且不是 border（因为 border 会占用空间）」「是外描边啊」；粗细来回试过内阴影 4px、外描边 6px 与 5px，6px、5px 都被嫌粗，最后「再细一些」→ 4px），压在四周的留白上、伸得进邻篇也伸得出卡片；形状与底色都不变（卡内其他篇不动）。卡只是容器：**没有组头、没有父行、没有展开箭头**，不会被读成「父级」。新推送是一张虚线描边的卡（封面位是与头条同形的 2.35:1 空占位），骨架屏与它都和条目同形（骨架之间的间距也跟卡片一样 16px）。带标题搜索，编到一半的新推送钉在顶上。**黄点只给真正改过的那一篇**（2026-12-08 站长：「谁具体的改才冒黄色的点」；此前同一次推送的每一篇都带，因为它们同属一条草稿）：右上角 6px 的琥珀点带白边（`UnsavedDot`；站长：「再小一些，现在太粗了」），判定在 `isArticleDirtyOf`——这一篇自己的信息改过，或者编排稿里它的位置变了、被移走了、被并进了别的推送；同一张卡里没动过的篇不带点。有黄点的那一篇右边多留一点，标题不压到点上。**右栏的外形与文章预览页的 `ActionPanel` 是同一套零件**（2026-12-09 站长：「右侧能不能像 wechat（之前的 view）一样美观啊」；此前右栏是自己的一套：带标题栏的卡片 + 灰色小徽章 + 一直摊开的表单）：**共用件都在 `ArticleViewer/components/ActionPanel/` 里，两页各导入一份，不另抄**——`PanelTabBar`（文件夹形 Tab 骑在不封顶的卡片上；这一天起认调用方给的 Tab 组与图标，不给就是文章预览页那一组）、`PanelCard`、`SectionHead`（可折叠区块的标题行：名字在左、蓝色数值徽章与箭头在右；从 `ActionPanel/index.tsx` 原样抽成独立文件，`value` 可不给 = 没有徽章）。**泛型的键只从 `activeTab` / `tabs` 推、不从回调推**（`onTabChange` 的参数包一层 `NoInfer`）：这个工程没开 strict，把状态仓库的 setter 直接交给泛型组件，键会被推宽成 `string`，反而对不上。草稿箱的右栏（`DraftInfoPanel`）是**两个 Tab**：「草稿」（`PushStructure` 的「篇目」区块 + 「内容宽度」滑杆——与文章预览页同一个设置，缺省收起；底下一格「删除这条草稿」）与「文章」（正在看的那一篇：`ArticleEditor` 的「封面图」「信息」「留言」「正文」四个区块 + 底部操作表）。区块 = `shared.tsx` 的 `PanelBlock`（`space-y-4 border-b px-5 pb-3`，整行可点折叠；徽章平时蓝、有没同步到微信后台的东西转橙 `bg-orange-500`；**收起 / 展开与停在哪个 Tab 都记在界面偏好里**——`infoPanelTabAtom`、`infoBlockCollapsedAtom`，换篇、关了再开、刷新都还在，与文章预览页的 `panelSectionCollapsedAtom` 同一个做法）；缺省：篇目、信息展开，封面图、留言、内容宽度收起，正文没在等本地文章时收起、挑了一篇要写进去就自己展开。操作表照 `ButtonTable` 的写法（`-mt-3` 贴底，上缘线与上一区块的分线重合；竖排大格 `h-[68px]` 放「用本地文章替换正文」「复制正文 HTML」，整行格放「放弃这些修改」「恢复到 … 写入前的版本」——都是有了才出，不为对称补格）。**写进微信这件事界面上一律叫「同步到微信后台」，不叫「保存」**（2026-12-08 站长：「这个不应该用保存这个概念，而是用同步到微信后台」——按钮、提示、确认框、提示条全部照此）。`PushStructure`（「草稿」Tab 的「篇目」区块——「草稿」是 2026-12-08 站长把「本次推送」改的名；未同步的调整记在内存的编排稿 `pushDraftMapAtom`；**篇目的样子与操作（2026-12-09 站长：「篇目那个设计好看一点，可以用把手直接拖拽排序，然后每个操作都是下拉加确认的，一个是提取，一个是删除」）**：每一行是一张浮在浅灰槽上的小卡（`SlotRow.tsx`：`rounded-lg bg-muted/70 p-1` 的槽 + `bg-background` 带一层 1px 投影的行，与左栏「浅灰底槽 + 白卡」同一个做法；行高 44、缩略图 36、标题 13px 中等字重；正看着的那一篇 `bg-primary/10`），左边**拖动把手**、右边「更多」下拉（`aria-label`「篇目操作」）。排序用工程里已有的 dnd-kit（`DndContext` + `PointerSensor`（挪动 4px 才算开始拖）+ `KeyboardSensor`、`SortableContext` + `verticalListSortingStrategy`、`useSortable`；只有把手那一格接拖动事件并带 `touch-none`，点标题、点下拉不受牵连；拖动只跟纵向走，横向的手抖不带偏），上移 / 下移 / 移出 / 删除四个小钮都撤了。**下拉里两项：提取、删除，点了都先问一句**（`AlertDialog`，话术在 `PENDING_ACTION_COPY`，删除的确认钮是红色）——「提取」就是原先的「移出」（站长 2026-12-09 的叫法，界面文案全部跟着改；代码里的 `movedOut` / `moveOut` 没改名）；只剩一篇不给提取、不给删除，新推送里没有提取，两项都没有的那一行不出下拉。提取的篇列在篇目下面的「已提取 · 同步后各自成为一条草稿」里（虚线卡、不排序，把手那一格换成一个图标），它的下拉是「放回」（不用问）与「删除」（先问）。**坑：下拉触发器 `asChild` 里套自定义组件时，组件要把收到的 props 原样传到按钮上**（触发器的事件是这么挂上去的）——套一层不传 props 的按钮组件，下拉点了不会出来（2026-12-09 冒烟抓到）。重建前的确认框按实际情况列出：提取几篇、删除几篇、并入的几条会被删除；并入只认其他**单篇**草稿，同步后原草稿整条删除；**篇信息改了，同步按钮也出在这里**：哪一篇有未同步的修改，哪一篇那一行（标题下面一行）才出「同步到微信后台」按钮（填色的圆角小钮），点一下把这条推送里改过的篇逐篇写回（`saveArticle`，按篇覆盖、不重建；站长：「保存按钮应该放在“本次推送”里；而且是哪个真的改了才显示，虽然点击保存是集体推送」；改过的篇里有标题是空的就不可点）；有篇信息没保存时拦住重建）、`ArticleEditor`（「文章」Tab——改动按「草稿:篇」记在 `articleEditMapAtom`，值改回原样就从不保存里拿掉；这里不放同步按钮，只留一个「放弃这些修改」（在底部操作表里，有了修改才出）；**摘要多篇也显示**——站长：「为什么多篇的摘要这个选项没了？」，官方写「仅单图文有、多图文为空」，微信收不收没在真账号验过）；原本另有一个 `ReplaceContent`（用本地文章替换正文——标题 / 作者 / 摘要预填成未保存修改，原文链接、留言设置与封面都沿用原稿；封面不在这里换，去封面那里配；没封面的本地文章也能选），2026-12-09 右栏重做时并进了这个文件：入口是操作表里的那一格，等着写进去的本地文章在「正文」区块里说明，同一格变成「撤销替换」）、删除草稿（「草稿」Tab 底部那一格，二次确认）。**封面裁切复用共享组件**：`CoverField` 的两档预览照文章页的写法（`flex-[2.35_1_0%]` 对 `flex-1`，两图等高、随栏宽自适应，右缘与输入框对齐），点开是「配置封面图」弹窗——**弹窗的壳子与两档裁切都是共享件**（`@dev/components/wechatCoverCrop`）：`CoverConfigDialog.tsx` 放壳子（`CoverConfigDialog` 定标题与宽高 `max-h-[92vh] w-[96vw] max-w-6xl overflow-y-auto`、`CoverSourceRow` 是来源那一行、`CoverConfigDialogFooter` 是底部按钮），`CoverCropEditor.tsx` 放裁切窗格，`cropModel.ts` 放类型、默认裁法、预览公式与「图不动、框动」的几何换算；这些原来都埋在 `ActionPanel/index.tsx` 里，2026-12-07 抽出来，**文章页与草稿箱开出来是同一个弹窗**（站长：草稿箱的裁切弹窗要照文章页那个，包括高度与文案；此前草稿箱自己另起了一个 `max-w-3xl` 的小弹窗，被指出「根本没抄」）。两页实测都是 1152px 宽、两个图片框各 543×231。**裁切是「图不动、框动」**（2026-12-07 站长定；此前三版都被否：①整图 contain + 取景框 ②窗格统一 2.35 ③窗格就是裁切比例、拖的是图——最后这版两格各四个点、看着别扭，也看不出自己裁的是原图的哪一块）：**两个窗格都是 2.35:1 的图片框**（`COVER_FRAME_ASPECT`），图整个摆在框里不动（等比缩到放得下、居中，同 `object-contain`）；左窗格叠一个 2.35:1 的选择框、右窗格叠一个 1:1 的选择框，框上**八个点**（四角 + 四边中点）；拖框身是平移（`coverMoveBox`）、拖角以对角为锚改大小（`coverDragCorner`：横竖两个方向各定出一个框，取包得住手指的那个，再被图边夹住）、拖边中点对边不动、另一维以原来的中心为准（`coverDragEdge`）、滚轮以框心为准缩放（`coverZoomBox`）；框外压暗（选择框挂一圈 `0 0 0 9999px` 的阴影），一眼看得出裁的是哪一块。**八个点单独一层浮在图上面（2026-12-08 站长定：「那八个点要绝对定位，意思是要悬浮在图上面，圆的中心绝对和那个边角重合定位，那个指示点可以出框」）**：图片框本身不裁切，里面套一层裁切层（`overflow-hidden`，图与选择框关在里面，压暗不会漫出图片框）；点位层在最上面、自己不接事件（`pointer-events-none`，点各开 `pointer-events-auto`），每个点按圆心定位——`left/top` 落到框的角或边中点上，再 `-translate-x-1/2 -translate-y-1/2` 挪回半个身位（`dotPosition`），不按点的大小写死偏移；选择框贴到图片边缘时点有一半伸出图片框（12px 的点伸出 5px，减去框线 1px），选框、拖点的事件仍冒泡到图片框的同一套处理上。指针位移按裁切层的尺寸折算（图实际铺开的那一层，不含框线）。两格等宽（`md:grid-cols-2`），图在两格里的比例才一样。指针位移折成「占原图的比例」时，先按图片框的 2.35:1 换出图在屏幕上的宽高。滚轮必须原生 `addEventListener("wheel", h, { passive: false })`——React 的 `onWheel` 是 passive，`preventDefault` 会被忽略且连带滚页面。**在点或框身上按下时要 `preventDefault()`**（2026-12-08 站长：「封面图裁切的那个数字也尽量不要select因为拖动那个八个点的时候也可能出来」——不拦的话，拖着点划过下面的坐标框，框里的数会整排选中高亮，无头 WebKit 里复现过）；拦下之后浏览器默认会做的两件事自己补上：把焦点从坐标框里挪走（框里打了一半的数随之提交）、清掉已有的选区；第一次动之前以最新坐标为准（挪焦点那一刻可能刚提交了数）。坐标框以外的部分 `select-none`，框里的数照样能点进去改、全选。四格坐标可手改，等同于拖那一条边（左上格是左边 / 上边，右下格是右边 / 下边）。**封面只认素材库的素材 id，草稿箱里不传图**（2026-12-07 站长定：「如果想用图片当封面，就老老实实先上传素材库」——同一个素材不在两处各传一遍，素材库里不再堆重复图）：微信的封面字段只认永久素材 id（**只认 id、不认地址**：塞地址实测 40007；官方编辑器那套「地址 + 两档裁切」是登录态后台的内部接口，用不了），所以右栏的封面是「配置封面图」弹窗（`CoverField` 只管两档预览与按钮，弹窗本身是 `DraftInfoPanel/CoverPickerDialog.tsx`，当前篇与编排稿的本地文章位置共用），从上到下：**来源那一行与「从素材库选择」并成一行**（2026-12-08 站长否掉了「来源行一整行、按钮又另占一整行」的排法）——左边是 `CoverSourceRow`「封面素材」，显示选中的是哪条素材（从素材库选的显示文件名、原稿自己的写「当前封面」、没有写「还没有选」），右端是尺寸状态；「从素材库选择」按钮在行的右端、与行等高，展开时写「收起素材库」；点开是**收在带边框面板里的素材库选择器**（`WechatMaterial/components/MaterialImagePicker`，见下）；再往下是两档裁切、「取消 / 确认」。**弹窗里没有手填素材 id 的地方**（2026-12-08 站长定：「就不要填 ID 了，这个东西对用户不友好。你就直接，只能从素材库里挑选就行了」——此前的「素材 ID」输入行、贴「地址 + ID」、`PasteCoverDialog` / `coverPaste.ts` 全部删掉，素材库页的「复制地址 + ID」钮一并去掉）。原稿自己的封面进弹窗时地址是空串，按素材 id 经 `material/get_material` 把原图取回来（`loadMaterialImage`）；取不到才将就着用 `thumb_url` 裁。没换图也没动过框，确认后什么都不记。弹窗里的改动点「确认」才记进这一篇的未保存修改（`I_PendingCover { thumbMediaId, previewUrl, crops }`）。**素材库选择器（2026-12-08 重做）**：图片素材铺成格子（排布是公共件 `@dev/components/imageFlow` 的 `ImageFlow`，**与素材库页是同一套排法**——2026-12-08 站长：「素材库和 modal 里的素材库都是一样的」；规则见素材库页那一节：每张图按宽高比占几格、整张显示不裁、有空位由后面的图补上；**缩略图区不限高**——站长：「modal 里的素材库不需要再限定高度，否则在 modal 里本身就有滚动条结果再来一条就特难看了」，滚动交给弹窗自己那一条；封面制作页的选图弹窗（`LibraryPickDialog`）因此加宽到与这个弹窗一样（`max-w-6xl`），两处的格子才一样大；宽高比先量后摆，没量够画骨架），**翻页看，不做滚动续载**（同日站长定：「不要滚动自动续载，就是要分页，shadcn 的分页组件」）：一页就是接口的一页（20 条，最新在前），分页器是 shadcn 官方 `Pagination`（`src/dev/shadcn/components/ui/pagination.tsx`，按官方 new-york-v4 源码加进来的，只改引入路径、把上一页 / 下一页几处文案换成中文；用它的地方照官方演示写 `href="#"` + `onClick` 里 `preventDefault`，禁用态用 `aria-disabled` + `pointer-events-none`）——上一页 / 下一页、页码（`pagerItems`）、右侧「跳至 [__] + 回车钮」。**跳页是一输就跳**（同日站长：「不能输入直接跳转」——原来点进去光标接在旧页码后面，想跳第 3 页打出来的是 13）：点进去数字全选（`onFocus` / `onClick` 都 `select()`，后者是给 Safari 内核兜底）；打完的数不可能再补一位（补一位就越界）就立刻跳，还可能补位的（共 43 页时打了个 4）停 600ms 再跳；回车、失焦立刻跳；超界按首尾夹住，清空后失焦还原成当前页；从别处翻了页，等着跳的那个数作废。**看到哪一页就悄悄把下一页备好**（那一页的接口数据 + 缩略图宽高比，`prefetchImageRatios`），翻过去不用等，末页不往后备；到手的页按页码缓存在内存里（选择器卸载即清），翻回去不再请求；翻页每次换代，连点几下以最后一次为准；这一页被别处删空了就落到最后一页。缩略图地址走图床的缩略变体（`materialThumbUrlOf`：路径末段 `/0?` 换成 `/640?`；实测 `/64` `/150` 是 400、`/300` 是 150px 宽的小图、`/640` 是中等图），变体取不到退回原图。**按文件名找**（输入停 200ms）：官方没有按名称搜素材的接口，找的时候把所有页翻一遍自己筛（与翻页共用页缓存），结果在内存里分页；清空搜索回到平时看的那一页。只在展开时挂着：不展开不发请求；第一次展开后收起只是藏起来，再展开停在原来的页；换账号清掉重来。**不做「移除封面」**（2026-12-07 站长定：微信自己都没支持——图文必须带封面，公众平台也没有移除封面的操作；要换只能换一张，草稿箱不给移除入口。文章预览页弹窗里的「移除封面」是另一回事：清的是文章自己声明的封面配置）。`writeArticle` 只做三件事：换了封面就写新选的 id（裁过带 `cover_info`；没裁过把原稿里的 `cover_info` 删掉——旧封面的坐标不能留到新封面上）；没换封面就沿用原稿的 `thumb_media_id`（只改裁剪时把新坐标盖上去，`toDraftCoverInfo`）；图文既没选封面、原稿的 id 又是空串（空串等于没有），就在动微信之前拦下（`NO_COVER`，`isCoverSettled`），不发请求、不留快照。**没有补传、回收、地址→id 缓存**（`uploadCoverByUrl` / `ensureThumbMediaId` / `uploadLocalArticleCover` 与整个 `wechatApi/images.ts` 已删；`NO_COVER` 搬到 `errors.ts`）。**`thumb_media_id` 的实况**（2026-12-07 真账号只读核对）：有没有取决于封面是不是从素材库来的——在编辑器里从素材库选图的有，且就是库里那条的 id；在编辑器里直接贴图建的旧稿是空串（凌晨两篇实测为空）。**草稿的 `thumb_url` 不是原图，是微信按这一篇的展示比例裁过的那张**（2026-12-07 真账号实测：封面是 700×300 的 PNG，头条那篇的 `thumb_url` 是 700×297 的 JPEG，即 2.35:1 的裁切产物；第 2 篇的是 300×300，即 1:1 的裁切产物），而裁切坐标是相对原图的——所以草稿箱**在原图上裁、按原图预览**：按素材 id 经官方 `material/get_material` 取回原件（实测取回的就是原图），做成临时地址，按「账号:素材」缓存在模块里（`hooks/materialImage.ts` 的 `loadMaterialImage` / `useMaterialImage`，图片消息的配图共用这一份；取失败不进缓存，下次再要时重试）；`ArticleEditor` 看到带素材 id 的篇就去取，右栏预览与弹窗都用它，取不到才将就着用 `thumb_url`。所以**旧稿第一次同步前得配一次封面**（右栏会提示「这篇没有封面，同步到微信后台前先配一个」），同步后 id 就落在草稿里了。编排稿里的**本地文章位置**同理：`T_DraftSlot` 的 local 位置带可选 `cover`（`I_SlotCover`），行内「选封面」用的是同一个 `CoverPickerDialog`（没有封面时素材库默认展开，带两档裁切）；没选齐时「创建草稿 / 同步到微信后台（重建）」不可点（微信要求图文必须带封面）；`buildLocalArticlePayload` 写选中的 id，定过框的那一档带 `cover_info`（`I_SlotCover.crops`，可选——早先存的编排稿没这一项 = 微信按居中裁）。同步成功后左栏跟着换成新封面（列表项的 `thumbUrl` 与 `thumbMediaId` 一起换，左栏再按新的素材 id 取一次原图），刷新后以接口为准。页面级编排 `useDraftBox`（取数 + 各写入动作）与 `hooks/draftWriter.ts`（不碰界面状态的写入编排），`hooks/localArticles.ts` 从壳子的文章登记表取本地文章（`getArticleByViewKey`）。**每次写入前留快照**（本地存储键 `wechat-draft.snapshots`，最多 30 份 / 约 150 万字符，写前原样），右栏可一键恢复到写入前的版本。数据编排只有页面级一份，栏位是它的显示层，开关栏位不影响取数；换账号按「代号」丢弃旧账号的在途响应，未保存的东西一并作废。接口实况（官方文档没写全的）：列表项带 `thumb_url`；草稿分图文消息（`news`，正文是富文本、图片是 `data-src` 懒加载形态）与图片消息（`newspic`，正文纯文本、图片只给素材 id，要再走素材接口取）；单篇正文可达 200KB，所以列表一律不带正文。**页面链路的冒烟做法**：普通浏览器里用脚本把 HTTP 插件模块（`@tauri-apps_plugin-http.js`）拦成返回 `Response` 的假模块（要验写入就做成有状态的假后端：草稿表 + 素材表，照官方必填项校验）、喂真实或构造的数据；图床请求也落在假模块里（按主机名分流）；假后端造出来的封面地址用脚本就地给图，否则浏览器自己发的图片请求会打到真图床报 400；页面启动之后再挂 `window.__TAURI_INTERNALS__` 并用 `pushState` + `popstate` 做客户端跳转（启动时就挂着会触发桌面启动流程）；往文章登记表注入测试文章要导入页面实际加载的那个模块实例（地址带热更新时间戳，从 `performance` 的资源列表里取）。**测试脚本与假后端同样走 es-toolkit**（2026-12-07 站长指出：规则不分应用源码与测试——判型判空不手写 `typeof` / `=== undefined`，兜底不用 `||` / `??`）：node 侧从工程装好的包里取（`require('…/webview/node_modules/es-toolkit/predicate')`，`compat` 另起一行）；注入页面的假模块 `import` 开发服务预打包的 `/node_modules/.vite/deps/es-toolkit_predicate.js` 与 `es-toolkit_compat.js`（应用源码引的也是这两个地址，不带 `?v=` 也能取），并挂到 `window.__esToolkit` 给 `page.evaluate` 的回调用。剪贴板写入在 `addInitScript` 里换成记录器（改 `Clipboard.prototype.writeValue`，文本进 `window.__copied`），既不碰系统剪贴板也能断言内容；一闪而过的提示条用 MutationObserver 记进 `window.__toasts`。草稿箱假后端 `buildStub(PNG, DETAIL, MATERIALS)` 可预置素材库，写入的素材 id 不在库里就回 40007（照官方）。右栏重做后另写了一份 `draftrp_smoke.cjs`（2026-12-09，31 条：两个 Tab、选中的 Tab 压在卡片顶线上、各区块的徽章与缺省收放、格子不溢出、改标题 → 徽章转橙 → 回「草稿」那一行出同步钮 → 假后端收到 `draft/update`、删除二次确认、留言开关、刷新后 Tab 与收起状态还在、新推送、文章预览页右栏照旧；抽屉形态另看 `draftrp_drawer.cjs`）；篇目改成拖动排序后又有 `slotrows_smoke.cjs`（19 条：行高与缩略图尺寸、四个小钮已撤、真用鼠标把第一篇拖到最后、下拉两项、提取与删除各自先问一句、取消不动、提取后出虚线卡、放回、重建前确认里写明提取的篇、同步先新建后删旧且写进去的是拖完的顺序、单篇草稿不出下拉）；`draftbox_cover_smoke.cjs` 里点右栏旧结构（分节、正文那一节、替换按钮）的断言跟着过期，和那十处一起改。早先的两份：`draftbox_cover_smoke.cjs`（159 条：沿用原稿 id / 弹窗壳子是共享的那一份、没有手填素材 id 的地方 / 原图按素材 id 取回 / 两格都是 2.35:1 的框、每格八个点 / 拖框时图不动 / 手改一边 / 拖角 / 取消不落盘 / 从素材库选图换封面（保存后左栏封面换成新的、按新素材 id 只取一次原图） / 选择器分页（只取当前页与下一页、点页码、连点、末页不往后备、跳页全选直跳与夹住、按文件名找与结果分页、清空回到原来那页）/ 选择器的格子（占格、整张显示不裁、居中、对齐不重叠；缩略图区不限高；量法与断言和素材库页那份共用 `grid_checks.cjs`；假图床的 `/640?` 变体按素材 id 里的数字轮换横 / 方 / 长竖 / 竖四种图）/ 旧稿没 id 被拦与从素材库选 / 替换正文不碰封面 / 篇信息的同步按钮只出在「草稿」里改过的那一篇那一行、点一下改过的篇逐篇写回（按篇覆盖，不走重建）/ 移出 → 放回 → 移出 → 同步（先建剩下的一条、再给移出的篇建一条，只删旧的那一条；左栏只有被移出的那一篇带黄点）/ 并入后删除一篇 → 同步（删掉的那篇不在任何草稿里）/ 本地文章位置必须选封面且裁剪写进微信 / 全程零上传零取图；假素材库 47 张够翻三页，假素材地址照真实形状 `<id>/0?wx_fmt=png`）与 `material_smoke.cjs`（146 条，含复制两钮、跳页、缩略图地址换算、格子的排布在 1440 / 760 / 400 三个宽度下逐块量：按宽高比占格、砖的大小正好是那几格、整张显示不裁、居中、对齐到列、不重叠、中间几乎没有空格、顺序大体不变、整片在一张卡里；分档函数的单测从公共件 `flowBox.ts` 取；「删除」三处入口只弹说明且全程不调 `del_material`——断言某一段「没有重取」时，基线要等搜索出结果之后再取，搜索本身会取没到手的页）。**裁切的冒烟要分得开「原图」与「裁过的缩略图」**：假图床给 47×20 的小图（`test-thumb.png`），素材接口按 id 给 235×100 的原图（`test-cover.png`），弹窗里量到哪个尺寸就知道裁的是不是原图；假后端的 `get_material` 对素材表里没有的 `LIB_` 开头 id 回 40007。拖动类断言要等弹窗的缩放动画停稳（打开后等 500ms）再量尺寸，否则位移差出零点几个像素；预期值按归一化比例算，别把比例当像素（1:1 的框宽收到图宽的 0.3255，在 235×100 的图上高是 0.765）。**开发服务的热更新慢不是监听失效**（2026-12-07 查实：这台机器 fsevents 绑定把改动事件压后十几秒才送，见「已知坑」里的处理办法）：先 curl 一下模块地址看服务端给的是不是新代码——是新的就只是事件晚到；确认是旧代码才重启 `pnpm tauri dev`。**改文件要一次写完**（2026-12-08 站长看到「你写入文件出问题了」）：开发窗口是活的，每一次落盘都会热更新。同一个文件分两步写（先写用法、后补导入），中间那几秒窗口拿到的是半截文件——那次 `shared.tsx` 用了还没导入的 `defaultTo`，渲染报错，出错界面要手动点重试才回来。所以：导入先于用法；一个文件的多处改动合成一次写（整文件重写），别让窗口看到中间态。

**素材库页（2026-12-07，同日改为分页；2026-12-08 缩略图先改瀑布流、当晚定成按宽高比占格的图片墙）**在 `apps/WechatMaterial`（路由 `wechat-material`，不带参数——详情是弹窗；导航「内容与手册」组与首页卡片都有，图标是站长给的文件夹 SVG（`icon.tsx`），条目颜色取图标主体蓝 `#239AFF`。首页卡片定义在 `Home/cardsConfig.tsx` 的 `initialCards`，与导航配置 `expubNavConfig.tsx` 相互独立，两边都要加；路径常量 `router/paths.ts` 是 CRLF 文件）。**素材库不是只能上传**：永久素材能按类型分页列出（`material/batchget_material`，`{type, offset, count≤20}`，最新在前，含公众平台后台「素材管理」里建的；列表项图片 / 语音 / 视频带 `url`，图文带 `content.news_item`），另有 `get_materialcount`（官方标 GET，无请求体）、`add_material`（表单字段 `media`，视频多一个 `description` 表单字段 `{"title","introduction"}`；图片 10M bmp/png/jpg/gif、语音 2M 且不超过 60 秒、视频 10M mp4）、`del_material`（不可撤销；应用已经不调它，见下）。**只能列永久素材**：正文图（`media/uploadimg`）不进素材库，临时素材三天有效、列不出。**素材 id 是草稿封面的唯一来源**（草稿的封面只认素材库的素材 id，见草稿箱一节）：图片 / 图文卡片悬停，右上角出「ID」钮（复制素材 id）与「复制地址」钮，图框太窄的（限高后仍然很窄的超长图）放不下、去详情里复制；详情里有「复制 ID / 复制地址」两个钮（2026-12-08 去掉了「复制地址 + ID」：草稿的封面改成只能从素材库里挑，不用再贴；草稿箱那个弹窗里「从素材库选择」直接列素材库的图，`MaterialImagePicker` 也在这个目录下，排布与素材库页共用 `@dev/components/imageFlow`）；信息行「素材 id」旁还有一枚小复制钮。真账号只读探测：图片 848 张、语音 / 视频 / 图文 0 条（这三类的真实返回形态没见过，页面对「没有地址」留了退路）；**真账号上的上传没有实点过**（冒烟走的是假后端）；删除已经不做（见下）。

页面：**页头是共用件 `@dev/components/wechatAccount/WechatAccountHeader.tsx`**（2026-12-08 从素材库页抽出来；凡按公众号取数、往公众号里上传的页面，第一行都是它——封面制作页也用，行末的操作由页面作为 children 传入）——**左上是当前公众号：头像只是头像（不可点），标题直接用公众号名（导航栏已写「素材库」，页面不再重复），下面一行小字是 AppID；名称旁是独立的「切换公众号」下拉**（Radix DropdownMenu：各账号带头像与 AppID、当前项打勾，分隔线后「添加公众号」去微信配置页）；一个账号都没有时页头只剩「添加公众号」按钮。头像图是微信配置里自填的网页链接（官方接口拿不到公众号自己的头像），没有图显示名称首字。账号与草稿箱共用 `activeWechatAccountIdAtom`（存储键 `wechat-draft.accountId`）。右上是上传（可多选）与刷新。其下是带计数的类型标签、搜索框、翻页器。图片一律 `<img referrerPolicy="no-referrer">`（图床按来源放行）。详情大图的底板是**实心白**（`bg-white dark:bg-neutral-950` + 边框），不用半透明灰；缩略图自 2026-12-08 起不再各带底板与边框——整片摆在素材区那张卡里（见下「缩略图是一格一格的图片墙」），图的底色与留白都落在卡的底上。

- **分页**：每页 20 条（接口单页上限）。翻页器（`MaterialPager`，2026-12-07 改版）每格都是**带边框的实心按钮**（`border bg-background` + `shadow-xs`），当前页填主色，不是浮在背景上的透明字；顶部那只紧凑（只有前后翻与「当前 / 总数」），底部那只带页码（首尾常驻、当前页附近三页、其余省略号，`pagerItems`）**并带跳页**：右侧「跳至 [__] 页 + 回車键钮」，提交与失焦都生效，按 1–总页数夹一次，翻页后输入框跟回当前页；窄容器自动换行。从底部翻页后，列表顶已滚出视口就回到列表顶（给吸顶导航栏让位）。取过的页按页码缓存在内存（换账号 / 换类型 / 刷新 / 上传时清空），翻回看过的页不再请求。
- **缩略图是一格一格的图片墙**（**排布是公共件 `@dev/components/imageFlow/`**，素材库页 `components/MaterialFlow.tsx` 与各处的素材库选择器共用，**排法一样**——2026-12-08 站长：「素材库和 modal 里的素材库都是一样的」）：**正方形格子，每张图按宽高比占几格**（站长：「你能不能获取到他们的图片的比例，按照比例来占用网格+渲染呢？例如，1:1 的就是 1 格，超过 1:1 的但是 2:1 的就横向 2 格，超过 3:1 的就横向 3 格，再大的最多 4 格；竖着的也是」；分界按常用比例——站长：「你想想有哪些常用的比例，用常用比例分界可以吗，我想的是 16:9 和 4:3 都应该是一种占位」）：`flowBox.ts` 的 `flowBoxOf` 分四档——宽高比 0.8–1.25 占 1×1；到 2.5 占 2×1（竖图取倒数，占 1×2）：4:3、3:2、16:9、2:1、2.35:1 的封面、21:9 都在这一档；到 3.5 占 3×1（竖 1×3）：3:1、3.35:1（封面制作拼出的长图）；更大占 4×1（竖 1×4，到顶）。**图整张显示、不裁**（站长在「裁满格子」与「整张显示不裁」里选了后者）：放进自己那几格，放不满就居中、边上留白——`flowFigureStyle` 给包着图的那一层一个算出来的宽（不超过砖、高不超过图片区域，比例不变），所以这一层与图一样大、可以自己当容器查询的锚点。**排布交给网格的紧密填充**（CSS Grid `grid-auto-flow: dense`）：哪里有空位由后面的图补上，所以顺序只是大体不变（宽图换行后，窄图会补到它前面；冒烟里量到错位在两成以内）。排几列看容器宽（`flowColumnsOf`：460 起三列、640 起四列、820 起五列、1000 起六列、1190 起七列，再窄两列；1440 窗口下 6 列、每格 178px），一行的高 = 一格 + 说明（42px）。**横图要的列数比容器还多时要自己夹到容器宽**（`flowBoxIn`；2026-12-08 冒烟在 400 宽两列时抓到）：不能指望网格自己夹——占格超过列数时它会悄悄多长出一列，格子全乱（有的砖宽 0）。**列数与格子宽由代码按量到的容器宽算**（`useElementWidth.ts`：ResizeObserver，首次在布局阶段量好；量的是 `clientWidth`——弹出层进场带缩放动画，按缩放后的视觉宽度量会偏小，而且动画结束时排版宽度没变、不会再来通知）。**宽度还没量到的那一帧先不摆砖**（拿一块 `min-h-[60vh]` 撑着）：按没量到的宽度算出来格子是负数。**更要紧的是：取数中和取完后必须是同一个 `ImageFlow` 实例**（2026-12-08 冒烟抓到）：以前取数中渲染骨架组件、取完换成另一个，新挂上的那个第一帧还没量到宽度、只画那块占位，页面先矮一大截再长回来，浏览器就把滚动位置收回了——列表只有 1000 高时看不出来，格子版页面 2300 高时「回到列表顶」直接被顶回 0。所以素材库页的 `renderThumbWall` 在取数中与取完后渲染的都是 `<MaterialFlow isLoading>`，选择器在取数中与量比例途中渲染的都是同一个 `<ImageFlow isReady={false}>`。**整片摆在一张卡里**（`rounded-xl border bg-card p-3`，素材与骨架都在卡里，取数前后卡不跳）：图的底色参差（透明的、白底的），格子里没占满的留白，落在同一张卡上才有统一的背景。接口不返回图片尺寸：公共件 `useImageRatios.ts` 后台加载图片量宽高比，按地址记在模块级缓存；最多等 700ms，没量够先画骨架、量够再摆（骨架按一组假比例走同一套格子，与真砖同形）。`ImageFlow` 只管格子，砖里画什么交给 `renderTile`（这块砖实际占几格、一格多宽在参数里给）；素材库页的 `MaterialFlow` 只管画砖（图、名称、日期，说明高 42px 加在行高上）。**砖里有两个按钮必须平级**：点图看详情的是一个只裹着图的按钮，悬停操作钮是它的兄弟、压在包着图那一层的右上角（2026-12-08 冒烟抓到：操作钮套进那个按钮里，读屏名字串了、`getByRole('button', { name: '复制 ID' })` 命中两个）；说明那一行（名称、日期）自己是一个按钮，点了也看详情。图窄于 110px（缩成一条的长图）不显示悬停操作钮——去详情里复制。语音 / 视频没有缩略图，在同一张卡里排等宽卡片（`MaterialCard`）。**同一天里换过三版**：先是「所有图等高、宽度按比例」→「等宽瀑布流」（每块一样宽、高度随比例、按顺序落最矮的一列）→ 我给选择器做的紧凑瀑布流被嫌「过于小气了，这个宽度或者是高度」→「瀑布流里横图占两列」（他从三个样子里挑的）→ 他又提「无论是横着的还是竖着的，面积都差不多」，随后自己提出按比例占格，才定成现在这版；上面两版的排布函数已删。
- **搜索**：官方接口没有按名称搜素材的能力，是自己翻遍所有页筛出来的（名称与篇标题，不分大小写）。取过的页走缓存，边查边出结果，结果在内存里按 20 条切页；中途有页取不到会提示「只查到 x / y 页，后面的没查到」。输入停顿 250ms 才搜。
- 详情弹窗。**「删除」不做**（2026-12-08 站长：「把这个功能做成直接弹窗，说为了安全起见请去后台删除，意思是现在不支持从我这里删除素材（我这只能添加图片而不能删除）」）：卡片悬停钮、语音 / 视频卡片上的、详情里的「删除」点开都只弹一句说明（`components/DeleteNotice.tsx`：标题「为了安全起见，请去后台删除」，正文「这里现在只能添加素材，不能删除。要删请登录公众平台，在素材管理里删。」，只有一个「知道了」钮，不动列表）；`useMaterialLibrary` 没有 remove，`wechatApi` 里没有 del_material 的调用——冒烟把假后端的 `del_material` 留着当哨兵，全程必须是 0 次。**改名也没有**：官方没有改素材名的接口（2026-12-08 取官方「素材管理」整节原文核对过），站长问过图片重命名，「不支持就算了」；「拿新文件名再传一份再删旧的」不算改名（素材 id 变了，引用它的草稿封面会失效），不做。

编排 `hooks/useMaterialLibrary.ts`（页面级唯一一份，其余是显示层）：**三道代号**——账号代号管计数与列表，换账号就换代；列表代号管列表，每次整体重拉（翻页、换类型、刷新、上传后重拉）都换代，之前发出的列表请求回来得再晚也不收；搜索代号管在跑的搜索，换关键词 / 换类型 / 换账号 / 离开页面都作废。翻到空页（别处在公众平台后台删过素材）时落到最后一页。

**封面制作页（2026-12-08 重做）**在 `apps/WechatCoverMaker`（路由 `wechat-cover-maker`）。**两档分开做、拼成一张长图**（站长：「2.35:1 和 1:1 的图片分开做，最终拼成一个左右拼起来的 3.35:1 的长图，可以保存本地，可以复制到剪贴板，也可以上传图库」）。版面是他从几版样稿里挑定的**「三张卡片」**（此前线上连否四版：三栏并排、卡片行、单列通栏、无卡片两列——被否两版就该停手出样稿，别往开发窗口连推半成品），竖着三行、整页最宽 `max-w-5xl`（更宽的被否「特别宽不好看」）：第一行公众号页头（共用件）；第二行两张裁切卡并排（`CoverSlotCard`：抬头写用途、比例、官方尺寸，右端「更换图片」下拉——本地图片 / 微信图链 / 从素材库选 / 撤掉这张图；没放图是 `Empty` 空状态带三个入口；放了图就是共享的 `CoverCropEditor`（`isShowHeader={false}`，卡片抬头代替它的抬头）；整张卡是拖放区）；第三行成品卡（`CoverResultPanel`：预览在左、两段尺寸在右、底栏一句说明 + 三个出口）。**尺寸规则**（站长：下限是「尺寸不低于那个官方标准，低于就放大」；上限是 2026-12-08 补的「既有下限，也有上限」；算法在 `compose.ts`）：成品高 = min(766, max(383, 左格裁剪区像素高, 右格裁剪区像素高))，左段宽 = 高 × 2.35、右段宽 = 高；不足 383 的放大、超过 766 的缩小（逐级减半防锯齿）；不是一比一的段缀徽章（放大写倍数，整倍不带小数：2 倍 / 1.9 倍；缩小写百分比：缩小到 30%）；**上限的来由**：素材库的图片限 10M（是文件大小不是像素），原图 6000 像素时按原分辨率拼出来的 PNG 超限，微信报 `45002`（2026-12-08 真账号上传时碰到；当时这个码不在人话表里，页面只显示兜底文案「微信接口返回错误码 45002」，站长读成了 450002）；成品卡抬头写尺寸与文件大小，上传前再查一遍 10M；出 PNG，文件名 `微信封面-<宽>x<高>-<日期>-<时分>.png`；两段之间无缝（成品本来就是连着的一张图，不画分界线）。**图源与像素**：本地文件与微信图（图链仅认 `mmbiz.qpic.cn`；素材库选的走 `MaterialImagePicker`）都做成临时地址，预览与取样共用同一份字节；微信图的字节只有桌面运行时取得到（图床不给跨域许可，经 http 通道取回）——桌面版的页面开在普通浏览器里时微信图看得见、导不出（画布会被污染），出口不可点并写明原因；换图、撤图、离开页面回收临时地址，载入有代号（先发后到的不认）。**三个出口**：保存本地（桌面走系统「存储为」对话框 + 写文件，取消不留一句话；浏览器做成下载）、复制到剪贴板（桌面走剪贴板插件；浏览器退回 `navigator.clipboard.write`）、上传素材库（只有桌面运行时有；传给第一行的公众号，一个账号都没有就先去添加）；出口的结果只对当时那一份成品有效，换图或动框后收起。PNG 在手停下 200ms 后生成，没备好之前不给出手。**冒烟**：`cover_maker_smoke.cjs`（Chromium 与 WebKit 各 108 条；上限单独一份 `cover_upper_bound_check.cjs`，两个内核各 16 条：两格都超上限、只有一格超、都在上下限之间；对话框 / 文件 / 剪贴板三个插件模块拦成记账的假模块——验的是页面交给通道的参数，系统对话框、系统剪贴板、真账号上传要在桌面应用里由人亲测）。**截图自查的坑**：主题要在启动前种进 `expub-suitekit.theme`——背景组件只在挂载时读一次 `data-theme`，进页面后再改属性底色不跟着变，会误判成「深色下字看不见」；启动前脚本里的动态 `import()` 不会返回，页内用的 es-toolkit 要在导航之后再用 `page.evaluate` 引入。

**无边框外观与自绘窗口控制（2026-12-06）**：窗口 `titleBarStyle: "Overlay"` + `hiddenTitle: true`（圆角、阴影、backgroundColor 都保留），红绿灯由 Rust 侧藏掉——`lib.rs` 的 setup 用 `objc2-app-kit`（macOS 专属依赖 0.3）把 NSWindow 的三枚标准按钮 `setHidden(true)`。窗口控制是塞进导航栏内容行末尾的自绘控制条（最小化 / 最大化 / 关闭，`runtime.ts` 以普通流内元素塞在 GitHub 之后；中键 `toggleMaximize` 三端统一为占满工作区、不进全屏，24px 键宽、间距与站内动作区同一把尺子），双平台外观同构。**桌面构建导航栏不限宽**（`MainLayout` 的 `contentMaxWidth` 按 `IS_DESKTOP` 给 `'none'`），web 构建保持两档限宽不变；控制条因此不影响任何既有布局。页面顶到窗口最上，主滚动条离窗口顶约 8px（圆角避让仍在，见下）。标题栏没了，拖动窗口得靠页面自己划区域，靠这几件事成立：

1. **权限**：`capabilities/default.json` 放行 `core:window:allow-start-dragging`（拖动），以及自绘键用的 `allow-minimize` / `allow-close` / `allow-toggle-maximize`（最大化不进全屏，所以没有全屏权限）。双击导航栏缩放窗口用的 `internal-toggle-maximize` 在默认权限集里已有，不用加。
2. **拖动区**：`runtime.ts` 给套件导航栏挂 `data-tauri-drag-region="deep"`——套件不透传属性，只能在桌面侧补标记；`deep` 指整棵子树可拖，链接、按钮、输入框、带 `tabindex` 的元素照常可点。导航栏会卸载重挂（404 页不渲染），用 MutationObserver 盯新节点补标记与控制条。
3. **塞行**：控制条是内容行的普通 flex 子元素，随导航栏内容排布，窄窗口下随行内自然挤压，不需要注入让位样式。
4. **没有导航栏的页面**（404、设置里收起导航栏）：不垫高内容（会凭空多出滚动条，顶部留白也难看），改用一条 `position: fixed` 的透明横条浮在顶部 28px 充当拖动区，选择器 `html:not(:has([data-expub-site-navbar]:not([inert])))` 时才显示。代价是这类页面顶部 28px 内的内容点不到。

自绘键的关闭走 `window.close()` → `CloseRequested` → 壳里拦截为隐藏（见「关窗只隐藏」），与原红绿灯行为一致；控制条与拖动手感需要人眼确认，自动化截不了桌面窗口。

**滚动条为什么不贴顶（2026-12-06 实测）**：页面主滚动条离窗口顶 8px、离窗口底 7px，不是布局问题，页面自己也没法把它挪上去。这是系统网页视图的行为：WebKit 给主滚动条排位置时按 `scrollbarAvoidanceCornerRadii()`（滚动条避让用的窗口圆角半径）让出上下两角，留白 = 圆角半径 − 半个滚动条宽度，再与内容内边距取较大值（WebCore `platform/ScrollView.cpp`）。带标题栏的窗口里，内容区本就从标题栏下方开始，所以只在底部看得到那 7px；沉浸式标题栏把内容顶到窗口上缘后，顶部这 8px 也露了出来。数字与窗口大小、滚动条样式（经典 / 悬浮）无关，WKWebView 外面包不包容器视图也一样，和 Tauri 无关。桌面框架没有开关能改，要贴顶只能隐藏原生滚动条、在页面里自己画，不值得。曾试过 `decorations: false`（方角窗口），避让消失、滚动条贴顶，但窗口圆角没了——为保圆角回到 Overlay + 藏红绿灯的方案。

**应用图标（2026-12-06）**：图形是站点 favicon（`webview/src/dev/assets/svgs/logoSvg/favicon.svg`，白底立方体标）。macOS 和其他平台的规则不同，所以有两张 1024 母版，都在 `src-tauri/icons/source/`：

- **macOS 用底板版** `app-icon-macos-1024.png`：方圆底板占画布 80.5%（824/1024，四边各留 100 透明边距），标居中，外接框高约为底板的 74%；**底板是纵向渐变 #FFFFFF → #9CBFF0**（上白下蓝；历经纯白 → 浅蓝 #E3F2FD → 蓝渐变 → 上白下蓝四轮，2026-12-06 站长定稿「上面是白色，下面是现在的这个颜色」，合成脚本里改两个 RGB 即可换）。其他 macOS 应用都是这个占幅，拿满幅图直接做会明显偏大（站长在 zpack 里定过的规则）。
- **Windows / Linux 用满幅版** `app-icon-fullbleed-1024.png`：标裁掉透明边距后纵向撑满。任务栏里留白版会小一圈。

`src-tauri/icons/` 里**只有 `icon.icns` 出自底板版**，其余（`icon.ico` 与各 PNG）全部出自满幅版。这样分就够：macOS 的开发模式和打包版都直接取 `icon.icns`，Windows 取 `icon.ico`，Linux 窗口图标取清单里第一张 PNG（`32x32.png`）。

重生成：`pnpm tauri icon <母版> -o <临时目录>` 两张母版各跑一次，按上面的归属把文件拷回 `src-tauri/icons/`。命令还会产出 Android / iOS 目录和 `64x64.png`，不要拷。

**改了 `src-tauri/icons/` 下的文件后，开发模式不会自动重编**，且两个坑叠着（2026-12-06 实测）：图标字节是构建脚本（代码生成）在编译期读进去的——①`pnpm tauri dev` 的 watcher 只会重启程序；②`touch src-tauri/src/lib.rs` 重编的是应用 crate，构建脚本不重跑（图标只改内容、路径不变时），旧字节仍在。**要 `touch src-tauri/build.rs`** 让构建脚本重跑，代码生成才会把新图读进去。

**启动白屏与窗口底色（2026-12-06）**：窗口创建到网页首帧之间有一段空档，窗口底色默认是白的 → 闪白。窗口配置 `backgroundColor: "#f5f7fa"` 与亮色加载屏同底，衔接加载屏。**值必须跟应用的主题默认走**：曾按暗色配过 `#0f172a`，而应用实际是亮色主题——页面没铺到的地方（滚动条槽、内容限宽外的边）全露出黑底，滚动条槽看着像一条黑色 margin（站长当成 bug 报过）。`setBackgroundColor` 运行时调用对首帧来不及（网页还没加载），没用；换了主题默认这里要跟着改。

**打包版实测（2026-12-06）**：深链接重载后回到同一地址（`index.html` 回退成立）、localStorage 跨重载持久、`tauri://localhost` 是安全上下文、带 CORS 头的本地源可拉取、文章正常渲染（42 个 SVG）；关窗后窗口隐藏、页面实例存活，激活应用后原样恢复。没有用户手势的剪贴板写入被系统拒绝（`NotAllowedError`），「复制富文本」只能靠真实点击验证。

**打包版怎么取证**（桌面窗口截不了图，自动化也读不到内容）：临时在 `runtime.ts` / `lib.rs` 里埋一个 `#[tauri::command]` + `println!`，用 `open -n --stdout <日志> <ExPubGo.app>` 启动，标准输出落文件（加 `-g` 不抢前台）。**不要直接执行包内二进制**：窗口出得来，但页面一分钟也不出声，原因未查实；同一个包改用 `open` 后 1 秒内出声。`install()` 早于 React 首次渲染，探测渲染结果要轮询等 DOM。不想动 Rust 时，让探测代码 `fetch` 一个本机测试服务器的地址（`127.0.0.1:<端口>/report?m=…`，`mode: 'no-cors'`），服务器日志就是输出通道——前提是包里有上面的 http 例外。验证完把探测代码删干净。

**在开发窗口里埋探针的两条纪律**（2026-12-06 实测踩坑）：

- **只读，不导航、不滚动、不点任何东西**。窗口不在前台时页面里的定时器和回传长时间不执行（实测等了十几分钟），探针会在站长把窗口调到前台的那一刻才跑——会滚动页面、切 Tab 的探针，动作正好发生在人眼看着的时候，被当成产品 bug（「切 Tab 时中栏上下跳」就是这么来的，自动化五轮都复现不出）。更不能替人改设置。
- **撤探针只用编辑器删那一段，不要 `git checkout` 还原整个文件**：文件里可能还有没提交的正式代码，一起被冲掉（导航栏拖动标记丢过一次，表现为「又无法拖动了」）。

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

- **Tailwind CSS v4** + **shadcn/ui**（new-york 风格）+ **Radix UI** 原语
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

整个 UI 围绕安全区构建。`index.html` 的 viewport meta **必须**包含 `viewport-fit=cover`（否则 iOS Safari 的 `env(safe-area-inset-*)` 恒为 0，静默失效）。导航栏吸收 `safe-area-inset-top`，`<main>` 吸收 bottom（横屏还有 left/right）；这些容器**永远不要写死顶部/底部 padding**。新增全屏/fixed/sticky 表面时先拿安全区对照检查。

## 工作流

- 每次对话结束后，**自动 commit 当前所有未提交的改动**（`git add -A`）。提交信息遵循 **Conventional Commits**（如 `feat(...)`、`refactor(...)`）。
- **commit 与类型检查是两回事**：commit 就直接 commit，**不做类型检查**；类型检查是专门动作，跑 `pnpm typecheck`（两份配置：应用源码 + Vite 配置文件）；它也是构建链的一环，构建失败即类型不过。
- **暂时只 commit、不 push**：绝对禁止 `git push`（除非用户当次明确授权）。
- **不要每次改动后都跑 `pnpm build`**：全量 `pnpm build` 仅在大范围重构、依赖变更、或用户明确要求时才跑。
- **commit 与检查彻底分离**：本地 pre-commit 钩子已移除（每次提交都被 eslint+依赖校验拖慢数秒，收益不匹配）。commit 直接提交；lint / tsc 是独立动作，推送或发版前自行跑一次 `pnpm lint` 和 `pnpm typecheck`。若误留预存 lint error 的旧文件，`pnpm lint` 全量跑时再修。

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

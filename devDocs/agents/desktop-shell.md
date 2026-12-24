# 桌面壳（`src-tauri/`）与窗口细节

> 2026-12-11 从根 `AGENTS.md`「桌面版（Tauri）与双构建隔离」一节原样搬来：文字没改，只把原来挤在一行里的整段按小标题拆成了条目。路径约定同根文件——不带前缀的 `src/…` 相对 `webview/`。
>
> 文中的「见…」还是搬家前的叫法，对照：「草稿箱页一节」= `devDocs/agents/wechat-draft.md`，`素材库页那一节` = `devDocs/agents/wechat-material.md`，「关窗只隐藏」= 根文件桌面版一节的「现状」，「已知坑」= 根文件的「已知坑」。
>
> **动这一块之前先读完；新的裁决写进本文件，根文件只留指针。**

## 窗口外观与自绘窗口控制

**无边框外观与自绘窗口控制（2026-12-06，2026-12-23 转正入 `expub-suitekit`）**：窗口 `titleBarStyle: "Overlay"` + `hiddenTitle: true`（圆角、阴影、backgroundColor 都保留），红绿灯由 Rust 侧藏掉——`lib.rs` 的 setup 用 `objc2-app-kit`（macOS 专属依赖 0.3）把 NSWindow 的三枚标准按钮 `setHidden(true)`。窗口控制已转正为 `@guohub8080/expub-suitekit/layout` 的内置快捷属性 `navbar.windowControls`（渲染 `ExPubNavbarWindowControls`：最小化 / 最大化 / 关闭；中键 `toggleMaximize` 三端统一为占满工作区、不进全屏，24px 键宽、间距与站内动作区同一把尺子、关闭键悬停 `#e81123` 红底白字），双平台外观同构。**桌面壳内导航栏不限宽**（`MainLayout` 的 `contentMaxWidth` 按 `isInDesktopShell` 给 `'none'`），web 构建及普通浏览器打开时保持两档限宽且不渲染窗口控制条。页面顶到窗口最上，主滚动条离窗口顶约 8px（圆角避让仍在，见下）。标题栏没了，拖动窗口得靠页面自己划区域，靠这几件事成立：

1. **权限**：`capabilities/default.json` 放行 `core:window:allow-start-dragging`（拖动），以及自绘键用的 `allow-minimize` / `allow-close` / `allow-toggle-maximize`（最大化不进全屏，所以没有全屏权限）。双击导航栏缩放窗口用的 `internal-toggle-maximize` 在默认权限集里已有，不用加。
2. **拖动区**：`MainLayout` 通过 `navbar.headerProps` 原生向套件导航栏 `<header>` 传 `data-tauri-drag-region="deep"`；`deep` 指整棵子树可拖，链接、按钮、输入框、带 `tabindex` 的元素照常可点。
3. **贴边尾槽**：`navbar.windowControls` 由套件挂载在导航栏右侧 `trailing` 尾槽中，首键与站内动作键保持同一 `actionsGap` 节奏，末键距窗口右缘 15px。
4. **没有导航栏的页面**（404、设置里收起导航栏）：不垫高内容（会凭空多出滚动条，顶部留白也难看），改用一条 `position: fixed` 的透明横条浮在顶部 28px 充当拖动区，选择器 `html:not(:has([data-expub-site-navbar]:not([inert])))` 时才显示。代价是这类页面顶部 28px 内的内容点不到。

自绘键的关闭走 `window.close()` → `CloseRequested`：**macOS** 在壳里拦截为隐藏（留在程序坞，经 `RunEvent::Reopen` 唤回，与原红绿灯行为一致）；**Linux / Windows** 无程序坞 `Reopen` 事件且未设托盘，不拦截关闭直接正常退出，并在 `setup` 中对非 macOS 调用 `window.set_decorations(false)` 去掉 GTK / Win32 原生标题栏（避免与 `navbar.windowControls` 叠成双标题栏，同时不影响 macOS 的 `Overlay` 圆角方案）。控制条与拖动手感需要人眼确认，自动化截不了桌面窗口。

**滚动条为什么不贴顶（2026-12-06 实测）**：页面主滚动条离窗口顶 8px、离窗口底 7px，不是布局问题，页面自己也没法把它挪上去。这是系统网页视图的行为：WebKit 给主滚动条排位置时按 `scrollbarAvoidanceCornerRadii()`（滚动条避让用的窗口圆角半径）让出上下两角，留白 = 圆角半径 − 半个滚动条宽度，再与内容内边距取较大值（WebCore `platform/ScrollView.cpp`）。带标题栏的窗口里，内容区本就从标题栏下方开始，所以只在底部看得到那 7px；沉浸式标题栏把内容顶到窗口上缘后，顶部这 8px 也露了出来。数字与窗口大小、滚动条样式（经典 / 悬浮）无关，WKWebView 外面包不包容器视图也一样，和 Tauri 无关。桌面框架没有开关能改，要贴顶只能隐藏原生滚动条、在页面里自己画，不值得。曾试过 `decorations: false`（方角窗口），避让消失、滚动条贴顶，但窗口圆角没了——为保圆角回到 Overlay + 藏红绿灯的方案。

## 应用图标

**应用图标（2026-12-06）**：图形是站点 favicon（`webview/src/dev/assets/svgs/logoSvg/favicon.svg`，白底立方体标）。macOS 和其他平台的规则不同，所以有两张 1024 母版，都在 `src-tauri/icons/source/`：

- **macOS 用底板版** `app-icon-macos-1024.png`：方圆底板占画布 80.5%（824/1024，四边各留 100 透明边距），标居中，外接框高约为底板的 74%；**底板是纵向渐变 #FFFFFF → #9CBFF0**（上白下蓝；历经纯白 → 浅蓝 #E3F2FD → 蓝渐变 → 上白下蓝四轮，2026-12-06 站长定稿「上面是白色，下面是现在的这个颜色」，合成脚本里改两个 RGB 即可换）。其他 macOS 应用都是这个占幅，拿满幅图直接做会明显偏大（站长在 zpack 里定过的规则）。
- **Windows / Linux 用满幅版** `app-icon-fullbleed-1024.png`：标裁掉透明边距后纵向撑满。任务栏里留白版会小一圈。

`src-tauri/icons/` 里**只有 `icon.icns` 出自底板版**，其余（`icon.ico` 与各 PNG）全部出自满幅版。这样分就够：macOS 的开发模式和打包版都直接取 `icon.icns`，Windows 取 `icon.ico`，Linux 窗口图标取清单里第一张 PNG（`32x32.png`）。

重生成：`pnpm tauri icon <母版> -o <临时目录>` 两张母版各跑一次，按上面的归属把文件拷回 `src-tauri/icons/`。命令还会产出 Android / iOS 目录和 `64x64.png`，不要拷。

**改了 `src-tauri/icons/` 下的文件后，开发模式不会自动重编**，且两个坑叠着（2026-12-06 实测）：图标字节是构建脚本（代码生成）在编译期读进去的——①`pnpm tauri dev` 的 watcher 只会重启程序；②`touch src-tauri/src/lib.rs` 重编的是应用 crate，构建脚本不重跑（图标只改内容、路径不变时），旧字节仍在。**要 `touch src-tauri/build.rs`** 让构建脚本重跑，代码生成才会把新图读进去。

## 启动、打包版与取证

**启动白屏与窗口底色（2026-12-06）**：窗口创建到网页首帧之间有一段空档，窗口底色默认是白的 → 闪白。窗口配置 `backgroundColor: "#f5f7fa"` 与亮色加载屏同底，衔接加载屏。**值必须跟应用的主题默认走**：曾按暗色配过 `#0f172a`，而应用实际是亮色主题——页面没铺到的地方（滚动条槽、内容限宽外的边）全露出黑底，滚动条槽看着像一条黑色 margin（站长当成 bug 报过）。`setBackgroundColor` 运行时调用对首帧来不及（网页还没加载），没用；换了主题默认这里要跟着改。

**打包版实测（2026-12-06）**：深链接重载后回到同一地址（`index.html` 回退成立）、localStorage 跨重载持久、`tauri://localhost` 是安全上下文、带 CORS 头的本地源可拉取、文章正常渲染（42 个 SVG）；关窗后窗口隐藏、页面实例存活，激活应用后原样恢复。没有用户手势的剪贴板写入被系统拒绝（`NotAllowedError`），「复制富文本」只能靠真实点击验证。

打包后深链接刷新由 Tauri 的 `index.html` 回退兜住，真路径路由不用改；打包版里 Service Worker 注册不了（`navigator.serviceWorker` 存在，但脚本地址必须是 http/https，`tauri://` 来源上注册直接报 TypeError——2026-12-06 实测；本项目唯一的 SW 是 dev 用的微信图代理，不受影响）。

**打包版怎么取证**（桌面窗口截不了图，自动化也读不到内容）：临时在 `runtime.ts` / `lib.rs` 里埋一个 `#[tauri::command]` + `println!`，用 `open -n --stdout <日志> <ExPubGo.app>` 启动，标准输出落文件（加 `-g` 不抢前台）。**不要直接执行包内二进制**：窗口出得来，但页面一分钟也不出声，原因未查实；同一个包改用 `open` 后 1 秒内出声。`install()` 早于 React 首次渲染，探测渲染结果要轮询等 DOM。不想动 Rust 时，让探测代码 `fetch` 一个本机测试服务器的地址（`127.0.0.1:<端口>/report?m=…`，`mode: 'no-cors'`），服务器日志就是输出通道——前提是包里有上面的 http 例外。验证完把探测代码删干净。

## 在开发窗口里埋探针

**在开发窗口里埋探针的两条纪律**（2026-12-06 实测踩坑）：

- **只读，不导航、不滚动、不点任何东西**。窗口不在前台时页面里的定时器和回传长时间不执行（实测等了十几分钟），探针会在站长把窗口调到前台的那一刻才跑——会滚动页面、切 Tab 的探针，动作正好发生在人眼看着的时候，被当成产品 bug（「切 Tab 时中栏上下跳」就是这么来的，自动化五轮都复现不出）。更不能替人改设置。
- **撤探针只用编辑器删那一段，不要 `git checkout` 还原整个文件**：文件里可能还有没提交的正式代码，一起被冲掉（导航栏拖动标记丢过一次，表现为「又无法拖动了」）。

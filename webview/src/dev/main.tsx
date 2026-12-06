// 首先引入全局控制台日志捕获器（必须在最前面）
import './utils/consoleLogger';

import React from 'react'
import ReactDOM from 'react-dom/client'
import "./styles/global.css"
import App from "./App.tsx";
import { logger } from './utils/logger';
import { restoreNetworkSources } from './articles/networkSources';
import { initExPubSuiteKit } from '@guohub8080/expub-suitekit';
import { preloadExBookGoForHydration } from '@guohub8080/expub-suitekit/exbookgo/books';
import { webfont } from './siteWebfont.ts';
import { isDesktopRuntime, loadDesktopRuntime } from '@dev/desktop';

// 初始化 Logger
logger.init();

// 套件配置一次注入：主题默认值（主题名单与主题值都内置在套件）+ webfont 懒加载器与品牌默认
initExPubSuiteKit({
  theme: { default: 'light' },
  webfont: {
    ensure: webfont.ensureWebfont,
    defaults: { chinese: 'minsans-v', code: 'jb-mono' },
  },
});

// 网络内容源启动恢复：拉已存源的 manifest 并注册网络文章（异步不阻塞渲染；
// 此前恢复只挂在 Home 挂载 effect，直接进文章列表的会话看不到网络文章）
restoreNetworkSources();

// 桌面版启动时装上桌面运行时（外链走系统浏览器等）。纯 Web 构建里 IS_DESKTOP 恒为 false，
// 运行时代码不进产物；tauri dev 的 6768 也会被普通浏览器打开，那里没有桌面运行时，跳过
if (isDesktopRuntime()) {
  // 微信图床按 Referer 白名单放行：带非微信来源（壳里是 tauri://localhost 或开发地址）只会得到占位图，
  // 不带来源才给真图。桌面壳里没有浏览器扩展去补请求头，只能在来源侧解决：声明整页请求不带 Referer。
  // 必须早于任何图片请求，所以在这里同步执行，不等运行时的动态引入
  const referrerMeta = document.createElement('meta');
  referrerMeta.name = 'referrer';
  referrerMeta.content = 'no-referrer';
  referrerMeta.setAttribute('data-expubgo', 'referrer-policy-desktop');
  document.head.appendChild(referrerMeta);
  // 系统标题栏融入窗口：红绿灯悬在导航栏左端，页面侧让位。
  // - 导航栏的内容是居中的限宽容器，离窗口左边的距离随窗口宽度变。给容器补左内边距，让品牌区离窗口
  //   左缘不小于 88px（红绿灯右侧留白）。宽度一律按导航栏自身的 100% 算，不用 vw：占位滚动条环境下
  //   vw 比导航栏宽一个滚动条，会差 4px。clamp(…) 与 min(…) 两个字面量同套件导航栏的默认留白和
  //   MainLayout 的内容宽度保持一致，那边改了这里要跟着改。
  // - 导航栏不渲染或被收起时（404 页、设置里收起导航栏），不垫高内容（会凭空多出滚动条，
  //   顶部留白也难看），改用一条透明横条浮在顶部充当拖动区，红绿灯底下永远有可拖的地方。
  // 同样必须早于首次渲染，所以在这里同步注入
  const chromeStyle = document.createElement('style');
  chromeStyle.id = 'expubgo-desktop-chrome';
  chromeStyle.textContent = [
    '[data-expub-site-navbar] > div { box-sizing: border-box; padding-left: max(0px, calc(88px - clamp(16px, 2vw, 32px) - max(0px, (100% - min(1536px, max(1400px, 85vw))) / 2))) !important; }',
    '[data-expubgo-drag-strip] { position: fixed; top: 0; left: 0; right: 0; height: 28px; z-index: 2147483000; display: none; }',
    'html:not(:has([data-expub-site-navbar]:not([inert]))) [data-expubgo-drag-strip] { display: block; }',
  ].join('\n');
  document.head.appendChild(chromeStyle);
  const dragStrip = document.createElement('div');
  dragStrip.setAttribute('data-expubgo-drag-strip', '');
  dragStrip.setAttribute('data-tauri-drag-region', '');
  document.body.appendChild(dragStrip);
  loadDesktopRuntime().then((runtime) => { runtime?.install(); });
}

// dev 预览:注册 mmbiz 图片 Service Worker(网络层把微信图直链转 vite 代理补 Referer;
// 页面 DOM/复制产物保持原样,详见 public/sw-mmbiz.js)
// ══════ 【临时注释 2026-10-06】SW 注册——纯插件模式测试，看完还原 ══════
// 还原：删除本标记块，恢复下方 if 块的注释即可。
// 注意：SW 注册是持久的——注释后已注册的仍活着，需在
// DevTools → Application → Service Workers 手动 Unregister 一次才真正生效
// if (import.meta.env.DEV && 'serviceWorker' in navigator) {
//   navigator.serviceWorker.register('/sw-mmbiz.js').catch(() => {})
// }

// 注意:不做任何鼠标→触摸的事件桥——预览需与微信行为一致(touchstart 只来自真实触摸)。
// 桌面测试请用浏览器开发者工具的设备模拟(触摸模式),与手机微信同路径。

// 水合分支：预渲染页（构建期已把路由渲染进 HTML，root 带 data-prerendered）
// 走 hydrateRoot 复用静态标记；普通 SPA 壳（root 内是加载屏占位）走 createRoot 整体替换
const rootEl = document.getElementById('root')!

if (rootEl.dataset.prerendered === 'true') {
    // 预渲染页在浏览器端不重跑路由 loader：书页样式与文章模块由套件在水合前
    // 备好，水合才有同一棵树（非书页是空操作）。不调会导致书页水合后报错
    preloadExBookGoForHydration().then(() => {
        ReactDOM.hydrateRoot(rootEl, <App/>)
    })
} else {
    ReactDOM.createRoot(rootEl).render(<App/>)
}

// web 字体不再在此处加载：默认系统字体栈零流量，
// 启用了 web 字体时由套件 webfont settings 按族懒注入（见 src/dev/siteWebfont.ts）

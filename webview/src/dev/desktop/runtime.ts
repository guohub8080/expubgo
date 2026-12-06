/**
 * 桌面运行时 —— 真正触碰桌面 API 的代码。只会进桌面构建的包（经 index.ts 的 loadDesktopRuntime 动态引入），
 * 纯 Web 构建的 webPurityGate 保证这里不进产物。新增桌面能力：在本目录加文件并从这里转出。
 */
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { getVersion } from '@tauri-apps/api/app'
import { openUrl } from '@tauri-apps/plugin-opener'

/** 应用版本（桌面壳 Cargo 包的版本，与 tauri.conf.json 的 version 一致） */
export async function appVersion(): Promise<string> {
  return getVersion()
}

/** 是否 http(s) 绝对地址：站内相对路径、锚点、其他协议都不算外链 */
const isExternalHttpUrl = (url: string): boolean => /^https?:\/\//i.test(url)

/** 界面套件渲染的站点导航栏 */
const NAVBAR_SELECTOR = '[data-expub-site-navbar]'

/** 给导航栏挂窗口拖动标记（幂等） */
function markNavbarAsDragRegion(): void {
  document.querySelectorAll(NAVBAR_SELECTOR).forEach((navbar) => {
    if (!navbar.hasAttribute('data-tauri-drag-region')) navbar.setAttribute('data-tauri-drag-region', 'deep')
  })
}

/**
 * 导航栏整条可拖动窗口。系统标题栏已融入窗口，拖动得靠页面自己划出区域；导航栏由界面套件渲染、
 * 不透传属性，所以在这里补标记。值用 deep：导航栏里的链接、按钮照常可点，其余空白处按下即拖动。
 * 导航栏可能卸载后重挂载（404 页不渲染），新元素出现时补标记。
 */
function installNavbarDragging(): void {
  markNavbarAsDragRegion()
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof Element)) continue
        if (node.matches(NAVBAR_SELECTOR) || isNotNil(node.querySelector(NAVBAR_SELECTOR))) {
          markNavbarAsDragRegion()
          return
        }
      }
    }
  })
  observer.observe(document.body, { childList: true, subtree: true })
}

/**
 * 桌面启动时安装的运行时行为。
 *
 * 外链交给系统浏览器：应用里的站外链接是原生 <a target="_blank">（导航栏、面板）或 window.open
 * （导航面板、首页镜像入口），在桌面壳里放任不管会把主窗口导航到站外，或点了没有反应。
 * 只接管 http(s) 绝对地址；站内路由链接不动。
 */
export function install(): void {
  installNavbarDragging()

  // 原生 <a>：挂在 document 冒泡阶段，晚于 React 的根容器委托——
  // React 处理过的链接（站内路由会 preventDefault）自然跳过，只剩没被接管的站外链接
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || isNil(event.target)) return
    const anchor = (event.target as Element).closest('a[href]')
    if (isNil(anchor)) return
    const href = anchor.getAttribute('href') ?? ''
    if (!isExternalHttpUrl(href)) return
    event.preventDefault()
    void openUrl(href)
  })
  const nativeOpen = window.open.bind(window)
  window.open = ((url?: string | URL, target?: string, features?: string) => {
    const href = isNil(url) ? '' : String(url)
    if (!isExternalHttpUrl(href)) return nativeOpen(url, target, features)
    void openUrl(href)
    return null
  }) as typeof window.open
}

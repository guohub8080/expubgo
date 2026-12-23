/**
 * 桌面运行时 —— 真正触碰桌面 API 的代码。只会进桌面构建的包（经 index.ts 的 loadDesktopRuntime 动态引入），
 * 纯 Web 构建的 webPurityGate 保证这里不进产物。新增桌面能力：在本目录加文件并从这里转出。
 */
import { isNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { openUrl } from '@tauri-apps/plugin-opener'
import { getCurrentWindow } from '@tauri-apps/api/window'

/** 是否 http(s) 绝对地址：站内相对路径、锚点、其他协议都不算外链 */
const isExternalHttpUrl = (url: string): boolean => /^https?:\/\//i.test(url)

/** 当前窗口句柄；权限在 capabilities/default.json 逐项放行 */
const currentWindow = getCurrentWindow()

/** 最小化 */
export const minimizeWindow = (): void => {
  void currentWindow.minimize()
}

/** 最大化 / 还原：三端同一行为（占满工作区，不进全屏） */
export const toggleMaximizeWindow = (): void => {
  void currentWindow.toggleMaximize()
}

/** 关闭：走 CloseRequested → 壳里拦截为隐藏（与原红绿灯的关窗行为一致） */
export const closeWindow = (): void => {
  void currentWindow.close()
}

/**
 * 桌面启动时安装的运行时行为。
 *
 * 窗口控制按钮（最小化 / 最大化 / 关闭）与导航栏拖动标记（data-tauri-drag-region="deep"）
 * 已转正由套件 @guohub8080/expub-suitekit/layout 的 navbar.windowControls 与 headerProps 原生渲染。
 *
 * 外链交给系统浏览器：应用里的站外链接是原生 <a target="_blank">（导航栏、面板）或 window.open
 * （导航面板、首页镜像入口），在桌面壳里放任不管会把主窗口导航到站外，或点了没有反应。
 * 只接管 http(s) 绝对地址；站内路由链接不动。
 */
export function install(): void {
  // 原生 <a>：挂在 document 冒泡阶段，晚于 React 的根容器委托——
  // React 处理过的链接（站内路由会 preventDefault）自然跳过，只剩没被接管的站外链接
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || isNil(event.target)) return
    const anchor = (event.target as Element).closest('a[href]')
    if (isNil(anchor)) return
    const href = defaultTo(anchor.getAttribute('href'), '')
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

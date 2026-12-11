/**
 * 桌面运行时 —— 真正触碰桌面 API 的代码。只会进桌面构建的包（经 index.ts 的 loadDesktopRuntime 动态引入），
 * 纯 Web 构建的 webPurityGate 保证这里不进产物。新增桌面能力：在本目录加文件并从这里转出。
 */
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { openUrl } from '@tauri-apps/plugin-opener'
import { getCurrentWindow } from '@tauri-apps/api/window'

/** 是否 http(s) 绝对地址：站内相对路径、锚点、其他协议都不算外链 */
const isExternalHttpUrl = (url: string): boolean => /^https?:\/\//i.test(url)

/** 界面套件渲染的站点导航栏 */
const NAVBAR_SELECTOR = '[data-expub-site-navbar]'

/** 导航栏里的窗口控制条（最小化 / 最大化 / 关闭） */
const WINDOW_CONTROLS_SELECTOR = '[data-expubgo-window-controls]'

/** 当前窗口句柄；权限在 capabilities/default.json 逐项放行 */
const currentWindow = getCurrentWindow()

/** 最小化 */
const minimizeWindow = (): void => {
  void currentWindow.minimize()
}

/** 最大化 / 还原：三端同一行为（占满工作区，不进全屏） */
const toggleMaximizeWindow = (): void => {
  void currentWindow.toggleMaximize()
}

/** 关闭：走 CloseRequested → 壳里拦截为隐藏（与原红绿灯的关窗行为一致） */
const closeWindow = (): void => {
  void currentWindow.close()
}

/** 与站内动作图标同规格的线性图标（20px，stroke 2） */
const iconSvg = (paths: string): string =>
  `<svg fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" style="width:20px;height:20px">${paths}</svg>`

/** 造一枚窗控按钮：24px 外框与站内键同规格，但 hover 单独处理——淡底色块，关闭键红底白字 */
function createControlButton(props: { label: string; paths: string; isClose: boolean; onClick: () => void }): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', props.label)
  button.title = props.label
  button.innerHTML = iconSvg(props.paths)
  button.style.cssText = [
    'display:flex;align-items:center;justify-content:center;width:24px;height:24px',
    'background:transparent;border:none;padding:0;cursor:default;border-radius:7px',
    'color:var(--color-foreground, inherit)',
    'transition:background-color 150ms, color 150ms',
  ].join(';')
  button.addEventListener('mouseenter', () => {
    if (props.isClose) {
      button.style.backgroundColor = '#e81123'
      button.style.color = '#ffffff'
    } else {
      button.style.backgroundColor = 'color-mix(in oklab, var(--color-foreground, black) 10%, transparent)'
    }
  })
  button.addEventListener('mouseleave', () => {
    button.style.backgroundColor = 'transparent'
    button.style.color = 'var(--color-foreground, inherit)'
  })
  button.addEventListener('click', props.onClick)
  return button
}

/** 往导航栏内容行末尾装窗口控制条（幂等）：普通流内元素，塞在 GitHub 之后，不叠在内容上 */
const STRIP_STYLE =
  // 间距与站内动作区同一把尺子（套件 actionsGap = clamp(8px, 1vw, 16px)）；行内留白
  // clamp(16px, 2vw, 32px) 用负外边距抵掉，关闭键落在离窗口右缘约 15px 处
  'display:flex;align-items:center;gap:clamp(8px, 1vw, 16px);margin-left:clamp(8px, 1vw, 16px);flex-shrink:0;margin-right:calc(15px - clamp(16px, 2vw, 32px));'

function installWindowControls(navbar: Element): void {
  const existing = navbar.querySelector(WINDOW_CONTROLS_SELECTOR)
  if (isNotNil(existing)) {
    // 条已在（页面没整刷的 HMR 场景）：同步最新样式，不做别的
    existing.setAttribute('style', STRIP_STYLE)
    return
  }
  // 套件导航栏结构：header > 限宽容器 div > 内容行 div（桌面构建已不限宽）。控制条进行尾
  const row = navbar.firstElementChild?.firstElementChild
  if (isNil(row)) return
  const strip = document.createElement('div')
  strip.setAttribute('data-expubgo-window-controls', '')
  strip.setAttribute('style', STRIP_STYLE)
  strip.append(
    createControlButton({ label: '最小化', paths: '<path d="M5 12h14"/>', isClose: false, onClick: minimizeWindow }),
    // 最大化方块缩到 12/24，与减号、叉号视觉等重；行为三端统一为最大化/还原
    createControlButton({ label: '最大化', paths: '<rect width="12" height="12" x="6" y="6" rx="1.5"/>', isClose: false, onClick: toggleMaximizeWindow }),
    createControlButton({ label: '关闭', paths: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>', isClose: true, onClick: closeWindow }),
  )
  row.append(strip)
}

/** 给导航栏挂窗口拖动标记与窗口控制条（都幂等） */
function decorateNavbar(): void {
  document.querySelectorAll(NAVBAR_SELECTOR).forEach((navbar) => {
    if (!navbar.hasAttribute('data-tauri-drag-region')) navbar.setAttribute('data-tauri-drag-region', 'deep')
    installWindowControls(navbar)
  })
}

/**
 * 导航栏整条可拖动窗口。系统标题栏已融入窗口，拖动得靠页面自己划出区域；导航栏由界面套件渲染、
 * 不透传属性，所以在这里补标记。值用 deep：导航栏里的链接、按钮照常可点，其余空白处按下即拖动。
 * 导航栏可能卸载后重挂载（404 页不渲染），新元素出现时补标记与控制条。
 */
function installNavbarDragging(): void {
  decorateNavbar()
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof Element)) continue
        if (node.matches(NAVBAR_SELECTOR) || isNotNil(node.querySelector(NAVBAR_SELECTOR))) {
          decorateNavbar()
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

// 本模块只经动态引入装载（loadDesktopRuntime），不在 React 组件树上，没有 HMR 边界——
// 改它时自接受并整页刷新，否则改动不生效（控制条与样式都随新页面重建）
if (import.meta.hot) {
  import.meta.hot.accept(() => {
    location.reload()
  })
}

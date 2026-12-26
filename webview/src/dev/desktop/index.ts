/**
 * 桌面能力接缝 —— 应用认识「桌面版」的唯一入口。
 *
 * 两层判定：
 * - IS_DESKTOP：构建期常量（vite.config.ts 按 DESKTOP=true 注入 __DESKTOP__）。纯 Web 构建里恒为 false，
 *   `IS_DESKTOP && …` 的分支随构建裁掉——桌面专属的入口（按钮、菜单项、路由）一律用它守卫；
 *   web 专属、桌面版不该出现的入口用 `!IS_DESKTOP && …` 反向守卫。
 * - isDesktopRuntime()：运行期是否真的在桌面壳里。`pnpm tauri dev` 的 6768 服务也会被普通浏览器打开，
 *   那里 IS_DESKTOP 为真但没有桌面运行时。
 *
 * 落点纪律：
 * - 应用代码只 import 本文件（`@dev/desktop`），不深入本目录其他文件。
 * - 真正触碰桌面运行时的代码写在本目录其余文件（runtime.ts 或更深），只能经 loadDesktopRuntime() 动态引入。
 * - 纯 Web 构建由 vite.config.ts 的 webPurityGate 检查产物模块图：出现本目录其他文件或桌面包即构建失败。
 *   本文件是唯一允许进入纯 Web 包的例外（它只有常量与守卫后的动态引入）。
 */
import { defaultTo } from 'es-toolkit/compat'

/** 构建目标是否为桌面版（构建期常量） */
export const IS_DESKTOP: boolean = __DESKTOP__

/** 运行期是否在桌面壳里（window 上有桌面运行时注入的 IPC 桥） */
export function isDesktopRuntime(): boolean {
  return IS_DESKTOP && '__TAURI_INTERNALS__' in window
}

/** 取桌面运行时；纯 Web 构建恒为 null（动态引入所在分支随构建裁掉，运行时不进产物） */
export async function loadDesktopRuntime(): Promise<typeof import('./runtime') | null> {
  if (!__DESKTOP__) return null
  return import('./runtime')
}

/** 桌面侧跨域取响应文本（走 http 插件）。非桌面运行时（纯 Web 构建、或桌面版页面在普通
 *  浏览器里打开）恒为 null——微信接口不允许网页跨域直连，验证类请求只能桌面用 */
export async function fetchHttpTextDesktop(url: string, init?: { method?: string; body?: string }): Promise<string | null> {
  if (!__DESKTOP__) return null
  if (!isDesktopRuntime()) return null
  const { desktopHttpText } = await import('./http')
  return desktopHttpText(url, init)
}

/** 桌面侧跨域取二进制响应（素材图片等，走 http 插件）。非桌面运行时恒为 null，同上 */
export async function fetchHttpBytesDesktop(url: string, init?: { method?: string; body?: string }): Promise<{ data: Uint8Array; contentType: string } | null> {
  if (!__DESKTOP__) return null
  if (!isDesktopRuntime()) return null
  const { desktopHttpBytes } = await import('./http')
  return desktopHttpBytes(url, init)
}

/** 待上传的文件（表单上传用）：字段名 + 文件名 + 内容类型 + 字节；fields 是随文件一起提交的普通表单字段 */
export interface I_DesktopUploadFile {
  fieldName: string
  fileName: string
  contentType: string
  data: Uint8Array
  fields?: Record<string, string>
}

/** 桌面侧表单上传一个文件（官方素材接口，走 http 插件），返回响应文本。非桌面运行时恒为 null */
export async function fetchHttpFormDesktop(url: string, init: { method?: string; file: I_DesktopUploadFile }): Promise<string | null> {
  if (!__DESKTOP__) return null
  if (!isDesktopRuntime()) return null
  const { desktopHttpForm } = await import('./http')
  return desktopHttpForm(url, { method: defaultTo(init.method, 'POST'), file: init.file })
}

/** 桌面侧保存一个文件：弹系统的「存储为」对话框，再把字节写到选中的位置。
 *  返回保存到的路径；用户在对话框里取消返回空串；非桌面运行时返回 null（调用方退回浏览器下载） */
export async function saveFileDesktop(props: { fileName: string; data: Uint8Array }): Promise<string | null> {
  if (!__DESKTOP__) return null
  if (!isDesktopRuntime()) return null
  const { desktopSaveFile } = await import('./files')
  return desktopSaveFile({ fileName: props.fileName, data: props.data })
}

/** 桌面侧把一张 PNG 写进系统剪贴板。非桌面运行时返回 null（调用方退回浏览器自己的剪贴板接口） */
export async function copyImageDesktop(props: { data: Uint8Array }): Promise<boolean | null> {
  if (!__DESKTOP__) return null
  if (!isDesktopRuntime()) return null
  const { desktopCopyImage } = await import('./clipboard')
  await desktopCopyImage({ data: props.data })
  return true
}

/** 桌面侧从系统剪贴板读取 RGBA 图片（Command+V 贴图识别兜底，解决 WKWebView 剪贴板事件漏图问题）。非桌面运行时返回 null */
export async function readClipboardImageDesktop(): Promise<{
  rgba: Uint8Array
  width: number
  height: number
} | null> {
  if (!__DESKTOP__) return null
  if (!isDesktopRuntime()) return null
  const { desktopReadClipboardImage } = await import('./clipboard')
  return desktopReadClipboardImage()
}

/** 桌面侧最小化主窗口（纯 Web 构建或普通浏览器访问时安全空操作） */
export function minimizeWindowDesktop(): void {
  if (!__DESKTOP__) return
  if (!isDesktopRuntime()) return
  void import('./runtime').then((rt) => { rt.minimizeWindow() })
}

/** 桌面侧最大化/还原主窗口（纯 Web 构建或普通浏览器访问时安全空操作） */
export function toggleMaximizeWindowDesktop(): void {
  if (!__DESKTOP__) return
  if (!isDesktopRuntime()) return
  void import('./runtime').then((rt) => { rt.toggleMaximizeWindow() })
}

/** 桌面侧关闭主窗口（触发 CloseRequested 隐藏窗口；纯 Web 构建或普通浏览器访问时安全空操作） */
export function closeWindowDesktop(): void {
  if (!__DESKTOP__) return
  if (!isDesktopRuntime()) return
  void import('./runtime').then((rt) => { rt.closeWindow() })
}

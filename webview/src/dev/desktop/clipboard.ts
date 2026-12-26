/**
 * 桌面侧读写系统剪贴板图片：走官方剪贴板插件。
 * - 写图片：clipboard-manager:allow-write-image（PNG 字节）
 * - 读图片：clipboard-manager:allow-read-image（返回原始 RGBA 像素与宽高，用于 Cmd+V 识别二维码等场景）
 * 只能经接缝（@dev/desktop）的守卫动态引入，不得被应用代码直接 import。
 */

export interface I_DesktopClipboardImage {
  rgba: Uint8Array
  width: number
  height: number
}

/** 把一张 PNG 写进系统剪贴板 */
export async function desktopCopyImage(props: { data: Uint8Array }): Promise<void> {
  const { writeImage } = await import('@tauri-apps/plugin-clipboard-manager')
  await writeImage(props.data)
}

/** 从系统剪贴板读取一张图片（无图片或权限不可用时返回 null） */
export async function desktopReadClipboardImage(): Promise<I_DesktopClipboardImage | null> {
  const { readImage } = await import('@tauri-apps/plugin-clipboard-manager')
  try {
    const img = await readImage()
    try {
      const [rgba, { width, height }] = await Promise.all([img.rgba(), img.size()])
      if (width <= 0 || height <= 0 || rgba.length === 0) return null
      return { rgba, width, height }
    } finally {
      await img.close().catch(() => {})
    }
  } catch {
    return null
  }
}

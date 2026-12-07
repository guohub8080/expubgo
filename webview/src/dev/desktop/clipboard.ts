/**
 * 桌面侧写系统剪贴板：走官方剪贴板插件。只放行写图片这一条命令（clipboard-manager:allow-write-image）；
 * 给的是 PNG 字节，解码靠壳子给核心开的 image-png 特性。
 * 只能经接缝（@dev/desktop）的守卫动态引入，不得被应用代码直接 import。
 */

/** 把一张 PNG 写进系统剪贴板 */
export async function desktopCopyImage(props: { data: Uint8Array }): Promise<void> {
  const { writeImage } = await import('@tauri-apps/plugin-clipboard-manager')
  await writeImage(props.data)
}

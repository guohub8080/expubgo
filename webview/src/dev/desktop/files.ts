/**
 * 桌面侧保存文件：先弹系统的「存储为」对话框，再把字节写到用户选中的位置（两个官方插件）。
 * 权限在 capabilities 里逐项放行：dialog:allow-save 与 fs:allow-write-file——对话框选中的路径由对话框插件
 * 自己加进文件插件的作用域，所以不必预先写死任何目录。
 * 只能经接缝（@dev/desktop）的守卫动态引入，不得被应用代码直接 import。
 */
import { isNil } from 'es-toolkit/predicate'

/** 保存文件：按扩展名自动匹配对话框标题与过滤器；返回保存路径，用户取消返回空串 */
export async function desktopSaveFile(props: { fileName: string; data: Uint8Array }): Promise<string> {
  const { save } = await import('@tauri-apps/plugin-dialog')
  const lower = props.fileName.toLowerCase()
  const filter = lower.endsWith('.svg')
    ? { title: '保存矢量 SVG', filters: [{ name: 'SVG 矢量图', extensions: ['svg'] }] }
    : lower.endsWith('.txt')
      ? { title: '保存文本文件', filters: [{ name: '文本文件', extensions: ['txt'] }] }
      : lower.endsWith('.csv')
        ? { title: '保存 CSV 文件', filters: [{ name: 'CSV 表格', extensions: ['csv'] }] }
        : { title: '保存图片', filters: [{ name: 'PNG 图片', extensions: ['png'] }] }
  const path = await save({
    title: filter.title,
    defaultPath: props.fileName,
    filters: filter.filters,
  })
  if (isNil(path)) return ''
  const { writeFile } = await import('@tauri-apps/plugin-fs')
  await writeFile(path, props.data)
  return path
}

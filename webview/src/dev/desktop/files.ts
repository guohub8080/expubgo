/**
 * 桌面侧保存文件：先弹系统的「存储为」对话框，再把字节写到用户选中的位置（两个官方插件）。
 * 权限在 capabilities 里逐项放行：dialog:allow-save 与 fs:allow-write-file——对话框选中的路径由对话框插件
 * 自己加进文件插件的作用域，所以不必预先写死任何目录。
 * 只能经接缝（@dev/desktop）的守卫动态引入，不得被应用代码直接 import。
 */
import { isNil } from 'es-toolkit/predicate'

/** 保存一张 PNG：返回保存到的路径；用户在对话框里取消返回空串 */
export async function desktopSaveFile(props: { fileName: string; data: Uint8Array }): Promise<string> {
  const { save } = await import('@tauri-apps/plugin-dialog')
  const path = await save({
    title: '保存封面',
    defaultPath: props.fileName,
    filters: [{ name: 'PNG 图片', extensions: ['png'] }],
  })
  if (isNil(path)) return ''
  const { writeFile } = await import('@tauri-apps/plugin-fs')
  await writeFile(path, props.data)
  return path
}

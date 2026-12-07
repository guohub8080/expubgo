/** 素材库页的小工具：类型标签、复制、上传时文件选择框认的类型 */
import toast from 'react-hot-toast'
import type { I_MaterialCount, T_MaterialType } from '@dev/wechatApi'

/** 素材类型的显示名 */
export const MATERIAL_TYPE_LABELS: Record<T_MaterialType, string> = {
  image: '图片',
  voice: '语音',
  video: '视频',
  news: '图文',
}

/** 某一类的素材数量；计数还没取到时返回 null */
export function materialCountOf(count: I_MaterialCount | null, type: T_MaterialType): number | null {
  return count === null ? null : count[type]
}

/** 素材的显示名：图片 / 语音 / 视频用上传时的文件名，图文素材用首篇标题 */
export function materialNameOf(item: { name: string; newsTitles: string[] }): string {
  if (item.name !== '') return item.name
  const firstTitle = item.newsTitles[0]
  return firstTitle === undefined || firstTitle === '' ? '未命名素材' : firstTitle
}

/** 上传时文件选择框认的类型（图片、语音、视频；图文素材不从这里传） */
export const MATERIAL_UPLOAD_ACCEPT = [
  'image/bmp', 'image/png', 'image/jpeg', 'image/gif',
  'audio/mpeg', 'audio/mp3', 'audio/x-ms-wma', 'audio/wav', 'audio/wave', 'audio/amr',
  'video/mp4',
].join(',')

/** 复制文本到剪贴板，成不成都给一句提示 */
export async function copyToClipboard(props: { value: string; label: string }): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.value)
    toast.success(`已复制${props.label}`)
  } catch {
    toast.error('复制失败')
  }
}

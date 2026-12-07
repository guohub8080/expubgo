/**
 * 右栏的非组件工具：样式常量、复制、列表挪位。
 */
import { cn } from '@shadcn/lib/utils.ts'
import toast from 'react-hot-toast'

/** 右栏输入框的统一尺寸（比默认矮一档，320px 宽的栏里能多放两个字段） */
export const inputClass = cn('h-8 text-sm')
export const textareaClass = cn('min-h-[68px] resize-y py-1.5 text-sm leading-relaxed')

/** 复制文本到剪贴板，成不成都给一句提示 */
export async function copyText(props: { value: string; label: string }): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.value)
    toast.success(`已复制${props.label}`)
  } catch {
    toast.error('复制失败')
  }
}

/** 把列表里的一项挪到另一个位置（不改原数组） */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list
  const next = [...list]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved as T)
  return next
}

/** 字节数 → 人话（KB / MB） */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

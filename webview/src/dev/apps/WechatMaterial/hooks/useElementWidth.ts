/**
 * 量一个元素的宽度（随窗口伸缩跟着变）。瀑布流要知道容器多宽，才知道排得开几列、每列多宽。
 * 首次在布局阶段就量好（useLayoutEffect），第一帧画出来时列数就已经是对的。
 */
import { useLayoutEffect, useState, type RefObject } from 'react'
import { isNil } from 'es-toolkit/predicate'

export function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const node = ref.current
    if (isNil(node)) return
    const update = () => setWidth(node.getBoundingClientRect().width)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref])

  return width
}

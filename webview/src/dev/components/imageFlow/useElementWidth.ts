/**
 * 量一个元素眼下多宽（像素），窗口伸缩、栏宽变化时跟着变。
 * 量的是排版宽度（clientWidth），不是缩放后的视觉宽度：弹出层进场时带缩放动画，
 * 按视觉宽度量会偏小，而动画结束时排版宽度没变、不会再来通知，排布就一直偏着。
 * 还没量到（第一次渲染到量完之间）是 0——按它算尺寸的排布在这一帧要先别摆，别塌。
 */
import { useLayoutEffect, useState, type RefObject } from 'react'
import { isNil } from 'es-toolkit/predicate'

export function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const node = ref.current
    if (isNil(node)) return
    const update = () => setWidth(node.clientWidth)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [ref])
  return width
}

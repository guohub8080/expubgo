import { isNil, isString } from 'es-toolkit/predicate'

export const IMG_POP_SIM_OPEN_EVENT = 'expub:img-pop-sim-open'

/** 供跨 iframe 预览页（如 html-dev）经 expub-article-img-click 触发同款图片查看器 */
export function openImgPopSim({ src }: { src: string; alt?: string | null }) {
  if (isNil(globalThis.window) || !isString(src) || src.trim() === '') return
  window.dispatchEvent(new CustomEvent(IMG_POP_SIM_OPEN_EVENT, { detail: { src: src.trim() } }))
}

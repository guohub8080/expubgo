/**
 * 贴封面的解析（非组件，热更新边界外）。
 * 素材库「复制地址 + ID」给的是两行（`ID: …` / `URL: …`），「复制 ID」只有一行；
 * 地址与 id 靠形态区分，顺序不限。
 */
import { isNotNil } from 'es-toolkit/predicate'

/** 贴进来的一张封面 */
export interface I_PastedCover {
  /** 素材库的素材 id；没认出来是空串 */
  mediaId: string
  /** 预览用的地址；没给是空串 */
  url: string
}

export function parseCoverPaste(text: string): I_PastedCover {
  let mediaId = ''
  let url = ''
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '') continue
    const idMatch = line.match(/^ID:\s*(\S+)$/i)
    if (isNotNil(idMatch)) {
      mediaId = idMatch[1]
      continue
    }
    const urlMatch = line.match(/^URL:\s*(\S+)$/i)
    if (isNotNil(urlMatch)) {
      url = urlMatch[1]
      continue
    }
    if (/^https?:\/\/\S+$/i.test(line)) url = line
    else if (mediaId === '') mediaId = line
  }
  return { mediaId, url }
}

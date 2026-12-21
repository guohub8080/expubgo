/**
 * 共享取色器纯色值解析工具：支持 #RGB、#RRGGBB、rgb(r,g,b) 归一为标准 #rrggbb。
 */
import { isNotNil } from 'es-toolkit/predicate'

const HEX6_RE = /^#[0-9a-fA-F]{6}$/
const HEX3_RE = /^#[0-9a-fA-F]{3}$/
const RGB_RE = /^rgba?\(\s*(\d{1,3})\s*[,，\s]\s*(\d{1,3})\s*[,，\s]\s*(\d{1,3})/i

/** 解析用户输入的 #RGB / #RRGGBB / rgb(r,g,b) 为标准 #rrggbb */
export function parseColorInput(raw: string): string | null {
  const trimmed = raw.trim()
  if (trimmed.length === 0) return null

  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
  if (HEX6_RE.test(withHash)) return withHash.toLowerCase()
  if (HEX3_RE.test(withHash)) {
    const [, r, g, b] = withHash
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }

  const rgb = RGB_RE.exec(trimmed)
  if (isNotNil(rgb)) {
    const ch = (n: string) =>
      Math.max(0, Math.min(255, Number.parseInt(n, 10)))
        .toString(16)
        .padStart(2, '0')
    return `#${ch(rgb[1])}${ch(rgb[2])}${ch(rgb[3])}`
  }

  return null
}

/** 将输入归一化为合法 #rrggbb（无效则回退 fallback） */
export function normalizeHexColor(raw: string, fallback = '#334155'): string {
  const parsed = parseColorInput(raw)
  return isNotNil(parsed) ? parsed : fallback
}

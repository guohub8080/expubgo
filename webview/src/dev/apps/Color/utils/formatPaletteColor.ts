import { formatOklch, parseHexColor, rgbaToHsla, rgbaToOklch } from './color'

export type PaletteColorFormat = 'hex' | 'hashHex' | 'rgb' | 'hsl' | 'oklch'

export const PALETTE_FORMAT_OPTIONS: ReadonlyArray<{
  value: PaletteColorFormat
  label: string
}> = [
  { value: 'hex', label: 'HEX' },
  { value: 'hashHex', label: '#HEX' },
  { value: 'rgb', label: 'RGB' },
  { value: 'hsl', label: 'HSL' },
  { value: 'oklch', label: 'OKLCH' },
]

export function formatPaletteColor(hex: string, formatType: PaletteColorFormat): string {
  const rgba = parseHexColor(hex)
  if (!rgba) return hex
  switch (formatType) {
    case 'hex':
      return hex.replace('#', '')
    case 'hashHex':
      return hex
    case 'rgb':
      return `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`
    case 'hsl': {
      const hsla = rgbaToHsla(rgba)
      return `hsl(${hsla.h}, ${hsla.s}%, ${hsla.l}%)`
    }
    case 'oklch':
      return formatOklch(rgbaToOklch(rgba))
    default:
      return hex
  }
}

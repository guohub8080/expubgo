/**
 * 「排版到 A4 纸上」纯前端矢量拼版引擎（210×297mm 标准 A4 比例）：
 * - 支持将单枚二维码按行列铺满整张 A4，或将多行批量生成的多个不同二维码依次拼版；
 * - 支持裁切虚线辅助线、每格下方可选编码文字说明；
 * - 输出标准矢量 SVG（可直接渲染实时预览、导出高清 300DPI A4 PNG，或拉起系统打印/另存为 PDF）。
 */
import { clamp, defaultTo } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import type { I_QrStyleConfig } from '../types'
import { renderStyledQrSvg } from './qrSvgRenderer.ts'

export interface I_A4PrintEntry {
  text: string
  caption?: string
}

export interface I_A4PrintConfig {
  cols: number
  rows: number
  isShowCutLines: boolean
  isShowCaption: boolean
  pageTitle: string
}

export interface I_A4SheetResult {
  svg: string
  width: number
  height: number
  cellCount: number
}

// 150 DPI A4 坐标系（210×297mm → 1240×1754px，兼顾打印锐度与导出速度）
const A4_WIDTH = 1240
const A4_HEIGHT = 1754

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 提取嵌套 SVG 的内部片段并给所有 id 加上唯一前缀，避免多格共页时 defs id 冲突 */
function namespaceSvgInner(svg: string, prefix: string): string {
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
  return inner
    .replace(/\bid="([^"]+)"/g, `id="${prefix}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`)
}

/** 构造标准 A4 拼版矢量 SVG */
export function buildA4PrintSheetSvg(props: {
  entries: I_A4PrintEntry[]
  style: I_QrStyleConfig
  config: I_A4PrintConfig
}): I_A4SheetResult {
  const { entries, style, config } = props
  const cols = clamp(Math.round(config.cols), 1, 6)
  const rows = clamp(Math.round(config.rows), 1, 8)
  const totalSlots = cols * rows

  const marginX = 68
  const hasHeader = config.pageTitle.trim() !== ''
  const marginTop = hasHeader ? 116 : 68
  const marginBottom = 64
  const gapX = 24
  const gapY = 24

  const usableW = A4_WIDTH - marginX * 2 - gapX * (cols - 1)
  const usableH = A4_HEIGHT - marginTop - marginBottom - gapY * (rows - 1)
  const cellW = usableW / cols
  const cellH = usableH / rows

  const fontStack = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif'
  const parts: string[] = [
    `<rect x="0" y="0" width="${A4_WIDTH}" height="${A4_HEIGHT}" fill="#FFFFFF"/>`,
  ]

  if (hasHeader) {
    parts.push(
      `<text x="${A4_WIDTH / 2}" y="76" text-anchor="middle" font-family='${fontStack}' font-size="28" font-weight="700" fill="#111827">${escapeXml(config.pageTitle.trim().slice(0, 36))}</text>`,
    )
  }

  // 若只传 1 条内容，则平铺填满整页；若传多条批量内容，则依次排布
  const slotEntries: I_A4PrintEntry[] =
    entries.length === 1
      ? Array.from({ length: totalSlots }, () => entries[0])
      : entries.slice(0, totalSlots)

  // 相同文本复用渲染结果以加速整页重复拼版
  const renderCache = new Map<string, ReturnType<typeof renderStyledQrSvg>>()

  slotEntries.forEach((entry, idx) => {
    const col = idx % cols
    const row = Math.floor(idx / cols)
    const cx = marginX + col * (cellW + gapX)
    const cy = marginTop + row * (cellH + gapY)

    if (config.isShowCutLines) {
      parts.push(
        `<rect x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" width="${cellW.toFixed(1)}" height="${cellH.toFixed(1)}" rx="6" fill="none" stroke="#CBD5E1" stroke-width="1.4" stroke-dasharray="6 5"/>`,
      )
    }

    let rendered = renderCache.get(entry.text)
    if (isNil(rendered)) {
      rendered = renderStyledQrSvg({ text: entry.text, style })
      renderCache.set(entry.text, rendered)
    }

    const innerPad = Math.min(cellW, cellH) * 0.08
    const captionH = config.isShowCaption ? Math.max(24, Math.min(34, cellH * 0.14)) : 0
    const availW = cellW - innerPad * 2
    const availH = cellH - innerPad * 2 - captionH
    const scale = Math.min(availW / rendered.width, availH / rendered.height)
    const drawW = rendered.width * scale
    const drawH = rendered.height * scale
    const drawX = cx + (cellW - drawW) / 2
    const drawY = cy + innerPad + (availH - drawH) / 2

    const inner = namespaceSvgInner(rendered.svg, `a4-c${idx}`)
    parts.push(
      `<svg x="${drawX.toFixed(1)}" y="${drawY.toFixed(1)}" width="${drawW.toFixed(1)}" height="${drawH.toFixed(1)}" viewBox="0 0 ${rendered.width} ${rendered.height}">${inner}</svg>`,
    )

    if (config.isShowCaption) {
      const labelText = defaultTo(entry.caption, entry.text).trim()
      const maxChars = Math.max(10, Math.floor(availW / 11))
      const clipped =
        labelText.length > maxChars ? `${labelText.slice(0, maxChars - 1)}…` : labelText
      const fontSize = clamp(Math.round(captionH * 0.46), 11, 16)
      parts.push(
        `<text x="${(cx + cellW / 2).toFixed(1)}" y="${(cy + cellH - innerPad * 0.7).toFixed(1)}" text-anchor="middle" font-family='${fontStack}' font-size="${fontSize}" font-weight="500" fill="#334155">${escapeXml(clipped)}</text>`,
      )
    }
  })

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${A4_WIDTH} ${A4_HEIGHT}" width="${A4_WIDTH}" height="${A4_HEIGHT}">`,
    parts.join(''),
    '</svg>',
  ].join('')

  return {
    svg,
    width: A4_WIDTH,
    height: A4_HEIGHT,
    cellCount: slotEntries.length,
  }
}

/** 通过隐藏打印 iframe 拉起系统 A4 打印对话框（可直打或另存为 PDF） */
export function triggerA4BrowserPrint(a4Svg: string, title = 'ExPubGo A4 二维码拼版'): void {
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument
  const win = iframe.contentWindow
  if (isNil(doc) || isNil(win)) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeXml(title)}</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  html, body { margin: 0; padding: 0; width: 210mm; height: 297mm; background: #fff; }
  svg { display: block; width: 210mm; height: 297mm; }
</style>
</head>
<body>${a4Svg}</body>
</html>`)
  doc.close()

  window.setTimeout(() => {
    win.focus()
    win.print()
    window.setTimeout(() => iframe.remove(), 1200)
  }, 180)
}

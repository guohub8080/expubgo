/**
 * 词云矢量 SVG 装配与多格式导出工具（SVG / PNG / JPEG / PDF / WebM 生长动画）。
 * 完整支持单词纯色圆角背景框（solid）与书法田字格/米字格（grid）。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isFunction, isNil, isNotNil } from 'es-toolkit/predicate'
import type { ExportFormat, ExportPreset, PlacedOverlayImage } from '../types'
import { pickContrastTextColor } from './color'
import type { EngineResult, PlacedTag, PlacedTagFrame } from './engine'
import { transformBBox, type Mat } from './matrix'

export interface SvgExportOptions {
  isKeepBackground?: boolean
  backgroundColor?: string
  backgroundColorAlpha?: number
  isKeepShape?: boolean
  shapeImageHref?: string
  shapeImageAlpha?: number
  firstMatrix?: Mat
  colorEmphasis?: number
  overlayImages?: readonly PlacedOverlayImage[]
  selectedIdx?: number
  isInteractive?: boolean
  isIncludePadding?: boolean
}

function matToSvg(m: Mat): string {
  return `matrix(${m[0][0]} ${m[1][0]} ${m[0][1]} ${m[1][1]} ${m[0][2]} ${m[1][2]})`
}

export function emphasisOpacity(a: Mat, b: Mat, n: number): number {
  const area = (x: Mat) => Math.abs(x[0][0] * x[1][1] - x[0][1] * x[1][0])
  if (n === 0) return 1
  const areaA = area(a)
  if (areaA <= 0) return 1
  return Math.max(Math.pow(area(b) / areaA, n / 200), 0.2)
}

function renderFrameSvg(
  frame: PlacedTagFrame,
  wordFill: string,
): { svg: string; textFill: string } {
  if (frame.kind === 'solid') {
    const boxFill = defaultTo(frame.bgColor, wordFill)
    const textFill =
      isNotNil(frame.bgColor) && frame.bgColor !== wordFill
        ? wordFill
        : pickContrastTextColor(boxFill)
    const rx = frame.radius > 0 ? ` rx="${frame.radius.toFixed(1)}"` : ''
    const svg = `<rect x="${frame.x.toFixed(1)}" y="${frame.y.toFixed(1)}" width="${frame.width.toFixed(1)}" height="${frame.height.toFixed(1)}"${rx} fill="${boxFill}"/>`
    return { svg, textFill }
  }

  // 书法田字格 / 米字格
  const bgFill = defaultTo(frame.bgColor, '#eef8f6')
  const border = defaultTo(frame.borderColor, '#334155')
  const cells = Math.max(1, frame.cellCount)
  const cellW = frame.isVertical ? frame.width : frame.width / cells
  const cellH = frame.isVertical ? frame.height / cells : frame.height
  const strokeW = Math.max(12, Math.min(cellW, cellH) * 0.022)
  const dashW = Math.max(8, strokeW * 0.72)
  const dashPattern = `${(dashW * 4.5).toFixed(0)} ${(dashW * 3.5).toFixed(0)}`

  const parts: string[] = [
    `<rect x="${frame.x.toFixed(1)}" y="${frame.y.toFixed(1)}" width="${frame.width.toFixed(1)}" height="${frame.height.toFixed(1)}" fill="${bgFill}" stroke="${border}" stroke-width="${strokeW.toFixed(1)}"/>`,
  ]

  for (let i = 0; i < cells; i += 1) {
    const cx0 = frame.isVertical ? frame.x : frame.x + i * cellW
    const cy0 = frame.isVertical ? frame.y + i * cellH : frame.y
    const midX = cx0 + cellW / 2
    const midY = cy0 + cellH / 2

    // 内部分隔实线
    if (i > 0) {
      if (frame.isVertical) {
        parts.push(
          `<line x1="${frame.x.toFixed(1)}" y1="${cy0.toFixed(1)}" x2="${(frame.x + frame.width).toFixed(1)}" y2="${cy0.toFixed(1)}" stroke="${border}" stroke-width="${strokeW.toFixed(1)}"/>`,
        )
      } else {
        parts.push(
          `<line x1="${cx0.toFixed(1)}" y1="${frame.y.toFixed(1)}" x2="${cx0.toFixed(1)}" y2="${(frame.y + frame.height).toFixed(1)}" stroke="${border}" stroke-width="${strokeW.toFixed(1)}"/>`,
        )
      }
    }

    // 十字中心虚线（田字格）
    parts.push(
      `<line x1="${midX.toFixed(1)}" y1="${cy0.toFixed(1)}" x2="${midX.toFixed(1)}" y2="${(cy0 + cellH).toFixed(1)}" stroke="${border}" stroke-opacity="0.42" stroke-width="${dashW.toFixed(1)}" stroke-dasharray="${dashPattern}"/>`,
      `<line x1="${cx0.toFixed(1)}" y1="${midY.toFixed(1)}" x2="${(cx0 + cellW).toFixed(1)}" y2="${midY.toFixed(1)}" stroke="${border}" stroke-opacity="0.42" stroke-width="${dashW.toFixed(1)}" stroke-dasharray="${dashPattern}"/>`,
    )

    // 对角虚线（米字格）
    if (frame.gridStyle === 'mi') {
      parts.push(
        `<line x1="${cx0.toFixed(1)}" y1="${cy0.toFixed(1)}" x2="${(cx0 + cellW).toFixed(1)}" y2="${(cy0 + cellH).toFixed(1)}" stroke="${border}" stroke-opacity="0.32" stroke-width="${dashW.toFixed(1)}" stroke-dasharray="${dashPattern}"/>`,
        `<line x1="${(cx0 + cellW).toFixed(1)}" y1="${cy0.toFixed(1)}" x2="${cx0.toFixed(1)}" y2="${(cy0 + cellH).toFixed(1)}" stroke="${border}" stroke-opacity="0.32" stroke-width="${dashW.toFixed(1)}" stroke-dasharray="${dashPattern}"/>`,
      )
    }
  }

  return { svg: parts.join(''), textFill: wordFill }
}

/** 单词 → SVG `<g>` */
export function tagToSvg(
  tag: PlacedTag,
  opts: SvgExportOptions = {},
  index = -1,
  firstMatrix?: Mat,
): string {
  const first = defaultTo(firstMatrix, tag.matrix)
  const n = defaultTo(opts.colorEmphasis, 1)
  const opacity = emphasisOpacity(first, tag.matrix, n)
  const frameRendered = isNotNil(tag.frame) ? renderFrameSvg(tag.frame, tag.fill) : null
  const textFill = isNotNil(frameRendered) ? frameRendered.textFill : tag.fill

  const glyphPaths = tag.glyphs
    .map((g) => {
      const d = defaultTo(tag.outlines[g.glyph], defaultTo(g.path, ''))
      if (d.length === 0) return ''
      return `<path d="${d}" fill="${textFill}" transform="translate(${g.x} ${g.y})"/>`
    })
    .filter(Boolean)
    .join('')

  const dataAttr = opts.isInteractive && index >= 0 ? ` data-widx="${index}"` : ''
  const cursorStyle = opts.isInteractive ? ' style="cursor:move"' : ''
  const hitRect = opts.isInteractive
    ? `<rect x="${tag.bbox.x.toFixed(1)}" y="${tag.bbox.y.toFixed(1)}" width="${tag.bbox.width.toFixed(1)}" height="${tag.bbox.height.toFixed(1)}" fill="rgba(0,0,0,0)"/>`
    : ''
  const selectionOutline =
    opts.isInteractive && opts.selectedIdx === index
      ? `<rect x="${tag.bbox.x.toFixed(1)}" y="${tag.bbox.y.toFixed(1)}" width="${tag.bbox.width.toFixed(1)}" height="${tag.bbox.height.toFixed(1)}" fill="none" stroke="#2563eb" stroke-width="${Math.max(16, Math.min(tag.bbox.width, tag.bbox.height) * 0.035).toFixed(1)}" stroke-dasharray="40 24"/>`
      : ''

  return `<g${dataAttr} opacity="${opacity.toFixed(4)}" transform="${matToSvg(tag.matrix)}"${cursorStyle}>${hitRect}${isNotNil(frameRendered) ? frameRendered.svg : ''}${glyphPaths}${selectionOutline}</g>`
}

/** 计算一组已放置词的紧致外接 viewBox */
export function computeTagsViewBox(
  tags: readonly PlacedTag[],
  fallbackWidth = 260,
  fallbackHeight = 260,
): { x: number; y: number; width: number; height: number } {
  if (tags.length === 0) {
    return { x: 0, y: 0, width: fallbackWidth, height: fallbackHeight }
  }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const t of tags) {
    const tb = transformBBox(t.bbox, t.matrix)
    minX = Math.min(minX, tb.x)
    minY = Math.min(minY, tb.y)
    maxX = Math.max(maxX, tb.x + tb.width)
    maxY = Math.max(maxY, tb.y + tb.height)
  }
  if (!Number.isFinite(minX)) {
    return { x: 0, y: 0, width: fallbackWidth, height: fallbackHeight }
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  }
}

/** 整图 SVG 装配（兼顾交互编辑态与无水印纯净导出态） */
export function buildSvg(result: EngineResult, opts: SvgExportOptions = {}): string {
  const rawVb = result.viewBox
  const pad = opts.isIncludePadding ? Math.max(rawVb.width, rawVb.height) * 0.04 : 6
  const vbX = rawVb.x - pad
  const vbY = rawVb.y - pad
  const vbW = Math.max(1, rawVb.width + pad * 2)
  const vbH = Math.max(1, rawVb.height + pad * 2)

  const parts: string[] = []
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}" width="${Math.round(vbW * 3)}" height="${Math.round(vbH * 3)}">`,
  )

  if (opts.isKeepBackground && defaultTo(opts.backgroundColorAlpha, 0) > 0) {
    const bgColor = defaultTo(opts.backgroundColor, '#ffffff')
    parts.push(
      `<rect x="${vbX.toFixed(2)}" y="${vbY.toFixed(2)}" width="${vbW.toFixed(2)}" height="${vbH.toFixed(2)}" fill="${bgColor}"/>`,
    )
  }

  if (opts.isKeepShape && isNotNil(opts.shapeImageHref) && opts.shapeImageHref.length > 0) {
    parts.push(
      `<image href="${opts.shapeImageHref}" x="${rawVb.x.toFixed(2)}" y="${rawVb.y.toFixed(2)}" width="${rawVb.width.toFixed(2)}" height="${rawVb.height.toFixed(2)}" preserveAspectRatio="xMidYMid meet" opacity="${defaultTo(opts.shapeImageAlpha, 0.25)}"/>`,
    )
  }

  const overlayImages = defaultTo(opts.overlayImages, [])
  overlayImages.forEach((img, idx) => {
    const selIdx = idx + 100000
    const dataAttr = opts.isInteractive ? ` data-iidx="${idx}" style="cursor:move"` : ''
    parts.push(
      `<image${dataAttr} href="${img.href}" x="${img.x.toFixed(1)}" y="${img.y.toFixed(1)}" width="${img.w.toFixed(1)}" height="${img.h.toFixed(1)}"/>`,
    )
    if (opts.isInteractive && opts.selectedIdx === selIdx) {
      parts.push(
        `<rect x="${img.x.toFixed(1)}" y="${img.y.toFixed(1)}" width="${img.w.toFixed(1)}" height="${img.h.toFixed(1)}" fill="none" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="4 3"/>`,
      )
    }
  })

  const first = result.tags[0]?.matrix
  result.tags.forEach((tag, idx) => {
    parts.push(tagToSvg(tag, opts, idx, first))
  })

  parts.push('</svg>')
  return parts.join('')
}

const EXPORT_PRESET_DIMS: Record<ExportPreset, [number, number]> = {
  original: [1600, 1200],
  wechat: [900, 383],
  ppt: [1280, 720],
  wall: [1920, 1080],
  a3: [3508, 2480],
}

function triggerDownload(url: string, filename: string): void {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
}

/** 导出 SVG / PNG / JPEG / 单页 PDF */
export function exportWordCloudFile(options: {
  svg: string
  format: ExportFormat
  preset: ExportPreset
  quality: number
  isPad: boolean
  isBgTransparent: boolean
  backgroundColor: string
}): void {
  const { svg, format, preset, quality, isPad, isBgTransparent, backgroundColor } = options
  if (svg.length === 0) return

  if (format === 'svg') {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    triggerDownload(url, 'expub-wordcloud.svg')
    globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.onload = () => {
    const dims = defaultTo(EXPORT_PRESET_DIMS[preset], [1600, 1200])
    const q = Math.max(1, quality)
    const pad = isPad ? Math.round(dims[0] * 0.04) : 0
    const canvas = document.createElement('canvas')
    canvas.width = dims[0] * q
    canvas.height = dims[1] * q
    const ctx = canvas.getContext('2d')
    if (isNil(ctx)) {
      URL.revokeObjectURL(url)
      return
    }
    if (!isBgTransparent || format === 'jpeg' || format === 'pdf') {
      ctx.fillStyle = format === 'jpeg' || format === 'pdf'
        ? isBgTransparent
          ? '#ffffff'
          : backgroundColor
        : backgroundColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    const vbMatch = svg.match(/viewBox="([\d.\-\s]+)"/)
    const vb = isNotNil(vbMatch)
      ? vbMatch[1].trim().split(/\s+/).map(Number)
      : [0, 0, dims[0], dims[1]]
    const innerW = canvas.width - 2 * pad * q
    const innerH = canvas.height - 2 * pad * q
    const fitScale = Math.min(innerW / vb[2], innerH / vb[3]) * 0.94
    const drawW = vb[2] * fitScale
    const drawH = vb[3] * fitScale
    ctx.drawImage(img, (canvas.width - drawW) / 2, (canvas.height - drawH) / 2, drawW, drawH)

    const mime = format === 'png' ? 'image/png' : 'image/jpeg'
    const dataUrl = canvas.toDataURL(mime, 0.94)

    if (format === 'pdf') {
      const jpegStr = atob(dataUrl.split(',')[1])
      const bytes = new Uint8Array(jpegStr.length)
      for (let i = 0; i < jpegStr.length; i += 1) bytes[i] = jpegStr.charCodeAt(i)
      const W = dims[0]
      const H = dims[1]
      const parts: Uint8Array[] = []
      const offs: number[] = []
      let pos = 0
      const encoder = new TextEncoder()
      const push = (chunk: string | Uint8Array) => {
        const buf = chunk instanceof Uint8Array ? chunk : encoder.encode(chunk)
        parts.push(buf)
        pos += buf.length
      }
      const objOff = (body: string) => {
        offs.push(pos)
        push(body)
      }
      push('%PDF-1.4\n')
      objOff('1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n')
      objOff('2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n')
      objOff(
        `3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Resources<</XObject<</Im0 4 0 R>>>>/Contents 5 0 R>>endobj\n`,
      )
      offs.push(pos)
      push(
        `4 0 obj<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${bytes.length}>>stream\n`,
      )
      push(bytes)
      push('\nendstream endobj\n')
      const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`
      objOff(`5 0 obj<</Length ${content.length}>>stream\n${content}\nendstream endobj\n`)
      const xrefPos = pos
      let xref = 'xref\n0 6\n0000000000 65535 f \n'
      for (const o of offs) xref += `${String(o).padStart(10, '0')} 00000 n \n`
      push(`${xref}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xrefPos}\n%%EOF`)
      const total = new Uint8Array(pos)
      let offset = 0
      for (const part of parts) {
        total.set(part, offset)
        offset += part.length
      }
      const pdfUrl = URL.createObjectURL(new Blob([total], { type: 'application/pdf' }))
      triggerDownload(pdfUrl, 'expub-wordcloud.pdf')
      globalThis.setTimeout(() => URL.revokeObjectURL(pdfUrl), 1000)
      URL.revokeObjectURL(url)
      return
    }

    triggerDownload(dataUrl, `expub-wordcloud.${format === 'jpeg' ? 'jpg' : 'png'}`)
    URL.revokeObjectURL(url)
  }
  img.onerror = () => {
    URL.revokeObjectURL(url)
  }
  img.src = url
}

/** 导出逐词生长动图（WebM 视频） */
export function exportWordCloudWebm(options: {
  tags: readonly PlacedTag[]
  viewBox: { x: number; y: number; width: number; height: number }
  isBgTransparent: boolean
  backgroundColor: string
  colorEmphasis: number
}): void {
  const { tags, viewBox, isBgTransparent, backgroundColor, colorEmphasis } = options
  if (tags.length === 0 || isNil(globalThis.MediaRecorder)) return

  const canvas = document.createElement('canvas')
  canvas.width = 960
  canvas.height = 720
  const ctx = canvas.getContext('2d')
  if (isNil(ctx)) return

  const stream = canvas.captureStream(15)
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm'
  const recorder = new MediaRecorder(stream, { mimeType: mime })
  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }
  recorder.onstop = () => {
    const webmUrl = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }))
    triggerDownload(webmUrl, 'expub-wordcloud.webm')
    globalThis.setTimeout(() => URL.revokeObjectURL(webmUrl), 2000)
  }
  recorder.start()

  const fitScale = Math.min(880 / Math.max(1, viewBox.width), 640 / Math.max(1, viewBox.height))
  const ox = (canvas.width - viewBox.width * fitScale) / 2 - viewBox.x * fitScale
  const oy = (canvas.height - viewBox.height * fitScale) / 2 - viewBox.y * fitScale
  const firstMatrix = tags[0].matrix

  const drawFrame = (upTo: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.fillStyle = isBgTransparent ? '#ffffff' : backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    for (let i = 0; i < Math.min(upTo, tags.length); i += 1) {
      const t = tags[i]
      const m = t.matrix
      ctx.setTransform(
        m[0][0] * fitScale,
        m[1][0] * fitScale,
        m[0][1] * fitScale,
        m[1][1] * fitScale,
        m[0][2] * fitScale + ox,
        m[1][2] * fitScale + oy,
      )
      ctx.globalAlpha = emphasisOpacity(firstMatrix, t.matrix, colorEmphasis)

      let textFill = t.fill
      if (isNotNil(t.frame)) {
        if (t.frame.kind === 'solid') {
          const boxFill = defaultTo(t.frame.bgColor, t.fill)
          textFill =
            isNotNil(t.frame.bgColor) && t.frame.bgColor !== t.fill
              ? t.fill
              : pickContrastTextColor(boxFill)
          ctx.fillStyle = boxFill
          ctx.beginPath()
          if (isFunction(ctx.roundRect)) {
            ctx.roundRect(t.frame.x, t.frame.y, t.frame.width, t.frame.height, t.frame.radius)
          } else {
            ctx.rect(t.frame.x, t.frame.y, t.frame.width, t.frame.height)
          }
          ctx.fill()
        } else {
          ctx.fillStyle = defaultTo(t.frame.bgColor, '#eef8f6')
          ctx.strokeStyle = defaultTo(t.frame.borderColor, '#334155')
          ctx.lineWidth = Math.max(12, Math.min(t.frame.width, t.frame.height) * 0.022)
          ctx.fillRect(t.frame.x, t.frame.y, t.frame.width, t.frame.height)
          ctx.strokeRect(t.frame.x, t.frame.y, t.frame.width, t.frame.height)
        }
      }

      ctx.fillStyle = textFill
      for (const g of t.glyphs) {
        const d = defaultTo(t.outlines[g.glyph], defaultTo(g.path, ''))
        if (d.length === 0) continue
        const tk = d.split(/\s+/)
        const path2d = new Path2D()
        for (let k = 0; k < tk.length; k += 1) {
          const c = tk[k]
          if (c === 'M') path2d.moveTo(Number(tk[++k]) + g.x, Number(tk[++k]) + g.y)
          else if (c === 'L') path2d.lineTo(Number(tk[++k]) + g.x, Number(tk[++k]) + g.y)
          else if (c === 'C') {
            path2d.bezierCurveTo(
              Number(tk[++k]) + g.x,
              Number(tk[++k]) + g.y,
              Number(tk[++k]) + g.x,
              Number(tk[++k]) + g.y,
              Number(tk[++k]) + g.x,
              Number(tk[++k]) + g.y,
            )
          } else if (c === 'Q') {
            path2d.quadraticCurveTo(
              Number(tk[++k]) + g.x,
              Number(tk[++k]) + g.y,
              Number(tk[++k]) + g.x,
              Number(tk[++k]) + g.y,
            )
          } else if (c === 'Z') {
            path2d.closePath()
          }
        }
        ctx.fill(path2d)
      }
    }
  }

  let count = 0
  const step = Math.max(1, Math.ceil(tags.length / 36))
  const timer = globalThis.setInterval(() => {
    drawFrame(count)
    count += step
    if (count > tags.length + 6) {
      globalThis.clearInterval(timer)
      recorder.stop()
    }
  }, 80)
}

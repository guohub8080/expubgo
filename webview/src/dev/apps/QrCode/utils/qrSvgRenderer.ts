/**
 * 高定草料风二维码矩阵渲染器：
 * 基于 `qrcode` 原始布尔矩阵生成纯矢量 SVG（支持方块/圆角/圆点/液态/菱形码点、
 * 4 种码眼与独立配色、线性渐变、透明背景、Logo 挖空嵌入、4 种草料外框与标语），
 * 并支持高分辨率光栅化为 PNG Blob / Uint8Array（复制到剪贴板或本地保存）。
 */
import QRCode from 'qrcode'
import { clamp } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import type { I_QrStyleConfig, T_QrDotStyle, T_QrEyeStyle } from '../types'

export interface I_RenderedQrResult {
  svg: string
  width: number
  height: number
  moduleCount: number
  version: number
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 判定坐标 (r, c) 是否属于 3 个 7×7 定位码眼之一 */
function isInFinderPattern(r: number, c: number, size: number): boolean {
  const inTopLeft = r < 7 && c < 7
  const inTopRight = r < 7 && c >= size - 7
  const inBottomLeft = r >= size - 7 && c < 7
  return inTopLeft || inTopRight || inBottomLeft
}

/** 判定坐标 (r, c) 是否落入中心 Logo 挖空安全区 */
function isInLogoCutout(
  r: number,
  c: number,
  size: number,
  hasLogo: boolean,
  logoScale: number,
): boolean {
  if (!hasLogo) return false
  const cutoutModules = Math.ceil(size * clamp(logoScale, 0.14, 0.28)) + 1
  const half = cutoutModules / 2
  const center = size / 2
  return (
    c + 0.5 >= center - half &&
    c + 0.5 <= center + half &&
    r + 0.5 >= center - half &&
    r + 0.5 <= center + half
  )
}

/** 绘制单个数据码点（unit = 单个模块像素边长） */
function renderDataModule(props: {
  r: number
  c: number
  x: number
  y: number
  unit: number
  style: T_QrDotStyle
  isDarkAt: (row: number, col: number) => boolean
}): string {
  const { r, c, x, y, unit, style, isDarkAt } = props
  const u = unit
  const px = x
  const py = y

  if (style === 'square') {
    // 仅向相邻暗格方向外扩 0.8 像素消除 WebKit/Skia 亚像素抗锯齿白缝，绝不侵入白格边缘
    const bleedR = isDarkAt(r, c + 1) ? 0.8 : 0
    const bleedB = isDarkAt(r + 1, c) ? 0.8 : 0
    const w = Number((u + bleedR).toFixed(2))
    const h = Number((u + bleedB).toFixed(2))
    return `<rect x="${px}" y="${py}" width="${w}" height="${h}"/>`
  }

  if (style === 'dots') {
    const radius = Number((u * 0.43).toFixed(2))
    const cx = Number((px + u / 2).toFixed(2))
    const cy = Number((py + u / 2).toFixed(2))
    return `<circle cx="${cx}" cy="${cy}" r="${radius}"/>`
  }

  if (style === 'diamond') {
    const cx = Number((px + u / 2).toFixed(2))
    const cy = Number((py + u / 2).toFixed(2))
    const pad = u * 0.06
    const x1 = Number((px + pad).toFixed(2))
    const x2 = Number((px + u - pad).toFixed(2))
    const y1 = Number((py + pad).toFixed(2))
    const y2 = Number((py + u - pad).toFixed(2))
    return `<polygon points="${cx},${y1} ${x2},${cy} ${cx},${y2} ${x1},${cy}"/>`
  }

  if (style === 'rounded') {
    const inset = u * 0.08
    const w = Number((u - inset * 2).toFixed(2))
    const rx = Number((w * 0.34).toFixed(2))
    return `<rect x="${Number((px + inset).toFixed(2))}" y="${Number((py + inset).toFixed(2))}" width="${w}" height="${w}" rx="${rx}"/>`
  }

  // liquid（液态粘连）：根据四邻域动态决定四角圆角，仅向相邻暗格方向做微外扩消除白缝
  const top = isDarkAt(r - 1, c)
  const right = isDarkAt(r, c + 1)
  const bottom = isDarkAt(r + 1, c)
  const left = isDarkAt(r, c - 1)
  const rad = Number((u * 0.46).toFixed(2))
  const tl = !top && !left ? rad : 0
  const tr = !top && !right ? rad : 0
  const br = !bottom && !right ? rad : 0
  const bl = !bottom && !left ? rad : 0
  const x0 = px
  const y0 = py
  const x1 = Number((px + u + (right ? 0.8 : 0)).toFixed(2))
  const y1 = Number((py + u + (bottom ? 0.8 : 0)).toFixed(2))

  const d = [
    `M${(x0 + tl).toFixed(2)},${y0.toFixed(2)}`,
    `H${(x1 - tr).toFixed(2)}`,
    tr > 0 ? `Q${x1.toFixed(2)},${y0.toFixed(2)} ${x1.toFixed(2)},${(y0 + tr).toFixed(2)}` : '',
    `V${(y1 - br).toFixed(2)}`,
    br > 0 ? `Q${x1.toFixed(2)},${y1.toFixed(2)} ${(x1 - br).toFixed(2)},${y1.toFixed(2)}` : '',
    `H${(x0 + bl).toFixed(2)}`,
    bl > 0 ? `Q${x0.toFixed(2)},${y1.toFixed(2)} ${x0.toFixed(2)},${(y1 - bl).toFixed(2)}` : '',
    `V${(y0 + tl).toFixed(2)}`,
    tl > 0 ? `Q${x0.toFixed(2)},${y0.toFixed(2)} ${(x0 + tl).toFixed(2)},${y0.toFixed(2)}` : '',
    'Z',
  ]
    .filter((seg) => seg !== '')
    .join(' ')

  return `<path d="${d}"/>`
}

/** 绘制单个 7×7 码眼（外框 + 3×3 内芯） */
function renderFinderEye(props: {
  x: number
  y: number
  unit: number
  style: T_QrEyeStyle
  outerFill: string
  innerFill: string
}): string {
  const { x, y, unit, style, outerFill, innerFill } = props
  const outerSize = unit * 7
  const strokeW = unit
  const halfStroke = strokeW / 2
  const innerOffset = unit * 2
  const innerSize = unit * 3

  if (style === 'circle') {
    const cx = Number((x + outerSize / 2).toFixed(3))
    const cy = Number((y + outerSize / 2).toFixed(3))
    const outerR = Number((outerSize / 2 - halfStroke).toFixed(3))
    const innerR = Number((innerSize / 2).toFixed(3))
    return [
      `<circle cx="${cx}" cy="${cy}" r="${outerR}" fill="none" stroke="${outerFill}" stroke-width="${strokeW.toFixed(3)}"/>`,
      `<circle cx="${cx}" cy="${cy}" r="${innerR}" fill="${innerFill}"/>`,
    ].join('')
  }

  if (style === 'leaf') {
    // 液滴 / 树叶造型：左上与右下大圆角，右上与左下微圆角
    const x0 = x + halfStroke
    const y0 = y + halfStroke
    const s = outerSize - strokeW
    const big = s * 0.42
    const small = s * 0.1
    const outerPath = buildAsymmetricRoundedRectPath(x0, y0, s, s, big, small, big, small)

    const ix0 = x + innerOffset
    const iy0 = y + innerOffset
    const iBig = innerSize * 0.44
    const iSmall = innerSize * 0.12
    const innerPath = buildAsymmetricRoundedRectPath(
      ix0,
      iy0,
      innerSize,
      innerSize,
      iBig,
      iSmall,
      iBig,
      iSmall,
    )
    return [
      `<path d="${outerPath}" fill="none" stroke="${outerFill}" stroke-width="${strokeW.toFixed(3)}"/>`,
      `<path d="${innerPath}" fill="${innerFill}"/>`,
    ].join('')
  }

  const outerRx = style === 'rounded' ? Number((unit * 1.4).toFixed(3)) : 0
  const innerRx = style === 'rounded' ? Number((unit * 0.85).toFixed(3)) : 0
  const strokeBox = Number((outerSize - strokeW).toFixed(3))

  return [
    `<rect x="${Number((x + halfStroke).toFixed(3))}" y="${Number((y + halfStroke).toFixed(3))}" width="${strokeBox}" height="${strokeBox}" rx="${outerRx}" fill="none" stroke="${outerFill}" stroke-width="${strokeW.toFixed(3)}"/>`,
    `<rect x="${Number((x + innerOffset).toFixed(3))}" y="${Number((y + innerOffset).toFixed(3))}" width="${Number(innerSize.toFixed(3))}" height="${Number(innerSize.toFixed(3))}" rx="${innerRx}" fill="${innerFill}"/>`,
  ].join('')
}

function buildAsymmetricRoundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
): string {
  const x1 = x + w
  const y1 = y + h
  return [
    `M${(x + tl).toFixed(3)},${y.toFixed(3)}`,
    `H${(x1 - tr).toFixed(3)}`,
    `Q${x1.toFixed(3)},${y.toFixed(3)} ${x1.toFixed(3)},${(y + tr).toFixed(3)}`,
    `V${(y1 - br).toFixed(3)}`,
    `Q${x1.toFixed(3)},${y1.toFixed(3)} ${(x1 - br).toFixed(3)},${y1.toFixed(3)}`,
    `H${(x + bl).toFixed(3)}`,
    `Q${x.toFixed(3)},${y1.toFixed(3)} ${x.toFixed(3)},${(y1 - bl).toFixed(3)}`,
    `V${(y + tl).toFixed(3)}`,
    `Q${x.toFixed(3)},${y.toFixed(3)} ${(x + tl).toFixed(3)},${y.toFixed(3)}`,
    'Z',
  ].join(' ')
}

function renderLogoOverlay(props: {
  qrOriginX: number
  qrOriginY: number
  qrSide: number
  style: I_QrStyleConfig
}): string {
  const { qrOriginX, qrOriginY, qrSide, style } = props
  if (style.logoType === 'none') return ''
  if (style.logoType === 'custom' && style.customLogoDataUrl.trim() === '') return ''

  const scale = clamp(style.logoScale, 0.14, 0.28)
  const logoSize = qrSide * scale
  const pad = logoSize * 0.14
  const boxSize = logoSize + pad * 2
  const boxX = qrOriginX + (qrSide - boxSize) / 2
  const boxY = qrOriginY + (qrSide - boxSize) / 2
  const imgX = qrOriginX + (qrSide - logoSize) / 2
  const imgY = qrOriginY + (qrSide - logoSize) / 2
  const boxRx = clamp(style.logoRadius, 0, 50) * (boxSize / 100)
  const imgRx = clamp(style.logoRadius, 0, 50) * (logoSize / 100)
  const bgFill = style.isTransparentBg ? '#FFFFFF' : style.bgColor

  if (style.logoType === 'wechat') {
    const cx = imgX + logoSize / 2
    const cy = imgY + logoSize / 2
    return [
      `<rect x="${boxX.toFixed(2)}" y="${boxY.toFixed(2)}" width="${boxSize.toFixed(2)}" height="${boxSize.toFixed(2)}" rx="${boxRx.toFixed(2)}" fill="${bgFill}"/>`,
      `<rect x="${imgX.toFixed(2)}" y="${imgY.toFixed(2)}" width="${logoSize.toFixed(2)}" height="${logoSize.toFixed(2)}" rx="${imgRx.toFixed(2)}" fill="#07C160"/>`,
      `<g transform="translate(${(cx - logoSize * 0.34).toFixed(2)} ${(cy - logoSize * 0.3).toFixed(2)}) scale(${(logoSize * 0.68 / 32).toFixed(4)})">`,
      '<ellipse cx="12" cy="13" rx="10" ry="8.5" fill="#FFFFFF"/>',
      '<circle cx="9" cy="11.5" r="1.4" fill="#07C160"/>',
      '<circle cx="15" cy="11.5" r="1.4" fill="#07C160"/>',
      '<ellipse cx="21" cy="20" rx="8.2" ry="6.8" fill="#FFFFFF" stroke="#07C160" stroke-width="1.2"/>',
      '<circle cx="18.5" cy="19" r="1.15" fill="#07C160"/>',
      '<circle cx="23.5" cy="19" r="1.15" fill="#07C160"/>',
      '</g>',
    ].join('')
  }

  if (style.logoType === 'expub') {
    const cx = imgX + logoSize / 2
    const cy = imgY + logoSize / 2
    const fontSize = logoSize * 0.44
    return [
      `<rect x="${boxX.toFixed(2)}" y="${boxY.toFixed(2)}" width="${boxSize.toFixed(2)}" height="${boxSize.toFixed(2)}" rx="${boxRx.toFixed(2)}" fill="${bgFill}"/>`,
      `<rect x="${imgX.toFixed(2)}" y="${imgY.toFixed(2)}" width="${logoSize.toFixed(2)}" height="${logoSize.toFixed(2)}" rx="${imgRx.toFixed(2)}" fill="#111827"/>`,
      `<text x="${cx.toFixed(2)}" y="${(cy + fontSize * 0.35).toFixed(2)}" text-anchor="middle" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="${fontSize.toFixed(2)}" font-weight="700" fill="#FFFFFF">Ex</text>`,
    ].join('')
  }

  const clipId = 'qr-logo-clip'
  return [
    `<defs><clipPath id="${clipId}"><rect x="${imgX.toFixed(2)}" y="${imgY.toFixed(2)}" width="${logoSize.toFixed(2)}" height="${logoSize.toFixed(2)}" rx="${imgRx.toFixed(2)}"/></clipPath></defs>`,
    `<rect x="${boxX.toFixed(2)}" y="${boxY.toFixed(2)}" width="${boxSize.toFixed(2)}" height="${boxSize.toFixed(2)}" rx="${boxRx.toFixed(2)}" fill="${bgFill}"/>`,
    `<image href="${escapeXml(style.customLogoDataUrl)}" x="${imgX.toFixed(2)}" y="${imgY.toFixed(2)}" width="${logoSize.toFixed(2)}" height="${logoSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>`,
  ].join('')
}

/** 将内容文本 + 美化配置渲染为精准矢量 SVG */
export function renderStyledQrSvg(props: {
  text: string
  style: I_QrStyleConfig
}): I_RenderedQrResult {
  const { text, style } = props
  const hasLogo =
    style.logoType === 'wechat' ||
    style.logoType === 'expub' ||
    (style.logoType === 'custom' && style.customLogoDataUrl.trim() !== '')

  // 嵌入 Logo 时强制至少 Q 级容错，防止扫码失败
  const effectiveLevel =
    hasLogo && (style.errorLevel === 'L' || style.errorLevel === 'M')
      ? 'H'
      : style.errorLevel

  const qr = QRCode.create(text, { errorCorrectionLevel: effectiveLevel })
  const count = qr.modules.size
  const quiet = clamp(Math.round(style.margin), 0, 8)
  const totalModules = count + quiet * 2
  // 整数像素网格（16px/格），彻底杜绝非整数坐标抗锯齿导致的相邻码点细线
  const unit = 16
  const qrCanvasSide = totalModules * unit
  const qrInnerSide = count * unit
  const scaleFactor = qrCanvasSide / 400

  // 按外框模板计算整体画布尺寸与二维码落点（按画布比例自适应）
  let padX = 0
  let padTop = 0
  let padBottom = 0
  if (style.frameStyle === 'bottom-label') {
    padX = Math.round(18 * scaleFactor)
    padTop = Math.round(18 * scaleFactor)
    padBottom = Math.round(56 * scaleFactor)
  } else if (style.frameStyle === 'card') {
    padX = Math.round(24 * scaleFactor)
    padTop = Math.round(24 * scaleFactor)
    padBottom = Math.round(64 * scaleFactor)
  } else if (style.frameStyle === 'top-bottom') {
    padX = Math.round(22 * scaleFactor)
    padTop = Math.round(54 * scaleFactor)
    padBottom = Math.round(56 * scaleFactor)
  }

  const totalW = qrCanvasSide + padX * 2
  const totalH = qrCanvasSide + padTop + padBottom
  const qrOriginX = padX + quiet * unit
  const qrOriginY = padTop + quiet * unit

  const isDarkAt = (r: number, c: number): boolean => {
    if (r < 0 || c < 0 || r >= count || c >= count) return false
    if (isInFinderPattern(r, c, count)) return false
    if (isInLogoCutout(r, c, count, hasLogo, style.logoScale)) return false
    return Boolean(qr.modules.get(r, c))
  }

  const useGradient = style.gradientDirection !== 'none'
  const gradId = 'qr-fg-grad'
  let defsSvg = ''
  if (useGradient) {
    const coords =
      style.gradientDirection === 'horizontal'
        ? 'x1="0%" y1="0%" x2="100%" y2="0%"'
        : style.gradientDirection === 'vertical'
          ? 'x1="0%" y1="0%" x2="0%" y2="100%"'
          : 'x1="0%" y1="0%" x2="100%" y2="100%"'
    defsSvg = `<defs><linearGradient id="${gradId}" ${coords}><stop offset="0%" stop-color="${escapeXml(style.fgColor)}"/><stop offset="100%" stop-color="${escapeXml(style.fgColorEnd)}"/></linearGradient></defs>`
  }
  const dataFill = useGradient ? `url(#${gradId})` : escapeXml(style.fgColor)
  const eyeOuterFill = style.isCustomEyeColor ? escapeXml(style.eyeOuterColor) : dataFill
  const eyeInnerFill = style.isCustomEyeColor ? escapeXml(style.eyeInnerColor) : dataFill

  // 背景与外框层
  const bgParts: string[] = []
  if (style.frameStyle === 'none') {
    if (!style.isTransparentBg) {
      bgParts.push(
        `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${escapeXml(style.bgColor)}"/>`,
      )
    }
  } else {
    const frameRx = Math.round((style.frameStyle === 'card' ? 24 : 18) * scaleFactor)
    const borderW = Number((1.5 * scaleFactor).toFixed(2))
    const halfBorder = Number((borderW / 2).toFixed(2))
    bgParts.push(
      `<rect x="${halfBorder}" y="${halfBorder}" width="${(totalW - borderW).toFixed(2)}" height="${(totalH - borderW).toFixed(2)}" rx="${frameRx}" fill="${escapeXml(style.frameBgColor)}" stroke="#E5E7EB" stroke-opacity="0.75" stroke-width="${borderW}"/>`,
    )
    if (!style.isTransparentBg) {
      bgParts.push(
        `<rect x="${padX}" y="${padTop}" width="${qrCanvasSide}" height="${qrCanvasSide}" rx="${Math.round(12 * scaleFactor)}" fill="${escapeXml(style.bgColor)}"/>`,
      )
    }
  }

  // 数据码点层
  const dotShapes: string[] = []
  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (!isDarkAt(r, c)) continue
      dotShapes.push(
        renderDataModule({
          r,
          c,
          x: qrOriginX + c * unit,
          y: qrOriginY + r * unit,
          unit,
          style: style.dotStyle,
          isDarkAt,
        }),
      )
    }
  }

  // 三个定位码眼
  const eyePositions = [
    { x: qrOriginX, y: qrOriginY },
    { x: qrOriginX + (count - 7) * unit, y: qrOriginY },
    { x: qrOriginX, y: qrOriginY + (count - 7) * unit },
  ]
  const eyesSvg = eyePositions
    .map((pos) =>
      renderFinderEye({
        x: pos.x,
        y: pos.y,
        unit,
        style: style.eyeStyle,
        outerFill: eyeOuterFill,
        innerFill: eyeInnerFill,
      }),
    )
    .join('')

  // Logo 覆盖层
  const logoSvg = renderLogoOverlay({
    qrOriginX,
    qrOriginY,
    qrSide: qrInnerSide,
    style,
  })

  // 外框文字层
  const frameTexts: string[] = []
  const fontStack = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif'
  if (style.frameStyle === 'top-bottom' && style.frameTitle.trim() !== '') {
    const titleSize = Math.round(18 * scaleFactor)
    const titleY = Math.round(35 * scaleFactor)
    frameTexts.push(
      `<text x="${totalW / 2}" y="${titleY}" text-anchor="middle" font-family='${fontStack}' font-size="${titleSize}" font-weight="700" fill="${escapeXml(style.frameTextColor)}">${escapeXml(style.frameTitle.trim())}</text>`,
    )
  }
  if (style.frameStyle !== 'none' && style.frameSubtitle.trim() !== '') {
    const subSize = Math.round(16 * scaleFactor)
    const labelY = padTop + qrCanvasSide + padBottom / 2 + Math.round(6 * scaleFactor)
    frameTexts.push(
      `<text x="${totalW / 2}" y="${labelY.toFixed(1)}" text-anchor="middle" font-family='${fontStack}' font-size="${subSize}" font-weight="600" letter-spacing="${(0.5 * scaleFactor).toFixed(2)}" fill="${escapeXml(style.frameTextColor)}">${escapeXml(style.frameSubtitle.trim())}</text>`,
    )
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">`,
    defsSvg,
    bgParts.join(''),
    `<g fill="${dataFill}">${dotShapes.join('')}</g>`,
    eyesSvg,
    logoSvg,
    frameTexts.join(''),
    '</svg>',
  ].join('')

  return {
    svg,
    width: totalW,
    height: totalH,
    moduleCount: count,
    version: qr.version,
  }
}

/** 将渲染出的矢量 SVG 光栅化为指定目标宽度的 PNG 字节（浏览器端使用） */
export async function rasterizeQrSvgToPng(props: {
  svg: string
  width: number
  height: number
  exportWidthPx: number
}): Promise<{ blob: Blob; bytes: Uint8Array }> {
  const { svg, width, height, exportWidthPx } = props
  const targetW = clamp(Math.round(exportWidthPx), 200, 3000)
  const targetH = Math.max(1, Math.round((targetW * height) / width))

  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('二维码图像光栅化失败'))
      el.src = url
    })

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (isNil(ctx)) throw new Error('无法创建 Canvas 2D 上下文')
    ctx.drawImage(img, 0, 0, targetW, targetH)

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (isNotNil(blob)) resolve(blob)
        else reject(new Error('导出 PNG 失败'))
      }, 'image/png')
    })
    const buffer = await pngBlob.arrayBuffer()
    return { blob: pngBlob, bytes: new Uint8Array(buffer) }
  } finally {
    URL.revokeObjectURL(url)
  }
}

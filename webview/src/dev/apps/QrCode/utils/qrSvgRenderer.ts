/**
 * 高定草料风二维码矢量矩阵渲染器：
 * - 12 种码点（普通/圆角/液化/大圆点/小圆点/小方点/横条纹/竖条纹/瓷砖/菱形/星形/网格）；
 * - 10 种码眼（方正/圆角/圆形/细圆形/叶形/单圆角/气泡/菱形/星形/点阵眼）；
 * - 3 种前景上色模式（纯色 / 4 向渐变含中心径向 / 前景图遮罩填充）+ 可选背景图与透明底；
 * - 11 款内置矢量 Logo + 自定义图片（原图/矩形/圆角/圆形 + 可选白底挖空）；
 * - 8 款外框与标签模板（无框 / 微信扫一扫黑线框 / 底部标语 / 展板卡片 / 顶底双标 /
 *   横版左文右码信息卡 / 公众号绿底横卡 / 竖版宣传海报）；
 * - 支持手动锁定最低码版本（Version 1–15），超容时自动回落至最小可行版本并给出状态标记。
 */
import QRCode from 'qrcode'
import { clamp } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import type { I_QrStyleConfig, T_QrDotStyle, T_QrEyeStyle } from '../types'
import { findBuiltinLogoMeta } from './logoLibrary.ts'

export interface I_RenderedQrResult {
  svg: string
  width: number
  height: number
  moduleCount: number
  version: number
  /** 用户手动锁定码版本但内容超出该版本容量，已自动升级为可用版本 */
  isVersionFallback: boolean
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
  hasLogoCutout: boolean,
  logoScale: number,
): boolean {
  if (!hasLogoCutout) return false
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
    `M${(x + tl).toFixed(2)},${y.toFixed(2)}`,
    `H${(x1 - tr).toFixed(2)}`,
    tr > 0 ? `Q${x1.toFixed(2)},${y.toFixed(2)} ${x1.toFixed(2)},${(y + tr).toFixed(2)}` : '',
    `V${(y1 - br).toFixed(2)}`,
    br > 0 ? `Q${x1.toFixed(2)},${y1.toFixed(2)} ${(x1 - br).toFixed(2)},${y1.toFixed(2)}` : '',
    `H${(x + bl).toFixed(2)}`,
    bl > 0 ? `Q${x.toFixed(2)},${y1.toFixed(2)} ${x.toFixed(2)},${(y1 - bl).toFixed(2)}` : '',
    `V${(y + tl).toFixed(2)}`,
    tl > 0 ? `Q${x.toFixed(2)},${y.toFixed(2)} ${(x + tl).toFixed(2)},${y.toFixed(2)}` : '',
    'Z',
  ]
    .filter((seg) => seg !== '')
    .join(' ')
}

function buildFourPointStarPath(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = []
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2
    const r = i % 2 === 0 ? outerR : innerR
    const px = cx + Math.cos(angle) * r
    const py = cy + Math.sin(angle) * r
    pts.push(`${px.toFixed(2)},${py.toFixed(2)}`)
  }
  return `M${pts[0]} L${pts.slice(1).join(' L')} Z`
}

/** 绘制单个数据码点（unit = 16 整数像素边长） */
function renderDataModule(props: {
  r: number
  c: number
  x: number
  y: number
  unit: number
  style: T_QrDotStyle
  isDarkAt: (row: number, col: number) => boolean
}): string {
  const { r, c, x, y, unit: u, style, isDarkAt } = props

  if (style === 'square') {
    const bleedR = isDarkAt(r, c + 1) ? 0.8 : 0
    const bleedB = isDarkAt(r + 1, c) ? 0.8 : 0
    return `<rect x="${x}" y="${y}" width="${(u + bleedR).toFixed(2)}" height="${(u + bleedB).toFixed(2)}"/>`
  }

  if (style === 'small-square') {
    const inset = u * 0.16
    const w = Number((u - inset * 2).toFixed(2))
    return `<rect x="${(x + inset).toFixed(2)}" y="${(y + inset).toFixed(2)}" width="${w}" height="${w}"/>`
  }

  if (style === 'tiles') {
    const inset = u * 0.08
    const w = Number((u - inset * 2).toFixed(2))
    const rx = Number((w * 0.16).toFixed(2))
    return `<rect x="${(x + inset).toFixed(2)}" y="${(y + inset).toFixed(2)}" width="${w}" height="${w}" rx="${rx}"/>`
  }

  if (style === 'rounded') {
    const inset = u * 0.08
    const w = Number((u - inset * 2).toFixed(2))
    const rx = Number((w * 0.34).toFixed(2))
    return `<rect x="${(x + inset).toFixed(2)}" y="${(y + inset).toFixed(2)}" width="${w}" height="${w}" rx="${rx}"/>`
  }

  if (style === 'dots') {
    const radius = Number((u * 0.44).toFixed(2))
    return `<circle cx="${(x + u / 2).toFixed(2)}" cy="${(y + u / 2).toFixed(2)}" r="${radius}"/>`
  }

  if (style === 'small-dots') {
    const radius = Number((u * 0.33).toFixed(2))
    return `<circle cx="${(x + u / 2).toFixed(2)}" cy="${(y + u / 2).toFixed(2)}" r="${radius}"/>`
  }

  if (style === 'diamond') {
    const cx = Number((x + u / 2).toFixed(2))
    const cy = Number((y + u / 2).toFixed(2))
    const pad = u * 0.06
    return `<polygon points="${cx},${(y + pad).toFixed(2)} ${(x + u - pad).toFixed(2)},${cy} ${cx},${(y + u - pad).toFixed(2)} ${(x + pad).toFixed(2)},${cy}"/>`
  }

  if (style === 'star') {
    const cx = x + u / 2
    const cy = y + u / 2
    const d = buildFourPointStarPath(cx, cy, u * 0.48, u * 0.24)
    return `<path d="${d}"/>`
  }

  if (style === 'h-bars') {
    // 横向粘连条纹，上下留细缝形成流畅横条感
    const left = isDarkAt(r, c - 1)
    const right = isDarkAt(r, c + 1)
    const insetY = u * 0.11
    const h = u - insetY * 2
    const rad = h / 2
    const x0 = x
    const w = u + (right ? 0.8 : 0)
    const d = buildAsymmetricRoundedRectPath(
      x0,
      y + insetY,
      w,
      h,
      left ? 0 : rad,
      right ? 0 : rad,
      right ? 0 : rad,
      left ? 0 : rad,
    )
    return `<path d="${d}"/>`
  }

  if (style === 'v-bars') {
    // 纵向粘连条纹，左右留细缝
    const top = isDarkAt(r - 1, c)
    const bottom = isDarkAt(r + 1, c)
    const insetX = u * 0.11
    const w = u - insetX * 2
    const rad = w / 2
    const h = u + (bottom ? 0.8 : 0)
    const d = buildAsymmetricRoundedRectPath(
      x + insetX,
      y,
      w,
      h,
      top ? 0 : rad,
      top ? 0 : rad,
      bottom ? 0 : rad,
      bottom ? 0 : rad,
    )
    return `<path d="${d}"/>`
  }

  if (style === 'grid') {
    // 精致网格镂空：实心方块内嵌极微圆孔，兼顾秩序感与高可读性
    const bleedR = isDarkAt(r, c + 1) ? 0.5 : 0
    const bleedB = isDarkAt(r + 1, c) ? 0.5 : 0
    const x0 = x + 0.6
    const y0 = y + 0.6
    const w = u - 1.2 + bleedR
    const h = u - 1.2 + bleedB
    return `<rect x="${x0.toFixed(2)}" y="${y0.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" rx="1.6"/>`
  }

  // liquid（液化粘连）
  const top = isDarkAt(r - 1, c)
  const right = isDarkAt(r, c + 1)
  const bottom = isDarkAt(r + 1, c)
  const left = isDarkAt(r, c - 1)
  const rad = u * 0.46
  const d = buildAsymmetricRoundedRectPath(
    x,
    y,
    u + (right ? 0.8 : 0),
    u + (bottom ? 0.8 : 0),
    !top && !left ? rad : 0,
    !top && !right ? rad : 0,
    !bottom && !right ? rad : 0,
    !bottom && !left ? rad : 0,
  )
  return `<path d="${d}"/>`
}

/** 绘制单个 7×7 定位码眼（外框 + 3×3 内芯） */
function renderFinderEye(props: {
  x: number
  y: number
  unit: number
  style: T_QrEyeStyle
  outerFill: string
  innerFill: string
  cornerIndex: 0 | 1 | 2
}): string {
  const { x, y, unit: u, style, outerFill, innerFill, cornerIndex } = props
  const outerSize = u * 7
  const strokeW = u
  const halfStroke = strokeW / 2
  const innerOffset = u * 2
  const innerSize = u * 3
  const cx = x + outerSize / 2
  const cy = y + outerSize / 2

  if (style === 'circle' || style === 'thin-circle') {
    const sw = style === 'thin-circle' ? u * 0.72 : strokeW
    const outerR = outerSize / 2 - sw / 2
    const innerR = style === 'thin-circle' ? innerSize * 0.44 : innerSize / 2
    return [
      `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${outerR.toFixed(2)}" fill="none" stroke="${outerFill}" stroke-width="${sw.toFixed(2)}"/>`,
      `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${innerR.toFixed(2)}" fill="${innerFill}"/>`,
    ].join('')
  }

  if (style === 'leaf') {
    const x0 = x + halfStroke
    const y0 = y + halfStroke
    const s = outerSize - strokeW
    const big = s * 0.42
    const small = s * 0.1
    const outerPath = buildAsymmetricRoundedRectPath(x0, y0, s, s, big, small, big, small)
    const innerPath = buildAsymmetricRoundedRectPath(
      x + innerOffset,
      y + innerOffset,
      innerSize,
      innerSize,
      innerSize * 0.44,
      innerSize * 0.12,
      innerSize * 0.44,
      innerSize * 0.12,
    )
    return [
      `<path d="${outerPath}" fill="none" stroke="${outerFill}" stroke-width="${strokeW.toFixed(2)}"/>`,
      `<path d="${innerPath}" fill="${innerFill}"/>`,
    ].join('')
  }

  if (style === 'single-corner' || style === 'bubble') {
    // 气泡 / 单圆角：朝向二维码中心的那一角为锐角，其余三角大圆角
    const x0 = x + halfStroke
    const y0 = y + halfStroke
    const s = outerSize - strokeW
    const big = style === 'bubble' ? s * 0.46 : s * 0.34
    const sharp = style === 'bubble' ? s * 0.06 : 0
    // cornerIndex: 0=左上(中心在右下 br), 1=右上(中心在左下 bl), 2=左下(中心在右上 tr)
    const tl = big
    const tr = cornerIndex === 2 ? sharp : big
    const br = cornerIndex === 0 ? sharp : big
    const bl = cornerIndex === 1 ? sharp : big
    const outerPath = buildAsymmetricRoundedRectPath(x0, y0, s, s, tl, tr, br, bl)

    const iBig = style === 'bubble' ? innerSize * 0.48 : innerSize * 0.32
    const iSharp = style === 'bubble' ? innerSize * 0.08 : 0
    const innerPath = buildAsymmetricRoundedRectPath(
      x + innerOffset,
      y + innerOffset,
      innerSize,
      innerSize,
      iBig,
      cornerIndex === 2 ? iSharp : iBig,
      cornerIndex === 0 ? iSharp : iBig,
      cornerIndex === 1 ? iSharp : iBig,
    )
    return [
      `<path d="${outerPath}" fill="none" stroke="${outerFill}" stroke-width="${strokeW.toFixed(2)}"/>`,
      `<path d="${innerPath}" fill="${innerFill}"/>`,
    ].join('')
  }

  if (style === 'diamond') {
    const outerR = outerSize / 2 - halfStroke
    const innerR = innerSize * 0.56
    const outerPts = `${cx.toFixed(2)},${(cy - outerR).toFixed(2)} ${(cx + outerR).toFixed(2)},${cy.toFixed(2)} ${cx.toFixed(2)},${(cy + outerR).toFixed(2)} ${(cx - outerR).toFixed(2)},${cy.toFixed(2)}`
    const innerPts = `${cx.toFixed(2)},${(cy - innerR).toFixed(2)} ${(cx + innerR).toFixed(2)},${cy.toFixed(2)} ${cx.toFixed(2)},${(cy + innerR).toFixed(2)} ${(cx - innerR).toFixed(2)},${cy.toFixed(2)}`
    return [
      `<polygon points="${outerPts}" fill="none" stroke="${outerFill}" stroke-width="${strokeW.toFixed(2)}" stroke-linejoin="round"/>`,
      `<polygon points="${innerPts}" fill="${innerFill}"/>`,
    ].join('')
  }

  if (style === 'star') {
    const strokeBox = outerSize - strokeW
    const starPath = buildFourPointStarPath(cx, cy, innerSize * 0.62, innerSize * 0.3)
    return [
      `<rect x="${(x + halfStroke).toFixed(2)}" y="${(y + halfStroke).toFixed(2)}" width="${strokeBox.toFixed(2)}" height="${strokeBox.toFixed(2)}" rx="${(u * 1.5).toFixed(2)}" fill="none" stroke="${outerFill}" stroke-width="${strokeW.toFixed(2)}"/>`,
      `<path d="${starPath}" fill="${innerFill}"/>`,
    ].join('')
  }

  if (style === 'dot-matrix') {
    // 7×7 点阵码眼：外圈 24 颗圆点 + 内芯 3×3 实心圆点阵
    const dots: string[] = []
    const rad = u * 0.43
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4
        if (!isBorder && !isCenter) continue
        const dx = x + c * u + u / 2
        const dy = y + r * u + u / 2
        dots.push(
          `<circle cx="${dx.toFixed(2)}" cy="${dy.toFixed(2)}" r="${rad.toFixed(2)}" fill="${isBorder ? outerFill : innerFill}"/>`,
        )
      }
    }
    return dots.join('')
  }

  const outerRx = style === 'rounded' ? u * 1.45 : 0
  const innerRx = style === 'rounded' ? u * 0.85 : 0
  const strokeBox = outerSize - strokeW
  return [
    `<rect x="${(x + halfStroke).toFixed(2)}" y="${(y + halfStroke).toFixed(2)}" width="${strokeBox.toFixed(2)}" height="${strokeBox.toFixed(2)}" rx="${outerRx.toFixed(2)}" fill="none" stroke="${outerFill}" stroke-width="${strokeW.toFixed(2)}"/>`,
    `<rect x="${(x + innerOffset).toFixed(2)}" y="${(y + innerOffset).toFixed(2)}" width="${innerSize.toFixed(2)}" height="${innerSize.toFixed(2)}" rx="${innerRx.toFixed(2)}" fill="${innerFill}"/>`,
  ].join('')
}

function resolveLogoCornerRadius(props: {
  size: number
  shape: I_QrStyleConfig['logoShape']
  logoRadius: number
}): number {
  if (props.shape === 'circle') return props.size / 2
  if (props.shape === 'square' || props.shape === 'original') return 0
  return clamp(props.logoRadius, 0, 50) * (props.size / 100)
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
  const pad = style.isLogoBgCutout ? logoSize * 0.14 : 0
  const boxSize = logoSize + pad * 2
  const boxX = qrOriginX + (qrSide - boxSize) / 2
  const boxY = qrOriginY + (qrSide - boxSize) / 2
  const imgX = qrOriginX + (qrSide - logoSize) / 2
  const imgY = qrOriginY + (qrSide - logoSize) / 2
  const boxRx = resolveLogoCornerRadius({
    size: boxSize,
    shape: style.logoShape === 'original' ? 'rounded' : style.logoShape,
    logoRadius: style.logoRadius,
  })
  const imgRx = resolveLogoCornerRadius({
    size: logoSize,
    shape: style.logoShape,
    logoRadius: style.logoRadius,
  })
  const bgFill = style.isTransparentBg ? '#FFFFFF' : style.bgColor
  const bgBoxSvg = style.isLogoBgCutout
    ? `<rect x="${boxX.toFixed(2)}" y="${boxY.toFixed(2)}" width="${boxSize.toFixed(2)}" height="${boxSize.toFixed(2)}" rx="${boxRx.toFixed(2)}" fill="${escapeXml(bgFill)}"/>`
    : ''

  if (style.logoType !== 'custom') {
    const meta = findBuiltinLogoMeta(style.logoType)
    if (isNil(meta)) return ''
    const iconScale = logoSize / 32
    return [
      bgBoxSvg,
      `<rect x="${imgX.toFixed(2)}" y="${imgY.toFixed(2)}" width="${logoSize.toFixed(2)}" height="${logoSize.toFixed(2)}" rx="${imgRx.toFixed(2)}" fill="${meta.bg}"/>`,
      `<g transform="translate(${imgX.toFixed(2)} ${imgY.toFixed(2)}) scale(${iconScale.toFixed(4)})">${meta.glyphSvg}</g>`,
    ].join('')
  }

  const clipId = 'qr-logo-clip'
  const preserveAspect = style.logoShape === 'original' ? 'xMidYMid meet' : 'xMidYMid slice'
  const clipAttr = imgRx > 0 ? ` clip-path="url(#${clipId})"` : ''
  const clipDef =
    imgRx > 0
      ? `<defs><clipPath id="${clipId}"><rect x="${imgX.toFixed(2)}" y="${imgY.toFixed(2)}" width="${logoSize.toFixed(2)}" height="${logoSize.toFixed(2)}" rx="${imgRx.toFixed(2)}"/></clipPath></defs>`
      : ''

  return [
    clipDef,
    bgBoxSvg,
    `<image href="${escapeXml(style.customLogoDataUrl)}" x="${imgX.toFixed(2)}" y="${imgY.toFixed(2)}" width="${logoSize.toFixed(2)}" height="${logoSize.toFixed(2)}" preserveAspectRatio="${preserveAspect}"${clipAttr}/>`,
  ].join('')
}

/** 将内容文本 + 美化配置渲染为精准矢量 SVG */
export function renderStyledQrSvg(props: {
  text: string
  style: I_QrStyleConfig
}): I_RenderedQrResult {
  const { text, style } = props
  const hasLogo =
    style.logoType !== 'none' &&
    (style.logoType !== 'custom' || style.customLogoDataUrl.trim() !== '')

  const effectiveLevel =
    hasLogo && (style.errorLevel === 'L' || style.errorLevel === 'M')
      ? 'H'
      : style.errorLevel

  // 支持手动锁定最低码版本（1–15）；若内容超出该版本容量，优雅回落到自动最小可行版本
  let isVersionFallback = false
  let qr: ReturnType<typeof QRCode.create>
  const requestedVersion = clamp(Math.round(style.qrVersion), 0, 15)
  if (requestedVersion > 0) {
    try {
      qr = QRCode.create(text, {
        errorCorrectionLevel: effectiveLevel,
        version: requestedVersion,
      })
    } catch {
      isVersionFallback = true
      qr = QRCode.create(text, { errorCorrectionLevel: effectiveLevel })
    }
  } else {
    qr = QRCode.create(text, { errorCorrectionLevel: effectiveLevel })
  }

  const count = qr.modules.size
  const quiet = clamp(Math.round(style.margin), 0, 8)
  const totalModules = count + quiet * 2
  // 整数像素网格（16px/格），彻底杜绝非整数坐标抗锯齿导致的相邻码点细线
  const unit = 16
  const qrCanvasSide = totalModules * unit
  const qrInnerSide = count * unit
  const sf = qrCanvasSide / 400

  // 按 8 种外框/标签模板计算整体画布与二维码落点
  let totalW = qrCanvasSide
  let totalH = qrCanvasSide
  let qrBoxX = 0
  let qrBoxY = 0

  if (style.frameStyle === 'scan-box') {
    const padX = Math.round(24 * sf)
    const padTop = Math.round(68 * sf)
    const padBottom = Math.round(24 * sf)
    totalW = qrCanvasSide + padX * 2
    totalH = qrCanvasSide + padTop + padBottom
    qrBoxX = padX
    qrBoxY = padTop
  } else if (style.frameStyle === 'bottom-label') {
    const padX = Math.round(18 * sf)
    const padTop = Math.round(18 * sf)
    const padBottom = Math.round(56 * sf)
    totalW = qrCanvasSide + padX * 2
    totalH = qrCanvasSide + padTop + padBottom
    qrBoxX = padX
    qrBoxY = padTop
  } else if (style.frameStyle === 'card') {
    const padX = Math.round(24 * sf)
    const padTop = Math.round(24 * sf)
    const padBottom = Math.round(64 * sf)
    totalW = qrCanvasSide + padX * 2
    totalH = qrCanvasSide + padTop + padBottom
    qrBoxX = padX
    qrBoxY = padTop
  } else if (style.frameStyle === 'top-bottom') {
    const padX = Math.round(22 * sf)
    const padTop = Math.round(54 * sf)
    const padBottom = Math.round(56 * sf)
    totalW = qrCanvasSide + padX * 2
    totalH = qrCanvasSide + padTop + padBottom
    qrBoxX = padX
    qrBoxY = padTop
  } else if (style.frameStyle === 'horizontal-info' || style.frameStyle === 'wechat-banner') {
    // 草料经典横版「左文右码」卡片（1.72:1 宽幅比例）
    const pad = Math.round(26 * sf)
    const textColW = Math.round(310 * sf)
    const gap = Math.round(22 * sf)
    totalW = pad + textColW + gap + qrCanvasSide + pad
    totalH = qrCanvasSide + pad * 2
    qrBoxX = pad + textColW + gap
    qrBoxY = pad
  } else if (style.frameStyle === 'poster') {
    // 竖版宣传海报展板（彩色顶部横幅 + 白色二维码主体 + 底部引导注脚）
    const padX = Math.round(36 * sf)
    const headerH = Math.round(118 * sf)
    const bottomH = Math.round(68 * sf)
    totalW = qrCanvasSide + padX * 2
    totalH = headerH + qrCanvasSide + bottomH
    qrBoxX = padX
    qrBoxY = headerH
  }

  const qrOriginX = qrBoxX + quiet * unit
  const qrOriginY = qrBoxY + quiet * unit

  const isDarkAt = (r: number, c: number): boolean => {
    if (r < 0 || c < 0 || r >= count || c >= count) return false
    if (isInFinderPattern(r, c, count)) return false
    if (isInLogoCutout(r, c, count, hasLogo && style.isLogoBgCutout, style.logoScale)) return false
    return Boolean(qr.modules.get(r, c))
  }

  const useFgImage = style.fgMode === 'image' && style.fgImageDataUrl.trim() !== ''
  const useGradient =
    !useFgImage &&
    (style.fgMode === 'gradient' || style.gradientDirection !== 'none') &&
    style.gradientDirection !== 'none'
  const useBgImage = !style.isTransparentBg && style.bgImageDataUrl.trim() !== ''

  const defsParts: string[] = []
  const gradId = 'qr-fg-grad'
  if (useGradient) {
    if (style.gradientDirection === 'radial') {
      defsParts.push(
        `<radialGradient id="${gradId}" cx="50%" cy="50%" r="65%"><stop offset="0%" stop-color="${escapeXml(style.fgColor)}"/><stop offset="100%" stop-color="${escapeXml(style.fgColorEnd)}"/></radialGradient>`,
      )
    } else {
      const coords =
        style.gradientDirection === 'horizontal'
          ? 'x1="0%" y1="0%" x2="100%" y2="0%"'
          : style.gradientDirection === 'vertical'
            ? 'x1="0%" y1="0%" x2="0%" y2="100%"'
            : 'x1="0%" y1="0%" x2="100%" y2="100%"'
      defsParts.push(
        `<linearGradient id="${gradId}" ${coords}><stop offset="0%" stop-color="${escapeXml(style.fgColor)}"/><stop offset="100%" stop-color="${escapeXml(style.fgColorEnd)}"/></linearGradient>`,
      )
    }
  }

  const bgClipId = 'qr-bg-img-clip'
  if (useBgImage) {
    const bgRx = style.frameStyle === 'none' ? 0 : Math.round(12 * sf)
    defsParts.push(
      `<clipPath id="${bgClipId}"><rect x="${qrBoxX}" y="${qrBoxY}" width="${qrCanvasSide}" height="${qrCanvasSide}" rx="${bgRx}"/></clipPath>`,
    )
  }

  const dataFill = useFgImage
    ? '#FFFFFF'
    : useGradient
      ? `url(#${gradId})`
      : escapeXml(style.fgColor)
  const eyeOuterFill = useFgImage
    ? '#FFFFFF'
    : style.isCustomEyeColor
      ? escapeXml(style.eyeOuterColor)
      : dataFill
  const eyeInnerFill = useFgImage
    ? '#FFFFFF'
    : style.isCustomEyeColor
      ? escapeXml(style.eyeInnerColor)
      : dataFill

  // 背景与外框层
  const bgParts: string[] = []
  const frameTexts: string[] = []
  const fontStack = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif'

  if (style.frameStyle === 'none') {
    if (!style.isTransparentBg) {
      bgParts.push(
        `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="${escapeXml(style.bgColor)}"/>`,
      )
    }
  } else if (style.frameStyle === 'scan-box') {
    // 草料经典黑线框「微信扫一扫」
    const rx = Math.round(22 * sf)
    const sw = Number((3 * sf).toFixed(2))
    const half = Number((sw / 2).toFixed(2))
    const dividerY = Math.round(56 * sf)
    bgParts.push(
      `<rect x="${half}" y="${half}" width="${(totalW - sw).toFixed(2)}" height="${(totalH - sw).toFixed(2)}" rx="${rx}" fill="${escapeXml(style.frameBgColor)}" stroke="${escapeXml(style.frameTextColor)}" stroke-width="${sw}"/>`,
    )
    bgParts.push(
      `<line x1="${half}" y1="${dividerY}" x2="${(totalW - half).toFixed(2)}" y2="${dividerY}" stroke="${escapeXml(style.frameTextColor)}" stroke-width="${Number((2 * sf).toFixed(2))}"/>`,
    )
    if (!style.isTransparentBg) {
      bgParts.push(
        `<rect x="${qrBoxX}" y="${qrBoxY}" width="${qrCanvasSide}" height="${qrCanvasSide}" rx="${Math.round(8 * sf)}" fill="${escapeXml(style.bgColor)}"/>`,
      )
    }
    const headerTitle = style.frameTitle.trim() !== '' ? style.frameTitle.trim() : '微信扫一扫'
    frameTexts.push(
      `<text x="${totalW / 2}" y="${Math.round(37 * sf)}" text-anchor="middle" font-family='${fontStack}' font-size="${Math.round(22 * sf)}" font-weight="700" letter-spacing="${(1.2 * sf).toFixed(2)}" fill="${escapeXml(style.frameTextColor)}">${escapeXml(headerTitle)}</text>`,
    )
  } else if (style.frameStyle === 'horizontal-info') {
    const rx = Math.round(22 * sf)
    const borderW = Number((1.8 * sf).toFixed(2))
    const half = Number((borderW / 2).toFixed(2))
    const pad = Math.round(26 * sf)
    const textColW = Math.round(310 * sf)
    bgParts.push(
      `<rect x="${half}" y="${half}" width="${(totalW - borderW).toFixed(2)}" height="${(totalH - borderW).toFixed(2)}" rx="${rx}" fill="${escapeXml(style.frameBgColor)}" stroke="#D1D5DB" stroke-width="${borderW}"/>`,
    )
    // 左侧品牌竖色条
    bgParts.push(
      `<rect x="${pad}" y="${Math.round(34 * sf)}" width="${Math.round(6 * sf)}" height="${Math.round(34 * sf)}" rx="${Math.round(3 * sf)}" fill="${escapeXml(style.fgColor)}"/>`,
    )
    if (!style.isTransparentBg) {
      bgParts.push(
        `<rect x="${qrBoxX}" y="${qrBoxY}" width="${qrCanvasSide}" height="${qrCanvasSide}" rx="${Math.round(12 * sf)}" fill="${escapeXml(style.bgColor)}"/>`,
      )
    }
    const titleX = pad + Math.round(18 * sf)
    const titleText = style.frameTitle.trim() !== '' ? style.frameTitle.trim() : 'ExPubGo 标签'
    frameTexts.push(
      `<text x="${titleX}" y="${Math.round(59 * sf)}" font-family='${fontStack}' font-size="${Math.round(23 * sf)}" font-weight="700" fill="${escapeXml(style.frameTextColor)}">${escapeXml(titleText.slice(0, 14))}</text>`,
    )
    // 分割线
    frameTexts.push(
      `<line x1="${pad}" y1="${Math.round(86 * sf)}" x2="${pad + textColW}" y2="${Math.round(86 * sf)}" stroke="#E5E7EB" stroke-width="${Number((1.5 * sf).toFixed(2))}"/>`,
    )
    // 多行字段说明（最多 5 行）
    const extraLines = style.frameExtraLines
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l !== '')
      .slice(0, 5)
    extraLines.forEach((line, idx) => {
      const ly = Math.round((124 + idx * 38) * sf)
      frameTexts.push(
        `<text x="${pad}" y="${ly}" font-family='${fontStack}' font-size="${Math.round(16 * sf)}" font-weight="500" fill="${escapeXml(style.frameTextColor)}" fill-opacity="0.82">${escapeXml(line.slice(0, 20))}</text>`,
      )
    })
    if (style.frameSubtitle.trim() !== '') {
      frameTexts.push(
        `<text x="${pad}" y="${totalH - Math.round(32 * sf)}" font-family='${fontStack}' font-size="${Math.round(14 * sf)}" font-weight="600" fill="${escapeXml(style.fgColor)}">${escapeXml(style.frameSubtitle.trim().slice(0, 22))}</text>`,
      )
    }
  } else if (style.frameStyle === 'wechat-banner') {
    // 公众号绿底（或自定义底色）横卡
    const rx = Math.round(24 * sf)
    const pad = Math.round(26 * sf)
    const textColW = Math.round(310 * sf)
    bgParts.push(
      `<rect x="0" y="0" width="${totalW}" height="${totalH}" rx="${rx}" fill="${escapeXml(style.frameBgColor)}"/>`,
    )
    // 装饰微透光圆
    bgParts.push(
      `<circle cx="${Math.round(48 * sf)}" cy="${Math.round(42 * sf)}" r="${Math.round(96 * sf)}" fill="#FFFFFF" fill-opacity="0.08"/>`,
    )
    // 右侧白底二维码圆角容器
    if (!style.isTransparentBg) {
      bgParts.push(
        `<rect x="${qrBoxX}" y="${qrBoxY}" width="${qrCanvasSide}" height="${qrCanvasSide}" rx="${Math.round(16 * sf)}" fill="${escapeXml(style.bgColor)}"/>`,
      )
    }
    const titleText = style.frameTitle.trim() !== '' ? style.frameTitle.trim() : '微信扫一扫关注'
    frameTexts.push(
      `<text x="${pad + Math.round(6 * sf)}" y="${Math.round(totalH * 0.42)}" font-family='${fontStack}' font-size="${Math.round(28 * sf)}" font-weight="700" fill="${escapeXml(style.frameTextColor)}">${escapeXml(titleText.slice(0, 12))}</text>`,
    )
    const subText =
      style.frameSubtitle.trim() !== '' ? style.frameSubtitle.trim() : '长按识别二维码查看详情'
    frameTexts.push(
      `<text x="${pad + Math.round(6 * sf)}" y="${Math.round(totalH * 0.56)}" font-family='${fontStack}' font-size="${Math.round(16 * sf)}" font-weight="500" fill="${escapeXml(style.frameTextColor)}" fill-opacity="0.9">${escapeXml(subText.slice(0, 20))}</text>`,
    )
    // 底部轻质提示胶囊
    const pillY = Math.round(totalH * 0.68)
    frameTexts.push(
      `<rect x="${pad + Math.round(6 * sf)}" y="${pillY}" width="${Math.min(textColW - Math.round(12 * sf), Math.round(170 * sf))}" height="${Math.round(34 * sf)}" rx="${Math.round(17 * sf)}" fill="#FFFFFF" fill-opacity="0.18"/>`,
    )
    frameTexts.push(
      `<text x="${pad + Math.round(24 * sf)}" y="${pillY + Math.round(22 * sf)}" font-family='${fontStack}' font-size="${Math.round(13.5 * sf)}" font-weight="600" fill="${escapeXml(style.frameTextColor)}">长按或扫码立即访问</text>`,
    )
  } else if (style.frameStyle === 'poster') {
    // 竖版宣传海报卡（顶部主题色横幅 + 白色卡片体 + 二维码 + 底部注脚）
    const rx = Math.round(24 * sf)
    const headerH = Math.round(118 * sf)
    const posterClipId = 'qr-poster-clip'
    defsParts.push(
      `<clipPath id="${posterClipId}"><rect x="0" y="0" width="${totalW}" height="${totalH}" rx="${rx}"/></clipPath>`,
    )
    bgParts.push(
      `<g clip-path="url(#${posterClipId})">`,
      `<rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#FFFFFF"/>`,
      `<rect x="0" y="0" width="${totalW}" height="${headerH + Math.round(28 * sf)}" fill="${escapeXml(style.frameBgColor)}"/>`,
      `<rect x="${Math.round(18 * sf)}" y="${headerH - Math.round(14 * sf)}" width="${totalW - Math.round(36 * sf)}" height="${qrCanvasSide + Math.round(28 * sf)}" rx="${Math.round(18 * sf)}" fill="${escapeXml(style.isTransparentBg ? '#FFFFFF' : style.bgColor)}" stroke="#E5E7EB" stroke-width="${Number((1.2 * sf).toFixed(2))}"/>`,
      '</g>',
    )
    bgParts.push(
      `<rect x="1" y="1" width="${totalW - 2}" height="${totalH - 2}" rx="${rx}" fill="none" stroke="#E5E7EB" stroke-width="${Number((1.5 * sf).toFixed(2))}"/>`,
    )
    const titleText = style.frameTitle.trim() !== '' ? style.frameTitle.trim() : '扫码查看详情'
    frameTexts.push(
      `<text x="${totalW / 2}" y="${Math.round(52 * sf)}" text-anchor="middle" font-family='${fontStack}' font-size="${Math.round(24 * sf)}" font-weight="700" fill="${escapeXml(style.frameTextColor)}">${escapeXml(titleText.slice(0, 16))}</text>`,
    )
    if (style.frameSubtitle.trim() !== '') {
      frameTexts.push(
        `<text x="${totalW / 2}" y="${Math.round(82 * sf)}" text-anchor="middle" font-family='${fontStack}' font-size="${Math.round(14.5 * sf)}" font-weight="500" fill="${escapeXml(style.frameTextColor)}" fill-opacity="0.88">${escapeXml(style.frameSubtitle.trim().slice(0, 24))}</text>`,
      )
    }
    const footerLine = style.frameExtraLines
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l !== '')
    if (isNotNil(footerLine)) {
      frameTexts.push(
        `<text x="${totalW / 2}" y="${totalH - Math.round(22 * sf)}" text-anchor="middle" font-family='${fontStack}' font-size="${Math.round(13.5 * sf)}" font-weight="500" fill="#64748B">${escapeXml(footerLine.slice(0, 26))}</text>`,
      )
    }
  } else {
    // bottom-label / card / top-bottom
    const frameRx = Math.round((style.frameStyle === 'card' ? 24 : 18) * sf)
    const borderW = Number((1.5 * sf).toFixed(2))
    const halfBorder = Number((borderW / 2).toFixed(2))
    bgParts.push(
      `<rect x="${halfBorder}" y="${halfBorder}" width="${(totalW - borderW).toFixed(2)}" height="${(totalH - borderW).toFixed(2)}" rx="${frameRx}" fill="${escapeXml(style.frameBgColor)}" stroke="#E5E7EB" stroke-opacity="0.75" stroke-width="${borderW}"/>`,
    )
    if (!style.isTransparentBg) {
      bgParts.push(
        `<rect x="${qrBoxX}" y="${qrBoxY}" width="${qrCanvasSide}" height="${qrCanvasSide}" rx="${Math.round(12 * sf)}" fill="${escapeXml(style.bgColor)}"/>`,
      )
    }
    if (style.frameStyle === 'top-bottom' && style.frameTitle.trim() !== '') {
      frameTexts.push(
        `<text x="${totalW / 2}" y="${Math.round(35 * sf)}" text-anchor="middle" font-family='${fontStack}' font-size="${Math.round(18 * sf)}" font-weight="700" fill="${escapeXml(style.frameTextColor)}">${escapeXml(style.frameTitle.trim())}</text>`,
      )
    }
    if (style.frameSubtitle.trim() !== '') {
      const bottomSpace = totalH - (qrBoxY + qrCanvasSide)
      const labelY = qrBoxY + qrCanvasSide + bottomSpace / 2 + Math.round(6 * sf)
      frameTexts.push(
        `<text x="${totalW / 2}" y="${labelY.toFixed(1)}" text-anchor="middle" font-family='${fontStack}' font-size="${Math.round(16 * sf)}" font-weight="600" letter-spacing="${(0.5 * sf).toFixed(2)}" fill="${escapeXml(style.frameTextColor)}">${escapeXml(style.frameSubtitle.trim())}</text>`,
      )
    }
  }

  // 可选二维码背景图（带透明度覆盖在纯色底之上、码点之下）
  if (useBgImage) {
    const opacity = clamp(style.bgImageOpacity, 0.05, 0.65).toFixed(2)
    bgParts.push(
      `<image href="${escapeXml(style.bgImageDataUrl)}" x="${qrBoxX}" y="${qrBoxY}" width="${qrCanvasSide}" height="${qrCanvasSide}" preserveAspectRatio="xMidYMid slice" opacity="${opacity}" clip-path="url(#${bgClipId})"/>`,
    )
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
  const eyePositions: Array<{ x: number; y: number; cornerIndex: 0 | 1 | 2 }> = [
    { x: qrOriginX, y: qrOriginY, cornerIndex: 0 },
    { x: qrOriginX + (count - 7) * unit, y: qrOriginY, cornerIndex: 1 },
    { x: qrOriginX, y: qrOriginY + (count - 7) * unit, cornerIndex: 2 },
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
        cornerIndex: pos.cornerIndex,
      }),
    )
    .join('')

  // 前景图层：使用 SVG <mask> 让上传的前景图精准填满全部码点与码眼
  let qrBodySvg = ''
  if (useFgImage) {
    const maskId = 'qr-fg-img-mask'
    defsParts.push(
      `<mask id="${maskId}"><rect x="0" y="0" width="${totalW}" height="${totalH}" fill="#000000"/><g fill="#FFFFFF">${dotShapes.join('')}</g>${eyesSvg}</mask>`,
    )
    qrBodySvg = `<image href="${escapeXml(style.fgImageDataUrl)}" x="${qrOriginX}" y="${qrOriginY}" width="${qrInnerSide}" height="${qrInnerSide}" preserveAspectRatio="xMidYMid slice" mask="url(#${maskId})"/>`
  } else {
    qrBodySvg = `<g fill="${dataFill}">${dotShapes.join('')}</g>${eyesSvg}`
  }

  const logoSvg = renderLogoOverlay({
    qrOriginX,
    qrOriginY,
    qrSide: qrInnerSide,
    style,
  })

  const defsSvg = defsParts.length > 0 ? `<defs>${defsParts.join('')}</defs>` : ''

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">`,
    defsSvg,
    bgParts.join(''),
    qrBodySvg,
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
    isVersionFallback,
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

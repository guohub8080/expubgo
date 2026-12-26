/** @jsxImportSource react */
/**
 * 二维码可视化缩略图组件集：
 * - PresetMiniQr：微缩真实风格二维码标本（供内置预设与「我的样式」复用）；
 * - DotThumb：12 种码点造型矢量图例；
 * - EyeThumb：10 种码眼造型矢量图例；
 * - LogoThumb：11 款内置 Logo 图库 + 无 Logo / 自定义图例；
 * - FrameThumb：8 款外框与标签模板图例。
 */
import { Ban, ImagePlus } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import type {
  I_QrStyleConfig,
  T_QrBuiltinLogo,
  T_QrDotStyle,
  T_QrEyeStyle,
  T_QrFrameStyle,
} from '../types'
import { findBuiltinLogoMeta } from '../utils/logoLibrary'

/** 微缩真实风格二维码标本（支持局部 patch 或完整样式配置） */
export function PresetMiniQr(props: {
  id: string
  patch: Partial<I_QrStyleConfig>
  fallbackColor?: string
}) {
  const { id, patch, fallbackColor = '#111827' } = props
  const gradId = `qr-mini-${id}`
  const frameStyle = defaultTo(patch.frameStyle, 'none')
  const bg =
    frameStyle === 'wechat-banner' || frameStyle === 'poster'
      ? defaultTo(patch.frameBgColor, '#07C160')
      : defaultTo(patch.bgColor, '#FFFFFF')
  const fgStart = defaultTo(patch.fgColor, fallbackColor)
  const fgEnd = defaultTo(patch.fgColorEnd, fgStart)
  const hasGrad =
    patch.fgMode !== 'solid' &&
    patch.gradientDirection !== 'none' &&
    isNotNil(patch.fgColorEnd)
  const fillRef = hasGrad ? `url(#${gradId})` : fgStart
  const eyeColor = patch.isCustomEyeColor
    ? defaultTo(patch.eyeOuterColor, fgStart)
    : fillRef
  const dotStyle = defaultTo(patch.dotStyle, 'square')
  const eyeRadius =
    patch.eyeStyle === 'circle' || patch.eyeStyle === 'thin-circle'
      ? 4.5
      : patch.eyeStyle === 'rounded' ||
          patch.eyeStyle === 'leaf' ||
          patch.eyeStyle === 'bubble' ||
          patch.eyeStyle === 'single-corner'
        ? 2.2
        : 0

  // 横版信息卡 / 公众号横卡给更贴合的横版微缩图例
  if (frameStyle === 'horizontal-info' || frameStyle === 'wechat-banner') {
    const isDarkCard = frameStyle === 'wechat-banner'
    const cardBg = defaultTo(patch.frameBgColor, isDarkCard ? '#07C160' : '#FFFFFF')
    const lineFill = isDarkCard ? '#FFFFFF' : '#1E293B'
    return (
      <svg
        viewBox="0 0 36 36"
        className="size-10 shrink-0 rounded-lg border border-black/10 shadow-2xs dark:border-white/15"
        aria-hidden
      >
        <rect width="36" height="36" fill={isDarkCard ? '#F1F5F9' : '#F8FAFC'} />
        <rect x="2" y="7" width="32" height="22" rx="4" fill={cardBg} stroke="#CBD5E1" strokeWidth="0.8" />
        <rect x="5" y="11.5" width="11" height="2.4" rx="1.2" fill={lineFill} />
        <rect x="5" y="16" width="9" height="1.6" rx="0.8" fill={lineFill} fillOpacity="0.65" />
        <rect x="5" y="19.5" width="10" height="1.6" rx="0.8" fill={lineFill} fillOpacity="0.5" />
        <rect x="5" y="23" width="7" height="1.6" rx="0.8" fill={lineFill} fillOpacity="0.4" />
        <rect x="19" y="10" width="12.5" height="12.5" rx="2" fill="#FFFFFF" />
        <rect x="20.5" y="11.5" width="3.8" height="3.8" fill="none" stroke={fgStart} strokeWidth="1.2" />
        <rect x="26.2" y="11.5" width="3.8" height="3.8" fill="none" stroke={fgStart} strokeWidth="1.2" />
        <rect x="20.5" y="17.2" width="3.8" height="3.8" fill="none" stroke={fgStart} strokeWidth="1.2" />
        <rect x="26.5" y="17.5" width="3" height="3" fill={fgStart} />
      </svg>
    )
  }

  // 竖版展板微缩图例
  if (frameStyle === 'poster') {
    const headerBg = defaultTo(patch.frameBgColor, '#0169B6')
    return (
      <svg
        viewBox="0 0 36 36"
        className="size-10 shrink-0 rounded-lg border border-black/10 shadow-2xs dark:border-white/15"
        aria-hidden
      >
        <rect width="36" height="36" fill="#FFFFFF" />
        <rect width="36" height="12" fill={headerBg} />
        <rect x="9" y="4.8" width="18" height="2.4" rx="1.2" fill="#FFFFFF" />
        <rect x="8" y="10" width="20" height="20" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
        <rect x="11" y="13" width="5" height="5" rx="1" fill="none" stroke={fgStart} strokeWidth="1.4" />
        <rect x="20" y="13" width="5" height="5" rx="1" fill="none" stroke={fgStart} strokeWidth="1.4" />
        <rect x="11" y="22" width="5" height="5" rx="1" fill="none" stroke={fgStart} strokeWidth="1.4" />
        <rect x="20.5" y="22.5" width="4" height="4" rx="0.8" fill={headerBg} />
      </svg>
    )
  }

  const renderDot = (cx: number, cy: number, key: string) => {
    if (dotStyle === 'dots' || dotStyle === 'small-dots') {
      const r = dotStyle === 'small-dots' ? 1.3 : 1.65
      return <circle key={key} cx={cx + 1.8} cy={cy + 1.8} r={r} fill={fillRef} />
    }
    if (dotStyle === 'diamond' || dotStyle === 'star') {
      return (
        <polygon
          key={key}
          points={`${cx + 1.8},${cy} ${cx + 3.6},${cy + 1.8} ${cx + 1.8},${cy + 3.6} ${cx},${cy + 1.8}`}
          fill={fillRef}
        />
      )
    }
    const rx = dotStyle === 'rounded' || dotStyle === 'liquid' ? 1.1 : 0
    return <rect key={key} x={cx} y={cy} width="3.6" height="3.6" rx={rx} fill={fillRef} />
  }

  return (
    <svg
      viewBox="0 0 36 36"
      className="size-10 shrink-0 rounded-lg border border-black/10 shadow-2xs dark:border-white/15"
      aria-hidden
    >
      {hasGrad && (
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={fgStart} />
            <stop offset="100%" stopColor={fgEnd} />
          </linearGradient>
        </defs>
      )}
      <rect width="36" height="36" fill={bg} />
      {frameStyle === 'scan-box' && (
        <>
          <rect x="2" y="2" width="32" height="32" rx="4.5" fill="none" stroke="#CBD5E1" strokeWidth="1" />
          <rect x="11" y="4.2" width="14" height="2" rx="1" fill="#111827" />
          <path
            d="M5.5 11.5 V9.2 Q5.5 8 6.7 8 H9 M27 8 H29.3 Q30.5 8 30.5 9.2 V11.5 M5.5 27.5 V29.8 Q5.5 31 6.7 31 H9 M27 31 H29.3 Q30.5 31 30.5 29.8 V27.5"
            fill="none"
            stroke="#64748B"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </>
      )}
      <g transform={frameStyle === 'scan-box' ? 'translate(3 7.5) scale(0.83)' : undefined}>
        <rect x="4" y="4" width="10" height="10" rx={eyeRadius} fill="none" stroke={eyeColor} strokeWidth="2.2" />
        <rect x="7.2" y="7.2" width="3.6" height="3.6" rx={eyeRadius > 0 ? 1 : 0} fill={eyeColor} />

        <rect x="22" y="4" width="10" height="10" rx={eyeRadius} fill="none" stroke={eyeColor} strokeWidth="2.2" />
        <rect x="25.2" y="7.2" width="3.6" height="3.6" rx={eyeRadius > 0 ? 1 : 0} fill={eyeColor} />

        <rect x="4" y="22" width="10" height="10" rx={eyeRadius} fill="none" stroke={eyeColor} strokeWidth="2.2" />
        <rect x="7.2" y="25.2" width="3.6" height="3.6" rx={eyeRadius > 0 ? 1 : 0} fill={eyeColor} />

        {dotStyle === 'liquid' || dotStyle === 'h-bars' ? (
          <>
            <rect x="16.2" y="16.2" width="9.6" height="3.4" rx="1.7" fill={fillRef} />
            <rect x="20.2" y="21.6" width="11.2" height="3.4" rx="1.7" fill={fillRef} />
            <rect x="16.2" y="27.2" width="8.6" height="3.4" rx="1.7" fill={fillRef} />
          </>
        ) : (
          <>
            {renderDot(16.2, 16.2, 'd1')}
            {renderDot(21.2, 16.2, 'd2')}
            {renderDot(27.2, 16.2, 'd3')}
            {renderDot(16.2, 22.2, 'd4')}
            {renderDot(22.2, 22.2, 'd5')}
            {renderDot(28.2, 22.2, 'd6')}
            {renderDot(16.2, 28.2, 'd7')}
            {renderDot(27.2, 28.2, 'd8')}
          </>
        )}
      </g>
    </svg>
  )
}

export function DotThumb({ kind }: { kind: T_QrDotStyle }) {
  if (kind === 'square') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3" y="3" width="6.5" height="6.5" fill="currentColor" />
        <rect x="9.5" y="3" width="6.5" height="6.5" fill="currentColor" />
        <rect x="18.5" y="11" width="6.5" height="6.5" fill="currentColor" />
        <rect x="3" y="11" width="6.5" height="6.5" fill="currentColor" />
        <rect x="11" y="18.5" width="6.5" height="6.5" fill="currentColor" />
        <rect x="18.5" y="18.5" width="6.5" height="6.5" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'rounded') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3" y="3" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="11" y="3" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="19" y="11" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="3" y="11" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="11" y="19" width="6" height="6" rx="2" fill="currentColor" />
        <rect x="19" y="19" width="6" height="6" rx="2" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'tiles') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3" y="3" width="6" height="6" rx="1" fill="currentColor" />
        <rect x="11" y="3" width="6" height="6" rx="1" fill="currentColor" />
        <rect x="19" y="11" width="6" height="6" rx="1" fill="currentColor" />
        <rect x="3" y="11" width="6" height="6" rx="1" fill="currentColor" />
        <rect x="11" y="19" width="6" height="6" rx="1" fill="currentColor" />
        <rect x="19" y="19" width="6" height="6" rx="1" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'small-square') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="4" y="4" width="4.4" height="4.4" fill="currentColor" />
        <rect x="11.8" y="4" width="4.4" height="4.4" fill="currentColor" />
        <rect x="19.6" y="11.8" width="4.4" height="4.4" fill="currentColor" />
        <rect x="4" y="11.8" width="4.4" height="4.4" fill="currentColor" />
        <rect x="11.8" y="19.6" width="4.4" height="4.4" fill="currentColor" />
        <rect x="19.6" y="19.6" width="4.4" height="4.4" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'dots') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <circle cx="6" cy="6" r="3" fill="currentColor" />
        <circle cx="14" cy="6" r="3" fill="currentColor" />
        <circle cx="22" cy="14" r="3" fill="currentColor" />
        <circle cx="6" cy="14" r="3" fill="currentColor" />
        <circle cx="14" cy="22" r="3" fill="currentColor" />
        <circle cx="22" cy="22" r="3" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'small-dots') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <circle cx="6" cy="6" r="2.1" fill="currentColor" />
        <circle cx="14" cy="6" r="2.1" fill="currentColor" />
        <circle cx="22" cy="14" r="2.1" fill="currentColor" />
        <circle cx="6" cy="14" r="2.1" fill="currentColor" />
        <circle cx="14" cy="22" r="2.1" fill="currentColor" />
        <circle cx="22" cy="22" r="2.1" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'liquid') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <path
          d="M3 6a3 3 0 0 1 3-3h8a3 3 0 0 1 0 6H9v5a3 3 0 0 1-6 0V6Z"
          fill="currentColor"
        />
        <path
          d="M19 14a3 3 0 0 1 6 0v8a3 3 0 0 1-3 3h-8a3 3 0 0 1 0-6h5v-5Z"
          fill="currentColor"
        />
      </svg>
    )
  }
  if (kind === 'h-bars') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3" y="4" width="15" height="4.5" rx="2.25" fill="currentColor" />
        <rect x="10" y="11.8" width="15" height="4.5" rx="2.25" fill="currentColor" />
        <rect x="3" y="19.5" width="12" height="4.5" rx="2.25" fill="currentColor" />
        <circle cx="22" cy="21.75" r="2.25" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'v-bars') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="4" y="3" width="4.5" height="15" rx="2.25" fill="currentColor" />
        <rect x="11.8" y="10" width="4.5" height="15" rx="2.25" fill="currentColor" />
        <rect x="19.5" y="3" width="4.5" height="12" rx="2.25" fill="currentColor" />
        <circle cx="21.75" cy="22" r="2.25" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'star') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <path d="M6 2.5 L7.4 4.6 L9.5 6 L7.4 7.4 L6 9.5 L4.6 7.4 L2.5 6 L4.6 4.6 Z" fill="currentColor" />
        <path d="M14 2.5 L15.4 4.6 L17.5 6 L15.4 7.4 L14 9.5 L12.6 7.4 L10.5 6 L12.6 4.6 Z" fill="currentColor" />
        <path d="M22 10.5 L23.4 12.6 L25.5 14 L23.4 15.4 L22 17.5 L20.6 15.4 L18.5 14 L20.6 12.6 Z" fill="currentColor" />
        <path d="M14 18.5 L15.4 20.6 L17.5 22 L15.4 23.4 L14 25.5 L12.6 23.4 L10.5 22 L12.6 20.6 Z" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'grid') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3" y="3" width="6.2" height="6.2" rx="1" fill="currentColor" />
        <rect x="10.9" y="3" width="6.2" height="6.2" rx="1" fill="currentColor" />
        <rect x="18.8" y="3" width="6.2" height="6.2" rx="1" fill="currentColor" />
        <rect x="3" y="10.9" width="6.2" height="6.2" rx="1" fill="currentColor" />
        <rect x="18.8" y="10.9" width="6.2" height="6.2" rx="1" fill="currentColor" />
        <rect x="10.9" y="18.8" width="6.2" height="6.2" rx="1" fill="currentColor" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 28" className="size-6 text-foreground">
      <polygon points="6,2.8 9.2,6 6,9.2 2.8,6" fill="currentColor" />
      <polygon points="14,2.8 17.2,6 14,9.2 10.8,6" fill="currentColor" />
      <polygon points="22,10.8 25.2,14 22,17.2 18.8,14" fill="currentColor" />
      <polygon points="6,10.8 9.2,14 6,17.2 2.8,14" fill="currentColor" />
      <polygon points="14,18.8 17.2,22 14,25.2 10.8,22" fill="currentColor" />
      <polygon points="22,18.8 25.2,22 22,25.2 18.8,22" fill="currentColor" />
    </svg>
  )
}

export function EyeThumb({ kind }: { kind: T_QrEyeStyle }) {
  if (kind === 'square') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3.5" y="3.5" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="3" />
        <rect x="9.5" y="9.5" width="9" height="9" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'rounded') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3.5" y="3.5" width="21" height="21" rx="5" fill="none" stroke="currentColor" strokeWidth="3" />
        <rect x="9.5" y="9.5" width="9" height="9" rx="2.5" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'circle' || kind === 'thin-circle') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <circle
          cx="14"
          cy="14"
          r="10.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={kind === 'thin-circle' ? '2' : '3.2'}
        />
        <circle cx="14" cy="14" r={kind === 'thin-circle' ? '4' : '4.8'} fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'leaf') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <path
          d="M12 3.5h10.5a2 2 0 0 1 2 2V16a8.5 8.5 0 0 1-8.5 8.5H5.5a2 2 0 0 1-2-2V12A8.5 8.5 0 0 1 12 3.5Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        />
        <path
          d="M13 9.5h4.5a1 1 0 0 1 1 1V15a3.5 3.5 0 0 1-3.5 3.5h-4.5a1 1 0 0 1-1-1V13A3.5 3.5 0 0 1 13 9.5Z"
          fill="currentColor"
        />
      </svg>
    )
  }
  if (kind === 'single-corner' || kind === 'bubble') {
    const r = kind === 'bubble' ? 9.5 : 6.5
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <path
          d={`M${3.5 + r} 3.5 H${24.5 - r} Q24.5 3.5 24.5 ${3.5 + r} V24.5 H${3.5 + r} Q3.5 24.5 3.5 ${24.5 - r} V${3.5 + r} Q3.5 3.5 ${3.5 + r} 3.5 Z`}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        />
        <rect
          x="9.5"
          y="9.5"
          width="9"
          height="9"
          rx={kind === 'bubble' ? '4.5' : '2.5'}
          fill="currentColor"
        />
      </svg>
    )
  }
  if (kind === 'diamond') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <polygon points="14,2.8 25.2,14 14,25.2 2.8,14" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
        <polygon points="14,8.6 19.4,14 14,19.4 8.6,14" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'star') {
    return (
      <svg viewBox="0 0 28 28" className="size-6 text-foreground">
        <rect x="3.5" y="3.5" width="21" height="21" rx="5" fill="none" stroke="currentColor" strokeWidth="2.8" />
        <path d="M14 8 L16 12 L20 14 L16 16 L14 20 L12 16 L8 14 L12 12 Z" fill="currentColor" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 28" className="size-6 text-foreground">
      {[5, 11, 17, 23].flatMap((x) =>
        [5, 11, 17, 23]
          .filter((y) => x === 5 || x === 23 || y === 5 || y === 23)
          .map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" fill="currentColor" />),
      )}
      <circle cx="14" cy="14" r="3.6" fill="currentColor" />
    </svg>
  )
}

export function LogoThumb({ kind }: { kind: T_QrBuiltinLogo }) {
  if (kind === 'none') {
    return (
      <span className="flex size-7 items-center justify-center rounded-lg border border-border/80 bg-muted/40 text-muted-foreground">
        <Ban className="size-3.5" />
      </span>
    )
  }
  if (kind === 'custom') {
    return (
      <span className="flex size-7 items-center justify-center rounded-lg border border-dashed border-border bg-muted/40 text-foreground">
        <ImagePlus className="size-3.5" />
      </span>
    )
  }
  const meta = findBuiltinLogoMeta(kind)
  if (!isNotNil(meta)) return null
  const isLightBg = meta.bg.toUpperCase() === '#FFFFFF'
  return (
    <svg
      viewBox="0 0 32 32"
      className={isLightBg ? 'size-7 rounded-lg ring-1 ring-border/75' : 'size-7 rounded-lg'}
      aria-hidden
      dangerouslySetInnerHTML={{
        __html: `<rect width="32" height="32" rx="7" fill="${meta.bg}"/>${meta.glyphSvg}`,
      }}
    />
  )
}

export function FrameThumb({ kind }: { kind: T_QrFrameStyle }) {
  if (kind === 'scan-box') {
    return (
      <svg viewBox="0 0 32 36" className="h-7 w-6 text-foreground">
        <rect x="2" y="2" width="28" height="32" rx="4.5" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" />
        <rect x="9" y="5" width="14" height="2.2" rx="1.1" fill="currentColor" />
        <path
          d="M5.5 13.5 V11.5 Q5.5 10.5 6.5 10.5 H8.8 M23.2 10.5 H25.5 Q26.5 10.5 26.5 11.5 V13.5 M5.5 26.5 V28.5 Q5.5 29.5 6.5 29.5 H8.8 M23.2 29.5 H25.5 Q26.5 29.5 26.5 28.5 V26.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <rect x="8.5" y="13.5" width="15" height="13" rx="1.5" fill="currentColor" fillOpacity="0.2" />
      </svg>
    )
  }
  if (kind === 'horizontal-info') {
    return (
      <svg viewBox="0 0 36 32" className="h-7 w-8 text-foreground">
        <rect x="1.5" y="5" width="33" height="22" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <rect x="4.5" y="9" width="11" height="2.4" rx="1.2" fill="currentColor" />
        <rect x="4.5" y="14" width="9" height="1.6" rx="0.8" fill="currentColor" fillOpacity="0.5" />
        <rect x="4.5" y="18" width="10" height="1.6" rx="0.8" fill="currentColor" fillOpacity="0.4" />
        <rect x="19" y="9" width="12.5" height="14" rx="1.5" fill="currentColor" fillOpacity="0.22" />
      </svg>
    )
  }
  if (kind === 'wechat-banner') {
    return (
      <svg viewBox="0 0 36 32" className="h-7 w-8 text-foreground">
        <rect x="1.5" y="5" width="33" height="22" rx="3.5" fill="#07C160" />
        <rect x="4.5" y="10" width="11" height="2.6" rx="1.3" fill="#FFFFFF" />
        <rect x="4.5" y="15" width="9.5" height="1.8" rx="0.9" fill="#FFFFFF" fillOpacity="0.78" />
        <rect x="19.5" y="8.8" width="12" height="14.4" rx="2" fill="#FFFFFF" />
      </svg>
    )
  }
  if (kind === 'poster') {
    return (
      <svg viewBox="0 0 32 36" className="h-7 w-6 text-foreground">
        <rect x="2" y="2" width="28" height="32" rx="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M2 6 a4 4 0 0 1 4 -4 h20 a4 4 0 0 1 4 4 v6 H2 Z" fill="currentColor" fillOpacity="0.78" />
        <rect x="6" y="10.5" width="20" height="18" rx="2" fill="currentColor" fillOpacity="0.18" />
        <rect x="10" y="30.5" width="12" height="1.8" rx="0.9" fill="currentColor" fillOpacity="0.45" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 32 36" className="h-7 w-6 text-foreground">
      {kind === 'none' ? (
        <rect
          x="4"
          y="6"
          width="24"
          height="24"
          rx="2"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      ) : kind === 'bottom-label' ? (
        <>
          <rect x="2" y="2" width="28" height="32" rx="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <rect x="6" y="5" width="20" height="20" rx="1.5" fill="currentColor" fillOpacity="0.18" />
          <rect x="9" y="28" width="14" height="2.4" rx="1.2" fill="currentColor" />
        </>
      ) : kind === 'card' ? (
        <>
          <rect
            x="2"
            y="2"
            width="28"
            height="32"
            rx="6"
            fill="currentColor"
            fillOpacity="0.08"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <rect x="6" y="6" width="20" height="19" rx="2" fill="currentColor" fillOpacity="0.22" />
          <rect x="10" y="28" width="12" height="2.4" rx="1.2" fill="currentColor" />
        </>
      ) : (
        <>
          <rect x="2" y="2" width="28" height="32" rx="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <rect x="10" y="5" width="12" height="2" rx="1" fill="currentColor" />
          <rect x="6" y="9" width="20" height="17" rx="1.5" fill="currentColor" fillOpacity="0.18" />
          <rect x="9" y="29" width="14" height="2" rx="1" fill="currentColor" />
        </>
      )}
    </svg>
  )
}

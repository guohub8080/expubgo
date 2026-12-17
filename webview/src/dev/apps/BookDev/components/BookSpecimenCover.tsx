/** @jsxImportSource react */
/**
 * 精装书封组件（BookSpecimenCover）：
 * - 常态（rotateY(0deg)）：严格正对零倾斜，外硬壳采用温润圆角，内页隐藏于封面之后；
 * - 悬停（scale(1.03) + 前封面绕左侧书脊轴平滑掀开 -30deg）：封底 0deg 纹丝不动，
 *   4 张严格 0px 纯直角白纸按透视等距（-14/-18/-21/-24deg）自然层叠展开；
 * - 独立 2D 静态底座阴影层位于 [perspective] 外部，无 blur() 滤镜与 opacity 动画，杜绝 WKWebView 阴影跳变；
 * - 支持传入任意满版自定义 coverArt（内置本地书精装封面或未来的响应式 TSX 封面），未传时呈现克制的默认出版封面。
 */
import { useEffect, useId, useState, type ReactNode } from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil, isString } from 'es-toolkit/predicate'
import { resolveBookRelativeUrl } from '@guohub8080/expub-suitekit/book'

interface I_DefaultBookPalette {
  coverBg: string
  backBg: string
  ink: string
  inkMuted: string
  accent: string
  orbFrom: string
  orbTo: string
  rule: string
  isLightCover: boolean
}

/** 远端书包默认硬壳色盘（多本远端书自动区分，无刺眼渐变） */
const DEFAULT_BOOK_PALETTES: readonly I_DefaultBookPalette[] = [
  {
    coverBg: '#0F2544',
    backBg: '#081529',
    ink: '#FFFFFF',
    inkMuted: 'rgba(224, 242, 254, 0.76)',
    accent: '#67E8F9',
    orbFrom: '#38BDF8',
    orbTo: '#1D4ED8',
    rule: 'rgba(255, 255, 255, 0.18)',
    isLightCover: false,
  },
  {
    coverBg: '#1F2937',
    backBg: '#111827',
    ink: '#F8FAFC',
    inkMuted: 'rgba(226, 232, 240, 0.72)',
    accent: '#93C5FD',
    orbFrom: '#60A5FA',
    orbTo: '#334155',
    rule: 'rgba(255, 255, 255, 0.16)',
    isLightCover: false,
  },
  {
    coverBg: '#E1F1FD',
    backBg: '#92BFE3',
    ink: '#0F2E57',
    inkMuted: 'rgba(15, 46, 87, 0.68)',
    accent: '#1565C0',
    orbFrom: '#60A5FA',
    orbTo: '#2563EB',
    rule: 'rgba(15, 46, 87, 0.16)',
    isLightCover: true,
  },
  {
    coverBg: '#15332A',
    backBg: '#0A1C16',
    ink: '#F0FDF4',
    inkMuted: 'rgba(209, 250, 229, 0.74)',
    accent: '#D4B475',
    orbFrom: '#34D399',
    orbTo: '#065F46',
    rule: 'rgba(255, 255, 255, 0.16)',
    isLightCover: false,
  },
]

function pickDefaultPalette(index: number): I_DefaultBookPalette {
  const safeIndex = index >= 0 ? index : 0
  return DEFAULT_BOOK_PALETTES[safeIndex % DEFAULT_BOOK_PALETTES.length]
}

/** 深色书皮左侧 7px 窄装订竖条 */
const DARK_SPINE_STRIP_BG =
  'linear-gradient(90deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.16) 35%, rgba(255,255,255,0.08) 68%, rgba(0,0,0,0.26) 100%)'

/** 浅色书皮左侧 7px 窄装订竖条（柔和压痕，不发脏） */
const LIGHT_SPINE_STRIP_BG =
  'linear-gradient(90deg, rgba(15,23,42,0.18) 0%, rgba(15,23,42,0.07) 38%, rgba(255,255,255,0.45) 70%, rgba(15,23,42,0.16) 100%)'

/** 扉页内侧折痕柔和压影 */
const INNER_PAGE_SHADOW =
  'linear-gradient(90deg, rgba(15,23,42,0.14) 0%, rgba(15,23,42,0.04) 12%, rgba(15,23,42,0) 34%, rgba(15,23,42,0) 92%, rgba(15,23,42,0.10) 100%)'

/** 静止书芯底层细密纸纹（每 2px 一道纸张分层） */
const PAGE_STACK_RIGHT_EDGE = [
  'linear-gradient(90deg, rgba(15,23,42,0.12) 0%, rgba(15,23,42,0) 18%, rgba(15,23,42,0) 86%, rgba(15,23,42,0.12) 100%)',
  'repeating-linear-gradient(90deg, #FFFFFF 0px, #FFFFFF 1px, #D3DBE6 1px, #D3DBE6 2px)',
].join(', ')

function DefaultHardcoverArtwork(props: {
  palette: I_DefaultBookPalette
  title: string
  baseUrl?: string
  icon?: string
  chapterCount: number
  articleCount: number
  badgeText: string
}) {
  const { palette, title, baseUrl, icon, chapterCount, articleCount, badgeText } = props
  const svgPrefix = useId().replace(/:/g, '')
  const [isImgBroken, setIsImgBroken] = useState(false)

  useEffect(() => {
    setIsImgBroken(false)
  }, [icon, baseUrl])

  const trimmedIcon = isString(icon) ? icon.trim() : ''
  const isInlineSvg = trimmedIcon.startsWith('<svg')
  const imgSrc =
    trimmedIcon.length > 0 && !isInlineSvg && !isImgBroken && isString(baseUrl)
      ? resolveBookRelativeUrl({ baseUrl, relativePath: trimmedIcon })
      : ''
  const initial = defaultTo(Array.from(title.trim())[0], '书').toUpperCase()

  return (
    <span
      className="relative flex h-full w-full flex-col justify-between overflow-hidden"
      style={{ backgroundColor: palette.coverBg, color: palette.ink }}
    >
      {/* 几何出版底纹（唯一渐变 ID，多本同屏零冲突） */}
      <svg
        aria-hidden
        viewBox="0 0 156 206"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${svgPrefix}-orb`} x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor={palette.orbFrom} stopOpacity="0.88" />
            <stop offset="100%" stopColor={palette.orbTo} stopOpacity="0.92" />
          </linearGradient>
        </defs>
        <g
          stroke={palette.isLightCover ? '#0F2E57' : '#FFFFFF'}
          strokeOpacity={palette.isLightCover ? '0.07' : '0.06'}
          strokeWidth="0.75"
        >
          <line x1="42" y1="0" x2="42" y2="206" />
          <line x1="80" y1="0" x2="80" y2="206" />
          <line x1="118" y1="0" x2="118" y2="206" />
          <line x1="0" y1="52" x2="156" y2="52" />
          <line x1="0" y1="104" x2="156" y2="104" />
          <line x1="0" y1="156" x2="156" y2="156" />
        </g>
        <circle cx="122" cy="64" r="46" fill={`url(#${svgPrefix}-orb)`} opacity="0.9" />
        <circle
          cx="62"
          cy="104"
          r="30"
          fill="none"
          stroke={palette.accent}
          strokeOpacity="0.34"
          strokeWidth="1"
        />
      </svg>

      {/* 顶部角标与书徽 */}
      <span className="relative z-10 flex items-center justify-between pt-[16px] pr-[15px] pl-[20px]">
        <span
          className="code-font-family text-[9px] font-medium tracking-wider uppercase"
          style={{ color: palette.inkMuted }}
        >
          {badgeText}
        </span>
        {isInlineSvg ? (
          <span
            aria-hidden
            className="inline-flex size-5 items-center justify-center [&>svg]:size-4"
            style={{ color: palette.accent }}
            dangerouslySetInnerHTML={{ __html: trimmedIcon }}
          />
        ) : imgSrc.length > 0 ? (
          <img
            src={imgSrc}
            alt=""
            onError={() => setIsImgBroken(true)}
            className="size-5 rounded-[4px] object-contain"
          />
        ) : (
          <span
            aria-hidden
            className="code-font-family inline-flex size-5 items-center justify-center rounded-[5px] text-[10px] font-semibold"
            style={{
              backgroundColor: palette.isLightCover
                ? 'rgba(15,46,87,0.10)'
                : 'rgba(255,255,255,0.12)',
              color: palette.ink,
            }}
          >
            {initial}
          </span>
        )}
      </span>

      {/* 底部书名与章节统计 */}
      <span className="relative z-10 mt-auto flex flex-col gap-2 pr-[15px] pb-[15px] pl-[20px]">
        <span className="line-clamp-2 text-[14.5px] leading-[1.32] font-semibold tracking-tight">
          {title}
        </span>
        <span className="h-px w-full" style={{ backgroundColor: palette.rule }} aria-hidden />
        <span
          className="code-font-family flex items-center justify-between text-[10px] tabular-nums"
          style={{ color: palette.inkMuted }}
        >
          <span>
            {chapterCount}章 / {articleCount}篇
          </span>
          <span>ExPubBook</span>
        </span>
      </span>
    </span>
  )
}

export interface I_BookSpecimenCoverProps {
  paletteIndex: number
  title: string
  baseUrl?: string
  icon?: string
  chapterCount: number
  articleCount: number
  badgeText?: string
  /** 可选自定义满版封面内容（内置本地书精装封面或未来的响应式 TSX 封面） */
  coverArt?: ReactNode
  /** 封面底色（配合自定义 coverArt 使用） */
  coverBg?: string
  /** 静止封底硬壳色（配合自定义 coverArt 使用，需与白色裁切纸页保持清晰对比） */
  backBg?: string
  /** 是否为浅色书皮（自动调柔左侧 7px 装订竖条与内高光） */
  isLightCover?: boolean
  onClick: () => void
}

export function BookSpecimenCover(props: I_BookSpecimenCoverProps) {
  const {
    paletteIndex,
    title,
    baseUrl,
    icon,
    chapterCount,
    articleCount,
    badgeText,
    coverArt,
    coverBg,
    backBg,
    isLightCover,
    onClick,
  } = props

  const palette = pickDefaultPalette(paletteIndex)
  const resolvedCoverBg = defaultTo(coverBg, palette.coverBg)
  const resolvedBackBg = defaultTo(backBg, palette.backBg)
  const resolvedIsLight = defaultTo(isLightCover, palette.isLightCover)

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`打开「${title}」阅读预览`}
      className="group/book relative block h-[206px] w-[156px] cursor-pointer text-left focus-visible:outline-none"
    >
      {/* 整本书微抬缩放层：常驻合成层承载整本书（阴影 + 封底 + 5 层白纸 + 封面）的 scale(1 -> 1.03) */}
      <span className="relative block h-full w-full transition-transform duration-350 ease-out will-change-transform [transform:translateZ(0)_scale(1)] group-hover/book:[transform:translateZ(0)_scale(1.03)] group-focus-visible/book:[transform:translateZ(0)_scale(1.03)]">
        {/* 独立 2D 静态底座阴影层：完全脱离 [perspective] 3D 上下文、无 filter:blur、无 opacity 动画，动画中与静止后零跳变 */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 block rounded-l-[2px] rounded-r-[7px]"
          style={{
            boxShadow:
              '0 2px 4px rgba(15,23,42,0.12), 6px 14px 26px -6px rgba(15,23,42,0.26), 0 1px 2px rgba(15,23,42,0.10)',
          }}
        />

        {/* 独立 3D 翻页舞台（内部所有层均无外 box-shadow 与 filter，杜绝 WKWebView 动画结束退层时的阴影突变） */}
        <span className="relative block h-full w-full [perspective:1100px]">
          {/* 1. 静止封底（0deg 纹丝不动，外硬壳采用 7px 温润圆角） */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 z-0 block rounded-l-[2px] rounded-r-[7px]"
            style={{ backgroundColor: resolvedBackBg }}
          />

          {/* 2. 静止白色书芯底层（严格 0px 纯直角裁切纸页，内缩 4px 漂口，0deg 纹丝不动） */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-[4px] right-[4px] bottom-[4px] left-[2px] z-[1] block rounded-none border-y border-r border-slate-300/85"
            style={{ background: PAGE_STACK_RIGHT_EDGE, borderRadius: 0 }}
          />

          {/* 3. 紧密层叠的多层白色纯直角内页（按 -30deg 透视等距校准 -14/-18/-21/-24deg，每层均匀露出 ~2.2px 齐切纸边） */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-[4px] right-[4px] bottom-[4px] left-[1px] z-[2] block rounded-none border-y border-r border-slate-300/70 bg-[#F4F6FA] transition-transform duration-350 ease-out will-change-transform [transform-origin:0%_50%] [transform:translateZ(0)_rotateY(0deg)] group-hover/book:[transform:translateZ(0)_rotateY(-14deg)] group-focus-visible/book:[transform:translateZ(0)_rotateY(-14deg)]"
            style={{ backgroundImage: INNER_PAGE_SHADOW, borderRadius: 0 }}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute top-[4px] right-[4px] bottom-[4px] left-[1px] z-[3] block rounded-none border-y border-r border-slate-300/70 bg-[#F8FAFC] transition-transform duration-350 ease-out will-change-transform [transform-origin:0%_50%] [transform:translateZ(0)_rotateY(0deg)] group-hover/book:[transform:translateZ(0)_rotateY(-18deg)] group-focus-visible/book:[transform:translateZ(0)_rotateY(-18deg)]"
            style={{ backgroundImage: INNER_PAGE_SHADOW, borderRadius: 0 }}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute top-[4px] right-[4px] bottom-[4px] left-[1px] z-[4] block rounded-none border-y border-r border-slate-300/75 bg-[#FCFDFF] transition-transform duration-350 ease-out will-change-transform [transform-origin:0%_50%] [transform:translateZ(0)_rotateY(0deg)] group-hover/book:[transform:translateZ(0)_rotateY(-21deg)] group-focus-visible/book:[transform:translateZ(0)_rotateY(-21deg)]"
            style={{ backgroundImage: INNER_PAGE_SHADOW, borderRadius: 0 }}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute top-[4px] right-[4px] bottom-[4px] left-[1px] z-[5] block rounded-none border-y border-r border-slate-300/80 bg-white transition-transform duration-350 ease-out will-change-transform [transform-origin:0%_50%] [transform:translateZ(0)_rotateY(0deg)] group-hover/book:[transform:translateZ(0)_rotateY(-24deg)] group-focus-visible/book:[transform:translateZ(0)_rotateY(-24deg)]"
            style={{ backgroundImage: INNER_PAGE_SHADOW, borderRadius: 0 }}
          />

          {/* 4. 前封面（外硬壳 7px 温润圆角，常态严格 0deg 正对零倾斜；悬停绕左侧书脊轴平滑掀开 -30deg） */}
          <span
            className="relative z-10 flex h-full w-full flex-col justify-between overflow-hidden rounded-l-[2px] rounded-r-[7px] transition-transform duration-350 ease-out will-change-transform [transform-origin:0%_50%] [transform:translateZ(0)_rotateY(0deg)] [backface-visibility:hidden] group-hover/book:[transform:translateZ(0)_rotateY(-30deg)] group-focus-visible/book:[transform:translateZ(0)_rotateY(-30deg)]"
            style={{
              backgroundColor: resolvedCoverBg,
              boxShadow: resolvedIsLight
                ? 'inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -1px 0 rgba(15,23,42,0.14), inset -1px 0 0 rgba(15,23,42,0.12)'
                : 'inset 0 1px 0 rgba(255,255,255,0.24), inset 0 -1px 0 rgba(0,0,0,0.32), inset -1px 0 0 rgba(0,0,0,0.22)',
            }}
          >
            {/* 极克制的摄影棚斜向环境光（仅在常态给正对硬壳添微弱体积光感，零塑料眩光） */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 z-20 block"
              style={{
                background: resolvedIsLight
                  ? 'linear-gradient(150deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 44%, rgba(15,23,42,0.07) 100%)'
                  : 'linear-gradient(150deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.12) 100%)',
              }}
            />
            {/* 左侧 7px 窄侧边装订竖条 + 1px 实体折缝线 + 1px 极轻亮缘 */}
            <span
              aria-hidden
              className="pointer-events-none absolute top-0 bottom-0 left-0 z-20 block w-[7px]"
              style={{
                background: resolvedIsLight ? LIGHT_SPINE_STRIP_BG : DARK_SPINE_STRIP_BG,
              }}
            />
            <span
              aria-hidden
              className={`pointer-events-none absolute top-0 bottom-0 left-[7px] z-20 block w-px ${
                resolvedIsLight ? 'bg-slate-900/14' : 'bg-black/30'
              }`}
            />
            <span
              aria-hidden
              className={`pointer-events-none absolute top-0 bottom-0 left-[8px] z-20 block w-px ${
                resolvedIsLight ? 'bg-white/65' : 'bg-white/18'
              }`}
            />

            {isNotNil(coverArt) ? (
              coverArt
            ) : (
              <DefaultHardcoverArtwork
                palette={palette}
                title={title}
                baseUrl={baseUrl}
                icon={icon}
                chapterCount={chapterCount}
                articleCount={articleCount}
                badgeText={defaultTo(badgeText, 'REMOTE')}
              />
            )}
          </span>
        </span>
      </span>
    </button>
  )
}

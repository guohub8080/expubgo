/** @jsxImportSource react */
/**
 * 精装书封组件（BookSpecimenCover）—— 严格采用 Vercel Geist <Book /> 纯 CSS 3D 刚体范式：
 * - 常态（rotateY(0deg)）：封面位于 z=0，1:1 视网膜锐利，单一完整精装硬壳（背面与纸页完全藏于 Z 轴之后，绝无「两张卡」错层感）；
 * - 书脊折沟（book-bind）：连续全包精装封面上的多段装订压痕光影，而非生硬的彩色左边框；
 * - 悬停（rotateY(-20deg)）：纯 CSS transition 驱动整本刚体平顺侧转（零 JS 指针追踪、零 React 重渲染、零卡顿），
 *   按真实 3D 透视自然转出垂直立于侧面的纤薄纸页切面（固定 22px，与篇数无关）与封底。
 */
import { useEffect, useState } from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { isString } from 'es-toolkit/predicate'
import { Layers } from 'lucide-react'
import { resolveBookRelativeUrl } from '@guohub8080/expub-suitekit/book'

interface I_GeistBookPalette {
  /** 全包硬壳主封面色（哑光精装） */
  coverBg: string
  /** 封底略深半阶 */
  backBg: string
  /** 极细外轮廓描边 */
  border: string
  /** 封面印刷主墨色、次墨色、图标强调色与分隔细线 */
  ink: string
  inkMuted: string
  iconInk: string
  rule: string
  /** 暗面书皮需要更深一点的装订压痕对比 */
  isDarkSurface: boolean
}

/** 哑光精装全包色盘：首档沿用 ExPubBook 浅天蓝精装底色，多本书自然区分 */
const GEIST_BOOK_PALETTES: readonly I_GeistBookPalette[] = [
  {
    coverBg: '#E6F1FC',
    backBg: '#C8DFF7',
    border: 'rgba(21, 93, 177, 0.16)',
    ink: '#123A70',
    inkMuted: 'rgba(18, 58, 112, 0.62)',
    iconInk: '#1976D2',
    rule: 'rgba(18, 58, 112, 0.14)',
    isDarkSurface: false,
  },
  {
    coverBg: '#1F2937',
    backBg: '#111827',
    border: 'rgba(255, 255, 255, 0.10)',
    ink: '#F8FAFC',
    inkMuted: 'rgba(241, 245, 249, 0.62)',
    iconInk: '#67E8F9',
    rule: 'rgba(255, 255, 255, 0.14)',
    isDarkSurface: true,
  },
  {
    coverBg: '#E7F5EE',
    backBg: '#C6E6D6',
    border: 'rgba(15, 118, 87, 0.16)',
    ink: '#124937',
    inkMuted: 'rgba(18, 73, 55, 0.62)',
    iconInk: '#0F8A64',
    rule: 'rgba(18, 73, 55, 0.14)',
    isDarkSurface: false,
  },
  {
    coverBg: '#ECEFFE',
    backBg: '#CFD7FA',
    border: 'rgba(57, 73, 171, 0.16)',
    ink: '#263278',
    inkMuted: 'rgba(38, 50, 120, 0.62)',
    iconInk: '#4455C8',
    rule: 'rgba(38, 50, 120, 0.14)',
    isDarkSurface: false,
  },
  {
    coverBg: '#E7F6F8',
    backBg: '#C2E6EC',
    border: 'rgba(11, 91, 103, 0.16)',
    ink: '#0B4E59',
    inkMuted: 'rgba(11, 78, 89, 0.62)',
    iconInk: '#0D8596',
    rule: 'rgba(11, 78, 89, 0.14)',
    isDarkSurface: false,
  },
  {
    coverBg: '#F3F4F6',
    backBg: '#D8DCE3',
    border: 'rgba(30, 41, 59, 0.15)',
    ink: '#1E293B',
    inkMuted: 'rgba(30, 41, 59, 0.58)',
    iconInk: '#334155',
    rule: 'rgba(30, 41, 59, 0.13)',
    isDarkSurface: false,
  },
]

function pickPaletteByIndex(index: number): I_GeistBookPalette {
  const safeIndex = index >= 0 ? index : 0
  return GEIST_BOOK_PALETTES[safeIndex % GEIST_BOOK_PALETTES.length]
}

/** Vercel Geist 经典连续装订压痕渐变（浅色书皮版） */
const LIGHT_BOOK_BIND_GRADIENT = [
  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0) 14%, rgba(255,255,255,0.42) 30%, rgba(255,255,255,0) 50%, rgba(255,255,255,0) 76%, rgba(255,255,255,0.55) 90%, rgba(255,255,255,0) 100%)',
  'linear-gradient(90deg, rgba(15,23,42,0.06) 0%, rgba(15,23,42,0.12) 12%, rgba(15,23,42,0) 30%, rgba(15,23,42,0.02) 52%, rgba(15,23,42,0.14) 73%, rgba(15,23,42,0.24) 76%, rgba(15,23,42,0.07) 86%, rgba(15,23,42,0) 100%)',
].join(', ')

/** Vercel Geist 经典连续装订压痕渐变（深色书皮版） */
const DARK_BOOK_BIND_GRADIENT = [
  'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0) 14%, rgba(255,255,255,0.18) 30%, rgba(255,255,255,0) 50%, rgba(255,255,255,0) 76%, rgba(255,255,255,0.18) 90%, rgba(255,255,255,0) 100%)',
  'linear-gradient(90deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.34) 12%, rgba(0,0,0,0) 30%, rgba(0,0,0,0.08) 52%, rgba(0,0,0,0.32) 73%, rgba(0,0,0,0.52) 76%, rgba(0,0,0,0.18) 86%, rgba(0,0,0,0) 100%)',
].join(', ')

/** 右侧纸页切面条纹（仅在 rotateY(-20deg) 侧转时顺透视露出） */
const PAGE_BLOCK_TEXTURE = [
  'linear-gradient(90deg, rgba(15,23,42,0.14) 0%, rgba(15,23,42,0.02) 22%, rgba(15,23,42,0) 78%, rgba(15,23,42,0.12) 100%)',
  'repeating-linear-gradient(90deg, #FFFFFF 0px, #FFFFFF 1.5px, #D8DFE8 1.5px, #D8DFE8 3px)',
].join(', ')

export function BookSpecimenCover(props: {
  paletteIndex: number
  title: string
  baseUrl: string
  icon?: string
  chapterCount: number
  articleCount: number
  sharedCount: number
  isInteractive: boolean
  onClick: () => void
}) {
  const {
    paletteIndex,
    title,
    baseUrl,
    icon,
    chapterCount,
    articleCount,
    sharedCount,
    isInteractive,
    onClick,
  } = props
  const palette = pickPaletteByIndex(paletteIndex)
  const [isImgBroken, setIsImgBroken] = useState(false)

  useEffect(() => {
    setIsImgBroken(false)
  }, [icon, baseUrl])

  const trimmedIcon = isString(icon) ? icon.trim() : ''
  const isInlineSvg = trimmedIcon.startsWith('<svg')
  const imgSrc =
    trimmedIcon.length > 0 && !isInlineSvg && !isImgBroken
      ? resolveBookRelativeUrl({ baseUrl, relativePath: trimmedIcon })
      : ''
  const initial = defaultTo(Array.from(title.trim())[0], '书').toUpperCase()

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`打开「${title}」阅读预览`}
      className="group/book relative block h-[206px] w-[156px] cursor-pointer text-left focus-visible:outline-none [perspective:900px]"
    >
      {/* 3D 刚体旋转容器：常态 0deg 完全闭合如一本书；悬停平滑 rotateY(-20deg) 露出侧面纸页 */}
      <span className="relative block h-full w-full transition-transform duration-300 ease-out [transform-style:preserve-3d] group-hover/book:[transform:rotateY(-20deg)_scale(1.035)_translateX(-4px)] group-focus-visible/book:[transform:rotateY(-20deg)_scale(1.035)_translateX(-4px)]">
        {/* 1. 前封面（严格位于 z=0，常态 1:1 锐利且完全遮住背面与纸页） */}
        <span
          className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-l-[3px] rounded-r-[6px] [backface-visibility:hidden]"
          style={{
            transform: 'translateZ(0px)',
            backgroundColor: palette.coverBg,
            boxShadow: `0 1px 2px rgba(15,23,42,0.06), 0 8px 18px -6px rgba(15,23,42,0.16), inset 0 0 0 1px ${palette.border}`,
          }}
        >
          {/* Vercel Geist 连续书脊装订压痕（book-bind，宽度 18px） */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 left-0 z-20 block w-[18px]"
            style={{
              background: palette.isDarkSurface
                ? DARK_BOOK_BIND_GRADIENT
                : LIGHT_BOOK_BIND_GRADIENT,
            }}
          />

          {/* 右上角纯色丝带书签（无渐变，颜色编码交互模式） */}
          <svg
            aria-hidden
            viewBox="0 0 14 24"
            className="pointer-events-none absolute top-0 right-[14px] z-20 h-[22px] w-[13px]"
          >
            <path
              d="M0 0h14v21.8a1.2 1.2 0 0 1-1.7 1.1L7 20.6l-5.3 2.3A1.2 1.2 0 0 1 0 21.8V0z"
              fill={isInteractive ? '#D94449' : '#94A3B8'}
            />
          </svg>

          {/* 封面版面内容（未来接入响应式 TSX 活封面时可直接替换此层） */}
          <span className="relative z-10 flex h-full w-full flex-col justify-between pt-[28px] pr-[15px] pb-[15px] pl-[28px]">
            <span className="flex flex-col items-start gap-3">
              <span
                className="inline-flex size-8 items-center justify-center"
                style={{ color: palette.iconInk }}
              >
                {isInlineSvg ? (
                  <span
                    className="inline-flex size-7 items-center justify-center [&>svg]:h-full [&>svg]:w-full"
                    aria-hidden
                    dangerouslySetInnerHTML={{ __html: trimmedIcon }}
                  />
                ) : imgSrc.length > 0 ? (
                  <img
                    src={imgSrc}
                    alt=""
                    className="size-7 object-contain"
                    draggable={false}
                    onError={() => setIsImgBroken(true)}
                  />
                ) : (
                  <span className="text-xl font-semibold tracking-tight select-none">
                    {initial}
                  </span>
                )}
              </span>

              <span
                className="line-clamp-2 text-[14px] leading-[1.35] font-semibold tracking-tight"
                style={{ color: palette.ink }}
              >
                {title}
              </span>
            </span>

            <span className="block w-full">
              <span
                aria-hidden
                className="mb-2 block h-px w-full"
                style={{ backgroundColor: palette.rule }}
              />
              <span
                className="code-font-family flex items-center justify-between text-[10px] font-medium tabular-nums"
                style={{ color: palette.inkMuted }}
              >
                <span>
                  {chapterCount}章 / {articleCount}篇
                </span>
                {sharedCount > 0 ? (
                  <span
                    className="inline-flex items-center gap-0.5"
                    title={`${sharedCount} 个共享模块`}
                  >
                    <Layers className="size-2.5 opacity-80" />
                    {sharedCount}
                  </span>
                ) : null}
              </span>
            </span>
          </span>
        </span>

        {/* 2. 右侧垂直纸页切面（固定 20px 纤薄厚度，内缩 3px 硬壳漂口，常态完全隐藏，悬停侧转自然露出） */}
        <span
          aria-hidden
          className="pointer-events-none absolute top-[3px] left-0 block h-[200px] w-[20px]"
          style={{
            transform: 'translateX(143px) translateZ(-11px) rotateY(90deg)',
            background: PAGE_BLOCK_TEXTURE,
          }}
        />

        {/* 3. 封底（位于 z=-22px，与前封面平齐包住纸页切面） */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 block rounded-l-[3px] rounded-r-[6px]"
          style={{
            transform: 'translateZ(-22px)',
            backgroundColor: palette.backBg,
            boxShadow: '0 14px 28px -10px rgba(15, 23, 42, 0.24)',
          }}
        />
      </span>
    </button>
  )
}

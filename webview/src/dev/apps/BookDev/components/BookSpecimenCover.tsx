/** @jsxImportSource react */
/**
 * 立体精装书封组件（BookSpecimenCover）：
 * 延续 ExPubGo 首页书架的 3D 翻页精装书语言（156×200 竖版黄金比例），
 * 融合真实纸页厚度、悬停探出的横线内页、布面书脊压纹、纯色状态书签与 manifest 书徽章。
 * 书签色编码交互状态：纯朱砂红 #E5484D = 交互组件开启，静默灰 #94A3B8 = 仅静态 JSON。
 */
import { useEffect, useState } from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { isString } from 'es-toolkit/predicate'
import { Layers } from 'lucide-react'
import { resolveBookRelativeUrl } from '@guohub8080/expub-suitekit/book'

interface I_ClothPalette {
  coverFrom: string
  coverTo: string
  border: string
  spineFrom: string
  spineTo: string
  inkColor: string
  pillBg: string
}

/** 清雅出版布面色盘：首档固定沿用 ExPubBook 浅天蓝主视觉，多本书籍按序自然区分 */
const CLOTH_PALETTES: readonly I_ClothPalette[] = [
  {
    coverFrom: '#E6F4FF',
    coverTo: '#C2E2FF',
    border: '#8BC5F7',
    spineFrom: '#2196F3',
    spineTo: '#1565C0',
    inkColor: '#1565C0',
    pillBg: 'rgba(21, 101, 192, 0.10)',
  },
  {
    coverFrom: '#E4F8FA',
    coverTo: '#BEEDF3',
    border: '#7ED7E4',
    spineFrom: '#00ACC1',
    spineTo: '#007C91',
    inkColor: '#007C91',
    pillBg: 'rgba(0, 124, 145, 0.10)',
  },
  {
    coverFrom: '#EAEFFF',
    coverTo: '#CEDAFE',
    border: '#A2B7FA',
    spineFrom: '#5468E7',
    spineTo: '#3949AB',
    inkColor: '#3949AB',
    pillBg: 'rgba(57, 73, 171, 0.10)',
  },
  {
    coverFrom: '#E4F7EF',
    coverTo: '#C2EBDA',
    border: '#8AD4B7',
    spineFrom: '#16A37A',
    spineTo: '#0F7657',
    inkColor: '#0F7657',
    pillBg: 'rgba(15, 118, 87, 0.10)',
  },
  {
    coverFrom: '#F1ECFD',
    coverTo: '#DED3F9',
    border: '#BEAEEB',
    spineFrom: '#7E57C2',
    spineTo: '#5E35B1',
    inkColor: '#5E35B1',
    pillBg: 'rgba(94, 53, 177, 0.10)',
  },
  {
    coverFrom: '#EEF2F7',
    coverTo: '#D9E1EC',
    border: '#B5C2D4',
    spineFrom: '#4B5A70',
    spineTo: '#2C3748',
    inkColor: '#2C3748',
    pillBg: 'rgba(44, 55, 72, 0.10)',
  },
]

function pickPaletteByIndex(index: number): I_ClothPalette {
  const safeIndex = index >= 0 ? index : 0
  return CLOTH_PALETTES[safeIndex % CLOTH_PALETTES.length]
}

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
  const [isHovered, setIsHovered] = useState(false)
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
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-label={`打开「${title}」阅读预览`}
      className="group/book relative block h-[196px] w-[152px] cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 rounded-[14px]"
    >
      {/* 底层书页梯形（左窄右宽透视） */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-[3px] left-0 block h-[190px] w-[157px] rounded-[13px] border border-border/90 transition-all duration-300"
        style={{
          background:
            'linear-gradient(to bottom right, rgba(255,255,255,0.95), rgba(241,245,249,0.75))',
          boxShadow: isHovered
            ? '6px 10px 22px rgba(15,23,42,0.13)'
            : '2px 5px 12px rgba(15,23,42,0.07)',
          transform: isHovered
            ? 'perspective(620px) rotateY(-6deg) translateX(6px)'
            : 'perspective(620px) rotateY(-4deg) translateY(2px)',
          transformOrigin: '0% 50%',
        }}
      />

      {/* 中间横线内页：悬停时从封面与底页间自然探出 */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-[2px] left-[1px] z-[6] block h-[192px] w-[155px] rounded-[13px] border border-border/80 bg-white transition-all duration-300"
        style={{
          transform: isHovered
            ? 'perspective(480px) rotateY(-14deg) rotateZ(5deg) scale(0.92) translateX(20px) translateY(-7px)'
            : 'perspective(620px) rotateY(-2deg) rotateZ(0.25deg)',
          transformOrigin: '0% 50%',
          boxShadow: isHovered
            ? '3px 5px 12px rgba(15,23,42,0.10)'
            : '1px 1px 4px rgba(15,23,42,0.04)',
        }}
      >
        <span
          className="absolute top-[14px] right-[10px] bottom-[14px] left-[18px] block"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(100, 116, 139, 0.16) 0px, rgba(100, 116, 139, 0.16) 1px, transparent 1px, transparent 15px)',
          }}
        />
        <span
          className="absolute top-0 bottom-0 left-[9px] block w-px"
          style={{ background: 'rgba(229, 72, 77, 0.24)' }}
        />
      </span>

      {/* 精装前封面 */}
      <span
        className="relative z-10 flex h-[196px] w-[152px] flex-col overflow-hidden rounded-[13px] transition-all duration-300 ease-out"
        style={{
          background: `linear-gradient(148deg, ${palette.coverFrom} 0%, ${palette.coverTo} 100%)`,
          boxShadow: isHovered
            ? `inset 0 0 0 1px ${palette.border}, 0 6px 18px rgba(15,23,42,0.14)`
            : `inset 0 0 0 1px ${palette.border}, 0 2px 6px rgba(15,23,42,0.06)`,
          transform: isHovered ? 'perspective(760px) rotateY(-22deg)' : 'none',
          transformOrigin: '0% 50%',
        }}
      >
        {/* 左侧精装布脊 + 三道压纹线 */}
        <span
          aria-hidden
          className="absolute top-0 bottom-0 left-0 z-10 block w-[12px]"
          style={{
            background: `linear-gradient(to bottom, ${palette.spineFrom}, ${palette.spineTo})`,
          }}
        >
          <span className="absolute top-[20%] right-[2px] left-[2px] block h-px bg-white/30" />
          <span className="absolute top-[50%] right-[2px] left-[2px] block h-px bg-white/30" />
          <span className="absolute top-[80%] right-[2px] left-[2px] block h-px bg-white/30" />
        </span>

        {/* 书脊折痕与内衬虚线 */}
        <span aria-hidden className="absolute top-0 bottom-0 left-[12px] z-[2] block w-px bg-black/10" />
        <span
          aria-hidden
          className="pointer-events-none absolute top-[10px] bottom-[10px] left-[17px] z-[3] block w-[1.5px] opacity-30"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(15,23,42,0.45) 0px, rgba(15,23,42,0.45) 4px, transparent 4px, transparent 8px)',
          }}
        />

        {/* 右上角纯色丝带书签：朱砂红 = 交互开启，静默灰 = 仅静态 */}
        <svg
          aria-hidden
          viewBox="0 0 18 28"
          className="absolute top-0 right-[18px] z-20 h-[28px] w-[18px] drop-shadow-[0_1.5px_1.5px_rgba(15,23,42,0.16)]"
        >
          <path
            d="M0 0h18v25.6a1.6 1.6 0 0 1-2.26 1.46L9 24.2l-6.74 2.86A1.6 1.6 0 0 1 0 25.6V0z"
            fill={isInteractive ? '#E5484D' : '#94A3B8'}
          />
        </svg>

        {/* 居中压印纸白徽章 */}
        <span className="relative z-10 flex flex-1 flex-col items-center justify-center pl-[12px] pt-[18px]">
          <span
            className="flex size-[64px] items-center justify-center rounded-[16px] bg-white/95 shadow-xs ring-1 ring-black/6 transition-transform duration-300 group-hover/book:scale-105"
            style={{ color: palette.inkColor }}
          >
            {isInlineSvg ? (
              <span
                className="inline-flex size-9 items-center justify-center [&>svg]:h-full [&>svg]:w-full"
                aria-hidden
                dangerouslySetInnerHTML={{ __html: trimmedIcon }}
              />
            ) : imgSrc.length > 0 ? (
              <img
                src={imgSrc}
                alt=""
                className="size-9 object-contain"
                draggable={false}
                onError={() => setIsImgBroken(true)}
              />
            ) : (
              <span className="text-2xl font-semibold tracking-tight select-none">{initial}</span>
            )}
          </span>
        </span>

        {/* 封面底部版记胶囊（使用 guohub-fonts jb-mono 等宽数字） */}
        <span className="relative z-10 flex items-center justify-center gap-1.5 pl-[12px] pb-[14px]">
          <span
            className="code-font-family inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tabular-nums"
            style={{ color: palette.inkColor, backgroundColor: palette.pillBg }}
          >
            <span>{chapterCount}章</span>
            <span className="opacity-40">/</span>
            <span>{articleCount}篇</span>
            {sharedCount > 0 ? (
              <>
                <span className="opacity-40">·</span>
                <span className="inline-flex items-center gap-0.5" title={`${sharedCount} 个共享模块`}>
                  <Layers className="size-2.5" />
                  {sharedCount}
                </span>
              </>
            ) : null}
          </span>
        </span>
      </span>
    </button>
  )
}

/** @jsxImportSource react */
/**
 * 美术馆精装画册书封组件（BookSpecimenCover）：
 * 纯 CSS 3D + 内联 SVG 纸纹滤镜 + 指针跟随掌上微倾与流动镜面光泽（零 Three.js / WebGL）。
 * - 统一纤薄精装轮廓（厚度固定，与篇数无关）；
 * - 物理层次：微露纸页切边 + 压纹布脊 + 双线折沟压痕 + 微弱特种纸肌理 + 流动镜面光泽 + 纯色丝带书签；
 * - 顶层质感与折沟独立成覆盖层，后续可直接无缝承载响应式 TSX 活封面（<ExPubBookCover>）。
 */
import { useEffect, useState, type CSSProperties, type PointerEvent } from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { isString } from 'es-toolkit/predicate'
import { Layers } from 'lucide-react'
import { resolveBookRelativeUrl } from '@guohub8080/expub-suitekit/book'

/** 极细特种纸/细布纹内联 SVG 纹理（纯背景贴图，避免 CSS filter 在 3D 倾斜时触发低分辨率栅格化） */
const PAPER_GRAIN_DATA_URI = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E")`

interface I_MonographPalette {
  coverFrom: string
  coverMid: string
  coverTo: string
  border: string
  frameStroke: string
  spineDark: string
  spineMid: string
  spineLight: string
  inkColor: string
  mutedInkColor: string
}

/** 精装画册色盘：首档固定沿用 ExPubBook 浅天蓝主视觉，多本书籍按序呈现克制的出版布面 */
const MONOGRAPH_PALETTES: readonly I_MonographPalette[] = [
  {
    coverFrom: '#EAF5FF',
    coverMid: '#D4EAFF',
    coverTo: '#BBDDFD',
    border: 'rgba(116, 178, 240, 0.72)',
    frameStroke: 'rgba(21, 101, 192, 0.14)',
    spineDark: '#1254A8',
    spineMid: '#1E80DF',
    spineLight: '#49A6F8',
    inkColor: '#155DB1',
    mutedInkColor: 'rgba(21, 93, 177, 0.72)',
  },
  {
    coverFrom: '#E8FAFC',
    coverMid: '#CFF1F6',
    coverTo: '#B4E5ED',
    border: 'rgba(104, 196, 212, 0.72)',
    frameStroke: 'rgba(0, 124, 145, 0.14)',
    spineDark: '#00687A',
    spineMid: '#0095AD',
    spineLight: '#33BDD2',
    inkColor: '#007084',
    mutedInkColor: 'rgba(0, 112, 132, 0.72)',
  },
  {
    coverFrom: '#EDF1FF',
    coverMid: '#DBE3FE',
    coverTo: '#C5D3FD',
    border: 'rgba(143, 165, 245, 0.72)',
    frameStroke: 'rgba(57, 73, 171, 0.14)',
    spineDark: '#2E3B8E',
    spineMid: '#4A5CD2',
    spineLight: '#7686ED',
    inkColor: '#3646A6',
    mutedInkColor: 'rgba(54, 70, 166, 0.72)',
  },
  {
    coverFrom: '#E8F8F1',
    coverMid: '#CFEFE1',
    coverTo: '#B6E4D0',
    border: 'rgba(118, 200, 166, 0.72)',
    frameStroke: 'rgba(15, 118, 87, 0.14)',
    spineDark: '#0B5E45',
    spineMid: '#138D68',
    spineLight: '#3BB892',
    inkColor: '#0E6E51',
    mutedInkColor: 'rgba(14, 110, 81, 0.72)',
  },
  {
    coverFrom: '#F3EEFD',
    coverMid: '#E5DCFA',
    coverTo: '#D5C7F6',
    border: 'rgba(176, 156, 232, 0.72)',
    frameStroke: 'rgba(94, 53, 177, 0.14)',
    spineDark: '#4B2896',
    spineMid: '#6E46C2',
    spineLight: '#9774DF',
    inkColor: '#5831A8',
    mutedInkColor: 'rgba(88, 49, 168, 0.72)',
  },
  {
    coverFrom: '#F1F4F8',
    coverMid: '#E3E9F1',
    coverTo: '#D2DCE8',
    border: 'rgba(164, 179, 200, 0.75)',
    frameStroke: 'rgba(44, 55, 72, 0.13)',
    spineDark: '#242F3F',
    spineMid: '#405068',
    spineLight: '#667892',
    inkColor: '#2C384B',
    mutedInkColor: 'rgba(44, 56, 75, 0.70)',
  },
]

function pickPaletteByIndex(index: number): I_MonographPalette {
  const safeIndex = index >= 0 ? index : 0
  return MONOGRAPH_PALETTES[safeIndex % MONOGRAPH_PALETTES.length]
}

interface I_TiltState {
  isActive: boolean
  /** 归一化指针位置 (-1 ~ 1) */
  nx: number
  ny: number
}

const REST_TILT: I_TiltState = { isActive: false, nx: 0, ny: 0 }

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
  const [tilt, setTilt] = useState<I_TiltState>(REST_TILT)
  const [isImgBroken, setIsImgBroken] = useState(false)

  useEffect(() => {
    setIsImgBroken(false)
  }, [icon, baseUrl])

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'touch') return
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2))
    const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2))
    setTilt({ isActive: true, nx, ny })
  }

  const handlePointerLeave = () => {
    setTilt(REST_TILT)
  }

  const trimmedIcon = isString(icon) ? icon.trim() : ''
  const isInlineSvg = trimmedIcon.startsWith('<svg')
  const imgSrc =
    trimmedIcon.length > 0 && !isInlineSvg && !isImgBroken
      ? resolveBookRelativeUrl({ baseUrl, relativePath: trimmedIcon })
      : ''
  const initial = defaultTo(Array.from(title.trim())[0], '书').toUpperCase()

  // 克制的掌上微倾角与反向光斑位置
  const rotateY = tilt.isActive ? tilt.nx * 8.5 : 0
  const rotateX = tilt.isActive ? -tilt.ny * 5.5 : 0
  const translateY = tilt.isActive ? -5 : 0
  const glareX = tilt.isActive ? 50 + tilt.nx * 38 : 26
  const glareY = tilt.isActive ? 50 + tilt.ny * 38 : 18
  const shadowShiftX = tilt.isActive ? -tilt.nx * 9 : 0

  const stageTransformStyle: CSSProperties = {
    transform: `perspective(920px) translateY(${translateY}px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`,
    transition: tilt.isActive
      ? 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
  }

  return (
    <button
      type="button"
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onBlur={handlePointerLeave}
      aria-label={`打开「${title}」阅读预览`}
      className="group/book relative block h-[206px] w-[158px] cursor-pointer rounded-[12px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
    >
      {/* 双层美术馆展台落地影（贴地深接触影 + 随倾角反向微移的柔和环境漫射影） */}
      <span
        aria-hidden
        className="pointer-events-none absolute right-[8px] bottom-[-6px] left-[6px] block h-[18px] rounded-full transition-all duration-300"
        style={{
          background: 'rgba(15, 23, 42, 0.22)',
          filter: tilt.isActive ? 'blur(14px)' : 'blur(9px)',
          opacity: tilt.isActive ? 0.52 : 0.38,
          transform: `translateX(${shadowShiftX.toFixed(1)}px) scaleX(${tilt.isActive ? 0.94 : 0.96})`,
        }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-[4px] top-[14px] bottom-[-2px] block rounded-[12px] transition-all duration-300"
        style={{
          boxShadow: tilt.isActive
            ? `${(shadowShiftX * 1.1).toFixed(1)}px 22px 34px -10px rgba(15, 23, 42, 0.22)`
            : '0 10px 22px -10px rgba(15, 23, 42, 0.14)',
        }}
      />

      {/* 整本画册的微倾舞台 */}
      <span className="relative block h-full w-full" style={stageTransformStyle}>
        {/* 统一纤薄的纸页微露边（固定 3px 精装切边，不随篇数变厚） */}
        <span
          aria-hidden
          className="pointer-events-none absolute top-[4px] right-0 bottom-[4px] left-[8px] block rounded-r-[11px] border border-border/75"
          style={{
            background:
              'linear-gradient(to right, rgba(226,232,240,0.92), rgba(255,255,255,0.98) 55%, rgba(226,232,240,0.94))',
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(100, 116, 139, 0.11) 0px, rgba(100, 116, 139, 0.11) 1px, transparent 1px, transparent 4px)',
          }}
        />

        {/* 精装前封面主体（左贴齐、右留 3px 给纸页切边） */}
        <span
          className="relative z-10 flex h-full w-[154px] flex-col overflow-hidden rounded-l-[6px] rounded-r-[11px]"
          style={{
            background: `linear-gradient(148deg, ${palette.coverFrom} 0%, ${palette.coverMid} 52%, ${palette.coverTo} 100%)`,
            boxShadow: `inset 0 0 0 1px ${palette.border}, inset 0 1px 0 rgba(255, 255, 255, 0.72), inset -1px 0 0 rgba(15, 23, 42, 0.06)`,
          }}
        >
          {/* 1. 封面版面内容层（未来接入响应式 TSX 活封面时可直接替换此层） */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-[11px] right-[11px] bottom-[11px] left-[25px] block rounded-[6px]"
            style={{ boxShadow: `inset 0 0 0 1px ${palette.frameStroke}` }}
          />

          {/* 居中压印纸白徽章 */}
          <span className="relative z-10 flex flex-1 flex-col items-center justify-center pl-[14px] pt-[18px]">
            <span
              className="flex size-[66px] items-center justify-center rounded-[17px] bg-white/95 transition-transform duration-300 group-hover/book:scale-[1.03]"
              style={{
                color: palette.inkColor,
                boxShadow:
                  '0 4px 14px -4px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.9), inset 0 0 0 1px rgba(15, 23, 42, 0.06)',
              }}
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

          {/* 底部克制版记（jb-mono 无胶囊纯排印） */}
          <span
            className="code-font-family relative z-10 flex items-center justify-center gap-1.5 pl-[14px] pb-[18px] text-[10.5px] font-medium tracking-tight tabular-nums"
            style={{ color: palette.mutedInkColor }}
          >
            <span>{chapterCount}章</span>
            <span className="opacity-40">/</span>
            <span>{articleCount}篇</span>
            {sharedCount > 0 ? (
              <>
                <span className="opacity-35">·</span>
                <span
                  className="inline-flex items-center gap-0.5"
                  title={`${sharedCount} 个共享模块`}
                >
                  <Layers className="size-2.5 opacity-80" />
                  {sharedCount}
                </span>
              </>
            ) : null}
          </span>

          {/* 2. 左侧弧面布脊（圆柱光影过渡 + 三道盲压横纹） */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 left-0 z-20 block w-[13px]"
            style={{
              background: `linear-gradient(90deg, ${palette.spineDark} 0%, ${palette.spineLight} 34%, ${palette.spineMid} 74%, ${palette.spineDark} 100%)`,
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.28)',
            }}
          >
            <span className="absolute top-[19%] right-[2px] left-[2px] block h-px bg-white/25" />
            <span className="absolute top-[50%] right-[2px] left-[2px] block h-px bg-white/25" />
            <span className="absolute top-[81%] right-[2px] left-[2px] block h-px bg-white/25" />
          </span>

          {/* 3. 双线实体铰链压痕（暗槽 + 紧贴高光唇边，形成真实的硬壳折沟触感） */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 left-[13px] z-20 block w-[5px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(15,23,42,0.22) 0%, rgba(15,23,42,0.06) 45%, rgba(255,255,255,0.62) 72%, rgba(255,255,255,0) 100%)',
            }}
          />

          {/* 4. 极微弱特种纸/布纹肌理层（去塑料渐变感，纯贴图零模糊） */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 z-20 block opacity-[0.07] mix-blend-overlay"
            style={{ backgroundImage: PAPER_GRAIN_DATA_URI, backgroundSize: '120px 120px' }}
          />

          {/* 5. 指针跟随流动镜面光泽（斜向环境微光 + 指针追踪高光斑） */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 z-30 block mix-blend-soft-light transition-opacity duration-300"
            style={{
              opacity: tilt.isActive ? 1 : 0.45,
              background: `radial-gradient(circle at ${glareX.toFixed(1)}% ${glareY.toFixed(1)}%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.20) 34%, transparent 66%), linear-gradient(125deg, rgba(255,255,255,0.26) 0%, transparent 44%, rgba(15,23,42,0.06) 100%)`,
            }}
          />

          {/* 6. 右上角纯色丝带书签（无渐变，顶部微折光 + 柔和纸面投影） */}
          <svg
            aria-hidden
            viewBox="0 0 18 28"
            className="pointer-events-none absolute top-0 right-[18px] z-30 h-[28px] w-[18px] drop-shadow-[0_1.5px_1.5px_rgba(15,23,42,0.16)]"
          >
            <path
              d="M0 0h18v25.6a1.6 1.6 0 0 1-2.26 1.46L9 24.2l-6.74 2.86A1.6 1.6 0 0 1 0 25.6V0z"
              fill={isInteractive ? '#E5484D' : '#94A3B8'}
            />
            <rect x="0" y="0" width="18" height="1.5" fill="#FFFFFF" opacity="0.28" />
          </svg>
        </span>
      </span>
    </button>
  )
}

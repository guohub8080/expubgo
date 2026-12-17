/** @jsxImportSource react */
/**
 * 哑光精装画册书封组件（BookSpecimenCover）：
 * - 视觉定位：美术馆 / 独立出版哑光特种纸精装（去塑料高光、去悬浮贴纸感、克制锐利边角）；
 * - 统一纤薄纸页轮廓（厚度固定，与篇数无关）；
 * - 零 React 重渲染动效：pointermove 仅写 ref + rAF 阻尼插值，只驱动 GPU transform / opacity，
 *   不触碰 box-shadow / filter / 渐变重绘，在 Tauri WKWebView 下 120fps 零卡顿。
 */
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil, isString } from 'es-toolkit/predicate'
import { Layers } from 'lucide-react'
import { resolveBookRelativeUrl } from '@guohub8080/expub-suitekit/book'

interface I_PressPalette {
  /** 哑光特种纸封面底色（极微弱纸面明暗，零塑料反光） */
  paperTop: string
  paperBottom: string
  /** 极细精装硬壳边缘描边 */
  edgeBorder: string
  /** 哑光装帧布脊色 */
  spineBase: string
  spineEdge: string
  /** 印刷主墨色与次墨色 */
  ink: string
  inkMuted: string
  ruleColor: string
}

/** 哑光独立出版色盘：低眩光、高印刷对比度，首档沿用 ExPubBook 雾蓝特种纸 + 钴蓝布脊 */
const PRESS_PALETTES: readonly I_PressPalette[] = [
  {
    paperTop: '#F0F6FC',
    paperBottom: '#E6EFF8',
    edgeBorder: 'rgba(20, 75, 150, 0.16)',
    spineBase: '#1D6FD8',
    spineEdge: '#1558B0',
    ink: '#133F7C',
    inkMuted: 'rgba(19, 63, 124, 0.62)',
    ruleColor: 'rgba(19, 63, 124, 0.14)',
  },
  {
    paperTop: '#F8F9FB',
    paperBottom: '#EFEFF3',
    edgeBorder: 'rgba(30, 41, 59, 0.16)',
    spineBase: '#2E3746',
    spineEdge: '#1F2631',
    ink: '#1E293B',
    inkMuted: 'rgba(30, 41, 59, 0.58)',
    ruleColor: 'rgba(30, 41, 59, 0.13)',
  },
  {
    paperTop: '#EEF7F3',
    paperBottom: '#E3F0EA',
    edgeBorder: 'rgba(21, 87, 66, 0.16)',
    spineBase: '#1F7A5C',
    spineEdge: '#165D45',
    ink: '#144D3A',
    inkMuted: 'rgba(20, 77, 58, 0.60)',
    ruleColor: 'rgba(20, 77, 58, 0.14)',
  },
  {
    paperTop: '#F2F4FC',
    paperBottom: '#E7EBF8',
    edgeBorder: 'rgba(47, 60, 143, 0.16)',
    spineBase: '#4454B8',
    spineEdge: '#323F94',
    ink: '#28337A',
    inkMuted: 'rgba(40, 51, 122, 0.60)',
    ruleColor: 'rgba(40, 51, 122, 0.14)',
  },
  {
    paperTop: '#EEF8F9',
    paperBottom: '#E2F1F3',
    edgeBorder: 'rgba(11, 91, 103, 0.16)',
    spineBase: '#0F7E8F',
    spineEdge: '#0A616E',
    ink: '#0B535E',
    inkMuted: 'rgba(11, 83, 94, 0.60)',
    ruleColor: 'rgba(11, 83, 94, 0.14)',
  },
  {
    paperTop: '#F4F4F6',
    paperBottom: '#EAECEF',
    edgeBorder: 'rgba(39, 39, 42, 0.16)',
    spineBase: '#3F3F46',
    spineEdge: '#27272A',
    ink: '#27272A',
    inkMuted: 'rgba(39, 39, 42, 0.58)',
    ruleColor: 'rgba(39, 39, 42, 0.13)',
  },
]

function pickPaletteByIndex(index: number): I_PressPalette {
  const safeIndex = index >= 0 ? index : 0
  return PRESS_PALETTES[safeIndex % PRESS_PALETTES.length]
}

interface I_MotionRefs {
  targetX: number
  targetY: number
  targetActive: number
  curX: number
  curY: number
  curActive: number
  rafId: number | null
}

const MAX_ROTATE_Y = 5.5
const MAX_ROTATE_X = 4.0
const LIFT_Y = -3.0
const DAMPING = 0.16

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

  const stageRef = useRef<HTMLSpanElement>(null)
  const sheenRef = useRef<HTMLSpanElement>(null)
  const shadowRef = useRef<HTMLSpanElement>(null)
  const motionRef = useRef<I_MotionRefs>({
    targetX: 0,
    targetY: 0,
    targetActive: 0,
    curX: 0,
    curY: 0,
    curActive: 0,
    rafId: null,
  })

  useEffect(() => {
    setIsImgBroken(false)
  }, [icon, baseUrl])

  useEffect(() => {
    const motion = motionRef.current
    return () => {
      if (isNotNil(motion.rafId)) {
        cancelAnimationFrame(motion.rafId)
        motion.rafId = null
      }
    }
  }, [])

  const scheduleFrame = () => {
    const motion = motionRef.current
    if (isNotNil(motion.rafId)) return

    const step = () => {
      motion.curX += (motion.targetX - motion.curX) * DAMPING
      motion.curY += (motion.targetY - motion.curY) * DAMPING
      motion.curActive += (motion.targetActive - motion.curActive) * DAMPING

      const isSettled =
        Math.abs(motion.targetX - motion.curX) < 0.002 &&
        Math.abs(motion.targetY - motion.curY) < 0.002 &&
        Math.abs(motion.targetActive - motion.curActive) < 0.002

      if (isSettled) {
        motion.curX = motion.targetX
        motion.curY = motion.targetY
        motion.curActive = motion.targetActive
      }

      const stage = stageRef.current
      if (isNotNil(stage)) {
        if (motion.curActive < 0.001 && motion.curX === 0 && motion.curY === 0) {
          stage.style.transform = ''
        } else {
          const rotY = motion.curX * MAX_ROTATE_Y
          const rotX = -motion.curY * MAX_ROTATE_X
          const lift = motion.curActive * LIFT_Y
          stage.style.transform = `perspective(960px) translate3d(0, ${lift.toFixed(2)}px, 0) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`
        }
      }

      // 柔和哑光纸面微光：仅通过 GPU transform + opacity 移动，零渐变重绘
      const sheen = sheenRef.current
      if (isNotNil(sheen)) {
        const shiftX = motion.curX * 36
        const shiftY = motion.curY * 24
        sheen.style.opacity = (motion.curActive * 0.24).toFixed(3)
        sheen.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`
      }

      // 预烘焙落地影：仅做轻量位移与透明度微调，零 blur/box-shadow 重绘
      const shadow = shadowRef.current
      if (isNotNil(shadow)) {
        const sx = -motion.curX * 6
        const sy = motion.curActive * 3
        shadow.style.opacity = (0.55 + motion.curActive * 0.35).toFixed(3)
        shadow.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`
      }

      if (isSettled) {
        motion.rafId = null
      } else {
        motion.rafId = requestAnimationFrame(step)
      }
    }

    motion.rafId = requestAnimationFrame(step)
  }

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'touch') return
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2))
    const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2))
    const motion = motionRef.current
    motion.targetX = nx
    motion.targetY = ny
    motion.targetActive = 1
    scheduleFrame()
  }

  const handlePointerLeave = () => {
    const motion = motionRef.current
    motion.targetX = 0
    motion.targetY = 0
    motion.targetActive = 0
    scheduleFrame()
  }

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
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onBlur={handlePointerLeave}
      aria-label={`打开「${title}」阅读预览`}
      className="group/book relative block h-[206px] w-[158px] cursor-pointer rounded-l-[3px] rounded-r-[7px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
    >
      {/* 静态预烘焙柔和展台影（悬停仅走 GPU transform + opacity，绝不重算阴影） */}
      <span
        ref={shadowRef}
        aria-hidden
        className="pointer-events-none absolute inset-x-[3px] top-[8px] bottom-[-4px] block rounded-l-[3px] rounded-r-[8px]"
        style={{
          opacity: 0.55,
          boxShadow: '0 10px 20px -8px rgba(15, 23, 42, 0.22), 0 3px 6px -2px rgba(15, 23, 42, 0.10)',
        }}
      />

      {/* 整本哑光精装画册舞台（仅由 rAF 驱动 transform） */}
      <span ref={stageRef} className="relative block h-full w-full">
        {/* 统一纤薄的纸页切边（固定 3px，克制无厚重感） */}
        <span
          aria-hidden
          className="pointer-events-none absolute top-[3px] right-0 bottom-[3px] left-[8px] block rounded-r-[6px] border border-slate-300/75 bg-slate-50 dark:border-slate-500/50 dark:bg-slate-200"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(15, 23, 42, 0.06) 0px, rgba(15, 23, 42, 0.06) 1px, transparent 1px, transparent 3px)',
          }}
        />

        {/* 哑光精装前封面主体（锐利硬壳边角：左 3px / 右 7px，零塑料圆润反光） */}
        <span
          className="relative z-10 flex h-full w-[155px] flex-col overflow-hidden rounded-l-[3px] rounded-r-[7px]"
          style={{
            background: `linear-gradient(180deg, ${palette.paperTop} 0%, ${palette.paperBottom} 100%)`,
            boxShadow: `inset 0 0 0 1px ${palette.edgeBorder}`,
          }}
        >
          {/* 1. 直接印在哑光纸面上的出版版式（未来接入响应式 TSX 活封面时可直接替换此层） */}
          <span className="relative z-10 flex h-full w-full flex-col justify-between pt-[26px] pr-[15px] pb-[14px] pl-[24px]">
            {/* 中上部：直接印在纸上的书徽章 + 书名（去悬浮白贴纸、去冗余大写眉标） */}
            <span className="flex flex-col items-start gap-3">
              <span
                className="inline-flex size-8 items-center justify-center"
                style={{ color: palette.ink }}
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
                className="line-clamp-2 text-[13.5px] leading-[1.35] font-semibold tracking-tight"
                style={{ color: palette.ink }}
              >
                {title}
              </span>
            </span>

            {/* 底部细线与克制版记（jb-mono） */}
            <span className="block w-full">
              <span
                aria-hidden
                className="mb-2 block h-px w-full"
                style={{ backgroundColor: palette.ruleColor }}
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

          {/* 2. 左侧哑光平装布脊（平实布面，去金属塑料圆柱反光） */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 left-0 z-20 block w-[11px]"
            style={{
              background: `linear-gradient(90deg, ${palette.spineEdge} 0%, ${palette.spineBase} 24%, ${palette.spineBase} 86%, ${palette.spineEdge} 100%)`,
            }}
          />

          {/* 3. 精装硬壳极细折沟（2px 实体暗沟 + 纸缘微亮线，克制真实） */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 left-[11px] z-20 block w-[2px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(15, 23, 42, 0.16) 0%, rgba(15, 23, 42, 0.04) 50%, rgba(255, 255, 255, 0.55) 100%)',
            }}
          />

          {/* 4. 极轻哑光纸面漫反射光带（纯 GPU transform + opacity，非强反光塑料光斑） */}
          <span
            ref={sheenRef}
            aria-hidden
            className="pointer-events-none absolute -inset-[40px] z-30 block"
            style={{
              opacity: 0,
              background:
                'linear-gradient(118deg, transparent 34%, rgba(255, 255, 255, 0.72) 50%, transparent 66%)',
            }}
          />

          {/* 5. 右上角纯色丝带书签（无渐变、克制尺寸） */}
          <svg
            aria-hidden
            viewBox="0 0 14 24"
            className="pointer-events-none absolute top-0 right-[15px] z-30 h-[22px] w-[13px]"
          >
            <path
              d="M0 0h14v21.8a1.2 1.2 0 0 1-1.7 1.1L7 20.6l-5.3 2.3A1.2 1.2 0 0 1 0 21.8V0z"
              fill={isInteractive ? '#D94449' : '#94A3B8'}
            />
          </svg>
        </span>
      </span>
    </button>
  )
}

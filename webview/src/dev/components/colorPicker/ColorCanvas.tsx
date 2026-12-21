/**
 * 统一原生 CSS + 精确 HSV 数学的色域画布（方形 Box + 色相条 / 圆形 Wheel + 明度条）：
 * - 零边缘脏圈：纯 CSS 线性/锥形/径向渐变直接按数学精确公式合成 HSV 色域，Retina 屏无限锐利；
 * - 统一圆心对准边缘（可自然出框）：方形、色轮、色相条、明度条的手柄圆心均严格对准真实 0%~100% / 半径 R 边界，
 *   支持拖拽超出边界平滑吸附，且在黑/白极值下保留当前色相不跳变。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { isNotNil } from 'es-toolkit/predicate'
import { hexToHsv, hsvToHex, type HsvColor } from './colorUtils'

export type ColorCanvasMode = 'box' | 'wheel'

export interface ColorCanvasProps {
  mode: ColorCanvasMode
  /** 标准 #rrggbb 颜色值 */
  value: string
  /** 颜色变化回调（输出 #rrggbb） */
  onChange: (hex: string) => void
  /** 画布尺寸（方形高度 / 色轮直径，单位 px，默认 156） */
  size?: number
  /** 是否显示底部配套色相/明度滑块（独立嵌入多滑块页时可关闭，默认 true） */
  isShowSlider?: boolean
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

function PickerHandle({
  leftPct,
  topPct,
  fillHex,
  isDragging,
}: {
  leftPct: number
  topPct: number
  fillHex: string
  isDragging: boolean
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 18 18"
      className={`pointer-events-none absolute z-10 size-[18px] -translate-x-1/2 -translate-y-1/2 overflow-visible transition-transform duration-75 ${
        isDragging ? 'scale-110' : 'scale-100'
      }`}
      style={{
        left: `${leftPct}%`,
        top: `${topPct}%`,
      }}
    >
      {/* 黑白扁平双环 + 中心实填当前取色：外黑 2px + 内白 2px，无阴影，压边半出框不显半空 */}
      <circle cx="9" cy="9" r="7.5" fill="none" stroke="#000000" strokeWidth="3" />
      <circle cx="9" cy="9" r="6" fill={fillHex} stroke="#ffffff" strokeWidth="2" />
    </svg>
  )
}

export function ColorCanvas({
  mode,
  value,
  onChange,
  size = 156,
  isShowSlider = true,
}: ColorCanvasProps) {
  const [hsv, setHsv] = useState<HsvColor>(() => hexToHsv(value))
  const [dragTarget, setDragTarget] = useState<'none' | 'box' | 'wheel' | 'hue' | 'val'>('none')
  const hsvRef = useRef(hsv)
  hsvRef.current = hsv
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const boxRef = useRef<HTMLDivElement>(null)
  const wheelRef = useRef<HTMLDivElement>(null)
  const sliderRef = useRef<HTMLDivElement>(null)

  // 仅当外部 value 与当前 HSV 对应的 HEX 不一致时才回写，保留纯黑/纯白时的色相不丢
  useEffect(() => {
    const incoming = value.toLowerCase()
    if (hsvToHex(hsvRef.current) === incoming) return
    const parsed = hexToHsv(incoming)
    setHsv((prev) => ({
      h: parsed.s === 0 || parsed.v === 0 ? prev.h : parsed.h,
      s: parsed.v === 0 ? prev.s : parsed.s,
      v: parsed.v,
    }))
  }, [value])

  const commitHsv = useCallback((next: HsvColor) => {
    hsvRef.current = next
    setHsv(next)
    onChangeRef.current(hsvToHex(next))
  }, [])

  const updateFromBox = useCallback(
    (clientX: number, clientY: number) => {
      const el = boxRef.current
      if (!isNotNil(el)) return
      const rect = el.getBoundingClientRect()
      const s = clamp(((clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100)
      const v = clamp((1 - (clientY - rect.top) / Math.max(1, rect.height)) * 100, 0, 100)
      commitHsv({ ...hsvRef.current, s, v })
    },
    [commitHsv],
  )

  const updateFromWheel = useCallback(
    (clientX: number, clientY: number) => {
      const el = wheelRef.current
      if (!isNotNil(el)) return
      const rect = el.getBoundingClientRect()
      const r = rect.width / 2
      const dx = clientX - (rect.left + r)
      const dy = clientY - (rect.top + r)
      const dist = Math.hypot(dx, dy)
      const s = clamp((dist / Math.max(1, r)) * 100, 0, 100)
      const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360
      commitHsv({ ...hsvRef.current, h: angle, s })
    },
    [commitHsv],
  )

  const updateFromHueSlider = useCallback(
    (clientX: number) => {
      const el = sliderRef.current
      if (!isNotNil(el)) return
      const rect = el.getBoundingClientRect()
      const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1)
      commitHsv({ ...hsvRef.current, h: ratio * 360 })
    },
    [commitHsv],
  )

  const updateFromValueSlider = useCallback(
    (clientX: number) => {
      const el = sliderRef.current
      if (!isNotNil(el)) return
      const rect = el.getBoundingClientRect()
      const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1)
      commitHsv({ ...hsvRef.current, v: ratio * 100 })
    },
    [commitHsv],
  )

  useEffect(() => {
    if (dragTarget === 'none') return
    const onMove = (e: PointerEvent) => {
      e.preventDefault()
      if (dragTarget === 'box') updateFromBox(e.clientX, e.clientY)
      else if (dragTarget === 'wheel') updateFromWheel(e.clientX, e.clientY)
      else if (dragTarget === 'hue') updateFromHueSlider(e.clientX)
      else if (dragTarget === 'val') updateFromValueSlider(e.clientX)
    }
    const onUp = () => setDragTarget('none')
    globalThis.addEventListener('pointermove', onMove, { passive: false })
    globalThis.addEventListener('pointerup', onUp)
    globalThis.addEventListener('pointercancel', onUp)
    return () => {
      globalThis.removeEventListener('pointermove', onMove)
      globalThis.removeEventListener('pointerup', onUp)
      globalThis.removeEventListener('pointercancel', onUp)
    }
  }, [dragTarget, updateFromBox, updateFromWheel, updateFromHueSlider, updateFromValueSlider])

  const pureHueHex = hsvToHex({ h: hsv.h, s: 100, v: 100 })
  const fullBrightnessHex = hsvToHex({ h: hsv.h, s: hsv.s, v: 100 })
  const currentHex = hsvToHex(hsv)

  // 极坐标色轮圆心对准公式：s=100% 时圆心精准落于圆周（半径 R），手柄自然半出框
  const wheelRad = (hsv.h * Math.PI) / 180
  const wheelLeftPct = 50 + (hsv.s / 100) * 50 * Math.cos(wheelRad)
  const wheelTopPct = 50 + (hsv.s / 100) * 50 * Math.sin(wheelRad)

  return (
    <div className={isShowSlider ? 'w-full px-1.5 pt-1 pb-0.5 space-y-3 select-none' : 'select-none'}>
      {mode === 'box' ? (
        <>
          {/* 方形 2D 饱和度/明度色域：内层裁切圆角、外层承载手柄，圆心精准压在 0%~100% 边缘可自然出框 */}
          <div
            ref={boxRef}
            role="slider"
            tabIndex={0}
            aria-label="饱和度与明度"
            aria-valuetext={`饱和度 ${Math.round(hsv.s)}%，明度 ${Math.round(hsv.v)}%`}
            onPointerDown={(e) => {
              e.preventDefault()
              setDragTarget('box')
              updateFromBox(e.clientX, e.clientY)
            }}
            className="relative w-full cursor-crosshair touch-none outline-none"
            style={{ height: size }}
          >
            <div
              className="absolute inset-0 rounded-lg overflow-hidden shadow-[0_0_0_1px_rgba(0,0,0,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.12)]"
              style={{
                backgroundColor: pureHueHex,
                backgroundImage:
                  'linear-gradient(to top, #000000, rgba(0,0,0,0)), linear-gradient(to right, #ffffff, rgba(255,255,255,0))',
              }}
            />
            <PickerHandle
              leftPct={hsv.s}
              topPct={100 - hsv.v}
              fillHex={currentHex}
              isDragging={dragTarget === 'box'}
            />
          </div>

          {/* 色相滑块（同样圆心对准 0%~100% 端头，可出框） */}
          {isShowSlider && (
            <div
              ref={sliderRef}
              role="slider"
              tabIndex={0}
              aria-label="色相"
              aria-valuenow={Math.round(hsv.h)}
              aria-valuemin={0}
              aria-valuemax={360}
              onPointerDown={(e) => {
                e.preventDefault()
                setDragTarget('hue')
                updateFromHueSlider(e.clientX)
              }}
              className="relative w-full h-3.5 cursor-pointer touch-none outline-none"
            >
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
                }}
              />
              <PickerHandle
                leftPct={(hsv.h / 360) * 100}
                topPct={50}
                fillHex={pureHueHex}
                isDragging={dragTarget === 'hue'}
              />
            </div>
          )}
        </>
      ) : (
        <>
          {/* 极坐标色轮：纯 CSS conic+radial 精确 HSV 色盘，零脏边，圆心精准对准圆周可自然出框 */}
          <div className="flex items-center justify-center py-0.5">
            <div
              ref={wheelRef}
              role="slider"
              tabIndex={0}
              aria-label="色相与饱和度色轮"
              aria-valuetext={`色相 ${Math.round(hsv.h)}°，饱和度 ${Math.round(hsv.s)}%`}
              onPointerDown={(e) => {
                e.preventDefault()
                setDragTarget('wheel')
                updateFromWheel(e.clientX, e.clientY)
              }}
              className="relative cursor-crosshair touch-none outline-none"
              style={{ width: size, height: size }}
            >
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  backgroundImage:
                    'radial-gradient(closest-side, #ffffff 0%, rgba(255,255,255,0) 100%), conic-gradient(from 90deg, #ff0000 0deg, #ffff00 60deg, #00ff00 120deg, #00ffff 180deg, #0000ff 240deg, #ff00ff 300deg, #ff0000 360deg)',
                }}
              >
                {/* 明度遮罩层：与 HSV V 通道数学等价，完全无边框脏圈 */}
                {hsv.v < 100 && (
                  <div
                    className="absolute inset-0 rounded-full bg-black pointer-events-none"
                    style={{ opacity: 1 - hsv.v / 100 }}
                  />
                )}
              </div>
              <PickerHandle
                leftPct={wheelLeftPct}
                topPct={wheelTopPct}
                fillHex={currentHex}
                isDragging={dragTarget === 'wheel'}
              />
            </div>
          </div>

          {/* 明度滑块（与方形模式的色相条视觉与尺寸 100% 统一，圆心可出框） */}
          {isShowSlider && (
            <div
              ref={sliderRef}
              role="slider"
              tabIndex={0}
              aria-label="明度"
              aria-valuenow={Math.round(hsv.v)}
              aria-valuemin={0}
              aria-valuemax={100}
              onPointerDown={(e) => {
                e.preventDefault()
                setDragTarget('val')
                updateFromValueSlider(e.clientX)
              }}
              className="relative w-full h-3.5 cursor-pointer touch-none outline-none"
            >
              <div
                className="absolute inset-0 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.12)]"
                style={{
                  background: `linear-gradient(to right, #000000 0%, ${fullBrightnessHex} 100%)`,
                }}
              />
              <PickerHandle
                leftPct={hsv.v}
                topPct={50}
                fillHex={currentHex}
                isDragging={dragTarget === 'val'}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}

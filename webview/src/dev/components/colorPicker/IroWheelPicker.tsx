/**
 * 统一复用色彩工具（@jaames/iro）的受控色域画布（方形 Box + 色相条 / 圆形 Wheel + 亮度条）。
 * - 方形与色轮同源使用 iro.js 渲染与交互：圆点手柄尺寸、双环样式与边界内收规则完全一致（均不出框），
 *   拖拽超出边界时手柄平滑沿内缘跟随；
 * - 按需动态加载 @jaames/iro，首屏零开销，加载后模块级缓存秒切视图。
 */
import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isFunction, isNotNil } from 'es-toolkit/predicate'

interface IroColorLike {
  hexString: string
  set: (color: string) => void
}

interface IroInstanceLike {
  color: IroColorLike
  on: (event: string, cb: (color: IroColorLike) => void) => void
  destroy?: () => void
}

interface IroModuleLike {
  ColorPicker: (el: HTMLElement, opts: Record<string, unknown>) => IroInstanceLike
  ui: {
    Wheel: unknown
    Box: unknown
    Slider: unknown
  }
}

export type IroPickerMode = 'box' | 'wheel'

export interface IroPickerCanvasProps {
  /** 视图模式：方形色域 + 色相条，或圆形色轮 + 明度条 */
  mode: IroPickerMode
  /** 标准 #RRGGBB 颜色值 */
  value: string
  /** 颜色变化回调（输出 #rrggbb） */
  onChange: (hex: string) => void
  /** 组件宽度（px）；方形默认 232，色轮默认 170 */
  width?: number
}

let iroModulePromise: Promise<IroModuleLike> | null = null

function loadIroModule(): Promise<IroModuleLike> {
  if (!isNotNil(iroModulePromise)) {
    iroModulePromise = import('@jaames/iro').then((raw) => {
      const mod = raw as unknown as { default?: IroModuleLike } & IroModuleLike
      return defaultTo(mod.default, mod)
    })
  }
  return iroModulePromise
}

export function IroPickerCanvas({ mode, value, onChange, width }: IroPickerCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<IroInstanceLike | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const lastEmittedRef = useRef(value.toLowerCase())
  const [isLoading, setIsLoading] = useState(true)

  const resolvedWidth = defaultTo(width, mode === 'box' ? 232 : 170)

  useEffect(() => {
    let isDisposed = false
    const container = hostRef.current
    if (!isNotNil(container)) return

    void (async () => {
      try {
        const iro = await loadIroModule()
        if (isDisposed || !isNotNil(hostRef.current)) return
        hostRef.current.innerHTML = ''

        const layout =
          mode === 'box'
            ? [
                { component: iro.ui.Box },
                { component: iro.ui.Slider, options: { sliderType: 'hue' } },
              ]
            : [
                { component: iro.ui.Wheel },
                { component: iro.ui.Slider, options: { sliderType: 'value' } },
              ]

        const config: Record<string, unknown> = {
          width: resolvedWidth,
          color: lastEmittedRef.current,
          borderWidth: 1,
          borderColor: 'rgba(148, 163, 184, 0.45)',
          padding: 4,
          handleRadius: 7,
          sliderSize: 16,
          sliderMargin: 10,
          layoutDirection: 'vertical',
          layout,
        }
        if (mode === 'box') {
          config.boxHeight = 160
        }

        const picker = iro.ColorPicker(hostRef.current, config)

        picker.on('color:change', (color: IroColorLike) => {
          const next = color.hexString.toLowerCase()
          if (next === lastEmittedRef.current) return
          lastEmittedRef.current = next
          onChangeRef.current(next)
        })

        instanceRef.current = picker
        setIsLoading(false)
      } catch {
        if (!isDisposed) setIsLoading(false)
      }
    })()

    return () => {
      isDisposed = true
      const inst = instanceRef.current
      instanceRef.current = null
      if (isNotNil(inst) && isFunction(inst.destroy)) {
        try {
          inst.destroy()
        } catch {
          // 卸载阶段忽略第三方清理告警
        }
      }
      if (isNotNil(container)) {
        container.innerHTML = ''
      }
    }
  }, [mode, resolvedWidth])

  useEffect(() => {
    const inst = instanceRef.current
    const norm = value.toLowerCase()
    if (!isNotNil(inst) || norm === lastEmittedRef.current) return
    lastEmittedRef.current = norm
    try {
      inst.color.set(norm)
    } catch {
      // 忽略无效色值
    }
  }, [value])

  return (
    <div className="relative flex items-center justify-center min-h-[198px] w-full">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
        </div>
      )}
      <div ref={hostRef} className="flex items-center justify-center" />
    </div>
  )
}

export interface IroWheelPickerProps {
  value: string
  onChange: (hex: string) => void
  width?: number
}

export function IroWheelPicker({ value, onChange, width = 170 }: IroWheelPickerProps) {
  return <IroPickerCanvas mode="wheel" value={value} onChange={onChange} width={width} />
}

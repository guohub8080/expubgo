/**
 * 复用色彩工具（@jaames/iro）的圆形色轮 + 亮度滑块受控组件。
 * 动态按需加载 @jaames/iro，首次切到「色轮」视图时再加载，零首屏开销。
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
  off?: (event: string, cb: (color: IroColorLike) => void) => void
  destroy?: () => void
}

interface IroModuleLike {
  ColorPicker: (el: HTMLElement, opts: Record<string, unknown>) => IroInstanceLike
  ui: {
    Wheel: unknown
    Slider: unknown
  }
}

export interface IroWheelPickerProps {
  /** 标准 #RRGGBB 颜色值 */
  value: string
  /** 颜色变化回调（输出 #RRGGBB） */
  onChange: (hex: string) => void
  /** 色轮直径（px），默认 172 */
  width?: number
}

export function IroWheelPicker({ value, onChange, width = 172 }: IroWheelPickerProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<IroInstanceLike | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const lastEmittedRef = useRef(value.toLowerCase())
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let isDisposed = false
    const container = hostRef.current
    if (!isNotNil(container)) return

    void (async () => {
      try {
        const mod = (await import('@jaames/iro')) as unknown as {
          default?: IroModuleLike
        } & IroModuleLike
        if (isDisposed || !isNotNil(hostRef.current)) return
        const iro = defaultTo(mod.default, mod)
        hostRef.current.innerHTML = ''

        const picker = iro.ColorPicker(hostRef.current, {
          width,
          color: value,
          borderWidth: 1,
          borderColor: '#ffffff',
          padding: 4,
          sliderSize: 14,
          layoutDirection: 'vertical',
          layout: [
            { component: iro.ui.Wheel },
            { component: iro.ui.Slider, options: { sliderType: 'value' } },
          ],
        })

        const handleChange = (color: IroColorLike) => {
          const next = color.hexString.toLowerCase()
          if (next === lastEmittedRef.current) return
          lastEmittedRef.current = next
          onChangeRef.current(next)
        }

        picker.on('color:change', handleChange)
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
    // 仅在尺寸变更时重建实例；value 通过下方 effect 同步，避免拖拽重置
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width])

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
    <div className="relative flex items-center justify-center min-h-[204px] w-full">
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
        </div>
      )}
      <div ref={hostRef} className="flex items-center justify-center" />
    </div>
  )
}

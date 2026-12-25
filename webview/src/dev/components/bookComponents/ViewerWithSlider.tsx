import { type ReactNode, useEffect, useRef, useState } from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { Slider } from '@shadcn/components/ui/slider.tsx'

/**
 * ViewerWithSlider - 带宽度滑块的组件查看器
 *
 * 用于包裹预览组件，底部提供滑块控制最大宽度，方便调整预览效果。
 */
interface ViewerWithSliderProps {
  children: ReactNode
  initialWidth?: number
}

const ViewerWithSlider = (props: ViewerWithSliderProps) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const initial = defaultTo(props.initialWidth, 650)
  const [maxWidth, setMaxWidth] = useState(initial)
  const [currentWidth, setCurrentWidth] = useState(initial)

  useEffect(() => {
    const updateMaxWidth = () => {
      if (containerRef.current) {
        const width = containerRef.current.offsetWidth
        setMaxWidth(width)
        setCurrentWidth((prev) => Math.min(prev, width))
      }
    }

    updateMaxWidth()

    window.addEventListener('resize', updateMaxWidth)
    return () => window.removeEventListener('resize', updateMaxWidth)
  }, [])

  return (
    <div className="mb-8">
      <div ref={containerRef} className="flex w-full flex-col items-center gap-4">
        <div
          className="mx-auto bg-card text-card-foreground"
          style={{
            width: `${currentWidth}px`,
            maxWidth: '100%',
          }}
        >
          {props.children}
        </div>

        <div className="flex w-full max-w-2xl items-center gap-4 rounded-full border border-border/70 bg-muted/80 px-5 py-2.5">
          <span className="whitespace-nowrap font-mono text-xs text-muted-foreground tabular-nums">
            {currentWidth}px
          </span>
          <Slider
            value={[currentWidth]}
            onValueChange={(values) => setCurrentWidth(values[0])}
            min={100}
            max={maxWidth}
            step={10}
            className="flex-1"
          />
        </div>
      </div>
    </div>
  )
}

export default ViewerWithSlider

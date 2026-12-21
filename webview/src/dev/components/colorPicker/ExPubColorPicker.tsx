/**
 * ExPubGo 全站共享 shadcn/ui 取色器组件（@dev/components/colorPicker）：
 * - 统一整合色彩工具的双视图取色能力：方形 2D 色域板（react-colorful）+ 圆形色轮（@jaames/iro）；
 * - 内置浏览器原生 EyeDropper 屏幕吸管、万能颜色解析（#RGB / #RRGGBB / rgb()）、预设色板与「自动」重置；
 * - 支持三种触发器形态：紧凑色块按钮、带标签长条按钮、或任意自定义 trigger（asChild），供词云、文章预览、草稿设置等所有模块复用。
 */
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { HexColorPicker } from 'react-colorful'
import { Copy, Pipette, RotateCcw } from 'lucide-react'
import toast from 'react-hot-toast'
import { isFunction, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button'
import { Input } from '@shadcn/components/ui/input'
import { Label } from '@shadcn/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover'
import { Separator } from '@shadcn/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import { normalizeHexColor, parseColorInput } from './colorUtils'
import { IroWheelPicker } from './IroWheelPicker'

interface EyeDropperCtorLike {
  new (): { open: () => Promise<{ sRGBHex: string }> }
}

export interface ExPubColorPickerPanelProps {
  value: string
  fallback?: string
  title?: string
  isAuto?: boolean
  swatches?: readonly string[]
  defaultView?: 'box' | 'wheel'
  onChange: (hex: string) => void
  onResetAuto?: () => void
}

/** 独立可嵌入的取色面板（方形色域 / 圆形色轮 / 预设色块 / HEX+RGB 输入 / 屏幕吸管 / 复制） */
export function ExPubColorPickerPanel({
  value,
  fallback = '#334155',
  title,
  isAuto = false,
  swatches,
  defaultView = 'box',
  onChange,
  onResetAuto,
}: ExPubColorPickerPanelProps) {
  const safeHex = normalizeHexColor(value, fallback)
  const [view, setView] = useState<'box' | 'wheel'>(defaultView)
  const [draft, setDraft] = useState(safeHex.toUpperCase())

  useEffect(() => {
    setDraft(safeHex.toUpperCase())
  }, [safeHex])

  const emitColor = (nextHex: string) => {
    const norm = normalizeHexColor(nextHex, fallback)
    setDraft(norm.toUpperCase())
    onChange(norm)
  }

  const handleTextChange = (raw: string) => {
    setDraft(raw)
    const parsed = parseColorInput(raw)
    if (isNotNil(parsed)) {
      onChange(parsed)
    }
  }

  const handleEyeDropper = async () => {
    const EyeDropperCtor = (globalThis as unknown as { EyeDropper?: EyeDropperCtorLike })
      .EyeDropper
    if (!isFunction(EyeDropperCtor)) {
      toast.error('当前浏览器不支持屏幕吸管取色')
      return
    }
    try {
      const eye = new EyeDropperCtor()
      const res = await eye.open()
      const parsed = parseColorInput(res.sRGBHex)
      if (isNotNil(parsed)) {
        emitColor(parsed)
        toast.success(`已吸取 ${parsed.toUpperCase()}`)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      toast.error('屏幕取色已取消或不可用')
    }
  }

  const handleCopyHex = async () => {
    try {
      await navigator.clipboard.writeText(safeHex.toUpperCase())
      toast.success(`已复制 ${safeHex.toUpperCase()}`)
    } catch {
      toast.error('复制失败')
    }
  }

  return (
    <div className="w-[232px] space-y-3">
      {/* 顶栏：标题 / 视图切换（方形 vs 色彩工具同款圆形色轮） / 自动重置 */}
      <div className="flex items-center justify-between gap-1.5">
        {isNotNil(title) && title.length > 0 ? (
          <Label className="text-xs font-medium truncate">{title}</Label>
        ) : (
          <Label className="text-xs font-medium">选择颜色</Label>
        )}
        <div className="flex items-center gap-1 shrink-0">
          <Tabs value={view} onValueChange={(v) => setView(v as 'box' | 'wheel')}>
            <TabsList className="h-6 p-0.5">
              <TabsTrigger value="box" className="text-[11px] px-2 py-0">
                方形
              </TabsTrigger>
              <TabsTrigger value="wheel" className="text-[11px] px-2 py-0">
                色轮
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {isNotNil(onResetAuto) && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="size-6 text-muted-foreground"
              title="恢复自动颜色"
              onClick={onResetAuto}
            >
              <RotateCcw className="size-3" />
            </Button>
          )}
        </div>
      </div>

      {/* 核心交互取色区 */}
      {view === 'box' ? (
        <div className="w-full [&_.react-colorful]:!w-full [&_.react-colorful]:!h-[164px] [&_.react-colorful__saturation]:rounded-md [&_.react-colorful__hue]:rounded-md [&_.react-colorful__hue]:mt-2 [&_.react-colorful__hue]:h-3.5">
          <HexColorPicker color={safeHex} onChange={emitColor} />
        </div>
      ) : (
        <IroWheelPicker value={safeHex} onChange={emitColor} width={170} />
      )}

      {/* 可选快捷预设色块 */}
      {isNotNil(swatches) && swatches.length > 0 && (
        <div className="grid grid-cols-8 gap-1">
          {swatches.map((swatch) => {
            const isPicked = !isAuto && safeHex.toLowerCase() === swatch.toLowerCase()
            return (
              <Button
                key={swatch}
                type="button"
                variant="outline"
                size="icon-xs"
                onClick={() => emitColor(swatch)}
                title={swatch}
                className={`size-6 p-0.5 ${isPicked ? 'ring-2 ring-primary ring-offset-1' : ''}`}
              >
                <span
                  className="block w-full h-full rounded-[3px] border border-border/50"
                  style={{ backgroundColor: swatch }}
                />
              </Button>
            )
          })}
        </div>
      )}

      <Separator />

      {/* 底部：实时预览色块 + HEX/RGB 万能输入 + 屏幕吸管 + 复制 */}
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => void handleCopyHex()}
          title="点击复制色值"
          className="size-8 p-1 shrink-0"
        >
          <span
            className="block w-full h-full rounded-[3px] border border-border/50"
            style={{ backgroundColor: safeHex }}
          />
        </Button>
        <Input
          value={draft}
          onChange={(e) => handleTextChange(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          placeholder="#FFFFFF"
          className="h-8 flex-1 px-2 font-mono text-xs md:text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="size-8 shrink-0"
          title="屏幕吸管取色"
          onClick={() => void handleEyeDropper()}
        >
          <Pipette className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="size-8 shrink-0"
          title="复制 HEX 色值"
          onClick={() => void handleCopyHex()}
        >
          <Copy className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}

export interface ExPubColorPickerProps extends ExPubColorPickerPanelProps {
  disabled?: boolean
  size?: 'xs' | 'sm'
  /** 传入后渲染全宽带标签的 outline 按钮（如设置项表单） */
  label?: string
  /** 自定义触发器元素（透传给 PopoverTrigger asChild） */
  trigger?: ReactNode
  /** 在 Dialog 内使用时传 true 保持焦点与指针交互正常 */
  modal?: boolean
  align?: 'start' | 'center' | 'end'
  sideOffset?: number
  contentClassName?: string
}

/** ExPubGo 共享取色器 Popover 完整封装 */
export function ExPubColorPicker({
  value,
  fallback = '#334155',
  title = '选择颜色',
  isAuto = false,
  swatches,
  defaultView = 'box',
  disabled = false,
  size = 'xs',
  label,
  trigger,
  modal = false,
  align = 'start',
  sideOffset = 6,
  contentClassName,
  onChange,
  onResetAuto,
}: ExPubColorPickerProps) {
  const safeHex = normalizeHexColor(value, fallback)

  const defaultTrigger = isNotNil(label) ? (
    <Button
      type="button"
      variant="outline"
      disabled={disabled}
      className="h-9 w-full justify-between gap-2 px-2.5 font-normal"
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          className="size-4 shrink-0 rounded border border-black/15 shadow-xs"
          style={{ backgroundColor: safeHex }}
        />
        <span className="truncate text-xs text-muted-foreground">{label}</span>
      </span>
      <span className="shrink-0 font-mono text-[11px] text-foreground/80">
        {safeHex.toUpperCase()}
      </span>
    </Button>
  ) : (
    <Button
      type="button"
      variant="outline"
      size={size === 'xs' ? 'icon-xs' : 'icon-sm'}
      disabled={disabled}
      title={title}
      className={size === 'xs' ? 'size-6 p-0.5' : 'size-7 p-1'}
    >
      <span
        className={`block w-full h-full rounded-[3px] border border-border/70 ${
          isAuto ? 'opacity-45 border-dashed' : ''
        }`}
        style={{ backgroundColor: safeHex }}
      />
    </Button>
  )

  return (
    <Popover modal={modal}>
      <PopoverTrigger asChild>{isNotNil(trigger) ? trigger : defaultTrigger}</PopoverTrigger>
      <PopoverContent
        align={align}
        sideOffset={sideOffset}
        className={`w-auto p-3.5 ${isNotNil(contentClassName) ? contentClassName : ''}`}
      >
        <ExPubColorPickerPanel
          value={value}
          fallback={fallback}
          title={title}
          isAuto={isAuto}
          swatches={swatches}
          defaultView={defaultView}
          onChange={onChange}
          onResetAuto={onResetAuto}
        />
      </PopoverContent>
    </Popover>
  )
}

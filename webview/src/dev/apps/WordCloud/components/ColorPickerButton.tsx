/**
 * 基于 shadcn/ui（Popover + Button + Input + Label + Separator）封装的色块选色器，
 * 替代原生 <input type="color"> 外观，统一 ExPubGo 主题与暗黑模式质感。
 */
import { useRef, useState } from 'react'
import { Pipette, RotateCcw } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button'
import { Input } from '@shadcn/components/ui/input'
import { Label } from '@shadcn/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover'
import { Separator } from '@shadcn/components/ui/separator'

interface ColorPickerButtonProps {
  value: string
  isAuto?: boolean
  swatches?: readonly string[]
  disabled?: boolean
  title?: string
  size?: 'xs' | 'sm'
  onChange: (hex: string) => void
  onResetAuto?: () => void
}

const DEFAULT_SWATCHES = [
  '#1d3557',
  '#2563eb',
  '#0ea5e9',
  '#2a9d8f',
  '#16a34a',
  '#eab308',
  '#f97316',
  '#e05a47',
  '#e63946',
  '#8e6cbf',
  '#334155',
  '#ffffff',
] as const

const HEX_RE = /^#[0-9a-fA-F]{6}$/

export function ColorPickerButton({
  value,
  isAuto = false,
  swatches = DEFAULT_SWATCHES,
  disabled = false,
  title = '选择颜色',
  size = 'xs',
  onChange,
  onResetAuto,
}: ColorPickerButtonProps) {
  const nativeInputRef = useRef<HTMLInputElement>(null)
  const safeHex = HEX_RE.test(value) ? value : '#334155'
  const [hexDraft, setHexDraft] = useState(safeHex)

  const handleHexChange = (raw: string) => {
    setHexDraft(raw)
    const normalized = raw.startsWith('#') ? raw.trim() : `#${raw.trim()}`
    if (HEX_RE.test(normalized)) {
      onChange(normalized.toLowerCase())
    }
  }

  return (
    <Popover
      onOpenChange={(open) => {
        if (open) setHexDraft(safeHex)
      }}
    >
      <PopoverTrigger asChild>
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
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3 space-y-2.5" align="start">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-medium">{title}</Label>
          {isNotNil(onResetAuto) && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-6 px-1.5 text-[11px] text-muted-foreground"
              onClick={onResetAuto}
            >
              <RotateCcw className="size-3" />
              自动
            </Button>
          )}
        </div>

        <div className="grid grid-cols-6 gap-1.5">
          {swatches.map((swatch) => {
            const isPicked = !isAuto && safeHex.toLowerCase() === swatch.toLowerCase()
            return (
              <Button
                key={swatch}
                type="button"
                variant="outline"
                size="icon-xs"
                onClick={() => {
                  onChange(swatch)
                  setHexDraft(swatch)
                }}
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

        <Separator />

        <div className="flex items-center gap-1.5">
          <Input
            value={hexDraft}
            onChange={(e) => handleHexChange(e.target.value)}
            placeholder="#1d3557"
            className="h-7 text-xs font-mono uppercase flex-1 px-2"
          />
          <Button
            type="button"
            variant="outline"
            size="icon-xs"
            className="size-7 shrink-0"
            title="打开系统调色盘"
            onClick={() => nativeInputRef.current?.click()}
          >
            <Pipette className="size-3.5" />
          </Button>
          <input
            ref={nativeInputRef}
            type="color"
            value={defaultTo(safeHex, '#334155')}
            onChange={(e) => {
              onChange(e.target.value)
              setHexDraft(e.target.value)
            }}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}

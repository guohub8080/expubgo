import React, { useState } from 'react'
import { useAtomValue } from 'jotai'
import { Check, Copy } from 'lucide-react'
import { ColorPickerPanel } from '@shadcn/components/ui/color-picker.tsx'
import { hexToRgb, rgbToHex } from '@shadcn/lib/color.ts'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import { Separator } from '@shadcn/components/ui/separator.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { ToolbarRow } from '@shadcn/components/ui/toolbar-row.tsx'
import { shadowConfigAtom } from '../store/useShadowStore'
import { generateCSSCode, parseColorString, type ColorFormat } from '../utils/shadowUtils'

interface ShadowPreviewProps {
  colorFormat: ColorFormat
}

const ShadowPreview: React.FC<ShadowPreviewProps> = ({ colorFormat }) => {
  const config = useAtomValue(shadowConfigAtom)
  const [isCopied, setIsCopied] = useState(false)
  const [previewSize, setPreviewSize] = useState(150)
  const [previewBorderRadius, setPreviewBorderRadius] = useState(12)
  const [previewBgColor, setPreviewBgColor] = useState('rgba(245, 245, 244, 1)')
  const [isBgColorPopoverOpen, setIsBgColorPopoverOpen] = useState(false)

  const cssCode = generateCSSCode(config, colorFormat)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cssCode)
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 2000)
    } catch (error) {
      console.error('复制失败:', error)
    }
  }

  const handleBgColorChange = (color: { r: number; g: number; b: number; a: number }) => {
    setPreviewBgColor(`rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})`)
  }

  const getBgRgbaObject = (colorStr: string) => {
    try {
      const parsed = parseColorString(colorStr)
      return { r: parsed.r, g: parsed.g, b: parsed.b, a: parsed.a }
    } catch {
      return { r: 245, g: 245, b: 244, a: 1 }
    }
  }

  const bgRgba = getBgRgbaObject(previewBgColor)
  const bgHex = rgbToHex(bgRgba.r, bgRgba.g, bgRgba.b)

  const previewStyle: React.CSSProperties = {
    width: `${previewSize}px`,
    height: `${previewSize}px`,
    backgroundColor: 'white',
    borderRadius: `${previewBorderRadius}px`,
    ...(config.type === 'box-shadow'
      ? {
          boxShadow: `${config.isInset ? 'inset ' : ''}${config.offsetX}px ${config.offsetY}px ${config.blur}px ${config.spread}px ${config.color}`,
        }
      : {
          filter: `drop-shadow(${config.offsetX}px ${config.offsetY}px ${config.blur}px ${config.color})`,
        }),
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>画布预览与生成代码</CardTitle>
        <CardAction>
          <Badge variant="outline" className="font-mono">
            {config.type === 'box-shadow' ? 'box-shadow' : 'filter: drop-shadow'}
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-3.5">
        {/* 预览画布 */}
        <div
          className="relative flex h-[380px] w-full items-center justify-center overflow-hidden rounded-xl border border-border/80"
          style={{ backgroundColor: previewBgColor }}
        >
          <div style={previewStyle} />
        </div>

        {/* 画布控制条：锁定 28px (`xs`) 高密度对齐 */}
        <ToolbarRow size="xs" className="flex-nowrap rounded-lg border border-border/70 bg-muted/35 px-2.5 py-1.5">
          <Popover open={isBgColorPopoverOpen} onOpenChange={setIsBgColorPopoverOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-1.5 text-xs text-muted-foreground outline-none hover:text-foreground"
                title="画布底色"
              >
                <span
                  className="size-5 shrink-0 rounded border border-border shadow-xs"
                  style={{ backgroundColor: previewBgColor }}
                />
                <span className="hidden sm:inline">底色</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-3.5" align="start" side="bottom">
              <ColorPickerPanel
                value={bgHex}
                fallback="#F5F5F4"
                title="画布底色"
                onChange={(nextHex) => {
                  const rgb = hexToRgb(nextHex)
                  handleBgColorChange({ r: rgb.r, g: rgb.g, b: rgb.b, a: 1 })
                }}
              />
            </PopoverContent>
          </Popover>

          <Separator orientation="vertical" className="h-3.5 data-[orientation=vertical]:self-center" />

          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="shrink-0 text-xs text-muted-foreground">尺寸</span>
            <Slider
              value={[previewSize]}
              onValueChange={([v]) => setPreviewSize(v)}
              min={50}
              max={250}
              step={10}
              className="flex-1"
            />
            <span className="w-9 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums">
              {previewSize}px
            </span>
          </div>

          <Separator orientation="vertical" className="h-3.5 data-[orientation=vertical]:self-center" />

          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="shrink-0 text-xs text-muted-foreground">圆角</span>
            <Slider
              value={[previewBorderRadius]}
              onValueChange={([v]) => setPreviewBorderRadius(v)}
              min={0}
              max={125}
              step={1}
              className="flex-1"
            />
            <span className="w-9 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums">
              {previewBorderRadius}px
            </span>
          </div>
        </ToolbarRow>

        {/* 代码输出块 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">输出结果</span>
            <Button size="xs" variant="outline" onClick={() => void handleCopy()}>
              {isCopied ? (
                <>
                  <Check className="size-3 text-success-foreground" />
                  已复制
                </>
              ) : (
                <>
                  <Copy className="size-3" />
                  复制代码
                </>
              )}
            </Button>
          </div>
          <div className="rounded-lg border border-input bg-control px-3 py-2.5 font-mono text-xs leading-relaxed">
            <code className="break-all text-foreground">{cssCode}</code>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default ShadowPreview

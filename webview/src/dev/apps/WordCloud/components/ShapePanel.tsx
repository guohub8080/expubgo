/**
 * 「形状」面板（紧凑浮动面板适配 + 遮罩预处理可折叠分组）：
 * - Tabs / Button / Card / Input / Label / Slider / Switch / ScrollArea / Badge。
 */
import { useRef, useState } from 'react'
import { ImagePlus, Type } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge'
import { Button } from '@shadcn/components/ui/button'
import { Card, CardContent } from '@shadcn/components/ui/card'
import { Input } from '@shadcn/components/ui/input'
import { Label } from '@shadcn/components/ui/label'
import { ScrollArea } from '@shadcn/components/ui/scroll-area'
import { Slider } from '@shadcn/components/ui/slider'
import { Switch } from '@shadcn/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import { makeMask } from '../engine/mask'
import { MASK_SIDE, SHAPE_ITEMS } from '../presets'
import type { CustomShapeState, ShapeKind } from '../types'
import { CollapsibleSection } from './CollapsibleSection'

interface ShapePanelProps {
  shape: ShapeKind | 'custom'
  customShape: CustomShapeState | null
  shapeThreshold: number
  shapeEdges: number
  isShapeNegative: boolean
  onSelectShape: (kind: ShapeKind | 'custom') => void
  onCustomShapeChange: (next: CustomShapeState) => void
  onThresholdChange: (v: number) => void
  onEdgesChange: (v: number) => void
  onNegativeChange: (v: boolean) => void
}

type ShapeSubTab = 'gallery' | 'text' | 'upload'

export function ShapePanel({
  shape,
  customShape,
  shapeThreshold,
  shapeEdges,
  isShapeNegative,
  onSelectShape,
  onCustomShapeChange,
  onThresholdChange,
  onEdgesChange,
  onNegativeChange,
}: ShapePanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [subTab, setSubTab] = useState<ShapeSubTab>('gallery')
  const [shapeText, setShapeText] = useState('2026')
  const [strokeWidth, setStrokeWidth] = useState(0)
  const [letterSpacing, setLetterSpacing] = useState(0)
  const [isTextInverted, setIsTextInverted] = useState(false)

  const handleApplyTextShape = () => {
    const trimmed = shapeText.trim()
    if (trimmed.length === 0) return
    const w = 320
    const h = 220
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!isNotNil(ctx)) return

    ctx.fillStyle = isTextInverted ? '#000000' : '#ffffff'
    ctx.fillRect(0, 0, w, h)

    const chars = Array.from(trimmed)
    let fontSize = 180
    const measureTotalWidth = (fs: number) => {
      ctx.font = `900 ${fs}px "PingFang SC", "Microsoft YaHei", sans-serif`
      const widths = chars.map((ch) => ctx.measureText(ch).width)
      return (
        widths.reduce((sum, item) => sum + item, 0) +
        Math.max(0, chars.length - 1) * letterSpacing
      )
    }
    while (measureTotalWidth(fontSize) > w * 0.88 && fontSize > 24) {
      fontSize -= 6
    }

    ctx.font = `900 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillStyle = isTextInverted ? '#ffffff' : '#000000'
    ctx.strokeStyle = isTextInverted ? '#ffffff' : '#000000'
    ctx.lineJoin = 'round'

    const totalW = measureTotalWidth(fontSize)
    let penX = (w - totalW) / 2
    for (const ch of chars) {
      if (strokeWidth > 0) {
        ctx.lineWidth = strokeWidth
        ctx.strokeText(ch, penX, h / 2)
      }
      ctx.fillText(ch, penX, h / 2)
      penX += ctx.measureText(ch).width + letterSpacing
    }

    const imgData = ctx.getImageData(0, 0, w, h)
    const mask = makeMask(w, h)
    for (let i = 0; i < w * h; i += 1) {
      const lum =
        (imgData.data[i * 4] * 2 + imgData.data[i * 4 + 2] + imgData.data[i * 4 + 1] * 3) / 6
      if (lum < 160) {
        mask.data[i * 4] = 0x1d
        mask.data[i * 4 + 1] = 0x35
        mask.data[i * 4 + 2] = 0x57
        mask.data[i * 4 + 3] = 0xff
      }
    }

    onCustomShapeChange({
      href: canvas.toDataURL('image/png'),
      mask,
      label: `文字：${trimmed}`,
    })
    onSelectShape('custom')
  }

  const handleFileUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const href = String(reader.result)
      const img = new Image()
      img.onload = () => {
        const aspect = img.width / Math.max(1, img.height)
        const w = aspect >= 1 ? 300 : Math.max(160, Math.round(MASK_SIDE * aspect))
        const h = aspect >= 1 ? Math.max(160, Math.round(300 / aspect)) : MASK_SIDE
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!isNotNil(ctx)) return
        const fit = Math.min(w / img.width, h / img.height) * 0.94
        const dw = img.width * fit
        const dh = img.height * fit
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
        const imgData = ctx.getImageData(0, 0, w, h)
        const mask = makeMask(w, h)
        let hasTransparency = false
        for (let i = 3; i < imgData.data.length; i += 4) {
          if (imgData.data[i] < 128) {
            hasTransparency = true
            break
          }
        }
        for (let i = 0; i < w * h; i += 1) {
          const r = imgData.data[i * 4]
          const g = imgData.data[i * 4 + 1]
          const b = imgData.data[i * 4 + 2]
          const a = imgData.data[i * 4 + 3]
          const lum = (r * 2 + b + g * 3) / 6
          const isInside = hasTransparency ? a > 127 : lum < 230
          if (isInside) {
            mask.data[i * 4] = r
            mask.data[i * 4 + 1] = g
            mask.data[i * 4 + 2] = b
            mask.data[i * 4 + 3] = 0xff
          }
        }
        onCustomShapeChange({ href, mask, label: file.name })
        onSelectShape('custom')
      }
      img.src = href
    }
    reader.readAsDataURL(file)
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-3.5 space-y-3">
        <Tabs value={subTab} onValueChange={(v) => setSubTab(v as ShapeSubTab)}>
          <TabsList className="w-full grid grid-cols-3 h-8">
            <TabsTrigger value="gallery" className="text-xs py-1">
              内置形状
            </TabsTrigger>
            <TabsTrigger value="text" className="text-xs py-1">
              文字轮廓
            </TabsTrigger>
            <TabsTrigger value="upload" className="text-xs py-1">
              上传图片
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gallery" className="mt-3">
            <div className="grid grid-cols-3 gap-1.5">
              {SHAPE_ITEMS.map((item) => {
                const isActive = shape === item.kind
                return (
                  <Button
                    key={item.kind}
                    type="button"
                    variant={isActive ? 'secondary' : 'outline'}
                    onClick={() => onSelectShape(item.kind)}
                    className={`h-auto flex-col gap-1 py-2 px-1.5 shadow-none ${
                      isActive
                        ? 'border-primary bg-primary/10 text-primary hover:bg-primary/15'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <svg viewBox="0 0 32 32" className="size-7 fill-current">
                      <path d={item.thumbPath} />
                    </svg>
                    <span className="text-[11px] font-normal">{item.label}</span>
                  </Button>
                )
              })}
            </div>
          </TabsContent>

          <TabsContent value="text" className="mt-3">
            <Card className="py-3 gap-3 shadow-none">
              <CardContent className="px-3 space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs flex items-center gap-1.5">
                    <Type className="size-3.5 text-muted-foreground" />
                    轮廓文字
                  </Label>
                  <Input
                    value={shapeText}
                    onChange={(e) => setShapeText(e.target.value)}
                    placeholder="如 2026、LOVE、AI"
                    className="h-8 text-xs md:text-xs"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">笔画描边</Label>
                    <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                      {strokeWidth}px
                    </Badge>
                  </div>
                  <Slider
                    min={0}
                    max={24}
                    step={2}
                    value={[strokeWidth]}
                    onValueChange={([v]) => setStrokeWidth(v)}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">字间距</Label>
                    <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                      {letterSpacing}px
                    </Badge>
                  </div>
                  <Slider
                    min={0}
                    max={36}
                    step={2}
                    value={[letterSpacing]}
                    onValueChange={([v]) => setLetterSpacing(v)}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <Label htmlFor="wc-text-invert" className="text-xs cursor-pointer">
                    反向镂空（文字留白）
                  </Label>
                  <Switch
                    id="wc-text-invert"
                    checked={isTextInverted}
                    onCheckedChange={setIsTextInverted}
                  />
                </div>

                <Button size="sm" className="w-full h-8 text-xs" onClick={handleApplyTextShape}>
                  生成文字形状
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="upload" className="mt-3 space-y-3">
            <Card className="border-dashed border-2 shadow-none py-5 hover:border-primary/60 transition-colors">
              <CardContent className="px-4 flex flex-col items-center gap-2 text-center">
                <ImagePlus className="size-6 text-primary" />
                <div className="text-xs font-medium text-foreground">上传本地形状图片</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  PNG / SVG / JPG；透明底保留原图色彩，白底自动抠剪影
                </p>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="mt-1"
                  onClick={() => fileInputRef.current?.click()}
                >
                  选择图片文件
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/svg+xml,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (isNotNil(f)) handleFileUpload(f)
                    e.currentTarget.value = ''
                  }}
                />
              </CardContent>
            </Card>

            {isNotNil(customShape) && (
              <Card className="py-2.5 shadow-none">
                <CardContent className="px-3 flex items-center gap-3">
                  <img
                    src={customShape.href}
                    alt={customShape.label}
                    className="size-11 object-contain rounded border border-border bg-white shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium truncate">{customShape.label}</div>
                    <div className="text-[11px] text-muted-foreground tabular-nums">
                      {customShape.mask.width} × {customShape.mask.height}
                    </div>
                  </div>
                  <Button
                    size="xs"
                    variant={shape === 'custom' ? 'default' : 'outline'}
                    onClick={() => onSelectShape('custom')}
                  >
                    {shape === 'custom' ? '使用中' : '使用'}
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* 遮罩预处理（默认收起，释放形状网格纵向视野） */}
      <div className="border-t border-border/60">
        <CollapsibleSection
          title="遮罩预处理"
          summary={`阈值 ${Math.round(shapeThreshold * 100)}%${shapeEdges > 0 ? ` · 边缘 ${shapeEdges}` : ''}${isShapeNegative ? ' · 反相' : ''}`}
          defaultOpen={false}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">去白底亮度阈值</Label>
              <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                {Math.round(shapeThreshold * 100)}%
              </Badge>
            </div>
            <Slider
              min={30}
              max={100}
              step={5}
              value={[Math.round(shapeThreshold * 100)]}
              onValueChange={([v]) => onThresholdChange(v / 100)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Canny 边缘镂空（0 = 关闭）</Label>
              <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                {shapeEdges}
              </Badge>
            </div>
            <Slider
              min={0}
              max={17}
              step={1}
              value={[shapeEdges]}
              onValueChange={([v]) => onEdgesChange(v)}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <Label htmlFor="wc-shape-negative" className="text-xs cursor-pointer">
              反相遮罩（在形状外部排词）
            </Label>
            <Switch
              id="wc-shape-negative"
              checked={isShapeNegative}
              onCheckedChange={onNegativeChange}
            />
          </div>
        </CollapsibleSection>
      </div>
    </ScrollArea>
  )
}

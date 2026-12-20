/**
 * 左侧「形状」面板：17 款数学公式形状 + 「使用文字」转形状（描边/字间距/反向）+ 上传自定义 PNG/SVG/JPG + 亮度阈值与 Canny 边缘模式。
 */
import { useState } from 'react'
import { ImagePlus, Type } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button'
import { Input } from '@shadcn/components/ui/input'
import { makeMask } from '../engine/mask'
import { MASK_SIDE, SHAPE_ITEMS } from '../presets'
import type { CustomShapeState, ShapeKind } from '../types'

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
      return widths.reduce((sum, item) => sum + item, 0) + Math.max(0, chars.length - 1) * letterSpacing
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
      const lum = (imgData.data[i * 4] * 2 + imgData.data[i * 4 + 2] + imgData.data[i * 4 + 1] * 3) / 6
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
        // 若上传图带透明通道，直接保留原图 RGB+Alpha（供「默认原图取色」使用）；否则按亮度去白底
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
    <div className="p-3 space-y-4 overflow-y-auto h-full">
      {/* 子页签 */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
        {(
          [
            ['gallery', '内置形状'],
            ['text', '使用文字'],
            ['upload', '自定义图'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSubTab(k)}
            className={`py-1.5 text-xs rounded-md transition-colors ${
              subTab === k
                ? 'bg-background text-foreground font-medium shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'gallery' && (
        <div className="grid grid-cols-3 gap-2">
          {SHAPE_ITEMS.map((item) => {
            const isActive = shape === item.kind
            return (
              <button
                key={item.kind}
                type="button"
                onClick={() => onSelectShape(item.kind)}
                className={`flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-lg border transition-all ${
                  isActive
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card/50 text-muted-foreground hover:border-primary/50 hover:text-foreground'
                }`}
              >
                <svg viewBox="0 0 32 32" className="w-8 h-8 fill-current">
                  <path d={item.thumbPath} />
                </svg>
                <span className="text-[11px]">{item.label}</span>
              </button>
            )
          })}
        </div>
      )}

      {subTab === 'text' && (
        <div className="space-y-3 rounded-lg border border-border bg-card/50 p-3">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5" />
              作为形状轮廓的文字
            </label>
            <Input
              value={shapeText}
              onChange={(e) => setShapeText(e.target.value)}
              placeholder="如 2026、LOVE、AI"
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>笔画加粗描边</span>
              <span>{strokeWidth}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={2}
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>字间距</span>
              <span>{letterSpacing}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={36}
              step={2}
              value={letterSpacing}
              onChange={(e) => setLetterSpacing(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={isTextInverted}
              onChange={(e) => setIsTextInverted(e.target.checked)}
              className="accent-primary"
            />
            反向镂空（文字外填词、文字本身留白）
          </label>
          <Button size="sm" className="w-full h-8 text-xs" onClick={handleApplyTextShape}>
            使用此文字作为形状
          </Button>
        </div>
      )}

      {subTab === 'upload' && (
        <div className="space-y-3">
          <label className="flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/60 hover:bg-muted/30 transition-colors text-center">
            <ImagePlus className="w-6 h-6 text-primary" />
            <span className="text-xs font-medium text-foreground">点击上传本地形状图</span>
            <span className="text-[11px] text-muted-foreground">
              支持 PNG / SVG / JPG；透明底保留原图色彩，白底自动抠剪影
            </span>
            <input
              type="file"
              accept="image/png,image/svg+xml,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (isNotNil(f)) handleFileUpload(f)
                e.currentTarget.value = ''
              }}
            />
          </label>
          {isNotNil(customShape) && (
            <div className="rounded-lg border border-border p-3 bg-card flex items-center gap-3">
              <img
                src={customShape.href}
                alt={customShape.label}
                className="w-14 h-14 object-contain rounded border border-border bg-white shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium truncate">{customShape.label}</div>
                <div className="text-[11px] text-muted-foreground">
                  {customShape.mask.width} × {customShape.mask.height}
                </div>
              </div>
              <Button
                size="sm"
                variant={shape === 'custom' ? 'default' : 'outline'}
                className="h-7 text-xs"
                onClick={() => onSelectShape('custom')}
              >
                {shape === 'custom' ? '使用中' : '使用'}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 遮罩滤镜区（适用于所有形状与上传图片） */}
      <div className="pt-3 border-t border-border space-y-3">
        <div className="text-xs font-medium text-foreground">遮罩预处理</div>
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>去白底亮度阈值</span>
            <span className="tabular-nums">{Math.round(shapeThreshold * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.3}
            max={1}
            step={0.05}
            value={shapeThreshold}
            onChange={(e) => onThresholdChange(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Canny 边缘镂空（0 = 关闭）</span>
            <span className="tabular-nums">{shapeEdges}</span>
          </div>
          <input
            type="range"
            min={0}
            max={17}
            step={1}
            value={shapeEdges}
            onChange={(e) => onEdgesChange(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={isShapeNegative}
            onChange={(e) => onNegativeChange(e.target.checked)}
            className="accent-primary"
          />
          反相遮罩（在形状外部排词）
        </label>
      </div>
    </div>
  )
}

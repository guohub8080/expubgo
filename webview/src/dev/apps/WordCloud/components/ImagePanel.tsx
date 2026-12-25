/**
 * 左侧「插图」面板（全 shadcn/ui 改造）：
 * - Card / Button / Empty / Label / ScrollArea / Badge。
 */
import { useRef } from 'react'
import { Image as ImageIcon, ImagePlus, Trash2 } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge'
import { Button } from '@shadcn/components/ui/button'
import { Card, CardContent } from '@shadcn/components/ui/card'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@shadcn/components/ui/empty'
import { Label } from '@shadcn/components/ui/label'
import { ScrollArea } from '@shadcn/components/ui/scroll-area'
import type { OverlayImageItem } from '../types'

interface ImagePanelProps {
  images: readonly OverlayImageItem[]
  onAddImage: (item: OverlayImageItem) => void
  onRemoveImage: (id: string) => void
}

export function ImagePanel({ images, onAddImage, onRemoveImage }: ImagePanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const href = String(reader.result)
      const img = new Image()
      img.onload = () => {
        onAddImage({
          id: `ov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          href,
          width: Math.max(1, img.naturalWidth),
          height: Math.max(1, img.naturalHeight),
          name: file.name,
        })
      }
      img.src = href
    }
    reader.readAsDataURL(file)
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-3.5 space-y-4">
        <Card className="border-dashed border-2 shadow-none hover:border-primary/60 transition-colors">
          <CardContent className="px-4 py-5 flex flex-col items-center gap-2 text-center">
            <ImagePlus className="size-6 text-primary" />
            <div className="text-xs font-medium text-foreground">添加画布叠加插图</div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              支持透明 PNG / SVG / WebP / JPG；文字将自动绕开插图区域
            </p>
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="mt-1"
              onClick={() => fileInputRef.current?.click()}
            >
              选择插图文件
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/svg+xml,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (isNotNil(file)) handleFile(file)
                e.currentTarget.value = ''
              }}
            />
          </CardContent>
        </Card>

        {images.length === 0 ? (
          <Empty className="border border-border/70 p-6 md:p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ImageIcon className="size-5" />
              </EmptyMedia>
              <EmptyTitle className="text-sm">暂无叠加插图</EmptyTitle>
              <EmptyDescription className="text-xs">
                添加后插图会预占画布避让区域，重新生成时词语自动环绕四周；画布内可直接拖拽或 Alt+滚轮缩放。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold">已添加插图</Label>
              <Badge variant="secondary" className="text-[10px]">
                {images.length} 张
              </Badge>
            </div>
            <div className="space-y-2">
              {images.map((item) => (
                <Card key={item.id} className="shadow-none">
                  <CardContent className="px-2.5 py-2 flex items-center gap-2.5">
                    <div
                      className="size-12 rounded border border-border flex items-center justify-center shrink-0 overflow-hidden"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, color-mix(in oklch, var(--border) 75%, transparent) 25%, transparent 25%), linear-gradient(-45deg, color-mix(in oklch, var(--border) 75%, transparent) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, color-mix(in oklch, var(--border) 75%, transparent) 75%), linear-gradient(-45deg, transparent 75%, color-mix(in oklch, var(--border) 75%, transparent) 75%)',
                        backgroundSize: '10px 10px',
                        backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0',
                      }}
                    >
                      <img
                        src={item.href}
                        alt={item.name}
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium text-foreground truncate">{item.name}</div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {item.width} × {item.height}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onRemoveImage(item.id)}
                      className="text-muted-foreground hover:text-error-foreground hover:bg-destructive/10"
                      title="移除此插图"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

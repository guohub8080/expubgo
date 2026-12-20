/**
 * 左侧「插图」面板：上传叠加插画/徽标并参与词云避让碰撞占位。
 */
import { ImagePlus, Trash2 } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import type { OverlayImageItem } from '../types'

interface ImagePanelProps {
  images: readonly OverlayImageItem[]
  onAddImage: (item: OverlayImageItem) => void
  onRemoveImage: (id: string) => void
}

export function ImagePanel({ images, onAddImage, onRemoveImage }: ImagePanelProps) {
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
    <div className="p-3 space-y-4 overflow-y-auto h-full">
      <label className="flex flex-col items-center justify-center gap-1.5 p-5 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/60 hover:bg-muted/30 transition-colors text-center">
        <ImagePlus className="w-6 h-6 text-primary" />
        <span className="text-xs font-medium text-foreground">添加画布叠加插图</span>
        <span className="text-[11px] text-muted-foreground">
          支持透明 PNG / SVG / WebP / JPG；文字将自动绕开插图区域
        </span>
        <input
          type="file"
          accept="image/png,image/svg+xml,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (isNotNil(file)) handleFile(file)
            e.currentTarget.value = ''
          }}
        />
      </label>

      {images.length === 0 ? (
        <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-[11px] text-muted-foreground leading-relaxed">
          尚未添加叠加插图。添加后插图会预占画布中心避让区域，重新生成词云时词语会自动环绕在插图四周；选中画布中的插图可自由拖拽或 Alt+滚轮缩放。
        </div>
      ) : (
        <div className="space-y-2">
          <div className="text-xs font-medium text-foreground">已添加插图（{images.length}）</div>
          <div className="space-y-2">
            {images.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2.5 p-2 rounded-lg border border-border bg-card"
              >
                <div
                  className="w-12 h-12 rounded border border-border flex items-center justify-center shrink-0 overflow-hidden"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
                    backgroundSize: '10px 10px',
                    backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0',
                  }}
                >
                  <img src={item.href} alt={item.name} className="max-w-full max-h-full object-contain" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-foreground truncate">{item.name}</div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">
                    {item.width} × {item.height}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveImage(item.id)}
                  className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                  title="移除此插图"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

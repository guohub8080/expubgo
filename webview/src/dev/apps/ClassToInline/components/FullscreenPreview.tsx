import React, { useState, useRef, useEffect } from 'react'
import { Eye, Laptop, Monitor, Smartphone, Tablet, type LucideIcon } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { Empty, EmptyHeader, EmptyIcon, EmptyTitle } from '@shadcn/components/ui/empty.tsx'
import { SegmentedControl, SegmentedControlItem } from '@shadcn/components/ui/segmented-control.tsx'
import { useClassToInlineStore } from '@apps/ClassToInline/store/useClassToInlineStore'

interface FullscreenPreviewProps {
  onClose: () => void
}

type DeviceSize = 'desktop' | 'laptop' | 'tablet' | 'mobile' | 'custom'

const DEVICE_WIDTHS: Record<DeviceSize, number> = {
  desktop: 1920,
  laptop: 1440,
  tablet: 768,
  mobile: 375,
  custom: 800,
}

const DEVICE_OPTIONS: Array<{ key: DeviceSize; icon: LucideIcon; label: string }> = [
  { key: 'desktop', icon: Monitor, label: '桌面 (1920px)' },
  { key: 'laptop', icon: Laptop, label: '笔记本 (1440px)' },
  { key: 'tablet', icon: Tablet, label: '平板 (768px)' },
  { key: 'mobile', icon: Smartphone, label: '手机 (375px)' },
]

const FullscreenPreview: React.FC<FullscreenPreviewProps> = ({ onClose }) => {
  const { htmlInput, cssInput } = useClassToInlineStore()
  const [deviceSize, setDeviceSize] = useState<DeviceSize>('laptop')
  const [customWidth, setCustomWidth] = useState(800)
  const [isDragging, setIsDragging] = useState(false)
  const [contentHeight, setContentHeight] = useState(400)
  const containerRef = useRef<HTMLDivElement>(null)

  const currentWidth = deviceSize === 'custom' ? customWidth : DEVICE_WIDTHS[deviceSize]

  useEffect(() => {
    if (!isDragging) return

    const handleMouseMove = (e: MouseEvent) => {
      const container = containerRef.current
      if (!container) return

      const rect = container.getBoundingClientRect()
      const newWidth = Math.max(300, Math.min(e.clientX - rect.left, window.innerWidth - 100))
      setCustomWidth(newWidth)
      setDeviceSize('custom')
    }

    const handleMouseUp = () => setIsDragging(false)

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging])

  const previewDoc =
    htmlInput && cssInput
      ? `<!DOCTYPE html>
<html>
  <head>
    <style>${cssInput}</style>
    <style>* { margin: 0; padding: 0; box-sizing: border-box; }</style>
  </head>
  <body>${htmlInput}</body>
</html>`
      : ''

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        aria-describedby={void 0}
        className="flex h-[94vh] w-[95vw] max-w-[95vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-[95vw]"
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b border-border px-4 py-2.5 pr-12">
          <DialogTitle className="flex items-center gap-2 pe-0 text-sm">
            <Eye className="size-4 text-muted-foreground" />
            <span>全屏预览</span>
          </DialogTitle>

          <div className="flex items-center gap-2.5">
            <SegmentedControl size="xs" aria-label="预览设备尺寸">
              {DEVICE_OPTIONS.map(({ key, icon: Icon, label }) => (
                <SegmentedControlItem
                  key={key}
                  active={deviceSize === key}
                  onClick={() => setDeviceSize(key)}
                  title={label}
                  aria-label={label}
                  className="px-2"
                >
                  <Icon className="size-3.5" />
                </SegmentedControlItem>
              ))}
            </SegmentedControl>

            <span className="w-14 text-right font-mono text-xs text-muted-foreground tabular-nums">
              {Math.round(currentWidth)}px
            </span>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-hidden bg-muted">
          <div
            ref={containerRef}
            className="flex h-full w-full items-start justify-center overflow-auto p-6"
          >
            <div
              className="relative bg-white shadow-lg"
              style={{
                width: `${currentWidth}px`,
                minHeight: '400px',
                transition: isDragging ? 'none' : 'width 0.2s ease',
              }}
            >
              <div
                className="absolute top-0 right-0 h-full w-1 cursor-ew-resize hover:bg-primary/50 active:bg-primary"
                onMouseDown={() => setIsDragging(true)}
              />

              {previewDoc !== '' ? (
                <iframe
                  title="fullscreen-preview"
                  className="block w-full"
                  style={{ height: `${contentHeight}px` }}
                  sandbox="allow-same-origin"
                  srcDoc={previewDoc}
                  onLoad={(event) => {
                    const doc = event.currentTarget.contentDocument
                    if (doc) setContentHeight(Math.max(400, doc.body.scrollHeight))
                  }}
                />
              ) : (
                <div className="flex h-64 items-center justify-center">
                  <Empty className="border-0 bg-transparent">
                    <EmptyIcon>
                      <Eye />
                    </EmptyIcon>
                    <EmptyHeader>
                      <EmptyTitle>暂无预览内容</EmptyTitle>
                    </EmptyHeader>
                  </Empty>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default FullscreenPreview

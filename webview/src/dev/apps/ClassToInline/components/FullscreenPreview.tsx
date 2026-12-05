import React, { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@shadcn/components/ui/card.tsx";
import { Button } from "@shadcn/components/ui/button.tsx";
import { Eye, Monitor, Laptop, Smartphone, Tablet, X, type LucideIcon } from "lucide-react";
import { useClassToInlineStore } from "@apps/ClassToInline/store/useClassToInlineStore";
import { cn } from "@shadcn/lib/utils.ts";

interface FullscreenPreviewProps {
  onClose: () => void;
}

type DeviceSize = 'desktop' | 'laptop' | 'tablet' | 'mobile' | 'custom';

const DEVICE_WIDTHS: Record<DeviceSize, number> = {
  desktop: 1920,
  laptop: 1440,
  tablet: 768,
  mobile: 375,
  custom: 800
};

const DEVICE_OPTIONS: Array<{ key: DeviceSize; icon: LucideIcon; label: string }> = [
  { key: 'desktop', icon: Monitor, label: '桌面 (1920px)' },
  { key: 'laptop', icon: Laptop, label: '笔记本 (1440px)' },
  { key: 'tablet', icon: Tablet, label: '平板 (768px)' },
  { key: 'mobile', icon: Smartphone, label: '手机 (375px)' },
];

const FullscreenPreview: React.FC<FullscreenPreviewProps> = ({ onClose }) => {
  const { htmlInput, cssInput } = useClassToInlineStore();
  const [deviceSize, setDeviceSize] = useState<DeviceSize>('laptop');
  const [customWidth, setCustomWidth] = useState(800);
  const [isDragging, setIsDragging] = useState(false);
  const [contentHeight, setContentHeight] = useState(400);
  const containerRef = useRef<HTMLDivElement>(null);

  // 计算当前宽度
  const currentWidth = deviceSize === 'custom' ? customWidth : DEVICE_WIDTHS[deviceSize];

  // 处理拖拽调整宽度
  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const newWidth = Math.max(300, Math.min(e.clientX - rect.left, window.innerWidth - 100));
      setCustomWidth(newWidth);
      setDeviceSize('custom');
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  // 预览进 iframe：用户 CSS 与基线重置都锁在 iframe 文档内——
  // <style> 直插页面 DOM 会全局污染（无 layer 裸 CSS 压过 Tailwind utilities，曾致全应用 padding 失效）
  const previewDoc = htmlInput && cssInput ? `<!DOCTYPE html>
<html>
  <head>
    <style>${cssInput}</style>
    <style>* { margin: 0; padding: 0; box-sizing: border-box; }</style>
  </head>
  <body>${htmlInput}</body>
</html>` : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <Card
        className="w-[95vw] h-[95vh] flex flex-col gap-0 pt-2 pb-0 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <CardHeader className="gap-0 border-b h-11 flex items-center shrink-0">
          <CardTitle className="text-base flex items-center justify-between w-full">
            <span className="flex items-center gap-2">
              <Eye className="w-4 h-4" />
              全屏预览
            </span>

            <div className="flex items-center gap-2">
              {/* 设备尺寸选择 */}
              <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-1">
                {DEVICE_OPTIONS.map(({ key, icon: Icon, label }) => (
                  <Button
                    key={key}
                    variant={deviceSize === key ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setDeviceSize(key)}
                    className={cn(
                      "h-6 w-6 p-0",
                      deviceSize === key
                        ? "bg-primary text-primary-foreground hover:bg-primary/90"
                        : "hover:bg-muted"
                    )}
                    title={label}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </Button>
                ))}
              </div>

              {/* 当前宽度显示（定宽防跳动） */}
              <span className="text-xs text-muted-foreground tabular-nums w-[52px] text-right">
                {Math.round(currentWidth)}px
              </span>

              {/* 关闭按钮 */}
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="h-7 w-7 p-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent className="flex-1 p-0 overflow-hidden bg-muted">
          <div
            ref={containerRef}
            className="w-full h-full overflow-auto flex justify-center p-6"
            style={{ alignItems: 'flex-start' }}
          >
            {/* 预览纸张 */}
            <div
              className="bg-white shadow-lg relative"
              style={{
                width: `${currentWidth}px`,
                minHeight: '400px',
                transition: isDragging ? 'none' : 'width 0.2s ease'
              }}
            >
              {/* 右侧拖拽调整手柄 */}
              <div
                className="absolute top-0 right-0 w-1 h-full cursor-ew-resize hover:bg-primary/50 active:bg-primary"
                onMouseDown={() => setIsDragging(true)}
              />

              {/* 预览内容（iframe 隔离 + 按内容自适应高度） */}
              {previewDoc ? (
                <iframe
                  title="fullscreen-preview"
                  className="w-full block"
                  style={{ height: `${contentHeight}px` }}
                  sandbox="allow-same-origin"
                  srcDoc={previewDoc}
                  onLoad={(event) => {
                    const doc = event.currentTarget.contentDocument;
                    if (doc) setContentHeight(Math.max(400, doc.body.scrollHeight));
                  }}
                />
              ) : (
                <div className="flex items-center justify-center h-64 text-muted-foreground">
                  暂无内容
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default FullscreenPreview;

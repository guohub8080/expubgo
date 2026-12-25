import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@shadcn/components/ui/card.tsx";
import { Button } from "@shadcn/components/ui/button.tsx";
import { Eye, Maximize2 } from "lucide-react";
import { useClassToInlineStore } from "@apps/ClassToInline/store/useClassToInlineStore";

interface PreviewCardProps {
  onOpenFullscreen: () => void;
}

const PreviewCard: React.FC<PreviewCardProps> = ({ onOpenFullscreen }) => {
  const { htmlInput, cssInput } = useClassToInlineStore();
  const [iframeRef, setIframeRef] = useState<HTMLIFrameElement | null>(null);

  // 当内容变化时，更新 iframe
  React.useEffect(() => {
    if (iframeRef && htmlInput && cssInput) {
      const doc = iframeRef.contentDocument;
      if (doc) {
        doc.open();
        doc.write(`
          <!DOCTYPE html>
          <html>
            <head>
                <style>${cssInput}</style>
                <style>
                  * { margin: 0; padding: 0; box-sizing: border-box; }
                </style>
            </head>
            <body>
              ${htmlInput}
            </body>
          </html>
        `);
        doc.close();
      }
    }
  }, [iframeRef, htmlInput, cssInput]);

  const hasContent = Boolean(htmlInput && cssInput);
  const combinedContent = hasContent ? (
    <iframe
      ref={setIframeRef}
      title="preview"
      className="h-full w-full border-0 bg-white"
      sandbox="allow-same-origin"
    />
  ) : (
    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
      <p>预览将显示在这里...</p>
    </div>
  );

  return (
    <Card className="flex h-full flex-col gap-0 overflow-hidden py-0">
      <CardHeader className="flex h-11 shrink-0 items-center gap-0 border-b px-3.5 py-0">
        <CardTitle className="flex w-full items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Eye className="size-4" />
            预览
          </span>

          {/* 全屏预览按钮 */}
          {hasContent && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onOpenFullscreen}
              title="全屏预览"
            >
              <Maximize2 className="size-3.5" />
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden p-0">
        <div className="h-full w-full overflow-auto">
          {combinedContent}
        </div>
      </CardContent>
    </Card>
  );
};

export default PreviewCard;

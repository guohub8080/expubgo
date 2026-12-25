import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@shadcn/components/ui/card.tsx";
import { Button } from "@shadcn/components/ui/button.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@shadcn/components/ui/popover.tsx";
import { SegmentedControl, SegmentedControlItem } from "@shadcn/components/ui/segmented-control.tsx";
import { Upload, Trash2, Maximize2, Type, Code, Copy, Scissors } from "lucide-react";
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useClassToInlineStore } from "@apps/ClassToInline/store/useClassToInlineStore";
import { toast } from '@shadcn/lib/toast';

interface CssInputCardProps {
  onOpenFullscreen: (title: string, content: string, language: 'xml' | 'jsx') => void;
}

const CssInputCard: React.FC<CssInputCardProps> = ({ onOpenFullscreen }) => {
  const { cssInput, setCssInput, setResultOutput } = useClassToInlineStore();
  const [isHighlight, setIsHighlight] = useState<boolean>(false);
  const [isShowClearConfirm, setIsShowClearConfirm] = useState<boolean>(false);
  const [formattedCode, setFormattedCode] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // CSS 模式直接展示原样源码（避免误用 XML 格式化破坏 CSS 语法）
  useEffect(() => {
    setFormattedCode(cssInput || '');
  }, [isHighlight, cssInput]);

  // 文件上传处理
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setCssInput(content);
      };
      reader.readAsText(file);
    }
  };

  // 清空输入
  const handleClearInput = () => {
    setCssInput('');
    setResultOutput('');
    setIsShowClearConfirm(false);
  };

  // 复制到剪贴板
  const handleCopy = async () => {
    if (!cssInput) return;
    try {
      await navigator.clipboard.writeText(cssInput);
      toast.success('CSS 已复制到剪贴板');
    } catch (error) {
      console.error('复制失败:', error);
      toast.error('复制失败，请手动复制');
    }
  };

  // 移除 @font-face
  const handleRemoveFontFace = () => {
    if (!cssInput) return;
    // 移除所有 @font-face 声明（包括完整的 @font-face 块）
    const cleaned = cssInput.replace(/@font-face\s*{[^}]*}/gs, '');
    setCssInput(cleaned);
  };

  return (
    <Card className="flex h-full flex-col gap-0 overflow-hidden py-0">
      <CardHeader className="flex h-11 shrink-0 items-center gap-0 border-b px-3.5 py-0">
        <CardTitle className="text-base flex items-center justify-between w-full">
          <span>CSS 输入</span>

          {/* 中间：代码/文本切换 */}
          <SegmentedControl size="xs">
            <SegmentedControlItem
              active={!isHighlight}
              onClick={() => setIsHighlight(false)}
              title="文本模式"
              className="px-1.5"
            >
              <Type className="size-3.5" />
            </SegmentedControlItem>
            <SegmentedControlItem
              active={isHighlight}
              onClick={() => setIsHighlight(true)}
              title="代码模式"
              className="px-1.5"
            >
              <Code className="size-3.5" />
            </SegmentedControlItem>
          </SegmentedControl>

          <div className="flex items-center gap-1">
            {/* 移除 @font-face 按钮 */}
            {cssInput && cssInput.includes('@font-face') && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={handleRemoveFontFace}
                title="移除 @font-face"
              >
                <Scissors className="size-3.5" />
              </Button>
            )}

            {/* 复制按钮 */}
            {cssInput && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={handleCopy}
                title="复制 CSS"
              >
                <Copy className="size-3.5" />
              </Button>
            )}

            {/* 文件上传 */}
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => fileInputRef.current?.click()}
              title="上传 CSS 文件"
            >
              <Upload className="size-3.5" />
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".css"
              onChange={handleFileUpload}
              className="hidden"
            />

            {/* 清空按钮 - hover 触发确认 */}
            {cssInput && (
              <Popover open={isShowClearConfirm} onOpenChange={setIsShowClearConfirm}>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onMouseEnter={() => setIsShowClearConfirm(true)}
                    title="清空内容"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-2" align="end">
                  <Button size="xs" variant="destructive" onClick={handleClearInput}>
                    清空内容
                  </Button>
                </PopoverContent>
              </Popover>
            )}

            {/* 全屏查看按钮 */}
            {cssInput && (
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => onOpenFullscreen('CSS 输入', cssInput, 'jsx')}
                title="全屏查看"
              >
                <Maximize2 className="size-3.5" />
              </Button>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 p-0 overflow-hidden" style={{ backgroundColor: isHighlight ? '#1E1E1E' : 'transparent' }}>
        {isHighlight ? (
          <div className="w-full h-full overflow-auto">
            <SyntaxHighlighter
              language="css"
              style={vscDarkPlus}
              customStyle={{
                fontFamily: 'var(--expub-code-font-family) !important',
                fontSize: '14px',
                backgroundColor: 'transparent',
                minHeight: '100%',
                margin: 0,
                padding: '12px',
                whiteSpace: 'pre',
                tabSize: 2,
              }}
              wrapLines={false}
              wrapLongLines={false}
              PreTag="div"
              CodeTag="code"
            >
              {formattedCode || cssInput || '/* 粘贴CSS代码到这里 */'}
            </SyntaxHighlighter>
          </div>
        ) : (
          <textarea
            value={cssInput}
            onChange={(e) => setCssInput(e.target.value)}
            placeholder="粘贴CSS代码到这里..."
            className="block w-full h-full p-3 border-0 resize-none font-mono text-sm bg-transparent focus:outline-none overflow-auto"
            style={{
              fontFamily: 'var(--expub-code-font-family)',
            }}
          />
        )}
      </CardContent>
    </Card>
  );
};

export default CssInputCard;

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@shadcn/components/ui/card.tsx";
import { Button } from "@shadcn/components/ui/button.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "@shadcn/components/ui/popover.tsx";
import { Upload, Trash2, Maximize2, Type, Code, Copy, Scissors } from "lucide-react";
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { cn } from "@shadcn/lib/utils.ts";
import { useClassToInlineStore } from "@apps/ClassToInline/store/useClassToInlineStore";
import { formatXmlWithAttributeBreaks } from "@apps/SvgReactConverter/utils/formatCode";
import { toast } from 'react-hot-toast';

interface CssInputCardProps {
  onOpenFullscreen: (title: string, content: string, language: 'xml' | 'jsx') => void;
}

const CssInputCard: React.FC<CssInputCardProps> = ({ onOpenFullscreen }) => {
  const { cssInput, setCssInput, setResultOutput } = useClassToInlineStore();
  const [isHighlight, setIsHighlight] = useState<boolean>(false);
  const [isShowClearConfirm, setIsShowClearConfirm] = useState<boolean>(false);
  const [formattedCode, setFormattedCode] = useState<string>('');

  // 格式化代码
  useEffect(() => {
    if (isHighlight && cssInput) {
      formatXmlWithAttributeBreaks(cssInput).then(setFormattedCode);
    } else if (!cssInput) {
      setFormattedCode('');
    }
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
    <Card className="h-full flex flex-col gap-0 pt-2 pb-0 overflow-hidden">
      <CardHeader className="gap-0 border-b h-11 flex items-center">
        <CardTitle className="text-base flex items-center justify-between w-full">
          <span>CSS 输入</span>

          {/* 中间：代码/文本切换tab */}
          <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-1">
            <Button
              variant={!isHighlight ? "default" : "ghost"}
              size="sm"
              onClick={() => setIsHighlight(false)}
              className={cn(
                "h-6 w-6 p-0",
                !isHighlight ? "bg-primary text-primary-foreground hover:bg-primary/90" : "hover:bg-muted"
              )}
              title="文本模式"
            >
              <Type className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant={isHighlight ? "default" : "ghost"}
              size="sm"
              onClick={() => setIsHighlight(true)}
              className={cn(
                "h-6 w-6 p-0",
                isHighlight ? "bg-primary text-primary-foreground hover:bg-primary/90" : "hover:bg-muted"
              )}
              title="代码模式"
            >
              <Code className="w-3.5 h-3.5" />
            </Button>
          </div>

          <div className="flex items-center gap-1">
            {/* 移除 @font-face 按钮 */}
            {cssInput && cssInput.includes('@font-face') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRemoveFontFace}
                className="h-6 w-6 p-0"
                title="移除 @font-face"
              >
                <Scissors className="w-3 h-3" />
              </Button>
            )}

            {/* 复制按钮 */}
            {cssInput && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCopy}
                className="h-6 w-6 p-0"
                title="复制CSS"
              >
                <Copy className="w-3 h-3" />
              </Button>
            )}

            {/* 文件上传 */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => document.getElementById('css-file-input')?.click()}
              className="h-6 w-6 p-0"
            >
              <Upload className="w-3 h-3" />
            </Button>
            <input
              id="css-file-input"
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
                    size="sm"
                    className="h-6 w-6 p-0"
                    onMouseEnter={() => setIsShowClearConfirm(true)}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-2" align="end">
                  <Button size="sm" variant="destructive" onClick={handleClearInput}>
                    清空内容
                  </Button>
                </PopoverContent>
              </Popover>
            )}

            {/* 全屏查看按钮 */}
            {cssInput && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onOpenFullscreen('CSS 输入', cssInput, 'jsx')}
                className="h-6 w-6 p-0"
                title="全屏查看"
              >
                <Maximize2 className="w-3 h-3" />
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

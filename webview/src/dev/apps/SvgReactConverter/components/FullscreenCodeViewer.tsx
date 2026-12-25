import React, { useEffect, useState } from 'react'
import { Copy } from 'lucide-react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { toast } from '@shadcn/lib/toast'
import { formatReactWithAttributeBreaks } from '../utils/formatCode'

interface FullscreenCodeViewerProps {
  content: string
  title: string
  language: 'xml' | 'jsx'
  onClose: () => void
}

const FullscreenCodeViewer: React.FC<FullscreenCodeViewerProps> = ({
  content,
  title,
  language,
  onClose,
}) => {
  const [formattedCode, setFormattedCode] = useState<string>('')

  useEffect(() => {
    if (content) {
      if (language === 'xml') {
        setFormattedCode(content)
      } else {
        void formatReactWithAttributeBreaks(content).then(setFormattedCode)
      }
    } else {
      setFormattedCode('')
    }
  }, [content, language])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      toast.success('代码已复制到剪贴板')
    } catch (error) {
      console.error('复制失败:', error)
      toast.error('复制失败，请手动复制')
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        aria-describedby={void 0}
        className="flex h-[90vh] w-[92vw] max-w-6xl flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl"
      >
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b border-border px-5 py-3 pr-12">
          <div className="flex min-w-0 items-center gap-2.5">
            <DialogTitle className="truncate pe-0 text-sm">{title}</DialogTitle>
            {content.trim() !== '' && (
              <Badge variant="secondary" size="sm" className="font-mono">
                {content.split('\n').length} 行 · {content.length} 字符
              </Badge>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => void handleCopy()}
            disabled={content.trim() === ''}
          >
            <Copy className="size-3.5" />
            <span>复制代码</span>
          </Button>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-auto bg-[#1E1E1E]">
          <SyntaxHighlighter
            language={language}
            style={vscDarkPlus}
            customStyle={{
              fontFamily: 'var(--expub-code-font-family)',
              fontSize: '13.5px',
              backgroundColor: 'transparent',
              minHeight: '100%',
              margin: 0,
              borderRadius: 0,
              padding: '1.25rem 1.5rem',
              whiteSpace: 'pre',
              tabSize: 2,
            }}
            wrapLines={false}
            wrapLongLines={false}
            showLineNumbers
            PreTag="div"
            CodeTag="code"
            codeTagProps={{
              style: {
                fontFamily: 'var(--expub-code-font-family)',
              },
            }}
          >
            {formattedCode || content || '// 暂无内容'}
          </SyntaxHighlighter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default FullscreenCodeViewer

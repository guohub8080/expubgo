/**
 * 本地草稿箱右栏：编辑当前条目的标题、备注与静态 HTML 源码，提供一键复制富文本 / 复制源码 / 导入替换 / 删除。
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Check, ClipboardCopy, Code2, FileUp, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import type { I_LocalDraftItem } from '../store/useLocalDraftStore'

interface I_LocalDraftInspectorProps {
  item: I_LocalDraftItem | undefined
  onUpdate: (id: string, patch: Partial<Pick<I_LocalDraftItem, 'title' | 'html' | 'note'>>) => void
  onRemove: (id: string) => void
  isInDrawer?: boolean
}

function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export default function LocalDraftInspector({
  item,
  onUpdate,
  onRemove,
  isInDrawer = false,
}: I_LocalDraftInspectorProps) {
  const [copiedMode, setCopiedMode] = useState<'rich' | 'raw' | null>(null)
  const [isConfirmDelete, setIsConfirmDelete] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setIsConfirmDelete(false)
  }, [item?.id])

  useEffect(() => {
    if (!isConfirmDelete) return
    const timer = window.setTimeout(() => setIsConfirmDelete(false), 3000)
    return () => window.clearTimeout(timer)
  }, [isConfirmDelete])

  const copyRichHtml = async () => {
    if (isNil(item) || item.html.trim() === '') return
    try {
      if (isNotNil(navigator.clipboard) && isNotNil(window.ClipboardItem)) {
        const htmlBlob = new Blob([item.html], { type: 'text/html' })
        const textBlob = new Blob([item.html], { type: 'text/plain' })
        await navigator.clipboard.write([
          new window.ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob }),
        ])
      } else {
        await navigator.clipboard.writeText(item.html)
      }
      setCopiedMode('rich')
      toast.success('已复制富文本，可直接粘贴到公众号编辑器')
      window.setTimeout(() => setCopiedMode(null), 1500)
    } catch {
      toast.error('复制失败')
    }
  }

  const copyRawHtml = async () => {
    if (isNil(item) || item.html.trim() === '') return
    try {
      await navigator.clipboard.writeText(item.html)
      setCopiedMode('raw')
      toast.success('已复制 HTML 源码')
      window.setTimeout(() => setCopiedMode(null), 1500)
    } catch {
      toast.error('复制失败')
    }
  }

  const handleReplaceFromFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (isNil(file) || isNil(item)) return
    try {
      const html = await file.text()
      onUpdate(item.id, { html })
      toast.success(`已导入「${file.name}」`)
    } catch {
      toast.error('读取 HTML 文件失败')
    }
  }

  return (
    <div
      className={cn(
        'flex h-full flex-col overflow-hidden bg-card',
        !isInDrawer && 'rounded-xl border border-border shadow-sm',
      )}
    >
      <div className="flex items-center justify-between border-b border-border/80 px-3.5 py-3">
        <span className="text-sm font-semibold text-foreground">条目编辑</span>
        {isNotNil(item) && (
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {item.html.length} 字符
          </span>
        )}
      </div>

      {isNil(item) ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-muted-foreground">
          选择或新建一条本地草稿后在此编辑
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-3.5">
          {/* 快捷复制动作 */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              disabled={item.html.trim() === ''}
              onClick={() => void copyRichHtml()}
            >
              {copiedMode === 'rich' ? <Check className="size-3.5" /> : <ClipboardCopy className="size-3.5" />}
              <span>复制富文本</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-xs"
              disabled={item.html.trim() === ''}
              onClick={() => void copyRawHtml()}
            >
              {copiedMode === 'raw' ? <Check className="size-3.5" /> : <Code2 className="size-3.5" />}
              <span>复制源码</span>
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="local-draft-title" className="text-xs text-muted-foreground">
              条目标题
            </Label>
            <Input
              id="local-draft-title"
              value={item.title}
              onChange={(event) => onUpdate(item.id, { title: event.target.value })}
              placeholder="输入条目标题"
              className="h-8 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="local-draft-note" className="text-xs text-muted-foreground">
              备注（可选）
            </Label>
            <Input
              id="local-draft-note"
              value={defaultTo(item.note, '')}
              onChange={(event) => onUpdate(item.id, { note: event.target.value })}
              placeholder="如：适用账号、待核对事项"
              className="h-8 text-xs"
            />
          </div>

          <div className="flex flex-1 flex-col space-y-1.5 min-h-[220px]">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="local-draft-html" className="text-xs text-muted-foreground">
                静态 HTML
              </Label>
              <div className="flex items-center gap-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".html,.htm,text/html"
                  className="hidden"
                  onChange={(event) => void handleReplaceFromFile(event)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileUp className="size-3" />
                  <span>从文件导入</span>
                </Button>
              </div>
            </div>
            <Textarea
              id="local-draft-html"
              value={item.html}
              onChange={(event) => onUpdate(item.id, { html: event.target.value })}
              placeholder="粘贴静态 HTML 代码片段…"
              spellCheck={false}
              className="min-h-[200px] flex-1 resize-none font-mono text-xs leading-relaxed"
            />
          </div>

          {/* 底部时间与删除 */}
          <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3">
            <span className="text-[11px] text-muted-foreground tabular-nums">
              更新于 {formatDateTime(item.updatedAt)}
            </span>
            <Button
              type="button"
              size="sm"
              variant={isConfirmDelete ? 'destructive' : 'ghost'}
              className={cn(
                'h-7 gap-1 px-2 text-xs',
                !isConfirmDelete && 'text-muted-foreground hover:text-destructive',
              )}
              onClick={() => {
                if (isConfirmDelete) {
                  onRemove(item.id)
                  setIsConfirmDelete(false)
                } else {
                  setIsConfirmDelete(true)
                }
              }}
            >
              <Trash2 className="size-3.5" />
              <span>{isConfirmDelete ? '确认删除' : '删除'}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * 本地草稿箱左栏：按单条静态 HTML 条目平铺展示，支持搜索、新建、导入 .html 文件与切换选中。
 */
import { useRef, useState, type ChangeEvent } from 'react'
import { FileCode2, FileUp, Plus, Search } from 'lucide-react'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import type { I_LocalDraftItem } from '../store/useLocalDraftStore'

interface I_LocalDraftListProps {
  items: I_LocalDraftItem[]
  activeId: string | undefined
  onSelect: (id: string) => void
  onCreate: () => void
  onImportHtmlFile: (props: { fileName: string; html: string }) => void
  isInDrawer?: boolean
}

function formatShortTime(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatByteLabel(html: string): string {
  const bytes = new TextEncoder().encode(html).length
  if (bytes === 0) return '空内容'
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

export default function LocalDraftList({
  items,
  activeId,
  onSelect,
  onCreate,
  onImportHtmlFile,
  isInDrawer = false,
}: I_LocalDraftListProps) {
  const [keyword, setKeyword] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const sortedItems = [...items].sort((a, b) => b.updatedAt - a.updatedAt)
  const trimmedKeyword = keyword.trim().toLowerCase()
  const filteredItems =
    trimmedKeyword === ''
      ? sortedItems
      : sortedItems.filter((item) => {
          const titleMatch = item.title.toLowerCase().includes(trimmedKeyword)
          const noteMatch = defaultTo(item.note, '').toLowerCase().includes(trimmedKeyword)
          return titleMatch || noteMatch
        })

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!isNotNil(file)) return
    try {
      const html = await file.text()
      onImportHtmlFile({ fileName: file.name, html })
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
      {/* 顶栏：标题 + 条目数 + 导入/新建 */}
      <div className="flex items-center justify-between gap-2 border-b border-border/80 px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-semibold text-foreground">本地草稿</span>
          <span className="rounded-full bg-muted px-1.5 py-px text-[11px] text-muted-foreground tabular-nums">
            {items.length}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm,text/html"
            className="hidden"
            onChange={(event) => void handleFileChange(event)}
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-7 text-muted-foreground hover:text-foreground"
            title="导入本地 HTML 文件为新条目"
            aria-label="导入本地 HTML 文件"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp className="size-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 gap-1 px-2 text-xs"
            onClick={onCreate}
          >
            <Plus className="size-3.5" />
            <span>新建</span>
          </Button>
        </div>
      </div>

      {/* 搜索栏 */}
      <div className="border-b border-border/60 px-3 py-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
          <Input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="搜索标题或备注…"
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {/* 条目列表 */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <FileCode2 className="size-8 text-muted-foreground/40" />
            <p className="text-xs font-medium text-muted-foreground">
              {items.length === 0 ? '还没有本地草稿条目' : '没有匹配的条目'}
            </p>
            {items.length === 0 && (
              <p className="text-[11px] leading-relaxed text-muted-foreground/80">
                一条即一篇独立静态 HTML，数据仅存本机
              </p>
            )}
            {items.length === 0 && (
              <div className="mt-2 flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" className="h-7 gap-1 px-2.5 text-xs" onClick={onCreate}>
                  <Plus className="size-3.5" />
                  <span>新建条目</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2.5 text-xs text-muted-foreground"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileUp className="size-3.5" />
                  <span>导入 HTML</span>
                </Button>
              </div>
            )}
          </div>
        ) : (
          filteredItems.map((item) => {
            const isSelected = item.id === activeId
            const note = defaultTo(item.note, '').trim()
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={cn(
                  'w-full rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer',
                  isSelected
                    ? 'border-primary/45 bg-primary/8 text-foreground'
                    : 'border-transparent bg-transparent hover:border-border/70 hover:bg-muted/50',
                )}
              >
                <p className="truncate text-sm font-medium leading-snug text-foreground">
                  {item.title.trim() !== '' ? item.title : '未命名本地草稿'}
                </p>
                {note !== '' && (
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{note}</p>
                )}
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground/80 tabular-nums">
                  <span>{formatByteLabel(item.html)}</span>
                  <span>{formatShortTime(item.updatedAt)}</span>
                </div>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}

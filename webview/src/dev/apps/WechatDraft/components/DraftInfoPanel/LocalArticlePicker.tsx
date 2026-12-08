/** @jsxImportSource react */
/**
 * 本地文章选择器：列出壳子文章登记表里的全部文章（最新在前），可按标题搜索。
 * 文章自带的封面不会写进微信（写入只认素材库的素材 id），所以有没有封面都能选——封面是选完之后另从素材库选的。
 */
import { useMemo, useState } from 'react'
import { FileStack, Search } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { coverListItemStyle } from '@apps/ArticleViewer/components/ActionPanel/coverCrop'
import { listLocalArticles } from '../../hooks/localArticles'

interface I_LocalArticlePickerProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onPick: (viewKey: string) => void
  /** 这些已经在推送里的文章不再列 */
  excludeViewKeys: string[]
}

export default function LocalArticlePicker({ isOpen, onOpenChange, onPick, excludeViewKeys }: I_LocalArticlePickerProps) {
  const [query, setQuery] = useState('')
  const excludeKey = excludeViewKeys.join('|')
  const keyword = query.trim().toLowerCase()

  // 登记表不是响应式的（网络源的文章会在页面开着时登记进来），所以每次渲染直接取：只是遍历一张表
  const all = listLocalArticles().filter((item) => !excludeKey.split('|').includes(item.viewKey))
  const visible = useMemo(() => all.filter((item) => keyword === '' || item.title.toLowerCase().includes(keyword)), [all, keyword])

  const renderBody = () => {
    if (all.length === 0) {
      return <p className="py-3 text-center text-sm text-muted-foreground">壳子里还没有本地文章</p>
    }
    if (visible.length === 0) {
      return <p className="py-3 text-center text-sm text-muted-foreground">没有标题包含「{query.trim()}」的文章</p>
    }
    return (
      <div className="max-h-[52vh] flex-col gap-1 overflow-y-auto">
        {visible.map((item) => {
          // 列表缩略图用文章自带的封面，只是认个脸；没有就放占位
          const coverUrl = defaultTo(item.cover?.url, '')
          return (
            <button
              key={item.viewKey}
              type="button"
              onClick={() => { onPick(item.viewKey); onOpenChange(false) }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent"
              title={item.title}
            >
              {coverUrl !== '' && isNotNil(item.cover) ? (
                <div className="size-10 shrink-0 overflow-hidden rounded-md bg-black/5" style={coverListItemStyle({ url: coverUrl, crops: item.cover.crops }, 'picCrop_1_1')} />
              ) : (
                <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-black/5 text-muted-foreground/50"><FileStack className="size-4" /></div>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{item.title}</span>
                <span className="block text-[11px] text-muted-foreground">{item.stamp.format('YYYY-MM-DD')}</span>
              </span>
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="max-w-sm rounded-lg">
        <DialogTitle>选一篇本地文章</DialogTitle>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题" aria-label="搜索本地文章标题" className="h-8 border-border/70 bg-background pl-8 text-sm" />
        </div>
        {renderBody()}
      </DialogContent>
    </Dialog>
  )
}

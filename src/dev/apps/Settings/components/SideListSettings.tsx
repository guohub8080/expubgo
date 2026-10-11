import { useAtomValue, useSetAtom } from 'jotai'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from '@shadcn/components/ui/card.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import {
  sideListShowCoverAtom,
  sideListShowTagAtom,
  sideListShowStampAtom,
  sideListShowAuthorAtom,
  sideListShowSubtitleAtom,
  sideListStampDetailAtom,
} from '@apps/ArticleViewer/store/useArticleViewerStore'

/** 重置默认值（全 true），与 defaultValues 模式一致——单一出处 */
const SIDE_LIST_DEFAULTS = {
  cover: true,
  tag: true,
  stamp: true,
  author: true,
  subtitle: true,
}

/**
 * Settings「文章列表」卡片：SideList 卡片各元素（封面/标签/时间/作者/副标题）的显示开关。
 * 开关为持久化 atom（pub-editor.sideList*），SideList 的 ArticleItem 直接订阅；
 * 结构对齐书籍设置卡片（head 同款 + CardAction 重置按钮）。
 */
export default function SideListSettings() {
  const showCover = useAtomValue(sideListShowCoverAtom)
  const showTag = useAtomValue(sideListShowTagAtom)
  const showStamp = useAtomValue(sideListShowStampAtom)
  const showAuthor = useAtomValue(sideListShowAuthorAtom)
  const showSubtitle = useAtomValue(sideListShowSubtitleAtom)
  const setShowCover = useSetAtom(sideListShowCoverAtom)
  const setShowTag = useSetAtom(sideListShowTagAtom)
  const setShowStamp = useSetAtom(sideListShowStampAtom)
  const setShowAuthor = useSetAtom(sideListShowAuthorAtom)
  const setShowSubtitle = useSetAtom(sideListShowSubtitleAtom)
  const showStampDetail = useAtomValue(sideListStampDetailAtom)
  const setStampDetail = useSetAtom(sideListStampDetailAtom)

  const rows = [
    { id: 'side-list-show-cover', label: '显示封面', desc: '卡片顶部的封面缩略图（主图 + 次图）', value: showCover, set: setShowCover },
    { id: 'side-list-show-tag', label: '显示标签', desc: 'SVG / 微信 / 教程 等标签徽章', value: showTag, set: setShowTag },
    { id: 'side-list-show-stamp', label: '时间展示', desc: '发布日期与星期；「详细」精确到秒', value: showStamp, set: setShowStamp, button: true, detail: showStampDetail, setDetail: setStampDetail },
    { id: 'side-list-show-author', label: '显示作者', desc: '文章作者一行', value: showAuthor, set: setShowAuthor },
    { id: 'side-list-show-subtitle', label: '显示副标题', desc: '标题下方的一句话摘要（仅「浏览文章」界面）', value: showSubtitle, set: setShowSubtitle },
  ]

  const resetAll = () => {
    setShowCover(SIDE_LIST_DEFAULTS.cover)
    setShowTag(SIDE_LIST_DEFAULTS.tag)
    setShowStamp(SIDE_LIST_DEFAULTS.stamp)
    setShowAuthor(SIDE_LIST_DEFAULTS.author)
    setShowSubtitle(SIDE_LIST_DEFAULTS.subtitle)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">文章列表配置</CardTitle>
        <CardDescription>
          控制「浏览文章」列表卡片的元素显示
        </CardDescription>
        <CardAction>
          <Button
            variant="destructive"
            size="sm"
            onClick={resetAll}
          >
            重置
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {rows.map((row) => (
            <div key={row.id} className="flex items-start justify-between gap-4">
              <Label htmlFor={row.id} className="cursor-pointer leading-snug">
                {row.label}
                <span className="mt-1 block text-[11px] font-normal leading-relaxed text-muted-foreground/70">{row.desc}</span>
              </Label>
              {row.button ? (
                /* 时间展示方式按钮：日期 / 详细（独立 atom sideListStampDetail） */
                <button
                  type="button"
                  onClick={() => row.setDetail(!row.detail)}
                  className="inline-flex h-8 cursor-pointer items-center gap-0.5 rounded-md border border-input bg-muted/50 p-0.5 text-xs"
                >
                  <span className={cn(
                    'rounded px-2 py-1 transition-colors',
                    !row.detail ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground'
                  )}>日期</span>
                  <span className={cn(
                    'rounded px-2 py-1 transition-colors',
                    row.detail ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground'
                  )}>详细</span>
                </button>
              ) : (
                <Switch id={row.id} checked={row.value} onCheckedChange={(v) => row.set(v)} />
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

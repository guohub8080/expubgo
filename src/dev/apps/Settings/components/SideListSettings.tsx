import { useAtomValue, useSetAtom } from 'jotai'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import {
  sideListShowCoverAtom,
  sideListShowTagAtom,
  sideListShowStampAtom,
  sideListShowAuthorAtom,
  sideListShowSubtitleAtom,
} from '@apps/ArticleViewer/store/useArticleViewerStore'

/**
 * Settings「文章列表」卡片：SideList 卡片各元素（封面/标签/时间/作者/副标题）的显示开关。
 * 开关为持久化 atom（pub-editor.sideList*），SideList 的 ArticleItem 直接订阅。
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

  const rows = [
    { id: 'side-list-show-cover', label: '显示封面', desc: '卡片顶部的封面缩略图（主图 + 次图）', value: showCover, set: setShowCover },
    { id: 'side-list-show-tag', label: '显示标签', desc: 'SVG / 微信 / 教程 等标签徽章', value: showTag, set: setShowTag },
    { id: 'side-list-show-stamp', label: '显示具体时间', desc: '发布时间（精确到秒）与星期', value: showStamp, set: setShowStamp },
    { id: 'side-list-show-author', label: '显示作者', desc: '文章作者一行', value: showAuthor, set: setShowAuthor },
    { id: 'side-list-show-subtitle', label: '显示副标题', desc: '标题下方的一句话摘要', value: showSubtitle, set: setShowSubtitle },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>文章列表</CardTitle>
        <CardDescription>左侧文章列表卡片各元素的显示开关</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-2">
            <Label htmlFor={row.id} className="cursor-pointer">
              {row.label}
              <span className="block text-[11px] font-normal text-muted-foreground/70">{row.desc}</span>
            </Label>
            <Switch id={row.id} checked={row.value} onCheckedChange={(v) => row.set(v)} />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

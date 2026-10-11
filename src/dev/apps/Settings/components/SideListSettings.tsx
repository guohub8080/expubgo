import { useAtomValue, useSetAtom } from 'jotai'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from '@shadcn/components/ui/card.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import {
  sideListShowCoverAtom,
  sideListShowTagAtom,
  sideListShowStampAtom,
  sideListShowAuthorAtom,
  sideListShowSubtitleAtom,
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

  const rows = [
    { id: 'side-list-show-cover', label: '显示封面', desc: '卡片顶部的封面缩略图（主图 + 次图）', value: showCover, set: setShowCover },
    { id: 'side-list-show-tag', label: '显示标签', desc: 'SVG / 微信 / 教程 等标签徽章', value: showTag, set: setShowTag },
    { id: 'side-list-show-stamp', label: '显示具体时间', desc: '发布时间（精确到秒）与星期', value: showStamp, set: setShowStamp },
    { id: 'side-list-show-author', label: '显示作者', desc: '文章作者一行', value: showAuthor, set: setShowAuthor },
    { id: 'side-list-show-subtitle', label: '显示副标题', desc: '标题下方的一句话摘要', value: showSubtitle, set: setShowSubtitle },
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
        <CardTitle className="text-xl">文章列表</CardTitle>
        <CardDescription>
          左侧文章列表卡片各元素的显示开关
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
            <div key={row.id} className="flex items-center justify-between gap-2">
              <Label htmlFor={row.id} className="cursor-pointer">
                {row.label}
                <span className="block text-[11px] font-normal text-muted-foreground/70">{row.desc}</span>
              </Label>
              <Switch id={row.id} checked={row.value} onCheckedChange={(v) => row.set(v)} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

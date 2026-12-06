import { useAtomValue, useSetAtom } from 'jotai'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from '@shadcn/components/ui/card.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import {
  isSideListShowCoverAtom,
  isSideListShowTagAtom,
  isSideListShowStampAtom,
  isSideListShowAuthorAtom,
  isSideListShowSubtitleAtom,
  isSideListStampDetailAtom,
} from '@apps/ArticleViewer/store/useArticleViewerStore'

/** 重置默认值（全 true），与 defaultValues 模式一致——单一出处 */
const SIDE_LIST_DEFAULTS = {
  cover: true,
  tag: false,
  stamp: true,
  stampDetail: false,
  author: false,
  subtitle: true,
}

/**
 * Settings「文章列表」卡片：SideList 卡片各元素（封面/标签/时间/作者/副标题）的显示开关。
 * 开关为持久化 atom（pub-editor.sideList*），SideList 的 ArticleItem 直接订阅；
 * 结构对齐书籍设置卡片（head 同款 + CardAction 重置按钮）。
 */
export default function SideListSettings() {
  const isShowCover = useAtomValue(isSideListShowCoverAtom)
  const isShowTag = useAtomValue(isSideListShowTagAtom)
  const isShowStamp = useAtomValue(isSideListShowStampAtom)
  const isShowAuthor = useAtomValue(isSideListShowAuthorAtom)
  const isShowSubtitle = useAtomValue(isSideListShowSubtitleAtom)
  const setIsShowCover = useSetAtom(isSideListShowCoverAtom)
  const setIsShowTag = useSetAtom(isSideListShowTagAtom)
  const setIsShowStamp = useSetAtom(isSideListShowStampAtom)
  const setIsShowAuthor = useSetAtom(isSideListShowAuthorAtom)
  const setIsShowSubtitle = useSetAtom(isSideListShowSubtitleAtom)
  const isShowStampDetail = useAtomValue(isSideListStampDetailAtom)
  const setStampDetail = useSetAtom(isSideListStampDetailAtom)

  const rows = [
    { id: 'side-list-show-cover', label: '显示封面', desc: '文章卡片顶部的封面缩略图', value: isShowCover, set: setIsShowCover },
    { id: 'side-list-show-tag', label: '显示标签', desc: '卡片标题下方的标签徽章', value: isShowTag, set: setIsShowTag },
    { id: 'side-list-show-stamp', label: '显示时间', desc: '文章的发布日期与星期', value: isShowStamp, set: setIsShowStamp },
    ...(isShowStamp ? [{ id: 'side-list-show-stamp-detail', label: '精确到秒', desc: '时间从日期扩展为日期 + 时刻', value: isShowStampDetail, set: setStampDetail }] : []),
    { id: 'side-list-show-author', label: '显示作者', desc: '卡片底部时间上方的作者名', value: isShowAuthor, set: setIsShowAuthor },
    { id: 'side-list-show-subtitle', label: '显示副标题', desc: '标题下方的一句话摘要（仅影响「微信文章预览」页面）', value: isShowSubtitle, set: setIsShowSubtitle },
  ]

  const resetAll = () => {
    setIsShowCover(SIDE_LIST_DEFAULTS.cover)
    setIsShowTag(SIDE_LIST_DEFAULTS.tag)
    setIsShowStamp(SIDE_LIST_DEFAULTS.stamp)
    setIsShowAuthor(SIDE_LIST_DEFAULTS.author)
    setIsShowSubtitle(SIDE_LIST_DEFAULTS.subtitle)
    setStampDetail(SIDE_LIST_DEFAULTS.stampDetail)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">文章列表配置</CardTitle>
        <CardDescription>
          控制「微信文章预览」列表卡片的元素显示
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
        <div className="space-y-4">
          {rows.map((row) => (
            <div key={row.id} className="flex items-start justify-between gap-4">
              <Label htmlFor={row.id} className="cursor-pointer leading-snug">
                {row.label}
                <span className="mt-1 block text-[11px] font-normal leading-relaxed text-muted-foreground/70">{row.desc}</span>
              </Label>
              <Switch id={row.id} checked={row.value} onCheckedChange={(v) => row.set(v)} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

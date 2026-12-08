/** @jsxImportSource react */
/**
 * 右栏：选中草稿的编排与当前篇的编辑。自上而下——
 * 草稿（原叫「本次推送」：篇目按发送顺序排，调序 / 并入草稿 / 加本地文章 / 移出 / 删除，同步 = 重建草稿；篇的信息改了，同步按钮也出在这里——改过的那一篇那一行上，
 * 点一下把这条推送里改过的篇都写回微信；新推送也从这里起步）、
 * 当前篇（标题、作者、摘要、原文链接、封面、留言开关，就地改，只留「放弃这些修改」）、
 * 正文（用本地文章替换正文、复制 HTML）、预览宽度（与文章预览页是同一个设置）、删除草稿（二次确认）。
 * 写进微信这件事界面上一律叫「同步到微信后台」，不叫「保存」（2026-12-08 站长：「这个不应该用保存这个概念，而是用同步到微信后台」）。
 * 写入全部要用户明确点，接口拒绝时把原话显示出来。
 */
import { useState } from 'react'
import { Copy, FileText, Loader2, Monitor, Trash2, X } from 'lucide-react'
import { Card } from '@shadcn/components/ui/card.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils.ts'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { WECHAT_DRAFT_LAYOUT, useWechatDraftStore } from '../../store/useWechatDraftStore'
import { WechatApiErrorCard } from '../WechatApiErrorCard'
import ArticleEditor from './ArticleEditor'
import PushStructure from './PushStructure'
import ReplaceContent from './ReplaceContent'
import { PanelSection } from './shared'
import { copyText, formatBytes } from './panelUtils'

interface I_DraftInfoPanelProps {
  box: T_DraftBox
  mediaId: string | undefined
  /** 正在看第几篇（第一篇为 0） */
  articleIndex: number
  isInDrawer?: boolean
}

export default function DraftInfoPanel({ box, mediaId, articleIndex, isInDrawer = false }: I_DraftInfoPanelProps) {
  const { setMobileInfoPanel } = useWechatDraftStore()
  // 预览宽度与文章预览页是同一个设置：两页的分栏大小始终一致
  const { previewWidth, setPreviewWidth } = useArticleViewerStore()
  const [isShowDeleteConfirm, setIsShowDeleteConfirm] = useState(false)

  const summary = isNil(mediaId) ? undefined : box.draftList.items.find((item) => item.mediaId === mediaId)
  const entry = isNil(mediaId) || box.isNewPush ? undefined : box.draftDetailMap[mediaId]
  const articles = entry !== undefined && entry.status === 'ready' ? entry.detail.articles : []
  // 地址里的篇序号超出范围（草稿刚被改过）时落到最后一篇
  const index = Math.min(articleIndex, Math.max(articles.length - 1, 0))
  const article = articles[index]
  const articleCount = articles.length > 0 ? articles.length : defaultTo(summary?.articles.length, 0)

  /** 正文：字数（按字符）与体积 */
  const content = defaultTo(article?.content, '')
  const contentBytes = new Blob([content]).size

  /** 主体：未选中 / 新推送 / 取数中 / 失败 / 编辑区 */
  const renderBody = () => {
    if (isNil(mediaId)) {
      return <p className="py-6 text-center text-sm text-muted-foreground">未选中草稿</p>
    }
    if (box.isNewPush) {
      return <PushStructure box={box} baseMediaId={null} articleIndex={0} articleCount={0} />
    }
    if (isNil(entry) || entry.status === 'loading') {
      return <p className="flex items-center justify-center gap-1.5 py-6 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> 正在取草稿</p>
    }
    if (entry.status === 'error') {
      return <WechatApiErrorCard failure={entry.failure} onRetry={() => box.retryDetail(mediaId)} />
    }
    if (isNil(article)) {
      return <p className="py-6 text-center text-sm text-muted-foreground">这条草稿里没有篇</p>
    }
    return (
      <>
        <PushStructure box={box} baseMediaId={mediaId} articleIndex={index} articleCount={articleCount} />
        <ArticleEditor box={box} mediaId={mediaId} article={article} index={index} articleCount={articleCount} />

        <PanelSection
          title="正文"
          icon={<FileText className="size-3.5 text-muted-foreground" />}
          status={content.length > 0 ? `${content.length.toLocaleString()} 字符 · ${formatBytes(contentBytes)}` : undefined}
        >
          {article.articleType === 'news' ? (
            <>
              <ReplaceContent box={box} mediaId={mediaId} index={index} />
              {content !== '' && (
                <Button size="sm" variant="outline" className="h-8 w-full gap-1.5 text-xs" onClick={() => void copyText({ value: content, label: '正文 HTML' })}>
                  <Copy className="size-3.5" />
                  复制正文 HTML
                </Button>
              )}
            </>
          ) : (
            <p className="text-xs leading-relaxed text-muted-foreground">图片消息的正文是纯文本，图片按素材存放；本地文章替换只适用于图文。</p>
          )}
        </PanelSection>
      </>
    )
  }

  const isCanDelete = isNotNil(mediaId) && !box.isNewPush && isNotNil(summary)

  return (
    <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none')}>
      <div className="flex h-full flex-col">
        {/* 头部与文章预览页右栏同一套写法：14px 中等字重的标题 + 右侧状态，下面一条分线 */}
        <div className="flex h-11 flex-shrink-0 items-center justify-between gap-2 border-b px-4">
          <Label className="text-sm font-medium">推送与文章</Label>
          <div className="flex items-center gap-1">
            {isNotNil(mediaId) && !box.isNewPush && articleCount > 0 && (
              <span className="rounded-full bg-muted px-1.5 py-px text-[11px] font-medium tabular-nums text-muted-foreground">{index + 1} / {articleCount}</span>
            )}
            {isInDrawer && (
              <Button size="icon" variant="ghost" className="size-7 text-muted-foreground" aria-label="关闭" onClick={() => setMobileInfoPanel(false)}>
                <X className="size-4" />
              </Button>
            )}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {renderBody()}

          <PanelSection title="预览" icon={<Monitor className="size-3.5 text-muted-foreground" />} status={`${previewWidth} px`}>
            <div className="flex items-center gap-3">
              <span className="w-8 shrink-0 text-xs leading-5 text-muted-foreground select-none">宽度</span>
              <Slider
                value={[previewWidth]}
                onValueChange={(value: number[]) => setPreviewWidth(value[0])}
                min={WECHAT_DRAFT_LAYOUT.PREVIEW_MIN_WIDTH}
                max={WECHAT_DRAFT_LAYOUT.PREVIEW_MAX_WIDTH}
                step={10}
                className="flex-1"
                aria-label="预览宽度"
              />
            </div>
          </PanelSection>

          {isCanDelete && (
            <>
              <div className="border-b px-4 py-3">
                <Button size="sm" variant="outline" className="h-8 w-full gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setIsShowDeleteConfirm(true)} disabled={box.isWriting}>
                  <Trash2 className="size-3.5" />
                  删除这条草稿
                </Button>
              </div>
              <AlertDialog open={isShowDeleteConfirm} onOpenChange={setIsShowDeleteConfirm}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>删除这条草稿？</AlertDialogTitle>
                    <AlertDialogDescription>
                      共 {summary.articles.length} 篇，删除后无法恢复（每一篇会先留一份写前快照）。
                      {Object.keys(box.articleEditMap).some((key) => key.startsWith(`${mediaId}:`)) && ' 没同步到微信后台的修改也会一起丢。'}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>取消</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-white hover:bg-destructive/90"
                      onClick={() => void box.deleteDraft({ targetMediaId: mediaId })}
                    >
                      删除
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          )}
        </div>
      </div>
    </Card>
  )
}

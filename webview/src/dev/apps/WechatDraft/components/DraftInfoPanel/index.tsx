/** @jsxImportSource react */
/**
 * 右栏：选中草稿的编排与当前篇的编辑。自上而下——
 * 本次推送（篇目按发送顺序排，调序 / 并入草稿 / 加本地文章，保存 = 重建草稿；新推送也从这里起步）、
 * 当前篇（标题、作者、摘要、原文链接、封面、留言开关，保存 = 整篇更新）、
 * 正文（用本地文章替换正文与封面、复制 HTML）、预览宽度、删除草稿（二次确认）。
 * 写入全部要用户明确点，接口拒绝时把原话显示出来。
 */
import { useState } from 'react'
import { Copy, Loader2, Trash2 } from 'lucide-react'
import { Card } from '@shadcn/components/ui/card.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils.ts'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { WECHAT_DRAFT_LAYOUT, useWechatDraftStore } from '../../store/useWechatDraftStore'
import { WechatApiErrorCard } from '../WechatApiErrorCard'
import ArticleEditor from './ArticleEditor'
import PushStructure from './PushStructure'
import ReplaceContent from './ReplaceContent'
import { Section } from './shared'
import { copyText, formatBytes } from './panelUtils'

interface I_DraftInfoPanelProps {
  box: T_DraftBox
  mediaId: string | undefined
  /** 正在看第几篇（头条为 0） */
  articleIndex: number
  isInDrawer?: boolean
}

export default function DraftInfoPanel({ box, mediaId, articleIndex, isInDrawer = false }: I_DraftInfoPanelProps) {
  const { previewWidth, setPreviewWidth, setMobileInfoPanel } = useWechatDraftStore()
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

        <Section title="正文" extra={<span className="text-[11px] text-muted-foreground">{content.length > 0 ? `${content.length.toLocaleString()} 字符 · ${formatBytes(contentBytes)}` : ''}</span>}>
          {article.articleType === 'news' ? (
            <>
              <ReplaceContent box={box} mediaId={mediaId} article={article} index={index} />
              {content !== '' && (
                <Button size="sm" variant="outline" className="h-7 w-full gap-1.5 text-xs" onClick={() => void copyText({ value: content, label: '正文 HTML' })}>
                  <Copy className="size-3.5" />
                  复制正文 HTML
                </Button>
              )}
            </>
          ) : (
            <p className="text-xs leading-relaxed text-muted-foreground">图片消息的正文是纯文本，图片按素材存放；本地文章替换只适用于图文。</p>
          )}
        </Section>
      </>
    )
  }

  const isCanDelete = isNotNil(mediaId) && !box.isNewPush && isNotNil(summary)

  return (
    <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none')}>
      <div className="flex h-full flex-col">
        <div className="flex flex-shrink-0 items-center justify-between bg-muted/60 px-3 py-2">
          <h2 className="text-base font-semibold">推送与文章</h2>
          {isInDrawer && (
            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setMobileInfoPanel(false)}>关闭</Button>
          )}
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-3">
          {renderBody()}

          <Section title="预览">
            <div className="flex items-center gap-3">
              <span className="w-9 shrink-0 text-xs leading-5 text-muted-foreground select-none">宽度</span>
              <Slider
                value={[previewWidth]}
                onValueChange={(value: number[]) => setPreviewWidth(value[0])}
                min={WECHAT_DRAFT_LAYOUT.PREVIEW_MIN_WIDTH}
                max={WECHAT_DRAFT_LAYOUT.PREVIEW_MAX_WIDTH}
                step={10}
                className="flex-1"
                aria-label="预览宽度"
              />
              <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{previewWidth}</span>
            </div>
          </Section>

          {isCanDelete && (
            <>
              <Button size="sm" variant="outline" className="h-7 w-full gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setIsShowDeleteConfirm(true)} disabled={box.isWriting}>
                <Trash2 className="size-3.5" />
                删除这条草稿
              </Button>
              <AlertDialog open={isShowDeleteConfirm} onOpenChange={setIsShowDeleteConfirm}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>删除这条草稿？</AlertDialogTitle>
                    <AlertDialogDescription>
                      共 {summary.articles.length} 篇，删除后无法恢复（每一篇会先留一份写前快照）。
                      {Object.keys(box.articleEditMap).some((key) => key.startsWith(`${mediaId}:`)) && ' 没保存的修改也会一起丢。'}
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

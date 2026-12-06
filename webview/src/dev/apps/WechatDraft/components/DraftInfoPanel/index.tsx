/** @jsxImportSource react */
/**
 * 右栏：选中草稿的信息与几个只读动作。上半是草稿整体（公众号、篇数、更新时间、素材 id），
 * 中间是正在看的那一篇（标题、作者、摘要、封面与裁剪、临时链接、原文链接），
 * 底部是预览宽度与「复制正文 HTML」。只读不写草稿。
 */
import { Copy, ExternalLink, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card } from '@shadcn/components/ui/card.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import { AvatarView } from '@apps/WechatSettings'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { WECHAT_DRAFT_LAYOUT, useWechatDraftStore } from '../../store/useWechatDraftStore'

const copyText = async (props: { value: string; label: string }) => {
  try {
    await navigator.clipboard.writeText(props.value)
    toast.success(`已复制${props.label}`)
  } catch {
    toast.error('复制失败')
  }
}

/** 信息行：标签 + 值（可多行折行）+ 可选的复制钮 */
function InfoRow({ label, value, copyLabel, isMono = false }: { label: string; value: string; copyLabel?: string; isMono?: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <span className="w-14 shrink-0 text-xs leading-5 text-muted-foreground select-none">{label}</span>
      <span className={cn('min-w-0 flex-1 break-all text-sm leading-5', isMono && 'font-mono text-xs', value === '' && 'text-muted-foreground')}>
        {value === '' ? '—' : value}
      </span>
      {copyLabel !== undefined && value !== '' && (
        <button
          type="button"
          onClick={() => void copyText({ value, label: copyLabel })}
          aria-label={`复制${copyLabel}`}
          title="复制"
          className="shrink-0 rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Copy className="size-3.5" />
        </button>
      )}
    </div>
  )
}

/** 裁剪坐标：官方给的是字符串（会出现 1e-06 这类计数法），显示时收成最多三位小数 */
function formatCropNumber(value: string): string {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? String(Math.round(parsed * 1000) / 1000) : value
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-xs font-medium text-muted-foreground select-none">{title}</h3>
      {children}
    </section>
  )
}

export default function DraftInfoPanel({ box, mediaId, isInDrawer = false }: { box: T_DraftBox; mediaId: string | undefined; isInDrawer?: boolean }) {
  const { previewWidth, setPreviewWidth, viewedArticleIndex, setMobileInfoPanel } = useWechatDraftStore()
  const summary = isNil(mediaId) ? undefined : box.draftList.items.find((item) => item.mediaId === mediaId)
  const entry = isNil(mediaId) ? undefined : box.draftDetailMap[mediaId]
  const articles = entry !== undefined && entry.status === 'ready' ? entry.detail.articles : []
  const article = defaultTo(articles[viewedArticleIndex], articles[0])
  // 没写裁剪的档位四个坐标全是 0，不展示
  const crops = defaultTo(article?.crops, []).filter((crop) => [crop.x1, crop.y1, crop.x2, crop.y2].some((value) => value !== '0'))

  const renderBody = () => {
    if (isNil(mediaId) || isNil(summary)) {
      return <p className="py-6 text-center text-sm text-muted-foreground">未选中草稿</p>
    }
    return (
      <>
        <Section title="草稿">
          {box.activeAccount !== undefined && (
            <div className="flex items-center gap-2">
              <AvatarView url={defaultTo(box.activeAccount.avatarUrl, '')} className="size-6 rounded-md" />
              <span className="min-w-0 flex-1 truncate text-sm leading-5">{box.activeAccount.name}</span>
            </div>
          )}
          <InfoRow label="篇数" value={String(summary.articles.length)} />
          <InfoRow label="更新时间" value={summary.updateTime > 0 ? getDayjs(summary.updateTime * 1000).format('YYYY-MM-DD HH:mm:ss') : ''} />
          <InfoRow label="素材 id" value={summary.mediaId} copyLabel="素材 id" isMono />
        </Section>

        <Section title={articles.length > 1 ? `第 ${viewedArticleIndex + 1} 篇` : '文章'}>
          {entry !== undefined && entry.status === 'loading' && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> 正在取正文</p>
          )}
          {isNotNil(article) && (
            <>
              <InfoRow label="标题" value={article.title === '' ? '（未命名）' : article.title} copyLabel="标题" />
              <InfoRow label="作者" value={article.author} />
              <InfoRow label="摘要" value={article.digest} copyLabel="摘要" />
              <InfoRow label="类型" value={article.articleType === 'newspic' ? '图片消息' : '图文消息'} />
              {article.thumbUrl !== '' && (
                <div className="flex items-start gap-2">
                  <span className="w-14 shrink-0 text-xs leading-5 text-muted-foreground select-none">封面</span>
                  <div className="w-28 shrink-0 overflow-hidden rounded-md bg-black/5">
                    <img src={article.thumbUrl} alt="" className="block h-auto w-full" referrerPolicy="no-referrer" draggable={false} />
                  </div>
                </div>
              )}
              {crops.length > 0 && (
                <div className="flex items-start gap-2">
                  <span className="w-14 shrink-0 text-xs leading-4 text-muted-foreground select-none">裁剪</span>
                  <div className="min-w-0 flex-1 space-y-1 font-mono text-[11px] leading-4 text-muted-foreground">
                    {crops.map((crop) => (
                      <div key={crop.ratio} className="flex gap-2">
                        <span className="w-12 shrink-0">{crop.ratio.replace('_', ':')}</span>
                        <span className="min-w-0 flex-1">({formatCropNumber(crop.x1)}, {formatCropNumber(crop.y1)}) → ({formatCropNumber(crop.x2)}, {formatCropNumber(crop.y2)})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {article.tempUrl !== '' && (
                <a href={article.tempUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs hover:underline" style={{ marginLeft: 64 }}>
                  <ExternalLink className="size-3" />打开草稿临时链接
                </a>
              )}
              {article.contentSourceUrl !== '' && (
                <InfoRow label="原文链接" value={article.contentSourceUrl} copyLabel="原文链接" isMono />
              )}
            </>
          )}
        </Section>

        <Section title="预览">
          <div className="flex items-center gap-3">
            <span className="w-14 shrink-0 text-xs leading-5 text-muted-foreground select-none">宽度</span>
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
          {isNotNil(article) && article.articleType === 'news' && article.content !== '' && (
            <Button size="sm" variant="outline" className="h-7 w-full gap-1.5 text-xs" onClick={() => void copyText({ value: article.content, label: '正文 HTML' })}>
              <Copy className="size-3.5" />
              复制正文 HTML
            </Button>
          )}
        </Section>
      </>
    )
  }

  return (
    <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none')}>
      <div className="flex h-full flex-col">
        <div className="flex flex-shrink-0 items-center justify-between bg-muted/60 px-3 py-2">
          <h2 className="text-base font-semibold">草稿信息</h2>
          {isInDrawer && (
            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setMobileInfoPanel(false)}>关闭</Button>
          )}
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">{renderBody()}</div>
      </div>
    </Card>
  )
}

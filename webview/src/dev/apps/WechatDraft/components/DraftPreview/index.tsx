/** @jsxImportSource react */
/**
 * 中栏：草稿正文预览，版式照公众号文章页（标题 → 公众号与更新时间 → 正文 → 阅读原文）。
 * 正文是公众号编辑器产出的富文本，原样写入；显示时只做两件事——把懒加载图片的 data-src 挪到 src、
 * 摘掉脚本类标签（远程内容进页面的底线）。这里只看不写草稿，不走「复制纯度」那条通道。
 * 多图文草稿：正在看的一篇在上，其余篇目列在文末，点了切换。
 * 图片消息：正文是纯文本，图片按素材 id 经官方素材接口取回显示。
 */
import { useEffect, useRef } from 'react'
import { ChevronRight, Link2 } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_DraftArticle } from '@dev/wechatApi'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { useWechatDraftStore } from '../../store/useWechatDraftStore'
import { WechatApiErrorCard } from '../WechatApiErrorCard'
import { DraftThumb } from '../DraftList'
import PicMessageImages from './PicMessageImages'

interface I_DraftPreviewProps {
  box: T_DraftBox
  mediaId: string | undefined
  navigationHeight: number
}

/** 公众号文章页的用色与字体：正文 #333、辅助信息 #595959、链接 #576b95，字体跟随系统 */
const ARTICLE_TEXT_COLOR = '#333333'
const ARTICLE_META_COLOR = '#595959'
const ARTICLE_LINK_COLOR = '#576b95'
const ARTICLE_FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'

/** 加载中的占位：标题条 + 若干行正文条 */
function ArticleSkeleton() {
  return (
    <div className="px-4 pt-6">
      <div className="h-6 w-4/5 animate-pulse rounded bg-muted" />
      <div className="mt-3 h-3 w-2/5 animate-pulse rounded bg-muted" />
      <div className="mt-6 h-40 animate-pulse rounded bg-muted" />
      <div className="mt-4 space-y-3 pb-6">
        {[0, 1, 2, 3].map((index) => <div key={index} className="h-3.5 animate-pulse rounded bg-muted" style={{ width: `${100 - index * 6}%` }} />)}
      </div>
    </div>
  )
}

export default function DraftPreview({ box, mediaId, navigationHeight }: I_DraftPreviewProps) {
  const { previewWidth, viewedArticleIndex, setViewedArticleIndex } = useWechatDraftStore()
  const entry = isNil(mediaId) ? undefined : box.draftDetailMap[mediaId]
  const summary = isNil(mediaId) ? undefined : box.draftList.items.find((item) => item.mediaId === mediaId)
  const articles = entry !== undefined && entry.status === 'ready' ? entry.detail.articles : []
  const article = defaultTo(articles[viewedArticleIndex], articles[0])
  const content = defaultTo(article?.content, '')
  const contentRef = useRef<HTMLDivElement>(null)

  // 换了一篇草稿：回到首篇，页面滚回顶（首次挂载除外——保留浏览器自己的滚动恢复）
  const lastMediaIdRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (lastMediaIdRef.current === mediaId) return
    const isFirstMount = lastMediaIdRef.current === undefined
    lastMediaIdRef.current = mediaId
    setViewedArticleIndex(0)
    if (!isFirstMount) window.scrollTo({ top: 0 })
  }, [mediaId, setViewedArticleIndex])

  // 正文写入后：摘掉脚本类标签，懒加载图片转正
  useEffect(() => {
    const root = contentRef.current
    if (isNil(root)) return
    root.querySelectorAll('script, iframe, object, embed').forEach((node) => node.remove())
    root.querySelectorAll('img[data-src]').forEach((img) => {
      const src = img.getAttribute('data-src')
      if (isNotNil(src) && img.getAttribute('src') === null) img.setAttribute('src', src)
    })
  }, [content])

  /** 中栏主体：未选中 / 加载中 / 失败 / 正文 */
  const renderBody = () => {
    if (isNil(mediaId)) {
      return (
        <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
          <p className="text-sm text-muted-foreground">{box.accounts.length === 0 ? '添加公众号账号后即可查看草稿' : '在左侧选择一篇草稿'}</p>
        </div>
      )
    }
    if (isNil(entry) || entry.status === 'loading') return <ArticleSkeleton />
    if (entry.status === 'error') {
      return <div className="p-4"><WechatApiErrorCard failure={entry.failure} onRetry={() => box.retryDetail(mediaId)} /></div>
    }
    if (isNil(article) || content === '') {
      return <p className="px-6 py-16 text-center text-sm text-muted-foreground">这篇草稿没有正文</p>
    }
    const isPicMessage = article.articleType === 'newspic'
    return (
      <article style={{ fontFamily: ARTICLE_FONT_FAMILY }}>
        <h1 className="px-4 pt-6 text-[22px] font-semibold leading-snug" style={{ color: ARTICLE_TEXT_COLOR }}>
          {article.title === '' ? '未命名草稿' : article.title}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 px-4 text-xs" style={{ color: ARTICLE_META_COLOR }}>
          {isNotNil(box.activeAccount) && <span>{box.activeAccount.name}</span>}
          {isNotNil(summary) && summary.updateTime > 0 && <span>更新于 {getDayjs(summary.updateTime * 1000).format('YYYY-MM-DD HH:mm')}</span>}
          <span className="rounded-full bg-black/5 px-1.5 py-px text-[10px]">草稿</span>
        </div>

        {isPicMessage ? (
          <div className="mt-5 px-4 pb-6 text-[16px] leading-[1.75]" style={{ color: ARTICLE_TEXT_COLOR }}>
            <PicMessageImages box={box} imageMediaIds={article.imageMediaIds} fallbackUrl={article.thumbUrl} />
            <div className="whitespace-pre-wrap">{article.content.trim()}</div>
          </div>
        ) : (
          <div
            ref={contentRef}
            className="mt-5 px-4 pb-6 text-[16px] leading-[1.75] [&_img]:h-auto [&_img]:max-w-full"
            style={{ color: ARTICLE_TEXT_COLOR }}
            dangerouslySetInnerHTML={{ __html: content }}
          />
        )}

        {article.contentSourceUrl !== '' && (
          <a
            href={article.contentSourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mx-4 mb-5 inline-flex items-center gap-0.5 text-sm hover:underline"
            style={{ color: ARTICLE_LINK_COLOR }}
          >
            <Link2 className="size-3.5" />
            阅读原文
          </a>
        )}

        {articles.length > 1 && (
          <div className="border-t" style={{ borderColor: '#ebebeb' }}>
            {articles.map((other: I_DraftArticle, index: number) => {
              if (index === viewedArticleIndex) return null
              return (
                <button
                  key={`${index}-${other.thumbMediaId}`}
                  type="button"
                  onClick={() => { setViewedArticleIndex(index); window.scrollTo({ top: 0 }) }}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-black/5"
                >
                  <DraftThumb url={other.thumbUrl} isSelected={false} size={40} />
                  <span className="min-w-0 flex-1 truncate text-sm" style={{ color: ARTICLE_TEXT_COLOR }}>{other.title === '' ? '未命名' : other.title}</span>
                  <ChevronRight className="size-4 shrink-0" style={{ color: '#c0c0c0' }} />
                </button>
              )
            })}
          </div>
        )}
      </article>
    )
  }

  return (
    <div className="h-auto flex flex-col items-center" style={{ marginBottom: 50 }}>
      <div
        className="relative flex flex-col bg-white"
        style={{
          width: `${previewWidth}px`,
          maxWidth: '100%',
          minHeight: `calc(100vh - ${navigationHeight + 60}px)`,
          boxShadow: '0 1px 3px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.05)',
        }}
      >
        {renderBody()}
      </div>
    </div>
  )
}

/** @jsxImportSource react */
/**
 * 中栏：只渲染草稿正文本身，别的什么都不画。
 * 画布与文章预览页是同一套：宽度、内边距、画布颜色读那一页的预览设置，里面直接是正文的 HTML——
 * 不加自己的内外边距和字号行高；标题、公众号名、更新时间、阅读原文、其余篇目都不在这里出（换篇在左栏的卡片上点）。
 * 正文是公众号编辑器产出的富文本，原样写入；写入后只做两件事——把懒加载图片的 data-src 挪到 src、
 * 摘掉脚本类标签（远程内容进页面的底线）。这里只看不写草稿，不走「复制纯度」那条通道。
 * 图片消息：正文是纯文本，图片按素材 id 经官方素材接口取回显示。
 * 「新推送」：草稿还没建出来，这里只给一句指引，编排全在右栏。
 */
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { WechatApiErrorCard } from '../WechatApiErrorCard'
import PicMessageImages from './PicMessageImages'

interface I_DraftPreviewProps {
  box: T_DraftBox
  mediaId: string | undefined
  /** 正在看第几篇（第一篇为 0） */
  articleIndex: number
}

/** 加载中的占位：若干行正文条 */
function ArticleSkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
        <div key={index} className="h-3.5 animate-pulse rounded bg-muted" style={{ width: `${100 - (index % 4) * 6}%` }} />
      ))}
    </div>
  )
}

/** 没有正文可画时的占位：居中的说明（占位高度与文章预览页的占位一致） */
function Placeholder({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[400px] flex-col items-center justify-center gap-1 px-4 py-10 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}

export default function DraftPreview({ box, mediaId, articleIndex }: I_DraftPreviewProps) {
  const { previewWidth, previewPadding, previewBackgroundColor } = useArticleViewerStore()
  const entry = isNil(mediaId) || box.isNewPush ? undefined : box.draftDetailMap[mediaId]
  const articles = entry !== undefined && entry.status === 'ready' ? entry.detail.articles : []
  const article = defaultTo(articles[articleIndex], articles[0])
  const content = defaultTo(article?.content, '')
  const contentRef = useRef<HTMLDivElement>(null)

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

  /** 画布里的内容：未选中 / 新推送 / 加载中 / 失败 / 正文 */
  const renderBody = () => {
    if (box.isNewPush) {
      return (
        <Placeholder>
          <p>新推送还没创建</p>
          <p className="text-xs">在右侧添加篇目，点了「创建草稿」才会写进草稿箱</p>
        </Placeholder>
      )
    }
    if (isNil(mediaId)) {
      return <Placeholder><p>{box.accounts.length === 0 ? '添加公众号账号后即可查看草稿' : '在左侧选择一篇草稿'}</p></Placeholder>
    }
    if (isNil(entry) || entry.status === 'loading') return <ArticleSkeleton />
    if (entry.status === 'error') {
      return <WechatApiErrorCard failure={entry.failure} onRetry={() => box.retryDetail(mediaId)} />
    }
    if (isNil(article) || content === '') {
      return <Placeholder><p>这篇草稿没有正文</p></Placeholder>
    }
    const isPicMessage = article.articleType === 'newspic'
    return (
      <article style={{ width: '100%', boxSizing: 'border-box', overflowWrap: 'break-word' }}>
        {isPicMessage ? (
          <>
            <PicMessageImages box={box} imageMediaIds={article.imageMediaIds} fallbackUrl={article.thumbUrl} />
            <div className="whitespace-pre-wrap">{article.content.trim()}</div>
          </>
        ) : (
          <div
            ref={contentRef}
            className="[&_img]:h-auto [&_img]:max-w-full"
            dangerouslySetInnerHTML={{ __html: content }}
          />
        )}
      </article>
    )
  }

  return (
    <div className="h-auto pb-0 flex flex-col items-center" style={{ marginBottom: 50 }}>
      {/* 画布：与文章预览页同一套写法，宽度与画布颜色读那一页的预览设置 */}
      <div
        className="relative flex flex-col"
        style={{
          width: `${previewWidth}px`,
          maxWidth: '100%',
          backgroundColor: previewBackgroundColor,
          transition: 'background-color 0.3s ease-in-out, width 0.2s ease-out',
          boxShadow: previewBackgroundColor !== 'transparent'
            ? '0 1px 3px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.05)'
            : 'none',
        }}
      >
        {/* 内边距是文章预览页的那个设置，这里不另加 */}
        <div className="relative" style={{ padding: previewPadding, transition: 'padding 0.2s ease-out' }}>
          {renderBody()}
        </div>
      </div>
    </div>
  )
}

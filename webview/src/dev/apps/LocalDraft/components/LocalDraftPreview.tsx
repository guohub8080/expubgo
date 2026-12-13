/**
 * 本地草稿箱中栏：与文章预览页 / 微信云端草稿箱共用同一套画布宽度、内边距与背景色，
 * 原样渲染当前条目的静态 HTML 正文（写入后剥离脚本类标签并将 data-src 图片转正）。
 */
import { useEffect, useRef } from 'react'
import { FileCode2, Plus } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import type { I_LocalDraftItem } from '../store/useLocalDraftStore'

interface I_LocalDraftPreviewProps {
  item: I_LocalDraftItem | undefined
  isHasAnyItems: boolean
  onCreate: () => void
}

export default function LocalDraftPreview({
  item,
  isHasAnyItems,
  onCreate,
}: I_LocalDraftPreviewProps) {
  const { previewWidth, previewPadding, previewBackgroundColor } = useArticleViewerStore()
  const contentRef = useRef<HTMLDivElement>(null)
  const html = isNotNil(item) ? item.html : ''

  useEffect(() => {
    const root = contentRef.current
    if (isNil(root)) return
    root.querySelectorAll('script, iframe, object, embed').forEach((node) => node.remove())
    root.querySelectorAll('img[data-src]').forEach((img) => {
      const src = img.getAttribute('data-src')
      if (isNotNil(src) && isNil(img.getAttribute('src'))) img.setAttribute('src', src)
    })
  }, [html])

  const renderContent = () => {
    if (isNil(item)) {
      return (
        <div className="flex min-h-[420px] flex-col items-center justify-center gap-2 px-4 py-10 text-center text-sm text-muted-foreground">
          <FileCode2 className="size-10 text-muted-foreground/35" />
          <p>{isHasAnyItems ? '在左侧选择一条本地草稿' : '还没有本地草稿条目'}</p>
          <p className="text-xs text-muted-foreground/80">
            按条目管理静态 HTML，不区分单图文或多图文推送
          </p>
          {!isHasAnyItems && (
            <Button type="button" size="sm" variant="outline" className="mt-2 gap-1" onClick={onCreate}>
              <Plus className="size-3.5" />
              <span>新建第一条本地草稿</span>
            </Button>
          )}
        </div>
      )
    }
    if (html.trim() === '') {
      return (
        <div className="flex min-h-[420px] flex-col items-center justify-center gap-1.5 px-4 py-10 text-center text-sm text-muted-foreground">
          <p className="font-medium text-foreground/80">{item.title}</p>
          <p className="text-xs">这条草稿还是空的，在右侧粘贴静态 HTML 或导入 .html 文件即可实时预览</p>
        </div>
      )
    }
    return (
      <article style={{ width: '100%', boxSizing: 'border-box', overflowWrap: 'break-word' }}>
        <div ref={contentRef} dangerouslySetInnerHTML={{ __html: html }} />
      </article>
    )
  }

  return (
    <div className="flex w-full justify-center py-[15px]">
      <div
        className="w-full rounded-xl border border-border shadow-sm transition-all"
        style={{
          maxWidth: `${previewWidth}px`,
          padding: `${previewPadding}px`,
          backgroundColor: previewBackgroundColor,
        }}
      >
        {renderContent()}
      </div>
    </div>
  )
}

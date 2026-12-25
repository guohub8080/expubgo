/** @jsxImportSource react */
/**
 * 本地草稿箱中栏（预览态）：编译渲染当前条目的静态 HTML。
 * 保持顶齐无圆角纸页、柔和阴影、动态虚线边框、共享宽/边距/画布色、图片弹出模拟与 SVG 触摸/冻结时钟，
 * 空态统一走 coss 原生 Empty 组件。
 */
import { useMemo } from 'react'
import { Code2, FileCode2, Plus, Sparkles } from 'lucide-react'
import { isFunction, isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@shadcn/components/ui/empty.tsx'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { resolveDraftHtml, type I_LocalDraftItem } from '../store/useLocalDraftStore'

interface I_LocalDraftPreviewProps {
  item: I_LocalDraftItem | undefined
  onCreateBlank: () => void
  onCreateSample: () => void
  onSwitchToDraft: () => void
}

/** 预览安全清洗：仅移除脚本/嵌套帧与 on* 事件属性，并将微信 img[data-src] 转正；其余 HTML/SVG/!important 原样保留 */
function sanitizePreviewHtml(rawHtml: string): string {
  const trimmed = rawHtml.trim()
  if (trimmed === '') return ''
  if (!isFunction(globalThis.DOMParser)) return rawHtml
  if (!/(<script|<iframe|<object|<embed|\bon[a-z]+\s*=|data-src\s*=)/i.test(rawHtml)) {
    return rawHtml
  }
  const doc = new globalThis.DOMParser().parseFromString(rawHtml, 'text/html')
  doc.body.querySelectorAll('script, iframe, object, embed').forEach((node) => node.remove())
  doc.body.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.toLowerCase().startsWith('on')) el.removeAttribute(attr.name)
    }
  })
  doc.body.querySelectorAll('img[data-src]').forEach((img) => {
    const src = img.getAttribute('data-src')
    if (isNotNil(src) && isNil(img.getAttribute('src'))) img.setAttribute('src', src)
  })
  return doc.body.innerHTML
}

export default function LocalDraftPreview({
  item,
  onCreateBlank,
  onCreateSample,
  onSwitchToDraft,
}: I_LocalDraftPreviewProps) {
  const {
    previewWidth,
    previewPadding,
    previewBorderColor,
    previewBackgroundColor,
    previewContentRef,
    previewRefreshNonce,
  } = useArticleViewerStore()

  const rawHtml = resolveDraftHtml(item)
  const renderedHtml = useMemo(() => sanitizePreviewHtml(rawHtml), [rawHtml])

  return (
    <div className="flex h-auto flex-col items-center pb-0" style={{ marginBottom: 50 }}>
      <div
        className="relative flex flex-col"
        style={{
          width: `${previewWidth}px`,
          maxWidth: '100%',
          backgroundColor: previewBackgroundColor,
          transition: 'background-color 0.3s ease-in-out, width 0.2s ease-out',
          boxShadow:
            previewBackgroundColor !== 'transparent'
              ? '0 1px 3px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.05)'
              : 'none',
        }}
      >
        <div
          className="relative"
          style={{
            padding: previewPadding,
            transition: 'padding 0.2s ease-out',
          }}
        >
          {/* 动态虚线内容边框 */}
          {previewBorderColor !== 'transparent' && (
            <svg
              style={{
                position: 'absolute',
                top: previewPadding,
                left: previewPadding,
                width: `calc(100% - ${previewPadding * 2}px)`,
                height: `calc(100% - ${previewPadding * 2}px)`,
                pointerEvents: 'none',
                overflow: 'hidden',
              }}
            >
              <rect
                x="1"
                y="1"
                width="calc(100% - 2px)"
                height="calc(100% - 2px)"
                fill="none"
                stroke={previewBorderColor}
                strokeWidth="2"
                strokeDasharray="8 4"
                style={{
                  animation: 'border-dash-flow 120s linear infinite',
                  transition: 'stroke 0.3s ease-in-out',
                }}
              />
            </svg>
          )}

          {isNil(item) ? (
            <div className="flex min-h-[420px] items-center justify-center p-6">
              <Empty className="max-w-md border-border/70 bg-transparent">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <FileCode2 />
                  </EmptyMedia>
                  <EmptyTitle>本地微信公众号草稿（HTML）</EmptyTitle>
                  <EmptyDescription>
                    按单条静态 HTML 管理，在「草稿」Tab 编写代码、切到「预览」Tab 查看渲染效果。
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyActions>
                  <Button type="button" size="sm" onClick={onCreateSample}>
                    <Sparkles className="size-3.5" />
                    新建 HTML 示例
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={onCreateBlank}>
                    <Plus className="size-3.5" />
                    新建空白草稿
                  </Button>
                </EmptyActions>
              </Empty>
            </div>
          ) : renderedHtml === '' ? (
            <div className="flex min-h-[420px] items-center justify-center p-6">
              <Empty className="max-w-md border-border/70 bg-transparent">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Code2 />
                  </EmptyMedia>
                  <EmptyTitle>
                    {item.title.trim() !== '' ? item.title : '未命名本地草稿'}
                  </EmptyTitle>
                  <EmptyDescription>
                    这条草稿还没有 HTML 内容，切回「草稿」用 Monaco 编辑器编写后即可在此预览。
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyActions>
                  <Button type="button" size="sm" variant="outline" onClick={onSwitchToDraft}>
                    <Code2 className="size-3.5" />
                    回到草稿编辑器
                  </Button>
                </EmptyActions>
              </Empty>
            </div>
          ) : (
            <article
              key={`local-${item.id}-${previewRefreshNonce}`}
              ref={previewContentRef}
              className="prose prose-slate dark:prose-invert max-w-none"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                overflowWrap: 'break-word',
              }}
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          )}
        </div>
      </div>
    </div>
  )
}

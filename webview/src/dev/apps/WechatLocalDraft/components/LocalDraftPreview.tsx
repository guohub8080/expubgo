/** @jsxImportSource react */
/**
 * 本地草稿箱中栏画布：100% 沿用原 ArticleViewer PreviewArea 的视觉规范
 * （顶齐无圆角纸页、柔和阴影、动态虚线边框、共享宽/边距/画布色、图片弹出与 SVG 触摸桥接），
 * 并支持在「画布点选模式」下直接点击页面中的元素反选对应的 JSON 节点进行属性调整。
 */
import { useMemo, type MouseEvent } from 'react'
import { FileCode2, Plus, Sparkles } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import {
  compileDraftNodesToEditorHtml,
  compileDraftNodesToHtml,
  type T_DraftTreeNode,
} from '../model/nodeTree'
import { ensureDraftNodes, type I_LocalDraftItem } from '../store/useLocalDraftStore'

interface I_LocalDraftPreviewProps {
  item: I_LocalDraftItem | undefined
  selectedNodeId: string | null
  isVisualSelect: boolean
  onSelectNode: (nodeId: string | null) => void
  onCreateBlank: () => void
  onCreateSample: () => void
  onInsertQuickSection: () => void
}

export default function LocalDraftPreview({
  item,
  selectedNodeId,
  isVisualSelect,
  onSelectNode,
  onCreateBlank,
  onCreateSample,
  onInsertQuickSection,
}: I_LocalDraftPreviewProps) {
  const {
    previewWidth,
    previewPadding,
    previewBorderColor,
    previewBackgroundColor,
    previewContentRef,
    previewRefreshNonce,
    isImgPopSim,
    isSvgMouseBridge,
  } = useArticleViewerStore()

  const nodes: T_DraftTreeNode[] = ensureDraftNodes(item)
  // 当图片弹出模拟或 SVG 触摸模拟开启时，自动让出点击事件，画布退回纯成品 DOM
  const isInteractiveCanvas = isVisualSelect && !isImgPopSim && !isSvgMouseBridge

  const renderedHtml = useMemo(() => {
    if (nodes.length === 0) return ''
    return isInteractiveCanvas
      ? compileDraftNodesToEditorHtml(nodes)
      : compileDraftNodesToHtml(nodes)
  }, [nodes, isInteractiveCanvas])

  const handleCanvasClick = (event: MouseEvent<HTMLElement>) => {
    if (!isInteractiveCanvas) return
    const target = event.target as HTMLElement | null
    if (isNil(target)) return
    const matched = target.closest('[data-expub-node-id]')
    if (isNotNil(matched)) {
      const nodeId = matched.getAttribute('data-expub-node-id')
      if (isNotNil(nodeId) && nodeId !== '') {
        event.stopPropagation()
        onSelectNode(nodeId)
        return
      }
    }
    onSelectNode(null)
  }

  return (
    <div className="h-auto pb-0 flex flex-col items-center" style={{ marginBottom: 50 }}>
      {/* 仅编辑点选态下为选中节点画柔和外描边，绝不写入任何持久化 HTML */}
      {isInteractiveCanvas && isNotNil(selectedNodeId) && (
        <style>{`
          .expub-local-draft-canvas [data-expub-node-id="${selectedNodeId}"] {
            outline: 2px solid #2563eb !important;
            outline-offset: 1px !important;
          }
          .expub-local-draft-canvas [data-expub-node-id]:hover {
            outline: 1px dashed rgba(37, 99, 235, 0.55);
            outline-offset: 1px;
          }
        `}</style>
      )}
      {isInteractiveCanvas && isNil(selectedNodeId) && (
        <style>{`
          .expub-local-draft-canvas [data-expub-node-id]:hover {
            outline: 1px dashed rgba(37, 99, 235, 0.5);
            outline-offset: 1px;
          }
        `}</style>
      )}

      {/* 画布容器：与 ArticleViewer PreviewArea 完全同源 */}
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
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-2.5 px-4 py-12 text-center">
              <FileCode2 className="size-10 text-muted-foreground/35" />
              <p className="text-sm font-medium text-foreground/85">本地草稿箱（纯本地 JSON 节点树）</p>
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                按单条静态 HTML 管理，支持拖拽节点、鼠标勾选 Flex 布局与 !important 规则，无需服务器或本地 dev
              </p>
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                <Button type="button" size="sm" className="gap-1.5" onClick={onCreateSample}>
                  <Sparkles className="size-3.5" />
                  新建 Flex 排版示例
                </Button>
                <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={onCreateBlank}>
                  <Plus className="size-3.5" />
                  新建空白草稿
                </Button>
              </div>
            </div>
          ) : renderedHtml === '' ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <p className="text-sm font-medium text-foreground/85">
                {item.title.trim() !== '' ? item.title : '未命名本地草稿'}
              </p>
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                这篇草稿还没有任何节点。点下方插入第一个 Flex 居中 <code className="rounded bg-muted px-1">section</code>，或切到左侧「节点大纲」继续拖拽搭建
              </p>
              <Button type="button" size="sm" variant="outline" className="mt-2 gap-1.5" onClick={onInsertQuickSection}>
                <Plus className="size-3.5" />
                插入 Flex 居中 section
              </Button>
            </div>
          ) : (
            <article
              key={`local-${item.id}-${previewRefreshNonce}`}
              ref={previewContentRef}
              onClick={handleCanvasClick}
              className={`prose prose-slate dark:prose-invert max-w-none ${isInteractiveCanvas ? 'expub-local-draft-canvas cursor-pointer' : ''}`}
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

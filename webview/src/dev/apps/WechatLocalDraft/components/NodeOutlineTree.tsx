/** @jsxImportSource react */
/**
 * 本地草稿箱左栏 →「节点大纲」模式：静态 JSON 节点树的可视化拖拽编排面板。
 *
 * - 支持直接插入微信公众号常用安全节点（section / Flex 居中 / 圆角卡片 / p / h2 / span / img / hr / svg）；
 * - 支持原生 HTML5 拖拽排序与拖入容器嵌套（上沿插入前 / 中段拖入子级 / 下沿插入后）；
 * - 节点行直接展示 flex 布局标记与 !important 数量标记，点击即在右侧属性面板精调。
 */
import { useState, type DragEvent } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, GripVertical, Layers, Plus, Trash2, Type } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils'
import {
  NODE_PRESET_PALETTE,
  appendChildNode,
  createPresetNode,
  duplicateNodeById,
  findNodeById,
  getStyleEntry,
  isVoidTag,
  moveNode,
  nudgeNodeSibling,
  removeNodeById,
  summarizeDraftNode,
  type T_DraftTreeNode,
  type T_DropPosition,
  type T_PresetNodeKind,
} from '../model/nodeTree'

interface I_NodeOutlineTreeProps {
  nodes: T_DraftTreeNode[]
  selectedNodeId: string | null
  onSelectNode: (id: string | null) => void
  onChangeNodes: (updater: (prev: T_DraftTreeNode[]) => T_DraftTreeNode[]) => void
}

interface I_DropIndicator {
  targetId: string
  position: T_DropPosition
}

export default function NodeOutlineTree({
  nodes,
  selectedNodeId,
  onSelectNode,
  onChangeNodes,
}: I_NodeOutlineTreeProps) {
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({})
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropIndicator, setDropIndicator] = useState<I_DropIndicator | null>(null)
  const [isShowPalette, setIsShowPalette] = useState(true)

  const selectedNode = isNotNil(selectedNodeId) ? findNodeById(nodes, selectedNodeId) : void 0
  const isSelectedContainer =
    isNotNil(selectedNode) && selectedNode.kind === 'element' && !isVoidTag(selectedNode.tag)

  const handleInsertPreset = (kind: T_PresetNodeKind) => {
    const created = createPresetNode(kind)
    const parentId = isSelectedContainer && isNotNil(selectedNodeId) ? selectedNodeId : null
    onChangeNodes((prev) => appendChildNode(prev, parentId, created))
    if (isNotNil(parentId)) {
      setCollapsedIds((prev) => ({ ...prev, [parentId]: false }))
    }
    onSelectNode(created.id)
  }

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: prev[id] !== true }))
  }

  const handleDragStart = (event: DragEvent<HTMLDivElement>, id: string) => {
    setDraggingId(id)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>, node: T_DraftTreeNode) => {
    event.preventDefault()
    if (isNil(draggingId) || draggingId === node.id) return
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5
    const canNest = node.kind === 'element' && !isVoidTag(node.tag)
    let position: T_DropPosition
    if (canNest) {
      position = ratio < 0.28 ? 'before' : ratio > 0.72 ? 'after' : 'inside'
    } else {
      position = ratio < 0.5 ? 'before' : 'after'
    }
    if (isNil(dropIndicator) || dropIndicator.targetId !== node.id || dropIndicator.position !== position) {
      setDropIndicator({ targetId: node.id, position })
    }
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (isNotNil(draggingId) && isNotNil(dropIndicator)) {
      const src = draggingId
      const target = dropIndicator.targetId
      const pos = dropIndicator.position
      onChangeNodes((prev) => moveNode(prev, src, target, pos))
      if (pos === 'inside') {
        setCollapsedIds((prev) => ({ ...prev, [target]: false }))
      }
    }
    setDraggingId(null)
    setDropIndicator(null)
  }

  const handleDragEnd = () => {
    setDraggingId(null)
    setDropIndicator(null)
  }

  const renderNode = (node: T_DraftTreeNode, depth: number) => {
    const isSelected = node.id === selectedNodeId
    const isElement = node.kind === 'element'
    const hasChildren = isElement && node.children.length > 0
    const isCollapsed = collapsedIds[node.id] === true
    const isDropTarget = isNotNil(dropIndicator) && dropIndicator.targetId === node.id
    const dropPos = isDropTarget ? dropIndicator.position : null

    const importantCount = isElement ? node.styles.filter((s) => s.isImportant === true).length : 0
    const displayStyle = isElement ? getStyleEntry(node.styles, 'display')?.value : void 0
    const isFlex = displayStyle === 'flex' || displayStyle === 'inline-flex'

    return (
      <div key={node.id}>
        <div
          draggable
          onDragStart={(e) => handleDragStart(e, node.id)}
          onDragOver={(e) => handleDragOver(e, node)}
          onDrop={handleDrop}
          onDragEnd={handleDragEnd}
          onClick={() => onSelectNode(node.id)}
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          className={cn(
            'group relative flex items-center gap-1 pr-2 py-1.5 text-xs select-none cursor-pointer transition-colors',
            isSelected
              ? 'bg-primary text-primary-foreground'
              : 'text-foreground hover:bg-accent/70',
            draggingId === node.id && 'opacity-40',
            dropPos === 'inside' && 'ring-2 ring-inset ring-primary bg-primary/10',
          )}
        >
          {dropPos === 'before' && (
            <span className="pointer-events-none absolute inset-x-2 top-0 h-0.5 rounded-full bg-primary" />
          )}
          {dropPos === 'after' && (
            <span className="pointer-events-none absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />
          )}

          {/* 展开/收起箭头 */}
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                toggleCollapse(node.id)
              }}
              className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded',
                isSelected ? 'hover:bg-white/20' : 'hover:bg-foreground/10',
              )}
              aria-label={isCollapsed ? '展开子节点' : '折叠子节点'}
            >
              {isCollapsed ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}
            </button>
          ) : (
            <span className="size-4 shrink-0" />
          )}

          <GripVertical
            className={cn(
              'size-3 shrink-0 cursor-grab opacity-40 group-hover:opacity-90',
              isSelected && 'text-white/80',
            )}
          />

          {/* 标签徽章 */}
          {isElement ? (
            <span
              className={cn(
                'shrink-0 rounded px-1 py-px font-mono text-[10px] font-medium leading-tight',
                isSelected ? 'bg-white/20 text-white' : 'bg-muted text-primary',
              )}
            >
              {node.tag}
            </span>
          ) : (
            <Type className={cn('size-3 shrink-0', isSelected ? 'text-white/80' : 'text-muted-foreground')} />
          )}

          {/* 可读摘要 */}
          <span className="min-w-0 flex-1 truncate">{summarizeDraftNode(node)}</span>

          {/* 特性微标：flex / !important */}
          {isFlex && (
            <span
              className={cn(
                'shrink-0 rounded px-1 py-px font-mono text-[9px] leading-tight',
                isSelected ? 'bg-white/20 text-white' : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
              )}
              title="display: flex"
            >
              flex
            </span>
          )}
          {importantCount > 0 && (
            <span
              className={cn(
                'shrink-0 rounded px-1 py-px font-mono text-[9px] font-semibold leading-tight',
                isSelected ? 'bg-white/25 text-white' : 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
              )}
              title={`含 ${importantCount} 条 !important 样式`}
            >
              !{importantCount}
            </span>
          )}

          {/* 悬停快捷操作：上移 / 下移 / 复制 / 删除 */}
          <div
            className={cn(
              'hidden shrink-0 items-center gap-0.5 group-hover:flex',
              isSelected && 'flex',
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              title="上移"
              onClick={() => onChangeNodes((prev) => nudgeNodeSibling(prev, node.id, -1))}
              className={cn('rounded p-0.5', isSelected ? 'hover:bg-white/20' : 'hover:bg-foreground/10')}
            >
              <ArrowUp className="size-3" />
            </button>
            <button
              type="button"
              title="下移"
              onClick={() => onChangeNodes((prev) => nudgeNodeSibling(prev, node.id, 1))}
              className={cn('rounded p-0.5', isSelected ? 'hover:bg-white/20' : 'hover:bg-foreground/10')}
            >
              <ArrowDown className="size-3" />
            </button>
            <button
              type="button"
              title="复制节点"
              onClick={() => {
                let nextId: string | undefined = void 0
                onChangeNodes((prev) => {
                  const res = duplicateNodeById(prev, node.id)
                  nextId = res.clonedId
                  return res.next
                })
                if (isNotNil(nextId)) onSelectNode(nextId)
              }}
              className={cn('rounded p-0.5', isSelected ? 'hover:bg-white/20' : 'hover:bg-foreground/10')}
            >
              <Copy className="size-3" />
            </button>
            <button
              type="button"
              title="删除节点"
              onClick={() => {
                onChangeNodes((prev) => removeNodeById(prev, node.id).next)
                if (isSelected) onSelectNode(null)
              }}
              className={cn(
                'rounded p-0.5',
                isSelected ? 'hover:bg-white/20' : 'hover:bg-destructive/15 hover:text-destructive',
              )}
            >
              <Trash2 className="size-3" />
            </button>
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 快捷添加节点面板 */}
      <div className="shrink-0 border-b border-border bg-muted/25 px-3 py-2">
        <button
          type="button"
          onClick={() => setIsShowPalette((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-medium text-foreground cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <Plus className="size-3.5 text-primary" />
            <span>
              插入节点
              {isSelectedContainer && isNotNil(selectedNode) && selectedNode.kind === 'element'
                ? `（到 <${selectedNode.tag}> 内）`
                : '（到顶层）'}
            </span>
          </span>
          {isShowPalette ? <ChevronDown className="size-3.5 text-muted-foreground" /> : <ChevronRight className="size-3.5 text-muted-foreground" />}
        </button>

        {isShowPalette && (
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {NODE_PRESET_PALETTE.map((preset) => (
              <button
                key={preset.kind}
                type="button"
                title={preset.hint}
                onClick={() => handleInsertPreset(preset.kind)}
                className="flex items-center justify-center rounded-md border border-border/80 bg-background px-1.5 py-1 text-[11px] font-medium text-foreground/90 transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary cursor-pointer truncate"
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 节点大纲树列表 */}
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {nodes.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
            <Layers className="size-8 text-muted-foreground/35" />
            <p className="text-xs font-medium text-muted-foreground">当前草稿还没有节点</p>
            <p className="text-[11px] leading-relaxed text-muted-foreground/80">
              点击上方 <code className="rounded bg-muted px-1">section</code> 或 <code className="rounded bg-muted px-1">Flex 居中</code> 即可开始搭建静态 HTML
            </p>
          </div>
        ) : (
          <>
            <div className="px-3 pb-1 text-[10px] text-muted-foreground/80">
              拖动节点可调序，拖到容器中间可嵌套进子级
            </div>
            {nodes.map((node) => renderNode(node, 0))}
          </>
        )}
      </div>
    </div>
  )
}

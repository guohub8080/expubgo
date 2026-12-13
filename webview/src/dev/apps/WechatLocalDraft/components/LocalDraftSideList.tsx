/** @jsxImportSource react */
/**
 * 本地草稿箱左栏：100% 沿用原 ArticleViewer SideList 的卡片视觉、灰底头、选中蓝底行与日期样式；
 * - 头部左侧点击打开「切换本地分组」档案文件夹（FolderCard）弹窗（彻底取消旧 publisher 概念）；
 * - 支持在「草稿列表」与「节点大纲（拖拽编排 JSON 节点树）」两种视图间一键切换。
 */
import { useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import {
  Calendar,
  ChevronDown,
  FileCode2,
  FileJson,
  FileText,
  FileUp,
  FolderPlus,
  Layers,
  Plus,
  Search,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Card } from '@shadcn/components/ui/card.tsx'
import { Dialog, DialogContent, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@shadcn/components/ui/dropdown-menu.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { cn } from '@shadcn/lib/utils'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import routerPaths from '@dev/router/paths'
import { coverListItemStyle } from '@apps/ArticleViewer/components/ActionPanel/coverCrop'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { LocalGroupEditDialog } from '@apps/WechatSettings/LocalGroupsTab'
import { countTreeMetrics, type T_DraftTreeNode } from '../model/nodeTree'
import { type I_LocalDraftGroup } from '../store/localGroupStore'
import {
  ensureDraftNodes,
  type I_LocalDraftItem,
  type T_LocalDraftLeftMode,
} from '../store/useLocalDraftStore'
import { FolderCard } from './FolderCard'
import NodeOutlineTree from './NodeOutlineTree'

interface I_LocalDraftSideListProps {
  groups: I_LocalDraftGroup[]
  currentGroup: I_LocalDraftGroup
  allItems: I_LocalDraftItem[]
  groupItems: I_LocalDraftItem[]
  activeItem: I_LocalDraftItem | undefined
  leftMode: T_LocalDraftLeftMode
  selectedNodeId: string | null
  onChangeLeftMode: (mode: T_LocalDraftLeftMode) => void
  onSelectGroup: (groupId: string) => void
  onSelectDraft: (draftId: string) => void
  onSelectNode: (nodeId: string | null) => void
  onCreateBlank: () => void
  onCreateSample: () => void
  onImportHtmlFile: (props: { fileName: string; html: string }) => void
  onImportJsonFile: (props: { fileName: string; jsonText: string }) => void
  onChangeActiveNodes: (updater: (prev: T_DraftTreeNode[]) => T_DraftTreeNode[]) => void
  onCloseDrawer?: () => void
  isInDrawer?: boolean
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const

/** 迷你档案文件夹徽标（用于左栏头部，视觉呼应 FolderCard） */
function MiniFolderBadge({ group }: { group: I_LocalDraftGroup }) {
  return (
    <span className="relative flex size-8 shrink-0 items-end overflow-hidden rounded-[6px] border border-black/10 shadow-xs">
      <span
        className="absolute inset-x-0 top-0 h-2.5"
        style={{ backgroundColor: group.theme.tab }}
      />
      <span className="absolute left-1 right-1 top-1.5 h-2 rounded-t-[2px] bg-white/90" />
      <span
        className="relative h-[22px] w-full rounded-t-[4px]"
        style={{
          background: `linear-gradient(160deg, ${group.theme.body[0]} 0%, ${group.theme.body[1]} 100%)`,
        }}
      >
        <span
          className="absolute left-1.5 top-1.5 h-0.5 w-3 rounded-full opacity-80"
          style={{ backgroundColor: group.theme.accent }}
        />
      </span>
    </span>
  )
}

export default function LocalDraftSideList({
  groups,
  currentGroup,
  allItems,
  groupItems,
  activeItem,
  leftMode,
  selectedNodeId,
  onChangeLeftMode,
  onSelectGroup,
  onSelectDraft,
  onSelectNode,
  onCreateBlank,
  onCreateSample,
  onImportHtmlFile,
  onImportJsonFile,
  onChangeActiveNodes,
  onCloseDrawer,
  isInDrawer = false,
}: I_LocalDraftSideListProps) {
  const navigate = useNavigate()
  const { isSideListShowCover, isSideListShowSubtitle, isSideListShowStamp, isSideListStampDetail } = useArticleViewerStore()

  const [isShowGroupDialog, setIsShowGroupDialog] = useState(false)
  const [isShowCreateGroupDialog, setIsShowCreateGroupDialog] = useState(false)
  const [isShowSearch, setIsShowSearch] = useState(false)
  const [keyword, setKeyword] = useState('')

  const htmlInputRef = useRef<HTMLInputElement>(null)
  const jsonInputRef = useRef<HTMLInputElement>(null)

  const sortedItems = [...groupItems].sort((a, b) => b.updatedAt - a.updatedAt)
  const trimmedKeyword = keyword.trim().toLowerCase()
  const filteredItems =
    trimmedKeyword === ''
      ? sortedItems
      : sortedItems.filter((item) => {
          const titleHit = item.title.toLowerCase().includes(trimmedKeyword)
          const subHit = defaultTo(item.subtitle, '').toLowerCase().includes(trimmedKeyword)
          const noteHit = defaultTo(item.note, '').toLowerCase().includes(trimmedKeyword)
          return titleHit || subHit || noteHit
        })

  const activeNodes = ensureDraftNodes(activeItem)
  const activeMetrics = countTreeMetrics(activeNodes)

  const countByGroup = (groupId: string) => allItems.filter((item) => item.groupId === groupId).length

  const handleHtmlUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (isNil(file)) return
    try {
      const html = await file.text()
      onImportHtmlFile({ fileName: file.name, html })
    } catch {
      toast.error('读取 HTML 文件失败')
    }
  }

  const handleJsonUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (isNil(file)) return
    try {
      const jsonText = await file.text()
      onImportJsonFile({ fileName: file.name, jsonText })
    } catch {
      toast.error('读取 JSON 文件失败')
    }
  }

  return (
    <>
      <Card className={cn('h-full overflow-hidden p-0', isInDrawer && 'rounded-none')}>
        <div className="flex h-full flex-col">
          {/* 顶部：本地分组切换 + 新建/导入 + 搜索（沿用 ArticleViewer SideList 顶栏比例与灰底） */}
          <div className="flex-shrink-0 bg-muted/60 px-3 py-2">
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => setIsShowGroupDialog(true)}
                className="-ml-1.5 flex min-w-0 cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 transition-colors duration-200 hover:bg-foreground/5"
                title="切换本地分组"
              >
                <MiniFolderBadge group={currentGroup} />
                <div className="flex min-w-0 flex-col leading-tight">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate text-base font-semibold">本地草稿</h2>
                    <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary/10 px-1.5 py-0 text-[10px] font-medium text-primary tabular-nums">
                      {groupItems.length}
                    </span>
                  </div>
                  <span className="flex items-center gap-0.5 text-left text-[11px] font-medium text-muted-foreground">
                    <span className="truncate">{currentGroup.name}</span>
                    <ChevronDown className="size-3 shrink-0 opacity-70" />
                  </span>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-0.5">
                <input
                  ref={htmlInputRef}
                  type="file"
                  accept=".html,.htm,text/html"
                  className="hidden"
                  onChange={(event) => void handleHtmlUpload(event)}
                />
                <input
                  ref={jsonInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(event) => void handleJsonUpload(event)}
                />

                {/* 新建 / 导入菜单 */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md p-0 transition-all duration-200 hover:bg-foreground/10"
                      aria-label="新建或导入草稿"
                      title="新建或导入草稿"
                    >
                      <Plus className="h-4 w-4 text-foreground/75 hover:text-foreground" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={onCreateBlank} className="cursor-pointer gap-2 text-xs">
                      <FileText className="size-3.5" />
                      <span>新建空白草稿</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onCreateSample} className="cursor-pointer gap-2 text-xs">
                      <Sparkles className="size-3.5 text-primary" />
                      <span>新建 Flex 排版示例</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => htmlInputRef.current?.click()}
                      className="cursor-pointer gap-2 text-xs"
                    >
                      <FileUp className="size-3.5" />
                      <span>导入本地 HTML</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => jsonInputRef.current?.click()}
                      className="cursor-pointer gap-2 text-xs"
                    >
                      <FileJson className="size-3.5" />
                      <span>导入文章 JSON</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* 搜索切换 */}
                <button
                  type="button"
                  onClick={() => {
                    if (leftMode !== 'drafts') onChangeLeftMode('drafts')
                    setIsShowSearch((v) => !v)
                  }}
                  className={cn(
                    'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md p-0 transition-all duration-200 hover:bg-foreground/10',
                    (isShowSearch || keyword !== '') && 'bg-foreground/10 text-foreground',
                  )}
                  aria-label="搜索草稿"
                  title="搜索草稿"
                >
                  <Search className="h-4 w-4 text-foreground/75 hover:text-foreground" />
                </button>

                {/* 移动端关闭按钮 */}
                {isNotNil(onCloseDrawer) && (
                  <button
                    type="button"
                    onClick={onCloseDrawer}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md p-0 transition-all duration-200 hover:bg-foreground/10 lg:hidden"
                    aria-label="关闭"
                  >
                    <X className="h-4 w-4 text-foreground/75 hover:text-foreground" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 视图切换条：草稿列表 | 节点大纲 */}
          <div className="grid shrink-0 grid-cols-2 border-y border-border bg-muted/30 p-1 text-xs">
            <button
              type="button"
              onClick={() => onChangeLeftMode('drafts')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-md py-1 font-medium transition-colors cursor-pointer',
                leftMode === 'drafts'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <FileCode2 className="size-3.5" />
              <span>草稿列表</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLeftMode('outline')}
              disabled={isNil(activeItem)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-md py-1 font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45',
                leftMode === 'outline'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Layers className="size-3.5" />
              <span>节点大纲</span>
              {isNotNil(activeItem) && (
                <span className="font-mono text-[10px] opacity-75">({activeMetrics.elementCount})</span>
              )}
            </button>
          </div>

          {/* 视图主体 */}
          {leftMode === 'outline' && isNotNil(activeItem) ? (
            <NodeOutlineTree
              nodes={activeNodes}
              selectedNodeId={selectedNodeId}
              onSelectNode={onSelectNode}
              onChangeNodes={onChangeActiveNodes}
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              {(isShowSearch || keyword !== '') && (
                <div className="shrink-0 border-b border-border px-3 py-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
                    <Input
                      value={keyword}
                      onChange={(event) => setKeyword(event.target.value)}
                      placeholder="搜索标题、摘要或备注…"
                      className="h-8 pl-8 pr-7 text-xs"
                    />
                    {keyword !== '' && (
                      <button
                        type="button"
                        onClick={() => setKeyword('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="清空搜索"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="min-h-0 flex-1 overflow-y-auto">
                {filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                      <FileCode2 className="size-5 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {groupItems.length === 0 ? '当前本地分组暂无草稿' : '没有匹配的草稿'}
                    </p>
                    {groupItems.length === 0 && (
                      <div className="mt-3 flex flex-wrap justify-center gap-2">
                        <Button type="button" size="sm" variant="outline" className="h-7 gap-1 px-2.5 text-xs" onClick={onCreateSample}>
                          <Sparkles className="size-3.5 text-primary" />
                          新建 Flex 示例
                        </Button>
                        <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 px-2.5 text-xs" onClick={onCreateBlank}>
                          <Plus className="size-3.5" />
                          空白草稿
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const isSelected = isNotNil(activeItem) && activeItem.id === item.id
                    const metrics = countTreeMetrics(ensureDraftNodes(item))
                    const stampDayjs = getDayjs(item.updatedAt)
                    const cover = item.cover
                    const isHasCover = isSideListShowCover && isNotNil(cover) && cover.url.trim() !== ''

                    return (
                      <div
                        key={item.id}
                        onClick={() => onSelectDraft(item.id)}
                        className={cn(
                          'cursor-pointer border-b border-border p-3 transition-all duration-200',
                          'hover:bg-accent',
                          isSelected && 'bg-primary hover:bg-primary/90',
                        )}
                      >
                        <div className="min-w-0 flex-1 space-y-2">
                          {/* 封面缩略图：与原 ArticleViewer 100% 同款 2.35:1 + 1:1 等高一行 */}
                          {isHasCover && isNotNil(cover) && (() => {
                            const isHas235 = isNotNil(cover.crops?.picCrop_235_1)
                            const isHas11 = isNotNil(cover.crops?.picCrop_1_1)
                            const isDeclared = isHas235 || isHas11
                            return (
                              <div className="flex gap-3" style={{ aspectRatio: '3.35 / 1' }}>
                                <div
                                  className="min-w-0 flex-[2.35] overflow-hidden rounded-md bg-muted"
                                  style={isDeclared && !isHas235 ? void 0 : coverListItemStyle(cover, 'picCrop_235_1')}
                                />
                                <div
                                  className="min-w-0 flex-1 overflow-hidden rounded-md bg-muted"
                                  style={isDeclared && !isHas11 ? void 0 : coverListItemStyle(cover, 'picCrop_1_1')}
                                />
                              </div>
                            )
                          })()}

                          <h3
                            className={cn(
                              'text-left text-sm font-medium leading-snug',
                              isSelected && 'text-white',
                            )}
                          >
                            {item.title.trim() !== '' ? item.title : '未命名本地草稿'}
                          </h3>

                          {isSideListShowSubtitle && isNotNil(item.subtitle) && item.subtitle.trim() !== '' && (
                            <p
                              className={cn(
                                'line-clamp-2 text-left text-xs leading-snug',
                                isSelected ? 'text-white/80' : 'text-muted-foreground',
                              )}
                            >
                              {item.subtitle}
                            </p>
                          )}

                          {/* 节点数 + !important 徽标 */}
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={cn(
                                'inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px]',
                                isSelected ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary',
                              )}
                            >
                              {metrics.elementCount} 节点
                            </span>
                            {metrics.importantCount > 0 && (
                              <span
                                className={cn(
                                  'inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px]',
                                  isSelected
                                    ? 'bg-white/20 text-white'
                                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
                                )}
                              >
                                !important ×{metrics.importantCount}
                              </span>
                            )}
                          </div>

                          {isSideListShowStamp && (
                            <div
                              className={cn(
                                'flex items-center gap-1 text-xs',
                                isSelected ? 'text-white/80' : 'text-muted-foreground',
                              )}
                            >
                              <Calendar className="h-3 w-3" />
                              <span>
                                {stampDayjs.format(isSideListStampDetail ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD HH:mm')}
                                <span className="ml-2">{WEEKDAYS[stampDayjs.day()]}</span>
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* 本地分组切换弹窗（采用档案文件夹 FolderCard，彻底区分远程公众号书本 BookCard） */}
      <Dialog open={isShowGroupDialog} onOpenChange={setIsShowGroupDialog}>
        <DialogContent
          aria-describedby={void 0}
          className="w-[calc(100%-32px)] max-w-[780px] gap-0 p-0"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogTitle className="sr-only">切换本地草稿分组</DialogTitle>
          <div className="flex flex-col">
            <div className="flex flex-shrink-0 items-center justify-between border-b border-border px-6 py-3.5 pr-12">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold">切换本地分组</h3>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground tabular-nums">
                  {groups.length} 个文件夹
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 px-2.5 text-xs"
                  onClick={() => setIsShowCreateGroupDialog(true)}
                >
                  <FolderPlus className="size-3.5" />
                  新建分组
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setIsShowGroupDialog(false)
                    navigate(`/${routerPaths.wechatSettings}?tab=local-groups`)
                  }}
                >
                  <Settings2 className="size-3.5" />
                  管理分组
                </Button>
              </div>
            </div>

            <div
              className="flex flex-wrap justify-center gap-6 overflow-y-auto px-6 py-7"
              style={{ maxHeight: 'calc(80vh - 60px)' }}
            >
              {groups.map((group) => {
                const isCurrent = group.id === currentGroup.id
                return (
                  <div
                    key={group.id}
                    className={cn(
                      'flex flex-col items-center rounded-xl p-3 transition-colors',
                      isCurrent ? 'bg-primary/8' : 'hover:bg-muted/50',
                    )}
                  >
                    <FolderCard
                      name={group.name}
                      description={group.description}
                      theme={group.theme}
                      draftCount={countByGroup(group.id)}
                      isSelected={isCurrent}
                      onClick={() => {
                        setIsShowGroupDialog(false)
                        onSelectGroup(group.id)
                      }}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 就地快速新建本地分组弹窗（与 /wechat-settings 共享同一组件） */}
      <LocalGroupEditDialog
        isOpen={isShowCreateGroupDialog}
        onOpenChange={setIsShowCreateGroupDialog}
        onSaved={(created) => {
          setIsShowGroupDialog(false)
          onSelectGroup(created.id)
        }}
      />
    </>
  )
}

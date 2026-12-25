/** @jsxImportSource react */
/**
 * 本地草稿箱左栏：
 * - 顶栏：本地分组身份区（FolderCard 同源迷你徽标）+ 切分组按钮；
 * - 工具行：ToolbarRow(xs) 等高内嵌 SearchInput + 新建/导入 DropdownMenu；
 * - 列表：沿用 ArticleViewer SideList 的通栏逐行分隔布局（border-b）与主题色实底选中行（bg-primary）。
 */
import { useRef, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import {
  Calendar,
  ChevronsUpDown,
  FileCode2,
  FileText,
  FileUp,
  FolderPlus,
  Plus,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react'
import { toast } from '@shadcn/lib/toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card } from '@shadcn/components/ui/card.tsx'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogPanel,
  DialogTitle,
} from '@shadcn/components/ui/dialog.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@shadcn/components/ui/dropdown-menu.tsx'
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@shadcn/components/ui/empty.tsx'
import { ScrollArea } from '@shadcn/components/ui/scroll-area.tsx'
import { SearchInput, ToolbarRow } from '@shadcn/components/ui/toolbar-row.tsx'
import { cn } from '@shadcn/lib/utils'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import routerPaths from '@dev/router/paths'
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore'
import { LocalGroupEditDialog } from '@apps/WechatSettings/LocalGroupsTab'
import { type I_LocalDraftGroup } from '../store/localGroupStore'
import { resolveDraftHtml, type I_LocalDraftItem } from '../store/useLocalDraftStore'
import { FolderCard } from './FolderCard'

interface I_LocalDraftSideListProps {
  groups: I_LocalDraftGroup[]
  currentGroup: I_LocalDraftGroup
  allItems: I_LocalDraftItem[]
  groupItems: I_LocalDraftItem[]
  activeItem: I_LocalDraftItem | undefined
  onSelectGroup: (groupId: string) => void
  onSelectDraft: (draftId: string) => void
  onCreateBlank: () => void
  onCreateSample: () => void
  onImportHtmlFile: (props: { fileName: string; html: string }) => void
  onCloseDrawer?: () => void
  isInDrawer?: boolean
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const

function formatByteLabel(html: string): string {
  const bytes = new TextEncoder().encode(html).length
  if (bytes === 0) return '空内容'
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

/** 迷你档案文件夹徽标（与 FolderCard 同源） */
function MiniFolderBadge({ group }: { group: I_LocalDraftGroup }) {
  return (
    <span className="relative flex size-9 shrink-0 items-end overflow-hidden rounded-[7px] border border-black/10 shadow-xs dark:border-white/12">
      <span
        className="absolute inset-x-0 top-0 h-2.5"
        style={{ backgroundColor: group.theme.tab }}
      />
      <span className="absolute left-1 right-1 top-1.5 h-2 rounded-t-[2px] bg-white/90" />
      <span
        className="relative h-[25px] w-full rounded-t-[4px]"
        style={{
          background: `linear-gradient(160deg, ${group.theme.body[0]} 0%, ${group.theme.body[1]} 100%)`,
        }}
      >
        <span
          className="absolute left-1.5 top-1.5 h-0.5 w-3.5 rounded-full opacity-80"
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
  onSelectGroup,
  onSelectDraft,
  onCreateBlank,
  onCreateSample,
  onImportHtmlFile,
  onCloseDrawer,
  isInDrawer = false,
}: I_LocalDraftSideListProps) {
  const navigate = useNavigate()
  const { isSideListShowSubtitle, isSideListShowStamp, isSideListStampDetail } = useArticleViewerStore()

  const [isShowGroupDialog, setIsShowGroupDialog] = useState(false)
  const [isShowCreateGroupDialog, setIsShowCreateGroupDialog] = useState(false)
  const [keyword, setKeyword] = useState('')

  const htmlInputRef = useRef<HTMLInputElement>(null)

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

  return (
    <>
      <Card
        className={cn(
          'h-full overflow-hidden p-0',
          isInDrawer && 'rounded-none border-0 shadow-none',
        )}
      >
        <div className="flex h-full flex-col">
          {/* 顶行：本地分组身份区 + 切换分组 */}
          <div className="shrink-0 border-b border-border px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsShowGroupDialog(true)}
                className="-m-1 flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg p-1 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                title="切换本地分组"
              >
                <MiniFolderBadge group={currentGroup} />
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate text-[14px] font-semibold tracking-tight text-foreground">
                      本地微信草稿
                    </h2>
                    <Badge variant="secondary" size="sm">
                      {groupItems.length}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {currentGroup.name}
                  </p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  onClick={() => setIsShowGroupDialog(true)}
                  aria-label="切换本地分组"
                  title="切换本地分组"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <ChevronsUpDown className="size-3.5" />
                </Button>

                {isNotNil(onCloseDrawer) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={onCloseDrawer}
                    className="text-muted-foreground lg:hidden"
                    aria-label="关闭"
                  >
                    <X className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* 第二行：等高搜索 + 新建/导入 */}
          <div className="shrink-0 border-b border-border px-3 py-2">
            <input
              ref={htmlInputRef}
              type="file"
              accept=".html,.htm,text/html"
              className="hidden"
              onChange={(event) => void handleHtmlUpload(event)}
            />
            <ToolbarRow size="xs" className="flex-nowrap gap-1.5">
              <SearchInput
                value={keyword}
                onValueChange={setKeyword}
                placeholder="搜索标题、摘要或备注…"
                containerClassName="min-w-0 flex-1 sm:w-auto"
              />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    aria-label="新建或导入草稿"
                    title="新建或导入草稿"
                    className="shrink-0"
                  >
                    <Plus className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem onClick={onCreateBlank} className="text-xs">
                    <FileText className="size-3.5 text-muted-foreground" />
                    <span>新建空白草稿</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onCreateSample} className="text-xs">
                    <Sparkles className="size-3.5 text-primary" />
                    <span>新建 HTML 示例</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => htmlInputRef.current?.click()}
                    className="text-xs"
                  >
                    <FileUp className="size-3.5 text-muted-foreground" />
                    <span>导入本地 HTML</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </ToolbarRow>
          </div>

          {/* 条目列表 */}
          <ScrollArea className="min-h-0 flex-1">
            {filteredItems.length === 0 ? (
              <div className="p-3">
                <Empty className="px-4 py-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <FileCode2 />
                    </EmptyMedia>
                    <EmptyTitle>
                      {groupItems.length === 0 ? '当前分组暂无草稿' : '没有匹配的草稿'}
                    </EmptyTitle>
                    <EmptyDescription>
                      {groupItems.length === 0
                        ? '可新建一份示例或空白草稿，也可直接在右侧编辑器粘贴静态 HTML。'
                        : '换个关键词试试，或清空搜索框查看全部条目。'}
                    </EmptyDescription>
                  </EmptyHeader>
                  {groupItems.length === 0 && (
                    <EmptyActions>
                      <Button type="button" size="xs" variant="outline" onClick={onCreateSample}>
                        <Sparkles className="size-3.5 text-primary" />
                        HTML 示例
                      </Button>
                      <Button type="button" size="xs" variant="ghost" onClick={onCreateBlank}>
                        <Plus className="size-3.5" />
                        空白草稿
                      </Button>
                    </EmptyActions>
                  )}
                </Empty>
              </div>
            ) : (
              <div>
                {filteredItems.map((item) => {
                  const isSelected = isNotNil(activeItem) && activeItem.id === item.id
                  const stampDayjs = getDayjs(item.updatedAt)
                  const html = resolveDraftHtml(item)

                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={isSelected ? 'true' : void 0}
                      onClick={() => onSelectDraft(item.id)}
                      className={cn(
                        'block w-full cursor-pointer border-b border-border p-3 text-left outline-none transition-colors duration-200',
                        'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                        isSelected
                          ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                          : 'hover:bg-accent',
                      )}
                    >
                      <div className="min-w-0 flex-1 space-y-2">
                        <h3
                          className={cn(
                            'text-left text-sm font-medium leading-snug',
                            isSelected ? 'text-primary-foreground' : 'text-foreground',
                          )}
                        >
                          {item.title.trim() !== '' ? item.title : '未命名本地草稿'}
                        </h3>

                        {isSideListShowSubtitle && isNotNil(item.subtitle) && item.subtitle.trim() !== '' && (
                          <p
                            className={cn(
                              'line-clamp-2 text-left text-xs leading-snug',
                              isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground',
                            )}
                          >
                            {item.subtitle}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 text-xs">
                          {isSideListShowStamp ? (
                            <div
                              className={cn(
                                'flex items-center gap-1 tabular-nums',
                                isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground',
                              )}
                            >
                              <Calendar className="size-3 shrink-0" />
                              <span>
                                {stampDayjs.format(isSideListStampDetail ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD HH:mm')}
                                <span className="ml-1.5">{WEEKDAYS[stampDayjs.day()]}</span>
                              </span>
                            </div>
                          ) : (
                            <span />
                          )}

                          <span
                            className={cn(
                              'shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums',
                              isSelected
                                ? 'bg-primary-foreground/20 text-primary-foreground'
                                : 'bg-primary/10 text-primary',
                            )}
                          >
                            {formatByteLabel(html)}
                          </span>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </ScrollArea>
        </div>
      </Card>

      {/* 本地分组切换弹窗（档案文件夹 FolderCard） */}
      <Dialog open={isShowGroupDialog} onOpenChange={setIsShowGroupDialog}>
        <DialogContent
          aria-describedby={void 0}
          className="w-[calc(100%-32px)] max-w-[780px]"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader className="flex-row items-center justify-between gap-3 border-b border-border/75 pr-12">
            <div className="flex items-center gap-2">
              <DialogTitle className="pe-0">切换本地微信草稿分组</DialogTitle>
              <Badge variant="secondary" size="sm">
                {groups.length} 个文件夹
              </Badge>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setIsShowCreateGroupDialog(true)}
              >
                <FolderPlus className="size-3.5" />
                新建分组
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setIsShowGroupDialog(false)
                  navigate(`/${routerPaths.wechatSettings}?tab=local-groups`)
                }}
              >
                <Settings2 className="size-3.5" />
                管理分组
              </Button>
            </div>
          </DialogHeader>

          <DialogPanel className="px-6 py-7">
            <div className="flex flex-wrap justify-center gap-6">
              {groups.map((group) => {
                const isCurrent = group.id === currentGroup.id
                return (
                  <div
                    key={group.id}
                    className={cn(
                      'flex flex-col items-center rounded-xl p-3 transition-colors',
                      isCurrent ? 'bg-primary/8 ring-1 ring-inset ring-primary/20' : 'hover:bg-muted/50',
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
          </DialogPanel>
        </DialogContent>
      </Dialog>

      {/* 就地快速新建本地分组弹窗 */}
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

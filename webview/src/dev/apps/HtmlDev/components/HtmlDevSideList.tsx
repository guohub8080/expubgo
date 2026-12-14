/** @jsxImportSource react */
/**
 * html-dev 左栏：目标开发服务器切换/状态灯 + 分组筛选 + 实时开发条目列表。
 */
import { useMemo, useState } from 'react'
import {
  ChevronDown,
  FileCode2,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings2,
  X,
} from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  buildDevServerUrl,
  type I_DevServerEntry,
  type I_DevServerGroup,
  type I_DevServerInfo,
} from '@guohub8080/expub-tool/protocol'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card } from '@shadcn/components/ui/card.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@shadcn/components/ui/dropdown-menu.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { cn } from '@shadcn/lib/utils'
import type { I_HtmlDevEndpoint, T_HtmlDevConnectionStatus } from '../store/useHtmlDevStore'

interface I_HtmlDevSideListProps {
  endpoints: I_HtmlDevEndpoint[]
  activeEndpoint: I_HtmlDevEndpoint | null
  connectionStatus: T_HtmlDevConnectionStatus
  connectionError: string | null
  serverInfo: I_DevServerInfo | null
  groups: I_DevServerGroup[]
  entries: I_DevServerEntry[]
  activeEntryId: string | null
  isInDrawer?: boolean
  onSelectEndpoint: (endpointId: string) => void
  onSelectEntry: (entryId: string) => void
  onOpenAddEndpoint: () => void
  onOpenEditEndpoint: (endpoint: I_HtmlDevEndpoint) => void
  onReconnect: () => void
  onCloseDrawer?: () => void
}

const STATUS_META: Readonly<
  Record<T_HtmlDevConnectionStatus, { label: string; dotClass: string }>
> = {
  disconnected: { label: '未连接', dotClass: 'bg-slate-400' },
  connecting: { label: '握手中', dotClass: 'bg-blue-500 animate-pulse' },
  connected: { label: '已连接', dotClass: 'bg-emerald-500' },
  reconnecting: { label: '重连中', dotClass: 'bg-amber-500 animate-pulse' },
  error: { label: '连接失败', dotClass: 'bg-rose-500' },
}

export default function HtmlDevSideList({
  endpoints,
  activeEndpoint,
  connectionStatus,
  connectionError,
  serverInfo,
  groups,
  entries,
  activeEntryId,
  isInDrawer = false,
  onSelectEndpoint,
  onSelectEntry,
  onOpenAddEndpoint,
  onOpenEditEndpoint,
  onReconnect,
  onCloseDrawer,
}: I_HtmlDevSideListProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [selectedGroupId, setSelectedGroupId] = useState<string>('__all__')

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return entries.filter((entry) => {
      if (selectedGroupId !== '__all__' && entry.groupId !== selectedGroupId) return false
      if (q === '') return true
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        entry.previewPath.toLowerCase().includes(q) ||
        (isNotNil(entry.sourcePath) && entry.sourcePath.toLowerCase().includes(q))
      )
    })
  }, [entries, selectedGroupId, searchQuery])

  const statusMeta = STATUS_META[connectionStatus]
  const displayServerTitle = isNotNil(activeEndpoint)
    ? isNotNil(serverInfo)
      ? serverInfo.project.name
      : activeEndpoint.name
    : '未选择服务器'
  const rawAvatar = serverInfo?.project.avatar
  const resolvedAvatarUrl =
    isNotNil(rawAvatar) && rawAvatar.trim() !== ''
      ? /^https?:\/\/|^data:/i.test(rawAvatar.trim())
        ? rawAvatar.trim()
        : isNotNil(activeEndpoint)
          ? buildDevServerUrl({ baseUrl: activeEndpoint.baseUrl, path: rawAvatar.trim() })
          : null
      : null

  return (
    <Card
      className={cn(
        'flex h-full flex-col gap-0 overflow-hidden p-0',
        isInDrawer ? 'rounded-none border-0 shadow-none' : '',
      )}
    >
      {/* 顶栏：目标服务器选择 + 状态灯 + 重连/搜索/管理 */}
      <div className="flex shrink-0 flex-col gap-2 border-b border-border px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md py-0.5 text-left transition-colors hover:bg-muted/60"
              >
                <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                  {isNotNil(resolvedAvatarUrl) ? (
                    <img
                      src={resolvedAvatarUrl}
                      alt={displayServerTitle}
                      className="size-full object-cover"
                    />
                  ) : (
                    <Server className="size-4" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {displayServerTitle}
                    </span>
                    {connectionStatus === 'connected' && (
                      <span className="shrink-0 rounded-full bg-muted px-1.5 py-0 text-[10px] font-medium text-muted-foreground tabular-nums">
                        {entries.length}
                      </span>
                    )}
                    <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className={cn('inline-block size-1.5 shrink-0 rounded-full', statusMeta.dotClass)} />
                    <span className="truncate">
                      {statusMeta.label}
                      {isNotNil(activeEndpoint) ? ` · ${activeEndpoint.baseUrl.replace(/^https?:\/\//, '')}` : ''}
                    </span>
                  </span>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60">
              {endpoints.length === 0 ? (
                <div className="px-2 py-2 text-xs text-muted-foreground">暂无保存的服务器端点</div>
              ) : (
                endpoints.map((ep) => (
                  <DropdownMenuItem
                    key={ep.id}
                    className="cursor-pointer justify-between gap-2 text-xs"
                    onClick={() => onSelectEndpoint(ep.id)}
                  >
                    <span className="min-w-0 truncate">
                      <span className="block truncate font-medium">{ep.name}</span>
                      <span className="block truncate font-mono text-[10px] text-muted-foreground">
                        {ep.baseUrl}
                      </span>
                    </span>
                    {activeEndpoint?.id === ep.id && (
                      <span className="size-1.5 shrink-0 rounded-full bg-indigo-500" />
                    )}
                  </DropdownMenuItem>
                ))
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer gap-2 text-xs" onClick={onOpenAddEndpoint}>
                <Plus className="size-3.5" />
                <span>添加开发服务器</span>
              </DropdownMenuItem>
              {isNotNil(activeEndpoint) && (
                <DropdownMenuItem
                  className="cursor-pointer gap-2 text-xs"
                  onClick={() => onOpenEditEndpoint(activeEndpoint)}
                >
                  <Settings2 className="size-3.5" />
                  <span>编辑当前端点</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="flex shrink-0 items-center gap-0.5">
            {isNotNil(activeEndpoint) && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-foreground"
                title="重新连接并刷新条目"
                onClick={onReconnect}
              >
                <RefreshCw className={cn('size-3.5', connectionStatus === 'connecting' ? 'animate-spin' : '')} />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              title="搜索条目"
              onClick={() => {
                setIsSearchOpen((prev) => !prev)
                if (isSearchOpen) setSearchQuery('')
              }}
            >
              {isSearchOpen ? <X className="size-3.5" /> : <Search className="size-3.5" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              title="添加开发服务器"
              onClick={onOpenAddEndpoint}
            >
              <Plus className="size-3.5" />
            </Button>
            {isInDrawer && isNotNil(onCloseDrawer) && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 text-muted-foreground hover:text-foreground"
                onClick={onCloseDrawer}
              >
                <X className="size-4" />
              </Button>
            )}
          </div>
        </div>

        {isSearchOpen && (
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="筛选标题、ID 或路径..."
            className="h-7.5 text-xs"
            autoFocus
          />
        )}

        {/* 多分组筛选胶囊 */}
        {groups.length > 1 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            <button
              type="button"
              onClick={() => setSelectedGroupId('__all__')}
              className={cn(
                'cursor-pointer rounded-md px-2 py-0.5 text-[11px] transition-colors',
                selectedGroupId === '__all__'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground',
              )}
            >
              全部 ({entries.length})
            </button>
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGroupId(g.id)}
                className={cn(
                  'cursor-pointer rounded-md px-2 py-0.5 text-[11px] transition-colors',
                  selectedGroupId === g.id
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground',
                )}
              >
                {g.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 条目列表主体 */}
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {isNil(activeEndpoint) ? (
          <div className="flex h-full flex-col items-center justify-center gap-2.5 px-4 py-10 text-center">
            <Server className="size-8 text-muted-foreground/35" />
            <p className="text-xs font-medium text-foreground/85">尚未连接开发服务器</p>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              自行启动本地或远程开发服务后，添加其地址即可实时预览与 XRay 调参
            </p>
            <Button type="button" size="sm" className="mt-1 h-8 gap-1.5 text-xs" onClick={onOpenAddEndpoint}>
              <Plus className="size-3.5" />
              <span>连接开发服务器</span>
            </Button>
          </div>
        ) : connectionStatus === 'error' ? (
          <div className="space-y-2.5 rounded-lg border border-destructive/25 bg-destructive/6 p-3 text-xs">
            <p className="font-medium text-destructive">连接失败</p>
            <p className="leading-relaxed text-destructive/90">
              {isNotNil(connectionError) ? connectionError : '请检查服务器是否已启动且支持 /__expub__/info'}
            </p>
            <div className="flex gap-1.5 pt-1">
              <Button type="button" size="sm" variant="outline" className="h-7 flex-1 text-xs" onClick={onReconnect}>
                重试连接
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-xs"
                onClick={() => onOpenEditEndpoint(activeEndpoint)}
              >
                改配置
              </Button>
            </div>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-12 text-center text-xs text-muted-foreground">
            <FileCode2 className="size-7 opacity-35" />
            <span>{entries.length === 0 ? '目标服务器暂无可预览条目' : '没有匹配的条目'}</span>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredEntries.map((entry) => {
              const isSelected = activeEntryId === entry.id
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectEntry(entry.id)}
                  className={cn(
                    'w-full cursor-pointer rounded-lg px-3 py-2.5 text-left transition-colors',
                    isSelected
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'hover:bg-muted/70 text-foreground',
                  )}
                >
                  <div className="truncate text-xs font-medium">{entry.title}</div>
                  <div
                    className={cn(
                      'mt-1 flex items-center justify-between gap-2 text-[11px]',
                      isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground',
                    )}
                  >
                    <span className="truncate font-mono text-[10px]" title={entry.previewPath}>
                      {isNotNil(entry.sourcePath) ? entry.sourcePath : entry.previewPath}
                    </span>
                    <span className="shrink-0 tabular-nums">{entry.stamp.slice(5, 16)}</span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </Card>
  )
}

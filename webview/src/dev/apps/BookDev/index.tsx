/** @jsxImportSource react */
/**
 * ExPubBook开发（BookDev）：连接本地或远端 ExPubBook 静态产物（dist-book/），
 * 以 ExPubGo 立体精装书展架陈列已接入书包，零 iframe 实时联动主题、皮肤与交互组件。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from '@shadcn/lib/toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Globe,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Terminal,
  Trash2,
  X,
} from 'lucide-react'
import {
  ExPubBookReader,
  createRemoteExPubBookSource,
  type ExPubBookNavigateTarget,
} from '@guohub8080/expub-suitekit/book'
import { ExPubNavbarButton, ExPubNavbarSlot } from '@guohub8080/expub-suitekit/layout'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@shadcn/components/ui/alert.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Empty, EmptyActions, EmptyDescription, EmptyHeader, EmptyIcon, EmptyTitle } from '@shadcn/components/ui/empty.tsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@shadcn/components/ui/dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { PageContainer } from '@shadcn/components/ui/page-shell.tsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs.tsx'
import { BookDevIcon } from './icon'
import { BookSpecimenCover } from './components/BookSpecimenCover'
import {
  LOCAL_BOOK_DEV_ENTRIES,
  findLocalBookDevEntry,
  type I_LocalBookDevEntry,
} from './localBooks/index.ts'
import {
  probeExPubBookManifest,
  useBookDevStore,
  type I_BookDevProbeResult,
  type I_BookDevSource,
} from './store/useBookDevStore'

const DEFAULT_LOCAL_BOOK_URL = 'http://127.0.0.1:4173/'
const PREVIEW_CLI_COMMAND = 'pnpm build && pnpm preview'

function appendCacheBust(url: string, nonce: number): string {
  if (nonce <= 0) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}_r=${nonce}`
}

/** 将完整 URL 规整为紧凑可读的主机与路径（用于 jb-mono 展台铭牌） */
function formatDisplayOrigin(baseUrl: string): string {
  try {
    const parsed = new URL(baseUrl)
    const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/$/, '')
    return `${parsed.host}${cleanPath}`
  } catch {
    return baseUrl
  }
}

function BookDevReaderView(props: {
  item: I_BookDevSource
  chapterSlug?: string
  articleSlug?: string
  onProbeSuccess: (probe: I_BookDevProbeResult) => void
}) {
  const { item, chapterSlug, articleSlug, onProbeSuccess } = props
  const navigate = useNavigate()
  const location = useLocation()
  const [reloadNonce, setReloadNonce] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const source = useMemo(
    () =>
      createRemoteExPubBookSource({
        id: item.id,
        baseUrl: item.baseUrl,
        isRemoteModulesAllowed: item.isRemoteModulesAllowed,
        fetchImpl: (url) => {
          const targetUrl = url.includes('manifest.json')
            ? appendCacheBust(url, reloadNonce)
            : url
          return globalThis.fetch(targetUrl, { cache: 'no-store' })
        },
      }),
    [item.id, item.baseUrl, item.isRemoteModulesAllowed, reloadNonce],
  )

  const lastKeyRef = useRef<string | null>(null)
  useEffect(() => {
    const viewKey = `${item.id}:${defaultTo(chapterSlug, '')}:${defaultTo(articleSlug, '')}:${location.hash}`
    if (lastKeyRef.current === viewKey) return
    lastKeyRef.current = viewKey

    if (location.hash.length <= 1) {
      window.scrollTo({ top: 0 })
    }
  }, [item.id, chapterSlug, articleSlug, location.hash])

  const handleNavigate = useCallback(
    (target: ExPubBookNavigateTarget) => {
      const hashPart = isNotNil(target.hash) && target.hash.length > 0 ? `#${target.hash}` : ''
      navigate(
        `/book-dev/${encodeURIComponent(item.id)}/${encodeURIComponent(target.chapterSlug)}/${encodeURIComponent(target.articleSlug)}${hashPart}`,
      )
    },
    [item.id, navigate],
  )

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    try {
      const probe = await probeExPubBookManifest(item.baseUrl)
      onProbeSuccess(probe)
    } catch {
      // 刷新失败由下方 Reader 自身呈现错误提示
    } finally {
      setReloadNonce((n) => n + 1)
      setIsRefreshing(false)
    }
  }, [item.baseUrl, onProbeSuccess])

  return (
    <>
      <ExPubNavbarSlot name="actions">
        <ExPubNavbarButton
          label="返回开发连接列表"
          variant="pill"
          onClick={() => navigate('/book-dev?tab=connect')}
        >
          <span className="inline-flex items-center gap-1.5 text-xs">
            <ArrowLeft className="size-3.5" />
            <span>开发连接</span>
          </span>
        </ExPubNavbarButton>
        <ExPubNavbarButton
          label="重新拉取远端 manifest 与正文"
          variant="pill"
          onClick={() => void handleRefresh()}
          isDisabled={isRefreshing}
        >
          <span className="inline-flex items-center gap-1.5 text-xs">
            <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>刷新书包</span>
          </span>
        </ExPubNavbarButton>
      </ExPubNavbarSlot>

      <ExPubBookReader
        key={`${item.id}:${reloadNonce}:${item.isRemoteModulesAllowed ? 'm1' : 'm0'}`}
        source={source}
        chapterSlug={chapterSlug}
        articleSlug={articleSlug}
        hash={location.hash}
        onNavigate={handleNavigate}
      />
    </>
  )
}

/** 本地内置书阅读视图：消费 createLocalExPubBookSource 书源，零外部服务器即开即读 */
function LocalBookDevReaderView(props: {
  entry: I_LocalBookDevEntry
  chapterSlug?: string
  articleSlug?: string
}) {
  const { entry, chapterSlug, articleSlug } = props
  const navigate = useNavigate()
  const location = useLocation()

  const lastKeyRef = useRef<string | null>(null)
  useEffect(() => {
    const viewKey = `${entry.id}:${defaultTo(chapterSlug, '')}:${defaultTo(articleSlug, '')}:${location.hash}`
    if (lastKeyRef.current === viewKey) return
    lastKeyRef.current = viewKey

    if (location.hash.length <= 1) {
      window.scrollTo({ top: 0 })
    }
  }, [entry.id, chapterSlug, articleSlug, location.hash])

  const handleNavigate = useCallback(
    (target: ExPubBookNavigateTarget) => {
      const hashPart = isNotNil(target.hash) && target.hash.length > 0 ? `#${target.hash}` : ''
      navigate(
        `/book-dev/${encodeURIComponent(entry.id)}/${encodeURIComponent(target.chapterSlug)}/${encodeURIComponent(target.articleSlug)}${hashPart}`,
      )
    },
    [entry.id, navigate],
  )

  return (
    <>
      <ExPubNavbarSlot name="actions">
        <ExPubNavbarButton
          label="返回示例文件列表"
          variant="pill"
          onClick={() => navigate('/book-dev')}
        >
          <span className="inline-flex items-center gap-1.5 text-xs">
            <ArrowLeft className="size-3.5" />
            <span>示例文件</span>
          </span>
        </ExPubNavbarButton>
      </ExPubNavbarSlot>

      <ExPubBookReader
        key={entry.id}
        source={entry.source}
        chapterSlug={chapterSlug}
        articleSlug={articleSlug}
        hash={location.hash}
        onNavigate={handleNavigate}
      />
    </>
  )
}

/** 展架上的本地内置书：定制精装封面 + 下方对齐铭牌与 local 徽标胶囊 */
function LocalBookShelfExhibit(props: {
  entry: I_LocalBookDevEntry
  paletteIndex: number
  onOpen: () => void
}) {
  const { entry, paletteIndex, onOpen } = props
  const { CoverComponent } = entry
  const shortSlug = entry.slug.replace(/^local-/, '')

  return (
    <div className="flex w-[184px] flex-col items-center">
      <BookSpecimenCover
        paletteIndex={paletteIndex}
        title={entry.title}
        chapterCount={entry.chapterCount}
        articleCount={entry.articleCount}
        coverBg={entry.coverBg}
        backBg={entry.backBg}
        isLightCover={entry.isLightCover}
        coverArt={
          <CoverComponent
            title={entry.title}
            subtitle={entry.subtitle}
            edition={entry.edition}
            chapterCount={entry.chapterCount}
            articleCount={entry.articleCount}
          />
        }
        onClick={onOpen}
      />

      {/* 展台书名与 jb-mono 本地标识 */}
      <div className="mt-4 flex w-full flex-col items-center text-center">
        <button
          type="button"
          onClick={onOpen}
          title={entry.description}
          className="max-w-full cursor-pointer truncate text-[14.5px] leading-snug font-semibold tracking-tight text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline"
        >
          {entry.title}
        </button>

        <span
          title={`本地随站打包书源：${entry.slug}`}
          className="code-font-family mt-1 inline-flex max-w-full items-center justify-center rounded-md px-2 py-0.5 text-[11.5px] text-muted-foreground/85"
        >
          <span className="truncate">local://{shortSlug}</span>
        </span>

        {/* 与远端书等高的轻质玻璃状态胶囊 */}
        <div className="mt-2.5 inline-flex items-center gap-0.5 rounded-full border border-border/70 bg-card/80 px-1.5 py-0.5 shadow-2xs backdrop-blur-xs">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-[11px] font-medium text-foreground/85">
            {entry.isEncrypted === true ? (
              <>
                <Lock
                  aria-hidden
                  className={`size-3 ${
                    entry.encryptionScope === 'book'
                      ? 'text-rose-500'
                      : entry.encryptionScope === 'article'
                        ? 'text-cyan-500'
                        : 'text-amber-500'
                  }`}
                />
                <span>
                  {entry.encryptionScope === 'book'
                    ? '全书锁'
                    : entry.encryptionScope === 'article'
                      ? '单篇锁'
                      : '分章锁'}
                </span>
              </>
            ) : (
              <>
                <span aria-hidden className="size-1.5 rounded-full bg-sky-500" />
                <span>本地</span>
              </>
            )}
          </span>
          <span className="mx-0.5 h-3 w-px bg-border/80" aria-hidden />
          <button
            type="button"
            onClick={onOpen}
            title={`打开「${entry.title}」`}
            className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] text-muted-foreground/85 transition-colors hover:bg-muted/80 hover:text-foreground"
          >
            <BookOpen className="size-3" />
            <span>阅读</span>
          </button>
        </div>
      </div>
    </div>
  )
}

/** 展架上的单本书：立体 3D 精装书 + 下方通透展台铭牌（书名、jb-mono 源地址、轻量胶囊操控条） */
function BookShelfExhibit(props: {
  item: I_BookDevSource
  paletteIndex: number
  isBusy: boolean
  onOpen: () => void
  onReprobe: () => void
  onToggleModules: () => void
  onEdit: () => void
  onRemove: () => void
}) {
  const {
    item,
    paletteIndex,
    isBusy,
    onOpen,
    onReprobe,
    onToggleModules,
    onEdit,
    onRemove,
  } = props
  const [isUrlCopied, setIsUrlCopied] = useState(false)

  const displayTitle = defaultTo(item.label, defaultTo(item.title, item.id))
  const originLabel = formatDisplayOrigin(item.baseUrl)

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(item.baseUrl)
      setIsUrlCopied(true)
      toast.success('已复制书包地址')
      setTimeout(() => setIsUrlCopied(false), 1600)
    } catch {
      toast.error('复制失败')
    }
  }

  return (
    <div className="flex w-[184px] flex-col items-center">
      <BookSpecimenCover
        paletteIndex={paletteIndex}
        title={displayTitle}
        baseUrl={item.baseUrl}
        icon={item.icon}
        chapterCount={defaultTo(item.chapterCount, 0)}
        articleCount={defaultTo(item.articleCount, 0)}
        badgeText={item.isRemoteModulesAllowed ? 'REMOTE' : 'STATIC'}
        onClick={onOpen}
      />

      {/* 展台书名与 jb-mono 源地址 */}
      <div className="mt-4 flex w-full flex-col items-center text-center">
        <button
          type="button"
          onClick={onOpen}
          title={defaultTo(item.description, displayTitle)}
          className="max-w-full cursor-pointer truncate text-[14.5px] leading-snug font-semibold tracking-tight text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:underline"
        >
          {displayTitle}
        </button>

        <button
          type="button"
          onClick={() => void handleCopyUrl()}
          title={`点击复制完整地址：${item.baseUrl}`}
          className="group/url relative mt-1 inline-flex max-w-full cursor-pointer items-center justify-center rounded-md px-2 py-0.5 text-muted-foreground/85 transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <span className="code-font-family truncate text-[11.5px]">{originLabel}</span>
          {isUrlCopied ? (
            <Check className="absolute -right-3.5 size-3 shrink-0 text-emerald-500" />
          ) : (
            <Copy className="absolute -right-3.5 size-2.5 shrink-0 opacity-0 transition-opacity group-hover/url:opacity-75" />
          )}
        </button>

        {/* 轻质玻璃操控胶囊：模式开关 + 刷新 / 备注 / 移除 */}
        <div className="mt-2.5 inline-flex items-center gap-0.5 rounded-full border border-border/70 bg-card/80 px-1.5 py-0.5 shadow-2xs backdrop-blur-xs">
          <button
            type="button"
            onClick={onToggleModules}
            title={
              item.isRemoteModulesAllowed
                ? '交互组件已开启；点击切回仅静态 JSON'
                : '仅静态 JSON 模式；点击开启交互组件'
            }
            className="inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[11px] font-medium text-foreground/85 transition-colors hover:bg-muted/80"
          >
            <span
              aria-hidden
              className={`size-1.5 rounded-full ${
                item.isRemoteModulesAllowed ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span>{item.isRemoteModulesAllowed ? '交互' : '静态'}</span>
          </button>

          <span className="mx-0.5 h-3 w-px bg-border/80" aria-hidden />

          <button
            type="button"
            disabled={isBusy}
            onClick={onReprobe}
            title="刷新 manifest.json 目录统计"
            aria-label={`刷新「${displayTitle}」目录`}
            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground/75 transition-colors hover:bg-muted/80 hover:text-foreground disabled:opacity-50"
          >
            <RefreshCw className={`size-3 ${isBusy ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onEdit}
            title="编辑显示名称"
            aria-label={`编辑「${displayTitle}」备注`}
            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground/75 transition-colors hover:bg-muted/80 hover:text-foreground"
          >
            <Pencil className="size-3" />
          </button>

          <button
            type="button"
            onClick={onRemove}
            title="从书架移除"
            aria-label={`移除「${displayTitle}」`}
            className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted-foreground/75 transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-3" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function BookDev() {
  const { sourceId, chapterSlug, articleSlug } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlInputRef = useRef<HTMLInputElement>(null)
  const { sources, upsertFromProbe, toggleRemoteModules, updateLabel, removeSource } =
    useBookDevStore()

  const activeTab = searchParams.get('tab') === 'connect' ? 'connect' : 'examples'
  const handleTabChange = (nextTab: string) => {
    if (nextTab === 'connect') {
      setSearchParams({ tab: 'connect' }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  const [urlInput, setUrlInput] = useState('')
  const [isConnecting, setIsConnecting] = useState(false)
  const [isRefreshingAll, setIsRefreshingAll] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)
  const [probingId, setProbingId] = useState<string | null>(null)
  const [isCliCopied, setIsCliCopied] = useState(false)
  const [editingItem, setEditingItem] = useState<I_BookDevSource | null>(null)
  const [editingLabel, setEditingLabel] = useState('')

  const decodedSourceId = isNotNil(sourceId) ? decodeURIComponent(sourceId) : void 0
  const activeLocalEntry = isNotNil(decodedSourceId)
    ? findLocalBookDevEntry(decodedSourceId)
    : void 0
  const activeItem = isNotNil(decodedSourceId)
    ? sources.find((item) => item.id === decodedSourceId)
    : void 0

  const handleProbeSuccess = useCallback(
    (probe: I_BookDevProbeResult) => {
      upsertFromProbe({
        probe,
        label: activeItem?.label,
        isRemoteModulesAllowed: activeItem?.isRemoteModulesAllowed,
      })
    },
    [activeItem?.isRemoteModulesAllowed, activeItem?.label, upsertFromProbe],
  )

  const connectUrl = useCallback(
    async (rawUrl: string) => {
      setConnectError(null)
      setIsConnecting(true)
      try {
        const probe = await probeExPubBookManifest(rawUrl)
        const saved = upsertFromProbe({
          probe,
          isRemoteModulesAllowed: true,
        })
        setUrlInput('')
        navigate(`/book-dev/${encodeURIComponent(saved.id)}`)
      } catch (err: unknown) {
        setConnectError(err instanceof Error ? err.message : String(err))
      } finally {
        setIsConnecting(false)
      }
    },
    [navigate, upsertFromProbe],
  )

  // 阅读预览态：/book-dev/:sourceId/...（优先匹配内置本地书，再匹配已接入远端书源）
  if (isNotNil(sourceId)) {
    const decodedId = decodeURIComponent(sourceId)

    if (isNotNil(activeLocalEntry)) {
      return (
        <LocalBookDevReaderView
          entry={activeLocalEntry}
          chapterSlug={chapterSlug}
          articleSlug={articleSlug}
        />
      )
    }

    if (isNil(activeItem)) {
      return (
        <section className="w-full px-4 py-20">
          <div className="mx-auto max-w-sm">
            <Empty className="border-0 bg-transparent">
              <EmptyIcon className="size-16 rounded-2xl border border-border/80 bg-card/85 shadow-xs backdrop-blur-xs">
                <BookDevIcon className="size-10" />
              </EmptyIcon>
              <EmptyHeader>
                <EmptyTitle>未找到书包「{decodedId}」</EmptyTitle>
                <EmptyDescription>
                  该书包可能已被移除，请返回 ExPubBook开发 书架重新接入。
                </EmptyDescription>
              </EmptyHeader>
              <EmptyActions>
                <Button type="button" size="sm" onClick={() => navigate('/book-dev')}>
                  <ArrowLeft className="size-3.5" />
                  <span>返回 ExPubBook开发</span>
                </Button>
              </EmptyActions>
            </Empty>
          </div>
        </section>
      )
    }

    return (
      <BookDevReaderView
        item={activeItem}
        chapterSlug={chapterSlug}
        articleSlug={articleSlug}
        onProbeSuccess={handleProbeSuccess}
      />
    )
  }

  const handleConnectSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    void connectUrl(urlInput.trim().length > 0 ? urlInput : DEFAULT_LOCAL_BOOK_URL)
  }

  const handleReprobeCard = async (item: I_BookDevSource) => {
    setConnectError(null)
    setProbingId(item.id)
    try {
      const probe = await probeExPubBookManifest(item.baseUrl)
      upsertFromProbe({
        probe,
        label: item.label,
        isRemoteModulesAllowed: item.isRemoteModulesAllowed,
      })
      toast.success(`已刷新「${defaultTo(item.label, defaultTo(item.title, item.id))}」`)
    } catch (err: unknown) {
      setConnectError(err instanceof Error ? err.message : String(err))
    } finally {
      setProbingId(null)
    }
  }

  const handleRefreshAll = async () => {
    if (sources.length === 0 || isRefreshingAll) return
    setConnectError(null)
    setIsRefreshingAll(true)
    let successCount = 0
    let failCount = 0
    await Promise.all(
      sources.map(async (item) => {
        try {
          const probe = await probeExPubBookManifest(item.baseUrl)
          upsertFromProbe({
            probe,
            label: item.label,
            isRemoteModulesAllowed: item.isRemoteModulesAllowed,
          })
          successCount += 1
        } catch {
          failCount += 1
        }
      }),
    )
    setIsRefreshingAll(false)
    if (failCount === 0) {
      toast.success(`已刷新全部 ${successCount} 本书包`)
    } else {
      toast.error(`刷新完成：${successCount} 本成功，${failCount} 本失败`)
    }
  }

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(PREVIEW_CLI_COMMAND)
      setIsCliCopied(true)
      toast.success('已复制启动命令')
      setTimeout(() => setIsCliCopied(false), 1600)
    } catch {
      toast.error('复制失败')
    }
  }

  const handleOpenEdit = (item: I_BookDevSource) => {
    setEditingItem(item)
    setEditingLabel(defaultTo(item.label, ''))
  }

  const handleSaveEdit = (event: React.FormEvent) => {
    event.preventDefault()
    if (isNil(editingItem)) return
    updateLabel({ sourceId: editingItem.id, label: editingLabel })
    toast.success('已更新显示名称')
    setEditingItem(null)
  }

  const handleRemoveItem = (item: I_BookDevSource) => {
    const title = defaultTo(item.label, defaultTo(item.title, item.id))
    removeSource(item.id)
    toast.success(`已移除「${title}」`)
  }

  const handleFocusConnectBar = () => {
    urlInputRef.current?.focus()
    urlInputRef.current?.select()
  }

  return (
    <PageContainer width="default" className="gap-5 pt-3 pb-16">
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <div className="mx-auto w-full max-w-2xl">
          <TabsList
            size="lg"
            className="grid h-11 w-full grid-cols-2 rounded-xl border border-border/80 bg-muted/75 p-1 shadow-xs/5 [&_[data-slot=tabs-indicator]]:rounded-lg [&_[data-slot=tabs-indicator]]:shadow-xs [&_[data-slot=tabs-indicator]]:ring-1 [&_[data-slot=tabs-indicator]]:ring-border/50"
          >
            <TabsTrigger
              value="examples"
              className="gap-1.5 rounded-lg px-1.5 text-xs font-medium sm:gap-2 sm:px-2 sm:text-[13.5px]"
            >
              <BookOpen className="size-4 shrink-0 opacity-80 transition-opacity group-data-active:opacity-100" />
              <span className="truncate">示例文件</span>
              <Badge
                variant="secondary"
                size="sm"
                className="bg-foreground/8 text-muted-foreground group-data-active:bg-info/15 group-data-active:text-info-foreground"
              >
                {LOCAL_BOOK_DEV_ENTRIES.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger
              value="connect"
              className="gap-1.5 rounded-lg px-1.5 text-xs font-medium sm:gap-2 sm:px-2 sm:text-[13.5px]"
            >
              <Globe className="size-4 shrink-0 opacity-80 transition-opacity group-data-active:opacity-100" />
              <span className="truncate">开发连接</span>
              <Badge
                variant="secondary"
                size="sm"
                className="bg-foreground/8 text-muted-foreground group-data-active:bg-success/15 group-data-active:text-success-foreground"
              >
                {sources.length}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* 左 Tab：示例文件（随站内置的 ExPubBook 样例书架） */}
        <TabsContent value="examples" className="mt-6">
          <div className="flex w-full flex-wrap items-start justify-center gap-x-10 gap-y-12">
            {LOCAL_BOOK_DEV_ENTRIES.map((entry, index) => (
              <LocalBookShelfExhibit
                key={entry.id}
                entry={entry}
                paletteIndex={index}
                onOpen={() => navigate(`/book-dev/${encodeURIComponent(entry.id)}`)}
              />
            ))}
          </div>
        </TabsContent>

        {/* 右 Tab：开发连接（接入本地 / 远端 dist-book/ 静态书包） */}
        <TabsContent value="connect" className="mt-5">
          <div className="mx-auto flex w-full flex-col items-center">
            {/* 地址输入栏（链接与输入一律使用 guohub-fonts jb-mono） */}
            <form onSubmit={handleConnectSubmit} className="w-full max-w-2xl">
              <div className="flex items-center gap-2 rounded-2xl border border-border/85 bg-card/85 p-1.5 pl-4 shadow-xs backdrop-blur-md transition-all focus-within:border-primary/50 focus-within:bg-card focus-within:ring-4 focus-within:ring-primary/10">
                <Globe className="size-4 shrink-0 text-muted-foreground/70" aria-hidden />
                <input
                  ref={urlInputRef}
                  id="book-dev-url"
                  type="text"
                  spellCheck={false}
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={DEFAULT_LOCAL_BOOK_URL}
                  aria-label="ExPubBook 静态产物地址"
                  className="code-font-family h-9 min-w-0 flex-1 bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground/55"
                />
                {urlInput.length > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setUrlInput('')}
                    aria-label="清空地址"
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </Button>
                ) : null}
                <Button
                  type="submit"
                  disabled={isConnecting}
                  className="shrink-0 rounded-xl px-4"
                >
                  {isConnecting ? (
                    <RefreshCw className="size-3.5 animate-spin" />
                  ) : (
                    <Plus className="size-3.5" />
                  )}
                  <span>{isConnecting ? '连接中' : '连接'}</span>
                </Button>
              </div>

              {/* 轻声指令行：浮在通透底图上，无沉重底栏 */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-muted-foreground/85">
                <button
                  type="button"
                  onClick={() => void handleCopyCli()}
                  title="点击复制书仓本地静态预览启动命令"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md py-0.5 transition-colors hover:text-foreground"
                >
                  <Terminal className="size-3.5 shrink-0 opacity-65" />
                  <span>本地起服</span>
                  <code className="code-font-family rounded-md bg-card/75 px-1.5 py-0.5 text-[11.5px] text-foreground/90 ring-1 ring-border/70">
                    {PREVIEW_CLI_COMMAND}
                  </code>
                  {isCliCopied ? (
                    <Check className="size-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="size-3 opacity-55" />
                  )}
                </button>

                <div className="flex items-center gap-3">
                  {sources.length > 0 ? (
                    <button
                      type="button"
                      disabled={isRefreshingAll}
                      onClick={() => void handleRefreshAll()}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground/85 transition-colors hover:text-foreground disabled:opacity-50"
                    >
                      <RefreshCw className={`size-3 ${isRefreshingAll ? 'animate-spin' : ''}`} />
                      <span>刷新全部</span>
                    </button>
                  ) : null}
                  {urlInput.trim().length === 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUrlInput(DEFAULT_LOCAL_BOOK_URL)
                        urlInputRef.current?.focus()
                      }}
                      className="code-font-family cursor-pointer text-[11.5px] text-primary/85 transition-colors hover:text-primary"
                    >
                      127.0.0.1:4173
                    </button>
                  ) : null}
                </div>
              </div>
            </form>

            {/* 连接失败诊断提示（标准 coss Alert） */}
            {isNotNil(connectError) ? (
              <Alert variant="error" className="mt-4 w-full max-w-2xl shadow-xs/5">
                <AlertCircle />
                <AlertTitle className="text-error-foreground">连接书包失败</AlertTitle>
                <AlertDescription className="break-all">{connectError}</AlertDescription>
                <AlertAction>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setConnectError(null)}
                    aria-label="关闭错误提示"
                    className="text-error-foreground/75 hover:bg-destructive/10 hover:text-error-foreground"
                  >
                    <X className="size-3.5" />
                  </Button>
                </AlertAction>
              </Alert>
            ) : null}

            {/* 已接入远端书包展架 + 末尾接入书位 */}
            <div className="mt-8 flex w-full flex-wrap items-start justify-center gap-x-10 gap-y-12">
              {sources.map((item, index) => (
                <BookShelfExhibit
                  key={item.id}
                  item={item}
                  paletteIndex={index}
                  isBusy={probingId === item.id || isRefreshingAll}
                  onOpen={() => navigate(`/book-dev/${encodeURIComponent(item.id)}`)}
                  onReprobe={() => void handleReprobeCard(item)}
                  onToggleModules={() => toggleRemoteModules(item.id)}
                  onEdit={() => handleOpenEdit(item)}
                  onRemove={() => handleRemoveItem(item)}
                />
              ))}

              {/* 书架末尾轻量虚线加书位：无远端书时点击直连本地 127.0.0.1:4173，否则聚焦地址栏 */}
              <div className="flex w-[184px] flex-col items-center">
                <button
                  type="button"
                  disabled={isConnecting}
                  onClick={() => {
                    if (sources.length === 0) {
                      setUrlInput(DEFAULT_LOCAL_BOOK_URL)
                      void connectUrl(DEFAULT_LOCAL_BOOK_URL)
                    } else {
                      handleFocusConnectBar()
                    }
                  }}
                  title={
                    sources.length === 0
                      ? '快速探测并打开本地 http://127.0.0.1:4173/ 静态书包'
                      : '在上方地址栏接入另一本 ExPubBook'
                  }
                  className="group flex h-[206px] w-[156px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-l-[2px] rounded-r-[7px] border border-dashed border-border/85 bg-card/40 px-3 text-center text-muted-foreground/80 backdrop-blur-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/45 hover:bg-card/75 hover:text-foreground disabled:opacity-60"
                >
                  <span className="flex size-10 items-center justify-center rounded-full bg-muted/80 text-muted-foreground transition-all duration-300 group-hover:scale-110 group-hover:bg-primary/10 group-hover:text-primary">
                    {isConnecting ? (
                      <RefreshCw className="size-4.5 animate-spin" />
                    ) : (
                      <Plus className="size-4.5" />
                    )}
                  </span>
                  <span className="text-xs font-medium">
                    {sources.length === 0 ? '接入本地服务' : '接入新书包'}
                  </span>
                  {sources.length === 0 ? (
                    <span className="code-font-family rounded-full bg-muted/80 px-2 py-0.5 text-[10.5px] text-muted-foreground">
                      127.0.0.1:4173
                    </span>
                  ) : null}
                </button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* 编辑书包显示备注对话框 */}
      <Dialog
        open={isNotNil(editingItem)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setEditingItem(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSaveEdit}>
            <DialogHeader>
              <DialogTitle>编辑书包备注</DialogTitle>
              <DialogDescription>
                自定义书架上的显示标题，留空将自动沿用{' '}
                <code className="code-font-family rounded bg-muted px-1 py-0.5 text-[11px]">
                  manifest.json
                </code>{' '}
                中的原书名。
              </DialogDescription>
            </DialogHeader>
            <div className="mt-4 space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="book-dev-edit-label" className="text-xs">
                  显示名称
                </Label>
                <Input
                  id="book-dev-edit-label"
                  value={editingLabel}
                  onChange={(e) => setEditingLabel(e.target.value)}
                  placeholder={defaultTo(editingItem?.title, '输入自定义备注名')}
                  autoFocus
                />
              </div>
              {isNotNil(editingItem) ? (
                <div className="space-y-1 rounded-lg bg-muted/50 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>书包地址</span>
                    {isString(editingItem.slug) ? (
                      <span className="code-font-family text-[10.5px] opacity-80">
                        {editingItem.slug}
                      </span>
                    ) : null}
                  </div>
                  <p className="code-font-family truncate text-xs text-foreground/90">
                    {editingItem.baseUrl}
                  </p>
                </div>
              ) : null}
            </div>
            <DialogFooter className="mt-5">
              <Button type="button" variant="outline" onClick={() => setEditingItem(null)}>
                取消
              </Button>
              <Button type="submit">保存名称</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}

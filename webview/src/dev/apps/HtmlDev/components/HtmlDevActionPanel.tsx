/** @jsxImportSource react */
/**
 * html-dev 右栏：文件夹双 Tab（预览 / XRay）+ 通用 HTML/SVG 仿真与出货操作表。
 */
import { useState, type MutableRefObject, type ReactNode } from 'react'
import {
  Check,
  Copy,
  Download,
  FileCode,
  FolderDown,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Shapes,
  SlidersHorizontal,
} from 'lucide-react'
import { HexColorPicker } from 'react-colorful'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  buildDevServerUrl,
  requestExPubHtml,
  sendExPubSvgClock,
  sendExPubXrayUpdate,
  type I_ArticleMeta,
  type I_DevServerEntry,
  type I_DevServerInfo,
} from '@guohub8080/expub-tool/protocol'
import type { I_XrayEntry } from '@guohub8080/expub-tool/xray'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { ButtonGroup, ButtonGroupItem, ButtonTable, ButtonTableRow } from '@shadcn/components/ui/button-group.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@shadcn/components/ui/number-field.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { cn } from '@shadcn/lib/utils'
import PanelTabBar, { EyeIcon } from '@apps/ArticleViewer/components/ActionPanel/PanelTabBar'
import PanelCard from '@apps/ArticleViewer/components/ActionPanel/PanelCard'
import SectionHead from '@apps/ArticleViewer/components/ActionPanel/SectionHead'
import {
  ARTICLE_VIEWER_LAYOUT,
  useArticleViewerStore,
} from '@apps/ArticleViewer/store/useArticleViewerStore'
import { requestDevServerFlatten } from '../services/htmlDevClient'
import type { I_HtmlDevEndpoint, T_HtmlDevPanelTab } from '../store/useHtmlDevStore'
import RemoteXrayInspector from './RemoteXrayInspector'

interface I_HtmlDevActionPanelProps {
  endpoint: I_HtmlDevEndpoint | null
  serverInfo: I_DevServerInfo | null
  ticket: string | null
  entry: I_DevServerEntry | null
  liveMeta: I_ArticleMeta | null
  xrayEntries: I_XrayEntry[]
  panelTab: T_HtmlDevPanelTab
  sectionCollapsed: Record<string, boolean>
  iframeWindowRef: MutableRefObject<Window | null>
  isInDrawer?: boolean
  onChangeTab: (tab: T_HtmlDevPanelTab) => void
  onToggleSection: (props: { key: string; isDefaultCollapsed: boolean }) => void
  onRefreshPreview: () => void
  onSaveToLocalDraft: (props: { title: string; subtitle?: string; html: string }) => void
  onCloseDrawer?: () => void
}

const CANVAS_PRESET_COLORS = [
  { value: 'transparent', label: '透明', display: '#ffffff' },
  { value: '#ffffff', label: '白色', display: '#ffffff' },
  { value: '#f8fafc', label: '浅灰', display: '#f8fafc' },
  { value: '#e2e8f0', label: '灰色', display: '#e2e8f0' },
  { value: '#94a3b8', label: '中灰', display: '#94a3b8' },
  { value: '#475569', label: '深灰', display: '#475569' },
  { value: '#1e293b', label: '暗灰', display: '#1e293b' },
  { value: '#000000', label: '黑色', display: '#000000' },
] as const

const BORDER_PRESET_COLORS = [
  { value: 'transparent', label: '透明', display: '#ffffff' },
  { value: '#ffffff', label: '白色', display: '#ffffff' },
  { value: '#000000', label: '黑色', display: '#000000' },
  { value: '#ef4444', label: '红色', display: '#ef4444' },
  { value: '#3b82f6', label: '蓝色', display: '#3b82f6' },
] as const

const colorBadgeValue = (color: string) => (color.toLowerCase() === 'transparent' ? '—' : color.toUpperCase())

function isLightColor(color: string): boolean {
  const hexMatch = color.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i)
  if (isNil(hexMatch)) return false
  const [, r, g, b] = hexMatch
  return (parseInt(r, 16) * 299 + parseInt(g, 16) * 587 + parseInt(b, 16) * 114) / 1000 > 128
}

export default function HtmlDevActionPanel({
  endpoint,
  serverInfo,
  ticket,
  entry,
  liveMeta,
  xrayEntries,
  panelTab,
  sectionCollapsed,
  iframeWindowRef,
  isInDrawer = false,
  onChangeTab,
  onToggleSection,
  onRefreshPreview,
  onSaveToLocalDraft,
  onCloseDrawer,
}: I_HtmlDevActionPanelProps) {
  const {
    previewWidth,
    setPreviewWidth,
    previewMaxAvailableWidth,
    previewPadding,
    setPreviewPadding,
    previewBorderColor,
    setPreviewBorderColor,
    previewBackgroundColor,
    setPreviewBackgroundColor,
    isSvgMouseBridge,
    setIsSvgMouseBridge,
    isImgPopSim,
    setIsImgPopSim,
    panelSectionCollapsed,
    togglePanelSection,
  } = useArticleViewerStore()

  const [busyAction, setBusyAction] = useState<'rich' | 'html' | 'download' | 'saveDraft' | null>(null)
  const [isCopyRichOk, setIsCopyRichOk] = useState(false)
  const [isCopyHtmlOk, setIsCopyHtmlOk] = useState(false)
  const [isClockFrozen, setIsClockFrozen] = useState(false)
  const [freezeSec, setFreezeSec] = useState(30)

  const resolvedTitle = defaultTo(liveMeta?.title, defaultTo(entry?.title, '未命名条目'))
  const resolvedSubtitle = defaultTo(liveMeta?.subtitle, entry?.subtitle)

  const panelTabs = [
    ['preview', '预览'],
    ['xray', xrayEntries.length > 0 ? `XRay (${xrayEntries.length})` : 'XRay'],
  ] as const

  const panelTabIcons: Readonly<Record<string, ReactNode>> = {
    preview: <EyeIcon />,
    xray: <SlidersHorizontal className="size-3.5" />,
  }

  /** 实时向预览 iframe 请求当前成品 HTML（含当前 XRay 活值）；必要时回退服务端 /flatten */
  const extractLiveHtml = async (): Promise<string | null> => {
    const win = iframeWindowRef.current
    if (isNotNil(win)) {
      const res = await requestExPubHtml({ sourceWindow: win, options: { timeoutMs: 6000 } })
      if (isNotNil(res) && res.html.trim() !== '') {
        return res.html
      }
    }
    if (isNotNil(endpoint) && isNotNil(entry) && serverInfo?.capabilities.flatten === true) {
      const flatRes = await requestDevServerFlatten({
        baseUrl: endpoint.baseUrl,
        entryId: entry.id,
        token: endpoint.token,
        ticket: isNotNil(ticket) ? ticket : void 0,
      })
      if (flatRes.isOk && isNotNil(flatRes.value.html)) {
        return flatRes.value.html
      }
    }
    toast.error('无法提取当前 HTML：请确认预览页已挂载完成')
    return null
  }

  const handleCopyRich = async () => {
    if (isNotNil(busyAction) || isNil(entry)) return
    setBusyAction('rich')
    try {
      const html = await extractLiveHtml()
      if (isNil(html)) return
      const blob = new Blob([html], { type: 'text/html' })
      const plain = new DOMParser().parseFromString(html, 'text/html').body.textContent
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': blob,
          'text/plain': new Blob([defaultTo(plain, '')], { type: 'text/plain' }),
        }),
      ])
      setIsCopyRichOk(true)
      toast.success('已复制富文本 HTML')
      setTimeout(() => setIsCopyRichOk(false), 1200)
    } catch {
      toast.error('复制富文本失败')
    } finally {
      setBusyAction(null)
    }
  }

  const handleCopyHtml = async () => {
    if (isNotNil(busyAction) || isNil(entry)) return
    setBusyAction('html')
    try {
      const html = await extractLiveHtml()
      if (isNil(html)) return
      await navigator.clipboard.writeText(html)
      setIsCopyHtmlOk(true)
      toast.success('已复制静态 HTML 源码')
      setTimeout(() => setIsCopyHtmlOk(false), 1200)
    } catch {
      toast.error('复制源码失败')
    } finally {
      setBusyAction(null)
    }
  }

  const handleDownloadHtml = async () => {
    if (isNotNil(busyAction) || isNil(entry)) return
    setBusyAction('download')
    try {
      const html = await extractLiveHtml()
      if (isNil(html)) return
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${entry.id}.html`
      anchor.click()
      URL.revokeObjectURL(url)
      toast.success(`已导出 ${entry.id}.html`)
    } finally {
      setBusyAction(null)
    }
  }

  const handleSaveToLocalDraft = async () => {
    if (isNotNil(busyAction) || isNil(entry)) return
    setBusyAction('saveDraft')
    try {
      const html = await extractLiveHtml()
      if (isNil(html)) return
      onSaveToLocalDraft({
        title: resolvedTitle,
        subtitle: resolvedSubtitle,
        html,
      })
    } finally {
      setBusyAction(null)
    }
  }

  const handleToggleSvgClock = async (nextFreeze: boolean) => {
    const win = iframeWindowRef.current
    if (isNil(win)) return
    const res = await sendExPubSvgClock({
      sourceWindow: win,
      request: nextFreeze ? { action: 'freeze', sec: freezeSec } : { action: 'unfreeze' },
    })
    if (isNil(res)) {
      toast.error('目标预览页未响应 SVG 时钟指令')
      return
    }
    setIsClockFrozen(nextFreeze)
    toast.success(nextFreeze ? `已冻结 ${res.applied} 个 SVG（${freezeSec}s）` : `已恢复 ${res.applied} 个 SVG 动画`)
  }

  const handleXrayPatch = ({ key, patch }: { key: string; patch: Record<string, unknown> }) => {
    const win = iframeWindowRef.current
    if (isNil(win)) return
    void sendExPubXrayUpdate({
      sourceWindow: win,
      request: { action: 'patch', key, patch },
    })
  }

  const handleXrayReset = (key: string) => {
    const win = iframeWindowRef.current
    if (isNil(win)) return
    void sendExPubXrayUpdate({
      sourceWindow: win,
      request: { action: 'reset', key },
    }).then((res) => {
      if (res?.isApplied === true) toast.success(`已重置 ${key}`)
    })
  }

  const isSvgCollapsed = defaultTo(sectionCollapsed.svgSim, true)

  return (
    <div className="flex min-h-0 flex-col">
      <PanelTabBar
        activeTab={panelTab}
        onTabChange={(next) => onChangeTab(next as T_HtmlDevPanelTab)}
        tabs={panelTabs}
        tabIcons={panelTabIcons}
        isMobileDrawer={isInDrawer}
        onClose={isInDrawer ? onCloseDrawer : void 0}
      />

      <PanelCard className={isInDrawer ? 'rounded-none border-0 bg-transparent' : void 0}>
        <div className="min-h-0 flex-1 overflow-y-auto pt-4 pb-0">
          {panelTab === 'preview' ? (
            <div className="space-y-3">
              {/* 当前条目与服务器信息 */}
              {isNotNil(entry) && (
                <div className="space-y-1.5 border-b px-5 pb-3">
                  <div className="truncate text-xs font-semibold text-foreground" title={resolvedTitle}>
                    {resolvedTitle}
                  </div>
                  <div
                    className="truncate font-mono text-[10px] text-indigo-600 dark:text-indigo-400"
                    title={
                      isNotNil(endpoint)
                        ? buildDevServerUrl({
                            baseUrl: endpoint.baseUrl,
                            path: entry.previewPath,
                            ticket: isNotNil(ticket) ? ticket : void 0,
                          })
                        : entry.previewPath
                    }
                  >
                    {entry.previewPath}
                  </div>
                  {isNotNil(entry.sourcePath) && (
                    <div className="truncate font-mono text-[10px] text-muted-foreground" title={entry.sourcePath}>
                      {entry.sourcePath}
                    </div>
                  )}
                  {isNotNil(serverInfo) && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {serverInfo.capabilities.hmr && (
                        <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">HMR</Badge>
                      )}
                      {serverInfo.capabilities.xray && (
                        <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">XRay</Badge>
                      )}
                      {serverInfo.capabilities.flatten && (
                        <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">服务端拍平</Badge>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 内容宽度 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead
                  title="内容宽度"
                  value={previewWidth}
                  isCollapsed={panelSectionCollapsed.width !== false}
                  onToggle={() => togglePanelSection('width')}
                />
                {panelSectionCollapsed.width === false && (
                  <div className="space-y-3">
                    <Slider
                      value={[previewWidth]}
                      onValueChange={(v: number[]) => setPreviewWidth(defaultTo(v[0], previewWidth))}
                      min={ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}
                      max={previewMaxAvailableWidth}
                      step={5}
                      className="w-full"
                    />
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}px</span>
                      <span>{previewMaxAvailableWidth}px</span>
                    </div>
                  </div>
                )}
              </div>

              {/* 内容边距 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead
                  title="内容边距"
                  value={previewPadding}
                  isCollapsed={panelSectionCollapsed.padding !== false}
                  onToggle={() => togglePanelSection('padding')}
                />
                {panelSectionCollapsed.padding === false && (
                  <Slider
                    value={[previewPadding]}
                    onValueChange={(v: number[]) => setPreviewPadding(defaultTo(v[0], previewPadding))}
                    min={0}
                    max={40}
                    step={2}
                    className="w-full"
                  />
                )}
              </div>

              {/* 画布背景色 */}
              <div className="space-y-3 border-b px-5 pb-3">
                <SectionHead
                  title="画布底色"
                  value={colorBadgeValue(previewBackgroundColor)}
                  isCollapsed={panelSectionCollapsed.bg !== false}
                  onToggle={() => togglePanelSection('bg')}
                />
                {panelSectionCollapsed.bg === false && (
                  <div className="grid grid-cols-5 gap-2">
                    {CANVAS_PRESET_COLORS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setPreviewBackgroundColor(preset.value)}
                        className={cn(
                          'relative h-7 cursor-pointer rounded border transition-all',
                          previewBackgroundColor === preset.value ? 'ring-2 ring-primary ring-offset-1' : 'border-border',
                        )}
                        style={{ backgroundColor: preset.display }}
                        title={preset.label}
                      >
                        {preset.value === 'transparent' && (
                          <span className="absolute inset-0 flex items-center justify-center text-[10px] text-rose-500">✕</span>
                        )}
                        {previewBackgroundColor === preset.value && preset.value !== 'transparent' && (
                          <Check className={cn('mx-auto size-3.5', isLightColor(preset.value) ? 'text-slate-900' : 'text-white')} />
                        )}
                      </button>
                    ))}
                    <Popover>
                      <PopoverTrigger asChild>
                        <button
                          type="button"
                          className="h-7 cursor-pointer rounded border border-dashed border-border text-[10px] text-muted-foreground hover:text-foreground"
                          title="自定义底色"
                        >
                          自选
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-3" align="end">
                        <div className="space-y-2">
                          <HexColorPicker
                            color={previewBackgroundColor === 'transparent' ? '#ffffff' : previewBackgroundColor}
                            onChange={(c) => setPreviewBackgroundColor(c)}
                            style={{ width: '210px', height: '160px' }}
                          />
                          <Input
                            value={previewBackgroundColor}
                            onChange={(e) => setPreviewBackgroundColor(e.target.value)}
                            className="h-8 font-mono text-xs"
                          />
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                )}
              </div>

              {/* 内容边框 */}
              <div className="space-y-3 border-b px-5 pb-3">
                <SectionHead
                  title="内容边框"
                  value={colorBadgeValue(previewBorderColor)}
                  isCollapsed={panelSectionCollapsed.border !== false}
                  onToggle={() => togglePanelSection('border')}
                />
                {panelSectionCollapsed.border === false && (
                  <div className="grid grid-cols-5 gap-2">
                    {BORDER_PRESET_COLORS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setPreviewBorderColor(preset.value)}
                        className={cn(
                          'relative h-7 cursor-pointer rounded border transition-all',
                          previewBorderColor === preset.value ? 'ring-2 ring-primary ring-offset-1' : 'border-border',
                        )}
                        style={{ backgroundColor: preset.display }}
                        title={preset.label}
                      >
                        {preset.value === 'transparent' && (
                          <span className="absolute inset-0 flex items-center justify-center text-[10px] text-rose-500">✕</span>
                        )}
                        {previewBorderColor === preset.value && preset.value !== 'transparent' && (
                          <Check className={cn('mx-auto size-3.5', isLightColor(preset.value) ? 'text-slate-900' : 'text-white')} />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 交互仿真与 SVG 时钟控制 */}
              <div className="space-y-3 border-b px-5 pb-3">
                <SectionHead
                  title="交互与 SVG 仿真"
                  icon={<Shapes className="size-3.5 text-muted-foreground" />}
                  isCollapsed={isSvgCollapsed}
                  onToggle={() => onToggleSection({ key: 'svgSim', isDefaultCollapsed: true })}
                />
                {!isSvgCollapsed && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="htmldev-img-pop" className="cursor-pointer text-xs text-muted-foreground">
                        图片点击弹出模拟
                      </Label>
                      <Switch id="htmldev-img-pop" checked={isImgPopSim} onCheckedChange={setIsImgPopSim} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="htmldev-touch-bridge" className="cursor-pointer text-xs text-muted-foreground">
                        鼠标合成触摸（Touch）
                      </Label>
                      <Switch
                        id="htmldev-touch-bridge"
                        checked={isSvgMouseBridge}
                        onCheckedChange={setIsSvgMouseBridge}
                      />
                    </div>
                    <div className="space-y-2 rounded-lg border border-border/80 bg-muted/25 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">SVG 时钟定格（秒）</span>
                        <NumberField
                          value={freezeSec}
                          min={0}
                          max={600}
                          step={1}
                          onValueChange={(v) => {
                            if (isNotNil(v) && Number.isFinite(v)) setFreezeSec(v)
                          }}
                          className="w-24"
                        >
                          <NumberFieldGroup className="h-7.5">
                            <NumberFieldInput className="font-mono text-xs" />
                            <NumberFieldIncrement className="w-6" />
                            <NumberFieldDecrement className="w-6" />
                          </NumberFieldGroup>
                        </NumberField>
                      </div>
                      <ButtonGroup>
                        <ButtonGroupItem
                          className="h-7.5 text-xs"
                          disabled={isNil(entry)}
                          onClick={() => void handleToggleSvgClock(!isClockFrozen)}
                        >
                          {isClockFrozen ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
                          <span>{isClockFrozen ? '恢复播放' : '定格动画'}</span>
                        </ButtonGroupItem>
                      </ButtonGroup>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <RemoteXrayInspector
              entries={xrayEntries}
              onPatch={handleXrayPatch}
              onReset={handleXrayReset}
            />
          )}
        </div>

        {/* 贴底通用出货操作表 */}
        <div className="shrink-0">
          <ButtonTable>
            <ButtonTableRow>
              <Button
                type="button"
                variant="ghost"
                className="h-10 rounded-none text-xs"
                disabled={isNil(entry)}
                onClick={onRefreshPreview}
              >
                <RotateCcw className="size-3.5" />
                <span>刷新预览</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-10 rounded-none text-xs"
                disabled={isNil(entry) || isNotNil(busyAction)}
                onClick={() => void handleDownloadHtml()}
              >
                {busyAction === 'download' ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                <span>导出 .html</span>
              </Button>
            </ButtonTableRow>
            <ButtonTableRow>
              <Button
                type="button"
                variant="ghost"
                className="h-11 rounded-none text-xs"
                disabled={isNil(entry) || isNotNil(busyAction)}
                onClick={() => void handleCopyRich()}
              >
                {busyAction === 'rich' ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : isCopyRichOk ? (
                  <Check className="size-3.5 text-emerald-600" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                <span>复制富文本</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-11 rounded-none text-xs"
                disabled={isNil(entry) || isNotNil(busyAction)}
                onClick={() => void handleCopyHtml()}
              >
                {busyAction === 'html' ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : isCopyHtmlOk ? (
                  <Check className="size-3.5 text-emerald-600" />
                ) : (
                  <FileCode className="size-3.5" />
                )}
                <span>复制 HTML</span>
              </Button>
            </ButtonTableRow>
            <ButtonTableRow>
              <Button
                type="button"
                variant="ghost"
                className="col-span-2 h-10 w-full rounded-none text-xs text-primary hover:text-primary"
                disabled={isNil(entry) || isNotNil(busyAction)}
                onClick={() => void handleSaveToLocalDraft()}
              >
                {busyAction === 'saveDraft' ? <Loader2 className="size-3.5 animate-spin" /> : <FolderDown className="size-3.5" />}
                <span>转存到本地草稿箱</span>
              </Button>
            </ButtonTableRow>
          </ButtonTable>
        </div>
      </PanelCard>
    </div>
  )
}

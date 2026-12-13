/** @jsxImportSource react */
/**
 * 本地草稿箱右栏：100% 沿用原 ArticleViewer ActionPanel 的异形文件夹 Tab（PanelTabBar + PanelCard）、
 * 可折叠区块头（SectionHead）、6 列色板 + HexColorPicker、封面双比例裁剪弹窗、SVG 触摸/冻结与贴底 ButtonTable。
 *
 * 三枚 Tab：
 * - 节点：当前选中 JSON 节点的可视化属性与 !important 检查器（NodeStyleInspector）；
 * - 草稿：标题/摘要/所属本地分组、2.35:1 & 1:1 封面裁剪、HTML/JSON 源码双向编辑、SVG 专属配置；
 * - 预览：画布宽度/内边距/背景色/虚线边框/画布点击选节点/图片弹出模拟。
 */
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import {
  Check,
  Copy,
  Crop,
  FileCode,
  FileJson,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Shapes,
  Text,
  Trash2,
  Type,
} from 'lucide-react'
import { HexColorPicker } from 'react-colorful'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { ButtonGroup, ButtonGroupItem, ButtonTable, ButtonTableRow } from '@shadcn/components/ui/button-group.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@shadcn/components/ui/select.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { NumberField, NumberFieldDecrement, NumberFieldGroup, NumberFieldIncrement, NumberFieldInput } from '@shadcn/components/ui/number-field.tsx'
import { cn } from '@shadcn/lib/utils'
import PanelTabBar, { DocPenIcon, EyeIcon } from '@apps/ArticleViewer/components/ActionPanel/PanelTabBar'
import PanelCard from '@apps/ArticleViewer/components/ActionPanel/PanelCard'
import SectionHead from '@apps/ArticleViewer/components/ActionPanel/SectionHead'
import {
  ARTICLE_VIEWER_LAYOUT,
  svgClockRef,
  useArticleViewerStore,
} from '@apps/ArticleViewer/store/useArticleViewerStore'
import { CoverCropEditor } from '@dev/components/wechatCoverCrop/CoverCropEditor'
import { CoverConfigDialog, CoverConfigDialogFooter, CoverSourceRow } from '@dev/components/wechatCoverCrop/CoverConfigDialog'
import { coverPreviewStyle, type CoverCropTuple, type CoverRatioKey } from '@dev/components/wechatCoverCrop/cropModel'
import {
  compileDraftNodesToHtml,
  findNodeById,
  htmlStringToDraftNodes,
  type T_DraftTreeNode,
} from '../model/nodeTree'
import type { I_LocalDraftGroup } from '../store/localGroupStore'
import {
  ensureDraftNodes,
  toWechatArticleJson,
  type I_LocalDraftItem,
  type T_LocalDraftPanelTab,
} from '../store/useLocalDraftStore'
import NodeStyleInspector from './NodeStyleInspector'

interface I_LocalDraftActionPanelProps {
  item: I_LocalDraftItem | undefined
  groups: I_LocalDraftGroup[]
  panelTab: T_LocalDraftPanelTab
  sectionCollapsed: Record<string, boolean>
  selectedNodeId: string | null
  isVisualSelect: boolean
  isInDrawer?: boolean
  onChangeTab: (tab: T_LocalDraftPanelTab) => void
  onToggleDraftSection: (props: { key: string; isDefaultCollapsed: boolean }) => void
  onChangeVisualSelect: (isEnabled: boolean) => void
  onUpdateDraft: (
    id: string,
    patch: Partial<Pick<I_LocalDraftItem, 'groupId' | 'title' | 'subtitle' | 'author' | 'cover' | 'nodes' | 'note'>>,
  ) => void
  onUpdateSelectedNode: (updater: (node: T_DraftTreeNode) => T_DraftTreeNode) => void
  onAddChildSection: () => void
  onDuplicateSelectedNode: () => void
  onDeleteSelectedNode: () => void
  onOpenOutline: () => void
  onInsertQuickFlex: () => void
  onImportHtmlFile: (props: { fileName: string; html: string }) => void
  onRemoveDraft: (id: string) => void
  onCloseDrawer?: () => void
}

/** 节点 Tab 激活图标（沿用 EyeIcon / DocPenIcon 的同系蓝配色） */
function NodeBlocksIcon() {
  return (
    <svg viewBox="0 0 1024 1024" className="h-full w-full" fill="none" aria-hidden="true">
      <rect x="96" y="112" width="384" height="352" rx="80" fill="#0070FF" />
      <rect x="544" y="112" width="384" height="352" rx="80" fill="#19BAF9" />
      <rect x="96" y="560" width="832" height="352" rx="80" fill="#0070FF" />
      <rect x="208" y="696" width="368" height="80" rx="40" fill="#FFFFFF" />
    </svg>
  )
}

const LOCAL_PANEL_TABS = [
  ['node', '节点'],
  ['draft', '草稿'],
  ['preview', '预览'],
] as const

const LOCAL_PANEL_TAB_ICONS: Readonly<Record<string, ReactNode>> = {
  node: <NodeBlocksIcon />,
  draft: <DocPenIcon />,
  preview: <EyeIcon />,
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
  { value: '#ef4444', label: '红色', display: '#ef4444' },
  { value: '#22c55e', label: '绿色', display: '#22c55e' },
  { value: '#3b82f6', label: '蓝色', display: '#3b82f6' },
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

function tryHttpUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  const withScheme = trimmed.startsWith('//')
    ? `https:${trimmed}`
    : /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`
  try {
    const parsed = new URL(withScheme)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

export default function LocalDraftActionPanel({
  item,
  groups,
  panelTab,
  sectionCollapsed,
  selectedNodeId,
  isVisualSelect,
  isInDrawer = false,
  onChangeTab,
  onToggleDraftSection,
  onChangeVisualSelect,
  onUpdateDraft,
  onUpdateSelectedNode,
  onAddChildSection,
  onDuplicateSelectedNode,
  onDeleteSelectedNode,
  onOpenOutline,
  onInsertQuickFlex,
  onImportHtmlFile,
  onRemoveDraft,
  onCloseDrawer,
}: I_LocalDraftActionPanelProps) {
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
    isSvgTimeFreeze,
    setIsSvgTimeFreeze,
    isImgPopSim,
    setIsImgPopSim,
    panelSectionCollapsed,
    togglePanelSection,
    refreshPreview,
    setPreviewScrollRestore,
  } = useArticleViewerStore()

  const nodes = ensureDraftNodes(item)
  const selectedNode = isNotNil(selectedNodeId) ? findNodeById(nodes, selectedNodeId) : void 0
  const compiledHtml = isNotNil(item) ? compileDraftNodesToHtml(nodes) : ''

  const [copying, setCopying] = useState<'rich' | 'html' | null>(null)
  const [isCopyRichOk, setIsCopyRichOk] = useState(false)
  const [isCopyHtmlOk, setIsCopyHtmlOk] = useState(false)
  const [isCopyTitleOk, setIsCopyTitleOk] = useState(false)
  const [isCopySubOk, setIsCopySubOk] = useState(false)
  const [isCopyJsonOk, setIsCopyJsonOk] = useState(false)
  const [isShowDeleteConfirm, setIsShowDeleteConfirm] = useState(false)
  const [freezeSec, setFreezeSec] = useState(30)

  // 源码区（HTML / JSON 切换）
  const [sourceMode, setSourceMode] = useState<'html' | 'json'>('html')
  const [htmlDraftText, setHtmlDraftText] = useState(compiledHtml)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setHtmlDraftText(compiledHtml)
  }, [compiledHtml, item?.id])

  // 封面图设置弹窗（完整复用 CoverCropEditor，落盘到 item.cover）
  const [isShowCoverDialog, setIsShowCoverDialog] = useState(false)
  const [draftCoverUrl, setDraftCoverUrl] = useState('')
  const [draftCoverCrops, setDraftCoverCrops] = useState<Partial<Record<CoverRatioKey, CoverCropTuple>>>({})
  const [coverImgStatus, setCoverImgStatus] = useState<{ state: 'idle' | 'loading' | 'ok' | 'error'; w?: number; h?: number }>({ state: 'idle' })

  const currentCoverUrl = defaultTo(item?.cover?.url, '')
  const currentCoverBig = item?.cover?.crops?.picCrop_235_1
  const currentCoverSmall = item?.cover?.crops?.picCrop_1_1
  const isCurrentCoverValid = isNotNil(tryHttpUrl(currentCoverUrl))
  const resolvedDraftUrl = tryHttpUrl(draftCoverUrl)
  const isDraftUrlInvalid = draftCoverUrl.trim() !== '' && isNil(resolvedDraftUrl)

  const openCoverDialog = () => {
    if (isNil(item)) return
    setDraftCoverUrl(currentCoverUrl)
    setDraftCoverCrops(isNotNil(item.cover?.crops) ? { ...item.cover.crops } : {})
    setCoverImgStatus({ state: isCurrentCoverValid ? 'loading' : 'idle' })
    setIsShowCoverDialog(true)
  }

  const handleCopyRichText = async () => {
    if (isNotNil(copying) || compiledHtml.trim() === '') return
    setCopying('rich')
    try {
      const blob = new Blob([compiledHtml], { type: 'text/html' })
      const plain = new DOMParser().parseFromString(compiledHtml, 'text/html').body.textContent
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': blob,
          'text/plain': new Blob([defaultTo(plain, '')], { type: 'text/plain' }),
        }),
      ])
      setIsCopyRichOk(true)
      toast.success('已复制纯静态富文本，可直接粘贴到公众号编辑器')
      setTimeout(() => setIsCopyRichOk(false), 1200)
    } catch {
      toast.error('复制失败')
    } finally {
      setCopying(null)
    }
  }

  const handleCopyHtml = async () => {
    if (isNotNil(copying) || compiledHtml.trim() === '') return
    setCopying('html')
    try {
      await navigator.clipboard.writeText(compiledHtml)
      setIsCopyHtmlOk(true)
      toast.success('已复制纯净静态 HTML 源码')
      setTimeout(() => setIsCopyHtmlOk(false), 1200)
    } catch {
      toast.error('复制失败')
    } finally {
      setCopying(null)
    }
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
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

  const isMetaCollapsed = defaultTo(sectionCollapsed.draftMeta, false)
  const isCoverCollapsed = defaultTo(sectionCollapsed.draftCover, true)
  const isSourceCollapsed = defaultTo(sectionCollapsed.draftSource, true)
  const isSvgCollapsed = defaultTo(sectionCollapsed.draftSvg, true)

  const articleJsonText = isNotNil(item) ? JSON.stringify(toWechatArticleJson(item), null, 2) : ''

  return (
    <div className="min-h-0 flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept=".html,.htm,text/html"
        className="hidden"
        onChange={(e) => void handleFileChange(e)}
      />

      {/* 与原 ArticleViewer 完全一致的文件夹异形 Tab 骑在 PanelCard 顶部 */}
      <PanelTabBar
        activeTab={panelTab}
        onTabChange={onChangeTab}
        tabs={LOCAL_PANEL_TABS}
        tabIcons={LOCAL_PANEL_TAB_ICONS}
        isMobileDrawer={isInDrawer}
        onClose={isInDrawer ? onCloseDrawer : void 0}
      />

      <PanelCard className={isInDrawer ? 'rounded-none border-0 bg-transparent' : void 0}>
        <div className="min-h-0 flex-1 overflow-y-auto pt-4 pb-0">
          <div className="space-y-3">
            <section className="space-y-3">
              {/* ── Tab 1: 节点（可视化 CSS / Flex / !important 检查器）── */}
              {panelTab === 'node' && (
                isNil(item) ? (
                  <div className="border-b px-5 py-8 text-center text-sm text-muted-foreground">
                    请先新建或选择一条本地草稿
                  </div>
                ) : (
                  <NodeStyleInspector
                    node={selectedNode}
                    sectionCollapsed={sectionCollapsed}
                    onToggleSection={onToggleDraftSection}
                    onUpdateNode={onUpdateSelectedNode}
                    onAddChildSection={onAddChildSection}
                    onDuplicateNode={onDuplicateSelectedNode}
                    onDeleteNode={onDeleteSelectedNode}
                    onOpenOutline={onOpenOutline}
                    onInsertQuickFlex={onInsertQuickFlex}
                  />
                )
              )}

              {/* ── Tab 2: 草稿（基本信息 + 封面裁剪 + HTML/JSON 源码 + SVG 配置）── */}
              {panelTab === 'draft' && (
                isNil(item) ? (
                  <div className="border-b px-5 py-8 text-center text-sm text-muted-foreground">
                    请先新建或选择一条本地草稿
                  </div>
                ) : (
                  <>
                    {/* 基本信息 */}
                    <div className="space-y-3 border-b px-5 pb-3">
                      <SectionHead
                        title="基本信息"
                        isCollapsed={isMetaCollapsed}
                        onToggle={() => onToggleDraftSection({ key: 'draftMeta', isDefaultCollapsed: false })}
                      />
                      {!isMetaCollapsed && (
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <Label className="text-[11px] text-muted-foreground">条目标题</Label>
                            <Input
                              value={item.title}
                              onChange={(e) => onUpdateDraft(item.id, { title: e.target.value })}
                              placeholder="输入条目标题"
                              className="h-8 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] text-muted-foreground">摘要 / 副标题</Label>
                            <Input
                              value={defaultTo(item.subtitle, '')}
                              onChange={(e) => onUpdateDraft(item.id, { subtitle: e.target.value })}
                              placeholder="用于复制摘要与列表展示"
                              className="h-8 text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] text-muted-foreground">所属本地分组</Label>
                            <Select
                              value={item.groupId}
                              onValueChange={(nextGroupId) => onUpdateDraft(item.id, { groupId: nextGroupId })}
                            >
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {groups.map((g) => (
                                  <SelectItem key={g.id} value={g.id} className="text-xs">
                                    {g.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px] text-muted-foreground">备注（可选）</Label>
                            <Input
                              value={defaultTo(item.note, '')}
                              onChange={(e) => onUpdateDraft(item.id, { note: e.target.value })}
                              placeholder="如：待校对、适用活动"
                              className="h-8 text-xs"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 封面图（2.35:1 & 1:1 微信归一化裁剪，同 ArticleViewer） */}
                    <div className="space-y-3 border-b px-5 pb-3">
                      <SectionHead
                        title="封面图"
                        value={isCurrentCoverValid ? '已设置' : '未设置'}
                        isCollapsed={isCoverCollapsed}
                        onToggle={() => onToggleDraftSection({ key: 'draftCover', isDefaultCollapsed: true })}
                      />
                      {!isCoverCollapsed && (
                        <div className="space-y-2.5">
                          <div className="flex gap-3">
                            <div
                              className="flex-[2.35_1_0%] cursor-pointer overflow-hidden rounded-md border bg-muted/40"
                              style={{ aspectRatio: '2.35 / 1' }}
                              onClick={openCoverDialog}
                            >
                              {isCurrentCoverValid ? (
                                isNotNil(currentCoverBig) ? (
                                  <div className="h-full w-full" style={coverPreviewStyle(currentCoverUrl, currentCoverBig)} />
                                ) : (
                                  <img src={currentCoverUrl} alt="封面预览" className="h-full w-full object-cover" />
                                )
                              ) : (
                                <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
                                  <ImageIcon className="size-4 opacity-50" />
                                  <span className="text-[11px]">未设置</span>
                                </div>
                              )}
                            </div>
                            <div
                              className="flex-1 cursor-pointer overflow-hidden rounded-md border bg-muted/40"
                              style={{ aspectRatio: '1 / 1' }}
                              onClick={openCoverDialog}
                            >
                              {isCurrentCoverValid ? (
                                isNotNil(currentCoverSmall) ? (
                                  <div className="h-full w-full" style={coverPreviewStyle(currentCoverUrl, currentCoverSmall)} />
                                ) : (
                                  <img src={currentCoverUrl} alt="封面 1:1 预览" className="h-full w-full object-cover" />
                                )
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                  <ImageIcon className="size-4 opacity-50" />
                                </div>
                              )}
                            </div>
                          </div>
                          <ButtonGroup>
                            <ButtonGroupItem className="h-9" onClick={openCoverDialog}>
                              <Crop className="size-4" />
                              配置封面图
                            </ButtonGroupItem>
                          </ButtonGroup>
                        </div>
                      )}
                    </div>

                    {/* 源码与 JSON 互转 */}
                    <div className="space-y-3 border-b px-5 pb-3">
                      <SectionHead
                        title="源码与 JSON"
                        value={`${compiledHtml.length} 字`}
                        isCollapsed={isSourceCollapsed}
                        onToggle={() => onToggleDraftSection({ key: 'draftSource', isDefaultCollapsed: true })}
                      />
                      {!isSourceCollapsed && (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 rounded-md bg-muted p-0.5 text-xs">
                            <button
                              type="button"
                              onClick={() => setSourceMode('html')}
                              className={cn(
                                'rounded py-1 font-medium transition-colors cursor-pointer',
                                sourceMode === 'html' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground',
                              )}
                            >
                              静态 HTML
                            </button>
                            <button
                              type="button"
                              onClick={() => setSourceMode('json')}
                              className={cn(
                                'rounded py-1 font-medium transition-colors cursor-pointer',
                                sourceMode === 'json' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground',
                              )}
                            >
                              WechatArticle JSON
                            </button>
                          </div>

                          {sourceMode === 'html' ? (
                            <>
                              <Textarea
                                value={htmlDraftText}
                                onChange={(e) => setHtmlDraftText(e.target.value)}
                                rows={7}
                                spellCheck={false}
                                className="font-mono text-[11px] leading-relaxed"
                                placeholder="粘贴静态 HTML 后点击下方「解析到节点树」…"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 w-full text-xs"
                                onClick={() => {
                                  const parsed = htmlStringToDraftNodes(htmlDraftText)
                                  onUpdateDraft(item.id, { nodes: parsed })
                                  toast.success(`已解析为 ${parsed.length} 个顶层节点`)
                                }}
                              >
                                解析 HTML 并更新节点树
                              </Button>
                            </>
                          ) : (
                            <>
                              <Textarea
                                readOnly
                                value={articleJsonText}
                                rows={8}
                                spellCheck={false}
                                className="bg-muted/30 font-mono text-[11px] leading-relaxed"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 w-full gap-1.5 text-xs"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(articleJsonText)
                                    setIsCopyJsonOk(true)
                                    toast.success('已复制 I_WechatArticle JSON')
                                    setTimeout(() => setIsCopyJsonOk(false), 1200)
                                  } catch {
                                    toast.error('复制失败')
                                  }
                                }}
                              >
                                {isCopyJsonOk ? <Check className="size-3.5" /> : <FileJson className="size-3.5" />}
                                {isCopyJsonOk ? '已复制 JSON' : '复制标准文章 JSON'}
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* SVG 专属配置（与 ArticleViewer 完全一致） */}
                    <div className="space-y-4 border-b px-5 pb-3">
                      <SectionHead
                        title="SVG 专属配置"
                        icon={<Shapes className="size-4 text-primary" />}
                        value={`${(isSvgMouseBridge ? 1 : 0) + (isSvgTimeFreeze ? 1 : 0)}/2`}
                        isCollapsed={isSvgCollapsed}
                        onToggle={() => onToggleDraftSection({ key: 'draftSvg', isDefaultCollapsed: true })}
                      />
                      {!isSvgCollapsed && (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="local-svg-mouse-bridge" className="cursor-pointer text-xs text-muted-foreground">
                              {isSvgMouseBridge ? '已开启移动端点击模拟' : '移动端触摸模拟关闭'}
                              <span className="block text-[11px] text-muted-foreground/70">
                                {isSvgMouseBridge ? '点击事件为 touch 触发' : '点击事件作为普通 click'}
                              </span>
                            </Label>
                            <Switch
                              id="local-svg-mouse-bridge"
                              checked={isSvgMouseBridge}
                              onCheckedChange={(v) => setIsSvgMouseBridge(v)}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="local-svg-time-freeze" className="cursor-pointer text-xs text-muted-foreground">
                              {isSvgTimeFreeze ? '已开启冻结时间检查' : '未开启冻结时间功能'}
                              <span className="block text-[11px] text-muted-foreground/70">
                                {isSvgTimeFreeze ? '可定格在点击后第 X 秒检查画面' : '动画将正常播放'}
                              </span>
                            </Label>
                            <Switch
                              id="local-svg-time-freeze"
                              checked={isSvgTimeFreeze}
                              onCheckedChange={(v) => setIsSvgTimeFreeze(v)}
                            />
                          </div>
                          {isSvgTimeFreeze && (
                            <div className="flex items-center gap-2">
                              <NumberField
                                value={freezeSec}
                                onValueChange={(val) => setFreezeSec(Math.max(0, Number(defaultTo(val, 0))))}
                                min={0}
                                step={0.5}
                                className="w-20"
                              >
                                <NumberFieldGroup>
                                  <NumberFieldInput aria-label="冻结秒数" />
                                  <NumberFieldIncrement />
                                  <NumberFieldDecrement />
                                </NumberFieldGroup>
                              </NumberField>
                              <span className="shrink-0 text-sm text-muted-foreground">秒</span>
                              <Button
                                variant="outline"
                                className="flex-1"
                                onClick={() => {
                                  const applied = defaultTo(svgClockRef.current?.freeze({ sec: freezeSec }), 0)
                                  toast.success(applied > 0 ? `已冻结 ${applied} 条 SVG 时间线` : '文中无 SVG 时间线')
                                }}
                              >
                                <Pause className="size-4" />
                                冻结
                              </Button>
                              <Button
                                variant="outline"
                                size="icon"
                                onClick={() => svgClockRef.current?.unfreeze()}
                                aria-label="继续播放"
                              >
                                <Play className="size-4" />
                              </Button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </>
                )
              )}

              {/* ── Tab 3: 预览（100% 沿用 ArticleViewer 预览选项）── */}
              {panelTab === 'preview' && (
                <>
                  <div className="space-y-4 border-b px-5 pb-3">
                    <SectionHead
                      title="内容宽度"
                      value={previewWidth}
                      isCollapsed={panelSectionCollapsed.width !== false}
                      onToggle={() => togglePanelSection('width')}
                    />
                    {panelSectionCollapsed.width === false && (
                      <>
                        <Slider
                          value={[previewWidth]}
                          onValueChange={(value: number[]) => setPreviewWidth(value[0])}
                          min={ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}
                          max={previewMaxAvailableWidth}
                          step={10}
                          className="w-full"
                        />
                        <div className="flex items-center justify-between text-xs text-muted-foreground" style={{ fontFamily: 'var(--expub-code-font-family)' }}>
                          <span>{ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}</span>
                          <span>{previewMaxAvailableWidth}</span>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="space-y-4 border-b px-5 pb-3">
                    <SectionHead
                      title="内边距"
                      value={previewPadding}
                      isCollapsed={panelSectionCollapsed.padding !== false}
                      onToggle={() => togglePanelSection('padding')}
                    />
                    {panelSectionCollapsed.padding === false && (
                      <>
                        <Slider
                          value={[previewPadding]}
                          onValueChange={(value: number[]) => setPreviewPadding(value[0])}
                          min={0}
                          max={100}
                          step={5}
                          className="w-full"
                        />
                        <div className="flex items-center justify-between text-xs text-muted-foreground" style={{ fontFamily: 'var(--expub-code-font-family)' }}>
                          <span>0</span>
                          <span>100</span>
                        </div>
                      </>
                    )}
                  </div>

                  <div className={cn('space-y-4 border-b px-5', panelSectionCollapsed.canvas === false ? 'pb-4' : 'pb-3')}>
                    <SectionHead
                      title="画布颜色"
                      value={colorBadgeValue(previewBackgroundColor)}
                      isCollapsed={panelSectionCollapsed.canvas !== false}
                      onToggle={() => togglePanelSection('canvas')}
                    />
                    {panelSectionCollapsed.canvas === false && (
                      <div className="grid grid-cols-6 gap-2">
                        {CANVAS_PRESET_COLORS.map((color) => (
                          <button
                            key={color.value}
                            type="button"
                            onClick={() => setPreviewBackgroundColor(color.value)}
                            className={`relative aspect-square w-full cursor-pointer rounded-md border-2 transition-all duration-200 hover:scale-105
                              after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                              after:h-1 after:w-3/4 after:rounded-full after:bg-primary after:transition-opacity after:duration-200
                              ${previewBackgroundColor === color.value ? 'after:opacity-100' : 'after:opacity-0'}`}
                            style={{ backgroundColor: color.display, borderColor: 'rgb(226, 232, 240)' }}
                            title={color.label}
                          >
                            {color.value === 'transparent' && (
                              <div
                                className="absolute inset-0 rounded-sm"
                                style={{
                                  backgroundImage:
                                    'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
                                  backgroundSize: '16px 16px',
                                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                                }}
                              />
                            )}
                          </button>
                        ))}
                        <Popover>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              className={`relative aspect-square w-full cursor-pointer overflow-hidden rounded-md border-2 border-dashed transition-all duration-200 hover:scale-105
                                after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                                after:h-1 after:w-3/4 after:rounded-full after:bg-primary after:transition-opacity after:duration-200
                                ${!CANVAS_PRESET_COLORS.some((c) => c.value === previewBackgroundColor) ? 'border-primary/60 after:opacity-100' : 'border-muted-foreground/40 after:opacity-0 hover:border-primary/60'}`}
                              style={{
                                backgroundColor: !CANVAS_PRESET_COLORS.some((c) => c.value === previewBackgroundColor)
                                  ? previewBackgroundColor
                                  : 'transparent',
                              }}
                              title="自定义颜色"
                            >
                              {CANVAS_PRESET_COLORS.some((c) => c.value === previewBackgroundColor) ? (
                                <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1 p-1.5">
                                  <div className="rounded-sm" style={{ backgroundColor: '#ef4444' }} />
                                  <div className="rounded-sm" style={{ backgroundColor: '#22c55e' }} />
                                  <div className="rounded-sm" style={{ backgroundColor: '#3b82f6' }} />
                                  <div className="rounded-sm" style={{ backgroundColor: '#f59e0b' }} />
                                </div>
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <div
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: isLightColor(previewBackgroundColor) ? '#000000' : '#ffffff' }}
                                  />
                                </div>
                              )}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-6" align="center" sideOffset={10}>
                            <div className="flex flex-col items-center space-y-3">
                              <HexColorPicker
                                color={previewBackgroundColor === 'transparent' ? '#ffffff' : previewBackgroundColor}
                                onChange={(c) => setPreviewBackgroundColor(c.toUpperCase())}
                                style={{ width: '240px', height: '180px' }}
                              />
                              <div className="flex items-center gap-2" style={{ width: '240px' }}>
                                <div className="h-10 w-10 shrink-0 rounded border-2 border-border" style={{ backgroundColor: previewBackgroundColor }} />
                                <Input
                                  value={previewBackgroundColor.toUpperCase()}
                                  onChange={(e) => setPreviewBackgroundColor(e.target.value.toUpperCase())}
                                  className="flex-1 font-mono text-sm"
                                />
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    )}
                  </div>

                  <div className={cn('space-y-4 border-b px-5', panelSectionCollapsed.border === false ? 'pb-4' : 'pb-3')}>
                    <SectionHead
                      title="边框颜色"
                      value={colorBadgeValue(previewBorderColor)}
                      isCollapsed={panelSectionCollapsed.border !== false}
                      onToggle={() => togglePanelSection('border')}
                    />
                    {panelSectionCollapsed.border === false && (
                      <div className="grid grid-cols-6 gap-2">
                        {BORDER_PRESET_COLORS.map((color) => (
                          <button
                            key={color.value}
                            type="button"
                            onClick={() => setPreviewBorderColor(color.value)}
                            className={`relative aspect-square w-full cursor-pointer rounded-md border-2 transition-all duration-200 hover:scale-105
                              after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                              after:h-1 after:w-3/4 after:rounded-full after:bg-primary after:transition-opacity after:duration-200
                              ${previewBorderColor === color.value ? 'after:opacity-100' : 'after:opacity-0'}`}
                            style={{ backgroundColor: color.display, borderColor: 'rgb(226, 232, 240)' }}
                            title={color.label}
                          >
                            {color.value === 'transparent' && (
                              <div
                                className="absolute inset-0 rounded-sm"
                                style={{
                                  backgroundImage:
                                    'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)',
                                  backgroundSize: '16px 16px',
                                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                                }}
                              />
                            )}
                          </button>
                        ))}
                        <Popover>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              className={`relative aspect-square w-full cursor-pointer overflow-hidden rounded-md border-2 border-dashed transition-all duration-200 hover:scale-105
                                after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                                after:h-1 after:w-3/4 after:rounded-full after:bg-primary after:transition-opacity after:duration-200
                                ${!BORDER_PRESET_COLORS.some((c) => c.value === previewBorderColor) ? 'border-primary/60 after:opacity-100' : 'border-muted-foreground/40 after:opacity-0 hover:border-primary/60'}`}
                              style={{
                                backgroundColor: !BORDER_PRESET_COLORS.some((c) => c.value === previewBorderColor)
                                  ? previewBorderColor
                                  : 'transparent',
                              }}
                              title="自定义颜色"
                            >
                              {BORDER_PRESET_COLORS.some((c) => c.value === previewBorderColor) ? (
                                <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1 p-1.5">
                                  <div className="rounded-sm" style={{ backgroundColor: '#ef4444' }} />
                                  <div className="rounded-sm" style={{ backgroundColor: '#22c55e' }} />
                                  <div className="rounded-sm" style={{ backgroundColor: '#3b82f6' }} />
                                  <div className="rounded-sm" style={{ backgroundColor: '#f59e0b' }} />
                                </div>
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <div
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: isLightColor(previewBorderColor) ? '#000000' : '#ffffff' }}
                                  />
                                </div>
                              )}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-6" align="center" sideOffset={10}>
                            <div className="flex flex-col items-center space-y-3">
                              <HexColorPicker
                                color={previewBorderColor === 'transparent' ? '#ffffff' : previewBorderColor}
                                onChange={(c) => setPreviewBorderColor(c.toUpperCase())}
                                style={{ width: '240px', height: '180px' }}
                              />
                              <div className="flex items-center gap-2" style={{ width: '240px' }}>
                                <div className="h-10 w-10 shrink-0 rounded border-2 border-border" style={{ backgroundColor: previewBorderColor }} />
                                <Input
                                  value={previewBorderColor.toUpperCase()}
                                  onChange={(e) => setPreviewBorderColor(e.target.value.toUpperCase())}
                                  className="flex-1 font-mono text-sm"
                                />
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    )}
                  </div>

                  {/* 画布点选节点 + 图片弹出模拟 */}
                  <div className="space-y-4 border-b px-5 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="local-visual-select" className="cursor-pointer text-xs text-muted-foreground">
                        {isVisualSelect ? '已开启画布点击选节点' : '画布点选节点已关闭'}
                        <span className="block text-[11px] text-muted-foreground/70">
                          {isVisualSelect ? '点画布元素直接选中右侧属性' : '画布保持纯预览，仅大纲可选中'}
                        </span>
                      </Label>
                      <Switch
                        id="local-visual-select"
                        checked={isVisualSelect}
                        onCheckedChange={onChangeVisualSelect}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="local-img-pop-sim" className="cursor-pointer text-xs text-muted-foreground">
                        {isImgPopSim ? '已开启图片弹出模拟' : '未开启图片弹出功能'}
                        <span className="block text-[11px] text-muted-foreground/70">
                          {isImgPopSim ? '点击图片将模拟微信弹出' : '点击图片将不模拟微信弹出'}
                        </span>
                      </Label>
                      <Switch
                        id="local-img-pop-sim"
                        checked={isImgPopSim}
                        onCheckedChange={(v) => setIsImgPopSim(v)}
                      />
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* 贴底操作表：与 ArticleViewer ActionPanel 100% 同款 ButtonTable */}
            <section className="p-0 -mt-3">
              <ButtonTable className="rounded-none border-0 border-b lg:border-b-0">
                <ButtonTableRow>
                  <ButtonGroupItem
                    className="h-11"
                    onClick={() => {
                      setPreviewScrollRestore(window.scrollY)
                      refreshPreview()
                    }}
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span className="text-sm font-medium">刷新预览</span>
                  </ButtonGroupItem>
                  <ButtonGroupItem
                    className="h-11"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FileUp className="h-4 w-4" />
                    <span className="text-sm font-medium">导入 HTML</span>
                  </ButtonGroupItem>
                </ButtonTableRow>

                <ButtonTableRow>
                  <ButtonGroupItem
                    className="h-11"
                    disabled={isNil(item) || item.title.trim() === ''}
                    onClick={async () => {
                      if (isNil(item) || item.title.trim() === '') return
                      await navigator.clipboard.writeText(item.title)
                      setIsCopyTitleOk(true)
                      setTimeout(() => setIsCopyTitleOk(false), 1000)
                    }}
                  >
                    {isCopyTitleOk ? <Check className="h-4 w-4" /> : <Type className="h-4 w-4" />}
                    <span className="text-sm font-medium">{isCopyTitleOk ? '已复制' : '复制标题'}</span>
                  </ButtonGroupItem>
                  <ButtonGroupItem
                    className="h-11"
                    disabled={isNil(item) || defaultTo(item.subtitle, '').trim() === ''}
                    onClick={async () => {
                      const sub = defaultTo(item?.subtitle, '').trim()
                      if (sub === '') return
                      await navigator.clipboard.writeText(sub)
                      setIsCopySubOk(true)
                      setTimeout(() => setIsCopySubOk(false), 1000)
                    }}
                  >
                    {isCopySubOk ? <Check className="h-4 w-4" /> : <Text className="h-4 w-4" />}
                    <span className="text-sm font-medium">{isCopySubOk ? '已复制' : '复制摘要'}</span>
                  </ButtonGroupItem>
                </ButtonTableRow>

                {/* 招牌 68px 竖排双大格：复制富文本 + 复制HTML源码 */}
                <ButtonTableRow>
                  <ButtonGroupItem
                    className="h-[68px] flex-col gap-1 px-2 whitespace-normal"
                    onClick={() => void handleCopyRichText()}
                    disabled={isNotNil(copying) || compiledHtml.trim() === ''}
                  >
                    {copying === 'rich' ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span className="text-sm font-medium">复制中…</span>
                      </>
                    ) : isCopyRichOk ? (
                      <>
                        <Check className="h-5 w-5" />
                        <span className="text-sm font-medium">复制成功</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-5 w-5" />
                        <span className="text-sm font-medium">复制富文本</span>
                      </>
                    )}
                  </ButtonGroupItem>

                  <ButtonGroupItem
                    className="h-[68px] flex-col gap-1 px-2 whitespace-normal"
                    onClick={() => void handleCopyHtml()}
                    disabled={isNotNil(copying) || compiledHtml.trim() === ''}
                  >
                    {copying === 'html' ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span className="text-sm font-medium">复制中…</span>
                      </>
                    ) : isCopyHtmlOk ? (
                      <>
                        <Check className="h-5 w-5" />
                        <span className="text-sm font-medium">复制成功</span>
                      </>
                    ) : (
                      <>
                        <FileCode className="h-5 w-5" />
                        <span className="text-sm font-medium">复制HTML源码</span>
                      </>
                    )}
                  </ButtonGroupItem>
                </ButtonTableRow>

                {isNotNil(item) && (
                  <ButtonTableRow>
                    <ButtonGroupItem
                      className="h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => setIsShowDeleteConfirm(true)}
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="text-sm font-medium">删除这条草稿</span>
                    </ButtonGroupItem>
                  </ButtonTableRow>
                )}
              </ButtonTable>
            </section>
          </div>
        </div>
      </PanelCard>

      {/* 封面裁剪弹窗（同 ArticleViewer / WechatDraft） */}
      {isNotNil(item) && (
        <CoverConfigDialog isOpen={isShowCoverDialog} onOpenChange={setIsShowCoverDialog}>
          <CoverSourceRow label="图片地址" status={coverImgStatus} isInvalid={isDraftUrlInvalid} invalidText="请输入有效图片链接">
            <input
              value={draftCoverUrl}
              onChange={(e) => {
                setDraftCoverUrl(e.target.value)
                setDraftCoverCrops({})
                setCoverImgStatus({ state: isNotNil(tryHttpUrl(e.target.value)) ? 'loading' : 'idle' })
              }}
              placeholder="https://mmbiz.qpic.cn/..."
              className="h-full min-w-0 flex-1 border-0 bg-transparent pl-2.5 pr-2 font-mono text-xs outline-none"
            />
          </CoverSourceRow>
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            <div className="min-w-0">
              <CoverCropEditor
                label="文章封面"
                description="900 × 383"
                aspect={2.35}
                url={defaultTo(resolvedDraftUrl, '')}
                crop={defaultTo(draftCoverCrops.picCrop_235_1, null)}
                onChange={(c) => setDraftCoverCrops((prev) => ({ ...prev, picCrop_235_1: c }))}
                onImgStatus={(isOk, w, h) => setCoverImgStatus(isOk ? { state: 'ok', w, h } : { state: 'error' })}
              />
            </div>
            <div className="min-w-0">
              <CoverCropEditor
                label="分享卡片与列表"
                description="383 × 383"
                aspect={1}
                url={defaultTo(resolvedDraftUrl, '')}
                crop={defaultTo(draftCoverCrops.picCrop_1_1, null)}
                onChange={(c) => setDraftCoverCrops((prev) => ({ ...prev, picCrop_1_1: c }))}
                onImgStatus={(isOk, w, h) => setCoverImgStatus(isOk ? { state: 'ok', w, h } : { state: 'error' })}
              />
            </div>
          </div>
          <CoverConfigDialogFooter
            onRemove={() => {
              onUpdateDraft(item.id, { cover: void 0 })
              setIsShowCoverDialog(false)
            }}
            onCancel={() => setIsShowCoverDialog(false)}
            onConfirm={() => {
              if (isNil(resolvedDraftUrl)) {
                onUpdateDraft(item.id, { cover: void 0 })
              } else {
                const big = draftCoverCrops.picCrop_235_1
                const small = draftCoverCrops.picCrop_1_1
                const crops = isNotNil(big) && isNotNil(small) ? { picCrop_235_1: big, picCrop_1_1: small } : void 0
                onUpdateDraft(item.id, { cover: { url: resolvedDraftUrl, ...(isNotNil(crops) ? { crops } : {}) } })
              }
              setIsShowCoverDialog(false)
            }}
          />
        </CoverConfigDialog>
      )}

      {/* 删除确认弹窗 */}
      {isNotNil(item) && (
        <AlertDialog open={isShowDeleteConfirm} onOpenChange={setIsShowDeleteConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>删除这条本地草稿？</AlertDialogTitle>
              <AlertDialogDescription>
                将从本机移除「{item.title.trim() !== '' ? item.title : '未命名本地草稿'}」，删除后无法恢复。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-white hover:bg-destructive/90"
                onClick={() => onRemoveDraft(item.id)}
              >
                删除
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}

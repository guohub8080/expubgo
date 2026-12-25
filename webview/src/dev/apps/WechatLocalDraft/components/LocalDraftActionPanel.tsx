/** @jsxImportSource react */
/**
 * 本地草稿箱右栏：保留 ExPubGo 标志性文件夹异形双 Tab（PanelTabBar + PanelCard），
 * 内部主体与操作区采用纯 coss UI 原生检查器语言（ControlSizeProvider(sm) / Field / 原生 Select / 分层动作坞）。
 */
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import {
  Check,
  ChevronDown,
  Copy,
  FileCode,
  FileUp,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Shapes,
  Text,
  Trash2,
  Type,
} from 'lucide-react'
import { toast } from '@shadcn/lib/toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { ColorPickerPanel } from '@shadcn/components/ui/color-picker.tsx'
import { ControlSizeProvider } from '@shadcn/lib/control-size'
import { cn } from '@shadcn/lib/utils'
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
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { ButtonGroupItem, ButtonTable, ButtonTableRow } from '@shadcn/components/ui/button-group.tsx'
import { Field, FieldLabel } from '@shadcn/components/ui/field.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@shadcn/components/ui/number-field.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import { ScrollArea } from '@shadcn/components/ui/scroll-area.tsx'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@shadcn/components/ui/select.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { sendExPubInject } from '@guohub8080/expub-tool/protocol'
import {
  ExPubPluginInstallDialog,
  ExPubPluginSendButtonRow,
} from '@apps/ArticleViewer/components/ActionPanel/ExPubPluginControls'
import {
  extractCleanBodyHtml,
  notifyNonWechatBodyImages,
  useExPubPluginProbe,
} from '@apps/ArticleViewer/components/ActionPanel/exPubPluginUtils'
import PanelTabBar, { DocPenIcon, EyeIcon } from '@apps/ArticleViewer/components/ActionPanel/PanelTabBar'
import PanelCard from '@apps/ArticleViewer/components/ActionPanel/PanelCard'
import {
  ARTICLE_VIEWER_LAYOUT,
  svgClockRef,
  useArticleViewerStore,
} from '@apps/ArticleViewer/store/useArticleViewerStore'
import type { I_LocalDraftGroup } from '../store/localGroupStore'
import {
  resolveDraftHtml,
  type I_LocalDraftItem,
  type T_LocalDraftPanelTab,
} from '../store/useLocalDraftStore'
import {
  MONACO_EDITOR_THEMES,
  getMonacoEditorThemeMeta,
  type I_MonacoEditorThemeMeta,
  type T_LocalEditorThemeId,
} from '../utils/monacoThemes'

interface I_LocalDraftActionPanelProps {
  item: I_LocalDraftItem | undefined
  groups: I_LocalDraftGroup[]
  panelTab: T_LocalDraftPanelTab
  sectionCollapsed: Record<string, boolean>
  isEditorWordWrap: boolean
  editorFontSize: number
  editorTheme: T_LocalEditorThemeId
  isInDrawer?: boolean
  onChangeTab: (tab: T_LocalDraftPanelTab) => void
  onToggleDraftSection: (props: { key: string; isDefaultCollapsed: boolean }) => void
  onChangeEditorWordWrap: (isWrap: boolean) => void
  onChangeEditorFontSize: (size: number) => void
  onChangeEditorTheme: (theme: T_LocalEditorThemeId) => void
  onUpdateDraft: (
    id: string,
    patch: Partial<Pick<I_LocalDraftItem, 'groupId' | 'title' | 'subtitle' | 'author' | 'html' | 'note'>>,
  ) => void
  onImportHtmlFile: (props: { fileName: string; html: string }) => void
  onRemoveDraft: (id: string) => void
  onCloseDrawer?: () => void
}

const LOCAL_PANEL_TABS = [
  ['draft', '草稿'],
  ['preview', '预览'],
] as const

const LOCAL_PANEL_TAB_ICONS: Readonly<Record<string, ReactNode>> = {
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

const CHECKER_BG_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  backgroundSize: '10px 10px',
  backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
} as const

const colorBadgeValue = (color: string) =>
  color.toLowerCase() === 'transparent' ? '透明' : color.toUpperCase()

function isLightColor(color: string): boolean {
  const hexMatch = color.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i)
  if (isNil(hexMatch)) return false
  const [, r, g, b] = hexMatch
  return (parseInt(r, 16) * 299 + parseInt(g, 16) * 587 + parseInt(b, 16) * 114) / 1000 > 128
}

const DARK_EDITOR_THEMES = MONACO_EDITOR_THEMES.filter((item) => item.group === 'dark')
const LIGHT_EDITOR_THEMES = MONACO_EDITOR_THEMES.filter((item) => item.group === 'light')
const AUTO_EDITOR_THEME = MONACO_EDITOR_THEMES[0]

/** 等高紧凑主题色标（与 coss SelectItem 单行严格对齐，杜绝 32px / 33.75px 高度跳变） */
function ThemeOptionSwatch({ meta }: { meta: I_MonacoEditorThemeMeta }) {
  if (meta.group === 'auto') {
    return (
      <span
        aria-hidden
        className="inline-block h-3.5 w-4.5 shrink-0 overflow-hidden rounded-[3px] border border-border group-data-highlighted/select-item:border-primary-foreground/45"
        style={{ background: 'linear-gradient(125deg, #ffffff 49%, #1f1f24 51%)' }}
      />
    )
  }
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-3.5 w-4.5 shrink-0 flex-col justify-center gap-[2px] rounded-[3px] border px-[2.5px] group-data-highlighted/select-item:border-primary-foreground/45',
        meta.group === 'light'
          ? 'border-border'
          : 'border-black/30 dark:border-white/18',
      )}
      style={{ backgroundColor: meta.swatchBg }}
    >
      <span
        className="block h-[2px] w-2 rounded-full"
        style={{ backgroundColor: meta.swatchAccent }}
      />
      <span
        className="ml-0.5 block h-[2px] w-2 rounded-full opacity-90"
        style={{ backgroundColor: meta.swatchSecondary }}
      />
    </span>
  )
}

/** coss 风格低噪点可折叠检查器区块 */
function LocalPanelSection({
  title,
  value,
  icon,
  isCollapsed,
  onToggle,
  children,
}: {
  title: string
  value?: string | number
  icon?: ReactNode
  isCollapsed: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <section className="border-b border-border/75 last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!isCollapsed}
        className="flex w-full cursor-pointer select-none items-center justify-between gap-2 px-4 py-2.5 text-left outline-none transition-colors hover:bg-muted/45 focus-visible:bg-muted/50"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold tracking-tight text-foreground">
          {icon}
          <span className="truncate">{title}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {isNotNil(value) && (
            <Badge variant="secondary" size="sm" className="max-w-28 truncate font-mono text-[11px]">
              {value}
            </Badge>
          )}
          <ChevronDown
            className={cn(
              'size-3.5 text-muted-foreground transition-transform duration-150',
              !isCollapsed && 'rotate-180',
            )}
          />
        </span>
      </button>
      {!isCollapsed && <div className="space-y-3 px-4 pt-1 pb-4">{children}</div>}
    </section>
  )
}

/** coss 风格横向 Switch 设置项（文字简洁不折单字） */
function SwitchSettingRow({
  id,
  label,
  description,
  checked,
  onCheckedChange,
}: {
  id: string
  label: string
  description: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer select-none">
        <span className="block text-xs font-medium leading-snug text-foreground">{label}</span>
        <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
          {description}
        </span>
      </label>
      <Switch id={id} size="sm" checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}

/** 预览画布/边框色板行（共享 ExPubColorPickerPanel） */
function ColorPresetGrid({
  presets,
  value,
  pickerTitle,
  onChange,
}: {
  presets: readonly { value: string; label: string; display: string }[]
  value: string
  pickerTitle: string
  onChange: (nextColor: string) => void
}) {
  const isCustomColor = !presets.some((c) => c.value === value)

  return (
    <div className="grid grid-cols-6 gap-2">
      {presets.map((color) => {
        const isSelected = value === color.value
        return (
          <button
            key={color.value}
            type="button"
            onClick={() => onChange(color.value)}
            title={color.label}
            aria-label={color.label}
            aria-pressed={isSelected}
            className={cn(
              'relative aspect-square w-full cursor-pointer overflow-hidden rounded-md border border-border/90 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isSelected && 'ring-2 ring-primary ring-offset-2 ring-offset-card',
            )}
            style={{ backgroundColor: color.display }}
          >
            {color.value === 'transparent' && (
              <span className="absolute inset-0" style={CHECKER_BG_STYLE} />
            )}
          </button>
        )
      })}

      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            title="自定义颜色"
            aria-label="自定义颜色"
            className={cn(
              'relative aspect-square w-full cursor-pointer overflow-hidden rounded-md border border-dashed border-muted-foreground/45 transition-transform hover:scale-105 hover:border-primary/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isCustomColor && 'border-solid border-primary ring-2 ring-primary ring-offset-2 ring-offset-card',
            )}
            style={{ backgroundColor: isCustomColor ? value : 'transparent' }}
          >
            {!isCustomColor ? (
              <span className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5 p-1">
                <span className="rounded-[2px] bg-[#ef4444]" />
                <span className="rounded-[2px] bg-[#22c55e]" />
                <span className="rounded-[2px] bg-[#3b82f6]" />
                <span className="rounded-[2px] bg-[#f59e0b]" />
              </span>
            ) : (
              <span className="absolute inset-0 flex items-center justify-center">
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: isLightColor(value) ? '#000000' : '#ffffff' }}
                />
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-3.5" align="end" sideOffset={8}>
          <ColorPickerPanel
            value={value === 'transparent' ? '#ffffff' : value}
            fallback="#FFFFFF"
            title={pickerTitle}
            onChange={(c) => onChange(c.toUpperCase())}
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default function LocalDraftActionPanel({
  item,
  groups,
  panelTab,
  sectionCollapsed,
  isEditorWordWrap,
  editorFontSize,
  editorTheme,
  isInDrawer = false,
  onChangeTab,
  onToggleDraftSection,
  onChangeEditorWordWrap,
  onChangeEditorFontSize,
  onChangeEditorTheme,
  onUpdateDraft,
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

  const html = resolveDraftHtml(item)

  const [copying, setCopying] = useState<'rich' | 'html' | null>(null)
  const [isCopyRichOk, setIsCopyRichOk] = useState(false)
  const [isCopyHtmlOk, setIsCopyHtmlOk] = useState(false)
  const [isCopyTitleOk, setIsCopyTitleOk] = useState(false)
  const [isCopySubOk, setIsCopySubOk] = useState(false)
  const [isSendingToPlugin, setIsSendingToPlugin] = useState(false)
  const [isShowDeleteConfirm, setIsShowDeleteConfirm] = useState(false)
  const [freezeSec, setFreezeSec] = useState(30)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const {
    pluginProbe,
    isShowPluginInstallDialog,
    setIsShowPluginInstallDialog,
    reprobe: reprobeExPubPlugin,
  } = useExPubPluginProbe()

  const handleSendToPlugin = async () => {
    if (pluginProbe !== 'ready' || isSendingToPlugin) return
    const cleanBodyHtml = extractCleanBodyHtml({ rawHtml: html })
    if (cleanBodyHtml.trim() === '') {
      toast.error('当前草稿正文为空')
      return
    }
    notifyNonWechatBodyImages({ source: cleanBodyHtml })
    setIsSendingToPlugin(true)
    try {
      const ack = await sendExPubInject({
        payload: {
          title: defaultTo(item?.title, ''),
          subtitle: defaultTo(item?.subtitle, ''),
          html: cleanBodyHtml,
          articleId: defaultTo(item?.id, 'local-draft'),
          timestamp: Date.now(),
        },
      })
      if (isNil(ack)) {
        toast.error('插件未响应：请确认扩展已启用')
      } else if (!ack.isOk) {
        toast.error(`插件接收失败：${defaultTo(ack.error, '未知错误')}`)
      } else {
        toast.success('已发送至插件')
      }
    } catch (error) {
      toast.error(`发送失败：${(error as Error).message}`)
    } finally {
      setIsSendingToPlugin(false)
    }
  }

  const handleCopyRichText = async () => {
    if (isNotNil(copying) || html.trim() === '') return
    setCopying('rich')
    try {
      const blob = new Blob([html], { type: 'text/html' })
      const plain = new DOMParser().parseFromString(html, 'text/html').body.textContent
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': blob,
          'text/plain': new Blob([defaultTo(plain, '')], { type: 'text/plain' }),
        }),
      ])
      setIsCopyRichOk(true)
      toast.success('已复制富文本，可直接粘贴到公众号编辑器')
      setTimeout(() => setIsCopyRichOk(false), 1200)
    } catch {
      toast.error('复制失败')
    } finally {
      setCopying(null)
    }
  }

  const handleCopyHtml = async () => {
    if (isNotNil(copying) || html.trim() === '') return
    setCopying('html')
    try {
      await navigator.clipboard.writeText(html)
      setIsCopyHtmlOk(true)
      toast.success('已复制 HTML 源码')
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
      const text = await file.text()
      onImportHtmlFile({ fileName: file.name, html: text })
    } catch {
      toast.error('读取 HTML 文件失败')
    }
  }

  const isMetaCollapsed = defaultTo(sectionCollapsed.draftMeta, false)
  const isEditorCollapsed = defaultTo(sectionCollapsed.draftEditor, true)
  const isSvgCollapsed = defaultTo(sectionCollapsed.draftSvg, true)
  const currentThemeMeta = getMonacoEditorThemeMeta(editorTheme)

  return (
    <div className="flex h-full min-h-0 flex-col select-none">
      <input
        ref={fileInputRef}
        type="file"
        accept=".html,.htm,text/html"
        className="hidden"
        onChange={(e) => void handleFileChange(e)}
      />

      {/* 保留原有标志性文件夹异形双 Tab：草稿 / 预览 */}
      <PanelTabBar
        activeTab={panelTab}
        onTabChange={onChangeTab}
        tabs={LOCAL_PANEL_TABS}
        tabIcons={LOCAL_PANEL_TAB_ICONS}
        isMobileDrawer={isInDrawer}
        onClose={isInDrawer ? onCloseDrawer : void 0}
      />

      <PanelCard
        className={cn(
          'flex-1',
          isInDrawer && 'rounded-none border-0 bg-transparent shadow-none',
        )}
      >
      {/* 中部可滚动检查器区域 */}
      <ControlSizeProvider size="sm">
        <ScrollArea className="min-h-0 flex-1">
          {panelTab === 'draft' ? (
            <>
              {isNil(item) ? (
                <div className="border-b border-border/75 px-4 py-6 text-center text-xs leading-relaxed text-muted-foreground">
                  在左侧编辑器直接输入或粘贴 HTML，将自动创建本地草稿
                </div>
              ) : (
                <LocalPanelSection
                  title="基本信息"
                  isCollapsed={isMetaCollapsed}
                  onToggle={() => onToggleDraftSection({ key: 'draftMeta', isDefaultCollapsed: false })}
                >
                  <Field className="w-full gap-1.5">
                    <FieldLabel className="text-xs font-medium text-muted-foreground">
                      条目标题
                    </FieldLabel>
                    <Input
                      value={item.title}
                      onChange={(e) => onUpdateDraft(item.id, { title: e.target.value })}
                      placeholder="输入条目标题"
                    />
                  </Field>

                  <Field className="w-full gap-1.5">
                    <FieldLabel className="text-xs font-medium text-muted-foreground">
                      摘要 / 副标题
                    </FieldLabel>
                    <Input
                      value={defaultTo(item.subtitle, '')}
                      onChange={(e) => onUpdateDraft(item.id, { subtitle: e.target.value })}
                      placeholder="用于复制摘要与列表展示"
                    />
                  </Field>

                  <Field className="w-full gap-1.5">
                    <FieldLabel className="text-xs font-medium text-muted-foreground">
                      所属本地分组
                    </FieldLabel>
                    <Select
                      value={item.groupId}
                      onValueChange={(nextGroupId) => onUpdateDraft(item.id, { groupId: nextGroupId })}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {groups.map((g) => (
                          <SelectItem key={g.id} value={g.id}>
                            {g.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field className="w-full gap-1.5">
                    <FieldLabel className="text-xs font-medium text-muted-foreground">
                      备注（可选）
                    </FieldLabel>
                    <Input
                      value={defaultTo(item.note, '')}
                      onChange={(e) => onUpdateDraft(item.id, { note: e.target.value })}
                      placeholder="如：待校对、适用活动"
                    />
                  </Field>
                </LocalPanelSection>
              )}

              <LocalPanelSection
                title="编辑器设置"
                value={currentThemeMeta.shortLabel}
                isCollapsed={isEditorCollapsed}
                onToggle={() => onToggleDraftSection({ key: 'draftEditor', isDefaultCollapsed: true })}
              >
                <Field className="w-full gap-1.5">
                  <FieldLabel className="text-xs font-medium text-muted-foreground">
                    代码主题
                  </FieldLabel>
                  <Select
                    value={editorTheme}
                    onValueChange={(next) => onChangeEditorTheme(next as T_LocalEditorThemeId)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectLabel>自动</SelectLabel>
                        <SelectItem value={AUTO_EDITOR_THEME.id}>
                          <ThemeOptionSwatch meta={AUTO_EDITOR_THEME} />
                          <span className="truncate">{AUTO_EDITOR_THEME.label}</span>
                        </SelectItem>
                      </SelectGroup>
                      <SelectSeparator />
                      <SelectGroup>
                        <SelectLabel>暗色主题</SelectLabel>
                        {DARK_EDITOR_THEMES.map((themeItem) => (
                          <SelectItem key={themeItem.id} value={themeItem.id}>
                            <ThemeOptionSwatch meta={themeItem} />
                            <span className="truncate">{themeItem.label}</span>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                      <SelectSeparator />
                      <SelectGroup>
                        <SelectLabel>亮色主题</SelectLabel>
                        {LIGHT_EDITOR_THEMES.map((themeItem) => (
                          <SelectItem key={themeItem.id} value={themeItem.id}>
                            <ThemeOptionSwatch meta={themeItem} />
                            <span className="truncate">{themeItem.label}</span>
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <SwitchSettingRow
                  id="local-editor-wrap"
                  label="自动换行"
                  description={isEditorWordWrap ? '长 style 属性自动折行显示' : '保持单行横向滚动'}
                  checked={isEditorWordWrap}
                  onCheckedChange={onChangeEditorWordWrap}
                />

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted-foreground">代码字号</span>
                    <span className="font-mono text-[11px] text-foreground tabular-nums">
                      {editorFontSize}px
                    </span>
                  </div>
                  <Slider
                    value={[editorFontSize]}
                    onValueChange={(v: number[]) => onChangeEditorFontSize(defaultTo(v[0], 13))}
                    min={11}
                    max={20}
                    step={1}
                  />
                </div>
              </LocalPanelSection>
            </>
          ) : (
            <>
              <LocalPanelSection
                title="内容宽度"
                value={`${previewWidth}px`}
                isCollapsed={panelSectionCollapsed.width !== false}
                onToggle={() => togglePanelSection('width')}
              >
                <Slider
                  value={[previewWidth]}
                  onValueChange={(value: number[]) => setPreviewWidth(value[0])}
                  min={ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}
                  max={previewMaxAvailableWidth}
                  step={10}
                />
                <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
                  <span>{ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}px</span>
                  <span>{previewMaxAvailableWidth}px</span>
                </div>
              </LocalPanelSection>

              <LocalPanelSection
                title="内边距"
                value={`${previewPadding}px`}
                isCollapsed={panelSectionCollapsed.padding !== false}
                onToggle={() => togglePanelSection('padding')}
              >
                <Slider
                  value={[previewPadding]}
                  onValueChange={(value: number[]) => setPreviewPadding(value[0])}
                  min={0}
                  max={100}
                  step={5}
                />
                <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
                  <span>0px</span>
                  <span>100px</span>
                </div>
              </LocalPanelSection>

              <LocalPanelSection
                title="画布颜色"
                value={colorBadgeValue(previewBackgroundColor)}
                isCollapsed={panelSectionCollapsed.canvas !== false}
                onToggle={() => togglePanelSection('canvas')}
              >
                <ColorPresetGrid
                  presets={CANVAS_PRESET_COLORS}
                  value={previewBackgroundColor}
                  pickerTitle="画布背景色"
                  onChange={setPreviewBackgroundColor}
                />
              </LocalPanelSection>

              <LocalPanelSection
                title="边框颜色"
                value={colorBadgeValue(previewBorderColor)}
                isCollapsed={panelSectionCollapsed.border !== false}
                onToggle={() => togglePanelSection('border')}
              >
                <ColorPresetGrid
                  presets={BORDER_PRESET_COLORS}
                  value={previewBorderColor}
                  pickerTitle="边框颜色"
                  onChange={setPreviewBorderColor}
                />
              </LocalPanelSection>

              <section className="border-b border-border/75 px-4 py-3">
                <SwitchSettingRow
                  id="local-img-pop-sim"
                  label="图片弹出模拟"
                  description={isImgPopSim ? '点击图片模拟微信大图查看' : '关闭点击图片弹出效果'}
                  checked={isImgPopSim}
                  onCheckedChange={(v) => setIsImgPopSim(v)}
                />
              </section>

              <LocalPanelSection
                title="SVG 交互调试"
                icon={<Shapes className="size-3.5 text-muted-foreground" />}
                value={`${(isSvgMouseBridge ? 1 : 0) + (isSvgTimeFreeze ? 1 : 0)}/2`}
                isCollapsed={isSvgCollapsed}
                onToggle={() => onToggleDraftSection({ key: 'draftSvg', isDefaultCollapsed: true })}
              >
                <SwitchSettingRow
                  id="local-svg-mouse-bridge"
                  label="移动端触摸模拟"
                  description={isSvgMouseBridge ? '鼠标点击映射为 touch 事件' : '按桌面普通 click 触发'}
                  checked={isSvgMouseBridge}
                  onCheckedChange={(v) => setIsSvgMouseBridge(v)}
                />
                <SwitchSettingRow
                  id="local-svg-time-freeze"
                  label="冻结时间检查"
                  description={isSvgTimeFreeze ? '定格点击后指定秒数的画面' : '动画按正常时间轴播放'}
                  checked={isSvgTimeFreeze}
                  onCheckedChange={(v) => setIsSvgTimeFreeze(v)}
                />
                {isSvgTimeFreeze && (
                  <div className="flex items-center gap-1.5 pt-1">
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
                    <span className="shrink-0 text-xs text-muted-foreground">秒</span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        const applied = defaultTo(svgClockRef.current?.freeze({ sec: freezeSec }), 0)
                        toast.success(applied > 0 ? `已冻结 ${applied} 条 SVG 时间线` : '文中无 SVG 时间线')
                      }}
                    >
                      <Pause className="size-3.5" />
                      冻结
                    </Button>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      onClick={() => svgClockRef.current?.unfreeze()}
                      aria-label="继续播放"
                      title="继续播放"
                    >
                      <Play className="size-3.5" />
                    </Button>
                  </div>
                )}
              </LocalPanelSection>
            </>
          )}
        </ScrollArea>
      </ControlSizeProvider>

      {/* 贴底操作表：保留原有的 ButtonTable（含 68px 竖排双大格） */}
      <div className="shrink-0 border-t border-border/75">
        <ButtonTable className="rounded-none border-0 shadow-none">
          <ButtonTableRow>
            <ButtonGroupItem
              className="h-11"
              onClick={() => {
                if (panelTab !== 'preview') onChangeTab('preview')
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

          {/* 第二行：发送至 ExPubPlugin 插件（网页端五态可用，桌面端置灰） */}
          <ExPubPluginSendButtonRow
            probeState={pluginProbe}
            isSending={isSendingToPlugin}
            isDisabled={html.trim() === ''}
            isShowDisabledOnDesktop
            onOpenInstallDialog={() => setIsShowPluginInstallDialog(true)}
            onSendClick={() => void handleSendToPlugin()}
          />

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
              disabled={isNotNil(copying) || html.trim() === ''}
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
              disabled={isNotNil(copying) || html.trim() === ''}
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
                className="h-11 text-error-foreground hover:bg-destructive/10 hover:text-error-foreground"
                onClick={() => setIsShowDeleteConfirm(true)}
              >
                <Trash2 className="h-4 w-4" />
                <span className="text-sm font-medium">删除这条草稿</span>
              </ButtonGroupItem>
            </ButtonTableRow>
          )}
        </ButtonTable>
      </div>

      </PanelCard>

      <ExPubPluginInstallDialog
        isOpen={isShowPluginInstallDialog}
        probeState={pluginProbe}
        onOpenChange={setIsShowPluginInstallDialog}
        onReprobe={reprobeExPubPlugin}
      />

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
                variant="destructive"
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

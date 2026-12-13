/** @jsxImportSource react */
/**
 * 可视化 JSON 节点属性检查器（本地草稿箱右栏「节点」Tab 主体）。
 *
 * 沿用 ArticleViewer 的 SectionHead 可折叠区块风格：
 * - 鼠标直接点选布局（display: flex / flex-direction / justify-content / align-items / gap）、
 *   尺寸与间距、文字排版、外观边框与元素属性；
 * - 每一条 CSS 属性都带一枚独立的「!」按钮，点亮即写入 isImportant: true（等价于 SectionEx 的 important），
 *   编译时输出标准 `prop: value !important;`。
 */
import { useState } from 'react'
import { Copy, Layers, Plus, Sparkles, Trash2 } from 'lucide-react'
import { HexColorPicker } from 'react-colorful'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@shadcn/components/ui/select.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import { cn } from '@shadcn/lib/utils'
import SectionHead from '@apps/ArticleViewer/components/ActionPanel/SectionHead'
import {
  WECHAT_SAFE_TAGS,
  createDraftNodeId,
  createPresetNode,
  getStyleEntry,
  isVoidTag,
  removeStyleEntry,
  setStyleEntry,
  toggleStyleImportant,
  type I_DraftElementNode,
  type I_DraftStyleEntry,
  type T_DraftTreeNode,
} from '../model/nodeTree'

interface I_NodeStyleInspectorProps {
  node: T_DraftTreeNode | undefined
  sectionCollapsed: Record<string, boolean>
  onToggleSection: (props: { key: string; isDefaultCollapsed: boolean }) => void
  onUpdateNode: (updater: (node: T_DraftTreeNode) => T_DraftTreeNode) => void
  onAddChildSection: () => void
  onDuplicateNode: () => void
  onDeleteNode: () => void
  onOpenOutline: () => void
  onInsertQuickFlex: () => void
}

const DISPLAY_OPTIONS = ['block', 'flex', 'inline-block', 'inline-flex', 'none'] as const
const FLEX_DIR_OPTIONS = [
  ['row', '横排 row'],
  ['column', '竖排 col'],
  ['row-reverse', '反横'],
  ['column-reverse', '反竖'],
] as const
const JUSTIFY_OPTIONS = [
  ['flex-start', '起点 start'],
  ['center', '居中 center'],
  ['flex-end', '末尾 end'],
  ['space-between', '两端 between'],
  ['space-around', '环绕 around'],
  ['space-evenly', '均分 evenly'],
] as const
const ALIGN_OPTIONS = [
  ['stretch', '拉伸 stretch'],
  ['flex-start', '顶对齐 start'],
  ['center', '居中 center'],
  ['flex-end', '底对齐 end'],
  ['baseline', '基线 baseline'],
] as const
const TEXT_ALIGN_OPTIONS = [
  ['left', '左'],
  ['center', '中'],
  ['right', '右'],
  ['justify', '两端'],
] as const
const FONT_WEIGHT_OPTIONS = [
  ['400', '常规'],
  ['500', '中等'],
  ['600', '半粗'],
  ['700', '加粗'],
] as const

/** 单条样式右侧的 !important 切换按钮（对应 SectionEx.important） */
function ImportantToggle({
  isImportant,
  isDisabled,
  onClick,
}: {
  isImportant: boolean
  isDisabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={onClick}
      title={isImportant ? '已开启 !important（点击取消）' : '点击追加 !important（等价 SectionEx important）'}
      aria-label="切换 !important"
      aria-pressed={isImportant}
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-35',
        isImportant
          ? 'border-amber-500 bg-amber-500 text-white shadow-xs hover:bg-amber-600'
          : 'border-border bg-background text-muted-foreground hover:border-amber-500/60 hover:text-amber-600',
      )}
    >
      !
    </button>
  )
}

/** 带 !important 开关的文本输入样式行 */
function StyleInputRow({
  label,
  propName,
  placeholder,
  styles,
  onChangeStyles,
}: {
  label: string
  propName: string
  placeholder: string
  styles: I_DraftStyleEntry[]
  onChangeStyles: (next: I_DraftStyleEntry[]) => void
}) {
  const entry = getStyleEntry(styles, propName)
  const val = defaultTo(entry?.value, '')
  const isImp = entry?.isImportant === true
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <Label className="text-[11px] text-muted-foreground">{label}</Label>
        <span className="font-mono text-[10px] text-muted-foreground/70">{propName}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Input
          value={val}
          onChange={(e) => onChangeStyles(setStyleEntry(styles, propName, e.target.value))}
          placeholder={placeholder}
          className="h-7 flex-1 font-mono text-xs"
        />
        <ImportantToggle
          isImportant={isImp}
          isDisabled={val === ''}
          onClick={() => onChangeStyles(toggleStyleImportant(styles, propName))}
        />
      </div>
    </div>
  )
}

/** 带取色器 + !important 开关的颜色样式行 */
function StyleColorRow({
  label,
  propName,
  placeholder,
  styles,
  onChangeStyles,
}: {
  label: string
  propName: string
  placeholder: string
  styles: I_DraftStyleEntry[]
  onChangeStyles: (next: I_DraftStyleEntry[]) => void
}) {
  const entry = getStyleEntry(styles, propName)
  const val = defaultTo(entry?.value, '')
  const isImp = entry?.isImportant === true
  const pickerHex = /^#[0-9a-fA-F]{6}$/.test(val) ? val : '#334155'

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <Label className="text-[11px] text-muted-foreground">{label}</Label>
        <span className="font-mono text-[10px] text-muted-foreground/70">{propName}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="size-7 shrink-0 rounded-md border border-border shadow-xs cursor-pointer"
              style={{ backgroundColor: val !== '' ? val : 'transparent' }}
              title="拾取颜色"
            />
          </PopoverTrigger>
          <PopoverContent className="w-auto p-4" align="center" sideOffset={8}>
            <HexColorPicker
              color={pickerHex}
              onChange={(hex) => onChangeStyles(setStyleEntry(styles, propName, hex.toUpperCase()))}
              style={{ width: '210px', height: '160px' }}
            />
          </PopoverContent>
        </Popover>
        <Input
          value={val}
          onChange={(e) => onChangeStyles(setStyleEntry(styles, propName, e.target.value))}
          placeholder={placeholder}
          className="h-7 flex-1 font-mono text-xs"
        />
        <ImportantToggle
          isImportant={isImp}
          isDisabled={val === ''}
          onClick={() => onChangeStyles(toggleStyleImportant(styles, propName))}
        />
      </div>
    </div>
  )
}

/** 判断节点是否直接只包含纯文本（便于选中 p/span/h2 时直接编辑文案） */
function getDirectEditableText(el: I_DraftElementNode): string | null {
  if (isVoidTag(el.tag)) return null
  if (el.children.length === 0) return ''
  if (el.children.every((child) => child.kind === 'text')) {
    return el.children.map((child) => (child.kind === 'text' ? child.text : '')).join('')
  }
  return null
}

export default function NodeStyleInspector({
  node,
  sectionCollapsed,
  onToggleSection,
  onUpdateNode,
  onAddChildSection,
  onDuplicateNode,
  onDeleteNode,
  onOpenOutline,
  onInsertQuickFlex,
}: I_NodeStyleInspectorProps) {
  const [customProp, setCustomProp] = useState('')
  const [customVal, setCustomVal] = useState('')
  const [isCustomImportant, setIsCustomImportant] = useState(false)
  const [newAttrKey, setNewAttrKey] = useState('')
  const [newAttrVal, setNewAttrVal] = useState('')

  if (isNil(node)) {
    return (
      <div className="border-b px-5 py-8 text-center">
        <Layers className="mx-auto size-8 text-muted-foreground/35" />
        <p className="mt-2.5 text-sm font-medium text-foreground/85">未选中节点</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          在画布直接点击任意元素，或切到左侧「节点大纲」选中节点，即可鼠标选择 Flex 布局与 !important 样式
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={onOpenOutline}>
            <Layers className="size-3.5" />
            打开左侧节点大纲
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-8 gap-1.5 text-xs text-primary" onClick={onInsertQuickFlex}>
            <Sparkles className="size-3.5" />
            新建 Flex 居中 section
          </Button>
        </div>
      </div>
    )
  }

  // ── 纯文本节点编辑态 ──
  if (node.kind === 'text') {
    return (
      <div className="space-y-3 border-b px-5 pb-4">
        <div className="flex items-center justify-between">
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-medium text-foreground">
            #text 文本节点
          </span>
          <div className="flex items-center gap-1">
            <Button type="button" size="icon" variant="ghost" className="size-7" title="复制节点" onClick={onDuplicateNode}>
              <Copy className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7 text-destructive hover:text-destructive" title="删除节点" onClick={onDeleteNode}>
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">文本内容</Label>
          <Textarea
            value={node.text}
            onChange={(e) => onUpdateNode((prev) => (prev.kind === 'text' ? { ...prev, text: e.target.value } : prev))}
            rows={5}
            className="text-xs leading-relaxed"
            placeholder="输入节点文字内容…"
          />
        </div>
      </div>
    )
  }

  // ── 元素节点编辑态 ──
  const styles = node.styles
  const updateStyles = (nextStyles: I_DraftStyleEntry[]) => {
    onUpdateNode((prev) => (prev.kind === 'element' ? { ...prev, styles: nextStyles } : prev))
  }
  const updateAttrs = (nextAttrs: Record<string, string>) => {
    onUpdateNode((prev) => (prev.kind === 'element' ? { ...prev, attrs: nextAttrs } : prev))
  }

  const displayEntry = getStyleEntry(styles, 'display')
  const displayVal = defaultTo(displayEntry?.value, '')
  const isFlex = displayVal === 'flex' || displayVal === 'inline-flex'
  const directText = getDirectEditableText(node)
  const importantCount = styles.filter((s) => s.isImportant === true).length
  const isLayoutCollapsed = defaultTo(sectionCollapsed.nodeLayout, false)
  const isSpacingCollapsed = defaultTo(sectionCollapsed.nodeSpacing, false)
  const isTypoCollapsed = defaultTo(sectionCollapsed.nodeTypo, true)
  const isAppearCollapsed = defaultTo(sectionCollapsed.nodeAppear, true)
  const isAttrsCollapsed = defaultTo(sectionCollapsed.nodeAttrs, node.tag !== 'img' && node.tag !== 'svg')
  const isAllStylesCollapsed = defaultTo(sectionCollapsed.nodeAllStyles, true)

  const handleAddCustomStyle = () => {
    const p = customProp.trim().toLowerCase()
    const v = customVal.trim()
    if (p === '' || v === '') return
    updateStyles(setStyleEntry(styles, p, v, isCustomImportant))
    setCustomProp('')
    setCustomVal('')
    setIsCustomImportant(false)
  }

  const handleAddAttr = () => {
    const k = newAttrKey.trim()
    if (k === '' || k.toLowerCase() === 'style' || k.toLowerCase().startsWith('on')) return
    updateAttrs({ ...node.attrs, [k]: newAttrVal })
    setNewAttrKey('')
    setNewAttrVal('')
  }

  const applyQuickFlexCenter = () => {
    let next = setStyleEntry(styles, 'display', 'flex')
    next = setStyleEntry(next, 'justify-content', 'center')
    next = setStyleEntry(next, 'align-items', 'center')
    updateStyles(next)
  }

  return (
    <>
      {/* 节点头：标签切换 + 备注名 + 快捷动作 */}
      <div className="space-y-2.5 border-b px-5 pb-3">
        <div className="flex items-center gap-1.5">
          <Select
            value={WECHAT_SAFE_TAGS.some((t) => t.tag === node.tag) ? node.tag : '__custom__'}
            onValueChange={(nextTag) => {
              if (nextTag === '__custom__') return
              onUpdateNode((prev) =>
                prev.kind === 'element'
                  ? { ...prev, tag: nextTag, children: isVoidTag(nextTag) ? [] : prev.children }
                  : prev,
              )
            }}
          >
            <SelectTrigger className="h-8 w-[124px] font-mono text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WECHAT_SAFE_TAGS.map((spec) => (
                <SelectItem key={spec.tag} value={spec.tag} className="font-mono text-xs">
                  &lt;{spec.tag}&gt; {spec.name}
                </SelectItem>
              ))}
              {!WECHAT_SAFE_TAGS.some((t) => t.tag === node.tag) && (
                <SelectItem value="__custom__" className="font-mono text-xs">
                  &lt;{node.tag}&gt;
                </SelectItem>
              )}
            </SelectContent>
          </Select>

          <Input
            value={defaultTo(node.label, '')}
            onChange={(e) =>
              onUpdateNode((prev) =>
                prev.kind === 'element'
                  ? { ...prev, label: e.target.value !== '' ? e.target.value : void 0 }
                  : prev,
              )
            }
            placeholder="节点备注名…"
            className="h-8 flex-1 text-xs"
          />
        </div>

        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            {!isVoidTag(node.tag) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 gap-1 px-2 text-[11px]"
                onClick={onAddChildSection}
              >
                <Plus className="size-3" />
                子 section
              </Button>
            )}
            {!isVoidTag(node.tag) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-[11px] text-muted-foreground"
                onClick={() => {
                  const child = createPresetNode('p')
                  onUpdateNode((prev) =>
                    prev.kind === 'element' ? { ...prev, children: [...prev.children, child] } : prev,
                  )
                }}
              >
                <Plus className="size-3" />
                段落
              </Button>
            )}
          </div>
          <div className="flex items-center gap-0.5">
            <Button type="button" size="icon" variant="ghost" className="size-7" title="复制当前节点" onClick={onDuplicateNode}>
              <Copy className="size-3.5" />
            </Button>
            <Button type="button" size="icon" variant="ghost" className="size-7 text-destructive hover:text-destructive" title="删除当前节点" onClick={onDeleteNode}>
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* 若该元素仅含纯文本，支持直接改字 */}
        {isNotNil(directText) && (
          <div className="space-y-1 pt-0.5">
            <Label className="text-[11px] text-muted-foreground">节点文字</Label>
            <Textarea
              value={directText}
              onChange={(e) => {
                const nextText = e.target.value
                onUpdateNode((prev) => {
                  if (prev.kind !== 'element') return prev
                  return {
                    ...prev,
                    children: nextText === '' ? [] : [{ id: createDraftNodeId(), kind: 'text', text: nextText }],
                  }
                })
              }}
              rows={2}
              placeholder="输入文本内容…"
              className="min-h-[52px] text-xs leading-relaxed"
            />
          </div>
        )}
      </div>

      {/* 1. 布局（Display & Flex） */}
      <div className="space-y-3 border-b px-5 pb-3">
        <SectionHead
          title="布局"
          value={displayVal !== '' ? displayVal : '默认'}
          isCollapsed={isLayoutCollapsed}
          onToggle={() => onToggleSection({ key: 'nodeLayout', isDefaultCollapsed: false })}
        />
        {!isLayoutCollapsed && (
          <div className="space-y-3">
            {/* display 快捷点选 + !important */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] text-muted-foreground">display</Label>
                <button
                  type="button"
                  onClick={applyQuickFlexCenter}
                  className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                >
                  一键 Flex 居中
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="grid flex-1 grid-cols-3 gap-1">
                  {DISPLAY_OPTIONS.map((opt) => {
                    const isActive = displayVal === opt
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateStyles(setStyleEntry(styles, 'display', isActive ? '' : opt))}
                        className={cn(
                          'h-7 rounded-md border px-1.5 font-mono text-[10.5px] transition-colors cursor-pointer truncate',
                          isActive
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-foreground/80 hover:bg-accent',
                        )}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
                <ImportantToggle
                  isImportant={displayEntry?.isImportant === true}
                  isDisabled={displayVal === ''}
                  onClick={() => updateStyles(toggleStyleImportant(styles, 'display'))}
                />
              </div>
            </div>

            {/* Flex 专属参数：方向 / justify-content / align-items / wrap / gap */}
            {isFlex && (
              <div className="space-y-2.5 rounded-lg border border-border/70 bg-muted/25 p-2.5">
                {/* flex-direction */}
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">主轴方向（flex-direction）</Label>
                  <div className="flex items-center gap-1.5">
                    <div className="grid flex-1 grid-cols-2 gap-1">
                      {FLEX_DIR_OPTIONS.map(([val, text]) => {
                        const isActive = getStyleEntry(styles, 'flex-direction')?.value === val
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => updateStyles(setStyleEntry(styles, 'flex-direction', isActive ? '' : val))}
                            className={cn(
                              'h-7 rounded border px-1.5 text-[11px] transition-colors cursor-pointer',
                              isActive
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-background text-foreground/80 hover:bg-accent',
                            )}
                          >
                            {text}
                          </button>
                        )
                      })}
                    </div>
                    <ImportantToggle
                      isImportant={getStyleEntry(styles, 'flex-direction')?.isImportant === true}
                      isDisabled={isNil(getStyleEntry(styles, 'flex-direction'))}
                      onClick={() => updateStyles(toggleStyleImportant(styles, 'flex-direction'))}
                    />
                  </div>
                </div>

                {/* justify-content */}
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">主轴对齐（justify-content）</Label>
                  <div className="flex items-center gap-1.5">
                    <Select
                      value={defaultTo(getStyleEntry(styles, 'justify-content')?.value, '__none__')}
                      onValueChange={(v) => updateStyles(setStyleEntry(styles, 'justify-content', v === '__none__' ? '' : v))}
                    >
                      <SelectTrigger className="h-7 flex-1 text-xs">
                        <SelectValue placeholder="未设置" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__" className="text-xs text-muted-foreground">未设置</SelectItem>
                        {JUSTIFY_OPTIONS.map(([val, text]) => (
                          <SelectItem key={val} value={val} className="text-xs">{text}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <ImportantToggle
                      isImportant={getStyleEntry(styles, 'justify-content')?.isImportant === true}
                      isDisabled={isNil(getStyleEntry(styles, 'justify-content'))}
                      onClick={() => updateStyles(toggleStyleImportant(styles, 'justify-content'))}
                    />
                  </div>
                </div>

                {/* align-items */}
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">交叉轴对齐（align-items）</Label>
                  <div className="flex items-center gap-1.5">
                    <Select
                      value={defaultTo(getStyleEntry(styles, 'align-items')?.value, '__none__')}
                      onValueChange={(v) => updateStyles(setStyleEntry(styles, 'align-items', v === '__none__' ? '' : v))}
                    >
                      <SelectTrigger className="h-7 flex-1 text-xs">
                        <SelectValue placeholder="未设置" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__" className="text-xs text-muted-foreground">未设置</SelectItem>
                        {ALIGN_OPTIONS.map(([val, text]) => (
                          <SelectItem key={val} value={val} className="text-xs">{text}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <ImportantToggle
                      isImportant={getStyleEntry(styles, 'align-items')?.isImportant === true}
                      isDisabled={isNil(getStyleEntry(styles, 'align-items'))}
                      onClick={() => updateStyles(toggleStyleImportant(styles, 'align-items'))}
                    />
                  </div>
                </div>

                {/* gap */}
                <StyleInputRow
                  label="元素间距"
                  propName="gap"
                  placeholder="如 10px"
                  styles={styles}
                  onChangeStyles={updateStyles}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. 尺寸与间距 */}
      <div className="space-y-3 border-b px-5 pb-3">
        <SectionHead
          title="尺寸与间距"
          isCollapsed={isSpacingCollapsed}
          onToggle={() => onToggleSection({ key: 'nodeSpacing', isDefaultCollapsed: false })}
        />
        {!isSpacingCollapsed && (
          <div className="space-y-2.5">
            <StyleInputRow label="宽度" propName="width" placeholder="如 100% / 320px" styles={styles} onChangeStyles={updateStyles} />
            <StyleInputRow label="最大宽度" propName="max-width" placeholder="如 100% / 330px" styles={styles} onChangeStyles={updateStyles} />
            <StyleInputRow label="内边距" propName="padding" placeholder="如 12px 16px" styles={styles} onChangeStyles={updateStyles} />
            <StyleInputRow label="外边距" propName="margin" placeholder="如 12px 0" styles={styles} onChangeStyles={updateStyles} />
          </div>
        )}
      </div>

      {/* 3. 文字与排版 */}
      <div className="space-y-3 border-b px-5 pb-3">
        <SectionHead
          title="文字与排版"
          isCollapsed={isTypoCollapsed}
          onToggle={() => onToggleSection({ key: 'nodeTypo', isDefaultCollapsed: true })}
        />
        {!isTypoCollapsed && (
          <div className="space-y-2.5">
            <StyleInputRow label="字号" propName="font-size" placeholder="如 15px" styles={styles} onChangeStyles={updateStyles} />
            <StyleInputRow label="行高" propName="line-height" placeholder="如 1.75" styles={styles} onChangeStyles={updateStyles} />
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">字重（font-weight）</Label>
              <div className="flex items-center gap-1.5">
                <div className="grid flex-1 grid-cols-4 gap-1">
                  {FONT_WEIGHT_OPTIONS.map(([val, text]) => {
                    const isActive = getStyleEntry(styles, 'font-weight')?.value === val
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateStyles(setStyleEntry(styles, 'font-weight', isActive ? '' : val))}
                        className={cn(
                          'h-7 rounded border text-[11px] transition-colors cursor-pointer',
                          isActive ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-accent',
                        )}
                      >
                        {text}
                      </button>
                    )
                  })}
                </div>
                <ImportantToggle
                  isImportant={getStyleEntry(styles, 'font-weight')?.isImportant === true}
                  isDisabled={isNil(getStyleEntry(styles, 'font-weight'))}
                  onClick={() => updateStyles(toggleStyleImportant(styles, 'font-weight'))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground">对齐（text-align）</Label>
              <div className="flex items-center gap-1.5">
                <div className="grid flex-1 grid-cols-4 gap-1">
                  {TEXT_ALIGN_OPTIONS.map(([val, text]) => {
                    const isActive = getStyleEntry(styles, 'text-align')?.value === val
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateStyles(setStyleEntry(styles, 'text-align', isActive ? '' : val))}
                        className={cn(
                          'h-7 rounded border text-[11px] transition-colors cursor-pointer',
                          isActive ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:bg-accent',
                        )}
                      >
                        {text}
                      </button>
                    )
                  })}
                </div>
                <ImportantToggle
                  isImportant={getStyleEntry(styles, 'text-align')?.isImportant === true}
                  isDisabled={isNil(getStyleEntry(styles, 'text-align'))}
                  onClick={() => updateStyles(toggleStyleImportant(styles, 'text-align'))}
                />
              </div>
            </div>
            <StyleColorRow label="文字颜色" propName="color" placeholder="#334155" styles={styles} onChangeStyles={updateStyles} />
          </div>
        )}
      </div>

      {/* 4. 外观与边框 */}
      <div className="space-y-3 border-b px-5 pb-3">
        <SectionHead
          title="外观与边框"
          isCollapsed={isAppearCollapsed}
          onToggle={() => onToggleSection({ key: 'nodeAppear', isDefaultCollapsed: true })}
        />
        {!isAppearCollapsed && (
          <div className="space-y-2.5">
            <StyleColorRow label="背景颜色" propName="background-color" placeholder="#FFFFFF" styles={styles} onChangeStyles={updateStyles} />
            <StyleInputRow label="边框" propName="border" placeholder="如 1px solid #e2e8f0" styles={styles} onChangeStyles={updateStyles} />
            <StyleInputRow label="圆角" propName="border-radius" placeholder="如 10px" styles={styles} onChangeStyles={updateStyles} />
            <StyleInputRow label="阴影" propName="box-shadow" placeholder="如 0 4px 12px rgba(0,0,0,0.06)" styles={styles} onChangeStyles={updateStyles} />
            <StyleInputRow label="不透明度" propName="opacity" placeholder="0 ~ 1" styles={styles} onChangeStyles={updateStyles} />
          </div>
        )}
      </div>

      {/* 5. 元素属性（如 img src / svg viewBox / 自定义属性） */}
      <div className="space-y-3 border-b px-5 pb-3">
        <SectionHead
          title="元素属性"
          value={Object.keys(node.attrs).length}
          isCollapsed={isAttrsCollapsed}
          onToggle={() => onToggleSection({ key: 'nodeAttrs', isDefaultCollapsed: node.tag !== 'img' && node.tag !== 'svg' })}
        />
        {!isAttrsCollapsed && (
          <div className="space-y-2.5">
            {node.tag === 'img' && (
              <>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">图片地址（src）</Label>
                  <Input
                    value={defaultTo(node.attrs['src'], '')}
                    onChange={(e) => updateAttrs({ ...node.attrs, src: e.target.value })}
                    placeholder="https://mmbiz.qpic.cn/..."
                    className="h-7 font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] text-muted-foreground">替代文本（alt）</Label>
                  <Input
                    value={defaultTo(node.attrs['alt'], '')}
                    onChange={(e) => updateAttrs({ ...node.attrs, alt: e.target.value })}
                    placeholder="图片描述"
                    className="h-7 text-xs"
                  />
                </div>
              </>
            )}
            {node.tag === 'svg' && (
              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">viewBox</Label>
                <Input
                  value={defaultTo(node.attrs['viewBox'], '')}
                  onChange={(e) => updateAttrs({ ...node.attrs, viewBox: e.target.value })}
                  placeholder="0 0 600 120"
                  className="h-7 font-mono text-xs"
                />
              </div>
            )}

            {Object.entries(node.attrs).map(([key, val]) => (
              <div key={key} className="flex items-center gap-1.5">
                <span className="w-20 shrink-0 truncate font-mono text-[11px] text-muted-foreground" title={key}>
                  {key}
                </span>
                <Input
                  value={val}
                  onChange={(e) => updateAttrs({ ...node.attrs, [key]: e.target.value })}
                  className="h-7 flex-1 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const copy = { ...node.attrs }
                    delete copy[key]
                    updateAttrs(copy)
                  }}
                  className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                  aria-label={`删除属性 ${key}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}

            <div className="flex items-center gap-1 pt-1">
              <Input
                value={newAttrKey}
                onChange={(e) => setNewAttrKey(e.target.value)}
                placeholder="属性名"
                className="h-7 w-24 font-mono text-xs"
              />
              <Input
                value={newAttrVal}
                onChange={(e) => setNewAttrVal(e.target.value)}
                placeholder="属性值"
                className="h-7 flex-1 font-mono text-xs"
              />
              <Button type="button" size="icon" variant="outline" className="size-7 shrink-0" onClick={handleAddAttr} title="新增属性">
                <Plus className="size-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* 6. 全部样式明细 & 自定义 CSS（含 !important 总览，对应 SectionEx.important） */}
      <div className="space-y-3 border-b px-5 pb-3">
        <SectionHead
          title="样式明细 / !important"
          value={importantCount > 0 ? `${styles.length} · !${importantCount}` : styles.length}
          valueClassName={importantCount > 0 ? 'bg-amber-500 text-white hover:bg-amber-500' : void 0}
          isCollapsed={isAllStylesCollapsed}
          onToggle={() => onToggleSection({ key: 'nodeAllStyles', isDefaultCollapsed: true })}
        />
        {!isAllStylesCollapsed && (
          <div className="space-y-2">
            {styles.length === 0 ? (
              <p className="text-xs text-muted-foreground">当前节点暂无内联样式</p>
            ) : (
              <div className="space-y-1.5">
                {styles.map((entry) => (
                  <div key={entry.prop} className="flex items-center gap-1">
                    <span className="w-24 shrink-0 truncate font-mono text-[11px] text-foreground/85" title={entry.prop}>
                      {entry.prop}
                    </span>
                    <Input
                      value={entry.value}
                      onChange={(e) => updateStyles(setStyleEntry(styles, entry.prop, e.target.value, entry.isImportant))}
                      className="h-7 flex-1 font-mono text-[11px]"
                    />
                    <ImportantToggle
                      isImportant={entry.isImportant === true}
                      onClick={() => updateStyles(toggleStyleImportant(styles, entry.prop))}
                    />
                    <button
                      type="button"
                      onClick={() => updateStyles(removeStyleEntry(styles, entry.prop))}
                      className="rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                      aria-label={`删除样式 ${entry.prop}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* 新增任意 CSS 属性 */}
            <div className="flex items-center gap-1 pt-1">
              <Input
                value={customProp}
                onChange={(e) => setCustomProp(e.target.value)}
                placeholder="CSS 属性"
                className="h-7 w-24 font-mono text-[11px]"
              />
              <Input
                value={customVal}
                onChange={(e) => setCustomVal(e.target.value)}
                placeholder="值"
                className="h-7 flex-1 font-mono text-[11px]"
              />
              <ImportantToggle
                isImportant={isCustomImportant}
                onClick={() => setIsCustomImportant((v) => !v)}
              />
              <Button type="button" size="icon" variant="outline" className="size-7 shrink-0" onClick={handleAddCustomStyle} title="添加样式">
                <Plus className="size-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

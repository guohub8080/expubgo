/**
 * 词表「内容」面板（紧凑单栏卡片流，适配 280px~460px 可缩放浮动面板）：
 * - 每条词仅保留高频核心控制（勾选 / 词文本 / 词频数字+权重进度底条 / 色块 / 背景框 / 高级属性弹窗），
 *   彻底告别 10 列挤爆宽度的表格；
 * - 逐词字体、角度、竖排、重复、锁定颜色、删除收敛至轻量 Popover，自定义项以极简小徽标直观呈现。
 */
import { useMemo, useState } from 'react'
import {
  Download,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge'
import { Button } from '@shadcn/components/ui/button'
import { ButtonGroup, ButtonGroupItem } from '@shadcn/components/ui/button-group'
import { Checkbox } from '@shadcn/components/ui/checkbox'
import { Input } from '@shadcn/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@shadcn/components/ui/input-group'
import { Label } from '@shadcn/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover'
import { ScrollArea } from '@shadcn/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shadcn/components/ui/select'
import { Separator } from '@shadcn/components/ui/separator'
import { Slider } from '@shadcn/components/ui/slider'
import { Switch } from '@shadcn/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import { ColorPicker } from '@shadcn/components/ui/color-picker.tsx'
import type { WordBgBox, WordBgKind, WordCloudFontOption, WordRow } from '../types'

interface ContentPanelProps {
  words: WordRow[]
  fontOptions: readonly WordCloudFontOption[]
  onUpdateWord: (id: number, patch: Partial<WordRow>) => void
  onBatchUpdateWords: (ids: Set<number>, updater: (row: WordRow) => WordRow) => void
  onAddWord: (text: string) => void
  onRemoveWord: (id: number) => void
  onResetWords: () => void
  onRandomPreset: () => void
  onOpenImport: () => void
  onExportCsv: () => void
}

const DEFAULT_FONT_SENTINEL = '__default__'

const SOLID_BG_SWATCHES = [
  '#ffd43b',
  '#e05a47',
  '#5b8ff9',
  '#2a9d8f',
  '#8e6cbf',
  '#1d3557',
  '#ec4899',
  '#f97316',
] as const

const GRID_BG_SWATCHES = ['#eef8f6', '#fefce8', '#fff1f2', '#eff6ff', '#ffffff'] as const

function WordBgPopover({
  bgBox,
  onChange,
}: {
  bgBox: WordBgBox
  onChange: (next: WordBgBox) => void
}) {
  const label = bgBox.kind === 'grid' ? '格' : bgBox.kind === 'solid' ? '色' : '框'
  const triggerVariant = bgBox.kind === 'none' ? 'ghost' : 'secondary'
  const triggerTint =
    bgBox.kind === 'grid'
      ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
      : bgBox.kind === 'solid'
        ? 'border border-amber-500/40 bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300'
        : 'text-muted-foreground/70 hover:text-foreground'

  const handleKindChange = (raw: string) => {
    const kind = raw as WordBgKind
    if (kind === 'none') {
      onChange({ kind: 'none' })
    } else if (kind === 'solid') {
      onChange({
        kind: 'solid',
        bgColor: bgBox.bgColor,
        radiusRatio: defaultTo(bgBox.radiusRatio, 0.14),
      })
    } else {
      onChange({
        kind: 'grid',
        bgColor: defaultTo(bgBox.bgColor, '#eef8f6'),
        borderColor: defaultTo(bgBox.borderColor, '#334155'),
        gridStyle: defaultTo(bgBox.gridStyle, 'tian'),
      })
    }
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={triggerVariant}
          size="xs"
          title="配置单词背景框（无 / 纯色底框 / 田字格）"
          className={`size-6 px-0 text-[11px] shrink-0 ${triggerTint}`}
        >
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 space-y-3" align="start">
        <Label className="text-xs font-medium">单词背景框</Label>
        <Tabs value={bgBox.kind} onValueChange={handleKindChange}>
          <TabsList size="sm" className="grid w-full grid-cols-3">
            <TabsTrigger value="none" className="text-xs py-1">
              无
            </TabsTrigger>
            <TabsTrigger value="solid" className="text-xs py-1">
              纯色框
            </TabsTrigger>
            <TabsTrigger value="grid" className="text-xs py-1">
              田字格
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {bgBox.kind === 'solid' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">底框颜色</Label>
              <div className="flex items-center gap-1.5">
                <ColorPicker
                  value={defaultTo(bgBox.bgColor, '#ffd43b')}
                  isAuto={bgBox.bgColor === void 0}
                  swatches={SOLID_BG_SWATCHES}
                  title="底框颜色"
                  onChange={(hex) => onChange({ ...bgBox, bgColor: hex })}
                  onResetAuto={() => onChange({ ...bgBox, bgColor: void 0 })}
                />
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  className="h-6 px-1 text-[11px]"
                  onClick={() => onChange({ ...bgBox, bgColor: void 0 })}
                >
                  跟随词色
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <Label className="text-xs text-muted-foreground">圆角比例</Label>
                <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                  {Math.round(defaultTo(bgBox.radiusRatio, 0.14) * 100)}%
                </Badge>
              </div>
              <Slider
                min={0}
                max={45}
                step={5}
                value={[Math.round(defaultTo(bgBox.radiusRatio, 0.14) * 100)]}
                onValueChange={([v]) => onChange({ ...bgBox, radiusRatio: v / 100 })}
              />
            </div>
          </div>
        )}

        {bgBox.kind === 'grid' && (
          <div className="space-y-3">
            <ButtonGroup className="h-7">
              <ButtonGroupItem
                type="button"
                onClick={() => onChange({ ...bgBox, gridStyle: 'tian' })}
                className={`text-xs ${
                  defaultTo(bgBox.gridStyle, 'tian') === 'tian'
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground'
                    : ''
                }`}
              >
                田字格
              </ButtonGroupItem>
              <ButtonGroupItem
                type="button"
                onClick={() => onChange({ ...bgBox, gridStyle: 'mi' })}
                className={`text-xs ${
                  bgBox.gridStyle === 'mi'
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground'
                    : ''
                }`}
              >
                米字格
              </ButtonGroupItem>
            </ButtonGroup>

            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">纸格底色</Label>
              <ColorPicker
                value={defaultTo(bgBox.bgColor, '#eef8f6')}
                swatches={GRID_BG_SWATCHES}
                title="纸格底色"
                onChange={(hex) => onChange({ ...bgBox, bgColor: hex })}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">边框与虚线色</Label>
              <ColorPicker
                value={defaultTo(bgBox.borderColor, '#334155')}
                title="边框与虚线色"
                onChange={(hex) => onChange({ ...bgBox, borderColor: hex })}
              />
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

function WordDetailPopover({
  row,
  fontOptions,
  onUpdate,
  onRemove,
}: {
  row: WordRow
  fontOptions: readonly WordCloudFontOption[]
  onUpdate: (patch: Partial<WordRow>) => void
  onRemove: () => void
}) {
  const hasCustom =
    row.isVertical ||
    !row.isRepeat ||
    row.isLocked ||
    row.angle !== 'auto' ||
    isNotNil(row.fontFamily)

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={hasCustom ? 'secondary' : 'ghost'}
          size="icon-xs"
          className={`size-6 shrink-0 ${
            hasCustom ? 'text-primary' : 'text-muted-foreground/70 hover:text-foreground'
          }`}
          title="词语详细设置（字体 / 角度 / 竖排 / 重复 / 锁色 / 删除）"
        >
          <SlidersHorizontal className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 space-y-3" align="end">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-semibold truncate max-w-44">{row.text}</Label>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="size-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            title="删除该词"
            onClick={onRemove}
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>

        <Separator />

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">单独字体</Label>
          <Select
            value={defaultTo(row.fontFamily, DEFAULT_FONT_SENTINEL)}
            onValueChange={(val) =>
              onUpdate({
                fontFamily: val === DEFAULT_FONT_SENTINEL ? void 0 : val,
              })
            }
          >
            <SelectTrigger size="sm" className="w-full h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={DEFAULT_FONT_SENTINEL} className="text-xs">
                跟随主字体
              </SelectItem>
              {fontOptions.map((f) => (
                <SelectItem key={f.key} value={f.key} className="text-xs">
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs text-muted-foreground">旋转角度</Label>
          <div className="flex items-center gap-1.5">
            <Input
              type="number"
              min={-180}
              max={360}
              placeholder="自动"
              value={row.angle === 'auto' ? '' : row.angle}
              onChange={(e) => {
                const raw = e.target.value.trim()
                if (raw.length === 0) {
                  onUpdate({ angle: 'auto' })
                } else {
                  const n = Number.parseInt(raw, 10)
                  if (!Number.isNaN(n)) {
                    onUpdate({ angle: Math.min(360, Math.max(-180, n)) })
                  }
                }
              }}
              className="h-7 w-20 text-center text-xs md:text-xs tabular-nums"
            />
            {row.angle !== 'auto' && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="h-7 px-1.5 text-[11px]"
                onClick={() => onUpdate({ angle: 'auto' })}
              >
                自动
              </Button>
            )}
          </div>
        </div>

        <Separator />

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <Label htmlFor={`wc-v-${row.id}`} className="text-xs cursor-pointer">
              竖排文字
            </Label>
            <Switch
              id={`wc-v-${row.id}`}
              checked={row.isVertical}
              onCheckedChange={(v) => onUpdate({ isVertical: v })}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor={`wc-r-${row.id}`} className="text-xs cursor-pointer">
              允许空隙重复填充
            </Label>
            <Switch
              id={`wc-r-${row.id}`}
              checked={row.isRepeat}
              onCheckedChange={(v) => onUpdate({ isRepeat: v })}
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor={`wc-l-${row.id}`} className="text-xs cursor-pointer">
              锁定颜色（换色盘保留）
            </Label>
            <Switch
              id={`wc-l-${row.id}`}
              checked={row.isLocked}
              onCheckedChange={(v) => onUpdate({ isLocked: v })}
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function ContentPanel({
  words,
  fontOptions,
  onUpdateWord,
  onBatchUpdateWords,
  onAddWord,
  onRemoveWord,
  onResetWords,
  onRandomPreset,
  onOpenImport,
  onExportCsv,
}: ContentPanelProps) {
  const [search, setSearch] = useState('')
  const [newWord, setNewWord] = useState('')
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set())
  const [batchWeightExpr, setBatchWeightExpr] = useState('+5')
  const [isBatchWeightOpen, setIsBatchWeightOpen] = useState(false)

  const maxWeight = useMemo(
    () => Math.max(1, ...words.map((w) => w.weight)),
    [words],
  )

  const shownWords =
    search.trim().length > 0 ? words.filter((w) => w.text.includes(search.trim())) : words
  const isAllChecked = shownWords.length > 0 && shownWords.every((w) => checkedIds.has(w.id))

  const toggleAll = (checked: boolean) => {
    if (checked) {
      setCheckedIds(new Set(shownWords.map((w) => w.id)))
    } else {
      setCheckedIds(new Set())
    }
  }

  const toggleOne = (id: number, checked: boolean) => {
    setCheckedIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const handleAdd = () => {
    const trimmed = newWord.trim()
    if (trimmed.length === 0) return
    onAddWord(trimmed)
    setNewWord('')
  }

  const handleApplyBatchWeight = () => {
    const v = batchWeightExpr.trim()
    if (v.length === 0) return
    onBatchUpdateWords(checkedIds, (w) => {
      if (v.startsWith('+')) {
        const delta = Number(v.slice(1))
        return {
          ...w,
          weight: Math.min(500, w.weight + (Number.isFinite(delta) && delta > 0 ? delta : 0)),
        }
      }
      if (v.startsWith('-')) {
        const delta = Number(v.slice(1))
        return {
          ...w,
          weight: Math.max(1, w.weight - (Number.isFinite(delta) && delta > 0 ? delta : 0)),
        }
      }
      const n = Number.parseInt(v, 10)
      return Number.isNaN(n) ? w : { ...w, weight: Math.min(500, Math.max(1, n)) }
    })
    setIsBatchWeightOpen(false)
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* 顶部工具与搜索区 */}
      <div className="p-3 border-b border-border/70 space-y-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <Button size="xs" className="h-7 px-2.5 flex-1" onClick={onOpenImport}>
            <Upload className="size-3.5" />
            导入 / 分词
          </Button>
          <Button
            size="icon-xs"
            variant="outline"
            className="size-7"
            onClick={onRandomPreset}
            title="随机切换一组主题词表"
          >
            <Shuffle className="size-3.5" />
          </Button>
          <Button
            size="icon-xs"
            variant="outline"
            className="size-7"
            onClick={onExportCsv}
            title="导出当前词表为 CSV"
          >
            <Download className="size-3.5" />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            className="size-7 text-muted-foreground"
            onClick={onResetWords}
            title="恢复默认示例词表"
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Checkbox
            checked={isAllChecked}
            onCheckedChange={(v) => toggleAll(v === true)}
            aria-label="全选单词"
          />
          <InputGroup size="xs" className="flex-1">
            <InputGroupAddon align="inline-start" className="pl-2">
              <Search className="size-3.5" />
            </InputGroupAddon>
            <InputGroupInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`搜索词表（${words.length} 词）`}
              className="h-7 text-xs md:text-xs"
            />
          </InputGroup>
        </div>

        {/* 勾选批量操作栏 */}
        {checkedIds.size > 0 && (
          <div className="flex items-center gap-1 flex-wrap rounded-lg bg-primary/8 border border-primary/20 px-2 py-1.5">
            <Badge variant="default" className="text-[10px] px-1.5 py-0 h-5">
              已选 {checkedIds.size}
            </Badge>

            <Popover open={isBatchWeightOpen} onOpenChange={setIsBatchWeightOpen}>
              <PopoverTrigger asChild>
                <Button size="xs" variant="outline" className="h-5 px-1.5 text-[11px]">
                  调频
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-3 space-y-2" align="start">
                <Label className="text-xs">批量调整词频</Label>
                <p className="text-[11px] text-muted-foreground">
                  输入数字设值，或 +N / -N 增减
                </p>
                <div className="flex items-center gap-1.5">
                  <Input
                    value={batchWeightExpr}
                    onChange={(e) => setBatchWeightExpr(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleApplyBatchWeight()
                    }}
                    placeholder="+5 或 30"
                    className="h-7 text-xs flex-1"
                  />
                  <Button size="xs" className="h-7" onClick={handleApplyBatchWeight}>
                    应用
                  </Button>
                </div>
              </PopoverContent>
            </Popover>

            <Button
              size="xs"
              variant="outline"
              className="h-5 px-1.5 text-[11px]"
              onClick={() =>
                onBatchUpdateWords(checkedIds, (w) => ({
                  ...w,
                  bgBox: { kind: 'solid', radiusRatio: 0.14 },
                }))
              }
            >
              纯色框
            </Button>
            <Button
              size="xs"
              variant="outline"
              className="h-5 px-1.5 text-[11px]"
              onClick={() =>
                onBatchUpdateWords(checkedIds, (w) => ({
                  ...w,
                  bgBox: {
                    kind: 'grid',
                    bgColor: '#eef8f6',
                    borderColor: '#334155',
                    gridStyle: 'tian',
                  },
                }))
              }
            >
              田字格
            </Button>
            <Button
              size="xs"
              variant="outline"
              className="h-5 px-1.5 text-[11px]"
              onClick={() =>
                onBatchUpdateWords(checkedIds, (w) => ({ ...w, bgBox: { kind: 'none' } }))
              }
            >
              去框
            </Button>
            <Button
              size="xs"
              variant="outline"
              className="h-5 px-1.5 text-[11px]"
              onClick={() =>
                onBatchUpdateWords(checkedIds, (w) => ({ ...w, isVertical: !w.isVertical }))
              }
            >
              竖排
            </Button>
            <Button
              size="xs"
              variant="ghost"
              className="h-5 px-1.5 text-[11px] ml-auto"
              onClick={() => setCheckedIds(new Set())}
            >
              取消
            </Button>
          </div>
        )}
      </div>

      {/* 紧凑词项列表（无水平拥挤，底部轻权重条一目了然） */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="divide-y divide-border/50">
          {shownWords.map((w) => {
            const weightPct = Math.max(4, Math.min(100, Math.round((w.weight / maxWeight) * 100)))
            return (
              <div
                key={w.id}
                className={`group relative px-3 py-1.5 transition-colors hover:bg-muted/40 ${
                  w.isLocked ? 'bg-primary/[0.03]' : ''
                }`}
              >
                {/* 极轻底边词频权重进度条 */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-0 left-0 h-[1.5px] bg-primary/25 transition-all"
                  style={{ width: `${weightPct}%` }}
                />

                <div className="flex items-center gap-1.5">
                  <Checkbox
                    checked={checkedIds.has(w.id)}
                    onCheckedChange={(v) => toggleOne(w.id, v === true)}
                    aria-label={`选择 ${w.text}`}
                    className="shrink-0"
                  />

                  <div className="flex-1 min-w-0 flex items-center gap-1">
                    <Input
                      size="xs"
                      value={w.text}
                      onChange={(e) => onUpdateWord(w.id, { text: e.target.value })}
                      className="h-7 px-1.5 text-xs md:text-xs font-medium border-transparent bg-transparent shadow-none inset-shadow-none hover:border-input focus-visible:bg-background min-w-0"
                    />
                    {w.isVertical && (
                      <Badge
                        variant="secondary"
                        className="h-4 px-1 text-[9px] shrink-0 text-primary"
                      >
                        竖
                      </Badge>
                    )}
                    {w.isLocked && (
                      <Lock className="size-2.5 text-primary/70 shrink-0" aria-label="已锁色" />
                    )}
                  </div>

                  <Input
                    size="xs"
                    type="number"
                    min={1}
                    max={500}
                    value={w.weight}
                    onChange={(e) => {
                      const v = Number.parseInt(e.target.value, 10)
                      onUpdateWord(w.id, {
                        weight: Number.isNaN(v) ? 1 : Math.min(500, Math.max(1, v)),
                      })
                    }}
                    title="词频权重 (1-500)"
                    className="h-6 w-12 px-1 text-center text-[11px] md:text-[11px] font-mono tabular-nums shadow-none shrink-0"
                  />

                  <ColorPicker
                    value={w.color === 'auto' ? '#64748b' : w.color}
                    isAuto={w.color === 'auto'}
                    title={w.color === 'auto' ? '词语颜色' : `词语颜色 ${w.color.toUpperCase()}`}
                    onChange={(hex) => onUpdateWord(w.id, { color: hex, isLocked: true })}
                    onResetAuto={() => onUpdateWord(w.id, { color: 'auto', isLocked: false })}
                  />

                  <WordBgPopover
                    bgBox={w.bgBox}
                    onChange={(next) => onUpdateWord(w.id, { bgBox: next })}
                  />

                  <WordDetailPopover
                    row={w}
                    fontOptions={fontOptions}
                    onUpdate={(patch) => onUpdateWord(w.id, patch)}
                    onRemove={() => onRemoveWord(w.id)}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </ScrollArea>

      <Separator />

      {/* 底部快速加词 */}
      <div className="p-2.5 flex items-center gap-1.5 shrink-0">
        <Input
          value={newWord}
          onChange={(e) => setNewWord(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd()
          }}
          placeholder="输入新词，回车添加…"
          className="h-8 text-xs md:text-xs flex-1"
        />
        <Button size="sm" className="h-8 px-2.5 text-xs shrink-0" onClick={handleAdd}>
          <Plus className="size-3.5" />
          添加
        </Button>
      </div>
    </div>
  )
}

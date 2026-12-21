/**
 * 左侧「内容」面板（全 shadcn/ui 改造）：
 * - InputGroup 搜索、Badge + Popover 批量词频/背景框操作、ScrollArea 词表；
 * - Checkbox、Input、Select（逐词字体）、ColorPickerButton、Popover+Tabs+Slider 背景框配置。
 */
import { useState } from 'react'
import {
  Check,
  Download,
  Lock,
  LockOpen,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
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
import { Tabs, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import { ExPubColorPicker } from '@dev/components/colorPicker'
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
  const label = bgBox.kind === 'grid' ? '格' : bgBox.kind === 'solid' ? '色' : '无'
  const triggerVariant = bgBox.kind === 'none' ? 'outline' : 'secondary'
  const triggerTint =
    bgBox.kind === 'grid'
      ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
      : bgBox.kind === 'solid'
        ? 'border border-amber-500/40 bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300'
        : 'text-muted-foreground'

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
          className={`w-7 h-6 px-0 text-[11px] ${triggerTint}`}
        >
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3 space-y-3" align="start">
        <Label className="text-xs font-medium">单词背景框</Label>
        <Tabs value={bgBox.kind} onValueChange={handleKindChange}>
          <TabsList className="w-full grid grid-cols-3 h-8">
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
                <ExPubColorPicker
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
              <ExPubColorPicker
                value={defaultTo(bgBox.bgColor, '#eef8f6')}
                swatches={GRID_BG_SWATCHES}
                title="纸格底色"
                onChange={(hex) => onChange({ ...bgBox, bgColor: hex })}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">边框与虚线色</Label>
              <ExPubColorPicker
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
      {/* 顶部动作栏 */}
      <div className="p-3 border-b border-border space-y-2 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button size="xs" className="h-7 px-2.5" onClick={onOpenImport}>
            <Upload className="size-3.5" />
            导入单词
          </Button>
          <Button
            size="xs"
            variant="outline"
            className="h-7 px-2"
            onClick={onRandomPreset}
            title="随机切换一组主题词表"
          >
            <Shuffle className="size-3.5" />
            随机词表
          </Button>
          <Button
            size="xs"
            variant="outline"
            className="h-7 px-2"
            onClick={onExportCsv}
            title="导出当前词表为 CSV"
          >
            <Download className="size-3.5" />
            导出
          </Button>
          <Button
            size="xs"
            variant="ghost"
            className="h-7 px-2 ml-auto text-muted-foreground"
            onClick={onResetWords}
            title="恢复默认示例词表"
          >
            <RotateCcw className="size-3.5" />
            重置
          </Button>
        </div>

        {/* shadcn InputGroup 搜索框 */}
        <InputGroup className="h-8">
          <InputGroupAddon align="inline-start" className="pl-2.5">
            <Search className="size-3.5" />
          </InputGroupAddon>
          <InputGroupInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`查找单词（共 ${words.length} 词）`}
            className="h-8 text-xs md:text-xs"
          />
        </InputGroup>

        {/* 批量操作条（勾选后展开，全部使用 shadcn Button / Popover / Badge） */}
        {checkedIds.size > 0 && (
          <div className="flex items-center gap-1 flex-wrap rounded-md bg-primary/8 border border-primary/20 px-2 py-1.5">
            <Badge variant="default" className="text-[10px] px-1.5 py-0 h-5">
              已选 {checkedIds.size}
            </Badge>

            <Popover open={isBatchWeightOpen} onOpenChange={setIsBatchWeightOpen}>
              <PopoverTrigger asChild>
                <Button size="xs" variant="outline" className="h-5 px-1.5 text-[11px]">
                  词频
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-3 space-y-2" align="start">
                <Label className="text-xs">批量调整词频</Label>
                <p className="text-[11px] text-muted-foreground">
                  输入数字直接设值，或 +N / -N 增减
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
              切竖排
            </Button>
            <Button
              size="xs"
              variant="outline"
              className="h-5 px-1.5 text-[11px]"
              onClick={() => onBatchUpdateWords(checkedIds, (w) => ({ ...w, isLocked: true }))}
            >
              锁色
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

      {/* 词表 ScrollArea */}
      <ScrollArea className="flex-1 min-h-0">
        <table className="w-full text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur border-b border-border text-[11px] text-muted-foreground">
            <tr>
              <th className="w-7 py-2 text-center">
                <Checkbox
                  checked={isAllChecked}
                  onCheckedChange={(v) => toggleAll(v === true)}
                  className="align-middle"
                  aria-label="全选单词"
                />
              </th>
              <th className="text-left py-2 pr-1 font-medium min-w-[5.25rem]">单词</th>
              <th className="w-16 py-2 text-center font-medium">字体</th>
              <th className="w-12 py-2 text-center font-medium">词频</th>
              <th className="w-12 py-2 text-center font-medium">色</th>
              <th className="w-8 py-2 text-center font-medium">框</th>
              <th className="w-11 py-2 text-center font-medium">角</th>
              <th className="w-7 py-2 text-center font-medium">竖</th>
              <th className="w-7 py-2 text-center font-medium">重</th>
              <th className="w-7 py-2 text-center font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {shownWords.map((w) => (
              <tr
                key={w.id}
                className={`transition-colors hover:bg-muted/40 ${
                  w.isLocked ? 'bg-primary/5' : ''
                }`}
              >
                <td className="text-center py-1.5">
                  <Checkbox
                    checked={checkedIds.has(w.id)}
                    onCheckedChange={(v) => toggleOne(w.id, v === true)}
                    className="align-middle"
                    aria-label={`选择 ${w.text}`}
                  />
                </td>
                <td className="py-1.5 pr-1">
                  <Input
                    value={w.text}
                    onChange={(e) => onUpdateWord(w.id, { text: e.target.value })}
                    className="h-6 px-1.5 text-xs md:text-xs border-transparent bg-transparent shadow-none hover:border-input focus-visible:bg-background"
                  />
                </td>
                <td className="text-center py-1.5 px-0.5">
                  <Select
                    value={defaultTo(w.fontFamily, DEFAULT_FONT_SENTINEL)}
                    onValueChange={(val) =>
                      onUpdateWord(w.id, {
                        fontFamily: val === DEFAULT_FONT_SENTINEL ? void 0 : val,
                      })
                    }
                  >
                    <SelectTrigger
                      size="sm"
                      className="h-6 w-15 px-1.5 text-[11px] gap-0.5 shadow-none"
                      title="单独指定该词字体"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={DEFAULT_FONT_SENTINEL} className="text-xs">
                        默认
                      </SelectItem>
                      {fontOptions.map((f) => (
                        <SelectItem key={f.key} value={f.key} className="text-xs">
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
                <td className="text-center py-1.5 px-0.5">
                  <Input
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
                    className="h-6 w-11 px-1 text-center text-[11px] md:text-[11px] tabular-nums shadow-none"
                  />
                </td>
                <td className="text-center py-1.5">
                  <div className="inline-flex items-center gap-0.5">
                    <ExPubColorPicker
                      value={w.color === 'auto' ? '#64748b' : w.color}
                      isAuto={w.color === 'auto'}
                      title={w.color === 'auto' ? '词语颜色' : `词语颜色 ${w.color.toUpperCase()}`}
                      onChange={(hex) => onUpdateWord(w.id, { color: hex, isLocked: true })}
                      onResetAuto={() => onUpdateWord(w.id, { color: 'auto', isLocked: false })}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => onUpdateWord(w.id, { isLocked: !w.isLocked })}
                      title={w.isLocked ? '已锁定颜色（重配色时保留）' : '点击锁定颜色'}
                      className="size-5 text-muted-foreground hover:text-primary"
                    >
                      {w.isLocked ? (
                        <Lock className="size-3 text-primary" />
                      ) : (
                        <LockOpen className="size-3 opacity-40" />
                      )}
                    </Button>
                  </div>
                </td>
                <td className="text-center py-1.5">
                  <WordBgPopover
                    bgBox={w.bgBox}
                    onChange={(next) => onUpdateWord(w.id, { bgBox: next })}
                  />
                </td>
                <td className="text-center py-1.5 px-0.5">
                  <Input
                    type="number"
                    min={-180}
                    max={360}
                    placeholder="自动"
                    value={w.angle === 'auto' ? '' : w.angle}
                    onChange={(e) => {
                      const raw = e.target.value.trim()
                      if (raw.length === 0) {
                        onUpdateWord(w.id, { angle: 'auto' })
                      } else {
                        const n = Number.parseInt(raw, 10)
                        if (!Number.isNaN(n)) {
                          onUpdateWord(w.id, { angle: Math.min(360, Math.max(-180, n)) })
                        }
                      }
                    }}
                    className="h-6 w-11 px-1 text-center text-[11px] md:text-[11px] tabular-nums shadow-none"
                    title="留空为自动角度"
                  />
                </td>
                <td className="text-center py-1.5">
                  <Button
                    type="button"
                    variant={w.isVertical ? 'default' : 'ghost'}
                    size="icon-xs"
                    onClick={() => onUpdateWord(w.id, { isVertical: !w.isVertical })}
                    className="size-6 text-[11px]"
                    title="切换竖排"
                  >
                    {w.isVertical ? '是' : '否'}
                  </Button>
                </td>
                <td className="text-center py-1.5">
                  <Button
                    type="button"
                    variant={w.isRepeat ? 'secondary' : 'ghost'}
                    size="icon-xs"
                    onClick={() => onUpdateWord(w.id, { isRepeat: !w.isRepeat })}
                    className="size-6 text-[11px]"
                    title="是否允许在剩余空隙重复填充"
                  >
                    {w.isRepeat ? <Check className="size-3" /> : '否'}
                  </Button>
                </td>
                <td className="text-center py-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => onRemoveWord(w.id)}
                    className="size-6 text-muted-foreground/70 hover:text-destructive"
                    title="删除该词"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollArea>

      <Separator />

      {/* 底部快速添加单词 */}
      <div className="p-2.5 bg-card flex items-center gap-1.5 shrink-0">
        <Input
          value={newWord}
          onChange={(e) => setNewWord(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd()
          }}
          placeholder="输入新单词，回车添加…"
          className="h-8 text-xs md:text-xs flex-1"
        />
        <Button size="sm" className="h-8 px-2.5 text-xs" onClick={handleAdd}>
          <Plus className="size-3.5" />
          添加
        </Button>
      </div>
    </div>
  )
}

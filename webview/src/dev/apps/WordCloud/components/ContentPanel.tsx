/**
 * 左侧「内容」面板：词表管理、搜索、批量操作、逐词字体/词频/颜色/背景框(无·色·格)/角度/竖排/重复/锁定。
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
import { isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button'
import { Input } from '@shadcn/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover'
import type { WordBgBox, WordCloudFontOption, WordRow } from '../types'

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
  const badgeClass =
    bgBox.kind === 'grid'
      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
      : bgBox.kind === 'solid'
        ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
        : 'border-border bg-muted/40 text-muted-foreground'

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="配置单词背景框（无 / 纯色底框 / 田字格）"
          className={`w-7 h-6 rounded border text-[11px] font-medium transition-colors hover:border-primary ${badgeClass}`}
        >
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-3 space-y-3" align="start">
        <div className="text-xs font-medium text-foreground">单词背景框</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['none', '无'],
              ['solid', '纯色框'],
              ['grid', '田字格'],
            ] as const
          ).map(([kind, text]) => (
            <button
              key={kind}
              type="button"
              onClick={() => {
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
              }}
              className={`py-1.5 text-xs rounded border transition-colors ${
                bgBox.kind === kind
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-muted/40 text-foreground hover:border-primary/60'
              }`}
            >
              {text}
            </button>
          ))}
        </div>

        {bgBox.kind === 'solid' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>底框颜色</span>
              <button
                type="button"
                className="text-[11px] text-primary hover:underline"
                onClick={() => onChange({ ...bgBox, bgColor: void 0 })}
              >
                跟随词色
              </button>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {SOLID_BG_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChange({ ...bgBox, bgColor: c })}
                  className={`w-5 h-5 rounded border ${
                    bgBox.bgColor === c ? 'ring-2 ring-primary ring-offset-1' : 'border-border/70'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <input
                type="color"
                value={defaultTo(bgBox.bgColor, '#ffd43b')}
                onChange={(e) => onChange({ ...bgBox, bgColor: e.target.value })}
                className="w-6 h-5 rounded border border-border cursor-pointer"
                title="自定义底框色"
              />
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>圆角</span>
                <span>{Math.round(defaultTo(bgBox.radiusRatio, 0.14) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.45}
                step={0.05}
                value={defaultTo(bgBox.radiusRatio, 0.14)}
                onChange={(e) => onChange({ ...bgBox, radiusRatio: Number(e.target.value) })}
                className="w-full accent-primary"
              />
            </div>
          </div>
        )}

        {bgBox.kind === 'grid' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['tian', '田字格'],
                  ['mi', '米字格'],
                ] as const
              ).map(([style, text]) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onChange({ ...bgBox, gridStyle: style })}
                  className={`py-1 text-xs rounded border ${
                    defaultTo(bgBox.gridStyle, 'tian') === style
                      ? 'border-primary bg-primary/10 text-primary font-medium'
                      : 'border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
            <div className="space-y-1">
              <div className="text-[11px] text-muted-foreground">纸格底色</div>
              <div className="flex items-center gap-1.5">
                {GRID_BG_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChange({ ...bgBox, bgColor: c })}
                    className={`w-5 h-5 rounded border ${
                      defaultTo(bgBox.bgColor, '#eef8f6') === c
                        ? 'ring-2 ring-primary ring-offset-1'
                        : 'border-border'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input
                  type="color"
                  value={defaultTo(bgBox.bgColor, '#eef8f6')}
                  onChange={(e) => onChange({ ...bgBox, bgColor: e.target.value })}
                  className="w-6 h-5 rounded border border-border cursor-pointer"
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>边框与虚线色</span>
              <input
                type="color"
                value={defaultTo(bgBox.borderColor, '#334155')}
                onChange={(e) => onChange({ ...bgBox, borderColor: e.target.value })}
                className="w-7 h-5 rounded border border-border cursor-pointer"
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

  const shownWords =
    search.trim().length > 0 ? words.filter((w) => w.text.includes(search.trim())) : words
  const isAllChecked = shownWords.length > 0 && shownWords.every((w) => checkedIds.has(w.id))

  const toggleAll = () => {
    if (isAllChecked) {
      setCheckedIds(new Set())
    } else {
      setCheckedIds(new Set(shownWords.map((w) => w.id)))
    }
  }

  const toggleOne = (id: number) => {
    setCheckedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleAdd = () => {
    const trimmed = newWord.trim()
    if (trimmed.length === 0) return
    onAddWord(trimmed)
    setNewWord('')
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* 顶部动作栏 */}
      <div className="p-3 border-b border-border space-y-2 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button size="sm" className="h-7 text-xs gap-1 px-2.5" onClick={onOpenImport}>
            <Upload className="w-3.5 h-3.5" />
            导入单词
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1 px-2"
            onClick={onRandomPreset}
            title="随机切换一组主题词表"
          >
            <Shuffle className="w-3.5 h-3.5" />
            随机词表
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1 px-2"
            onClick={onExportCsv}
            title="导出当前词表为 CSV"
          >
            <Download className="w-3.5 h-3.5" />
            导出
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs gap-1 px-2 ml-auto text-muted-foreground"
            onClick={onResetWords}
            title="恢复默认示例词表"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重置
          </Button>
        </div>

        {/* 搜索框 */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`查找单词（共 ${words.length} 词）`}
            className="h-7 pl-7 text-xs"
          />
        </div>

        {/* 批量操作条（勾选后展开） */}
        {checkedIds.size > 0 && (
          <div className="flex items-center gap-1 flex-wrap rounded-md bg-primary/10 border border-primary/20 px-2 py-1.5 text-[11px]">
            <span className="font-medium text-primary mr-1">已选 {checkedIds.size}</span>
            <button
              type="button"
              className="px-1.5 py-0.5 rounded bg-background border border-border hover:border-primary"
              onClick={() => {
                const raw = globalThis.prompt('批量词频：数字=设值，+N 增加，-N 减少', '+5')
                if (!isNotNil(raw) || raw.trim().length === 0) return
                const v = raw.trim()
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
              }}
            >
              词频
            </button>
            <button
              type="button"
              className="px-1.5 py-0.5 rounded bg-background border border-border hover:border-primary"
              onClick={() =>
                onBatchUpdateWords(checkedIds, (w) => ({
                  ...w,
                  bgBox: { kind: 'solid', radiusRatio: 0.14 },
                }))
              }
            >
              纯色框
            </button>
            <button
              type="button"
              className="px-1.5 py-0.5 rounded bg-background border border-border hover:border-primary"
              onClick={() =>
                onBatchUpdateWords(checkedIds, (w) => ({
                  ...w,
                  bgBox: { kind: 'grid', bgColor: '#eef8f6', borderColor: '#334155', gridStyle: 'tian' },
                }))
              }
            >
              田字格
            </button>
            <button
              type="button"
              className="px-1.5 py-0.5 rounded bg-background border border-border hover:border-primary"
              onClick={() =>
                onBatchUpdateWords(checkedIds, (w) => ({ ...w, bgBox: { kind: 'none' } }))
              }
            >
              去框
            </button>
            <button
              type="button"
              className="px-1.5 py-0.5 rounded bg-background border border-border hover:border-primary"
              onClick={() => onBatchUpdateWords(checkedIds, (w) => ({ ...w, isVertical: !w.isVertical }))}
            >
              切竖排
            </button>
            <button
              type="button"
              className="px-1.5 py-0.5 rounded bg-background border border-border hover:border-primary"
              onClick={() => onBatchUpdateWords(checkedIds, (w) => ({ ...w, isLocked: true }))}
            >
              锁色
            </button>
            <button
              type="button"
              className="px-1.5 py-0.5 rounded bg-background border border-border hover:border-primary"
              onClick={() => setCheckedIds(new Set())}
            >
              取消
            </button>
          </div>
        )}
      </div>

      {/* 词表滚动区 */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <table className="w-full text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur border-b border-border text-[11px] text-muted-foreground">
            <tr>
              <th className="w-6 py-2 text-center">
                <input
                  type="checkbox"
                  checked={isAllChecked}
                  onChange={toggleAll}
                  className="accent-primary"
                />
              </th>
              <th className="text-left py-2 pr-1 font-medium min-w-[5.5rem]">单词</th>
              <th className="w-14 py-2 text-center font-medium">字体</th>
              <th className="w-11 py-2 text-center font-medium">词频</th>
              <th className="w-10 py-2 text-center font-medium">色</th>
              <th className="w-8 py-2 text-center font-medium">框</th>
              <th className="w-10 py-2 text-center font-medium">角</th>
              <th className="w-6 py-2 text-center font-medium">竖</th>
              <th className="w-6 py-2 text-center font-medium">重</th>
              <th className="w-6 py-2 text-center font-medium"></th>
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
                  <input
                    type="checkbox"
                    checked={checkedIds.has(w.id)}
                    onChange={() => toggleOne(w.id)}
                    className="accent-primary"
                  />
                </td>
                <td className="py-1.5 pr-1">
                  <input
                    value={w.text}
                    onChange={(e) => onUpdateWord(w.id, { text: e.target.value })}
                    className="w-full bg-transparent text-foreground outline-none focus:ring-1 focus:ring-primary/50 rounded px-1 py-0.5 text-xs"
                  />
                </td>
                <td className="text-center py-1.5">
                  <select
                    value={defaultTo(w.fontFamily, '')}
                    onChange={(e) =>
                      onUpdateWord(w.id, {
                        fontFamily: e.target.value.length > 0 ? e.target.value : void 0,
                      })
                    }
                    className="w-13 bg-background border border-border rounded px-0.5 py-0.5 text-[11px] text-foreground"
                    title="单独指定该词字体"
                  >
                    <option value="">默认</option>
                    {fontOptions.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="text-center py-1.5">
                  <input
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
                    className="w-11 text-center bg-background border border-border rounded py-0.5 text-[11px] tabular-nums"
                  />
                </td>
                <td className="text-center py-1.5">
                  <div className="inline-flex items-center gap-0.5">
                    <input
                      type="color"
                      value={w.color === 'auto' ? '#64748b' : w.color}
                      onChange={(e) =>
                        onUpdateWord(w.id, { color: e.target.value, isLocked: true })
                      }
                      onDoubleClick={() =>
                        onUpdateWord(w.id, { color: 'auto', isLocked: false })
                      }
                      title={w.color === 'auto' ? '点击选色（双击恢复 auto）' : `${w.color}（双击恢复 auto）`}
                      className={`w-5 h-5 rounded border cursor-pointer ${
                        w.color === 'auto' ? 'opacity-45 border-dashed border-border' : 'border-border'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => onUpdateWord(w.id, { isLocked: !w.isLocked })}
                      title={w.isLocked ? '已锁定颜色（重配色时保留）' : '点击锁定颜色'}
                      className="text-muted-foreground hover:text-primary"
                    >
                      {w.isLocked ? (
                        <Lock className="w-3 h-3 text-primary" />
                      ) : (
                        <LockOpen className="w-3 h-3 opacity-40" />
                      )}
                    </button>
                  </div>
                </td>
                <td className="text-center py-1.5">
                  <WordBgPopover
                    bgBox={w.bgBox}
                    onChange={(next) => onUpdateWord(w.id, { bgBox: next })}
                  />
                </td>
                <td className="text-center py-1.5">
                  <input
                    type="number"
                    min={-180}
                    max={360}
                    placeholder="auto"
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
                    className="w-10 text-center bg-background border border-border rounded py-0.5 text-[11px] tabular-nums"
                    title="留空为 auto"
                  />
                </td>
                <td className="text-center py-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateWord(w.id, { isVertical: !w.isVertical })}
                    className={`w-5 h-5 rounded text-[11px] font-medium transition-colors ${
                      w.isVertical
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted'
                    }`}
                    title="切换竖排"
                  >
                    {w.isVertical ? '是' : '否'}
                  </button>
                </td>
                <td className="text-center py-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateWord(w.id, { isRepeat: !w.isRepeat })}
                    className={`w-5 h-5 rounded text-[11px] font-medium transition-colors ${
                      w.isRepeat
                        ? 'bg-muted text-foreground'
                        : 'text-muted-foreground/50 hover:bg-muted'
                    }`}
                    title="是否允许在剩余空隙重复填充"
                  >
                    {w.isRepeat ? <Check className="w-3 h-3 mx-auto" /> : '否'}
                  </button>
                </td>
                <td className="text-center py-1.5">
                  <button
                    type="button"
                    onClick={() => onRemoveWord(w.id)}
                    className="text-muted-foreground/60 hover:text-destructive p-0.5"
                    title="删除该词"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 底部快速添加单词 */}
      <div className="p-2.5 border-t border-border bg-card flex items-center gap-1.5 shrink-0">
        <Input
          value={newWord}
          onChange={(e) => setNewWord(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleAdd()
          }}
          placeholder="输入新单词，回车添加…"
          className="h-7 text-xs flex-1"
        />
        <Button size="sm" className="h-7 px-2.5 text-xs gap-1" onClick={handleAdd}>
          <Plus className="w-3.5 h-3.5" />
          添加
        </Button>
      </div>
    </div>
  )
}

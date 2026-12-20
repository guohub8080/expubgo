/**
 * 左侧「配置」面板：计算模式、大小、背景色/透明、文字配色（默认/多套颜色组+自定义/渐变色）、
 * 单词间距、镂空防钻词（fillCounters）、占用间隙、单词数量、遮罩透明度、颜色突出程度与旋转角度。
 */
import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button'
import { Input } from '@shadcn/components/ui/input'
import { PALETTE_PRESETS, QUICK_BG_COLORS } from '../presets'
import type { AngleMode, CalcMode, ColorMode, GapMode, WordsCountMode } from '../types'

interface ConfigPanelProps {
  calcMode: CalcMode
  sizeScale: number
  bg: string
  isBgTransparent: boolean
  colorMode: ColorMode
  palette: string[]
  gradientFrom: string
  gradientTo: string
  gradientDeg: number
  density: number
  isFillCounters: boolean
  gapMode: GapMode
  wordsMode: WordsCountMode
  wordsCustom: number
  placedCount: number
  maskOpacity: number
  emphasis: number
  angleMode: AngleMode
  angleSet: number[]
  onCalcModeChange: (v: CalcMode) => void
  onSizeScaleChange: (v: number) => void
  onBgChange: (v: string) => void
  onBgTransparentChange: (v: boolean) => void
  onColorModeChange: (v: ColorMode) => void
  onPaletteChange: (v: string[]) => void
  onGradientChange: (patch: { from?: string; to?: string; deg?: number }) => void
  onDensityChange: (v: number) => void
  onFillCountersChange: (v: boolean) => void
  onGapModeChange: (v: GapMode) => void
  onWordsModeChange: (v: WordsCountMode) => void
  onWordsCustomChange: (v: number) => void
  onMaskOpacityChange: (v: number) => void
  onEmphasisChange: (v: number) => void
  onAngleModeChange: (v: AngleMode) => void
  onAngleSetChange: (v: number[]) => void
}

const pillBtn = (isActive: boolean) =>
  `px-2.5 py-1 text-xs rounded-md border transition-colors ${
    isActive
      ? 'border-primary bg-primary text-primary-foreground font-medium'
      : 'border-border bg-muted/40 text-foreground hover:border-primary/60'
  }`

export function ConfigPanel({
  calcMode,
  sizeScale,
  bg,
  isBgTransparent,
  colorMode,
  palette,
  gradientFrom,
  gradientTo,
  gradientDeg,
  density,
  isFillCounters,
  gapMode,
  wordsMode,
  wordsCustom,
  placedCount,
  maskOpacity,
  emphasis,
  angleMode,
  angleSet,
  onCalcModeChange,
  onSizeScaleChange,
  onBgChange,
  onBgTransparentChange,
  onColorModeChange,
  onPaletteChange,
  onGradientChange,
  onDensityChange,
  onFillCountersChange,
  onGapModeChange,
  onWordsModeChange,
  onWordsCustomChange,
  onMaskOpacityChange,
  onEmphasisChange,
  onAngleModeChange,
  onAngleSetChange,
}: ConfigPanelProps) {
  const [customAngleInput, setCustomAngleInput] = useState('')
  const [newPaletteColor, setNewPaletteColor] = useState('#0ea5e9')

  const handleAddAngle = () => {
    const v = Number.parseInt(customAngleInput.trim(), 10)
    if (Number.isNaN(v)) return
    const clamped = Math.max(-90, Math.min(90, v))
    if (!angleSet.includes(clamped)) {
      onAngleSetChange([...angleSet, clamped])
    }
    setCustomAngleInput('')
  }

  return (
    <div className="p-3.5 space-y-4 overflow-y-auto h-full">
      {/* 计算模式 + 大小 */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-foreground">计算模式</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['default', '默认'],
              ['strict', '严格比例'],
              ['max', '大小相近'],
            ] as const
          ).map(([m, label]) => (
            <button key={m} type="button" className={pillBtn(calcMode === m)} onClick={() => onCalcModeChange(m)}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 pt-0.5">
          <span className="text-[11px] text-muted-foreground">小</span>
          <input
            type="range"
            min={0.35}
            max={1.25}
            step={0.05}
            value={sizeScale}
            onChange={(e) => onSizeScaleChange(Number(e.target.value))}
            className="flex-1 accent-primary"
          />
          <span className="text-[11px] text-muted-foreground">大</span>
          <span className="text-[11px] font-mono tabular-nums w-9 text-right text-muted-foreground">
            {Math.round(sizeScale * 100)}%
          </span>
        </div>
      </div>

      {/* 背景色 */}
      <div className="space-y-2 pt-2 border-t border-border/70">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-foreground">画布背景</span>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={isBgTransparent}
              onChange={(e) => onBgTransparentChange(e.target.checked)}
              className="accent-primary"
            />
            透明底
          </label>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {QUICK_BG_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              disabled={isBgTransparent}
              onClick={() => onBgChange(c)}
              className={`w-6 h-6 rounded border transition-transform disabled:opacity-40 ${
                !isBgTransparent && bg.toLowerCase() === c
                  ? 'ring-2 ring-primary ring-offset-1 scale-105'
                  : 'border-border'
              }`}
              style={{ backgroundColor: c }}
              title={c}
            />
          ))}
          <input
            type="color"
            value={bg}
            disabled={isBgTransparent}
            onChange={(e) => onBgChange(e.target.value)}
            className="w-7 h-6 rounded border border-border cursor-pointer disabled:opacity-40"
            title="自定义背景色"
          />
        </div>
      </div>

      {/* 文字颜色 */}
      <div className="space-y-2.5 pt-2 border-t border-border/70">
        <div className="text-xs font-medium text-foreground">文字颜色</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['colors', '颜色组'],
              ['gradient', '渐变色'],
              ['default', '形状取色'],
            ] as const
          ).map(([m, label]) => (
            <button key={m} type="button" className={pillBtn(colorMode === m)} onClick={() => onColorModeChange(m)}>
              {label}
            </button>
          ))}
        </div>

        {colorMode === 'colors' && (
          <div className="space-y-2.5">
            {/* 当前自定义色条 */}
            <div className="flex items-center gap-1 flex-wrap">
              {palette.map((c, idx) => (
                <span
                  key={`${c}-${idx}`}
                  className="group relative inline-flex items-center justify-center w-6 h-6 rounded border border-border/70"
                  style={{ backgroundColor: c }}
                  title={c}
                >
                  {palette.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onPaletteChange(palette.filter((_, i) => i !== idx))}
                      className="opacity-0 group-hover:opacity-100 absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-destructive text-white flex items-center justify-center"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </span>
              ))}
              <input
                type="color"
                value={newPaletteColor}
                onChange={(e) => setNewPaletteColor(e.target.value)}
                className="w-6 h-6 rounded border border-border cursor-pointer ml-1"
              />
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-1.5 text-[11px]"
                onClick={() => onPaletteChange([...palette, newPaletteColor])}
              >
                <Plus className="w-3 h-3" />
              </Button>
            </div>

            {/* 8 套预设色盘 */}
            <div className="grid grid-cols-2 gap-1.5">
              {PALETTE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onPaletteChange([...preset.colors])}
                  className="rounded-md border border-border p-1.5 hover:border-primary/70 transition-colors text-left space-y-1 bg-card/50"
                >
                  <div className="flex h-3.5 rounded overflow-hidden">
                    {preset.colors.map((c) => (
                      <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                  <div className="text-[10px] text-muted-foreground">{preset.name}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {colorMode === 'gradient' && (
          <div className="space-y-2 rounded-md border border-border p-2.5 bg-muted/20">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">起止色</span>
              <input
                type="color"
                value={gradientFrom}
                onChange={(e) => onGradientChange({ from: e.target.value })}
                className="w-8 h-6 rounded border border-border cursor-pointer"
              />
              <span className="text-muted-foreground">→</span>
              <input
                type="color"
                value={gradientTo}
                onChange={(e) => onGradientChange({ to: e.target.value })}
                className="w-8 h-6 rounded border border-border cursor-pointer"
              />
              <span className="ml-auto font-mono text-[11px] tabular-nums">{gradientDeg}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              step={15}
              value={gradientDeg}
              onChange={(e) => onGradientChange({ deg: Number(e.target.value) })}
              className="w-full accent-primary"
            />
          </div>
        )}
      </div>

      {/* 单词间距 + 镂空防钻词 + 占用间隙 */}
      <div className="space-y-3 pt-2 border-t border-border/70">
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-foreground">单词间距</span>
            <span className="text-muted-foreground font-mono tabular-nums">
              {Math.round(density * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={0.5}
            step={0.05}
            value={density}
            onChange={(e) => onDensityChange(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={isFillCounters}
            onChange={(e) => onFillCountersChange(e.target.checked)}
            className="accent-primary"
          />
          禁止在文字镂空处放词（O / 口 / 回内部）
        </label>

        <div className="space-y-1.5">
          <div className="text-xs font-medium text-foreground">占用间隙</div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              className={pillBtn(gapMode === 'default')}
              onClick={() => onGapModeChange('default')}
            >
              默认（紧凑轮廓）
            </button>
            <button
              type="button"
              className={pillBtn(gapMode === 'solo')}
              onClick={() => onGapModeChange('solo')}
            >
              独立文字（外接框）
            </button>
          </div>
        </div>
      </div>

      {/* 单词数量 */}
      <div className="space-y-2 pt-2 border-t border-border/70">
        <div className="text-xs font-medium text-foreground">单词数量</div>
        <div className="flex items-center gap-1.5">
          {(
            [
              ['auto', '自动'],
              ['keep', '保持'],
              ['custom', '自定义'],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              className={pillBtn(wordsMode === m)}
              onClick={() => {
                if (m === 'keep' && placedCount > 0) onWordsCustomChange(placedCount)
                onWordsModeChange(m)
              }}
            >
              {label}
            </button>
          ))}
          <Input
            type="number"
            min={5}
            max={500}
            value={wordsMode === 'custom' ? wordsCustom : placedCount}
            disabled={wordsMode !== 'custom'}
            onChange={(e) => {
              const v = Number.parseInt(e.target.value, 10)
              if (!Number.isNaN(v)) onWordsCustomChange(Math.max(5, Math.min(500, v)))
            }}
            className="w-16 h-7 text-xs text-center ml-auto tabular-nums"
          />
        </div>
      </div>

      {/* 遮罩透明度 & 颜色突出程度 */}
      <div className="space-y-3 pt-2 border-t border-border/70">
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-foreground">遮罩透明度</span>
            <span className="text-muted-foreground font-mono tabular-nums">
              {Math.round(maskOpacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={maskOpacity}
            onChange={(e) => onMaskOpacityChange(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="font-medium text-foreground">颜色突出程度</span>
            <span className="text-muted-foreground font-mono tabular-nums">{emphasis}</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={emphasis}
            onChange={(e) => onEmphasisChange(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>
      </div>

      {/* 旋转角度 */}
      <div className="space-y-2 pt-2 border-t border-border/70">
        <div className="text-xs font-medium text-foreground">旋转角度</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['zero', '不旋转'],
              ['random', '随机'],
              ['custom', '自定义'],
            ] as const
          ).map(([m, label]) => (
            <button key={m} type="button" className={pillBtn(angleMode === m)} onClick={() => onAngleModeChange(m)}>
              {label}
            </button>
          ))}
        </div>
        {angleMode === 'custom' && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[0, -45, 45, 90, -90].map((deg) => {
                const isSelected = angleSet.includes(deg)
                return (
                  <button
                    key={deg}
                    type="button"
                    className={pillBtn(isSelected)}
                    onClick={() =>
                      onAngleSetChange(
                        isSelected ? angleSet.filter((x) => x !== deg) : [...angleSet, deg],
                      )
                    }
                  >
                    {deg}°
                  </button>
                )
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                value={customAngleInput}
                onChange={(e) => setCustomAngleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddAngle()
                }}
                placeholder="输入角度 (-90~90)"
                className="h-7 text-xs flex-1"
              />
              <Button size="sm" variant="outline" className="h-7 text-xs px-2" onClick={handleAddAngle}>
                添加
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

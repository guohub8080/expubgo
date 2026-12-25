/**
 * 「配置」面板（手风琴可折叠分组设计）：
 * - 4 个逻辑分组独立可收起/展开，头部实时展示生效值摘要；
 * - 100% shadcn/ui + 全站共享 ExPubColorPicker。
 */
import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Badge } from '@shadcn/components/ui/badge'
import { Button } from '@shadcn/components/ui/button'
import { Card, CardContent } from '@shadcn/components/ui/card'
import { Input } from '@shadcn/components/ui/input'
import { Label } from '@shadcn/components/ui/label'
import { ScrollArea } from '@shadcn/components/ui/scroll-area'
import { Slider } from '@shadcn/components/ui/slider'
import { Switch } from '@shadcn/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import { ColorPicker } from '@shadcn/components/ui/color-picker.tsx'
import { PALETTE_PRESETS, QUICK_BG_COLORS } from '../presets'
import type { AngleMode, CalcMode, ColorMode, GapMode, WordsCountMode } from '../types'
import { CollapsibleSection } from './CollapsibleSection'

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

  const colorSummary =
    colorMode === 'colors' ? `颜色组(${palette.length})` : colorMode === 'gradient' ? '渐变色' : '形状取色'
  const angleSummary =
    angleMode === 'zero' ? '0°' : angleMode === 'random' ? '随机' : `${angleSet.length} 组`

  return (
    <ScrollArea className="h-full">
      <div className="pb-2">
        {/* 分组 1：色彩与画布 */}
        <CollapsibleSection
          title="色彩与画布"
          summary={isBgTransparent ? `透明 · ${colorSummary}` : colorSummary}
          defaultOpen
        >
          {/* 画布背景 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">画布背景</Label>
              <div className="flex items-center gap-2">
                <Label
                  htmlFor="wc-bg-transparent"
                  className="text-[11px] text-muted-foreground cursor-pointer"
                >
                  透明底
                </Label>
                <Switch
                  id="wc-bg-transparent"
                  checked={isBgTransparent}
                  onCheckedChange={onBgTransparentChange}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_BG_COLORS.map((c) => {
                const isSelected = !isBgTransparent && bg.toLowerCase() === c
                return (
                  <Button
                    key={c}
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    disabled={isBgTransparent}
                    onClick={() => onBgChange(c)}
                    title={c}
                    className={`size-6 p-0.5 ${isSelected ? 'ring-2 ring-primary ring-offset-1' : ''}`}
                  >
                    <span
                      className="block w-full h-full rounded-[3px] border border-border/50"
                      style={{ backgroundColor: c }}
                    />
                  </Button>
                )
              })}
              <ColorPicker
                value={bg}
                disabled={isBgTransparent}
                title="画布背景色"
                swatches={QUICK_BG_COLORS}
                onChange={onBgChange}
              />
            </div>
          </div>

          {/* 文字颜色 */}
          <div className="space-y-2.5 pt-1">
            <Label className="text-xs text-muted-foreground">文字配色</Label>
            <Tabs value={colorMode} onValueChange={(v) => onColorModeChange(v as ColorMode)}>
              <TabsList size="sm" className="grid w-full grid-cols-3">
                <TabsTrigger value="colors" className="text-xs py-1">
                  颜色组
                </TabsTrigger>
                <TabsTrigger value="gradient" className="text-xs py-1">
                  渐变色
                </TabsTrigger>
                <TabsTrigger value="default" className="text-xs py-1">
                  形状取色
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {colorMode === 'colors' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {palette.map((c, idx) => (
                    <div key={`${c}-${idx}`} className="group relative">
                      <span
                        className="block size-6 rounded-md border border-border/80 shadow-xs"
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                      {palette.length > 1 && (
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon-xs"
                          onClick={() => onPaletteChange(palette.filter((_, i) => i !== idx))}
                          className="opacity-0 group-hover:opacity-100 absolute -top-1.5 -right-1.5 size-4 rounded-full p-0"
                          title="移除此颜色"
                        >
                          <X className="size-2.5" />
                        </Button>
                      )}
                    </div>
                  ))}
                  <ColorPicker
                    value={newPaletteColor}
                    title="新增颜色组色值"
                    onChange={setNewPaletteColor}
                  />
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => onPaletteChange([...palette, newPaletteColor])}
                  >
                    <Plus className="size-3" />
                    加入
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {PALETTE_PRESETS.map((preset) => (
                    <Button
                      key={preset.id}
                      type="button"
                      variant="outline"
                      onClick={() => onPaletteChange([...preset.colors])}
                      className="h-auto p-1.5 flex-col items-stretch gap-1 shadow-none"
                    >
                      <div className="flex h-3 w-full rounded-xs overflow-hidden">
                        {preset.colors.map((c) => (
                          <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                      <span className="text-[11px] font-normal text-muted-foreground text-left">
                        {preset.name}
                      </span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {colorMode === 'gradient' && (
              <Card className="shadow-none bg-muted/20">
                <CardContent className="p-3 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <Label className="text-xs text-muted-foreground">起止色</Label>
                    <ColorPicker
                      value={gradientFrom}
                      title="渐变起始色"
                      onChange={(hex) => onGradientChange({ from: hex })}
                    />
                    <span className="text-muted-foreground">→</span>
                    <ColorPicker
                      value={gradientTo}
                      title="渐变结束色"
                      onChange={(hex) => onGradientChange({ to: hex })}
                    />
                    <Badge variant="secondary" className="ml-auto font-mono text-[10px] px-1.5 py-0">
                      {gradientDeg}°
                    </Badge>
                  </div>
                  <Slider
                    min={0}
                    max={360}
                    step={15}
                    value={[gradientDeg]}
                    onValueChange={([v]) => onGradientChange({ deg: v })}
                  />
                </CardContent>
              </Card>
            )}
          </div>
        </CollapsibleSection>

        {/* 分组 2：排版与密度 */}
        <CollapsibleSection
          title="排版与密度"
          summary={`缩放 ${Math.round(sizeScale * 100)}% · 间距 ${Math.round(density * 100)}%`}
          defaultOpen
        >
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">计算模式</Label>
            <Tabs value={calcMode} onValueChange={(v) => onCalcModeChange(v as CalcMode)}>
              <TabsList size="sm" className="grid w-full grid-cols-3">
                <TabsTrigger value="default" className="text-xs py-1">
                  默认
                </TabsTrigger>
                <TabsTrigger value="strict" className="text-xs py-1">
                  严格比例
                </TabsTrigger>
                <TabsTrigger value="max" className="text-xs py-1">
                  大小相近
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">字号缩放</Label>
              <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                {Math.round(sizeScale * 100)}%
              </Badge>
            </div>
            <Slider
              min={35}
              max={125}
              step={5}
              value={[Math.round(sizeScale * 100)]}
              onValueChange={([v]) => onSizeScaleChange(v / 100)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">单词间距</Label>
              <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                {Math.round(density * 100)}%
              </Badge>
            </div>
            <Slider
              min={0}
              max={50}
              step={5}
              value={[Math.round(density * 100)]}
              onValueChange={([v]) => onDensityChange(v / 100)}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="wc-fill-counters" className="text-xs cursor-pointer">
              禁止在文字镂空处放词
            </Label>
            <Switch
              id="wc-fill-counters"
              checked={isFillCounters}
              onCheckedChange={onFillCountersChange}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">占用间隙</Label>
            <Tabs value={gapMode} onValueChange={(v) => onGapModeChange(v as GapMode)}>
              <TabsList size="sm" className="grid w-full grid-cols-2">
                <TabsTrigger value="default" className="text-xs py-1">
                  紧凑轮廓
                </TabsTrigger>
                <TabsTrigger value="solo" className="text-xs py-1">
                  独立外接框
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CollapsibleSection>

        {/* 分组 3：数量与旋转（默认收起，保持首屏清爽） */}
        <CollapsibleSection
          title="数量与旋转"
          summary={`${wordsMode === 'auto' ? '自动' : `${wordsCustom}词`} · ${angleSummary}`}
          defaultOpen={false}
        >
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">单词数量</Label>
            <div className="flex items-center gap-2">
              <Tabs
                value={wordsMode}
                onValueChange={(v) => {
                  const m = v as WordsCountMode
                  if (m === 'keep' && placedCount > 0) onWordsCustomChange(placedCount)
                  onWordsModeChange(m)
                }}
                className="flex-1"
              >
                <TabsList size="sm" className="grid w-full grid-cols-3">
                  <TabsTrigger value="auto" className="text-xs py-1">
                    自动
                  </TabsTrigger>
                  <TabsTrigger value="keep" className="text-xs py-1">
                    保持
                  </TabsTrigger>
                  <TabsTrigger value="custom" className="text-xs py-1">
                    自定义
                  </TabsTrigger>
                </TabsList>
              </Tabs>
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
                className="w-14 h-8 text-xs md:text-xs text-center tabular-nums px-1"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">旋转角度</Label>
            <Tabs value={angleMode} onValueChange={(v) => onAngleModeChange(v as AngleMode)}>
              <TabsList size="sm" className="grid w-full grid-cols-3">
                <TabsTrigger value="zero" className="text-xs py-1">
                  不旋转
                </TabsTrigger>
                <TabsTrigger value="random" className="text-xs py-1">
                  随机
                </TabsTrigger>
                <TabsTrigger value="custom" className="text-xs py-1">
                  自定义
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {angleMode === 'custom' && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[0, -45, 45, 90, -90].map((deg) => {
                    const isSelected = angleSet.includes(deg)
                    return (
                      <Button
                        key={deg}
                        type="button"
                        size="xs"
                        variant={isSelected ? 'default' : 'outline'}
                        onClick={() =>
                          onAngleSetChange(
                            isSelected ? angleSet.filter((x) => x !== deg) : [...angleSet, deg],
                          )
                        }
                      >
                        {deg}°
                      </Button>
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
                    className="h-8 text-xs md:text-xs flex-1"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs px-2.5"
                    onClick={handleAddAngle}
                  >
                    添加
                  </Button>
                </div>
              </div>
            )}
          </div>
        </CollapsibleSection>

        {/* 分组 4：遮罩与突出（默认收起） */}
        <CollapsibleSection
          title="遮罩与视觉突出"
          summary={`底图 ${Math.round(maskOpacity * 100)}% · 突出 ${emphasis}`}
          defaultOpen={false}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">遮罩底图透明度</Label>
              <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                {Math.round(maskOpacity * 100)}%
              </Badge>
            </div>
            <Slider
              min={0}
              max={100}
              step={5}
              value={[Math.round(maskOpacity * 100)]}
              onValueChange={([v]) => onMaskOpacityChange(v / 100)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">大词突出对比</Label>
              <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                {emphasis}
              </Badge>
            </div>
            <Slider
              min={0}
              max={100}
              step={5}
              value={[emphasis]}
              onValueChange={([v]) => onEmphasisChange(v)}
            />
          </div>
        </CollapsibleSection>
      </div>
    </ScrollArea>
  )
}

import React, { useEffect, useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { isNotNil } from 'es-toolkit/predicate'
import { ColorPickerPanel } from '@shadcn/components/ui/color-picker.tsx'
import { hexToRgb, rgbToHex } from '@shadcn/lib/color.ts'
import { Input } from '@shadcn/components/ui/input.tsx'
import {
  InspectorPanel,
  InspectorRow,
  InspectorSection,
} from '@shadcn/components/ui/inspector-panel.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Tabs, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs.tsx'
import {
  shadowConfigAtom,
  updateShadowConfigAtom,
  type OutputFormat,
  type ShadowType,
} from '../store/useShadowStore'
import {
  formatColor,
  parseColorString,
  parseRGBA,
  rgbaToString,
  type ColorFormat,
} from '../utils/shadowUtils'

interface ShadowControlsProps {
  colorFormat: ColorFormat
  onColorFormatChange: (format: ColorFormat) => void
}

const ShadowControls: React.FC<ShadowControlsProps> = ({ colorFormat, onColorFormatChange }) => {
  const config = useAtomValue(shadowConfigAtom)
  const updateConfig = useSetAtom(updateShadowConfigAtom)
  const [isPopoverOpen, setIsPopoverOpen] = useState(false)
  const formattedColor = formatColor(config.color, colorFormat)
  const [colorDraft, setColorDraft] = useState(formattedColor)
  const [isEditingColor, setIsEditingColor] = useState(false)

  useEffect(() => {
    if (!isEditingColor) {
      setColorDraft(formattedColor)
    }
  }, [formattedColor, isEditingColor])

  const getRgbaObject = (color: string) => {
    const parsed = parseRGBA(color)
    if (!isNotNil(parsed)) {
      return { r: 0, g: 0, b: 0, a: 0.25 }
    }
    return parsed
  }

  const handleColorChange = (color: { r: number; g: number; b: number; a: number }) => {
    const newColor = rgbaToString(color.r, color.g, color.b, color.a)
    updateConfig({ color: newColor })
  }

  const handleColorInputChange = (value: string) => {
    setColorDraft(value)
    try {
      const parsed = parseColorString(value)
      if (isNotNil(parsed)) {
        const newColor = rgbaToString(parsed.r, parsed.g, parsed.b, parsed.a)
        updateConfig({ color: newColor })
      }
    } catch {
      // 用户正在输入未完成的色值字符串时保持静默
    }
  }

  const currentRgba = getRgbaObject(config.color)
  const currentHex = rgbToHex(currentRgba.r, currentRgba.g, currentRgba.b)

  return (
    <InspectorPanel size="xs">
      <InspectorSection title="阴影模式与输出语法">
        <InspectorRow label="渲染模式">
          <Tabs
            value={config.type}
            onValueChange={(value) => updateConfig({ type: value as ShadowType })}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="box-shadow">Box Shadow</TabsTrigger>
              <TabsTrigger value="filter">Drop Shadow</TabsTrigger>
            </TabsList>
          </Tabs>
        </InspectorRow>

        <InspectorRow label="输出格式">
          <Tabs
            value={config.outputFormat}
            onValueChange={(value) => updateConfig({ outputFormat: value as OutputFormat })}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="css">原生 CSS</TabsTrigger>
              <TabsTrigger value="react">React JSX</TabsTrigger>
            </TabsList>
          </Tabs>
        </InspectorRow>

        {config.type === 'box-shadow' && (
          <InspectorRow label="投射方向">
            <Tabs
              value={config.isInset ? 'inset' : 'outset'}
              onValueChange={(value) => updateConfig({ isInset: value === 'inset' })}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="outset">外阴影</TabsTrigger>
                <TabsTrigger value="inset">内阴影</TabsTrigger>
              </TabsList>
            </Tabs>
          </InspectorRow>
        )}
      </InspectorSection>

      <InspectorSection title="几何位移与模糊半径">
        <InspectorRow label="X 轴偏移" valueText={`${config.offsetX}px`}>
          <Slider
            value={[config.offsetX]}
            onValueChange={([value]) => updateConfig({ offsetX: value })}
            min={-50}
            max={50}
            step={1}
          />
        </InspectorRow>

        <InspectorRow label="Y 轴偏移" valueText={`${config.offsetY}px`}>
          <Slider
            value={[config.offsetY]}
            onValueChange={([value]) => updateConfig({ offsetY: value })}
            min={-50}
            max={50}
            step={1}
          />
        </InspectorRow>

        <InspectorRow label="模糊半径" valueText={`${config.blur}px`}>
          <Slider
            value={[config.blur]}
            onValueChange={([value]) => updateConfig({ blur: value })}
            min={0}
            max={100}
            step={1}
          />
        </InspectorRow>

        {config.type === 'box-shadow' && (
          <InspectorRow label="扩散半径" valueText={`${config.spread}px`}>
            <Slider
              value={[config.spread]}
              onValueChange={([value]) => updateConfig({ spread: value })}
              min={-50}
              max={50}
              step={1}
            />
          </InspectorRow>
        )}
      </InspectorSection>

      <InspectorSection
        title="阴影色彩与不透明度"
        actions={
          <Tabs
            value={colorFormat}
            onValueChange={(value) => onColorFormatChange(value as ColorFormat)}
          >
            <TabsList>
              <TabsTrigger value="hex" className="px-2">
                HEX
              </TabsTrigger>
              <TabsTrigger value="rgb" className="px-2">
                RGB
              </TabsTrigger>
              <TabsTrigger value="hsl" className="px-2">
                HSL
              </TabsTrigger>
            </TabsList>
          </Tabs>
        }
      >
        <InspectorRow label="阴影色值">
          <div className="flex items-center gap-1.5">
            <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="选择阴影颜色"
                  className="size-7 shrink-0 cursor-pointer rounded-md border border-input shadow-xs/5 transition-colors hover:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  style={{ backgroundColor: config.color }}
                />
              </PopoverTrigger>
              <PopoverContent className="w-auto p-3.5" align="start" side="left">
                <ColorPickerPanel
                  value={currentHex}
                  fallback="#000000"
                  title="阴影颜色"
                  onChange={(nextHex) => {
                    const rgb = hexToRgb(nextHex)
                    handleColorChange({ r: rgb.r, g: rgb.g, b: rgb.b, a: currentRgba.a })
                  }}
                />
              </PopoverContent>
            </Popover>

            <Input
              type="text"
              value={colorDraft}
              onFocus={() => setIsEditingColor(true)}
              onBlur={() => {
                setIsEditingColor(false)
                setColorDraft(formatColor(config.color, colorFormat))
              }}
              onChange={(e) => handleColorInputChange(e.target.value)}
              className="flex-1 font-mono"
            />
          </div>
        </InspectorRow>

        <InspectorRow label="不透明度" valueText={`${Math.round(currentRgba.a * 100)}%`}>
          <Slider
            value={[currentRgba.a]}
            onValueChange={([value]) => {
              handleColorChange({ ...currentRgba, a: value })
            }}
            min={0}
            max={1}
            step={0.01}
          />
        </InspectorRow>
      </InspectorSection>
    </InspectorPanel>
  )
}

export default ShadowControls

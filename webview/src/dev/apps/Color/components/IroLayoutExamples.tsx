import * as React from 'react'
import { Pipette, X } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import {
  ColorCanvas,
  ColorChannelSlider,
  ColorCheckerboard,
} from '@shadcn/components/ui/color-canvas.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@shadcn/components/ui/input-group.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { toast } from '@shadcn/lib/toast'
import { parseHexColor, toHex } from '../utils/color'
import { CopyButton } from './CopyButton'
import { HslSliders } from './HslSliders'
import { IntensitySlider } from './IntensitySlider'
import { KelvinSlider } from './KelvinSlider'
import { LabSliders } from './LabSliders'
import { OklchSliders } from './OklchSliders'
import { RgbSliders } from './RgbSliders'

interface IroLayoutExamplesProps {
  /** 当前颜色（十六进制字符串，不包含 # 号） */
  hex: string
  /** 颜色变化回调 */
  onColorChange: (hex: string) => void
  /** 是否显示透明度控制 */
  isEnableAlpha?: boolean
  /** 透明度启用状态变化回调 */
  onEnableAlphaChange?: (isEnabled: boolean) => void
  /** 透明度变化回调 */
  onAlphaChange?: (alpha: number) => void
  /** 当前透明度值 (0-1) */
  alpha?: number
  /** 取色功能回调 */
  handlePickWithEyedropper?: () => void
  /** 识别万能输入回调 */
  recognizeUniversalInput?: () => void
  /** 万能输入框值 */
  universalInput?: string
  /** 设置万能输入框值 */
  setUniversalInput?: (value: string) => void
}

export const IroLayoutExamples: React.FC<IroLayoutExamplesProps> = ({
  hex,
  onColorChange,
  isEnableAlpha = false,
  onEnableAlphaChange,
  onAlphaChange,
  alpha = 1,
  handlePickWithEyedropper,
  recognizeUniversalInput,
  universalInput,
  setUniversalInput,
}) => {
  const parsedRgba = React.useMemo(() => parseHexColor(hex), [hex])
  const safeR = isNotNil(parsedRgba) ? parsedRgba.r : 0
  const safeG = isNotNil(parsedRgba) ? parsedRgba.g : 0
  const safeB = isNotNil(parsedRgba) ? parsedRgba.b : 0
  const normalizedRgbHex = `#${safeR.toString(16).padStart(2, '0')}${safeG.toString(16).padStart(2, '0')}${safeB.toString(16).padStart(2, '0')}`
  const displayHexCode = isEnableAlpha
    ? toHex({ r: safeR, g: safeG, b: safeB, a: Math.round(defaultTo(alpha, 1) * 255) }, true)
        .replace(/^#/, '')
        .toUpperCase()
    : normalizedRgbHex.replace(/^#/, '').toUpperCase()

  const handleCanvasColorChange = React.useCallback(
    (nextRgbHex: string) => {
      const parsed = parseHexColor(nextRgbHex)
      if (!isNotNil(parsed)) return
      const currentAlpha = isEnableAlpha ? defaultTo(alpha, 1) : 1
      const newHex = toHex(
        {
          r: parsed.r,
          g: parsed.g,
          b: parsed.b,
          a: Math.round(currentAlpha * 255),
        },
        true,
      ).replace(/^#/, '')
      onColorChange(newHex)
    },
    [alpha, isEnableAlpha, onColorChange],
  )

  const handleRecognize = () => {
    if (defaultTo(universalInput, '').trim() !== '') {
      recognizeUniversalInput?.()
      setUniversalInput?.('')
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {/* 颜色预览卡片 */}
      <Card
        className="h-48 cursor-pointer gap-0 overflow-hidden p-0 transition-shadow duration-200 hover:shadow-md"
        onClick={async () => {
          try {
            const hexValue = `#${displayHexCode}`
            await navigator.clipboard.writeText(hexValue)
            toast.success(`已复制 ${hexValue}`)
          } catch (error) {
            console.error('复制失败:', error)
            toast.error('复制失败')
          }
        }}
      >
        <div className="relative flex-1">
          {isEnableAlpha && <ColorCheckerboard />}
          <div
            className="absolute inset-0"
            style={{
              background: isEnableAlpha
                ? `rgba(${safeR}, ${safeG}, ${safeB}, ${alpha})`
                : normalizedRgbHex,
            }}
            title="点击复制颜色"
          />
        </div>

        <div className="flex h-14 shrink-0 items-center gap-2 border-t border-border bg-card px-3.5">
          <span className="min-w-0 flex-1 truncate font-mono text-2xl font-bold tracking-tight text-foreground select-none">
            #{displayHexCode}
          </span>
          <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
            <CopyButton value={`#${displayHexCode}`} className="w-auto">
              HEX
            </CopyButton>
          </div>
        </div>
      </Card>

      {/* 获取颜色卡片 */}
      <Card className="h-48">
        <CardHeader className="pb-2">
          <CardTitle>获取颜色</CardTitle>
          <CardAction>
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              onClick={handlePickWithEyedropper}
              title="使用浏览器取色器"
              aria-label="使用浏览器取色器"
              className="text-primary"
            >
              <Pipette className="size-4" />
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col justify-center gap-3 pt-1">
          <InputGroup>
            <InputGroupInput
              type="text"
              value={defaultTo(universalInput, '')}
              onChange={(e) => setUniversalInput?.(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  handleRecognize()
                }
              }}
              placeholder="HEX, RGB, HSL, OKLCH, 颜色名..."
            />
            {defaultTo(universalInput, '') !== '' && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  onClick={() => setUniversalInput?.('')}
                  title="清空"
                  aria-label="清空输入"
                >
                  <X className="size-3.5" />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>

          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              onClick={handleRecognize}
              disabled={defaultTo(universalInput, '').trim() === ''}
            >
              识别颜色
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 透明度滑块卡片 */}
      <Card className="h-48">
        <CardHeader className="pb-2">
          <CardTitle>{isEnableAlpha ? '包含透明度' : '不包含透明度'}</CardTitle>
          <CardAction>
            <Switch size="sm" checked={isEnableAlpha} onCheckedChange={onEnableAlphaChange} />
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col justify-center gap-2.5 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Alpha</span>
            <Badge
              variant="secondary"
              size="sm"
              className="font-mono tabular-nums transition-opacity duration-200"
              style={{ opacity: isEnableAlpha ? 1 : 0 }}
            >
              {Math.round(alpha * 100)}%
            </Badge>
          </div>

          <ColorChannelSlider
            min={0}
            max={100}
            step={1}
            value={Math.round(alpha * 100)}
            onChange={(nextPct) => onAlphaChange?.(nextPct / 100)}
            trackBackground={`linear-gradient(to right, rgba(${safeR}, ${safeG}, ${safeB}, 0), rgba(${safeR}, ${safeG}, ${safeB}, 1))`}
            thumbColor={`rgba(${safeR}, ${safeG}, ${safeB}, ${alpha})`}
            ariaLabel="透明度 Alpha"
            ariaValueText={`${Math.round(alpha * 100)}%`}
            isCheckerboard
            isDisabled={!isEnableAlpha}
          />
        </CardContent>
      </Card>

      {/* RGB 滑块 */}
      <RgbSliders
        hex={hex}
        onColorChange={onColorChange}
        isEnableAlpha={isEnableAlpha}
        onAlphaChange={onAlphaChange}
        alpha={alpha}
      />

      {/* HSL 滑块 */}
      <HslSliders
        hex={hex}
        onColorChange={onColorChange}
        isEnableAlpha={isEnableAlpha}
        onAlphaChange={onAlphaChange}
        alpha={alpha}
      />

      {/* OKLCH 滑块 */}
      <OklchSliders
        hex={hex}
        onColorChange={onColorChange}
        isEnableAlpha={isEnableAlpha}
        onAlphaChange={onAlphaChange}
        alpha={alpha}
      />

      {/* LAB 滑块 */}
      <LabSliders
        hex={hex}
        onColorChange={onColorChange}
        isEnableAlpha={isEnableAlpha}
        onAlphaChange={onAlphaChange}
        alpha={alpha}
      />

      {/* 色调圆盘 */}
      <Card>
        <CardHeader>
          <CardTitle>圆形选择</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 items-center justify-center py-3">
          <ColorCanvas
            mode="wheel"
            size={260}
            isShowSlider={false}
            value={normalizedRgbHex}
            onChange={handleCanvasColorChange}
          />
        </CardContent>
      </Card>

      {/* 方形选择器 */}
      <Card>
        <CardHeader>
          <CardTitle>方形选择</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 items-center justify-center py-3">
          <div className="w-[252px]">
            <ColorCanvas
              mode="box"
              size={252}
              isShowSlider={false}
              value={normalizedRgbHex}
              onChange={handleCanvasColorChange}
            />
          </div>
        </CardContent>
      </Card>

      {/* 色温滑块 */}
      <KelvinSlider
        hex={hex}
        onColorChange={onColorChange}
        isEnableAlpha={isEnableAlpha}
        onAlphaChange={onAlphaChange}
        alpha={alpha}
      />

      {/* 强度滑块 */}
      <IntensitySlider
        hex={hex}
        onColorChange={onColorChange}
        isEnableAlpha={isEnableAlpha}
        onAlphaChange={onAlphaChange}
        alpha={alpha}
      />
    </div>
  )
}

import * as React from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { isNumber } from 'es-toolkit/predicate'
import { ColorChannelSlider } from '@shadcn/components/ui/color-canvas.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { parseHexColor, rgbaToOklch, oklchToRgba, toHex } from '../utils/color'
import { CopyButton } from './CopyButton'
import type { OKLCH } from '../utils/color'

interface OklchSlidersProps {
  /**
   * 当前颜色（十六进制字符串，不包含#号）
   */
  hex: string;
  /**
   * 颜色变化回调
   */
  onColorChange: (hex: string) => void;
  /**
   * 透明度启用状态
   */
  isEnableAlpha?: boolean;
  /**
   * 透明度变化回调
   */
  onAlphaChange?: (alpha: number) => void;
  /**
   * 当前透明度值 (0-1)
   */
  alpha?: number;
}

export const OklchSliders: React.FC<OklchSlidersProps> = ({ hex, onColorChange, isEnableAlpha = false, alpha = 1 }) => {
  const [oklchValues, setOklchValues] = React.useState({ l: 0.5, c: 0.2, h: 0 });
  const [decimalPlaces, setDecimalPlaces] = React.useState(4);
  const lastEmittedRgbRef = React.useRef('');

  // 当外部颜色变化时更新OKLCH；跳过自身拖动回流（避免超出 sRGB 色域时被倒拉），L=0 纯黑不回退 0.5，无彩色保留上次色相
  React.useEffect(() => {
    const rgba = parseHexColor(hex);
    if (rgba) {
      const rgbHex6 = toHex(rgba, false).replace(/^#/, '').toLowerCase();
      if (rgbHex6 === lastEmittedRgbRef.current) return;
      const oklch = rgbaToOklch(rgba);
      setOklchValues((prev) => ({
        l: isNumber(oklch.l) ? oklch.l : 0,
        c: isNumber(oklch.c) ? oklch.c : 0,
        h: isNumber(oklch.h) ? oklch.h : prev.h,
      }));
    }
  }, [hex]);

  // 处理OKLCH滑块变化（严格保留当前透明度）
  const handleOklchChange = (channel: 'l' | 'c' | 'h', value: number) => {
    const newOklch = { ...oklchValues, [channel]: value };
    setOklchValues(newOklch);

    const oklchColor: OKLCH = {
      mode: 'oklch',
      l: newOklch.l,
      c: newOklch.c,
      h: newOklch.h,
      alpha: isEnableAlpha ? defaultTo(alpha, 1) : 1,
    };
    const rgba = oklchToRgba(oklchColor);
    lastEmittedRgbRef.current = toHex(rgba, false).replace(/^#/, '').toLowerCase();
    const newHex = toHex(rgba, true).replace(/^#/, '');
    onColorChange(newHex);
  };

  // 生成滑块的背景渐变
  const generateSliderBackground = (channel: 'l' | 'c' | 'h') => {
    if (channel === 'l') {
      // Lightness: 从黑到白
      return `linear-gradient(to right,
        oklch(0% ${oklchValues.c.toFixed(3)} ${oklchValues.h.toFixed(1)}deg),
        oklch(50% ${oklchValues.c.toFixed(3)} ${oklchValues.h.toFixed(1)}deg),
        oklch(100% ${oklchValues.c.toFixed(3)} ${oklchValues.h.toFixed(1)}deg))`;
    } else if (channel === 'c') {
      // Chroma: 从灰到最大彩度 0.4（与滑块 max="0.4" 严格对齐）
      return `linear-gradient(to right,
        oklch(${oklchValues.l.toFixed(3)} 0% ${oklchValues.h.toFixed(1)}deg),
        oklch(${oklchValues.l.toFixed(3)} 0.1 ${oklchValues.h.toFixed(1)}deg),
        oklch(${oklchValues.l.toFixed(3)} 0.2 ${oklchValues.h.toFixed(1)}deg),
        oklch(${oklchValues.l.toFixed(3)} 0.3 ${oklchValues.h.toFixed(1)}deg),
        oklch(${oklchValues.l.toFixed(3)} 0.4 ${oklchValues.h.toFixed(1)}deg))`;
    } else {
      // Hue: 完整色环
      return `linear-gradient(to right,
        oklch(${oklchValues.l.toFixed(3)} ${oklchValues.c.toFixed(3)} 0deg),
        oklch(${oklchValues.l.toFixed(3)} ${oklchValues.c.toFixed(3)} 60deg),
        oklch(${oklchValues.l.toFixed(3)} ${oklchValues.c.toFixed(3)} 120deg),
        oklch(${oklchValues.l.toFixed(3)} ${oklchValues.c.toFixed(3)} 180deg),
        oklch(${oklchValues.l.toFixed(3)} ${oklchValues.c.toFixed(3)} 240deg),
        oklch(${oklchValues.l.toFixed(3)} ${oklchValues.c.toFixed(3)} 300deg),
        oklch(${oklchValues.l.toFixed(3)} ${oklchValues.c.toFixed(3)} 360deg))`;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>OKLCH 滑块</CardTitle>
        <CardAction>
          <span className="text-xs text-muted-foreground">精度</span>
          <Badge variant="outline" size="sm" className="font-mono tabular-nums">
            {decimalPlaces} 位
          </Badge>
          <Slider
            min={2}
            max={7}
            step={1}
            value={[decimalPlaces]}
            onValueChange={([v]) => setDecimalPlaces(v)}
            className="w-16"
          />
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="space-y-5">
          {/* Lightness 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Lightness</span>
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" size="sm" className="font-mono tabular-nums">
                  {(oklchValues.l * 100).toFixed(0)}%
                </Badge>
                <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                  {oklchValues.l.toFixed(decimalPlaces)}
                </Badge>
              </div>
            </div>
            <ColorChannelSlider
              min={0}
              max={1}
              step={0.001}
              value={oklchValues.l}
              onChange={(v) => handleOklchChange('l', v)}
              trackBackground={generateSliderBackground('l')}
              thumbColor={`oklch(${oklchValues.l.toFixed(4)} ${oklchValues.c.toFixed(4)} ${oklchValues.h.toFixed(1)}deg)`}
              ariaLabel="OKLCH Lightness"
            />
          </div>

          {/* Chroma 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Chroma</span>
              <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                {oklchValues.c.toFixed(decimalPlaces)}
              </Badge>
            </div>
            <ColorChannelSlider
              min={0}
              max={0.4}
              step={0.001}
              value={oklchValues.c}
              onChange={(v) => handleOklchChange('c', v)}
              trackBackground={generateSliderBackground('c')}
              thumbColor={`oklch(${oklchValues.l.toFixed(4)} ${oklchValues.c.toFixed(4)} ${oklchValues.h.toFixed(1)}deg)`}
              ariaLabel="OKLCH Chroma"
            />
          </div>

          {/* Hue 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Hue</span>
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" size="sm" className="font-mono tabular-nums">
                  {(oklchValues.h / 3.6).toFixed(0)}%
                </Badge>
                <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                  {oklchValues.h.toFixed(decimalPlaces)}°
                </Badge>
              </div>
            </div>
            <ColorChannelSlider
              min={0}
              max={360}
              step={1}
              value={oklchValues.h}
              onChange={(v) => handleOklchChange('h', v)}
              trackBackground={generateSliderBackground('h')}
              thumbColor={`oklch(${oklchValues.l.toFixed(4)} ${oklchValues.c.toFixed(4)} ${oklchValues.h.toFixed(1)}deg)`}
              ariaLabel="OKLCH Hue"
              ariaValueText={`${oklchValues.h.toFixed(decimalPlaces)}°`}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <CopyButton
            value={
              isEnableAlpha
                ? `oklch(${oklchValues.l.toFixed(decimalPlaces)} ${oklchValues.c.toFixed(decimalPlaces)} ${oklchValues.h.toFixed(decimalPlaces)}deg / ${defaultTo(alpha, 1).toFixed(decimalPlaces)})`
                : `oklch(${oklchValues.l.toFixed(decimalPlaces)} ${oklchValues.c.toFixed(decimalPlaces)} ${oklchValues.h.toFixed(decimalPlaces)}deg)`
            }
          >
            复制 OKLCH 颜色
          </CopyButton>
        </div>
      </CardContent>
    </Card>
  )
};

export default OklchSliders;
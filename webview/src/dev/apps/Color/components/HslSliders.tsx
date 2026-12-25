import * as React from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { ColorChannelSlider } from '@shadcn/components/ui/color-canvas.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Card, CardContent, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { parseHexColor, toHex, rgbaToHsla, hslaToRgba } from '../utils/color'
import { CopyButton } from './CopyButton'

interface HslSlidersProps {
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

export const HslSliders: React.FC<HslSlidersProps> = ({ hex, onColorChange, isEnableAlpha = false, alpha = 1 }) => {
  const [hslValues, setHslValues] = React.useState({ h: 0, s: 100, l: 50 });
  const lastEmittedRgbRef = React.useRef('');

  // 当外部颜色变化时更新HSL；跳过自身拖动回流，且在黑白灰极值保留原色相/饱和度不丢
  React.useEffect(() => {
    const rgba = parseHexColor(hex);
    if (rgba) {
      const rgbHex6 = toHex(rgba, false).replace(/^#/, '').toLowerCase();
      if (rgbHex6 === lastEmittedRgbRef.current) return;
      const hsla = rgbaToHsla(rgba);
      setHslValues((prev) => ({
        h: hsla.s === 0 || hsla.l === 0 || hsla.l === 100 ? prev.h : hsla.h,
        s: hsla.l === 0 || hsla.l === 100 ? prev.s : hsla.s,
        l: hsla.l,
      }));
    }
  }, [hex]);

  // 处理HSL滑块变化
  const handleHslChange = (channel: 'h' | 's' | 'l', value: number) => {
    const newHsl = { ...hslValues, [channel]: value };
    setHslValues(newHsl);

    // 将HSL值转换为十六进制，严格保留当前的alpha值（含 0% 透明）
    const alphaValue = isEnableAlpha ? defaultTo(alpha, 1) : 1;
    const rgba = hslaToRgba({ ...newHsl, a: alphaValue });
    lastEmittedRgbRef.current = toHex(rgba, false).replace(/^#/, '').toLowerCase();
    const newHex = toHex(rgba, true).replace(/^#/, '');
    onColorChange(newHex);
  };

  // 生成滑块的背景渐变
  const generateSliderBackground = (channel: 'h' | 's' | 'l') => {
    const colors = [];

    if (channel === 'h') {
      // 色相滑块：从红到紫的完整色环
      for (let i = 0; i <= 360; i += 30) {
        colors.push(`hsl(${i}, 100%, 50%)`);
      }
      return `linear-gradient(to right, ${colors.join(', ')})`;
    } else if (channel === 's') {
      // 饱和度滑块：从灰色到纯色
      return `linear-gradient(to right, hsl(${hslValues.h}, 0%, ${hslValues.l}%), hsl(${hslValues.h}, 100%, ${hslValues.l}%))`;
    } else {
      // 亮度滑块：从黑到白，中间是当前色相和饱和度的颜色
      return `linear-gradient(to right, hsl(${hslValues.h}, ${hslValues.s}%, 0%), hsl(${hslValues.h}, ${hslValues.s}%, 50%), hsl(${hslValues.h}, ${hslValues.s}%, 100%))`;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>HSL 滑块</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="space-y-5">
          {/* Hue 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Hue</span>
              <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                {hslValues.h}°
              </Badge>
            </div>
            <ColorChannelSlider
              min={0}
              max={360}
              step={1}
              value={hslValues.h}
              onChange={(v) => handleHslChange('h', v)}
              trackBackground={generateSliderBackground('h')}
              thumbColor={`hsl(${hslValues.h}, 100%, 50%)`}
              ariaLabel="HSL Hue"
              ariaValueText={`${hslValues.h}°`}
            />
          </div>

          {/* Saturation 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Saturation</span>
              <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                {hslValues.s}%
              </Badge>
            </div>
            <ColorChannelSlider
              min={0}
              max={100}
              step={1}
              value={hslValues.s}
              onChange={(v) => handleHslChange('s', v)}
              trackBackground={generateSliderBackground('s')}
              thumbColor={`hsl(${hslValues.h}, ${hslValues.s}%, ${hslValues.l}%)`}
              ariaLabel="HSL Saturation"
              ariaValueText={`${hslValues.s}%`}
            />
          </div>

          {/* Lightness 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Lightness</span>
              <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                {hslValues.l}%
              </Badge>
            </div>
            <ColorChannelSlider
              min={0}
              max={100}
              step={1}
              value={hslValues.l}
              onChange={(v) => handleHslChange('l', v)}
              trackBackground={generateSliderBackground('l')}
              thumbColor={`hsl(${hslValues.h}, ${hslValues.s}%, ${hslValues.l}%)`}
              ariaLabel="HSL Lightness"
              ariaValueText={`${hslValues.l}%`}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <CopyButton
            value={
              isEnableAlpha
                ? `hsla(${hslValues.h}, ${hslValues.s}%, ${hslValues.l}%, ${alpha.toFixed(2)})`
                : `hsl(${hslValues.h}, ${hslValues.s}%, ${hslValues.l}%)`
            }
          >
            {isEnableAlpha ? '复制 HSLA 颜色' : '复制 HSL 颜色'}
          </CopyButton>
        </div>
      </CardContent>
    </Card>
  )
};

export default HslSliders;
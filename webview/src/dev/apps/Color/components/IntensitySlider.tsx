import * as React from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { ColorChannelSlider } from '@shadcn/components/ui/color-canvas.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Card, CardContent, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { parseHexColor, toHex } from '../utils/color'

interface IntensitySliderProps {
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

export const IntensitySlider: React.FC<IntensitySliderProps> = ({ hex, onColorChange, isEnableAlpha = false, alpha = 1 }) => {
  const [intensityValue, setIntensityValue] = React.useState(100); // 强度百分比（HSV Value）
  const [baseColor, setBaseColor] = React.useState({ r: 255, g: 255, b: 255 }); // 满强度基准色
  const lastEmittedRef = React.useRef('');

  // 当外部颜色变化时，按 HSV Value（max(r,g,b)/255）同步强度与基准色；
  // 仅比对 6 位 RGB（忽略透明度变化），且自身拖到 0% 产生的 #000000 不覆盖 baseColor，保留原色相与精度
  React.useEffect(() => {
    try {
      const rgba = parseHexColor(hex);
      if (rgba) {
        const rgbHex6 = toHex(rgba, false).replace(/^#/, '').toLowerCase();
        if (rgbHex6 === lastEmittedRef.current) return;
        const maxCh = Math.max(rgba.r, rgba.g, rgba.b);
        const intensity = Math.round((maxCh / 255) * 100);
        if (maxCh > 0) {
          const factor = 255 / maxCh;
          setBaseColor({
            r: Math.min(255, Math.round(rgba.r * factor)),
            g: Math.min(255, Math.round(rgba.g * factor)),
            b: Math.min(255, Math.round(rgba.b * factor)),
          });
        }
        setIntensityValue(Math.max(0, Math.min(100, intensity)));
      }
    } catch (error) {
      console.error('Color to intensity conversion error:', error);
      setIntensityValue(100);
      setBaseColor({ r: 255, g: 255, b: 255 });
    }
  }, [hex]);

  // 处理强度滑块变化
  const handleIntensityChange = (value: number) => {
    setIntensityValue(value);
    updateColorFromIntensity(value);
  };

  // 根据强度更新颜色（严格保留当前透明度）
  const updateColorFromIntensity = (intensity: number) => {
    try {
      const factor = intensity / 100;
      const alphaByte = isEnableAlpha ? Math.round(defaultTo(alpha, 1) * 255) : 255;
      const adjustedRgb = {
        r: Math.round(baseColor.r * factor),
        g: Math.round(baseColor.g * factor),
        b: Math.round(baseColor.b * factor),
        a: alphaByte,
      };

      lastEmittedRef.current = toHex(adjustedRgb, false).replace(/^#/, '').toLowerCase();
      const newHex = toHex(adjustedRgb, true).replace(/^#/, '');
      onColorChange(newHex);
    } catch (error) {
      console.error('Intensity to RGB conversion error:', error);
    }
  };

  // 生成强度滑块背景
  const generateIntensityBackground = () => {
    return `linear-gradient(to right, rgb(0, 0, 0), rgb(${baseColor.r}, ${baseColor.g}, ${baseColor.b}))`;
  };

  const intensityFactor = intensityValue / 100;
  const currentIntensityColor = `rgb(${Math.round(baseColor.r * intensityFactor)}, ${Math.round(baseColor.g * intensityFactor)}, ${Math.round(baseColor.b * intensityFactor)})`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>强度滑块</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">强度 (Value)</span>
          <div className="flex items-center gap-1.5">
            <Badge variant="outline" size="sm" className="font-mono tabular-nums">
              {intensityValue}%
            </Badge>
            <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
              {(intensityValue / 100).toFixed(2)}
            </Badge>
          </div>
        </div>
        <ColorChannelSlider
          min={0}
          max={100}
          step={1}
          value={intensityValue}
          onChange={handleIntensityChange}
          trackBackground={generateIntensityBackground()}
          thumbColor={currentIntensityColor}
          ariaLabel="强度 Value"
          ariaValueText={`${intensityValue}%`}
        />
      </CardContent>
    </Card>
  )
};

export default IntensitySlider;
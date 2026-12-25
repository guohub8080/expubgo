import * as React from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { ColorChannelSlider } from '@shadcn/components/ui/color-canvas.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Card, CardContent, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { parseHexColor, toHex } from '../utils/color'
import { CopyButton } from './CopyButton'

interface RgbSlidersProps {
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

export const RgbSliders: React.FC<RgbSlidersProps> = ({ hex, onColorChange, isEnableAlpha = false, alpha = 1 }) => {
  const [rgbValues, setRgbValues] = React.useState({ r: 255, g: 0, b: 0 });

  // 当外部颜色变化时，更新RGB滑块值
  React.useEffect(() => {
    const rgba = parseHexColor(hex);
    if (rgba) {
      setRgbValues({
        r: rgba.r,
        g: rgba.g,
        b: rgba.b
      });
    }
  }, [hex]);

  // 处理RGB滑块变化
  const handleRgbChange = (channel: 'r' | 'g' | 'b', value: number) => {
    const newRgb = { ...rgbValues, [channel]: value };
    setRgbValues(newRgb);

    // 将RGB值转换为十六进制，严格保留当前的alpha值（含 0% 透明）
    const alphaValue = isEnableAlpha ? Math.round(defaultTo(alpha, 1) * 255) : 255;
    const newHex = toHex({ ...newRgb, a: alphaValue }, true).replace(/^#/, '');
    onColorChange(newHex);
  };

  // 生成滑块的背景渐变
  const generateSliderBackground = (channel: 'r' | 'g' | 'b') => {
    // 使用简化的渐变，只生成起点、中间点和终点
    let startColor, endColor;
    switch (channel) {
      case 'r':
        startColor = `rgb(0, ${rgbValues.g}, ${rgbValues.b})`;
        endColor = `rgb(255, ${rgbValues.g}, ${rgbValues.b})`;
        break;
      case 'g':
        startColor = `rgb(${rgbValues.r}, 0, ${rgbValues.b})`;
        endColor = `rgb(${rgbValues.r}, 255, ${rgbValues.b})`;
        break;
      case 'b':
        startColor = `rgb(${rgbValues.r}, ${rgbValues.g}, 0)`;
        endColor = `rgb(${rgbValues.r}, ${rgbValues.g}, 255)`;
        break;
    }
    return `linear-gradient(to right, ${startColor}, ${endColor})`;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>RGB 滑块</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="space-y-5">
          {/* Red 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-error-foreground">Red</span>
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" size="sm" className="font-mono tabular-nums">
                  HEX {rgbValues.r.toString(16).padStart(2, '0').toUpperCase()}
                </Badge>
                <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                  {rgbValues.r}
                </Badge>
              </div>
            </div>
            <ColorChannelSlider
              min={0}
              max={255}
              step={1}
              value={rgbValues.r}
              onChange={(v) => handleRgbChange('r', v)}
              trackBackground={generateSliderBackground('r')}
              thumbColor={`rgb(${rgbValues.r}, ${rgbValues.g}, ${rgbValues.b})`}
              ariaLabel="Red 通道"
            />
          </div>

          {/* Green 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-success-foreground">Green</span>
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" size="sm" className="font-mono tabular-nums">
                  HEX {rgbValues.g.toString(16).padStart(2, '0').toUpperCase()}
                </Badge>
                <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                  {rgbValues.g}
                </Badge>
              </div>
            </div>
            <ColorChannelSlider
              min={0}
              max={255}
              step={1}
              value={rgbValues.g}
              onChange={(v) => handleRgbChange('g', v)}
              trackBackground={generateSliderBackground('g')}
              thumbColor={`rgb(${rgbValues.r}, ${rgbValues.g}, ${rgbValues.b})`}
              ariaLabel="Green 通道"
            />
          </div>

          {/* Blue 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-info-foreground">Blue</span>
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" size="sm" className="font-mono tabular-nums">
                  HEX {rgbValues.b.toString(16).padStart(2, '0').toUpperCase()}
                </Badge>
                <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                  {rgbValues.b}
                </Badge>
              </div>
            </div>
            <ColorChannelSlider
              min={0}
              max={255}
              step={1}
              value={rgbValues.b}
              onChange={(v) => handleRgbChange('b', v)}
              trackBackground={generateSliderBackground('b')}
              thumbColor={`rgb(${rgbValues.r}, ${rgbValues.g}, ${rgbValues.b})`}
              ariaLabel="Blue 通道"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <CopyButton
            value={
              isEnableAlpha
                ? `rgba(${rgbValues.r}, ${rgbValues.g}, ${rgbValues.b}, ${alpha.toFixed(2)})`
                : `rgb(${rgbValues.r}, ${rgbValues.g}, ${rgbValues.b})`
            }
          >
            {isEnableAlpha ? '复制 RGBA 颜色' : '复制 RGB 颜色'}
          </CopyButton>
        </div>
      </CardContent>
    </Card>
  )
};

export default RgbSliders;
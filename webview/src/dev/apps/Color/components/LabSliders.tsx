import * as React from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { isNumber } from 'es-toolkit/predicate'
import { ColorChannelSlider } from '@shadcn/components/ui/color-canvas.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Card, CardContent, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { parseHexColor, rgbaToLab, labToRgba, toHex } from '../utils/color'
import { CopyButton } from './CopyButton'

interface LabSlidersProps {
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

export const LabSliders: React.FC<LabSlidersProps> = ({ hex, onColorChange, isEnableAlpha = false, alpha = 1 }) => {
  const [labValues, setLabValues] = React.useState({ l: 50, a: 0, b: 0 });
  const lastEmittedRgbRef = React.useRef('');

  // 当外部颜色变化时更新LAB；跳过自身拖动回流（避免超出 sRGB 色域时滑块倒退）
  React.useEffect(() => {
    try {
      const rgba = parseHexColor(hex);
      if (rgba) {
        const rgbHex6 = toHex(rgba, false).replace(/^#/, '').toLowerCase();
        if (rgbHex6 === lastEmittedRgbRef.current) return;
        const lab = rgbaToLab(rgba);
        // 确保LAB值在有效范围内（L=0 纯黑不回退 50）
        const l = Math.max(0, Math.min(100, isNumber(lab.l) ? lab.l : 0));
        const a = Math.max(-128, Math.min(127, isNumber(lab.a) ? lab.a : 0));
        const b = Math.max(-128, Math.min(127, isNumber(lab.b) ? lab.b : 0));

        setLabValues({
          l: Math.round(l * 100) / 100,
          a: Math.round(a * 100) / 100,
          b: Math.round(b * 100) / 100
        });
      }
    } catch (error) {
      console.error('RGB to LAB conversion error:', error);
      // 设置默认值
      setLabValues({ l: 50, a: 0, b: 0 });
    }
  }, [hex]);

  // 处理LAB滑块变化
  const handleLabChange = (channel: 'l' | 'a' | 'b', value: number) => {
    const newLab = { ...labValues, [channel]: value };
    setLabValues(newLab);

    try {
      // 将LAB值转换为RGB，并严格保留当前透明度
      const rgba = labToRgba({
        mode: 'lab',
        l: newLab.l,
        a: newLab.a,
        b: newLab.b,
        alpha: isEnableAlpha ? defaultTo(alpha, 1) : 1,
      });

      if (rgba && rgba.r >= 0 && rgba.r <= 255 && rgba.g >= 0 && rgba.g <= 255 && rgba.b >= 0 && rgba.b <= 255) {
        lastEmittedRgbRef.current = toHex(rgba, false).replace(/^#/, '').toLowerCase();
        const newHex = toHex(rgba, true).replace(/^#/, '');
        onColorChange(newHex);
      }
    } catch (error) {
      console.error('LAB to RGB conversion error:', error);
    }
  };

  // 生成滑块的背景渐变（使用LAB值计算对应的RGB颜色）
  const generateSliderBackground = (channel: 'l' | 'a' | 'b') => {
    const colors = [];

    if (channel === 'l') {
      // Lightness: 从黑到白的渐变，保持当前a和b值
      for (let l = 0; l <= 100; l += 10) {
        try {
          const rgba = labToRgba({
            mode: 'lab',
            l: l,
            a: labValues.a,
            b: labValues.b,
            alpha: 1
          });
          if (rgba.r >= 0 && rgba.r <= 255 && rgba.g >= 0 && rgba.g <= 255 && rgba.b >= 0 && rgba.b <= 255) {
            colors.push(`rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`);
          }
        } catch (e) {
          // 如果转换失败，使用灰色
          colors.push('rgb(128, 128, 128)');
        }
      }
    } else if (channel === 'a') {
      // a* 通道：严格均匀覆盖 [-128, +127] 两端，保持当前 l 和 b 值
      for (let i = 0; i <= 16; i++) {
        const a = -128 + (255 * i) / 16;
        try {
          const rgba = labToRgba({
            mode: 'lab',
            l: labValues.l,
            a: a,
            b: labValues.b,
            alpha: 1
          });
          if (rgba.r >= 0 && rgba.r <= 255 && rgba.g >= 0 && rgba.g <= 255 && rgba.b >= 0 && rgba.b <= 255) {
            colors.push(`rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`);
          }
        } catch (e) {
          // 如果转换失败，使用灰色
          colors.push('rgb(128, 128, 128)');
        }
      }
    } else if (channel === 'b') {
      // b* 通道：严格均匀覆盖 [-128, +127] 两端，保持当前 l 和 a 值
      for (let i = 0; i <= 16; i++) {
        const b = -128 + (255 * i) / 16;
        try {
          const rgba = labToRgba({
            mode: 'lab',
            l: labValues.l,
            a: labValues.a,
            b: b,
            alpha: 1
          });
          if (rgba.r >= 0 && rgba.r <= 255 && rgba.g >= 0 && rgba.g <= 255 && rgba.b >= 0 && rgba.b <= 255) {
            colors.push(`rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`);
          }
        } catch (e) {
          // 如果转换失败，使用灰色
          colors.push('rgb(128, 128, 128)');
        }
      }
    }

    // 如果没有有效的颜色，使用默认渐变
    if (colors.length === 0) {
      if (channel === 'l') {
        return 'linear-gradient(to right, rgb(0, 0, 0), rgb(255, 255, 255))';
      } else if (channel === 'a') {
        return 'linear-gradient(to right, rgb(0, 128, 0), rgb(128, 128, 128), rgb(255, 0, 0))';
      } else {
        return 'linear-gradient(to right, rgb(0, 0, 128), rgb(128, 128, 128), rgb(255, 255, 0))';
      }
    }

    return `linear-gradient(to right, ${colors.join(', ')})`;
  };

  const currentLabRgba = labToRgba({
    mode: 'lab',
    l: labValues.l,
    a: labValues.a,
    b: labValues.b,
    alpha: 1,
  });
  const currentThumbColor = `rgb(${currentLabRgba.r}, ${currentLabRgba.g}, ${currentLabRgba.b})`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>LAB 滑块</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div className="space-y-5">
          {/* Lightness 滑块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Lightness</span>
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" size="sm" className="font-mono tabular-nums">
                  {labValues.l.toFixed(0)}%
                </Badge>
                <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                  {labValues.l.toFixed(2)}
                </Badge>
              </div>
            </div>
            <ColorChannelSlider
              min={0}
              max={100}
              step={0.1}
              value={labValues.l}
              onChange={(v) => handleLabChange('l', v)}
              trackBackground={generateSliderBackground('l')}
              thumbColor={currentThumbColor}
              ariaLabel="LAB Lightness"
            />
          </div>

          {/* a* 滑块 (绿-红轴) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">a* (绿-红)</span>
              <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                {labValues.a.toFixed(1)}
              </Badge>
            </div>
            <ColorChannelSlider
              min={-128}
              max={127}
              step={0.1}
              value={labValues.a}
              onChange={(v) => handleLabChange('a', v)}
              trackBackground={generateSliderBackground('a')}
              thumbColor={currentThumbColor}
              ariaLabel="LAB a* 轴"
            />
          </div>

          {/* b* 滑块 (蓝-黄轴) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">b* (蓝-黄)</span>
              <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
                {labValues.b.toFixed(1)}
              </Badge>
            </div>
            <ColorChannelSlider
              min={-128}
              max={127}
              step={0.1}
              value={labValues.b}
              onChange={(v) => handleLabChange('b', v)}
              trackBackground={generateSliderBackground('b')}
              thumbColor={currentThumbColor}
              ariaLabel="LAB b* 轴"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <CopyButton
            value={
              isEnableAlpha
                ? `lab(${labValues.l.toFixed(2)}% ${labValues.a.toFixed(1)} ${labValues.b.toFixed(1)} / ${alpha.toFixed(2)})`
                : `lab(${labValues.l.toFixed(2)}% ${labValues.a.toFixed(1)} ${labValues.b.toFixed(1)})`
            }
          >
            {isEnableAlpha ? '复制 LABA 颜色' : '复制 LAB 颜色'}
          </CopyButton>
        </div>
      </CardContent>
    </Card>
  )
};

export default LabSliders;
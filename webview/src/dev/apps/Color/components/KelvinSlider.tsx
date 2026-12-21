import * as React from 'react';
import { defaultTo } from 'es-toolkit/compat';
import { parseHexColor, toHex } from '../utils/color';
import '../styles/sliders.css';

interface KelvinSliderProps {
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

// 色温到RGB转换 (简化版本)
function kelvinToRgb(kelvin: number): { r: number; g: number; b: number } {
  const temp = kelvin / 100;
  let r, g, b;

  // 红色通道
  if (temp <= 66) {
    r = 255;
  } else {
    r = temp - 60;
    r = 329.698727446 * Math.pow(r, -0.1332047592);
    r = Math.max(0, Math.min(255, r));
  }

  // 绿色通道
  if (temp <= 66) {
    g = temp;
    g = 99.4708025861 * Math.log(g) - 161.1195681661;
    g = Math.max(0, Math.min(255, g));
  } else {
    g = temp - 60;
    g = 288.1221695283 * Math.pow(g, -0.0755148492);
    g = Math.max(0, Math.min(255, g));
  }

  // 蓝色通道
  if (temp >= 66) {
    b = 255;
  } else if (temp <= 19) {
    b = 0;
  } else {
    b = temp - 10;
    b = 138.5177312231 * Math.log(b) - 305.0447927307;
    b = Math.max(0, Math.min(255, b));
  }

  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// RGB到色温转换（先反伽马线性化到线性 sRGB，再转 CIE XYZ D65 + McCamy 近似）
function rgbToKelvin(r: number, g: number, b: number): number {
  const rl = srgbToLinear(r / 255);
  const gl = srgbToLinear(g / 255);
  const bl = srgbToLinear(b / 255);

  const X = rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375;
  const Y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750;
  const Z = rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041;

  // 接近纯黑时返回低色温
  if (Y < 0.001) {
    return 2000;
  }

  // 转换为xy色度坐标
  const sum = X + Y + Z;
  if (sum <= 1e-6) return 2000;
  const x = X / sum;
  const y = Y / sum;

  // 计算相关色温 (McCamy近似算法，防止分母趋零产生 Infinity/NaN)
  const denom = 0.1858 - y;
  if (Math.abs(denom) < 1e-4) {
    return 10000;
  }
  const n = (x - 0.3320) / denom;
  const rawCct = 437 * Math.pow(n, 3) + 3601 * Math.pow(n, 2) + 6861 * n + 5517;
  if (!Number.isFinite(rawCct)) {
    return 5500;
  }

  // 与滑块范围 [1000, 10000] 严格对齐
  return Math.round(Math.max(1000, Math.min(10000, rawCct)));
}

export const KelvinSlider: React.FC<KelvinSliderProps> = ({ hex, onColorChange, isEnableAlpha = false, alpha = 1 }) => {
  const [kelvinValue, setKelvinValue] = React.useState(5500); // 日光色温
  const lastEmittedRgbRef = React.useRef('');

  // 当外部颜色变化时更新色温值；跳过自身拖动回流，防止滑块被反算拉回
  React.useEffect(() => {
    try {
      const rgba = parseHexColor(hex);
      if (rgba) {
        const rgbHex6 = toHex(rgba, false).replace(/^#/, '').toLowerCase();
        if (rgbHex6 === lastEmittedRgbRef.current) return;
        const kelvin = rgbToKelvin(rgba.r, rgba.g, rgba.b);
        setKelvinValue(kelvin);
      }
    } catch (error) {
      console.error('Color to kelvin conversion error:', error);
      setKelvinValue(5500);
    }
  }, [hex]);

  // 处理色温滑块变化
  const handleKelvinChange = (value: number) => {
    setKelvinValue(value);
    updateColorFromKelvin(value);
  };

  // 根据色温更新颜色（严格保留当前透明度）
  const updateColorFromKelvin = (kelvin: number) => {
    try {
      const rgb = kelvinToRgb(kelvin);
      const alphaByte = isEnableAlpha ? Math.round(defaultTo(alpha, 1) * 255) : 255;
      const adjustedRgb = {
        r: rgb.r,
        g: rgb.g,
        b: rgb.b,
        a: alphaByte,
      };

      lastEmittedRgbRef.current = toHex(adjustedRgb, false).replace(/^#/, '').toLowerCase();
      const newHex = toHex(adjustedRgb, true).replace(/^#/, '');
      onColorChange(newHex);
    } catch (error) {
      console.error('Kelvin to RGB conversion error:', error);
    }
  };

  // 生成色温滑块背景
  const generateKelvinBackground = () => {
    const colors = [];
    for (let k = 1000; k <= 10000; k += 500) {
      const rgb = kelvinToRgb(k);
      colors.push(`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`);
    }
    return `linear-gradient(to right, ${colors.join(', ')})`;
  };

  return (
    <div className="color-picker-card rounded-xl border bg-card p-4 flex flex-col">
      <h3 className="text-base font-semibold text-foreground mb-2">色温滑块</h3>

      <div className="flex-1 flex flex-col justify-center">
        <div className="space-y-3">
          <div className="space-y-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-orange-600 dark:text-orange-400">色温 (Kelvin)</span>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-orange-600 bg-orange-100 dark:bg-orange-900/30 px-2 py-1 rounded" style={{ fontFamily: 'var(--expub-theme-font-family)' }}>
              {kelvinValue < 4000 ? '暖光' : kelvinValue < 6500 ? '中性' : '冷光'}
            </span>
            <span className="text-xs font-mono text-white bg-orange-600 px-2 py-1 rounded" style={{ fontFamily: 'var(--expub-theme-font-family)' }}>
              {kelvinValue}K
            </span>
          </div>
        </div>
        <div className="relative">
          <input
            type="range"
            min="1000"
            max="10000"
            step="100"
            value={kelvinValue}
            onChange={(e) => handleKelvinChange(parseInt(e.target.value))}
            className="slider-rounded slider-orange w-full h-8 appearance-none cursor-pointer"
            style={{
              background: generateKelvinBackground(),
            }}
          />
        </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default KelvinSlider;
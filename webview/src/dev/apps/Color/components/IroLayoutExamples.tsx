import * as React from 'react';
import iro from '@jaames/iro';
import { Pipette } from 'lucide-react';
import { parseHexColor, toHex } from '../utils/color';
import { RgbSliders } from './RgbSliders';
import { HslSliders } from './HslSliders';
import { OklchSliders } from './OklchSliders';
import { LabSliders } from './LabSliders';
import { KelvinSlider } from './KelvinSlider';
import { IntensitySlider } from './IntensitySlider';
import { CopyButton } from './CopyButton';
import { Switch } from "@shadcn/components/ui/switch";
import toast from 'react-hot-toast';
import { defaultTo } from 'es-toolkit/compat';
import { isFunction, isNotNil } from 'es-toolkit/predicate';

interface IroLayoutExamplesProps {
  /**
   * 当前颜色（十六进制字符串，不包含#号）
   */
  hex: string;
  /**
   * 颜色变化回调
   */
  onColorChange: (hex: string) => void;
  /**
   * 是否显示透明度控制
   */
  isEnableAlpha?: boolean;
  /**
   * 透明度启用状态变化回调
   */
  onEnableAlphaChange?: (isEnabled: boolean) => void;
  /**
   * 透明度变化回调
   */
  onAlphaChange?: (alpha: number) => void;
  /**
   * 当前透明度值 (0-1)
   */
  alpha?: number;
  /**
   * 取色功能回调
   */
  handlePickWithEyedropper?: () => void;
  /**
   * 万能输入功能回调
   */
  handlePickWithInput?: (input: string) => void;
  /**
   * 识别万能输入回调
   */
  recognizeUniversalInput?: () => void;
  /**
   * 万能输入框值
   */
  universalInput?: string;
  /**
   * 设置万能输入框值
   */
  setUniversalInput?: (value: string) => void;
}
type LayoutType = 'default' | 'box';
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
  setUniversalInput
}) => {
  const pickerRefs = React.useRef<Record<LayoutType, HTMLDivElement | null>>({
    default: null,
    box: null,
  });

  const colorPickerRefs = React.useRef<Record<LayoutType, any>>({
    default: null,
    box: null,
  });

  const [isInitialized, setIsInitialized] = React.useState<Record<LayoutType, boolean>>({
    default: false,
    box: false,
  });

  // 持有最新回调与透明态引用，避免 iro.js 事件闭包过期
  const onColorChangeRef = React.useRef(onColorChange);
  onColorChangeRef.current = onColorChange;
  const isEnableAlphaRef = React.useRef(isEnableAlpha);
  isEnableAlphaRef.current = isEnableAlpha;
  const alphaRef = React.useRef(alpha);
  alphaRef.current = alpha;
  const lastRgbHexRef = React.useRef('');
  const activeSourceRef = React.useRef<LayoutType | null>(null);

  const parsedRgba = React.useMemo(() => parseHexColor(hex), [hex]);
  const safeR = isNotNil(parsedRgba) ? parsedRgba.r : 0;
  const safeG = isNotNil(parsedRgba) ? parsedRgba.g : 0;
  const safeB = isNotNil(parsedRgba) ? parsedRgba.b : 0;
  const normalizedRgbHex = `#${safeR.toString(16).padStart(2, '0')}${safeG.toString(16).padStart(2, '0')}${safeB.toString(16).padStart(2, '0')}`;
  const displayHexCode = isEnableAlpha
    ? toHex({ r: safeR, g: safeG, b: safeB, a: Math.round(defaultTo(alpha, 1) * 255) }, true).replace(/^#/, '').toUpperCase()
    : normalizedRgbHex.replace(/^#/, '').toUpperCase();

  // 初始化圆形色轮与方形色域两个 iro.js 取色器
  React.useEffect(() => {
    const layouts: LayoutType[] = ['default', 'box'];
    layouts.forEach((layout) => {
      const container = pickerRefs.current[layout];
      if (container && !colorPickerRefs.current[layout]) {
        try {
          const initialColor = normalizedRgbHex;
          lastRgbHexRef.current = initialColor;
          const config: any = {
            width: layout === 'default' ? 300 : 280,
            color: initialColor,
            borderWidth: 1,
            borderColor: '#fff',
            padding: layout === 'default' ? 2 : 3,
            layout: [
              {
                component: layout === 'default' ? iro.ui.Wheel : iro.ui.Box,
              },
            ],
          };

          colorPickerRefs.current[layout] = iro.ColorPicker(container, config);

          colorPickerRefs.current[layout].on('color:change', (color: any) => {
            try {
              const rgb = color.rgb || color;
              const currentAlpha = isEnableAlphaRef.current ? defaultTo(alphaRef.current, 1) : 1;
              const rgba = {
                r: defaultTo(rgb.r, 0),
                g: defaultTo(rgb.g, 0),
                b: defaultTo(rgb.b, 0),
                a: Math.round(currentAlpha * 255),
              };
              const rgbHexOnly = toHex({ ...rgba, a: 255 }, false).toLowerCase();
              if (rgbHexOnly === lastRgbHexRef.current) return;
              lastRgbHexRef.current = rgbHexOnly;
              activeSourceRef.current = layout;

              // 立刻同步到另一个 iro.js 取色器（圆形 <-> 方形实时联动）
              const other: LayoutType = layout === 'default' ? 'box' : 'default';
              const otherPicker = colorPickerRefs.current[other];
              if (isNotNil(otherPicker) && isNotNil(otherPicker.color)) {
                otherPicker.color.set(rgbHexOnly);
              }

              const newHex = toHex(rgba, true).replace(/^#/, '');
              onColorChangeRef.current(newHex);
              activeSourceRef.current = null;
            } catch (error) {
              console.error(`Error in ${layout} color change handler:`, error);
            }
          });

          setIsInitialized((prev) => ({ ...prev, [layout]: true }));
        } catch (error) {
          console.error(`Error creating ${layout} layout picker:`, error);
        }
      }
    });

    return () => {
      layouts.forEach((layout) => {
        if (colorPickerRefs.current[layout]) {
          try {
            if (isFunction(colorPickerRefs.current[layout].destroy)) {
              colorPickerRefs.current[layout].destroy();
            }
          } catch (e) {
            console.warn(`${layout} layout picker cleanup completed with warning:`, e);
          }
          colorPickerRefs.current[layout] = null;
          setIsInitialized((prev) => ({ ...prev, [layout]: false }));
        }
      });
    };
    // 仅在挂载时初始化 iro 实例；外部颜色变化通过下方 effect 同步
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 外部颜色变化（各通道滑块、吸管、万能输入、Google/Tailwind 配色）同步回圆形与方形取色器
  React.useEffect(() => {
    const target = normalizedRgbHex.toLowerCase();
    if (target === lastRgbHexRef.current) return;
    lastRgbHexRef.current = target;
    (['default', 'box'] as LayoutType[]).forEach((layout) => {
      if (activeSourceRef.current === layout) return;
      const inst = colorPickerRefs.current[layout];
      if (isNotNil(inst) && isInitialized[layout] && isNotNil(inst.color)) {
        try {
          inst.color.set(target);
        } catch {
          // 忽略无效色值
        }
      }
    });
  }, [normalizedRgbHex, isInitialized]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {/* 颜色预览卡片 - 重新设计布局 */}
      <div
        className="color-picker-card rounded-xl border bg-card p-0 overflow-hidden cursor-pointer transition-all duration-200 hover:shadow-lg flex flex-col"
        onClick={async () => {
          try {
            const hexValue = `#${displayHexCode}`;
            await navigator.clipboard.writeText(hexValue);
            toast.success(`已复制 ${hexValue}`);
          } catch (error) {
            console.error('复制失败:', error);
            toast.error('复制失败');
          }
        }}
      >
        <div className="h-48 relative">
          {/* 色块层 - 最上方 */}
          <div className="absolute inset-x-0 top-0 h-34 relative">
            {/* 棋盘背景 - 仅在启用透明度时显示 */}
            {isEnableAlpha && (
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(135deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(135deg, transparent 75%, #ccc 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 8px 0, 8px -8px, 0px 8px',
                  backgroundColor: '#fff'
                }}
              />
            )}
            {/* 颜色层 */}
            <div
              className="absolute inset-0"
              style={{
                background: isEnableAlpha
                  ? `rgba(${safeR}, ${safeG}, ${safeB}, ${alpha})`
                  : normalizedRgbHex
              }}
              title="点击复制颜色"
            />
          </div>

          {/* 底部信息层 */}
          <div className="absolute inset-x-0 bottom-0 h-14 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex items-center px-3">
            {/* 左下角：HEX颜色代码 */}
            <div className="flex-1 flex justify-start">
              <span
                className="text-3xl font-mono font-bold text-gray-900 dark:text-white select-none"
                style={{ fontFamily: 'misans' }}
              >
                #{displayHexCode}
              </span>
            </div>

            {/* 右下角：HEX按钮 - 阻止点击冒泡 */}
            <div
              className="ml-2"
              onClick={(e) => e.stopPropagation()}
            >
              <CopyButton value={displayHexCode}>
                HEX
              </CopyButton>
            </div>
          </div>
        </div>
      </div>

      {/* 颜色工具卡片 */}
      <div className="color-picker-card rounded-xl border bg-card p-4 h-48 flex flex-col">
        <div className="flex items-start justify-between mb-2">
          <h3 className="text-base font-semibold text-foreground">获取颜色</h3>
          {/* 取色按钮 */}
          <button
            onClick={handlePickWithEyedropper}
            className="p-3 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary transition-colors cursor-pointer"
            title="使用浏览器取色器"
          >
            <Pipette size={18} />
          </button>
        </div>

        <div className="flex-1 flex flex-col justify-center">
          <div className="space-y-3">
            <div className="space-y-2">
              <div className="relative">
                <input
                  type="text"
                  value={universalInput}
                  onChange={(e) => setUniversalInput?.(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && universalInput?.trim()) {
                      recognizeUniversalInput?.();
                      setUniversalInput?.('');
                    }
                  }}
                  placeholder="HEX, RGB, HSL, 颜色名称..."
                  className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-md placeholder:text-gray-500 dark:placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary disabled:cursor-not-allowed disabled:opacity-50 pr-8"
                />
                {universalInput && (
                  <button
                    onClick={() => setUniversalInput?.('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-muted-foreground hover:text-foreground transition-colors"
                    title="清空"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"/>
                      <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                )}
              </div>
              <div className="flex items-center justify-end">
                <button
                  onClick={() => {
                    if (universalInput?.trim()) {
                      recognizeUniversalInput?.();
                      setUniversalInput?.('');
                    }
                  }}
                  disabled={!universalInput?.trim()}
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2 cursor-pointer"
                >
                  识别颜色
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 透明度滑块卡片 */}
      <div className="color-picker-card rounded-xl border bg-card p-4 flex flex-col">
        <div className="flex justify-between items-center mb-2">
          <h3 className="text-base font-semibold text-foreground">
            {isEnableAlpha ? "包含透明度" : "不包含透明度"}
          </h3>
          <Switch
            checked={isEnableAlpha}
            onCheckedChange={onEnableAlphaChange}
            className="scale-90"
          />
        </div>
        <div className="flex-1 flex flex-col justify-center">
          <div className="space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Alpha</span>
                <div className="flex items-center gap-2 transition-all duration-300 ease-in-out" style={{
                  opacity: isEnableAlpha ? 1 : 0,
                  transform: isEnableAlpha ? 'translateX(0)' : 'translateX(10px)',
                  visibility: isEnableAlpha ? 'visible' : 'hidden'
                }}>
                  <span className="text-sm font-mono text-white bg-gray-600 px-2 py-1 rounded" style={{ fontFamily: 'var(--expub-theme-font-family)' }}>
                    {Math.round(alpha * 100)}%
                  </span>
                </div>
              </div>
              <div className="relative px-2 flex items-center">
                {/* 透明度滑块容器 */}
                <div className="rounded-full relative h-8 w-full">
                {/* 棋盘背景层 - 带动画显示隐藏 */}
                <div
                  className="rounded-full absolute inset-0 z-0 transition-opacity duration-300 ease-in-out"
                  style={{
                    pointerEvents: 'none',
                    opacity: isEnableAlpha ? 1 : 0,
                    backgroundImage:
                      'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(135deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(135deg, transparent 75%, #ccc 75%)',
                    backgroundSize: '10px 10px',
                    backgroundPosition: '0 0, 5px 0, 5px -5px, 0px 5px',
                    backgroundColor: '#fff'
                  }}
                />

                {/* 颜色渐变层 - 带动画显示隐藏 */}
                <div
                  className="rounded-full absolute inset-0 z-0 transition-opacity duration-300 ease-in-out"
                  style={{
                    pointerEvents: 'none',
                    opacity: isEnableAlpha ? 1 : 0,
                    background: `linear-gradient(to right,
                      rgba(${safeR}, ${safeG}, ${safeB}, 0),
                      rgba(${safeR}, ${safeG}, ${safeB}, 1))`
                  }}
                />

                {/* 禁用时的灰色背景 - 带动画显示隐藏 */}
                <div
                  className="rounded-full absolute inset-0 z-0 transition-opacity duration-300 ease-in-out"
                  style={{
                    pointerEvents: 'none',
                    opacity: isEnableAlpha ? 0 : 1,
                    backgroundColor: '#9ca3af'
                  }}
                />

                {/* 滑块 input */}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={alpha * 100}
                  onChange={(e) => {
                    const newAlpha = parseInt(e.target.value) / 100;
                    onAlphaChange?.(newAlpha);
                  }}
                  disabled={!isEnableAlpha}
                  className="slider-rounded w-full h-8 appearance-none cursor-pointer absolute inset-0 z-10"
                  style={{
                    background: 'transparent',
                    // 当透明度关闭时隐藏滑块圆圈，带动画效果
                    opacity: isEnableAlpha ? 1 : 0,
                    pointerEvents: isEnableAlpha ? 'auto' : 'none',
                    transition: 'opacity 0.3s ease-in-out, transform 0.3s ease-in-out',
                    transform: isEnableAlpha ? 'scale(1)' : 'scale(0.8)'
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>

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
      <div className="color-picker-card rounded-xl border bg-card p-4 flex flex-col">
        <h3 className="text-base font-semibold text-foreground mb-3">圆形选择</h3>
        <div className="flex-1 flex items-center justify-center">
          <div ref={(el) => { pickerRefs.current.default = el; }} />
        </div>
      </div>

      {/* 方形选择器 */}
      <div className="color-picker-card rounded-xl border bg-card p-4 flex flex-col">
        <h3 className="text-base font-semibold text-foreground mb-3">方形选择</h3>
        <div className="flex-1 flex items-center justify-center">
          <div ref={(el) => { pickerRefs.current.box = el; }} />
        </div>
      </div>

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
  );
};

"use client";

/**
 * ExPub WebUI 纯色彩交互原语层（零弹层/表单依赖，仅消费 SuiteKit / WebUI 语义色变量）：
 * - ColorCheckerboard：亮/暗 8 套主题自适应透明棋盘格；
 * - ColorPickerHandle：全站唯一纯黑白扁平双环 SVG 手柄（圆心实填当前色，支持半透明棋盘格底）；
 * - ColorChannelSlider：统一彩色通道滑块（size="sm" 14px / size="md" 32px），圆心严格贴合 0%~100% 轨道边缘，支持指针与键盘微调；
 * - ColorCanvas：纯 CSS 精确 HSV 2D 方形色域 / 圆形色轮（零脏边，圆心精准对准边界可自然半出框）。
 */
import * as React from "react";
import { isNotNil } from "es-toolkit/predicate";
import { hexToHsv, hsvToHex, type HsvColor } from "@shadcn/lib/color";
import { cn } from "@shadcn/lib/utils";

const COLOR_CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundColor: "var(--color-control)",
  backgroundImage: [
    "linear-gradient(45deg, color-mix(in oklch, var(--color-border) 82%, transparent) 25%, transparent 25%)",
    "linear-gradient(-45deg, color-mix(in oklch, var(--color-border) 82%, transparent) 25%, transparent 25%)",
    "linear-gradient(45deg, transparent 75%, color-mix(in oklch, var(--color-border) 82%, transparent) 75%)",
    "linear-gradient(-45deg, transparent 75%, color-mix(in oklch, var(--color-border) 82%, transparent) 75%)",
  ].join(", "),
  backgroundSize: "10px 10px",
  backgroundPosition: "0 0, 0 5px, 5px -5px, -5px 0",
};

const HUE_GRADIENT =
  "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function countDecimals(step: number): number {
  if (!Number.isFinite(step) || Math.floor(step) === step) return 0;
  const text = String(step);
  const dot = text.indexOf(".");
  return dot >= 0 ? text.length - dot - 1 : 0;
}

function snapValue(raw: number, min: number, max: number, step: number): number {
  const clamped = clamp(raw, min, max);
  if (step <= 0) return clamped;
  const snapped = min + Math.round((clamped - min) / step) * step;
  const decimals = countDecimals(step);
  const rounded =
    decimals > 0 ? Number(snapped.toFixed(decimals)) : Math.round(snapped);
  return clamp(rounded, min, max);
}

export interface ColorCheckerboardProps {
  className?: string;
  style?: React.CSSProperties;
}

export function ColorCheckerboard({
  className,
  style,
}: ColorCheckerboardProps): React.ReactElement {
  return (
    <div
      aria-hidden
      data-slot="color-checkerboard"
      className={cn("pointer-events-none absolute inset-0", className)}
      style={{ ...COLOR_CHECKERBOARD_STYLE, ...style }}
    />
  );
}

export interface ColorPickerHandleProps {
  /** 水平中心坐标（CSS length / percentage / calc） */
  left: string;
  /** 垂直中心坐标（默认 50%） */
  top?: string;
  /** 圆心填充色（支持 HEX / rgb / rgba / hsl / oklch） */
  fillColor: string;
  /** 是否在圆心底部铺透明棋盘格（透明度滑块专用） */
  isCheckerboard?: boolean;
  /** 拖拽激活态轻微放大 */
  isDragging?: boolean;
  /** 隐藏态（如透明度关闭时平滑淡出） */
  isHidden?: boolean;
}

export function ColorPickerHandle({
  left,
  top = "50%",
  fillColor,
  isCheckerboard = false,
  isDragging = false,
  isHidden = false,
}: ColorPickerHandleProps): React.ReactElement {
  const patternId = React.useId();

  return (
    <svg
      aria-hidden
      data-slot="color-picker-handle"
      viewBox="0 0 18 18"
      className={cn(
        "pointer-events-none absolute z-10 size-[18px] -translate-x-1/2 -translate-y-1/2 overflow-visible transition-[transform,opacity] duration-100",
        isDragging ? "scale-110" : "scale-100",
        isHidden ? "opacity-0" : "opacity-100",
      )}
      style={{ left, top }}
    >
      {isCheckerboard && (
        <defs>
          <pattern
            id={patternId}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
          >
            <rect width="6" height="6" fill="var(--color-control)" />
            <rect
              width="3"
              height="3"
              fill="color-mix(in oklch, var(--color-border) 85%, transparent)"
            />
            <rect
              x="3"
              y="3"
              width="3"
              height="3"
              fill="color-mix(in oklch, var(--color-border) 85%, transparent)"
            />
          </pattern>
        </defs>
      )}
      {/* 纯黑白扁平双环 + 中心实填当前取色：外黑 + 内白，无阴影，压边或半出框不显半空 */}
      <circle
        cx="9"
        cy="9"
        r="7.5"
        fill="none"
        stroke="#000000"
        strokeWidth="3"
      />
      {isCheckerboard && (
        <circle cx="9" cy="9" r="5.5" fill={`url(#${patternId})`} />
      )}
      <circle
        cx="9"
        cy="9"
        r="6"
        fill={fillColor}
        stroke="#ffffff"
        strokeWidth="2"
      />
    </svg>
  );
}

export interface ColorChannelSliderProps {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  /** 轨道渐变或底色 */
  trackBackground: string;
  /** 手柄圆心填充色（建议与当前值在轨道上的真实色点一致） */
  thumbColor: string;
  /** 无障碍标签 */
  ariaLabel: string;
  /** 无障碍可读文本 */
  ariaValueText?: string;
  /** 轨道与手柄底层铺透明棋盘格（如 Alpha 透明度滑块） */
  isCheckerboard?: boolean;
  /** 禁用态（隐藏手柄并展示静音轨道） */
  isDisabled?: boolean;
  /** sm = 14px 紧凑条（弹窗色相/明度）；md = 32px 胶囊条（色彩工具通道），均按圆心 0%~100% 端头对齐 */
  size?: "sm" | "md";
  className?: string;
}

export function ColorChannelSlider({
  min,
  max,
  step = 1,
  value,
  onChange,
  trackBackground,
  thumbColor,
  ariaLabel,
  ariaValueText,
  isCheckerboard = false,
  isDisabled = false,
  size = "md",
  className,
}: ColorChannelSliderProps): React.ReactElement {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;
  const [isDragging, setIsDragging] = React.useState(false);

  const span = Math.max(1e-9, max - min);
  const ratio = clamp((value - min) / span, 0, 1);
  const handleLeft = `${ratio * 100}%`;

  const commitFromClientX = React.useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!isNotNil(el)) return;
      const rect = el.getBoundingClientRect();
      const nextRatio = clamp(
        (clientX - rect.left) / Math.max(1, rect.width),
        0,
        1,
      );
      const nextValue = snapValue(min + nextRatio * span, min, max, step);
      onChangeRef.current(nextValue);
    },
    [max, min, span, step],
  );

  React.useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: PointerEvent) => {
      e.preventDefault();
      commitFromClientX(e.clientX);
    };
    const onUp = () => setIsDragging(false);
    globalThis.addEventListener("pointermove", onMove, { passive: false });
    globalThis.addEventListener("pointerup", onUp);
    globalThis.addEventListener("pointercancel", onUp);
    return () => {
      globalThis.removeEventListener("pointermove", onMove);
      globalThis.removeEventListener("pointerup", onUp);
      globalThis.removeEventListener("pointercancel", onUp);
    };
  }, [commitFromClientX, isDragging]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    e.preventDefault();
    e.currentTarget.focus();
    setIsDragging(true);
    commitFromClientX(e.clientX);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    const coarse = e.shiftKey ? 10 : 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      next = snapValue(value + step * coarse, min, max, step);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      next = snapValue(value - step * coarse, min, max, step);
    } else if (e.key === "PageUp") {
      next = snapValue(value + step * 10, min, max, step);
    } else if (e.key === "PageDown") {
      next = snapValue(value - step * 10, min, max, step);
    } else if (e.key === "Home") {
      next = min;
    } else if (e.key === "End") {
      next = max;
    }
    if (isNotNil(next)) {
      e.preventDefault();
      onChangeRef.current(next);
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={isDisabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={ariaValueText}
      aria-disabled={isDisabled || void 0}
      data-slot="color-channel-slider"
      data-size={size}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      className={cn(
        "relative w-full select-none touch-none rounded-full outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
        size === "md" ? "h-8" : "h-3.5",
        isDisabled ? "cursor-not-allowed" : "cursor-pointer",
        className,
      )}
    >
      {/* 轨道背景层独立圆角裁切，与外层手柄分离，手柄永不被裁切 */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.12)]">
        {isCheckerboard && (
          <ColorCheckerboard
            className="transition-opacity duration-200"
            style={{ opacity: isDisabled ? 0 : 1 }}
          />
        )}
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{
            background: trackBackground,
            opacity: isDisabled ? 0 : 1,
          }}
        />
        <div
          className="absolute inset-0 bg-muted transition-opacity duration-200"
          style={{ opacity: isDisabled ? 1 : 0 }}
        />
      </div>

      <ColorPickerHandle
        left={handleLeft}
        top="50%"
        fillColor={thumbColor}
        isCheckerboard={isCheckerboard}
        isDragging={isDragging}
        isHidden={isDisabled}
      />
    </div>
  );
}

export type ColorCanvasMode = "box" | "wheel";

export interface ColorCanvasProps {
  mode: ColorCanvasMode;
  /** 标准 #rrggbb 颜色值 */
  value: string;
  /** 颜色变化回调（输出 #rrggbb） */
  onChange: (hex: string) => void;
  /** 画布尺寸（方形高度 / 色轮直径，单位 px，默认 156） */
  size?: number;
  /** 是否显示底部配套色相/明度滑块（独立嵌入多滑块页时可关闭，默认 true） */
  isShowSlider?: boolean;
}

export function ColorCanvas({
  mode,
  value,
  onChange,
  size = 156,
  isShowSlider = true,
}: ColorCanvasProps): React.ReactElement {
  const [hsv, setHsv] = React.useState<HsvColor>(() => hexToHsv(value));
  const [dragTarget, setDragTarget] = React.useState<"none" | "box" | "wheel">(
    "none",
  );
  const hsvRef = React.useRef(hsv);
  hsvRef.current = hsv;
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;
  const boxRef = React.useRef<HTMLDivElement>(null);
  const wheelRef = React.useRef<HTMLDivElement>(null);

  // 仅当外部 value 与当前 HSV 对应的 HEX 不一致时才回写，保留纯黑/纯白时的色相不丢
  React.useEffect(() => {
    const incoming = value.toLowerCase();
    if (hsvToHex(hsvRef.current) === incoming) return;
    const parsed = hexToHsv(incoming);
    setHsv((prev) => ({
      h: parsed.s === 0 || parsed.v === 0 ? prev.h : parsed.h,
      s: parsed.v === 0 ? prev.s : parsed.s,
      v: parsed.v,
    }));
  }, [value]);

  const commitHsv = React.useCallback((next: HsvColor) => {
    hsvRef.current = next;
    setHsv(next);
    onChangeRef.current(hsvToHex(next));
  }, []);

  const updateFromBox = React.useCallback(
    (clientX: number, clientY: number) => {
      const el = boxRef.current;
      if (!isNotNil(el)) return;
      const rect = el.getBoundingClientRect();
      const s = clamp(
        ((clientX - rect.left) / Math.max(1, rect.width)) * 100,
        0,
        100,
      );
      const v = clamp(
        (1 - (clientY - rect.top) / Math.max(1, rect.height)) * 100,
        0,
        100,
      );
      commitHsv({ ...hsvRef.current, s, v });
    },
    [commitHsv],
  );

  const updateFromWheel = React.useCallback(
    (clientX: number, clientY: number) => {
      const el = wheelRef.current;
      if (!isNotNil(el)) return;
      const rect = el.getBoundingClientRect();
      const r = rect.width / 2;
      const dx = clientX - (rect.left + r);
      const dy = clientY - (rect.top + r);
      const dist = Math.hypot(dx, dy);
      const s = clamp((dist / Math.max(1, r)) * 100, 0, 100);
      const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      commitHsv({ ...hsvRef.current, h: angle, s });
    },
    [commitHsv],
  );

  React.useEffect(() => {
    if (dragTarget === "none") return;
    const onMove = (e: PointerEvent) => {
      e.preventDefault();
      if (dragTarget === "box") updateFromBox(e.clientX, e.clientY);
      else if (dragTarget === "wheel") updateFromWheel(e.clientX, e.clientY);
    };
    const onUp = () => setDragTarget("none");
    globalThis.addEventListener("pointermove", onMove, { passive: false });
    globalThis.addEventListener("pointerup", onUp);
    globalThis.addEventListener("pointercancel", onUp);
    return () => {
      globalThis.removeEventListener("pointermove", onMove);
      globalThis.removeEventListener("pointerup", onUp);
      globalThis.removeEventListener("pointercancel", onUp);
    };
  }, [dragTarget, updateFromBox, updateFromWheel]);

  const pureHueHex = hsvToHex({ h: hsv.h, s: 100, v: 100 });
  const fullBrightnessHex = hsvToHex({ h: hsv.h, s: hsv.s, v: 100 });
  const currentHex = hsvToHex(hsv);

  const wheelRad = (hsv.h * Math.PI) / 180;
  const wheelLeftPct = 50 + (hsv.s / 100) * 50 * Math.cos(wheelRad);
  const wheelTopPct = 50 + (hsv.s / 100) * 50 * Math.sin(wheelRad);

  return (
    <div
      data-slot="color-canvas"
      data-mode={mode}
      className={
        isShowSlider
          ? "w-full select-none space-y-3 px-1.5 pt-1 pb-0.5"
          : "select-none"
      }
    >
      {mode === "box" ? (
        <>
          <div
            ref={boxRef}
            role="slider"
            tabIndex={0}
            aria-label="饱和度与明度"
            aria-valuetext={`饱和度 ${Math.round(hsv.s)}%，明度 ${Math.round(hsv.v)}%`}
            onPointerDown={(e) => {
              e.preventDefault();
              setDragTarget("box");
              updateFromBox(e.clientX, e.clientY);
            }}
            className="relative w-full cursor-crosshair touch-none outline-none"
            style={{ height: size }}
          >
            <div
              className="absolute inset-0 shadow-[0_0_0_1px_rgba(0,0,0,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.12)]"
              style={{
                backgroundColor: pureHueHex,
                backgroundImage:
                  "linear-gradient(to top, #000000, rgba(0,0,0,0)), linear-gradient(to right, #ffffff, rgba(255,255,255,0))",
              }}
            />
            <ColorPickerHandle
              left={`${hsv.s}%`}
              top={`${100 - hsv.v}%`}
              fillColor={currentHex}
              isDragging={dragTarget === "box"}
            />
          </div>

          {isShowSlider && (
            <ColorChannelSlider
              size="sm"
              min={0}
              max={360}
              step={1}
              value={hsv.h}
              onChange={(h) => commitHsv({ ...hsvRef.current, h })}
              trackBackground={HUE_GRADIENT}
              thumbColor={pureHueHex}
              ariaLabel="色相"
              ariaValueText={`${Math.round(hsv.h)}°`}
            />
          )}
        </>
      ) : (
        <>
          <div className="flex items-center justify-center py-0.5">
            <div
              ref={wheelRef}
              role="slider"
              tabIndex={0}
              aria-label="色相与饱和度色轮"
              aria-valuetext={`色相 ${Math.round(hsv.h)}°，饱和度 ${Math.round(hsv.s)}%`}
              onPointerDown={(e) => {
                e.preventDefault();
                setDragTarget("wheel");
                updateFromWheel(e.clientX, e.clientY);
              }}
              className="relative cursor-crosshair touch-none outline-none"
              style={{ width: size, height: size }}
            >
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  backgroundImage:
                    "radial-gradient(closest-side, #ffffff 0%, rgba(255,255,255,0) 100%), conic-gradient(from 90deg, #ff0000 0deg, #ffff00 60deg, #00ff00 120deg, #00ffff 180deg, #0000ff 240deg, #ff00ff 300deg, #ff0000 360deg)",
                }}
              >
                {hsv.v < 100 && (
                  <div
                    className="pointer-events-none absolute inset-0 rounded-full bg-black"
                    style={{ opacity: 1 - hsv.v / 100 }}
                  />
                )}
              </div>
              <ColorPickerHandle
                left={`${wheelLeftPct}%`}
                top={`${wheelTopPct}%`}
                fillColor={currentHex}
                isDragging={dragTarget === "wheel"}
              />
            </div>
          </div>

          {isShowSlider && (
            <ColorChannelSlider
              size="sm"
              min={0}
              max={100}
              step={1}
              value={hsv.v}
              onChange={(v) => commitHsv({ ...hsvRef.current, v })}
              trackBackground={`linear-gradient(to right, #000000 0%, ${fullBrightnessHex} 100%)`}
              thumbColor={currentHex}
              ariaLabel="明度"
              ariaValueText={`${Math.round(hsv.v)}%`}
            />
          )}
        </>
      )}
    </div>
  );
}

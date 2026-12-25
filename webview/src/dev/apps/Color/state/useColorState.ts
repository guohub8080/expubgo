import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@shadcn/lib/toast";
import { isFunction, isNil, isNotNil } from "es-toolkit/predicate";
import { HSLA, RGBA, parseHexColor, rgbaToCss, rgbaToHsla, toHex, rgbaToOklch, formatOklch, detectAndParseColor, DetectedKind } from "../utils/color.ts";

interface EyeDropperCtorLike {
  new (): { open: () => Promise<{ sRGBHex: string }> };
}

interface UseColorStateProps {
  /**
   * 外部传入的透明度值（与store双向绑定）
   */
  externalAlpha?: number;
  /**
   * 外部传入的透明度启用状态
   */
  isEnableAlpha?: boolean;
  /**
   * 外部透明度变化时的回调
   */
  onExternalAlphaChange?: (alpha: number) => void;
  /**
   * 外部透明度启用状态变化回调
   */
  onEnableAlphaChange?: (isEnabled: boolean) => void;
}


export function useColorState({ externalAlpha, isEnableAlpha = false, onExternalAlphaChange, onEnableAlphaChange }: UseColorStateProps = {}) {
  const defaultHex = "f44d0dff"; // 默认红色
  const [hex, setHex] = useState<string>(defaultHex);
  const [detectedKind, setDetectedKind] = useState<DetectedKind>('hex');
  const [universalInput, setUniversalInput] = useState<string>("");

  const rgba = useMemo<RGBA | null>(() => parseHexColor(hex), [hex]);
  const hsla = useMemo<HSLA | null>(() => (rgba ? rgbaToHsla(rgba) : null), [rgba]);
  const oklch = useMemo(() => (rgba ? rgbaToOklch(rgba) : null), [rgba]);

  // 监听外部透明度开关与值变化：开启时同步为 externalAlpha，关闭时将 hex 尾两位重置为 ff，避免残留脏透明度
  useEffect(() => {
    if (!rgba) return;
    if (isEnableAlpha && isNotNil(externalAlpha)) {
      const targetAlphaByte = Math.round(Math.max(0, Math.min(1, externalAlpha)) * 255);
      if (rgba.a === targetAlphaByte) return;
      const newRgba = { ...rgba, a: targetAlphaByte };
      const newHex = toHex(newRgba, true).replace(/^#/, '');
      setHex(newHex);
    } else if (!isEnableAlpha && rgba.a !== 255) {
      const newHex = toHex({ ...rgba, a: 255 }, true).replace(/^#/, '');
      setHex(newHex);
    }
  }, [externalAlpha, isEnableAlpha, rgba]);

  const displayHex = rgba ? toHex(rgba, true) : "";
  const displayRgba = rgba ? rgbaToCss(rgba) : "";
  const displayHsla = hsla ? `hsla(${hsla.h}, ${hsla.s}%, ${hsla.l}%, ${hsla.a})` : "";
  const displayOklch = oklch ? formatOklch(oklch) : "";

  const isInvalid = isNil(rgba);

  const colorInputRef = useRef<HTMLInputElement | null>(null);

  const handlePickWithInput = () => {
    colorInputRef.current?.click();
  };

  const handlePickWithEyedropper = async () => {
    try {
      const EyeDropperCtor = (globalThis as unknown as { EyeDropper?: EyeDropperCtorLike }).EyeDropper;
      if (isFunction(EyeDropperCtor)) {
        const eye = new EyeDropperCtor();
        const res = await eye.open();
        // res.sRGBHex is like #RRGGBB
        const picked = res.sRGBHex.replace(/^#/, "");
        setHex(picked + "ff"); // 强制设置为不透明

        // 同步关闭透明度开关（与 setHex 同批次提交，避免被旧 externalAlpha 竞态覆写）
        if (isEnableAlpha && onEnableAlphaChange) {
          onEnableAlphaChange(false);
        }

        toast.success("已从屏幕取色");
      } else if (navigator.clipboard && 'permissions' in navigator) {
        toast.error("当前浏览器不支持取色器");
      } else {
        toast.error("取色器不可用");
      }
    } catch (e: unknown) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        toast.error("取色失败");
      }
    }
  };

  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("已复制到剪贴板");
    } catch {
      toast.error("复制失败");
    }
  };

  const handleNativeColorChange = (val: string) => {
    // val is #rrggbb from <input type="color">
    const v = val.replace(/^#/, "");
    setHex(v + "ff");
  };

  const recognizeUniversalInput = () => {
    const { rgba, kind } = detectAndParseColor(universalInput);
    if (!rgba) {
      toast.error("无法识别该颜色格式");
      return;
    }
    setDetectedKind(kind);
    const newHex = toHex(rgba, true).replace(/^#/, "");
    setHex(newHex);

    // 检测透明度并同步更新开关与 alpha 值（同批次提交，避免竞态与已开开关时丢透明度）
    const isHasAlpha = rgba.a < 255;
    const parsedAlpha = rgba.a / 255;
    const kindLabel = kind === 'css' ? 'CSS 颜色名称' : kind.toUpperCase();

    if (isHasAlpha) {
      onExternalAlphaChange?.(parsedAlpha);
      if (!isEnableAlpha) {
        onEnableAlphaChange?.(true);
        toast.success(`识别为 ${kindLabel} (含透明度)`);
      } else {
        toast.success(`识别为 ${kindLabel} (透明度 ${Math.round(parsedAlpha * 100)}%)`);
      }
    } else if (isEnableAlpha) {
      onEnableAlphaChange?.(false);
      toast.success(`识别为 ${kindLabel} (无透明度)`);
    } else {
      toast.success(`识别为 ${kindLabel}`);
    }
  };

  return {
    hex,
    setHex,
    rgba,
    hsla,
    oklch,
    isInvalid,
    displayHex,
    displayRgba,
    displayHsla,
    displayOklch,
    handlePickWithEyedropper,
    handlePickWithInput,
    handleNativeColorChange,
    colorInputRef,
    copyValue,
    universalInput,
    setUniversalInput,
    detectedKind,
    recognizeUniversalInput,
  };
}



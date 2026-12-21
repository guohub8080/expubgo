export type RGBA = { r: number; g: number; b: number; a: number };
export type HSLA = { h: number; s: number; l: number; a: number };
export type OKLCH = { mode: 'oklch'; l: number; c: number; h: number; alpha?: number };
export type LAB = { mode: 'lab'; l: number; a: number; b: number; alpha?: number };

import { converter, parse as culoriParse, formatCss as culoriFormatCss } from "culori";
import { isNumber, isNil } from "es-toolkit/predicate";
import { defaultTo } from "es-toolkit/compat";

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function parseHexColor(input: string): RGBA | null {
  const hex = input.trim().replace(/^#/, "").toLowerCase();
  const isValid = /^[0-9a-f]{3,8}$/.test(hex);
  if (!isValid) return null;

  let r = 0, g = 0, b = 0, a = 255;
  if (hex.length === 3 || hex.length === 4) {
    r = parseInt(hex[0] + hex[0], 16);
    g = parseInt(hex[1] + hex[1], 16);
    b = parseInt(hex[2] + hex[2], 16);
    if (hex.length === 4) a = parseInt(hex[3] + hex[3], 16);
  } else if (hex.length === 6 || hex.length === 8) {
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
    if (hex.length === 8) a = parseInt(hex.slice(6, 8), 16);
  } else {
    return null;
  }
  return { r, g, b, a };
}

export function toHex({ r, g, b, a }: RGBA, isIncludeAlpha = true): string {
  const rh = r.toString(16).padStart(2, "0");
  const gh = g.toString(16).padStart(2, "0");
  const bh = b.toString(16).padStart(2, "0");
  const ah = a.toString(16).padStart(2, "0");
  return "#" + rh + gh + bh + (isIncludeAlpha ? ah : "");
}

export function rgbaToHsla({ r, g, b, a }: RGBA): HSLA {
  const r1 = r / 255, g1 = g / 255, b1 = b / 255;
  const max = Math.max(r1, g1, b1);
  const min = Math.min(r1, g1, b1);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === r1) h = ((g1 - b1) / delta) % 6;
    else if (max === g1) h = (b1 - r1) / delta + 2;
    else h = (r1 - g1) / delta + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return {
    h,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
    a: Math.round((a / 255) * 100) / 100,
  };
}

export function hslaToRgba({ h, s, l, a }: HSLA): RGBA {
  const s1 = clamp(s, 0, 100) / 100;
  const l1 = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l1 - 1)) * s1;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l1 - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (h >= 0 && h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
    a: Math.round(clamp(a, 0, 1) * 255),
  };
}

export function rgbaToCss({ r, g, b, a }: RGBA): string {
  const alpha = Math.round((a / 255) * 100) / 100;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface CuloriRgb {
  mode: 'rgb';
  r: number;
  g: number;
  b: number;
  alpha?: number;
}

// OKLCH helpers (via culori)
const toOklch = converter<OKLCH>("oklch") as unknown as (color: unknown) => OKLCH;
const toRgb = converter("rgb") as unknown as (color: unknown) => CuloriRgb | undefined;

export function rgbaToOklch(rgba: RGBA): OKLCH {
  const input: CuloriRgb = {
    mode: "rgb",
    r: clamp(rgba.r, 0, 255) / 255,
    g: clamp(rgba.g, 0, 255) / 255,
    b: clamp(rgba.b, 0, 255) / 255,
    alpha: clamp(rgba.a, 0, 255) / 255,
  };
  return toOklch(input);
}

export function oklchToRgba(oklch: OKLCH): RGBA {
  const rgb = toRgb(oklch);
  if (isNil(rgb)) {
    return { r: 0, g: 0, b: 0, a: 255 };
  }
  const a = isNil(rgb.alpha) ? 1 : rgb.alpha;
  return {
    r: Math.round(clamp(rgb.r, 0, 1) * 255),
    g: Math.round(clamp(rgb.g, 0, 1) * 255),
    b: Math.round(clamp(rgb.b, 0, 1) * 255),
    a: Math.round(clamp(a, 0, 1) * 255),
  };
}

export function formatOklch(ok: OKLCH): string {
  const l = Number(clamp(isNumber(ok.l) ? ok.l : 0, 0, 1).toFixed(4));
  const c = Number(Math.max(0, isNumber(ok.c) ? ok.c : 0).toFixed(4));
  const h = isNumber(ok.h) && Number.isFinite(ok.h) ? Number(ok.h.toFixed(2)) : 0;
  const hasAlpha = isNumber(ok.alpha) && ok.alpha < 1;
  if (hasAlpha) {
    const a = Number(clamp(ok.alpha as number, 0, 1).toFixed(4));
    return `oklch(${l} ${c} ${h} / ${a})`;
  }
  return `oklch(${l} ${c} ${h})`;
}

// -------- Universal detector --------
export type DetectedKind = 'hex' | 'rgb' | 'rgba' | 'hsla' | 'oklch' | 'lab' | 'css' | 'unknown';

const RGB_CHANNEL_TOKEN_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)%?$/;

function parseRgbLike(input: string): RGBA | null {
  const trimmed = input.trim().replace(/，/g, ",");
  const fnMatch = /^rgba?\s*\(([^()]+)\)$/i.exec(trimmed);
  const body = fnMatch ? fnMatch[1] : trimmed;
  // 非 rgb()/rgba() 写法时，禁止夹杂字母或括号（避免把 "120deg, 50%, 50%" 误判成 RGB）
  if (!fnMatch && /[a-z()]/i.test(body)) return null;

  const parts = body.split(",").map((p) => p.trim());
  if (parts.length !== 3 && parts.length !== 4) return null;
  if (parts.some((p) => !RGB_CHANNEL_TOKEN_RE.test(p))) return null;

  const to255 = (v: string): number | null => {
    if (v.endsWith("%")) {
      const n = parseFloat(v.slice(0, -1));
      if (!Number.isFinite(n)) return null;
      return clamp(Math.round((n / 100) * 255), 0, 255);
    }
    const n = parseFloat(v);
    if (!Number.isFinite(n)) return null;
    return clamp(Math.round(n), 0, 255);
  };
  const r = to255(parts[0]); if (isNil(r)) return null;
  const g = to255(parts[1]); if (isNil(g)) return null;
  const b = to255(parts[2]); if (isNil(b)) return null;
  let a = 255;
  if (parts.length === 4) {
    const av = parts[3];
    if (av.endsWith("%")) {
      const n = parseFloat(av.slice(0, -1));
      if (!Number.isFinite(n)) return null;
      a = clamp(Math.round((n / 100) * 255), 0, 255);
    } else {
      const n = parseFloat(av);
      if (!Number.isFinite(n)) return null;
      // 遵循 CSS 规范，数值型 alpha 夹紧在 [0, 1] 范围
      a = Math.round(clamp(n, 0, 1) * 255);
    }
  }
  return { r, g, b, a };
}

export function detectAndParseColor(input: string): { rgba: RGBA | null; kind: DetectedKind } {
  const raw = (input || "").trim();
  if (!raw) return { rgba: null, kind: 'unknown' };

  // HEX (# optional)
  const hexMatch = raw.replace(/^#/, "");
  if (/^[0-9a-fA-F]{3,8}$/.test(hexMatch)) {
    const rgba = parseHexColor(hexMatch);
    if (!rgba) return { rgba: null, kind: 'unknown' };

    // 根据长度和透明度判断类型
    const isHasAlpha = hexMatch.length === 4 || hexMatch.length === 8;
    const kind: DetectedKind = isHasAlpha ? 'rgba' : 'hex';
    return { rgba, kind };
  }

  // RGB / RGBA (supports Chinese commas, no parens)
  const rgb = parseRgbLike(raw);
  if (rgb) {
    return { rgba: rgb, kind: rgb.a === 255 ? 'rgb' : 'rgba' };
  }

  // HSLA or OKLCH via culori as a fallback
  try {
    const parsed = culoriParse(raw);
    if (parsed) {
      const rgbObj = toRgb(parsed);
      if (rgbObj && isNumber(rgbObj.r) && isNumber(rgbObj.g) && isNumber(rgbObj.b)) {
        const a = defaultTo(rgbObj.alpha, 1);
        const rgba: RGBA = {
          r: Math.round(clamp(rgbObj.r, 0, 1) * 255),
          g: Math.round(clamp(rgbObj.g, 0, 1) * 255),
          b: Math.round(clamp(rgbObj.b, 0, 1) * 255),
          a: Math.round(clamp(a, 0, 1) * 255),
        };
        // best-effort kind inference
        const lower = raw.toLowerCase();
        let kind: DetectedKind = 'css';
        if (lower.startsWith("rgba")) kind = 'rgba';
        else if (lower.startsWith("rgb")) kind = rgba.a < 255 ? 'rgba' : 'rgb';
        else if (lower.startsWith("hsl")) kind = 'hsla';
        else if (lower.startsWith("oklch")) kind = 'oklch';
        else if (lower.startsWith("lab")) kind = 'lab';
        return { rgba, kind };
      }
    }
  } catch {
    return { rgba: null, kind: 'unknown' };
  }

  return { rgba: null, kind: 'unknown' };
}

// LAB helpers (via culori)
const toLab = converter<LAB>("lab") as unknown as (color: unknown) => LAB;

export function rgbaToLab(rgba: RGBA): LAB {
  const input: CuloriRgb = {
    mode: "rgb",
    r: clamp(rgba.r, 0, 255) / 255,
    g: clamp(rgba.g, 0, 255) / 255,
    b: clamp(rgba.b, 0, 255) / 255,
    alpha: clamp(rgba.a, 0, 255) / 255,
  };
  return toLab(input);
}

export function labToRgba(lab: LAB): RGBA {
  const labWithMode = { ...lab, mode: 'lab' as const };
  const rgb = toRgb(labWithMode);
  if (isNil(rgb)) {
    return { r: 0, g: 0, b: 0, a: 255 };
  }
  const a = isNil(rgb.alpha) ? 1 : rgb.alpha;
  return {
    r: Math.round(clamp(rgb.r, 0, 1) * 255),
    g: Math.round(clamp(rgb.g, 0, 1) * 255),
    b: Math.round(clamp(rgb.b, 0, 1) * 255),
    a: Math.round(clamp(a, 0, 1) * 255),
  };
}

export function formatLab(lab: LAB): string {
  return culoriFormatCss(lab as unknown as Parameters<typeof culoriFormatCss>[0]);
}


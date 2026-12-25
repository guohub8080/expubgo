/**
 * ExPub WebUI 纯色值解析与色彩空间转换工具（零 React 依赖）：
 * - 支持 #RGB、#RRGGBB、rgb(r,g,b) 解析与归一化；
 * - 提供无损 HEX <-> RGB <-> HSV (h: 0..360, s: 0..100, v: 0..100) 互转，供 ColorCanvas 与 ColorPicker 共用。
 */
import { isNotNil } from "es-toolkit/predicate";

export interface HsvColor {
  h: number;
  s: number;
  v: number;
}

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const HEX6_RE = /^#[0-9a-fA-F]{6}$/;
const HEX3_RE = /^#[0-9a-fA-F]{3}$/;
const RGB_RE = /^rgba?\(\s*(\d{1,3})\s*[,，\s]\s*(\d{1,3})\s*[,，\s]\s*(\d{1,3})/i;

/** 解析用户输入的 #RGB / #RRGGBB / rgb(r,g,b) 为标准 #rrggbb */
export function parseColorInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;

  const withHash = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  if (HEX6_RE.test(withHash)) return withHash.toLowerCase();
  if (HEX3_RE.test(withHash)) {
    const [, r, g, b] = withHash;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }

  const rgb = RGB_RE.exec(trimmed);
  if (isNotNil(rgb)) {
    const ch = (n: string) =>
      Math.max(0, Math.min(255, Number.parseInt(n, 10)))
        .toString(16)
        .padStart(2, "0");
    return `#${ch(rgb[1])}${ch(rgb[2])}${ch(rgb[3])}`;
  }

  return null;
}

/** 将输入归一化为合法 #rrggbb（无效则回退 fallback） */
export function normalizeHexColor(raw: string, fallback = "#334155"): string {
  const parsed = parseColorInput(raw);
  return isNotNil(parsed) ? parsed : fallback;
}

/** #rrggbb → RGB (0..255) */
export function hexToRgb(hex: string): RgbColor {
  const safe = normalizeHexColor(hex, "#000000");
  return {
    r: Number.parseInt(safe.slice(1, 3), 16),
    g: Number.parseInt(safe.slice(3, 5), 16),
    b: Number.parseInt(safe.slice(5, 7), 16),
  };
}

/** RGB (0..255) → #rrggbb */
export function rgbToHex(r: number, g: number, b: number): string {
  const ch = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}

/** #rrggbb → HSV (h: 0..360, s: 0..100, v: 0..100) */
export function hexToHsv(hex: string): HsvColor {
  const safe = normalizeHexColor(hex, "#000000");
  const r = Number.parseInt(safe.slice(1, 3), 16) / 255;
  const g = Number.parseInt(safe.slice(3, 5), 16) / 255;
  const b = Number.parseInt(safe.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta > 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : (delta / max) * 100;
  const v = max * 100;
  return { h, s, v };
}

/** HSV (h: 0..360, s: 0..100, v: 0..100) → #rrggbb */
export function hsvToHex({ h, s, v }: HsvColor): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const vv = Math.max(0, Math.min(100, v)) / 100;

  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hh < 60) {
    r1 = c;
    g1 = x;
  } else if (hh < 120) {
    r1 = x;
    g1 = c;
  } else if (hh < 180) {
    g1 = c;
    b1 = x;
  } else if (hh < 240) {
    g1 = x;
    b1 = c;
  } else if (hh < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  const toByte = (n: number) =>
    Math.max(0, Math.min(255, Math.round((n + m) * 255)))
      .toString(16)
      .padStart(2, "0");
  return `#${toByte(r1)}${toByte(g1)}${toByte(b1)}`;
}

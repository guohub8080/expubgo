/** @jsxImportSource react */
import React, { useState, useEffect, useRef, useMemo, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { Copy, FileCode, Check, X, RefreshCw, RotateCcw, Pause, Play, Type, Text, Scan, Shapes, ChevronDown, ChevronRight, HelpCircle, Loader2, Send, PlugZap, Crop, Image as ImageIcon, ArrowUpLeft, ArrowDownRight, Images } from 'lucide-react';
import { IoLogoGithub } from 'react-icons/io5';
import { Button } from '@shadcn/components/ui/button.tsx';
import { ButtonGroup, ButtonGroupItem, ButtonTable, ButtonTableRow } from '@shadcn/components/ui/button-group.tsx';
import { Slider } from '@shadcn/components/ui/slider.tsx';
import { Label } from '@shadcn/components/ui/label.tsx';
import { Switch } from '@shadcn/components/ui/switch.tsx';
import { Input } from '@shadcn/components/ui/input.tsx';
import { Badge } from '@shadcn/components/ui/badge.tsx';
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@shadcn/components/ui/dialog.tsx';
import { HexColorPicker } from 'react-colorful';
import toast from 'react-hot-toast';
import { isNotNil, isNil } from 'es-toolkit/predicate';
import { defaultTo } from 'es-toolkit/compat';
import { cn } from '@shadcn/lib/utils.ts';
import { useArticleViewerStore, ARTICLE_VIEWER_LAYOUT } from '@apps/ArticleViewer/store/useArticleViewerStore';
import { getArticleByView } from '@dev/articles/articlesLoader';
import { useNetworkSources } from '@dev/articles/networkSources';
import { xrayStore } from '@guohub8080/expub-tool/xray';
import { createExPubSvgClock, sendExPubSvgClock, sendExPubTouchBridge, requestExPubHtml, probeExPubExtension, sendExPubInject, subscribeExPubReports, PROTOCOL_VERSION } from '@guohub8080/expub-tool/protocol';
import { setXrayPanelHost } from '../XRayLayoutLayer';
import { platformLabel, PLATFORM_DEFAULT } from '@apps/ArticleViewer/platforms';
import { RadioGroup, RadioGroupItem } from '@shadcn/components/ui/radio-group.tsx';
import PanelTabBar from './PanelTabBar';
import PanelCard from './PanelCard';
import { NumberField, NumberFieldGroup, NumberFieldDecrement, NumberFieldIncrement, NumberFieldInput } from '@shadcn/components/ui/number-field.tsx';

/**
 * 右栏：操作功能组件
 * 专业的 UI/UX 设计，遵循现代设计原则
 */

// RGB 转 Hex 辅助函数
const rgbToHex = (rgb: string): string => {
  const match = rgb.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (!match) return '#787878';
  const [, r, g, b] = match;
  return '#' + [r, g, b].map(x => {
    const hex = parseInt(x).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
};

/** 帮助弹窗里的键盘键帽样式 */
const KBD = 'rounded border border-border bg-muted px-1 py-px font-mono text-[10px] text-muted-foreground';

// 判断颜色是否为浅色（用于决定使用黑色还是白色圆点）
const isLightColor = (color: string): boolean => {
  // 处理 rgb() 格式
  const rgbMatch = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (rgbMatch) {
    const [, r, g, b] = rgbMatch;
    const brightness = (parseInt(r) * 299 + parseInt(g) * 587 + parseInt(b) * 114) / 1000;
    return brightness > 128;
  }

  // 处理 hex 格式
  const hexMatch = color.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (hexMatch) {
    const [, r, g, b] = hexMatch;
    const brightness = (parseInt(r, 16) * 299 + parseInt(g, 16) * 587 + parseInt(b, 16) * 114) / 1000;
    return brightness > 128;
  }

  // 默认返回 false（使用白色圆点）
  return false;
};

// 预设画布颜色
const CANVAS_PRESET_COLORS = [
  { value: 'transparent', label: '透明', display: '#ffffff' },
  { value: '#ffffff', label: '白色', display: '#ffffff' },
  { value: '#f8fafc', label: '浅灰', display: '#f8fafc' },
  { value: '#e2e8f0', label: '灰色', display: '#e2e8f0' },
  { value: '#94a3b8', label: '中灰', display: '#94a3b8' },
  { value: '#475569', label: '深灰', display: '#475569' },
  { value: '#1e293b', label: '暗灰', display: '#1e293b' },
  { value: '#000000', label: '黑色', display: '#000000' },
  { value: '#ef4444', label: '红色', display: '#ef4444' },
  { value: '#22c55e', label: '绿色', display: '#22c55e' },
  { value: '#3b82f6', label: '蓝色', display: '#3b82f6' },
] as const;

/** SectionHead 徽章取值：透明显示「无」，其余颜色大写 */
const colorBadgeValue = (color: string) => (color.toLowerCase() === 'transparent' ? '—' : color.toUpperCase());

// 预设边框颜色
const BORDER_PRESET_COLORS = [
  { value: 'transparent', label: '透明', display: '#ffffff' },
  { value: '#ffffff', label: '白色', display: '#ffffff' },
  { value: '#000000', label: '黑色', display: '#000000' },
  { value: '#ef4444', label: '红色', display: '#ef4444' },
  { value: '#3b82f6', label: '蓝色', display: '#3b82f6' },
] as const;

/** 预览选项可折叠区块头：整行即折叠触发区（含标题/结果值/箭头），折叠后仅保留本行。
 *  valueClassName 可覆盖结果徽章配色（如封面区改动的橙色警示态） */
function SectionHead({ title, value, collapsed, onToggle, valueClassName, icon }: { title: string; value: string | number; collapsed: boolean; onToggle: () => void; valueClassName?: string; icon?: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={collapsed ? `展开${title}` : `折叠${title}`}
      className="flex w-full cursor-pointer select-none items-center justify-between"
    >
      <Label className="text-sm font-medium flex items-center gap-1.5">{icon}{title}</Label>
      <div className="flex items-center gap-1">
        <Badge className={cn('text-xs bg-primary text-primary-foreground', valueClassName)} style={{ fontFamily: 'var(--guohub-code-font-family)' }}>
          {value}
        </Badge>
        {collapsed
          ? <ChevronRight className="size-4 text-muted-foreground" />
          : <ChevronDown className="size-4 text-muted-foreground" />}
      </div>
    </button>
  );
}

/** 微信封面裁剪框：归一化 [x1, y1, x2, y2]，0–1 相对原图——同微信 picCrop_235_1 / picCrop_1_1
 *  官方语义（将来「发送至插件」mp_editor_change_cover 可原样直通）；坐标缺失 = 默认居中裁剪 */
type CoverCropTuple = readonly [number, number, number, number]

/** 封面比例键：与微信 picCrop_<key> 下划线键名一一对应，后续加 16_9 / 3_4 比例只需添字面量 */
type CoverRatioKey = 'picCrop_235_1' | 'picCrop_1_1'

/** 官方默认居中裁剪：图比目标比例宽 → 高度占满、宽取 aspect/imgAR 居中；反之宽度占满 */
function coverCenterCrop(aspect: number, imgAR: number): CoverCropTuple {
  if (imgAR >= aspect) {
    const w = aspect / imgAR;
    return [(1 - w) / 2, 0, (1 + w) / 2, 1];
  }
  const h = imgAR / aspect;
  return [0, (1 - h) / 2, 1, (1 + h) / 2];
}

/** 组合封面图宽高比：主图(2.35:1)与次图(1:1)横向合并共用高度 → 2.35 + 1 = 3.35 */
const COVER_COMBINED_AR = 2.35 + 1;

/** 默认裁法：组合图（AR≈3.35）主图裁最左段、次图裁最右段（宽度比 2.35 : 1）；其余按官方居中 */
function coverDefaultCrop(aspect: number, imgAR: number): CoverCropTuple {
  if (Math.abs(imgAR - COVER_COMBINED_AR) < 0.03) {
    const mainFrac = 2.35 / COVER_COMBINED_AR;
    // 主图 aspect=2.35 取左段 [0, mainFrac]；次图 aspect=1 取右段 [mainFrac, 1]
    return aspect === 2.35 ? [0, 0, mainFrac, 1] : [mainFrac, 0, 1, 1];
  }
  return coverCenterCrop(aspect, imgAR);
}

/** 微信图床地址校验：只认 mmbiz.qpic.cn 域名，协议可省略（http/https/无协议皆可） */
function isWechatImgUrl(u: string): boolean {
  return tryWechatImgUrl(u) !== null;
}

/** 归一为浏览器可用的绝对地址（无协议补 https:、协议相对补 https:）；非微信图床返回 null */
function tryWechatImgUrl(u: string): string | null {
  const raw = u.trim();
  if (raw === '') return null;
  const withScheme = raw.startsWith('//')
    ? `https:${raw}`
    : /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withScheme).hostname === 'mmbiz.qpic.cn' ? new URL(withScheme).toString() : null;
  } catch {
    return null;
  }
}

/** 消费用途的微信图地址（img src / 背景图 / 复制导出）：已通过校验时把协议补全 */
function normalizeWechatImgUrl(u: string): string {
  return tryWechatImgUrl(u) ?? u;
}

/** 预览渲染（与微信像素级一致的官方公式）：容器即目标比例框，原图作 CSS 背景铺放；
 *  wFrac/hFrac 先钳回 (0,1]——任何陈旧/异常坐标都不允许在容器里留缝 */
function coverPreviewStyle(url: string, crop: CoverCropTuple): React.CSSProperties {
  const wFrac = Math.min(Math.max(crop[2] - crop[0], 0.05), 1);
  const hFrac = Math.min(Math.max(crop[3] - crop[1], 0.05), 1);
  const px = wFrac >= 1 ? 0 : crop[0] / (1 - wFrac);
  const py = hFrac >= 1 ? 0 : crop[1] / (1 - hFrac);
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: `${100 / wFrac}% ${100 / hFrac}%`,
    backgroundPosition: `${px * 100}% ${py * 100}%`,
  };
}



/** 8 手柄（四角四边）及其指针样式——居中外挂于取景框缘 */
const COVER_CROP_HANDLES = [
  { mode: 'nw', style: { left: -5, top: -5, cursor: 'nwse-resize' } },
  { mode: 'n', style: { left: '50%', top: -5, transform: 'translateX(-50%)', cursor: 'ns-resize' } },
  { mode: 'ne', style: { right: -5, top: -5, cursor: 'nesw-resize' } },
  { mode: 'e', style: { right: -5, top: '50%', transform: 'translateY(-50%)', cursor: 'ew-resize' } },
  { mode: 'se', style: { right: -5, bottom: -5, cursor: 'nwse-resize' } },
  { mode: 's', style: { left: '50%', bottom: -5, transform: 'translateX(-50%)', cursor: 'ns-resize' } },
  { mode: 'sw', style: { left: -5, bottom: -5, cursor: 'nesw-resize' } },
  { mode: 'w', style: { left: -5, top: '50%', transform: 'translateY(-50%)', cursor: 'ew-resize' } },
] as const

/** 裁剪窗格比例：两个窗格统一为微信封面 2.35:1，原图 contain 居中不拉伸 */
const COVER_PANE_AR = 2.35

/** 封面裁剪编辑器（通用裁图规范）：窗格固定 2.35:1，原图 contain 居中（绝不拉伸，占位态同比例防突变），
 *  取景框按目标比例（主图 2.35:1 / 次图 1:1）叠在图上——8 手柄调整、框内拖动移动、框外暗色遮罩；
 *  四个归一化坐标格可手改（改宽格→高随动锚 y1，改高格→宽随动锚 x1）；
 *  归一化体系下恒有 (x2-x1)/(y2-y1) = 目标比例/图片宽高比；crop 为 null（未改过）= 官方默认居中 */
function CoverCropEditor({ label, description, aspect, url, crop, onChange, onImgStatus }: {
  label: string;
  description?: string;
  aspect: number;
  url: string;
  crop: CoverCropTuple | null;
  onChange: (c: CoverCropTuple) => void;
  onImgStatus?: (ok: boolean, w?: number, h?: number) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [imgAR, setImgAR] = useState(0); // 原图宽高比（w/h）
  const [imgError, setImgError] = useState(false);
  const [cellFocus, setCellFocus] = useState<number | null>(null);
  const [cellDraft, setCellDraft] = useState<string | null>(null);
  const gesture = useRef<{ mode: string; cx: number; cy: number; orig: CoverCropTuple } | null>(null);

  // 换地址即重试：错误态只对当前 url 生效
  useEffect(() => { setImgError(false); }, [url]);
  // 显示/手势基准：用户改过用显式坐标，否则现算默认裁法（普通图官方居中；组合图左/右段）
  const effective: CoverCropTuple = isNotNil(crop) ? crop : (imgAR > 0 ? coverDefaultCrop(aspect, imgAR) : [0, 0, 0, 0]);

  // 原图在 2.35 窗格内的 contain 盒（窗格百分比，居中）——取景框与手势增量的换算基准
  const imgW = imgAR >= COVER_PANE_AR ? 100 : (imgAR / COVER_PANE_AR) * 100;
  const imgH = imgAR >= COVER_PANE_AR ? (COVER_PANE_AR / imgAR) * 100 : 100;
  const imgX = (100 - imgW) / 2;
  const imgY = (100 - imgH) / 2;

  /** 收敛到合法：保持目标比例、最小 5%、不越界；坐标舍入 6 位小数（微信样例精度）。
   *  drive：'w' 宽驱动（高随动锚 y1，改宽格），'h' 高驱动（宽随动锚 x1，改高格） */
  const normalize = (c: CoverCropTuple, drive: 'w' | 'h' = 'w'): CoverCropTuple => {
    let w = Math.min(Math.max(0.05, c[2] - c[0]), Math.min(1, aspect / imgAR));
    let h = (w * imgAR) / aspect;
    if (drive === 'h') {
      h = Math.min(Math.max(0.05, c[3] - c[1]), Math.min(1, imgAR / aspect));
      w = (h * aspect) / imgAR;
    }
    const x = Math.min(Math.max(0, c[0]), 1 - w);
    const y = Math.min(Math.max(0, c[1]), 1 - h);
    const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
    return [r6(x), r6(y), r6(x + w), r6(y + h)];
  };

  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth === 0 || img.naturalHeight === 0) return;
    setImgError(false);
    const ar = img.naturalWidth / img.naturalHeight;
    setImgAR(ar);
    // 组合封面图（AR≈3.35）：左/右段裁法落成显式坐标——官方居中默认对组合图是错的，
    // 且导出 JSON 需携带（缺失 = 插件侧会按官方居中裁）
    if (isNil(crop) && Math.abs(ar - COVER_COMBINED_AR) < 0.03) {
      onChange(coverDefaultCrop(aspect, ar));
    }
    onImgStatus?.(true, img.naturalWidth, img.naturalHeight);
  };

  /** 手动改一格坐标：宽格宽驱动、高格高驱动；非法输入静默忽略 */
  const commitCell = (i: number, raw: string) => {
    if (imgAR === 0) return;
    const v = Number(raw);
    if (Number.isNaN(v)) return;
    const c = [...effective] as [number, number, number, number];
    c[i] = Math.min(Math.max(0, v), 1);
    onChange(normalize(c, i === 1 || i === 3 ? 'h' : 'w'));
  };

  const beginGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const handle = (e.target as HTMLElement).closest('[data-handle]');
    if (isNil(handle)) return;
    gesture.current = {
      mode: handle.getAttribute('data-handle') ?? 'move',
      cx: e.clientX, cy: e.clientY, orig: effective,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const moveGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (isNil(g) || isNil(wrapRef.current) || imgAR === 0) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const dx = (e.clientX - g.cx) / rect.width / (imgW / 100); // 窗格位移换算到图内归一化
    const dy = (e.clientY - g.cy) / rect.height / (imgH / 100);
    const { mode, orig } = g;
    const [ox1, oy1, ox2, oy2] = orig;
    const ow = ox2 - ox1, oh = oy2 - oy1;
    if (mode === 'move') {
      onChange(normalize([ox1 + dx, oy1 + dy, ox2 + dx, oy2 + dy]));
      return;
    }
    const hasE = mode.includes('e'), hasW = mode.includes('w');
    const hasN = mode.includes('n'), hasS = mode.includes('s');
    let x = ox1, y = oy1, w = ow, h = oh;
    if (hasE || hasW) {
      // 横向驱动：宽变→高按比例随动；对侧边/角锚定
      w = hasE ? ow + dx : ow - dx;
      h = (w * imgAR) / aspect;
      if (hasW) x = ox2 - w;
      if (hasN) y = oy2 - h;
      else if (!hasS) y = oy1 + (oh - h) / 2;
      onChange(normalize([x, y, x + w, y + h]));
    } else {
      // 纵向驱动（纯 n/s）：高变→宽随动，水平居中
      h = hasS ? oh + dy : oh - dy;
      w = (h * aspect) / imgAR;
      if (hasN) y = oy2 - h;
      x = ox1 + (ow - w) / 2;
      onChange(normalize([x, y, x + w, y + h], 'h'));
    }
  };
  const endGesture = () => { gesture.current = null; };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Crop className="size-4" />
          </span>
          <div className="leading-tight">
            <p className="text-xs font-semibold">{label}</p>
            {isNotNil(description) && <p className="text-[11px] text-muted-foreground">{description}</p>}
          </div>
        </div>
        <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground" style={{ fontFamily: 'var(--guohub-code-font-family)' }}>
          {aspect} : 1
        </span>
      </div>
      {url === '' ? (
        <div
          className="flex w-full flex-col items-center justify-center gap-1.5 rounded-md border border-dashed bg-muted/40 text-muted-foreground"
          style={{ aspectRatio: `${COVER_PANE_AR} / 1` }}
        >
          <ImageIcon className="size-5 opacity-60" />
          <span className="text-xs">待输入图片地址</span>
        </div>
      ) : (
      <div
        className="relative w-full touch-none select-none"
        onPointerDown={beginGesture}
        onPointerMove={moveGesture}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
      >
        <div
          ref={wrapRef}
          className="relative w-full overflow-hidden rounded-md border bg-muted/40"
          style={{ aspectRatio: `${COVER_PANE_AR} / 1` }}
        >
          {imgError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
              <ImageIcon className="size-6 text-destructive/70" />
              <span className="text-xs">图片加载失败</span>
              <span className="text-[11px] opacity-80">请检查地址是否为可访问的微信图直链</span>
            </div>
          ) : (
            <>
              <img
                src={url}
                alt="封面裁剪"
                draggable={false}
                className="pointer-events-none absolute"
                style={{
                  left: `${imgX}%`, top: `${imgY}%`,
                  width: `${imgW}%`, height: `${imgH}%`,
                }}
                onLoad={onImageLoad}
                onError={() => { setImgError(true); onImgStatus?.(false); }}
              />
              {imgAR === 0 && (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
                  图片加载中…
                </div>
              )}
            </>
          )}
          {imgAR > 0 && (
            <div
              data-handle="move"
              className="absolute cursor-move"
              style={{
                left: `${imgX + effective[0] * imgW}%`, top: `${imgY + effective[1] * imgH}%`,
                width: `${(effective[2] - effective[0]) * imgW}%`, height: `${(effective[3] - effective[1]) * imgH}%`,
                boxShadow: '0 0 0 9999px rgba(0,0,0,0.7)',
              }}
            />
          )}
        </div>
        {/* 手柄层：窗格之上的独立图层（不受 overflow/圆角裁切）——inset 对齐窗格 padding box，
            与取景框同坐标系，圆心精确落在框缘/框角 */}
        {imgAR > 0 && (
          <div className="pointer-events-none absolute inset-[1px]">
            <div
              className="absolute"
              style={{
                left: `${imgX + effective[0] * imgW}%`, top: `${imgY + effective[1] * imgH}%`,
                width: `${(effective[2] - effective[0]) * imgW}%`, height: `${(effective[3] - effective[1]) * imgH}%`,
              }}
            >
              {COVER_CROP_HANDLES.map(h => (
                <span
                  key={h.mode}
                  data-handle={h.mode}
                  className="pointer-events-auto absolute size-2.5 rounded-full bg-white ring-[2.5px] ring-primary"
                  style={h.style}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      )}
      {/* 归一化坐标（微信 picCrop 原样值，可直接手改）：左上 (X1, Y1) / 右下 (X2, Y2) 两组，中间断开 */}
      <div className="mt-4 flex gap-4">
        {[0, 1].map(gi => (
          <div key={gi} className="min-w-0 flex-1">
            <div className="flex h-8 items-stretch overflow-hidden rounded-md border border-input bg-background shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30">
              {(gi === 0 ? (['x1', 'y1'] as const) : (['x2', 'y2'] as const)).map((cellLab, k) => {
                const i = gi * 2 + k;
                return (
                  <input
                    key={cellLab}
                    type="text"
                    inputMode="decimal"
                    disabled={imgAR === 0}
                    value={cellFocus === i ? (cellDraft ?? '') : String(Number(effective[i].toFixed(4)))}
                    onFocus={() => { setCellFocus(i); setCellDraft(String(Number(effective[i].toFixed(4)))); }}
                    onChange={(e) => setCellDraft(e.target.value)}
                    onBlur={() => {
                      if (isNotNil(cellDraft) && cellDraft.trim() !== '') commitCell(i, cellDraft.trim());
                      setCellFocus(null);
                      setCellDraft(null);
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                    className="h-full w-full min-w-0 flex-1 bg-transparent text-center text-xs outline-none focus-visible:bg-accent/50 disabled:opacity-50 not-first:border-l not-first:border-border"
                    style={{ fontFamily: 'var(--guohub-code-font-family)' }}
                  />
                );
              })}
            </div>
            <div className="mt-1 flex items-center justify-center gap-1 text-[11px] text-foreground/70">
              {gi === 0 ? <ArrowUpLeft className="size-3" /> : <ArrowDownRight className="size-3" />}
              <span style={{ fontFamily: 'var(--guohub-code-font-family)' }}>{gi === 0 ? '左上 (X1, Y1)' : '右下 (X2, Y2)'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** XRay 颜色区块（位置框/选中）：SectionHead 折叠 + 预设色板 + 自定义取色 */
const XRAY_COLOR_PRESETS = [
  { value: '#1976D2', label: '蓝' },
  { value: '#7C3AED', label: '紫' },
  { value: '#DC2626', label: '红' },
  { value: '#059669', label: '绿' },
  { value: '#D97706', label: '橙' },
  { value: '#DB2777', label: '粉' },
  { value: '#111827', label: '黑' },
  { value: '#F59E0B', label: '黄' },
] as const;

function XRayColorSection({ title, collapsed, onToggle, color, onChange, opacity, onOpacityChange }: { title: string; collapsed: boolean; onToggle: () => void; color: string; onChange: (c: string) => void; opacity?: number; onOpacityChange?: (v: number) => void }) {
  const isPreset = XRAY_COLOR_PRESETS.some(c => c.value === color);
  return (
    <div className="space-y-4">
      <SectionHead title={title} value={color.toUpperCase()} collapsed={collapsed} onToggle={onToggle} />
      {collapsed !== true && (
        <div className="grid grid-cols-9 gap-1.5">
          {XRAY_COLOR_PRESETS.map(c => (
            <button
              key={c.value}
              type="button"
              onClick={() => onChange(c.value)}
              title={c.label}
              className={`relative aspect-square w-full cursor-pointer rounded-md transition-all duration-200 hover:scale-105
                after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                ${color.toUpperCase() === c.value ? 'after:opacity-100' : 'after:opacity-0'}`}
              style={{ backgroundColor: c.value }}
            />
          ))}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                title="自定义颜色"
                className={`relative aspect-square w-full cursor-pointer overflow-visible rounded-md border-2 border-dashed transition-all duration-200 hover:scale-105
                  after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                  after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                  ${!isPreset ? 'after:opacity-100 border-primary/60' : 'after:opacity-0 border-muted-foreground/40 hover:border-primary/60'}`}
                style={{ backgroundColor: isPreset ? 'transparent' : color }}
              >
                {isPreset ? (
                  <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5 p-1">
                    <div className="rounded-sm" style={{ backgroundColor: '#ef4444' }} />
                    <div className="rounded-sm" style={{ backgroundColor: '#22c55e' }} />
                    <div className="rounded-sm" style={{ backgroundColor: '#3b82f6' }} />
                    <div className="rounded-sm" style={{ backgroundColor: '#f59e0b' }} />
                  </div>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="size-2 rounded-full" style={{ backgroundColor: isLightColor(color) ? '#000000' : '#ffffff' }} />
                  </div>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-6" align="center" sideOffset={10}>
              <div className="flex flex-col items-center space-y-3">
                <HexColorPicker color={color} onChange={c => onChange(c.toUpperCase())} style={{ width: '240px', height: '180px' }} />
                <div className="flex items-center gap-2" style={{ width: '240px' }}>
                  <div className="h-10 w-10 rounded border-2 border-border flex-shrink-0" style={{ backgroundColor: color }} />
                  <Input
                    type="text"
                    value={color.toUpperCase()}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value.toUpperCase())}
                    className="text-sm flex-1"
                    style={{ fontFamily: 'var(--guohub-code-font-family)' }}
                    placeholder="#1976D2"
                  />
                </div>
              </div>
            </PopoverContent>
          </Popover>
          {isNotNil(opacity) && isNotNil(onOpacityChange) && (
            <div className="col-span-9 flex items-center gap-3 pt-1">
              <span className="shrink-0 text-xs text-muted-foreground select-none">不透明度</span>
              <Slider
                value={[opacity]}
                onValueChange={(v: number[]) => onOpacityChange(v[0])}
                min={0}
                max={100}
                step={5}
                className="flex-1"
              />
              <span className="w-9 shrink-0 text-right text-xs text-muted-foreground" style={{ fontFamily: 'var(--guohub-code-font-family)' }}>{opacity}%</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function ActionPanel() {
  const {
    previewWidth,
    setPreviewWidth,
    previewMaxAvailableWidth,
    previewPadding,
    setPreviewPadding,
    showPreviewBorder,
    toggleShowPreviewBorder,
    previewBorderColor,
    setPreviewBorderColor,
    previewBackgroundColor,
    setPreviewBackgroundColor,
    previewContentRef,
    setMobileActionPanel,
    mobileShowActionPanel,
    svgMouseBridge,
    setSvgMouseBridge,
    svgTimeFreeze,
    svgXRay,
    imgPopSim,
    setSvgTimeFreeze,
    setImgPopSim,
    setSvgXRay,
    panelSectionCollapsed,
    actionPanelTab,
    setActionPanelTab,
    platform,
    setPlatform,
    togglePanelSection,
    xrayFrameColor,
    setXrayFrameColor,
    xraySelectedColor,
    setXraySelectedColor,
    xrayFillColor,
    setXrayFillColor,
    xrayFillOpacity,
    setXrayFillOpacity,
    refreshPreview,
    setPreviewScrollRestore,
    rememberScroll,
    setRememberScroll,
    rememberedScrollPos,
    setRememberedScrollPos
  } = useArticleViewerStore();

  // 当前文章的 SVG 交互标记（从 hash 解析 /view/:publisher/:id → 文章数据；
  // 嵌套路由下 useParams 拿不到子路由段，网络源/普通文章为 false）
  const location = useLocation();
  const publisherId = location.pathname.split('/')[2] ?? '';
  const articleId = location.pathname.split('/')[3] ?? '';
  const article = articleId ? getArticleByView(publisherId, articleId) : undefined;
  const isSvgArticle = article?.isSvgArticle === true;

  // XRay 通道订阅：文章没有 useXRay 绑定时，XRay 区只剩空状态红字提示
  //（三个颜色折叠区跟随隐藏——没有可调对象，颜色配置无意义）
  useSyncExternalStore(xrayStore.subscribeEntries, xrayStore.getEntriesVersion)
  const hasXrayEntries = xrayStore.getEntries().length > 0

  // SVG 交互：鼠标事件桥（桌面 mousedown/up → touchstart/end，本页 DOM 版——网络文章的桥在源页）
  // 配对语义（同真实触摸）：touchstart 记录目标，touchend 派发给同一目标；
  // 按下不在预览区内则整轮忽略——杜绝「按在面板、抬在文章」凭空产生的孤儿 touchend。
  // 派发到命中节点本身（= 热区 rect/音频卡等 pointer-events:painted 元素），
  // 事件沿祖先冒泡触发各动画事件基——派发到背景节点会导致背景组动前景组不动（AGENTS 教训）。
  // 点击零点（「冻结时间」的基准）由下方时钟引擎在 document 级 touchend 自动记录——
  // 桥接合成的 touchend 同样冒泡，天然被引擎捕获。
  const bridgePressRef = useRef<{ target: Element; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!isSvgArticle || !svgMouseBridge) return;
    const makeTouch = (type: 'touchstart' | 'touchend', target: Element, x: number, y: number) => {
      let ev: Event;
      try {
        const touch = new Touch({ identifier: 1, target: target as EventTarget, clientX: x, clientY: y });
        ev = new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: [touch], targetTouches: [touch], changedTouches: [touch] });
      } catch {
        ev = new TouchEvent(type, { bubbles: true, cancelable: true, composed: true }); // 无 Touch 构造器的浏览器
      }
      target.dispatchEvent(ev);
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      bridgePressRef.current = null;
      if ((e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities?.firesTouchEvents) return; // 触摸屏合成的 mouse 事件不再回桥
      const target = e.target as Element | null;
      if (!target || !previewContentRef.current?.contains(target)) return;
      bridgePressRef.current = { target, x: e.clientX, y: e.clientY };
      makeTouch('touchstart', target, e.clientX, e.clientY);
    };
    const onUp = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const press = bridgePressRef.current;
      bridgePressRef.current = null;
      if (!press) return; // 无配对 touchstart 的抬起（按在面板外等）不派发
      makeTouch('touchend', press.target, press.x, press.y);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('mouseup', onUp);
    };
  }, [isSvgArticle, svgMouseBridge, previewContentRef]);

  // 本地时钟引擎（协议）：集体定格/续播 + touchend 点击零点自动记录。getRoot 限定
  // 预览容器——面板自身图标的 svg 不连坐
  const localClock = useMemo(() => createExPubSvgClock({ getRoot: () => previewContentRef.current }), [previewContentRef]);

  // 组件卸载释放引擎的 document 级 touchend 监听（重挂载/切文章不累积监听）
  useEffect(() => () => localClock.dispose(), [localClock]);

  // 网络文章的时钟/触摸桥命令（协议：svg-clock / touch-bridge）——跨源 iframe 摸不到，
  // 经协议交源页执行。sendExPubSvgClock 往返直接带回 applied 条数（不再盲发假成功）
  const isNetworkArticle = article?._network !== undefined;
  const networkClockFreeze = async (sec: number) => {
    const iframe = previewContentRef.current?.querySelector('iframe');
    if (!iframe?.contentWindow) return;
    const ack = await sendExPubSvgClock(iframe.contentWindow, { action: 'freeze', sec });
    if (ack === null) toast('旧源不支持冻结（协议未应答）');
    else toast.success(ack.applied > 0 ? `已冻结 ${ack.applied} 条 SVG 时间线` : '文中无 SVG 时间线');
  };
  const networkClockResume = async () => {
    const iframe = previewContentRef.current?.querySelector('iframe');
    if (!iframe?.contentWindow) return;
    await sendExPubSvgClock(iframe.contentWindow, { action: 'unfreeze' });
  };
  // 桥开关变化同步给源页（宽屏鼠标语义选择：click 原生 / 合成 touch）。
  // iframe 源页可能在本次 effect 之后才挂载/重载：监听 load + 观察容器里的 iframe
  // 替换，挂载后再发一次；ack 超时（旧源不支持）只提示一次，避免开关看着生效实际没桥。
  useEffect(() => {
    if (!isNetworkArticle || !isSvgArticle) return;
    const container = previewContentRef.current;
    if (!container) return;
    let cancelled = false;
    let current: HTMLIFrameElement | null = null;
    let attemptSeq = 0;
    let warned = false;
    const sync = async () => {
      if (cancelled || !current?.contentWindow) return;
      const mine = ++attemptSeq;
      const ack = await sendExPubTouchBridge(current.contentWindow, { enabled: svgMouseBridge });
      if (cancelled || mine !== attemptSeq) return;
      if (ack === null && svgMouseBridge && !warned) {
        warned = true;
        toast.error('源页未响应触摸桥设置（旧源可能不支持）');
      }
    };
    const attach = () => {
      const next = container.querySelector('iframe');
      if (next === current) return;
      current?.removeEventListener('load', sync);
      current = next;
      current?.addEventListener('load', sync);
      void sync();
    };
    attach();
    const observer = new MutationObserver(attach);
    observer.observe(container, { childList: true, subtree: true });
    return () => {
      cancelled = true;
      observer.disconnect();
      current?.removeEventListener('load', sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svgMouseBridge, isSvgArticle, article?.id]);

  // 判断是否在移动端抽屉中（< 1024px 且抽屉打开）
  const [isMobileDrawer, setIsMobileDrawer] = useState(false);
  // SVG 冻结时间（点击后第 X 秒）
  const [freezeSec, setFreezeSec] = useState(30);
  // 图片弹出模拟：当前弹出的图片 src（null=关闭）
  const [imgPopSrc, setImgPopSrc] = useState<string | null>(null);
  // 已连接网络内容源（iframe 图片点击上报的 origin 白名单用）
  const networkSources = useNetworkSources();
  // 查看器底色与缩放模式
  const [imgPopBg, setImgPopBg] = useState<'black-trans' | 'white-trans' | 'black' | 'white' | 'gray'>('black-trans');
  const [imgPopFit, setImgPopFit] = useState<'full' | 'fit'>('fit');

  // 图片弹出模拟：点击预览区内真 <img> → 全屏查看器（模拟微信阅读端行为，任意文章可用）。
  // svg 背景图不是 img 标签，天然不触发——与微信一致；监听挂 document 存活于刷新重挂载。
  // 网络文章走跨域 iframe，click 事件出不来——源页经事件信封上报（onImgClick），
  // 此处收消息补弹；origin 只放行已连接内容源。
  useEffect(() => {
    if (!imgPopSim) return;
    const onClick = (e: MouseEvent) => {
      const root = previewContentRef.current;
      if (!root) return;
      const el = e.target as Element | null;
      if (!el || !root.contains(el)) return;
      const img = el.closest('img');
      if (!img || !root.contains(img)) return;
      e.preventDefault();
      const src = img.getAttribute('src');
      if (src) setImgPopSrc(src);
    };
    // 网络文章走跨域 iframe，click 事件出不来——源页经协议事件信封上报（onImgClick
    // 类型化解包），origin 只放行已连接内容源（trustedOrigins 按本源清单）
    const networkOrigins = networkSources.map((s) => {
      try { return new URL(s.url).origin } catch { return '' }
    }).filter(Boolean);
    const cancelReports = subscribeExPubReports({
      onImgClick: ({ src }) => {
        if (/^https?:\/\//.test(src)) setImgPopSrc(src);
      },
    }, { trustedOrigins: networkOrigins });
    document.addEventListener('click', onClick);
    return () => {
      cancelReports();
      document.removeEventListener('click', onClick);
    };
  }, [imgPopSim, previewContentRef, networkSources]);

  // Esc 关闭查看器
  useEffect(() => {
    if (!imgPopSrc) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setImgPopSrc(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [imgPopSrc]);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobileDrawer(window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // 复制成功状态
  const [copyRichTextSuccess, setCopyRichTextSuccess] = useState(false);
  const [copyTitleSuccess, setCopyTitleSuccess] = useState(false);
  const [copySubtitleSuccess, setCopySubtitleSuccess] = useState(false);
  const [copyCoverSuccess, setCopyCoverSuccess] = useState(false);
  const [copyHTMLSuccess, setCopyHTMLSuccess] = useState(false);
  // 复制中状态:网络文章的复制要先经 postMessage 中继向 iframe 要渲染 DOM(源页未就绪时挂起,
  // 最长 15s),这段等待里按钮转加载态,且两个复制按钮互斥——双击会发出两个中继请求
  const [copying, setCopying] = useState<'rich' | 'html' | null>(null);
  // 发送至 expub-wechat-plugin 中状态（postMessage 本身瞬时，网络文章取 HTML 要等 iframe 中继）
  const [sendToExPubWeChatPlugin, setSendToExPubWeChatPlugin] = useState(false);
  // 封面图折叠区（占位，功能待实现）——默认折叠只留区块头
  const [coverCollapsed, setCoverCollapsed] = useState(true);
  // 平台选择：选项=文章自声明（article.platforms），未声明则不出现本区块。
  // 当前选择命中声明就用它，否则回落声明首位（不隐式覆写持久化偏好）
  const availablePlatforms = article?.platforms ?? [];
  const activePlatform = availablePlatforms.includes(platform)
    ? platform
    : defaultTo(availablePlatforms[0], PLATFORM_DEFAULT);
  const [platformCollapsed, setPlatformCollapsed] = useState(true);
  // 封面图设置弹窗与图片地址：域名必须是微信图床（mmbiz.qpic.cn，不限协议），
  // 校验通过后预览才生效；裁剪点位 = 微信官方归一化模型（picCrop_235_1 / picCrop_1_1，
  // [x1,y1,x2,y2] 0–1 相对原图），键缺失 = 官方默认居中，可原样直通插件 mp_editor_change_cover
  const [showCoverSettings, setShowCoverSettings] = useState(false);
  // 初始值来自文章 meta 声明的 cover 属性（同 title/subtitle 的携带方式），会话内可改
  const [coverUrl, setCoverUrl] = useState(() => article?.cover?.url ?? '');
  const [coverCrops, setCoverCrops] = useState<Partial<Record<CoverRatioKey, CoverCropTuple>>>(() => article?.cover?.crops ?? {});
  // 切换文章时重播种：useState 初始化只跑一次，同路由参数变化不重挂载——上一篇文章的封面
  // 会残留成本篇的「前端调整」态（与新声明的 cover 比对不一致，发送时误报已改/错带旧封面）。
  // publisher 与网络文章同病同治（article 均由路由 id 经 articleMap 解析）；仅按 id 变化重播种，
  // 同 id 的 manifest 刷新不重置——不打断用户正在面板里做的调整
  useEffect(() => {
    setCoverUrl(article?.cover?.url ?? '');
    setCoverCrops(article?.cover?.crops ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article?.id]);
  const coverBigCrop = coverCrops['picCrop_235_1'];
  const coverSmallCrop = coverCrops['picCrop_1_1'];
  // 弹窗草稿：打开时从正式值播种，点「确认」才提交，取消/直接关闭即丢弃
  const [draftUrl, setDraftUrl] = useState('');
  const [draftCrops, setDraftCrops] = useState<Partial<Record<CoverRatioKey, CoverCropTuple>>>({});
  const draftBigCrop = draftCrops['picCrop_235_1'];
  const draftSmallCrop = draftCrops['picCrop_1_1'];
  /** 打开封面配置弹窗：草稿从正式值播种（确认才提交，取消/关闭即丢弃）——按钮与两个预览容器共用 */
  const openCoverSettings = () => {
    setDraftUrl(coverUrl);
    setDraftCrops({ ...coverCrops });
    setShowCoverSettings(true);
  };
  // 图片验证反馈：地址变更即转「验证中」，编辑器图加载回执后落到 ok（带原图尺寸）/error
  const [coverImgStatus, setCoverImgStatus] = useState<{ state: 'idle' | 'loading' | 'ok' | 'error'; w?: number; h?: number }>({ state: 'idle' });
  const coverUrlValid = isWechatImgUrl(coverUrl);
  const draftUrlValid = isWechatImgUrl(draftUrl);
  const draftUrlInvalid = draftUrl !== '' && !draftUrlValid;
  // 折叠区预览图加载失败标记（coverUrl 变更即重置）——失败时用占位图标，不显示裂图
  const [coverPreviewImgError, setCoverPreviewImgError] = useState(false);
  useEffect(() => { setCoverPreviewImgError(false); }, [coverUrl]);
  // 发送前封面提示（非阻塞）：未配置封面 / 配置与文章声明不一致（或文章未声明）→ toast 提醒，流程照常
  const coverMissing = !coverUrlValid;
  // 从本文图片选择：展开时扫描正文（本地容器；网络文章另扫 iframe HTML），
  // 微信图床图可选，非微信图床（本地/外链）置灰说明——封面必须已上传微信图床
  const [showArticleImages, setShowArticleImages] = useState(false);
  const [articleCoverImages, setArticleCoverImages] = useState<{ usable: string[]; blocked: string[] } | null>(null);
  const toggleArticleImages = async () => {
    const next = !showArticleImages;
    setShowArticleImages(next);
    if (!next) return;
    setArticleCoverImages(null);
    const raws = new Set<string>();
    const collect = (scope: ParentNode | null) => {
      if (isNil(scope)) return;
      scope.querySelectorAll('img, image').forEach(el => {
        const v = el.getAttribute('src') ?? el.getAttribute('href') ?? el.getAttribute('xlink:href');
        if (isNotNil(v) && v !== '') raws.add(v);
      });
      scope.querySelectorAll<HTMLElement>('[style*="background"]').forEach(el => {
        const m = /url\(["']?([^"')]+)["']?\)/.exec(el.getAttribute('style') ?? '');
        if (isNotNil(m) && isNotNil(m[1])) raws.add(m[1]);
      });
    };
    collect(previewContentRef.current);
    if (isNotNil(article?._network)) {
      try {
        const html = await requestIframeArticleHtml();
        if (isNotNil(html)) collect(new DOMParser().parseFromString(html, 'text/html'));
      } catch { /* iframe 未就绪则只用本地容器 */ }
    }
    const usable: string[] = [];
    const blocked: string[] = [];
    raws.forEach(raw => {
      const u = tryWechatImgUrl(raw);
      if (isNotNil(u)) usable.push(u);
      else blocked.push(raw);
    });
    setArticleCoverImages({ usable, blocked });
  };
  const coverMatchesArticle = (() => {
    if (coverMissing) return true;
    const declared = article?.cover;
    if (isNil(declared) || declared.url === '') return false;
    if (tryWechatImgUrl(declared.url) !== tryWechatImgUrl(coverUrl)) return false;
    const cropSame = (key: CoverRatioKey) => {
      const a = coverCrops[key];
      const b = declared.crops?.[key];
      if (isNil(a) && isNil(b)) return true;
      if (isNil(a) || isNil(b)) return false;
      return a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
    };
    return cropSame('picCrop_235_1') && cropSame('picCrop_1_1');
  })();

  /** 发送至插件：正文 HTML 与「复制富文本」同源（网络文章走 iframe 中继，本地走预览容器）；
   *  封面有效时随载荷携带——键名即 mp_editor_change_cover 的 picCrop 参数，插件侧原样消费 */
  const sendToPlugin = async () => {
    if (pluginProbe !== 'ready' || sendToExPubWeChatPlugin) return;
    setSendToExPubWeChatPlugin(true);
    try {
      const networkHtml = article?._network ? await requestIframeArticleHtml() : null;
      const html = networkHtml ?? previewContentRef.current?.innerHTML;
      if (!html) {
        toast.error('未取得正文 HTML（预览未就绪？）');
        return;
      }
      // 协议注入（v4）：载荷只带可序列化数据，消息名/reqId 配对由 tool 统一处理
      const ack = await sendExPubInject({
        title: article?.title ?? '',
        subtitle: article?.subtitle ?? '',
        ...(coverUrlValid && {
          cover: {
            oriImgUrl: coverUrl,
            ...(isNotNil(coverBigCrop) && { picCrop_235_1: [...coverBigCrop] }),
            ...(isNotNil(coverSmallCrop) && { picCrop_1_1: [...coverSmallCrop] }),
          },
        }),
        html,
        articleId: article?.id ?? '',
        timestamp: Date.now(),
      });
      if (ack === null) {
        toast.error('插件未响应：请确认扩展已启用');
      } else if (!ack.ok) {
        toast.error(`插件接收失败：${ack.error ?? '未知错误'}`);
      } else {
        toast.success('已发送至插件');
      }
    } catch (error) {
      console.error('发送至插件失败:', error);
      toast.error(`发送失败：${(error as Error).message}`);
    } finally {
      setSendToExPubWeChatPlugin(false);
    }
  };
  // 插件探测五态：probing / ready / missing / stale（内容脚本孤儿化）/ outdated（协议过旧）
  const [pluginProbe, setPluginProbe] = useState<'probing' | 'ready' | 'missing' | 'stale' | 'outdated'>('probing');
  const [showPluginInstallDialog, setShowPluginInstallDialog] = useState(false);
  // 手动「重新检测」重跑探测（nonce 变化重建 effect）
  const [pluginProbeNonce, setPluginProbeNonce] = useState(0);

  // 探测：tool 的 hello（v4 消息名，插件回 hello-ack 带 protocolVersion/extVersion，零副作用）。
  // 同页 postMessage 正常毫秒级回执；800ms 只兜主线程繁忙。missing 有限重试（1s/3s）
  // 覆盖内容脚本注入时序，之后停止；stale/outdated 不重试，交给用户刷新/更新。
  // 探测与文章类型无关（任何文章都可发送至插件），不随文章切换重跑。
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    setPluginProbe('probing');
    const probeOnce = async (): Promise<'ready' | 'missing' | 'stale' | 'outdated'> => {
      const result = await probeExPubExtension(800);
      if (!result.present) return 'missing';
      if (isNil(result.extVersion) || result.extVersion === '') return 'stale';
      if (isNil(result.protocolVersion) || result.protocolVersion < PROTOCOL_VERSION) return 'outdated';
      return 'ready';
    };
    const run = async () => {
      attempts += 1;
      const next = await probeOnce();
      if (cancelled) return;
      setPluginProbe(next);
      if (next === 'missing' && attempts < 3) {
        timer = setTimeout(() => { if (!cancelled) void run(); }, attempts === 1 ? 1000 : 3000);
      }
    };
    void run();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [pluginProbeNonce]);

  // 后台重试若探到 ready（内容脚本迟到），顺手关掉可能已打开的安装说明
  useEffect(() => {
    if (pluginProbe === 'ready') setShowPluginInstallDialog(false);
  }, [pluginProbe]);

  // 网络文章(fkg 等内容源)的渲染 DOM 在跨域 iframe 里,父页只能抓到 iframe 标签——
  // 向 iframe 里的源页请求当前渲染的文章 DOM(协议 requestExPubHtml 往返;源页加载未
  // 完成时挂起,完成后再回,所以给足超时;应答 platform=实际供值条目键,对账回落用)。
  const requestIframeArticleHtml = async (): Promise<string | null> => {
    const iframe = previewContentRef.current?.querySelector('iframe');
    if (!iframe?.contentWindow) return null;
    const result = await requestExPubHtml(iframe.contentWindow, { timeoutMs: 15000 });
    return isNil(result) ? null : result.html;
  };

  // 复制富文本到剪贴板
  const handleCopyRichText = async () => {
    if (copying) return;
    setCopying('rich');
    try {
      // 网络文章先向源页要渲染 DOM;要不到回落本地预览容器
      const networkHtml = article?._network ? await requestIframeArticleHtml() : null;
      const sourceEl: HTMLElement | null = networkHtml
        ? Object.assign(document.createElement('div'), { innerHTML: networkHtml })
        : previewContentRef.current;
      if (!sourceEl) {
        return;
      }

      // useXRay 绑定只经 React ref（非 DOM 属性）+ 通道活值回流，预览 DOM 即文章原样
      // ——复制零过滤（预览页纯度原则：唯一合法变换 = 无变换）
      const htmlContent = sourceEl.innerHTML;
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const plainText = sourceEl.textContent || '';

      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': blob,
          'text/plain': new Blob([plainText], { type: 'text/plain' })
        })
      ]);

      setCopyRichTextSuccess(true);
      setTimeout(() => setCopyRichTextSuccess(false), 1000);
    } catch (error) {
      console.error('复制失败:', error);
    } finally {
      setCopying(null);
    }
  };

  // 复制HTML文字到剪贴板
  const handleCopyHTML = async () => {
    if (copying) return;
    setCopying('html');
    try {
      // 网络文章先向源页要渲染 DOM(理由同上,富文本复制处)
      const networkHtml = article?._network ? await requestIframeArticleHtml() : null;
      const rawHtml = networkHtml ?? previewContentRef.current?.innerHTML;
      if (!rawHtml) {
        return;
      }

      const htmlContent = rawHtml
        .replace(/\s+/g, ' ')
        .replace(/>\s+</g, '><')
        .replace(/\s+\/>/g, '/>')
        .trim();

      await navigator.clipboard.writeText(htmlContent);

      setCopyHTMLSuccess(true);
      setTimeout(() => setCopyHTMLSuccess(false), 1000);
    } catch (error) {
      console.error('复制失败:', error);
    } finally {
      setCopying(null);
    }
  };

  return (<>
      {/* 图片弹出模拟查看器（仿微信：全屏、图片居中、点击/Esc 关闭）——经 Portal 挂 body 防外层 transform 劫持。
          底部工具条：底色（黑半透/白半透/纯黑/纯白/中性灰）× 大小（100%/缩放合适），检验图片在不同底上的观感 */}
      {imgPopSrc && createPortal(
        <div
          onClick={() => setImgPopSrc(null)}
          className={`fixed inset-0 z-[10000] flex flex-col cursor-zoom-out transition-colors ${
            imgPopBg === 'black-trans' ? 'bg-black/90' :
            imgPopBg === 'white-trans' ? 'bg-white/90' :
            imgPopBg === 'black' ? 'bg-black' :
            imgPopBg === 'white' ? 'bg-white' : 'bg-neutral-500'
          }`}
          role="dialog"
          aria-label="图片查看器（点击关闭）"
        >
          {/* 图片区:flex-1 吃掉工具条以外的高度——100% 模式在此区内撑满,先扣 bar 再满;
              四周留 16px 呼吸边,不顶着全屏边沿 */}
          <div className="flex-1 min-h-0 flex items-center justify-center p-4">
            <img
              src={imgPopSrc}
              alt=""
              className={`select-none transition-all ${
                imgPopFit === 'full'
                  ? 'w-full h-full object-contain'
                  : 'max-h-full max-w-full object-contain'
              }`}
              draggable={false}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          {/* 底部工具条:流内占位(原 absolute 悬浮会压住图片底部),底色（文字钮）+ 大小（点击不冒泡关闭）——统一文字按钮，选中态高亮反色 */}
          <div
            className="mb-6 self-center flex items-center gap-1 rounded-full bg-black/70 px-3 py-1.5 backdrop-blur-sm"
            onClick={(e) => e.stopPropagation()}
          >
            {([
              ['black-trans', '黑半透'],
              ['white-trans', '白半透'],
              ['black', '纯黑'],
              ['white', '纯白'],
              ['gray', '中性灰'],
            ] as const).map(([key, name]) => (
              <button
                key={key}
                type="button"
                onClick={() => setImgPopBg(key)}
                className={`rounded-full px-2.5 py-2 text-xs leading-none transition-colors ${
                  imgPopBg === key ? 'bg-white text-black font-medium' : 'text-white/80 hover:bg-white/15'
                }`}
              >
                {name}
              </button>
            ))}
            <div className="h-5 w-px bg-white/25 mx-1" />
            {([['full', '100%'], ['fit', '合适大小']] as const).map(([key, name]) => (
              <button
                key={key}
                type="button"
                onClick={() => setImgPopFit(key)}
                className={`rounded-full px-2.5 py-2 text-xs leading-none transition-colors ${
                  imgPopFit === key ? 'bg-white text-black font-medium' : 'text-white/80 hover:bg-white/15'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>,
        document.body,
      )}

    <div className="min-h-0 flex flex-col">
    {/* // 最外层的p-0不允许做任何修改 */}
    {/* <div className="h-full flex flex-col pt-0 pr-1 overflow-y-auto"> */}
      {/* 整个 ActionPanel 作为一张完整的卡片， pt-0不允许修改 */}
      {/* <Card className="bg-card pt-0 rounded-lg"> */}
        {/* Header = Tab 栏（预览配置 / 文章配置）：形态与视觉集中在 PanelTabBar.tsx，单独演化不动面板主体。
            Tab 栏骑在下方卡片之上——卡片不封顶（无 head），Tab 即自定义 head */}
        <PanelTabBar
          activeTab={actionPanelTab}
          onTabChange={setActionPanelTab}
          isMobileDrawer={isMobileDrawer}
          onClose={() => setMobileActionPanel(false)}
        />

        {/* 无 head 卡片（PanelCard 独立分叉，勿动共享 Card）：顶部无圆角，顶边线即 Tab 基线；
            移动端抽屉 Sheet 已有底色，卡片退化为无 chrome 容器 */}
        <PanelCard className={isMobileDrawer ? 'rounded-none border-0 bg-transparent' : undefined}>
        {/* 内容区域 */}
        <div className="flex-1 min-h-0 overflow-y-auto pt-4 pb-0">
          <div className="space-y-3">
          {/* 预览设置区域（Tab=preview 渲染：尺寸/颜色调节 + 图片弹出模拟）。
              space-y-3：区块间隔 12px，与区块自带 pb-3 对称——分隔线居中在上下两块内容之间 */}
          <section className="space-y-3">
            {actionPanelTab === 'preview' && (<>
            {/* 内容宽度控制  border-b px-5 pb-2 不允许修改*/}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead title="内容宽度" value={previewWidth} collapsed={panelSectionCollapsed.width !== false} onToggle={() => togglePanelSection('width')} />
                {panelSectionCollapsed.width === false && (<>
                  <Slider
                    value={[previewWidth]}
                    onValueChange={(value: number[]) => setPreviewWidth(value[0])}
                    min={ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}
                    max={previewMaxAvailableWidth}
                    step={10}
                    className="w-full"
                  />
                  <div className="flex items-center justify-between text-xs text-muted-foreground" style={{ fontFamily: 'var(--guohub-code-font-family)' }}>
                    <span>{ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}</span>
                    <span>{previewMaxAvailableWidth}</span>
                  </div>
                </>)}
              </div>

              {/* 内边距控制 border-b px-5 pb-2 不允许修改 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead title="内边距" value={previewPadding} collapsed={panelSectionCollapsed.padding !== false} onToggle={() => togglePanelSection('padding')} />
                {panelSectionCollapsed.padding === false && (<>
                  <Slider
                    value={[previewPadding]}
                    onValueChange={(value: number[]) => setPreviewPadding(value[0])}
                    min={0}
                    max={100}
                    step={5}
                    className="w-full"
                  />
                  <div className="flex items-center justify-between text-xs text-muted-foreground" style={{ fontFamily: 'var(--guohub-code-font-family)' }}>
                    <span>0</span>
                    <span>100</span>
                  </div>
                </>)}
              </div>

              {/* 画布颜色（展开态 pb-4：色板收尾多 4px 呼吸，折叠回标准 12px 档） */}
              <div className={cn('space-y-4 border-b px-5', panelSectionCollapsed.canvas === false ? 'pb-4' : 'pb-3')}>
                <SectionHead title="画布颜色" value={colorBadgeValue(previewBackgroundColor)} collapsed={panelSectionCollapsed.canvas !== false} onToggle={() => togglePanelSection('canvas')} />

                {/* 预设颜色选项（折叠时隐藏） */}
                {panelSectionCollapsed.canvas === false && (
                <div className="grid grid-cols-6 gap-2">
                  {CANVAS_PRESET_COLORS.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => setPreviewBackgroundColor(color.value)}
                      className={`relative aspect-square w-full rounded-md border-2 transition-all duration-200 hover:scale-105 cursor-pointer
                        after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                        after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                        ${previewBackgroundColor === color.value ? 'after:opacity-100' : 'after:opacity-0'}`}
                      style={{
                        backgroundColor: color.display,
                        borderColor: 'rgb(226, 232, 240)',
                      }}
                      title={color.label}
                    >
                      {/* 透明背景的棋盘格 */}
                      {color.value === 'transparent' && (
                        <div
                          className="absolute inset-0 rounded-sm"
                          style={{
                            backgroundImage: `
                              linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
                              linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)
                            `,
                            backgroundSize: '16px 16px',
                            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                          }}
                        />
                      )}
                    </button>
                  ))}

                  {/* 自定义颜色取色器 - 简洁设计 */}
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className={`relative aspect-square w-full rounded-md border-2 border-dashed transition-all duration-200 hover:scale-105 cursor-pointer overflow-hidden
                          after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                          after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                          ${!CANVAS_PRESET_COLORS.some(c => c.value === previewBackgroundColor) ? 'after:opacity-100 border-primary/60' : 'after:opacity-0 border-muted-foreground/40 hover:border-primary/60'}`}
                        style={{
                          backgroundColor: !CANVAS_PRESET_COLORS.some(c => c.value === previewBackgroundColor)
                            ? previewBackgroundColor
                            : 'transparent',
                        }}
                        title="自定义颜色"
                      >
                        {/* 如果未选自定义颜色，显示4色块网格 */}
                        {CANVAS_PRESET_COLORS.some(c => c.value === previewBackgroundColor) && (
                          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 p-1.5 gap-1">
                            <div className="rounded-sm" style={{ backgroundColor: '#ef4444' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#22c55e' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#3b82f6' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#f59e0b' }} />
                          </div>
                        )}

                        {/* 如果已选自定义颜色，显示圆圈图标 */}
                        {!CANVAS_PRESET_COLORS.some(c => c.value === previewBackgroundColor) && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div
                              className="w-2 h-2 rounded-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
                              style={{
                                backgroundColor: isLightColor(previewBackgroundColor) ? '#000000' : '#ffffff'
                              }}
                            />
                          </div>
                        )}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-6" align="center" sideOffset={10}>
                      <div className="flex flex-col items-center space-y-3">
                        {/* react-colorful 颜色选择器 - 居中 */}
                        <HexColorPicker
                          color={previewBackgroundColor === 'transparent' ? '#ffffff' : previewBackgroundColor}
                          onChange={(color) => setPreviewBackgroundColor(color.toUpperCase())}
                          style={{ width: '240px', height: '180px' }}
                        />
                        {/* 颜色值输入框 - 与选择器同宽对齐 */}
                        <div className="flex items-center gap-2" style={{ width: '240px' }}>
                          <div
                            className="w-10 h-10 rounded border-2 border-border flex-shrink-0"
                            style={{ backgroundColor: previewBackgroundColor }}
                          />
                          <Input
                            type="text"
                            value={previewBackgroundColor.toUpperCase()}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPreviewBackgroundColor(e.target.value.toUpperCase())}
                            className="font-mono text-sm flex-1"
                            placeholder="#FFFFFF"
                          />
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                )}
              </div>

              {/* 边框颜色（展开态 pb-4：色板收尾多 4px 呼吸，折叠回标准 12px 档） */}
              <div className={cn('space-y-4 border-b px-5', panelSectionCollapsed.border === false ? 'pb-4' : 'pb-3')}>
                <SectionHead title="边框颜色" value={colorBadgeValue(previewBorderColor)} collapsed={panelSectionCollapsed.border !== false} onToggle={() => togglePanelSection('border')} />

                {/* 预设颜色选项（折叠时隐藏） */}
                {panelSectionCollapsed.border === false && (
                <div className="grid grid-cols-6 gap-2">
                  {BORDER_PRESET_COLORS.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => setPreviewBorderColor(color.value)}
                      className={`relative aspect-square w-full rounded-md border-2 transition-all duration-200 hover:scale-105 cursor-pointer
                        after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                        after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                        ${previewBorderColor === color.value ? 'after:opacity-100' : 'after:opacity-0'}`}
                      style={{
                        backgroundColor: color.display,
                        borderColor: 'rgb(226, 232, 240)',
                      }}
                      title={color.label}
                    >
                      {/* 透明背景的棋盘格 */}
                      {color.value === 'transparent' && (
                        <div
                          className="absolute inset-0 rounded-sm"
                          style={{
                            backgroundImage: `
                              linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
                              linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)
                            `,
                            backgroundSize: '16px 16px',
                            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                          }}
                        />
                      )}
                    </button>
                  ))}

                  {/* 自定义颜色取色器 */}
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className={`relative aspect-square w-full rounded-md border-2 border-dashed transition-all duration-200 hover:scale-105 cursor-pointer overflow-hidden
                          after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                          after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                          ${!BORDER_PRESET_COLORS.some(c => c.value === previewBorderColor) ? 'after:opacity-100 border-primary/60' : 'after:opacity-0 border-muted-foreground/40 hover:border-primary/60'}`}
                        style={{
                          backgroundColor: !BORDER_PRESET_COLORS.some(c => c.value === previewBorderColor)
                            ? previewBorderColor
                            : 'transparent',
                        }}
                        title="自定义颜色"
                      >
                        {/* 如果未选自定义颜色，显示4色块网格 */}
                        {BORDER_PRESET_COLORS.some(c => c.value === previewBorderColor) && (
                          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 p-1.5 gap-1">
                            <div className="rounded-sm" style={{ backgroundColor: '#ef4444' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#22c55e' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#3b82f6' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#f59e0b' }} />
                          </div>
                        )}

                        {/* 如果已选自定义颜色，显示圆圈图标 */}
                        {!BORDER_PRESET_COLORS.some(c => c.value === previewBorderColor) && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div
                              className="w-2 h-2 rounded-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
                              style={{
                                backgroundColor: isLightColor(previewBorderColor) ? '#000000' : '#ffffff'
                              }}
                            />
                          </div>
                        )}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-6" align="center" sideOffset={10}>
                      <div className="flex flex-col items-center space-y-3">
                        {/* react-colorful 颜色选择器 - 居中 */}
                        <HexColorPicker
                          color={previewBorderColor === 'transparent' ? '#ffffff' : previewBorderColor}
                          onChange={(color) => setPreviewBorderColor(color.toUpperCase())}
                          style={{ width: '240px', height: '180px' }}
                        />
                        {/* 颜色值输入框 - 与选择器同宽对齐 */}
                        <div className="flex items-center gap-2" style={{ width: '240px' }}>
                          <div
                            className="w-10 h-10 rounded border-2 border-border flex-shrink-0"
                            style={{ backgroundColor: previewBorderColor }}
                          />
                          <Input
                            type="text"
                            value={previewBorderColor.toUpperCase()}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPreviewBorderColor(e.target.value.toUpperCase())}
                            className="font-mono text-sm flex-1"
                            placeholder="#FFFFFF"
                          />
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                )}
              </div>
            </>)}
            {/* Tab=article 渲染：封面图 + SVG 专属配置 + XRay 透视拖拽 */}
            {actionPanelTab === 'article' && (<>
              {/* 平台（版本）：选项来自文章自声明（article.platforms），壳子不写死清单。
                  区块常驻——未声明平台 = 只有「默认」这一个版本，徽章照常显示「默认」
                  （不报警），展开区给一条禁用的默认行 + 多平台声明指引 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead
                  title="平台"
                  value={availablePlatforms.length > 0 ? platformLabel(activePlatform) : '默认'}
                  collapsed={platformCollapsed}
                  onToggle={() => setPlatformCollapsed(v => !v)}
                />
                {platformCollapsed !== true && (
                  availablePlatforms.length > 0 ? (
                    <RadioGroup
                      value={activePlatform}
                      onValueChange={setPlatform}
                      className="gap-1"
                    >
                      {availablePlatforms.map((p) => (
                        <Label
                          key={p}
                          htmlFor={`platform-option-${p}`}
                          className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1.5 text-sm font-normal hover:bg-muted/60"
                        >
                          <RadioGroupItem id={`platform-option-${p}`} value={p} />
                          <span>{platformLabel(p)}</span>
                          <span className="ml-auto font-mono text-[11px] text-muted-foreground">{p}</span>
                        </Label>
                      ))}
                    </RadioGroup>
                  ) : (
                    <div className="space-y-2">
                      {/* 单版本态：默认行禁选（没有可选的多平台版本） */}
                      <RadioGroup value={PLATFORM_DEFAULT} disabled className="gap-1">
                        <Label className="flex items-center gap-2 rounded-md px-1 py-1.5 text-sm font-normal opacity-60">
                          <RadioGroupItem value={PLATFORM_DEFAULT} />
                          <span>默认</span>
                          <span className="ml-auto font-mono text-[11px] text-muted-foreground">{PLATFORM_DEFAULT}</span>
                        </Label>
                      </RadioGroup>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        本文只有默认版本（未声明多平台变体）。在文章 meta 中加入{' '}
                        <code className="rounded bg-muted px-1 py-0.5 font-mono">
                          platforms: ['wechat', 'weibo']
                        </code>{' '}
                        即可提供多平台版本。
                      </p>
                    </div>
                  )
                )}
              </div>

              {/* 封面图：文章封面配置区（微信归一化裁剪模型），默认折叠只留区块头 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead
                  title="封面图"
                  value={
                    coverMissing
                      ? (isNotNil(article?.cover) && article?.cover?.url !== '') ? '原文有封面' : '未设置'
                      : coverMatchesArticle ? '已设置'
                        : (isNil(article?.cover) || article?.cover?.url === '') ? '未保存' : '留意修改'
                  }
                  valueClassName={
                    // 未设置但原文有封面 / 有改动未保存 = 橙色提醒；已设置/已一致 = 默认蓝
                    (coverMissing && isNotNil(article?.cover) && article?.cover?.url !== '') || (!coverMissing && !coverMatchesArticle)
                      ? 'bg-orange-500 text-white hover:bg-orange-500'
                      : undefined
                  }
                  collapsed={coverCollapsed}
                  onToggle={() => setCoverCollapsed(v => !v)}
                />
                {coverCollapsed !== true && (
                  <div className="space-y-3">
                    {/* 预览行：2.35:1 主图与 1:1 次图同排等高——宽按 2.35:1 分配则高度天然相等，随面板宽自适应。
                        点击任一预览即打开配置弹窗（与「配置封面图」按钮同路） */}
                    <div className="flex gap-3">
                      <div
                        className="flex-[2.35_1_0%] cursor-pointer overflow-hidden rounded-md border bg-muted/40"
                        style={{ aspectRatio: '2.35 / 1' }}
                        onClick={openCoverSettings}
                      >
                        {coverUrlValid ? (
                          isNotNil(coverBigCrop) ? (
                            <div className="h-full w-full" style={coverPreviewStyle(coverUrl, coverBigCrop)} />
                          ) : coverPreviewImgError ? (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <ImageIcon className="size-5 opacity-60" />
                            </div>
                          ) : <img src={coverUrl} alt="封面预览" className="h-full w-full object-cover" onError={() => setCoverPreviewImgError(true)} />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
                            <ImageIcon className="size-5 opacity-50" />
                            <span className="text-xs">未设置封面</span>
                          </div>
                        )}
                      </div>
                      <div
                        className="flex-1 cursor-pointer overflow-hidden rounded-md border bg-muted/40"
                        style={{ aspectRatio: '1 / 1' }}
                        onClick={openCoverSettings}
                      >
                        {coverUrlValid ? (
                          isNotNil(coverSmallCrop) ? (
                            <div className="h-full w-full" style={coverPreviewStyle(coverUrl, coverSmallCrop)} />
                          ) : coverPreviewImgError ? (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <ImageIcon className="size-5 opacity-60" />
                            </div>
                          ) : <img src={coverUrl} alt="封面次图" className="h-full w-full object-cover" onError={() => setCoverPreviewImgError(true)} />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                            <ImageIcon className="size-4 opacity-50" />
                          </div>
                        )}
                      </div>
                    </div>
                    {/* 按钮行：连体横排，高度对齐全局面板按钮档 */}
                    <ButtonGroup>
                      <ButtonGroupItem
                        className="h-9"
                        onClick={openCoverSettings}
                      >
                        <Crop className="size-4" />
                        配置封面图
                      </ButtonGroupItem>
                      <ButtonGroupItem
                        className="h-9"
                        disabled={!coverUrlValid}
                        onClick={async () => {
                          if (!coverUrlValid) return;
                          const crops: Partial<Record<CoverRatioKey, CoverCropTuple>> = {};
                          if (isNotNil(coverBigCrop)) crops['picCrop_235_1'] = coverBigCrop;
                          if (isNotNil(coverSmallCrop)) crops['picCrop_1_1'] = coverSmallCrop;
                          try {
                            await navigator.clipboard.writeText(JSON.stringify(
                              Object.keys(crops).length > 0 ? { oriImgUrl: coverUrl, crops } : { oriImgUrl: coverUrl },
                              null, 2,
                            ));
                            setCopyCoverSuccess(true);
                            setTimeout(() => setCopyCoverSuccess(false), 1000);
                          } catch (error) {
                            console.error('复制失败:', error);
                          }
                        }}
                      >
                        {copyCoverSuccess
                          ? <><Check className="size-4" />已复制</>
                          : <><Copy className="size-4" />复制封面信息</>}
                      </ButtonGroupItem>
                    </ButtonGroup>
                  </div>
                )}
              </div>
              {/* SVG 交互文章专属功能区（isSvgArticle=true 才显示） */}
              {isSvgArticle && (
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead
                  title="SVG 专属配置"
                  icon={<Shapes className="size-4 text-primary" />}
                  value={`${(svgMouseBridge ? 1 : 0) + (svgTimeFreeze ? 1 : 0)}/2`}
                  collapsed={panelSectionCollapsed.svg !== false}
                  onToggle={() => togglePanelSection('svg')}
                />
                {panelSectionCollapsed.svg === false && (<>
                {/* 鼠标事件桥：微信里交互走 touch 事件，桌面鼠标点不动；桥接后可在桌面预览触发 */}
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="svg-mouse-bridge" className="text-xs text-muted-foreground cursor-pointer">
                    {svgMouseBridge ? '已开启移动端点击模拟' : '移动端触摸模拟关闭'}
                    <span className="block text-[11px] text-muted-foreground/70">
                      {svgMouseBridge ? '点击事件为 touch 触发' : '点击事件作为 click 触发'}
                    </span>
                  </Label>
                  <Switch
                    id="svg-mouse-bridge"
                    checked={svgMouseBridge}
                    onCheckedChange={(v) => setSvgMouseBridge(v)}
                  />
                </div>
                {/* 冻结时间开关：开后才显示定格检查控件 */}
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="svg-time-freeze" className="text-xs text-muted-foreground cursor-pointer">
                    {svgTimeFreeze ? '已开启冻结时间检查' : '未开启冻结时间功能'}
                    <span className="block text-[11px] text-muted-foreground/70">
                      {svgTimeFreeze ? '可定格在点击后第 X 秒检查画面' : '作品将正常播放'}
                    </span>
                  </Label>
                  <Switch
                    id="svg-time-freeze"
                    checked={svgTimeFreeze}
                    onCheckedChange={(v) => setSvgTimeFreeze(v)}
                  />
                </div>
                {svgTimeFreeze && (
                <div className="flex items-center gap-2">
                  {/* shadcn 风格 NumberField（Base UI 原语封装） */}
                  <NumberField
                    value={freezeSec}
                    onValueChange={(val) => setFreezeSec(Math.max(0, Number(val ?? 0)))}
                    min={0}
                    step={0.5}
                    className="w-20"
                  >
                    <NumberFieldGroup>
                      <NumberFieldInput aria-label="冻结秒数" />
                      <NumberFieldIncrement />
                      <NumberFieldDecrement />
                    </NumberFieldGroup>
                  </NumberField>
                  <span className="text-sm text-muted-foreground shrink-0">秒</span>
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      // 网络文章：SVG 在跨源 iframe 里，经协议交源页冻结（往返带回 applied 条数 toast）
                      if (isNetworkArticle) {
                        void networkClockFreeze(freezeSec);
                        return;
                      }
                      const applied = localClock.freeze({ sec: freezeSec });
                      toast.success(applied > 0 ? `已冻结 ${applied} 条 SVG 时间线` : '文中无 SVG 时间线');
                    }}
                  >
                    <Pause className="size-4" />
                    冻结
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => {
                      // 网络文章：继续播放同样经协议交源页执行
                      if (isNetworkArticle) {
                        void networkClockResume();
                        return;
                      }
                      localClock.unfreeze();
                    }}
                    aria-label="继续播放"
                  >
                    <Play className="size-4" />
                  </Button>
                </div>
                )}
                </>)}
              </div>
              )}
              {/* XRay 透视拖拽（归「文章配置」Tab，与 SVG 专属配置平级）：head 右侧即开关；
                  开启后其操作面板（列表/精调/还原/复制）经 Portal 注入下方占位 div，随本栏滚动。
                  pb-3 与其他区块同款：底距 12px，分隔线居中在上下内容之间 */}
              {isSvgArticle && (
              <div className="space-y-4 border-b px-5 pb-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium flex items-center gap-1.5">
                    <Scan className="size-4 text-primary" />
                    XRay 透视模式
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <Dialog>
                      <DialogTrigger asChild>
                        <button
                          type="button"
                          aria-label="XRay 透视模式使用说明"
                          title="这是什么功能？"
                          className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        >
                          <HelpCircle className="size-4" />
                        </button>
                      </DialogTrigger>
                      <DialogContent className="max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>XRay 透视模式</DialogTitle>
                          <DialogDescription>
                            在预览区给文章里的 SVG 元素套上可拖拽的虚线框，点选、拖动、数值精调完成排版。所有编辑只作用于预览，复制出的文章保持原样。
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 text-sm">
                          <div>
                            <div className="mb-1.5 text-xs font-semibold text-muted-foreground">文章接入（useXRay）</div>
                            <ul className="space-y-1.5 leading-relaxed">
                              <li>
                                在文章渲染体组件内调用 <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{'const { xrayProperties, ref } = useXRay(数据条目)'}</code>——数据条目传引用（字面量先提成常量，保证单一数据源）。
                              </li>
                              <li>
                                把 <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">xrayProperties</code> 展开写进目标元素的 style，<code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">ref</code> 挂到同一元素（g/rect/image/text…）——该元素即被登记为可调图层。
                              </li>
                              <li>
                                开启本模式后：画布上出现该元素的虚线框，面板出现它的图层与属性。所有编辑只作用于预览排版，复制出的文章保持原样。
                              </li>
                            </ul>
                          </div>
                          <div className="border-t pt-3">
                            <div className="mb-2 text-xs font-semibold text-muted-foreground">操作方式</div>
                            <div className="space-y-2.5">
                              {([
                                {
                                  tag: '画布',
                                  lines: [
                                    <>开启后预览区出现虚线框（右上角名称徽章），点框选中、按住拖动；<kbd className={KBD}>方向键</kbd> ±1、<kbd className={KBD}>Shift</kbd> + <kbd className={KBD}>方向键</kbd> ±10 微调。</>,
                                  ],
                                },
                                {
                                  tag: '面板',
                                  lines: [
                                    <>下拉或 <kbd className={KBD}>‹</kbd> <kbd className={KBD}>›</kbd> 步进选择元素，自动滚动定位到画面。</>,
                                    <>X / Y / Scale / Rotation 数值精调；锁定后该项不再响应拖拽。</>,
                                    <>缩放不动点与旋转支点可分别指定：九宫格锚点，或输入元素本地坐标（viewBox 单位）自定义，默认 center。</>,
                                    <>缓动曲线卡两态：预设态选缓动族与进入/退出缓动，自由态直接调 <kbd className={KBD}>x1/y1/x2/y2</kbd> 四数；<kbd className={KBD}>⇄</kbd> 一键互转。</>,
                                  ],
                                },
                                {
                                  tag: '数据',
                                  lines: [
                                    <>「还原」回到当前项开启时坐标，「全部」全量还原。</>,
                                    <>「复制」导出 {'{ x, y, scale, rot }'} JSON，不直接修改文章，粘贴给其他大模型改代码或调试用。</>,
                                  ],
                                },
                              ] as const).map(g => (
                                <div key={g.tag} className="flex gap-2.5">
                                  <span className="mt-px h-fit shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground select-none">{g.tag}</span>
                                  <ul className="min-w-0 flex-1 space-y-1 leading-relaxed">
                                    {g.lines.map((line, i) => <li key={i}>{line}</li>)}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                        <DialogFooter>
                          <DialogClose asChild>
                            <Button variant="outline">知道了</Button>
                          </DialogClose>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    <Switch
                      id="svg-xray"
                      aria-label="XRay 透视模式开关"
                      checked={svgXRay}
                      onCheckedChange={(v) => setSvgXRay(v)}
                    />
                  </div>
                </div>
                {/* 位置框 / 选中颜色（XRay 区最前，可折叠同预览选项风格；仅影响 dev 框线，不进产物）。
                    空状态（无绑定元素）整体隐藏——只剩注入面板的红字提示 */}
                {hasXrayEntries && (<>
                <XRayColorSection
                  title="位置框颜色"
                  collapsed={panelSectionCollapsed.xrayFrame !== false}
                  onToggle={() => togglePanelSection('xrayFrame')}
                  color={xrayFrameColor}
                  onChange={setXrayFrameColor}
                />
                <XRayColorSection
                  title="选中边框颜色"
                  collapsed={panelSectionCollapsed.xraySel !== false}
                  onToggle={() => togglePanelSection('xraySel')}
                  color={xraySelectedColor}
                  onChange={setXraySelectedColor}
                />
                <XRayColorSection
                  title="选中内容颜色"
                  collapsed={panelSectionCollapsed.xrayFill !== false}
                  onToggle={() => togglePanelSection('xrayFill')}
                  color={xrayFillColor}
                  onChange={setXrayFillColor}
                  opacity={xrayFillOpacity}
                  onOpacityChange={setXrayFillOpacity}
                />
                </>)}
                {/* XRay 面板宿主：XRayLayoutLayer Portal 的注入目标（setXrayPanelHost 响应式
                    写入，挂载/卸载即时换向，缺省回落 document.body）。挂载条件=透视开启：
                    active 时 Portal 总有内容（空状态红字提示或操作面板）；关闭时 Portal
                    不渲染，留 0 高占位只会白吃 space-y 的 16px 间距。
                    -mt-1：注入内容与上方间距收 16→12px，与线下 pb-3 对称 */}
                {svgXRay && (<div ref={setXrayPanelHost} className="-mt-1" />)}
              </div>
              )}
            </>)}
            {/* Tab=preview 第二段：图片弹出模拟（预览行为模拟，任意文章可用） */}
            {actionPanelTab === 'preview' && (<>
              {/* 图片弹出模拟（任意文章可用）：模拟微信「点 <img> 弹查看器」行为
                  （svg 背景图天然不弹），用于本地验证防误弹/强弹出策略 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="svg-img-pop-sim" className="text-xs text-muted-foreground cursor-pointer">
                    {imgPopSim ? '已开启图片弹出模拟' : '未开启图片弹出功能'}
                    <span className="block text-[11px] text-muted-foreground/70">
                      {imgPopSim ? '点击图片将模拟微信弹出' : '点击图片将不模拟微信弹出'}
                    </span>
                  </Label>
                  <Switch
                    id="svg-img-pop-sim"
                    checked={imgPopSim}
                    onCheckedChange={(v) => setImgPopSim(v)}
                  />
                </div>
                {/* 记住浏览位置：开启时滚动持续写入持久化存储，刷新后自动跳回（钳到当时最底）；关闭即清位 */}
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="remember-scroll" className="text-xs text-muted-foreground cursor-pointer">
                    {rememberScroll ? '已开启浏览位置记忆' : '未开启浏览位置记忆'}
                    <span className="block text-[11px] text-muted-foreground/70">
                      {rememberScroll ? '刷新后自动回到当前阅读处' : '刷新后回到页面顶部'}
                    </span>
                  </Label>
                  <Switch
                    id="remember-scroll"
                    checked={rememberScroll}
                    onCheckedChange={(v) => {
                      setRememberScroll(v); // 开关本体必须先写，否则写位 atom 的守卫直接 return
                      if (!v) setRememberedScrollPos(0); // 关闭即清掉已存滚动位
                      else setRememberedScrollPos(document.documentElement.scrollHeight - window.innerHeight);
                    }}
                  />
                </div>
              </div>
            </>)}

            </section>

            {/* 功能按钮区——ButtonTable 表格化：行间横线、格间竖线；占满面板宽度贴底。
                （-mt-3 只抵消外层 space-y-3 的 12px 间隔贴上——按钮表上缘的细线=上一区块
                自带的 border-b，负 margin 多吃 12px 会把线骑盖掉；表自身不画 border-b——
                贴底后由 Card 外框自带的底边框收尾，天然跟随圆角，宽窄屏一致） */}
            <section className="p-0 -mt-3">
              <ButtonTable className="rounded-none border-0 border-b lg:border-b-0">
              {/* 第一行：刷新预览 + 刷新页面 */}
              <ButtonTableRow>
                <ButtonGroupItem
                  className="h-11"
                  onClick={() => {
                    // nonce+1 令文章容器按 React key 正规重挂载：全新 DOM，SVG/SMIL/HTML 状态全部归零。
                    // 先存当前阅读位(PreviewArea 等内容长回后跳回)——重挂载瞬间高度塌陷会把滚动钳到顶;
                    // 原 scrollIntoView 顶到预览区头就是丢位置的元凶,撤掉
                    setPreviewScrollRestore(window.scrollY);
                    refreshPreview();
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span className="text-sm font-medium">刷新预览</span>
                </ButtonGroupItem>
                <ButtonGroupItem
                  className="h-11"
                  onClick={() => window.location.reload()}
                >
                  <RefreshCw className="h-4 w-4" />
                  <span className="text-sm font-medium">刷新页面</span>
                </ButtonGroupItem>
              </ButtonTableRow>

              {/* 第二行：发送至插件（上移一格至复制标题上方，站长定规） */}
              {/* 发送至插件：经 window.postMessage 交给 expub-wechat-plugin 扩展的 content script
                  （其监听后写 chrome.storage.pendingInject，微信编辑器侧「一键导入」消费）。
                  五态：探测中（灰+转圈）/ 未检测到（安装说明）/ 需刷新（孤儿脚本）/
                  需更新（协议过旧）/ 正常发送 */}
              <ButtonTableRow>
                <ButtonGroupItem
                  className="h-11"
                  disabled={sendToExPubWeChatPlugin || pluginProbe === 'probing'}
                  onClick={() => {
                    if (pluginProbe !== 'ready') { setShowPluginInstallDialog(true); return; }
                    // 封面提示（不阻塞发送）：未配置 / 仅为前端调整（与文章声明不一致或文章未声明）
                    if (coverMissing) {
                      toast('未配置封面图：本次发送不携带封面，微信端需手动设置', { icon: '⚠️' });
                    } else if (!coverMatchesArticle) {
                      toast('封面为面板内前端调整（与文章声明不一致，刷新即失），已按当前配置携带', { icon: '⚠️' });
                    }
                    void sendToPlugin();
                  }}
                >
                  {pluginProbe === 'probing' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm font-medium">检测插件中…</span>
                    </>
                  ) : pluginProbe === 'missing' ? (
                    <>
                      <PlugZap className="h-4 w-4" />
                      <span className="text-sm font-medium">未检测到ExPubGo助手插件</span>
                    </>
                  ) : pluginProbe === 'stale' ? (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      <span className="text-sm font-medium">插件已更新，请刷新页面</span>
                    </>
                  ) : pluginProbe === 'outdated' ? (
                    <>
                      <PlugZap className="h-4 w-4" />
                      <span className="text-sm font-medium">插件版本过旧，请更新</span>
                    </>
                  ) : sendToExPubWeChatPlugin ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm font-medium">发送中…</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span className="text-sm font-medium">发送至ExPubGo助手插件</span>
                    </>
                  )}
                </ButtonGroupItem>
              </ButtonTableRow>

              {/* 第三行：复制标题 + 复制副标题 */}
              <ButtonTableRow>
                {/* 复制标题：粘贴到微信编辑器的文章标题栏 */}
                <ButtonGroupItem
                  className="h-11"
                  onClick={async () => {
                      if (!article?.title) return;
                      try {
                        await navigator.clipboard.writeText(article.title);
                        setCopyTitleSuccess(true);
                        setTimeout(() => setCopyTitleSuccess(false), 1000);
                      } catch (error) {
                        console.error('复制失败:', error);
                      }
                    }}
                  >
                    {copyTitleSuccess ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span className="text-sm font-medium">已复制</span>
                      </>
                    ) : (
                      <>
                        <Type className="h-4 w-4" />
                        <span className="text-sm font-medium">复制标题</span>
                      </>
                    )}
                  </ButtonGroupItem>

                {/* 复制副标题：粘贴到微信编辑器的摘要栏（文章 meta.subtitle，缺副标题时禁用） */}
                <ButtonGroupItem
                  className="h-11"
                  disabled={!article?.subtitle}
                  onClick={async () => {
                      if (!article?.subtitle) return;
                      try {
                        await navigator.clipboard.writeText(article.subtitle);
                        setCopySubtitleSuccess(true);
                        setTimeout(() => setCopySubtitleSuccess(false), 1000);
                      } catch (error) {
                        console.error('复制失败:', error);
                      }
                    }}
                  >
                    {copySubtitleSuccess ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span className="text-sm font-medium">已复制</span>
                      </>
                    ) : (
                      <>
                        <Text className="h-4 w-4" />
                        <span className="text-sm font-medium">复制副标题</span>
                      </>
                    )}
                </ButtonGroupItem>
              </ButtonTableRow>

              {/* 第三行：复制富文本 + 复制HTML源码——竖排大格：icon 在上、文字在下可换行 */}
              <ButtonTableRow>
                <ButtonGroupItem
                  className="h-[76px] flex-col gap-1 px-2 whitespace-normal"
                  onClick={handleCopyRichText}
                  disabled={isNotNil(copying)}
                >
                  {copying === 'rich' ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-sm font-medium">复制中…</span>
                    </>
                  ) : copyRichTextSuccess ? (
                    <>
                      <Check className="h-5 w-5" />
                      <span className="text-sm font-medium">复制成功</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-5 w-5" />
                      <span className="text-sm font-medium">复制富文本</span>
                    </>
                  )}
                </ButtonGroupItem>

                <ButtonGroupItem
                  className="h-[76px] flex-col gap-1 px-2 whitespace-normal"
                  onClick={handleCopyHTML}
                  disabled={isNotNil(copying)}
                >
                  {copying === 'html' ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-sm font-medium">复制中…</span>
                    </>
                  ) : copyHTMLSuccess ? (
                    <>
                      <Check className="h-5 w-5" />
                      <span className="text-sm font-medium">复制成功</span>
                    </>
                  ) : (
                    <>
                      <FileCode className="h-5 w-5" />
                      <span className="text-sm font-medium">复制HTML源码</span>
                    </>
                  )}
                </ButtonGroupItem>
              </ButtonTableRow>
              </ButtonTable>
            </section>

            {/* 插件安装说明——探测未通过时点击按钮弹出 */}
            <Dialog open={showPluginInstallDialog} onOpenChange={setShowPluginInstallDialog}>
              <DialogContent aria-describedby={undefined} className="max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {pluginProbe === 'stale'
                      ? '刷新页面以启用插件'
                      : pluginProbe === 'outdated'
                        ? '更新 ExPubGo助手插件'
                        : '安装 ExPubGo助手插件'}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-2.5 py-2">
                  {pluginProbe === 'stale' && (
                    <p className="rounded-lg border border-amber-500/25 bg-amber-500/8 px-3 py-2 text-xs leading-relaxed text-amber-700 dark:text-amber-400">
                      检测到当前页面的插件脚本是旧实例（扩展更新/重载后未刷新）。请先按 F5 刷新本页面，再点「重新检测插件」。
                    </p>
                  )}
                  {pluginProbe === 'outdated' && (
                    <p className="rounded-lg border border-amber-500/25 bg-amber-500/8 px-3 py-2 text-xs leading-relaxed text-amber-700 dark:text-amber-400">
                      检测到旧版插件协议。请更新到最新版并刷新页面，再点「重新检测插件」。
                    </p>
                  )}
                  {/* 三个安装入口，整行卡片可点。R2 直链带版本号（桶 guohub-assets 的
                      expubgo/ 前缀）——插件升级时同步换 */}
                  {[
                    {
                      icon: (
                        <svg className="h-5 w-5 shrink-0" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg">
                          <path d="M923.69886 761.758375a328.212997 328.212997 0 0 1-41.986312 18.793873 408.90669 408.90669 0 0 1-143.553199 25.991526c-189.138338 0-353.884628-129.957632-353.884629-297.10314a125.479092 125.479092 0 0 1 65.578621-109.16441c-171.144204 7.197653-215.129864 185.539511-215.129865 289.905486 0 295.503661 272.311222 325.493884 331.092059 325.493884 31.589701 0 79.174188-9.197002 107.964802-18.394003l5.198305-1.599479a511.833134 511.833134 0 0 0 266.313178-211.131168 15.994785 15.994785 0 0 0-4.798436-21.99283 16.834512 16.834512 0 0 0-16.794524-0.799739z" fill="#0F5197" />
                          <path d="M422.662206 965.29202A317.816387 317.816387 0 0 1 331.891798 880.119787a322.734783 322.734783 0 0 1 117.961543-479.843563 132.47681 132.47681 0 0 1 61.979793-15.994786 130.317514 130.317514 0 0 1 102.766497 51.983053 128.79801 128.79801 0 0 1 25.591657 74.775622c0-0.799739 97.968061-318.29623-319.895709-318.296231-175.54277 0-319.895709 166.745638-319.895709 312.698056a521.50998 521.50998 0 0 0 48.384226 223.926996 512.113043 512.113043 0 0 0 625.396111 268.312526 303.02121 303.02121 0 0 1-251.518001-32.38944z" fill="#0C88DA" />
                          <path d="M609.001456 595.412606c-3.198957 3.998696-13.195698 9.996741-13.195698 22.792569 0 10.396611 6.797784 20.393351 18.793873 28.790614 57.581228 39.986964 165.945899 34.788658 166.345769 34.788659a238.922108 238.922108 0 0 0 121.160499-33.18918 245.120087 245.120087 0 0 0 121.56037-211.531038c1.199609-89.570799-31.989571-149.151374-45.185269-175.54277a440.496391 440.496391 0 0 0-83.732702-113.842886 493.639066 493.639066 0 0 0-142.673486-97.088347A582.530086 582.530086 0 0 0 511.833134 0.006718 511.833134 511.833134 0 0 0 0 504.642199c1.999348-145.952417 147.152026-263.91396 319.895709-263.91396 13.995437 0 93.969365 1.199609 167.945247 40.386833 65.178751 34.388789 99.567539 75.575361 123.159848 116.761934 24.791917 42.786051 29.190483 96.368582 29.190484 117.961543s-10.79648 53.182662-31.189832 79.574057z" fill="#2CC3D5" />
                          <path d="M649.548237 15.12179s372.638514 385.154434-48.544174 593.246592c0 0-27.231122 45.225256 102.846471 68.61763 0 0 215.489747 46.824734 302.461393-142.513538 17.51429-59.380641 33.109206-151.390644-13.195698-253.797259a427.860511 427.860511 0 0 0-76.974905-113.682937 546.381871 546.381871 0 0 0-113.083134-94.68913c-68.457682-34.988593-153.509953-57.181358-153.509953-57.181358z" fill="#49D668" />
                        </svg>
                      ),
                      name: 'Edge 插件商店',
                      desc: '官方商店安装，可自动更新',
                      href: 'https://microsoftedge.microsoft.com/addons/detail/nbpemcmeidndafddcdoajmdegjaemdef',
                    },
                    {
                      icon: (
                        <svg className="h-5 w-5 shrink-0" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg">
                          <path d="M160 32c-12 0-24.8 4.8-33.6 14.4S112 68 112 80v864c0 12 4.8 24.8 14.4 33.6 9.6 9.6 21.6 14.4 33.6 14.4h704c12 0 24.8-4.8 33.6-14.4 9.6-9.6 14.4-21.6 14.4-33.6V304L640 32H160z" fill="#5ACC9B" />
                          <path d="M912 304H688c-12 0-24.8-4.8-33.6-14.4-9.6-8.8-14.4-21.6-14.4-33.6V32l272 272z" fill="#BDEBD7" />
                          <path d="M500.8 684.8c3.2 2.4 6.4 4.8 11.2 4.8 4 0 8-1.6 11.2-4.8l142.4-136c2.4-2.4 3.2-5.6 1.6-8.8-1.6-3.2-4-4.8-7.2-4.8H576v-136c0-4-1.6-8-4.8-11.2-3.2-3.2-7.2-4.8-11.2-4.8H464c-4 0-8 1.6-11.2 4.8-3.2 3.2-4.8 7.2-4.8 11.2v136H364c-3.2 0-6.4 1.6-7.2 4.8-1.6 3.2 0 6.4 1.6 8.8l142.4 136zM712 751.2H312c-8.8 0-16 7.2-16 16s7.2 16 16 16h400c8.8 0 16-7.2 16-16s-7.2-16-16-16z" fill="#FFFFFF" />
                        </svg>
                      ),
                      name: '直接下载 ZIP',
                      desc: '最新版 v0.3.6 · 手动安装',
                      href: 'https://assets.guohub.top/expubgo/expubgo-wechat-plugin-v0.3.6.zip',
                    },
                    {
                      icon: <IoLogoGithub className="h-5 w-5 shrink-0" />,
                      name: '通过 GitHub 安装',
                      desc: '插件源码仓库与安装说明',
                      href: 'https://github.com/guohub8080/expub-plugin',
                    },
                  ].map((opt) => (
                    <a
                      key={opt.name}
                      href={opt.href}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 rounded-lg border border-border p-3 no-underline transition-colors hover:bg-accent"
                    >
                      {opt.icon}
                      <span className="min-w-0">
                        <span className="block text-sm font-medium leading-tight text-foreground">{opt.name}</span>
                        <span className="block text-xs leading-tight mt-1 text-muted-foreground">{opt.desc}</span>
                      </span>
                      <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
                    </a>
                  ))}
                  <div className="rounded-lg bg-muted/50 p-3 space-y-1.5">
                    <p className="text-xs font-medium text-foreground">ZIP 安装步骤</p>
                    <ol className="text-xs text-muted-foreground leading-relaxed space-y-1">
                      <li>① 打开扩展管理页 edge://extensions 或 chrome://extensions，开启「开发者模式」。</li>
                      <li>② 将 ZIP 拖入扩展页即可直接安装；也可解压后点「加载解压缩的扩展」。</li>
                      <li>③ 安装完成后请刷新页面重试。</li>
                    </ol>
                  </div>
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    手机浏览器可能存在兼容性问题，推荐在电脑上使用。
                  </p>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setShowPluginInstallDialog(false);
                      setPluginProbeNonce((n) => n + 1);
                    }}
                  >
                    <RefreshCw className="size-4" />
                    重新检测插件
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            {/* 封面图设置弹窗——图片地址 + 双比例归一化裁剪（picCrop 官方模型） */}
            <Dialog open={showCoverSettings} onOpenChange={setShowCoverSettings}>
              <DialogContent aria-describedby={undefined} className="max-h-[92vh] w-[96vw] max-w-6xl overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>配置封面图</DialogTitle>
                </DialogHeader>
                <div className="space-y-5">
                  {/* 地址行（addonBefore 形态，同 XRay 检查器）：左 muted 标签块 + 无边框输入 + 右侧验证状态 */}
                  <div className={`flex h-8 items-stretch overflow-hidden rounded-md border bg-background shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 dark:bg-input/30 ${draftUrlInvalid ? 'border-destructive' : 'border-input'}`}>
                    <span className="flex w-20 shrink-0 items-center justify-center border-r border-input bg-muted text-xs text-muted-foreground select-none">
                      图片地址
                    </span>
                    <input
                      id="cover-image-url"
                      value={draftUrl}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        setDraftUrl(e.target.value);
                        setDraftCrops({}); // 换图 = 旧坐标对新图失效，回落官方默认居中
                        setCoverImgStatus({ state: isWechatImgUrl(e.target.value) ? 'loading' : 'idle' });
                      }}
                      placeholder="https://mmbiz.qpic.cn/mmbiz_png/…"
                      aria-invalid={draftUrlInvalid}
                      className="h-full min-w-0 flex-1 border-0 bg-transparent pl-2.5 pr-2 font-mono text-xs outline-none"
                    />
                    {/* 验证状态（addonAfter，与左标签块镜像对称）：空闲态以 — × — 幽微占位，输入区两端皆有锚定 */}
                    <div className="flex shrink-0 select-none items-center gap-1 border-l border-input bg-muted px-2.5 text-xs">
                      {draftUrlInvalid ? (
                        <><X className="size-3.5 text-destructive" /><span className="text-destructive">仅支持 mmbiz.qpic.cn</span></>
                      ) : coverImgStatus.state === 'loading' ? (
                        <><Loader2 className="size-3.5 animate-spin" /><span className="text-muted-foreground">验证中</span></>
                      ) : coverImgStatus.state === 'ok' ? (
                        <><Check className="size-3.5 text-primary" /><span className="font-mono text-[11px] text-primary" style={{ fontFamily: 'var(--guohub-code-font-family)' }}>{coverImgStatus.w} × {coverImgStatus.h}</span></>
                      ) : coverImgStatus.state === 'error' ? (
                        <><X className="size-3.5 text-destructive" /><span className="text-destructive">加载失败</span></>
                      ) : (
                        <span className="font-mono text-[11px] text-muted-foreground/50" style={{ fontFamily: 'var(--guohub-code-font-family)' }}>— × —</span>
                      )}
                    </div>
                  </div>
                  {/* 从本文图片选择：正文里的微信图床图一键填入；非微信图床图置灰展示并说明 */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => void toggleArticleImages()}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Images className="size-3.5" />
                      {showArticleImages ? '收起本文图片' : '从本文图片选择'}
                    </button>
                    {showArticleImages && (isNil(articleCoverImages) ? (
                      <p className="text-xs text-muted-foreground">正在扫描本文图片…</p>
                    ) : articleCoverImages.usable.length === 0 && articleCoverImages.blocked.length === 0 ? (
                      <p className="text-xs text-muted-foreground">本文中没有找到图片。</p>
                    ) : (
                      <div className="space-y-2">
                        {articleCoverImages.usable.length > 0 && (
                          <div className="columns-3 gap-2 lg:columns-6">
                            {articleCoverImages.usable.map(u => (
                              <button
                                key={u}
                                type="button"
                                title={u}
                                onClick={() => {
                                  setDraftUrl(u);
                                  setDraftCrops({}); // 换图 = 旧坐标作废
                                  setCoverImgStatus({ state: 'loading' });
                                  setShowArticleImages(false);
                                }}
                                className="mb-2 block w-full cursor-pointer break-inside-avoid overflow-hidden rounded-md border transition-shadow hover:ring-2 hover:ring-primary"
                              >
                                <img src={u} alt="本文图片" draggable={false} className="h-auto max-h-60 w-full object-contain" />
                              </button>
                            ))}
                          </div>
                        )}
                        {articleCoverImages.blocked.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] leading-relaxed text-muted-foreground">
                              另有 {articleCoverImages.blocked.length} 张非微信图床图片（本地/外链）不能用作封面——封面必须是已上传到微信图床（mmbiz.qpic.cn）的图片，请先在公众号素材库上传。
                            </p>
                            <div className="columns-3 gap-2 lg:columns-6">
                              {articleCoverImages.blocked.map(u => (
                                <div key={u} title="非微信图床图片，不能用作封面" className="mb-2 w-full break-inside-avoid overflow-hidden rounded-md border opacity-40 grayscale">
                                  <img src={u} alt="不可用图片" draggable={false} className="h-auto max-h-60 w-full object-contain" />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {/* 裁剪（通用规范）：两窗格统一 2.35:1、原图 contain 不拉伸，
                      取景框主图 2.35:1 / 次图 1:1 叠图八手柄调整，四格坐标可手改，确认后联动预览 */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-lg border bg-muted/30 p-3">
                      <CoverCropEditor
                        label="主图"
                        description="公众号文章头图 · 900 × 383"
                        aspect={2.35}
                        url={draftUrlValid ? normalizeWechatImgUrl(draftUrl) : ''}
                        crop={draftBigCrop ?? null}
                        onChange={(c) => setDraftCrops(prev => ({ ...prev, 'picCrop_235_1': c }))}
                        onImgStatus={(ok, w, h) => setCoverImgStatus(ok ? { state: 'ok', w, h } : { state: 'error' })}
                      />
                    </div>
                    <div className="rounded-lg border bg-muted/30 p-3">
                      <CoverCropEditor
                        label="次图"
                        description="分享卡片缩略图 · 383 × 383"
                        aspect={1}
                        url={draftUrlValid ? normalizeWechatImgUrl(draftUrl) : ''}
                        crop={draftSmallCrop ?? null}
                        onChange={(c) => setDraftCrops(prev => ({ ...prev, 'picCrop_1_1': c }))}
                        onImgStatus={(ok, w, h) => setCoverImgStatus(ok ? { state: 'ok', w, h } : { state: 'error' })}
                      />
                    </div>
                  </div>
                  {/* 会话式确认/取消：草稿仅在确认时提交到正式值（等宽 min-w-24）；左下「移除封面」清空草稿与正式值 */}
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Button
                      variant="outline"
                      className="min-w-24"
                      onClick={() => {
                        setCoverUrl('');
                        setCoverCrops({});
                        setDraftUrl('');
                        setDraftCrops({});
                        setShowCoverSettings(false); // 移除即关闭弹窗（预览区随之回落未设置态）
                      }}
                    >
                      移除封面
                    </Button>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className="min-w-24"
                        onClick={() => setShowCoverSettings(false)}
                      >
                        取消
                      </Button>
                      <Button
                        className="min-w-24"
                        onClick={() => {
                          // 提交时归一为带协议的绝对地址（无协议输入自动补 https:）
                          setCoverUrl(draftUrlValid ? normalizeWechatImgUrl(draftUrl) : draftUrl);
                          setCoverCrops(draftCrops);
                          setShowCoverSettings(false);
                        }}
                      >
                        确认
                      </Button>
                    </div>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
          </div>
        </PanelCard>
    </div>
 </> );
}

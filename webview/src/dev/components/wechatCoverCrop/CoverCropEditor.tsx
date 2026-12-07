/** @jsxImportSource react */
/**
 * 封面裁切编辑器（通用裁图规范，文章预览页与草稿箱共用）。
 *
 * 2026-12-07 站长定：**只按裁切比例成形**——窗格就是裁切比例（2.35:1 一档、1:1 一档），
 * 窗格里看到的是「裁出来的画面」本身，不再把整张原图 contain 进去、也不在窗格里叠取景框
 * （此前两版：①整图 contain + 取景框 ②窗格固定 2.35 + contain，站长都不要）。
 * 交互：窗格内拖动 = 平移取景；滚轮 = 以指针为不动点缩放；四角手柄 = 以对角为锚点缩放。
 * 两个窗格由外层给成同高（宽度按 2.35 : 1 分配），所以两档预览永远等高对齐。
 * 两档不另起叫法（比例徽章已经说明了是哪一档）：label 写用途，description 写尺寸。
 *
 * 归一化体系：crop = [x1, y1, x2, y2]（0–1，相对原图，微信 picCrop 原样值）。
 * 因窗格比例 = 裁切比例，恒有 (x2-x1)/(y2-y1) = aspect / imgAR；crop 为 null（未改过）= 官方默认居中。
 */
import { useEffect, useRef, useState, type PointerEvent, type SyntheticEvent } from 'react'
import { ArrowDownRight, ArrowUpLeft, Crop, Image as ImageIcon } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { COVER_COMBINED_AR, coverDefaultCrop, type CoverCropTuple } from './cropModel'

/** 裁切框最小边长（占原图比例），再小就没有可操作余地了 */
const MIN_CROP = 0.05
/** 滚轮每一格的缩放倍率 */
const WHEEL_STEP = 1.12

export function CoverCropEditor({ label, description, aspect, url, crop, onChange, onImgStatus }: {
  label: string;
  description?: string;
  aspect: number;
  url: string;
  crop: CoverCropTuple | null;
  onChange: (c: CoverCropTuple) => void;
  onImgStatus?: (isOk: boolean, w?: number, h?: number) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [imgAR, setImgAR] = useState(0); // 原图宽高比（w/h）
  const [isImgError, setIsImgError] = useState(false);
  const [cellFocus, setCellFocus] = useState<number | null>(null);
  const [cellDraft, setCellDraft] = useState<string | null>(null);
  const gesture = useRef<{
    mode: string; cx: number; cy: number; orig: CoverCropTuple;
  } | null>(null);
  /** 原生 wheel 监听（React 的 onWheel 是 passive，preventDefault 不生效、会连页面一起滚）读到的最新值 */
  const latest = useRef<{ crop: CoverCropTuple; imgAR: number }>({ crop: [0, 0, 0, 0], imgAR: 0 });

  // 换地址即重试：错误态只对当前 url 生效
  useEffect(() => { setIsImgError(false); }, [url]);
  // 显示/手势基准：用户改过用显式坐标，否则现算默认裁法（普通图官方居中；组合图左/右段）
  const effective: CoverCropTuple = isNotNil(crop)
    ? crop
    : (imgAR > 0 ? coverDefaultCrop(aspect, imgAR) : [0, 0, 0, 0]);

  const cropW = effective[2] - effective[0];
  const cropH = effective[3] - effective[1];
  // 原图铺在窗格里的尺寸/位移（窗格百分比）：窗格 = 裁切框，所以图比窗格大 (1/cropW) 倍
  const imgW = cropW > 0 ? 100 / cropW : 100;
  const imgH = cropH > 0 ? 100 / cropH : 100;
  const imgX = -effective[0] * imgW;
  const imgY = -effective[1] * imgH;

  /** 收敛到合法：保持目标比例、最小 5%、不越界；坐标舍入 6 位小数（微信样例精度）。
   *  drive：'w' 宽驱动（高随动，改宽格），'h' 高驱动（宽随动，改高格） */
  const normalize = (c: CoverCropTuple, drive: 'w' | 'h' = 'w'): CoverCropTuple => {
    const maxW = Math.min(1, aspect / imgAR);
    const maxH = Math.min(1, imgAR / aspect);
    let w = Math.min(Math.max(MIN_CROP, c[2] - c[0]), maxW);
    let h = (w * imgAR) / aspect;
    if (drive === 'h') {
      h = Math.min(Math.max(MIN_CROP, c[3] - c[1]), maxH);
      w = (h * aspect) / imgAR;
    }
    const x = Math.min(Math.max(0, c[0]), 1 - w);
    const y = Math.min(Math.max(0, c[1]), 1 - h);
    const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
    return [r6(x), r6(y), r6(x + w), r6(y + h)];
  };

  /** 以图内某一点（u, v）为不动点缩放到宽度 newW——滚轮缩放与手柄缩放共用 */
  const zoomTo = (newW: number, u: number, v: number, fx: number, fy: number): CoverCropTuple => {
    const maxW = Math.min(1, aspect / imgAR);
    const w = Math.min(Math.max(MIN_CROP, newW), maxW);
    const h = (w * imgAR) / aspect;
    return normalize([u - fx * w, v - fy * h, u - fx * w + w, v - fy * h + h]);
  };
  latest.current = { crop: effective, imgAR };

  const onImageLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth === 0 || img.naturalHeight === 0) return;
    setIsImgError(false);
    const ar = img.naturalWidth / img.naturalHeight;
    setImgAR(ar);
    // 组合封面图（AR≈3.35）：左/右段裁法落成显式坐标——官方居中默认对组合图是错的，
    // 且导出 JSON 需携带（缺失 = 插件侧会按官方居中裁）
    if (isNil(crop) && Math.abs(ar - COVER_COMBINED_AR) < 0.03) {
      onChange(coverDefaultCrop(aspect, ar));
    }
    onImgStatus?.(true, img.naturalWidth, img.naturalHeight);
  }

  /** 手动改一格坐标：宽格宽驱动、高格高驱动；非法输入静默忽略 */
  const commitCell = (i: number, raw: string) => {
    if (imgAR === 0) return;
    const v = Number(raw);
    if (Number.isNaN(v)) return;
    const c = [...effective] as [number, number, number, number];
    c[i] = Math.min(Math.max(0, v), 1);
    onChange(normalize(c, i === 1 || i === 3 ? 'h' : 'w'));
  }

  const beginGesture = (e: PointerEvent<HTMLDivElement>) => {
    const handle = (e.target as HTMLElement).closest('[data-handle]');
    if (isNil(handle)) return;
    gesture.current = {
      mode: defaultTo(handle.getAttribute('data-handle'), 'move'),
      cx: e.clientX, cy: e.clientY, orig: effective,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveGesture = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (isNil(g) || isNil(wrapRef.current) || imgAR === 0) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const dx = (e.clientX - g.cx) / rect.width; // 窗格百分比位移
    const dy = (e.clientY - g.cy) / rect.height;
    const [ox1, oy1, ox2, oy2] = g.orig;
    const ow = ox2 - ox1;
    const oh = oy2 - oy1;
    if (g.mode === 'move') {
      // 平移：图跟着手走，取景在原图上反向移动
      onChange(normalize([ox1 - dx * ow, oy1 - dy * oh, ox2 - dx * ow, oy2 - dy * oh]));
      return;
    }
    // 手柄缩放：锚在对面角，横向位移主导缩放；往外拖放大、往里拖收紧
    const isHasW = g.mode.includes('w');
    const isHasN = g.mode.includes('n');
    const fx = isHasW ? 1 : 0;
    const fy = isHasN ? 1 : 0;
    const anchorU = isHasW ? ox2 : ox1;
    const anchorV = isHasN ? oy2 : oy1;
    const k = 1 + (isHasW ? -dx : dx) / Math.max(ow, 0.001) + (isHasN ? -dy : dy) / Math.max(oh, 0.001);
    if (k > 0.05) onChange(zoomTo(ow / k, anchorU, anchorV, fx, fy));
  };
  const endGesture = () => { gesture.current = null; };

  // 滚轮缩放：指针下的画面点不动。必须原生监听 + passive:false——React 的 onWheel 挂在
  // 根节点上且是 passive，preventDefault 会被忽略，滚轮会连带把外层弹窗/页面一起滚走。
  useEffect(() => {
    const pane = wrapRef.current;
    if (isNil(pane)) return;
    const handler = (e: globalThis.WheelEvent) => {
      const { crop: current, imgAR: ar } = latest.current;
      if (ar === 0) return;
      e.preventDefault();
      const rect = pane.getBoundingClientRect();
      const fx = Math.min(Math.max(0, (e.clientX - rect.left) / rect.width), 1);
      const fy = Math.min(Math.max(0, (e.clientY - rect.top) / rect.height), 1);
      const w = current[2] - current[0];
      const h = current[3] - current[1];
      const u = current[0] + fx * w;
      const v = current[1] + fy * h;
      const nextW = w * (e.deltaY > 0 ? WHEEL_STEP : 1 / WHEEL_STEP);
      const maxW = Math.min(1, aspect / ar);
      const ww = Math.min(Math.max(MIN_CROP, nextW), maxW);
      const hh = (ww * ar) / aspect;
      const x = Math.min(Math.max(0, u - fx * ww), 1 - ww);
      const y = Math.min(Math.max(0, v - fy * hh), 1 - hh);
      const r6 = (val: number) => Math.round(val * 1e6) / 1e6;
      onChange([r6(x), r6(y), r6(x + ww), r6(y + hh)]);
    };
    pane.addEventListener('wheel', handler, { passive: false });
    return () => pane.removeEventListener('wheel', handler);
  }, [aspect, onChange, url, isImgError]);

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
        <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground" style={{ fontFamily: 'var(--expub-code-font-family)' }}>
          {aspect} : 1
        </span>
      </div>
      {url === '' ? (
        <div
          className="flex w-full flex-col items-center justify-center gap-1.5 rounded-md border border-dashed bg-muted/40 text-muted-foreground"
          style={{ aspectRatio: `${aspect} / 1` }}
        >
          <ImageIcon className="size-5 opacity-60" />
          <span className="text-xs">待输入图片地址</span>
        </div>
      ) : (
        <div className="relative w-full touch-none select-none">
          <div
            ref={wrapRef}
            className="relative w-full touch-none overflow-hidden rounded-md border bg-muted/40"
            style={{ aspectRatio: `${aspect} / 1` }}
            onPointerDown={beginGesture}
            onPointerMove={moveGesture}
            onPointerUp={endGesture}
            onPointerCancel={endGesture}
          >
            {isImgError ? (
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
                  className="pointer-events-none absolute max-w-none"
                  style={{ left: `${imgX}%`, top: `${imgY}%`, width: `${imgW}%`, height: `${imgH}%` }}
                  onLoad={onImageLoad}
                  onError={() => { setIsImgError(true); onImgStatus?.(false); }}
                />
                {imgAR === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
                    图片加载中…
                  </div>
                )}
              </>
            )}
            {/* 四角手柄：锚在窗格四角（窗格即裁切框），拖动即以对角为锚缩放 */}
            {imgAR > 0 && (
              <>
                <div data-handle="move" className="absolute inset-0 cursor-move" />
                {(['nw', 'ne', 'se', 'sw'] as const).map(mode => (
                  <span
                    key={mode}
                    data-handle={mode}
                    className={[
                      'absolute z-10 size-3 rounded-full border-2 border-primary bg-white shadow-sm',
                      mode.includes('n') ? '-top-1.5' : '-bottom-1.5',
                      mode.includes('w') ? '-left-1.5' : '-right-1.5',
                      mode === 'nw' || mode === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize',
                    ].join(' ')}
                  />
                ))}
              </>
            )}
          </div>
        </div>
      )}
      {/* 归一化坐标（微信 picCrop 原样值，可直接手改）：左上 (X1, Y1) / 右下 (X2, Y2) 两组，中间断开 */}
      <div className="mt-3 flex gap-3">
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
                    value={cellFocus === i ? defaultTo(cellDraft, '') : String(Number(effective[i].toFixed(4)))}
                    onFocus={() => { setCellFocus(i); setCellDraft(String(Number(effective[i].toFixed(4)))); }}
                    onChange={(e) => setCellDraft(e.target.value)}
                    onBlur={() => {
                      if (isNotNil(cellDraft) && cellDraft.trim() !== '') commitCell(i, cellDraft.trim());
                      setCellFocus(null);
                      setCellDraft(null);
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                    className="h-full w-full min-w-0 flex-1 bg-transparent text-center text-xs outline-none focus-visible:bg-accent/50 disabled:opacity-50 not-first:border-l not-first:border-border"
                    style={{ fontFamily: 'var(--expub-code-font-family)' }}
                  />
                );
              })}
            </div>
            <div className="mt-1 flex items-center justify-center gap-1 text-[11px] text-foreground/70">
              {gi === 0 ? <ArrowUpLeft className="size-3" /> : <ArrowDownRight className="size-3" />}
              <span style={{ fontFamily: 'var(--expub-code-font-family)' }}>{gi === 0 ? '左上 (X1, Y1)' : '右下 (X2, Y2)'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

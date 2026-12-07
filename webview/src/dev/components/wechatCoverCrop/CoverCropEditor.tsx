/** @jsxImportSource react */
/**
 * 封面裁切编辑器（文章预览页与草稿箱共用）：图不动、框动。
 *
 * 2026-12-07 站长定：**两个窗格都是 2.35:1 的图片框，图整个摆在框里不动**；左窗格叠一个 2.35:1 的选择框、
 * 右窗格叠一个 1:1 的选择框，框上八个点（四角 + 四边中点）——拖框身是平移、拖点是改大小，动的始终是框。
 * （此前一版「窗格就是裁切比例、拖的是图」被否：两格各四个点、看着别扭，也看不出自己裁的是原图的哪一块。）
 * 两档用同一种图片框，图在两格里的比例才一样；框外的画面压暗，一眼看得出裁的是哪一块。
 * 两档不另起叫法（比例徽章已经说明了是哪一档）：label 写用途，description 写尺寸。
 *
 * 归一化体系：crop = [x1, y1, x2, y2]（0–1，相对原图，微信 picCrop 原样值）；crop 为 null（未改过）= 官方默认居中。
 * 图在框里的位置、平移 / 拖边 / 拖角 / 缩放的换算都在 cropModel.ts。
 */
import { useEffect, useRef, useState, type PointerEvent, type SyntheticEvent } from 'react'
import { ArrowDownRight, ArrowUpLeft, Crop, Image as ImageIcon } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { cn } from '@shadcn/lib/utils.ts'
import {
  COVER_COMBINED_AR,
  COVER_FRAME_ASPECT,
  COVER_HANDLES,
  COVER_WHEEL_STEP,
  coverClamp01,
  coverDefaultCrop,
  coverDragCorner,
  coverDragEdge,
  coverFrameBoxRect,
  coverMoveBox,
  coverZoomBox,
  isCoverHandle,
  type CoverCropTuple,
  type T_CoverHandle,
} from './cropModel'

/** 八个点各自贴在选择框的哪条边 / 哪个角上 */
const HANDLE_CLASS: Record<Exclude<T_CoverHandle, 'move'>, string> = {
  nw: '-top-1.5 -left-1.5 cursor-nwse-resize',
  n: '-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
  ne: '-top-1.5 -right-1.5 cursor-nesw-resize',
  e: '-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize',
  se: '-bottom-1.5 -right-1.5 cursor-nwse-resize',
  s: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize',
  sw: '-bottom-1.5 -left-1.5 cursor-nesw-resize',
  w: '-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize',
}

const DOT_HANDLES = COVER_HANDLES.filter((handle): handle is Exclude<T_CoverHandle, 'move'> => handle !== 'move')

/** 选择框的描边（内圈压一道暗线，浅色图上也看得见）+ 框外压暗（铺满整个图片框，被框裁掉） */
const BOX_SHADOW = 'inset 0 0 0 1px rgba(0, 0, 0, 0.25), 0 0 0 9999px rgba(0, 0, 0, 0.5)'

export function CoverCropEditor({ label, description, aspect, url, crop, onChange, onImgStatus, emptyHint }: {
  label: string;
  description?: string;
  aspect: number;
  url: string;
  crop: CoverCropTuple | null;
  onChange: (c: CoverCropTuple) => void;
  onImgStatus?: (isOk: boolean, w?: number, h?: number) => void;
  /** 没有地址可画时框里的话；不给写「待输入图片地址」 */
  emptyHint?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [imgAR, setImgAR] = useState(0); // 原图宽高比（w/h）
  const [isImgError, setIsImgError] = useState(false);
  const [cellFocus, setCellFocus] = useState<number | null>(null);
  const [cellDraft, setCellDraft] = useState<string | null>(null);
  const gesture = useRef<{
    mode: T_CoverHandle; cx: number; cy: number; orig: CoverCropTuple; isMoved: boolean;
  } | null>(null);
  /** 原生 wheel 监听（React 的 onWheel 是 passive，preventDefault 不生效、会连页面一起滚）读到的最新值 */
  const latest = useRef<{ crop: CoverCropTuple; imgAR: number }>({ crop: [0, 0, 0, 0], imgAR: 0 });

  // 换地址即重试：错误态只对当前 url 生效
  useEffect(() => { setIsImgError(false); }, [url]);
  // 显示/手势基准：改过用显式坐标，否则现算默认裁法（普通图官方居中；组合图左/右段）
  const effective: CoverCropTuple = isNotNil(crop)
    ? crop
    : (imgAR > 0 ? coverDefaultCrop(aspect, imgAR) : [0, 0, 0, 0]);
  // 选择框在图片框里的位置（框的百分比）
  const box = imgAR > 0 ? coverFrameBoxRect({ crop: effective, imgAR }) : null;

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

  /** 手动改一格坐标：等同于拖那一条边（左上格是左边 / 上边，右下格是右边 / 下边），非法输入静默忽略 */
  const commitCell = (i: number, raw: string) => {
    if (imgAR === 0) return;
    const value = Number(raw);
    if (Number.isNaN(value)) return;
    onChange(coverDragEdge({ aspect, imgAR, crop: effective, edge: i as 0 | 1 | 2 | 3, along: coverClamp01(value) }));
  }

  const beginGesture = (e: PointerEvent<HTMLDivElement>) => {
    const handle = (e.target as HTMLElement).closest('[data-handle]');
    const mode = defaultTo(handle?.getAttribute('data-handle'), '');
    if (!isCoverHandle(mode)) return;
    // 拦下浏览器自己的「按下拖动 = 选字」：不拦的话，拖着点划过下面的坐标框时，框里的数会整排选中高亮。
    // 拦下之后，按下时浏览器默认会做的两件事得自己补上：把焦点从坐标框里挪走（框里打了一半的数随之提交）、清掉已有的选区
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    window.getSelection()?.removeAllRanges();
    gesture.current = { mode, cx: e.clientX, cy: e.clientY, orig: effective, isMoved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveGesture = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (isNil(g) || isNil(wrapRef.current) || imgAR === 0) return;
    // 按下那一刻可能刚把坐标框里的数提交上去：第一次动之前以最新的坐标为准，别拿按下之前的那份算
    if (!g.isMoved) {
      g.isMoved = true;
      g.orig = latest.current.crop;
    }
    const rect = wrapRef.current.getBoundingClientRect();
    // 图片框是 2.35:1：先换算出图在屏幕上的宽高，指针位移才能折成「占原图的比例」
    const imageWidth = rect.width * Math.min(1, imgAR / COVER_FRAME_ASPECT);
    const imageHeight = rect.height * Math.min(1, COVER_FRAME_ASPECT / imgAR);
    const dx = (e.clientX - g.cx) / imageWidth;
    const dy = (e.clientY - g.cy) / imageHeight;
    const [x1, y1, x2, y2] = g.orig;
    const edgeProps = { aspect, imgAR, crop: g.orig };
    const next = g.mode === 'move'
      ? coverMoveBox({ crop: g.orig, dx, dy })
      : g.mode === 'n'
        ? coverDragEdge({ ...edgeProps, edge: 1, along: y1 + dy })
        : g.mode === 's'
          ? coverDragEdge({ ...edgeProps, edge: 3, along: y2 + dy })
          : g.mode === 'w'
            ? coverDragEdge({ ...edgeProps, edge: 0, along: x1 + dx })
            : g.mode === 'e'
              ? coverDragEdge({ ...edgeProps, edge: 2, along: x2 + dx })
              : coverDragCorner({
                aspect, imgAR, crop: g.orig, corner: g.mode,
                px: coverClamp01((g.mode.includes('w') ? x1 : x2) + dx),
                py: coverClamp01((g.mode.includes('n') ? y1 : y2) + dy),
              });
    onChange(next);
  };
  const endGesture = () => { gesture.current = null; };

  // 滚轮缩放选择框（以框的中心为准）。必须原生监听 + passive:false——React 的 onWheel 挂在
  // 根节点上且是 passive，preventDefault 会被忽略，滚轮会连带把外层弹窗/页面一起滚走。
  useEffect(() => {
    const pane = wrapRef.current;
    if (isNil(pane)) return;
    const handler = (e: globalThis.WheelEvent) => {
      const { crop: current, imgAR: ar } = latest.current;
      if (ar === 0) return;
      e.preventDefault();
      onChange(coverZoomBox({ aspect, imgAR: ar, crop: current, scale: e.deltaY > 0 ? 1 / COVER_WHEEL_STEP : COVER_WHEEL_STEP }));
    };
    pane.addEventListener('wheel', handler, { passive: false });
    return () => pane.removeEventListener('wheel', handler);
  }, [aspect, onChange, url, isImgError]);

  return (
    <div className="space-y-2">
      <div className="flex select-none items-center justify-between gap-2">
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
          className="flex w-full select-none flex-col items-center justify-center gap-1.5 rounded-md border border-dashed bg-muted/40 text-muted-foreground"
          style={{ aspectRatio: `${COVER_FRAME_ASPECT} / 1` }}
        >
          <ImageIcon className="size-5 opacity-60" />
          <span className="text-xs">{defaultTo(emptyHint, '待输入图片地址')}</span>
        </div>
      ) : (
        <div className="relative w-full touch-none select-none">
          {/* 图片框：固定 2.35:1；图整个摆在框里（等比缩到放得下、居中），不动 */}
          <div
            ref={wrapRef}
            className="relative w-full touch-none overflow-hidden rounded-md border bg-muted/40"
            style={{ aspectRatio: `${COVER_FRAME_ASPECT} / 1` }}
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
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                  onLoad={onImageLoad}
                  onError={() => { setIsImgError(true); onImgStatus?.(false); }}
                />
                {imgAR === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center bg-muted/60 text-xs text-muted-foreground">
                    图片加载中…
                  </div>
                )}
                {/* 选择框：比例 = 裁切比例，框外压暗；框身拖动平移，八个点拖动改大小 */}
                {isNotNil(box) && (
                  <div
                    data-handle="move"
                    className="absolute cursor-move border-2 border-white"
                    style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%`, boxShadow: BOX_SHADOW }}
                  >
                    {DOT_HANDLES.map((handle) => (
                      <span
                        key={handle}
                        data-handle={handle}
                        className={cn(
                          'absolute z-10 size-3 rounded-full border-2 border-primary bg-white shadow-sm after:absolute after:-inset-1.5 after:content-[""]',
                          HANDLE_CLASS[handle],
                        )}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {/* 归一化坐标（微信 picCrop 原样值，可直接手改）：左上 (X1, Y1) / 右下 (X2, Y2) 两组，中间断开。框外的部分不可选中，选字只能从框里起头 */}
      <div className="mt-3 flex select-none gap-3">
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
            <div className="mt-1 flex select-none items-center justify-center gap-1 text-[11px] text-foreground/70">
              {gi === 0 ? <ArrowUpLeft className="size-3" /> : <ArrowDownRight className="size-3" />}
              <span style={{ fontFamily: 'var(--expub-code-font-family)' }}>{gi === 0 ? '左上 (X1, Y1)' : '右下 (X2, Y2)'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

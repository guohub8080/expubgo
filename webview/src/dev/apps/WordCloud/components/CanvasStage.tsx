/**
 * 右侧交互式 SVG 词云画布舞台：
 * - 点击选中词或叠加插图，SVG 坐标系精确拖拽移动；
 * - Alt+滚轮缩放选中元素，R/Shift+R 旋转 ±15°，方向键微调，Delete 删除，Ctrl/Cmd+Z 撤销；
 * - 选中元素顶部悬浮快捷微调胶囊（改色 / 切背景框 / 旋转 / 缩放 / 置顶 / 删除）；
 * - 画布缩放、平移抓手与适应视口控制条。
 */
import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpToLine,
  Hand,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button'
import { mul, rotate, scale as matScale, translate, type Mat } from '../engine/matrix'
import type { PlacedTag, PlacedTagFrame } from '../engine/engine'
import type { PlacedOverlayImage } from '../types'

interface CanvasStageProps {
  svgHtml: string
  editTags: readonly PlacedTag[]
  placedImages: readonly PlacedOverlayImage[]
  selectedIdx: number
  bg: string
  isBgTransparent: boolean
  isGenerating: boolean
  progress: number
  loadingLabel: string | null
  errorMsg: string | null
  statsText: string
  onSelectIdx: (idx: number) => void
  onMutateTags: (updater: (prev: PlacedTag[]) => PlacedTag[], isRecordUndo: boolean) => void
  onMutateImages: (
    updater: (prev: PlacedOverlayImage[]) => PlacedOverlayImage[],
    isRecordUndo: boolean,
  ) => void
  onDeleteSelected: () => void
  onUndo: () => void
}

function transformTagAroundCenter(tag: PlacedTag, factor: number, degDelta: number): Mat {
  const cx = tag.bbox.x + tag.bbox.width / 2
  const cy = tag.bbox.y + tag.bbox.height / 2
  const rad = (degDelta * Math.PI) / 180
  let op = translate(-cx, -cy)
  if (factor !== 1) op = mul(matScale(factor, factor), op)
  if (degDelta !== 0) op = mul(rotate(rad), op)
  op = mul(translate(cx, cy), op)
  return mul(tag.matrix, op)
}

function toggleFrameOnPlacedTag(tag: PlacedTag, nextKind: 'none' | 'solid' | 'tian' | 'mi'): PlacedTag {
  if (nextKind === 'none') {
    return { ...tag, frame: void 0 }
  }
  if (nextKind === 'solid') {
    const shortSide = Math.min(tag.bbox.width, tag.bbox.height)
    const padX = tag.isVertical ? shortSide * 0.14 : shortSide * 0.2
    const padY = tag.isVertical ? shortSide * 0.18 : shortSide * 0.14
    const fw = tag.bbox.width + padX * 2
    const fh = tag.bbox.height + padY * 2
    const frame: PlacedTagFrame = {
      kind: 'solid',
      x: tag.bbox.x - padX,
      y: tag.bbox.y - padY,
      width: fw,
      height: fh,
      radius: Math.min(fw, fh) * 0.14,
      bgColor: tag.frame?.kind === 'solid' ? tag.frame.bgColor : void 0,
      cellCount: 1,
      isVertical: tag.isVertical,
    }
    return { ...tag, frame }
  }
  const chars = Math.max(1, Array.from(tag.text).length)
  const frame: PlacedTagFrame = {
    kind: 'grid',
    x: tag.bbox.x,
    y: tag.bbox.y,
    width: tag.bbox.width,
    height: tag.bbox.height,
    radius: 0,
    bgColor: defaultTo(tag.frame?.bgColor, '#eef8f6'),
    borderColor: defaultTo(tag.frame?.borderColor, '#334155'),
    gridStyle: nextKind,
    cellCount: chars,
    isVertical: tag.isVertical,
  }
  return { ...tag, frame }
}

export function CanvasStage({
  svgHtml,
  editTags,
  placedImages,
  selectedIdx,
  bg,
  isBgTransparent,
  isGenerating,
  progress,
  loadingLabel,
  errorMsg,
  statsText,
  onSelectIdx,
  onMutateTags,
  onMutateImages,
  onDeleteSelected,
  onUndo,
}: CanvasStageProps) {
  const stageRef = useRef<HTMLDivElement>(null)
  const svgWrapRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isPanMode, setIsPanMode] = useState(false)

  const dragRef = useRef<{
    mode: 'none' | 'pan' | 'word' | 'image'
    idx: number
    startClientX: number
    startClientY: number
    startPanX: number
    startPanY: number
    svgPointX: number
    svgPointY: number
    origMatrix?: Mat
    origImg?: PlacedOverlayImage
    hasMoved: boolean
  }>({
    mode: 'none',
    idx: -1,
    startClientX: 0,
    startClientY: 0,
    startPanX: 0,
    startPanY: 0,
    svgPointX: 0,
    svgPointY: 0,
    hasMoved: false,
  })

  const selectedTag =
    selectedIdx >= 0 && selectedIdx < editTags.length ? editTags[selectedIdx] : null
  const selectedImgIdx = selectedIdx >= 100000 ? selectedIdx - 100000 : -1
  const selectedImg =
    selectedImgIdx >= 0 && selectedImgIdx < placedImages.length
      ? placedImages[selectedImgIdx]
      : null

  const clientToSvgPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgWrapRef.current?.querySelector('svg')
    if (isNil(svg)) return null
    const ctm = svg.getScreenCTM()
    if (isNil(ctm)) return null
    const pt = svg.createSVGPoint()
    pt.x = clientX
    pt.y = clientY
    const inv = pt.matrixTransform(ctm.inverse())
    return { x: inv.x, y: inv.y }
  }

  // 键盘微调与快捷键（避开输入框聚焦态）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = isNotNil(target) ? target.tagName : ''
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        onUndo()
        return
      }
      if (e.key === 'Escape') {
        onSelectIdx(-1)
        return
      }
      if (selectedIdx < 0) return

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        onDeleteSelected()
        return
      }
      const step = e.shiftKey ? 10 : 2
      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault()
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        if (selectedIdx >= 100000) {
          const iIdx = selectedIdx - 100000
          onMutateImages(
            (prev) =>
              prev.map((img, i) => (i === iIdx ? { ...img, x: img.x + dx, y: img.y + dy } : img)),
            true,
          )
        } else {
          onMutateTags(
            (prev) =>
              prev.map((t, i) =>
                i === selectedIdx ? { ...t, matrix: mul(translate(dx, dy), t.matrix) } : t,
              ),
            true,
          )
        }
        return
      }
      if ((e.key === 'r' || e.key === 'R') && selectedIdx < 100000) {
        e.preventDefault()
        const delta = e.shiftKey ? -15 : 15
        onMutateTags(
          (prev) =>
            prev.map((t, i) =>
              i === selectedIdx
                ? { ...t, matrix: transformTagAroundCenter(t, 1, delta), angle: t.angle + delta }
                : t,
            ),
          true,
        )
      }
    }
    globalThis.addEventListener('keydown', onKeyDown)
    return () => globalThis.removeEventListener('keydown', onKeyDown)
  }, [selectedIdx, onUndo, onSelectIdx, onDeleteSelected, onMutateTags, onMutateImages])

  // 全局指针拖动与释放
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const d = dragRef.current
      if (d.mode === 'none') return
      if (d.mode === 'pan') {
        setPan({
          x: d.startPanX + (e.clientX - d.startClientX),
          y: d.startPanY + (e.clientY - d.startClientY),
        })
        return
      }
      const pt = clientToSvgPoint(e.clientX, e.clientY)
      if (isNil(pt)) return
      const dx = pt.x - d.svgPointX
      const dy = pt.y - d.svgPointY
      if (!d.hasMoved && Math.hypot(dx, dy) < 0.25) return

      const shouldPushUndo = !d.hasMoved
      d.hasMoved = true

      if (d.mode === 'word' && isNotNil(d.origMatrix)) {
        const nextMat = mul(translate(dx, dy), d.origMatrix)
        onMutateTags(
          (prev) => prev.map((t, i) => (i === d.idx ? { ...t, matrix: nextMat } : t)),
          shouldPushUndo,
        )
      } else if (d.mode === 'image' && isNotNil(d.origImg)) {
        const orig = d.origImg
        onMutateImages(
          (prev) =>
            prev.map((img, i) =>
              i === d.idx ? { ...img, x: orig.x + dx, y: orig.y + dy } : img,
            ),
          shouldPushUndo,
        )
      }
    }

    const onPointerUp = () => {
      dragRef.current.mode = 'none'
    }

    globalThis.addEventListener('pointermove', onPointerMove)
    globalThis.addEventListener('pointerup', onPointerUp)
    return () => {
      globalThis.removeEventListener('pointermove', onPointerMove)
      globalThis.removeEventListener('pointerup', onPointerUp)
    }
  }, [onMutateTags, onMutateImages])

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 1 || isPanMode) {
      e.preventDefault()
      dragRef.current = {
        mode: 'pan',
        idx: -1,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        svgPointX: 0,
        svgPointY: 0,
        hasMoved: false,
      }
      return
    }

    const target = e.target as Element | null
    const wordEl = target?.closest('[data-widx]')
    if (isNotNil(wordEl)) {
      const idx = Number.parseInt(defaultTo(wordEl.getAttribute('data-widx'), '-1'), 10)
      if (idx >= 0 && idx < editTags.length) {
        onSelectIdx(idx)
        const pt = clientToSvgPoint(e.clientX, e.clientY)
        if (isNotNil(pt)) {
          dragRef.current = {
            mode: 'word',
            idx,
            startClientX: e.clientX,
            startClientY: e.clientY,
            startPanX: pan.x,
            startPanY: pan.y,
            svgPointX: pt.x,
            svgPointY: pt.y,
            origMatrix: editTags[idx].matrix,
            hasMoved: false,
          }
        }
        return
      }
    }

    const imgEl = target?.closest('[data-iidx]')
    if (isNotNil(imgEl)) {
      const idx = Number.parseInt(defaultTo(imgEl.getAttribute('data-iidx'), '-1'), 10)
      if (idx >= 0 && idx < placedImages.length) {
        onSelectIdx(100000 + idx)
        const pt = clientToSvgPoint(e.clientX, e.clientY)
        if (isNotNil(pt)) {
          dragRef.current = {
            mode: 'image',
            idx,
            startClientX: e.clientX,
            startClientY: e.clientY,
            startPanX: pan.x,
            startPanY: pan.y,
            svgPointX: pt.x,
            svgPointY: pt.y,
            origImg: placedImages[idx],
            hasMoved: false,
          }
        }
        return
      }
    }

    onSelectIdx(-1)
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.altKey && selectedIdx >= 0) {
      e.preventDefault()
      const factor = e.deltaY < 0 ? 1.08 : 0.92
      if (selectedIdx >= 100000) {
        const iIdx = selectedIdx - 100000
        onMutateImages(
          (prev) =>
            prev.map((img, i) => {
              if (i !== iIdx) return img
              const nw = Math.max(8, img.w * factor)
              const nh = Math.max(8, img.h * factor)
              return {
                ...img,
                x: img.x + (img.w - nw) / 2,
                y: img.y + (img.h - nh) / 2,
                w: nw,
                h: nh,
              }
            }),
          true,
        )
      } else {
        onMutateTags(
          (prev) =>
            prev.map((t, i) =>
              i === selectedIdx ? { ...t, matrix: transformTagAroundCenter(t, factor, 0) } : t,
            ),
          true,
        )
      }
      return
    }
    if (e.ctrlKey || e.metaKey || isPanMode) {
      e.preventDefault()
      const delta = e.deltaY < 0 ? 1.1 : 0.9
      setZoom((prev) => Math.max(0.35, Math.min(4, prev * delta)))
    }
  }

  const resetViewport = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  const bringSelectedToFront = () => {
    if (selectedIdx < 0 || selectedIdx >= editTags.length - 1) return
    onMutateTags((prev) => {
      const next = prev.slice()
      const [item] = next.splice(selectedIdx, 1)
      next.push(item)
      return next
    }, true)
    onSelectIdx(editTags.length - 1)
  }

  return (
    <div
      ref={stageRef}
      onPointerDown={handleStagePointerDown}
      onWheel={handleWheel}
      className={`relative flex-1 min-w-0 min-h-0 overflow-hidden select-none flex items-center justify-center bg-muted/35 ${
        isPanMode ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
    >
      {/* 选中词顶部悬浮快捷微调栏 */}
      {isNotNil(selectedTag) && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-border bg-card/95 backdrop-blur shadow-md text-xs"
        >
          <span className="font-medium text-foreground max-w-28 truncate px-1">
            {selectedTag.text}
          </span>
          <span className="w-px h-4 bg-border" />
          <input
            type="color"
            value={selectedTag.fill}
            onChange={(e) => {
              const color = e.target.value
              onMutateTags(
                (prev) =>
                  prev.map((t, i) =>
                    i === selectedIdx ? { ...t, fill: color, explicitColor: color, isLocked: true } : t,
                  ),
                true,
              )
            }}
            className="w-5 h-5 rounded border border-border cursor-pointer"
            title="修改当前词颜色"
          />
          <div className="flex items-center gap-0.5 rounded-md bg-muted/60 p-0.5">
            {(
              [
                ['none', '无框'],
                ['solid', '纯色'],
                ['tian', '田'],
                ['mi', '米'],
              ] as const
            ).map(([k, label]) => {
              const isCur =
                (k === 'none' && isNil(selectedTag.frame)) ||
                (k === 'solid' && selectedTag.frame?.kind === 'solid') ||
                (k === 'tian' &&
                  selectedTag.frame?.kind === 'grid' &&
                  selectedTag.frame.gridStyle !== 'mi') ||
                (k === 'mi' &&
                  selectedTag.frame?.kind === 'grid' &&
                  selectedTag.frame.gridStyle === 'mi')
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() =>
                    onMutateTags(
                      (prev) =>
                        prev.map((t, i) => (i === selectedIdx ? toggleFrameOnPlacedTag(t, k) : t)),
                      true,
                    )
                  }
                  className={`px-1.5 py-0.5 rounded text-[11px] transition-colors ${
                    isCur
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <span className="w-px h-4 bg-border" />
          <button
            type="button"
            onClick={() =>
              onMutateTags(
                (prev) =>
                  prev.map((t, i) =>
                    i === selectedIdx ? { ...t, matrix: transformTagAroundCenter(t, 1, -15) } : t,
                  ),
                true,
              )
            }
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            title="逆时针旋转 15° (Shift+R)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onMutateTags(
                (prev) =>
                  prev.map((t, i) =>
                    i === selectedIdx ? { ...t, matrix: transformTagAroundCenter(t, 1, 15) } : t,
                  ),
                true,
              )
            }
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            title="顺时针旋转 15° (R)"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onMutateTags(
                (prev) =>
                  prev.map((t, i) =>
                    i === selectedIdx ? { ...t, matrix: transformTagAroundCenter(t, 0.9, 0) } : t,
                  ),
                true,
              )
            }
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            title="缩小 10%"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onMutateTags(
                (prev) =>
                  prev.map((t, i) =>
                    i === selectedIdx ? { ...t, matrix: transformTagAroundCenter(t, 1.1, 0) } : t,
                  ),
                true,
              )
            }
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            title="放大 10%"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={bringSelectedToFront}
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            title="置顶显示"
          >
            <ArrowUpToLine className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            className="p-1 rounded hover:bg-destructive/15 text-muted-foreground hover:text-destructive"
            title="删除该词 (Delete)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 选中插图悬浮微调栏 */}
      {isNotNil(selectedImg) && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-card/95 backdrop-blur shadow-md text-xs"
        >
          <span className="font-medium text-foreground">已选中插图</span>
          <span className="w-px h-4 bg-border" />
          <button
            type="button"
            onClick={() =>
              onMutateImages(
                (prev) =>
                  prev.map((img, i) =>
                    i === selectedImgIdx
                      ? {
                          ...img,
                          x: img.x + img.w * 0.05,
                          y: img.y + img.h * 0.05,
                          w: img.w * 0.9,
                          h: img.h * 0.9,
                        }
                      : img,
                  ),
                true,
              )
            }
            className="p-1 rounded hover:bg-muted"
            title="缩小 10%"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onMutateImages(
                (prev) =>
                  prev.map((img, i) =>
                    i === selectedImgIdx
                      ? {
                          ...img,
                          x: img.x - img.w * 0.05,
                          y: img.y - img.h * 0.05,
                          w: img.w * 1.1,
                          h: img.h * 1.1,
                        }
                      : img,
                  ),
                true,
              )
            }
            className="p-1 rounded hover:bg-muted"
            title="放大 10%"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteSelected}
            className="p-1 rounded hover:bg-destructive/15 text-muted-foreground hover:text-destructive"
            title="删除该插图"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 加载与生成进度提示 */}
      {(isGenerating || isNotNil(loadingLabel)) && (
        <div className="absolute top-3 right-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/30 bg-card/95 backdrop-blur shadow-sm text-xs text-foreground">
          <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
          <span>{defaultTo(loadingLabel, `排版计算中 ${progress}%`)}</span>
        </div>
      )}

      {/* 错误提示 */}
      {isNotNil(errorMsg) && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 max-w-md px-4 py-2 rounded-lg border border-destructive/40 bg-destructive/10 text-destructive text-xs shadow-sm">
          {errorMsg}
        </div>
      )}

      {/* 词云画板卡片 */}
      <div
        className="transition-transform duration-75 ease-out rounded-xl shadow-lg border border-border/80 overflow-hidden flex items-center justify-center"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          backgroundColor: isBgTransparent ? 'transparent' : bg,
          backgroundImage: isBgTransparent
            ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)'
            : 'none',
          backgroundSize: isBgTransparent ? '16px 16px' : void 0,
          backgroundPosition: isBgTransparent ? '0 0, 0 8px, 8px -8px, -8px 0' : void 0,
        }}
      >
        {svgHtml.length > 0 ? (
          <div
            ref={svgWrapRef}
            className="w-[min(66vw,780px)] h-[min(72vh,620px)] flex items-center justify-center p-4 [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-full [&>svg]:h-full"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        ) : (
          <div className="w-[min(60vw,640px)] h-[min(60vh,460px)] flex flex-col items-center justify-center gap-2 text-muted-foreground text-xs">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
            <span>{defaultTo(loadingLabel, '正在初始化词云引擎…')}</span>
          </div>
        )}
      </div>

      {/* 左下角统计与快捷键提示 */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-3 z-10 flex items-center gap-2 px-3 py-1.5 rounded-full border border-border bg-card/90 backdrop-blur text-[11px] text-muted-foreground shadow-xs"
      >
        <span className="text-foreground font-medium tabular-nums">{statsText}</span>
        <span className="hidden xl:inline text-border">|</span>
        <span className="hidden xl:inline">
          点词拖拽 · Alt+滚轮缩放 · R 旋转 · Delete 删除 · Ctrl+Z 撤销
        </span>
      </div>

      {/* 右下角视口缩放控制条 */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3 right-3 z-10 flex items-center gap-1 p-1 rounded-full border border-border bg-card/90 backdrop-blur shadow-xs"
      >
        <Button
          size="sm"
          variant={isPanMode ? 'default' : 'ghost'}
          className="h-7 w-7 p-0 rounded-full"
          onClick={() => setIsPanMode((v) => !v)}
          title={isPanMode ? '切换回点选拖拽词语' : '抓手平移画布'}
        >
          <Hand className="w-3.5 h-3.5" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 w-7 p-0 rounded-full"
          onClick={() => setZoom((z) => Math.max(0.35, z / 1.15))}
          title="缩小视图"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </Button>
        <span className="text-[11px] font-mono tabular-nums w-10 text-center text-muted-foreground">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 w-7 p-0 rounded-full"
          onClick={() => setZoom((z) => Math.min(4, z * 1.15))}
          title="放大视图"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 w-7 p-0 rounded-full"
          onClick={resetViewport}
          title="适应画布"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  )
}

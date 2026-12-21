/**
 * 右侧交互式 SVG 词云画布舞台（全 shadcn/ui 改造）：
 * - Card / Badge / Button / Tabs / Separator / Tooltip / ColorPickerButton；
 * - 点选拖拽、Alt+滚轮缩放、R/Shift+R 旋转、方向键微调、Delete 删除、Ctrl/Cmd+Z 撤销。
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
import { Badge } from '@shadcn/components/ui/badge'
import { Button } from '@shadcn/components/ui/button'
import { Card } from '@shadcn/components/ui/card'
import { Separator } from '@shadcn/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@shadcn/components/ui/tooltip'
import { ExPubColorPicker } from '@dev/components/colorPicker'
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

function toggleFrameOnPlacedTag(
  tag: PlacedTag,
  nextKind: 'none' | 'solid' | 'tian' | 'mi',
): PlacedTag {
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

function getSelectedFrameKind(tag: PlacedTag): 'none' | 'solid' | 'tian' | 'mi' {
  if (isNil(tag.frame)) return 'none'
  if (tag.frame.kind === 'solid') return 'solid'
  return tag.frame.gridStyle === 'mi' ? 'mi' : 'tian'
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
    <TooltipProvider delayDuration={200}>
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onWheel={handleWheel}
        className={`relative flex-1 min-w-0 min-h-0 overflow-hidden select-none flex items-center justify-center bg-muted/35 ${
          isPanMode ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        {/* 选中词顶部悬浮快捷微调栏（shadcn Card + ColorPickerButton + Tabs + Button + Tooltip） */}
        {isNotNil(selectedTag) && (
          <Card
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex-row items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-card/95 backdrop-blur shadow-md text-xs"
          >
            <Badge variant="secondary" className="max-w-28 truncate text-[11px] font-medium">
              {selectedTag.text}
            </Badge>
            <Separator className="h-4 w-[1px]" />

            <ExPubColorPicker
              value={selectedTag.fill}
              title="当前词语颜色"
              onChange={(color) =>
                onMutateTags(
                  (prev) =>
                    prev.map((t, i) =>
                      i === selectedIdx
                        ? { ...t, fill: color, explicitColor: color, isLocked: true }
                        : t,
                    ),
                  true,
                )
              }
            />

            <Tabs
              value={getSelectedFrameKind(selectedTag)}
              onValueChange={(k) =>
                onMutateTags(
                  (prev) =>
                    prev.map((t, i) =>
                      i === selectedIdx
                        ? toggleFrameOnPlacedTag(t, k as 'none' | 'solid' | 'tian' | 'mi')
                        : t,
                    ),
                  true,
                )
              }
            >
              <TabsList className="h-7 p-0.5">
                <TabsTrigger value="none" className="text-[11px] px-2 py-0.5">
                  无框
                </TabsTrigger>
                <TabsTrigger value="solid" className="text-[11px] px-2 py-0.5">
                  纯色
                </TabsTrigger>
                <TabsTrigger value="tian" className="text-[11px] px-2 py-0.5">
                  田
                </TabsTrigger>
                <TabsTrigger value="mi" className="text-[11px] px-2 py-0.5">
                  米
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Separator className="h-4 w-[1px]" />

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() =>
                    onMutateTags(
                      (prev) =>
                        prev.map((t, i) =>
                          i === selectedIdx
                            ? { ...t, matrix: transformTagAroundCenter(t, 1, -15) }
                            : t,
                        ),
                      true,
                    )
                  }
                >
                  <RotateCcw className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>逆时针旋转 15° (Shift+R)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() =>
                    onMutateTags(
                      (prev) =>
                        prev.map((t, i) =>
                          i === selectedIdx
                            ? { ...t, matrix: transformTagAroundCenter(t, 1, 15) }
                            : t,
                        ),
                      true,
                    )
                  }
                >
                  <RotateCw className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>顺时针旋转 15° (R)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() =>
                    onMutateTags(
                      (prev) =>
                        prev.map((t, i) =>
                          i === selectedIdx
                            ? { ...t, matrix: transformTagAroundCenter(t, 0.9, 0) }
                            : t,
                        ),
                      true,
                    )
                  }
                >
                  <Minus className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>缩小 10%</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() =>
                    onMutateTags(
                      (prev) =>
                        prev.map((t, i) =>
                          i === selectedIdx
                            ? { ...t, matrix: transformTagAroundCenter(t, 1.1, 0) }
                            : t,
                        ),
                      true,
                    )
                  }
                >
                  <Plus className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>放大 10%</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={bringSelectedToFront}
                >
                  <ArrowUpToLine className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>置顶显示</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground hover:text-destructive hover:bg-destructive/15"
                  onClick={onDeleteSelected}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>删除该词 (Delete)</TooltipContent>
            </Tooltip>
          </Card>
        )}

        {/* 选中插图悬浮微调栏 */}
        {isNotNil(selectedImg) && (
          <Card
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex-row items-center gap-1.5 px-3 py-1.5 rounded-full bg-card/95 backdrop-blur shadow-md text-xs"
          >
            <Badge variant="secondary" className="text-[11px]">
              已选中插图
            </Badge>
            <Separator className="h-4 w-[1px]" />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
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
              title="缩小 10%"
            >
              <Minus className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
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
              title="放大 10%"
            >
              <Plus className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground hover:text-destructive hover:bg-destructive/15"
              onClick={onDeleteSelected}
              title="删除该插图"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </Card>
        )}

        {/* 加载与生成进度提示 */}
        {(isGenerating || isNotNil(loadingLabel)) && (
          <Badge
            variant="outline"
            className="absolute top-3 right-3 z-20 gap-2 px-3 py-1.5 rounded-full border-primary/30 bg-card/95 backdrop-blur shadow-sm text-xs font-normal"
          >
            <Loader2 className="size-3.5 text-primary animate-spin" />
            <span>{defaultTo(loadingLabel, `排版计算中 ${progress}%`)}</span>
          </Badge>
        )}

        {/* 错误提示 */}
        {isNotNil(errorMsg) && (
          <Card className="absolute top-14 left-1/2 -translate-x-1/2 z-20 max-w-md px-4 py-2 border-destructive/40 bg-destructive/10 text-destructive text-xs shadow-sm">
            {errorMsg}
          </Card>
        )}

        {/* 词云画板卡片 */}
        <Card
          className="transition-transform duration-75 ease-out py-0 gap-0 shadow-lg overflow-hidden items-center justify-center"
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
              className="w-[min(64vw,760px)] h-[min(72vh,620px)] flex items-center justify-center p-4 [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{ __html: svgHtml }}
            />
          ) : (
            <div className="w-[min(60vw,640px)] h-[min(60vh,460px)] flex flex-col items-center justify-center gap-2 text-muted-foreground text-xs">
              <Loader2 className="size-6 animate-spin text-primary" />
              <span>{defaultTo(loadingLabel, '正在初始化词云引擎…')}</span>
            </div>
          )}
        </Card>

        {/* 左下角统计与快捷键提示 */}
        <Card
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-3 z-10 flex-row items-center gap-2 px-3 py-1.5 rounded-full bg-card/90 backdrop-blur text-[11px] text-muted-foreground shadow-xs"
        >
          <span className="text-foreground font-medium tabular-nums">{statsText}</span>
          <Separator className="hidden xl:block h-3.5 w-[1px]" />
          <span className="hidden xl:inline">
            点词拖拽 · Alt+滚轮缩放 · R 旋转 · Delete 删除 · Ctrl+Z 撤销
          </span>
        </Card>

        {/* 右下角视口缩放控制条 */}
        <Card
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 right-3 z-10 flex-row items-center gap-1 p-1 rounded-full bg-card/90 backdrop-blur shadow-xs"
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon-xs"
                variant={isPanMode ? 'default' : 'ghost'}
                className="size-7 rounded-full"
                onClick={() => setIsPanMode((v) => !v)}
              >
                <Hand className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{isPanMode ? '切换回点选拖拽词语' : '抓手平移画布'}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon-xs"
                variant="ghost"
                className="size-7 rounded-full"
                onClick={() => setZoom((z) => Math.max(0.35, z / 1.15))}
              >
                <ZoomOut className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>缩小视图</TooltipContent>
          </Tooltip>

          <span className="text-[11px] font-mono tabular-nums w-10 text-center text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon-xs"
                variant="ghost"
                className="size-7 rounded-full"
                onClick={() => setZoom((z) => Math.min(4, z * 1.15))}
              >
                <ZoomIn className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>放大视图</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon-xs"
                variant="ghost"
                className="size-7 rounded-full"
                onClick={resetViewport}
              >
                <Maximize2 className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>适应画布</TooltipContent>
          </Tooltip>
        </Card>
      </div>
    </TooltipProvider>
  )
}

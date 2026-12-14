/** @jsxImportSource react */
/**
 * 微信图片弹出模拟查看器（页面级恒挂载，单图模式）：
 * - 触发过滤与源站协议同源（resolvePreviewableImgSrc）：过滤 opacity:0 长按层（如二维码）、
 *   <a href> 超链接图、<48px 小图标/角标与空 src，兼容微信 data-src；
 * - 弹窗 <img> 强制 referrerPolicy="no-referrer"，保证 Tauri 桌面端 / 无扩展环境下微信图床直通；
 * - 交互对齐微信：单击图片或背景任意处关闭（拖拽平移不误关）、双击图片在 100% ⇄ 200% 间切换、
 *   打开时主动夺回焦点使跨 iframe（html-dev）下 Esc 立即生效；
 * - 布局告别 CSS zoom 与 Flex 居中裁顶死穴：采用真实像素宽高 + flex 子项 m-auto，
 *   默认「微信适应」对普通图居中一屏、对竖长图按阅读宽铺开并从顶部顺滑纵向滚动。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import { resolvePreviewableImgSrc } from '@guohub8080/expub-tool/protocol'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { useArticleViewerStore } from '../../store/useArticleViewerStore'
import { IMG_POP_SIM_OPEN_EVENT } from './events'

type T_ImgPopBg = 'black-trans' | 'white-trans' | 'black' | 'white' | 'gray'
type T_ImgPopFit = 'wechat' | 'contain' | 'actual'

const SINGLE_CLICK_CLOSE_DELAY_MS = 180
const DRAG_THRESHOLD_PX = 6
const LONG_IMG_RATIO_THRESHOLD = 1.8
const WECHAT_LONG_IMG_MAX_WIDTH = 720

export function ImgPopSim() {
  const { isImgPopSim, previewContentRef } = useArticleViewerStore()

  const [isMounted, setIsMounted] = useState(false)
  const [imgPopSrc, setImgPopSrc] = useState<string | null>(null)
  const [imgPopBg, setImgPopBg] = useState<T_ImgPopBg>('black-trans')
  const [imgPopFit, setImgPopFit] = useState<T_ImgPopFit>('wechat')
  const [imgPopZoom, setImgPopZoom] = useState(100)
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null)
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 1200, h: 760 })

  const dialogRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const singleClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null)
  const isDraggedRef = useRef(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  const clearPendingSingleClick = useCallback(() => {
    if (isNotNil(singleClickTimerRef.current)) {
      clearTimeout(singleClickTimerRef.current)
      singleClickTimerRef.current = null
    }
  }, [])

  const closeViewer = useCallback(() => {
    clearPendingSingleClick()
    setImgPopSrc(null)
    setNaturalSize(null)
  }, [clearPendingSingleClick])

  const openWithSrc = useCallback(
    (nextSrc: string) => {
      clearPendingSingleClick()
      setNaturalSize(null)
      setImgPopZoom(100)
      setImgPopFit('wechat')
      setImgPopSrc(nextSrc)
    },
    [clearPendingSingleClick],
  )

  useEffect(() => () => clearPendingSingleClick(), [clearPendingSingleClick])

  // 本地 DOM 预览区点击监听 + 跨 iframe 自定义事件监听
  useEffect(() => {
    if (!isImgPopSim) {
      closeViewer()
      return
    }
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented) return
      const root = previewContentRef.current
      if (isNil(root)) return
      const target = e.target
      if (!(target instanceof Element) || !root.contains(target)) return
      const img = target.closest('img')
      if (!(img instanceof HTMLImageElement) || !root.contains(img)) return
      const resolvedSrc = resolvePreviewableImgSrc(img)
      if (isNil(resolvedSrc)) return
      e.preventDefault()
      openWithSrc(resolvedSrc)
    }

    const onExternalOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ src?: unknown }>).detail
      const rawSrc = detail?.src
      if (isString(rawSrc) && rawSrc.trim() !== '') {
        openWithSrc(rawSrc.trim())
      }
    }

    document.addEventListener('click', onClick, false)
    window.addEventListener(IMG_POP_SIM_OPEN_EVENT, onExternalOpen)
    return () => {
      document.removeEventListener('click', onClick, false)
      window.removeEventListener(IMG_POP_SIM_OPEN_EVENT, onExternalOpen)
    }
  }, [isImgPopSim, previewContentRef, openWithSrc, closeViewer])

  // 打开查看器时：夺回跨 iframe 键盘焦点、重置滚动条到顶，并绑定全局 Esc
  useEffect(() => {
    if (isNil(imgPopSrc)) return
    window.focus()
    dialogRef.current?.focus({ preventScroll: true })
    if (isNotNil(viewportRef.current)) {
      viewportRef.current.scrollTop = 0
      viewportRef.current.scrollLeft = 0
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeViewer()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [imgPopSrc, closeViewer])

  // 实时跟踪图片可视容器尺寸，用于计算精确渲染宽高
  useEffect(() => {
    if (isNil(imgPopSrc)) return
    const el = viewportRef.current
    if (isNil(el)) return

    const syncViewport = () => {
      const w = Math.max(160, el.clientWidth - 32)
      const h = Math.max(160, el.clientHeight - 32)
      setViewportSize({ w, h })
    }
    syncViewport()
    const ro = new ResizeObserver(syncViewport)
    ro.observe(el)
    return () => ro.disconnect()
  }, [imgPopSrc])

  // 切换显示模式或图片首次测出尺寸时回到顶部（长图从头看起）
  useEffect(() => {
    if (isNotNil(viewportRef.current)) {
      viewportRef.current.scrollTop = 0
    }
  }, [imgPopFit, naturalSize?.w, naturalSize?.h])

  const renderedDims = useMemo<{ width: number; height: number } | null>(() => {
    if (isNil(naturalSize) || naturalSize.w <= 0 || naturalSize.h <= 0) return null
    const { w: natW, h: natH } = naturalSize
    const { w: availW, h: availH } = viewportSize
    const ratio = natH / natW

    let baseW = natW
    let baseH = natH

    if (imgPopFit === 'contain') {
      const scale = Math.min(availW / natW, availH / natH)
      baseW = natW * scale
      baseH = natH * scale
    } else if (imgPopFit === 'actual') {
      baseW = natW
      baseH = natH
    } else {
      // 微信适应：竖长图按舒适阅读宽铺开供上下滚动；普通图适应一屏且小图不强行拉糊
      const isLongImage = ratio >= LONG_IMG_RATIO_THRESHOLD && natH > availH
      if (isLongImage) {
        baseW = Math.min(availW, natW, WECHAT_LONG_IMG_MAX_WIDTH)
        baseH = baseW * ratio
      } else {
        const scale = Math.min(availW / natW, availH / natH, 1)
        baseW = natW * scale
        baseH = natH * scale
      }
    }

    const factor = imgPopZoom / 100
    return {
      width: Math.max(24, Math.round(baseW * factor)),
      height: Math.max(24, Math.round(baseH * factor)),
    }
  }, [naturalSize, viewportSize, imgPopFit, imgPopZoom])

  if (!isMounted || !isImgPopSim || isNil(imgPopSrc)) return null

  const bgClass =
    imgPopBg === 'black-trans'
      ? 'bg-black/90'
      : imgPopBg === 'white-trans'
        ? 'bg-white/90'
        : imgPopBg === 'black'
          ? 'bg-black'
          : imgPopBg === 'white'
            ? 'bg-white'
            : 'bg-neutral-500'

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-label="图片查看器（单击关闭，双击缩放）"
      className={`fixed inset-0 z-[10000] flex flex-col cursor-zoom-out outline-none transition-colors ${bgClass}`}
      onPointerDown={(e) => {
        pointerStartRef.current = { x: e.clientX, y: e.clientY }
        isDraggedRef.current = false
      }}
      onPointerMove={(e) => {
        const start = pointerStartRef.current
        if (isNil(start) || isDraggedRef.current) return
        if (
          Math.abs(e.clientX - start.x) > DRAG_THRESHOLD_PX ||
          Math.abs(e.clientY - start.y) > DRAG_THRESHOLD_PX
        ) {
          isDraggedRef.current = true
        }
      }}
      onClick={() => {
        if (isDraggedRef.current) return
        closeViewer()
      }}
    >
      {/* 滚动视口：不加 items-center/justify-center，靠子图 m-auto 实现「小图居中、大图/长图溢出从 (0,0) 完整可滚」 */}
      <div
        ref={viewportRef}
        className="flex min-h-0 flex-1 overflow-auto p-4"
      >
        <img
          src={imgPopSrc}
          referrerPolicy="no-referrer"
          alt=""
          draggable={false}
          onLoad={(ev) => {
            const el = ev.currentTarget
            if (el.naturalWidth > 0 && el.naturalHeight > 0) {
              setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight })
            }
          }}
          style={
            isNotNil(renderedDims)
              ? { width: `${renderedDims.width}px`, height: `${renderedDims.height}px` }
              : { maxWidth: '100%', maxHeight: '100%' }
          }
          className="m-auto block max-w-none shrink-0 select-none"
          onClick={(e) => {
            e.stopPropagation()
            if (isDraggedRef.current) return
            clearPendingSingleClick()
            singleClickTimerRef.current = setTimeout(() => {
              singleClickTimerRef.current = null
              closeViewer()
            }, SINGLE_CLICK_CLOSE_DELAY_MS)
          }}
          onDoubleClick={(e) => {
            e.stopPropagation()
            clearPendingSingleClick()
            setImgPopZoom((prev) => (prev === 100 ? 200 : 100))
          }}
        />
      </div>

      {/* 右上角关闭钮 */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          closeViewer()
        }}
        aria-label="关闭图片"
        className="absolute right-4 top-4 z-10 flex size-9 cursor-pointer items-center justify-center rounded-full bg-black/50 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/70"
      >
        <X className="size-5" />
      </button>

      {/* 底部工具条：底色检查 + 尺寸模式（微信适应 / 整图一屏 / 1:1 原图）+ 缩放滑块 */}
      <div
        className="mb-6 flex flex-wrap items-center justify-center gap-1 self-center rounded-full bg-black/75 px-3 py-1.5 backdrop-blur-sm"
        onClick={(e) => e.stopPropagation()}
      >
        {(
          [
            ['black-trans', '黑半透'],
            ['white-trans', '白半透'],
            ['black', '纯黑'],
            ['white', '纯白'],
            ['gray', '中性灰'],
          ] as const
        ).map(([key, name]) => (
          <button
            key={key}
            type="button"
            onClick={() => setImgPopBg(key)}
            className={`cursor-pointer rounded-full px-2.5 py-2 text-xs leading-none transition-colors ${
              imgPopBg === key ? 'bg-white font-medium text-black' : 'text-white/80 hover:bg-white/15'
            }`}
          >
            {name}
          </button>
        ))}

        <div className="mx-1 h-5 w-px bg-white/25" />

        {(
          [
            ['wechat', '微信适应'],
            ['contain', '整图一屏'],
            ['actual', '1:1 原图'],
          ] as const
        ).map(([key, name]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setImgPopFit(key)
              setImgPopZoom(100)
            }}
            className={`cursor-pointer rounded-full px-2.5 py-2 text-xs leading-none transition-colors ${
              imgPopFit === key ? 'bg-white font-medium text-black' : 'text-white/80 hover:bg-white/15'
            }`}
          >
            {name}
          </button>
        ))}

        <div className="mx-1 h-5 w-px bg-white/25" />

        <div className="flex items-center gap-2 px-1">
          <span className="select-none text-xs leading-none text-white/80">缩放</span>
          <Slider
            value={[imgPopZoom]}
            onValueChange={(value: number[]) => setImgPopZoom(defaultTo(value[0], 100))}
            min={50}
            max={300}
            step={10}
            className="w-28"
            aria-label="图片缩放"
          />
          <button
            type="button"
            onClick={() => setImgPopZoom(100)}
            title="重置为 100%"
            className="w-11 cursor-pointer text-right text-xs leading-none text-white/80 tabular-nums transition-colors hover:text-white"
          >
            {imgPopZoom}%
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

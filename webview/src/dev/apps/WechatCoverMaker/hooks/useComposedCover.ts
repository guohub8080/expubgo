/**
 * 成品：两格都有图时拼出来。画布就是预览那一张，导出直接从上面取。
 * 拖动裁剪框时画布每一下都重画（跟手）；PNG 只在手停下片刻后生成一次，没备好之前不给出手。
 * 两格里有一格取不到像素（浏览器里的微信图）时画布照样画得出——看得了、导不出，所以有没有 PNG 另算。
 */
import { useEffect, useRef, useState } from 'react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import type { CoverCropTuple } from '@dev/components/wechatCoverCrop/cropModel'
import { canvasToPng, composeCoverCanvas, coverOutputSpec, type I_CoverOutputSpec } from '../compose'
import type { I_SlotImage } from '../slotImage'

/** 拼图要的一格：图 + 裁剪框 */
export interface I_CoverSegment {
  image: I_SlotImage
  crop: CoverCropTuple
}

/** 手停下多久才生成 PNG（毫秒） */
const PNG_SETTLE_MS = 200

/** 这一格能不能导出：有图、有框、取得到像素 */
export function isExportableSegment(segment: I_CoverSegment | null): segment is I_CoverSegment {
  return isNotNil(segment) && segment.image.isReadable
}

/** 一格里有图、有框就是一格；还差一样就是 null */
export function segmentOf(props: { image: I_SlotImage | null; crop: CoverCropTuple | null }): I_CoverSegment | null {
  return isNil(props.image) || isNil(props.crop) ? null : { image: props.image, crop: props.crop }
}

export function useComposedCover(props: { left: I_CoverSegment | null; right: I_CoverSegment | null }) {
  /** 成品画布：显示层把它画出来，这里往里画 */
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [spec, setSpec] = useState<I_CoverOutputSpec | null>(null)
  /** 导出用的 PNG；null = 还没拼出来、有一格导不了，或正在等手停下 */
  const [png, setPng] = useState<Blob | null>(null)
  const { left, right } = props
  const isExportable = isExportableSegment(left) && isExportableSegment(right)

  useEffect(() => {
    const canvas = canvasRef.current
    if (isNil(canvas) || isNil(left) || isNil(right)) {
      setSpec(null)
      setPng(null)
      return
    }
    const nextSpec = coverOutputSpec({
      left: { imageWidth: left.image.width, imageHeight: left.image.height, crop: left.crop },
      right: { imageWidth: right.image.width, imageHeight: right.image.height, crop: right.crop },
    })
    composeCoverCanvas({
      canvas,
      spec: nextSpec,
      left: { element: left.image.element, imageWidth: left.image.width, imageHeight: left.image.height, crop: left.crop },
      right: { element: right.image.element, imageWidth: right.image.width, imageHeight: right.image.height, crop: right.crop },
    })
    setSpec(nextSpec)
    setPng(null)
    if (!isExportable) return
    let isCancelled = false
    const timer = window.setTimeout(() => {
      canvasToPng({ canvas }).then(
        (blob) => { if (!isCancelled) setPng(blob) },
        () => { if (!isCancelled) setPng(null) },
      )
    }, PNG_SETTLE_MS)
    return () => {
      isCancelled = true
      window.clearTimeout(timer)
    }
  }, [left, right, isExportable])

  return { canvasRef, spec, png, isExportable }
}

/** 拼好的成品（下面按这个形状传给显示层） */
export type T_ComposedCover = ReturnType<typeof useComposedCover>

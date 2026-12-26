/**
 * 多通道高命中率二维码识别引擎（全离线本地解码）：
 * 1. 优先尝试浏览器原生 BarcodeDetector（支持倾斜与单图多码）；
 * 2. 走 jsQR 双反色全图解码（attemptBoth 兼容深色反白二维码）；
 * 3. 超大截图自动缩图 + 灰度对比度增强 + 四象限/中心区域切片二次探测，提升整屏截图里小二维码的识别率。
 */
import jsQR from 'jsqr'
import { isFunction, isNil, isNotNil } from 'es-toolkit/predicate'
import type { I_QrCornerPoint, I_QrDecodedItem } from '../types'

interface I_BarcodeDetectorResult {
  rawValue?: string
  cornerPoints?: Array<{ x: number; y: number }>
}

interface I_BarcodeDetectorInstance {
  detect: (source: CanvasImageSource) => Promise<I_BarcodeDetectorResult[]>
}

interface I_BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): I_BarcodeDetectorInstance
}

export interface I_QrDecodeOutput {
  items: I_QrDecodedItem[]
  imageWidth: number
  imageHeight: number
  previewDataUrl: string
}

function getBarcodeDetectorCtor(): I_BarcodeDetectorCtor | null {
  const globalObj = globalThis as unknown as { BarcodeDetector?: unknown }
  if (isFunction(globalObj.BarcodeDetector)) {
    return globalObj.BarcodeDetector as unknown as I_BarcodeDetectorCtor
  }
  return null
}

function toFourCorners(
  pts?: Array<{ x: number; y: number }>,
): [I_QrCornerPoint, I_QrCornerPoint, I_QrCornerPoint, I_QrCornerPoint] | null {
  if (!isNotNil(pts) || pts.length < 4) return null
  return [
    { x: pts[0].x, y: pts[0].y },
    { x: pts[1].x, y: pts[1].y },
    { x: pts[2].x, y: pts[2].y },
    { x: pts[3].x, y: pts[3].y },
  ]
}

function runJsQrOnRegion(props: {
  source: HTMLCanvasElement
  sx: number
  sy: number
  sw: number
  sh: number
  scale?: number
  enhanceContrast?: boolean
}): I_QrDecodedItem | null {
  const { source, sx, sy, sw, sh, scale = 1, enhanceContrast = false } = props
  const targetW = Math.max(1, Math.round(sw * scale))
  const targetH = Math.max(1, Math.round(sh * scale))
  const canvas = document.createElement('canvas')
  canvas.width = targetW
  canvas.height = targetH
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (isNil(ctx)) return null

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH)
  const imageData = ctx.getImageData(0, 0, targetW, targetH)

  if (enhanceContrast) {
    const data = imageData.data
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      const boosted = lum < 128 ? Math.max(0, lum * 0.55) : Math.min(255, 255 - (255 - lum) * 0.55)
      data[i] = boosted
      data[i + 1] = boosted
      data[i + 2] = boosted
      data[i + 3] = 255
    }
  }

  const decoded = jsQR(imageData.data, targetW, targetH, {
    inversionAttempts: 'attemptBoth',
  })
  if (isNil(decoded) || decoded.data === '') return null

  const invScale = 1 / scale
  const loc = decoded.location
  return {
    raw: decoded.data,
    engine: 'jsqr',
    corners: [
      { x: sx + loc.topLeftCorner.x * invScale, y: sy + loc.topLeftCorner.y * invScale },
      { x: sx + loc.topRightCorner.x * invScale, y: sy + loc.topRightCorner.y * invScale },
      { x: sx + loc.bottomRightCorner.x * invScale, y: sy + loc.bottomRightCorner.y * invScale },
      { x: sx + loc.bottomLeftCorner.x * invScale, y: sy + loc.bottomLeftCorner.y * invScale },
    ],
  }
}

async function decodeCanvas(canvas: HTMLCanvasElement): Promise<I_QrDecodeOutput> {
  const width = canvas.width
  const height = canvas.height
  const previewDataUrl = canvas.toDataURL('image/png')
  const items: I_QrDecodedItem[] = []
  const seen = new Set<string>()

  const pushUnique = (item: I_QrDecodedItem | null) => {
    if (isNil(item) || item.raw === '' || seen.has(item.raw)) return
    seen.add(item.raw)
    items.push(item)
  }

  // Pass 1：原生 BarcodeDetector（若运行环境支持，能一图识别多个倾斜二维码）
  const DetectorCtor = getBarcodeDetectorCtor()
  if (isNotNil(DetectorCtor)) {
    try {
      const detector = new DetectorCtor({ formats: ['qr_code'] })
      const detected = await detector.detect(canvas)
      for (const entry of detected) {
        if (isNotNil(entry.rawValue) && entry.rawValue !== '') {
          pushUnique({
            raw: entry.rawValue,
            corners: toFourCorners(entry.cornerPoints),
            engine: 'barcode-detector',
          })
        }
      }
    } catch {
      // 某些平台虽暴露构造器但不支持 qr_code，静默回落到 jsQR
    }
  }

  if (items.length > 0) {
    return { items, imageWidth: width, imageHeight: height, previewDataUrl }
  }

  // Pass 2：jsQR 全图扫描（超大图先限 1400px 提速且减噪）
  const maxDim = Math.max(width, height)
  const initialScale = maxDim > 1400 ? 1400 / maxDim : 1
  pushUnique(runJsQrOnRegion({ source: canvas, sx: 0, sy: 0, sw: width, sh: height, scale: initialScale }))

  // Pass 3：若原始尺寸未缩过或未命中，尝试更高缩放 / 对比度增强 / 1000px 降采样
  if (items.length === 0 && initialScale < 1) {
    pushUnique(runJsQrOnRegion({ source: canvas, sx: 0, sy: 0, sw: width, sh: height, scale: 1 }))
  }
  if (items.length === 0) {
    const midScale = maxDim > 900 ? 900 / maxDim : 1
    pushUnique(
      runJsQrOnRegion({
        source: canvas,
        sx: 0,
        sy: 0,
        sw: width,
        sh: height,
        scale: midScale,
        enhanceContrast: true,
      }),
    )
  }

  // Pass 4：整屏截图里小二维码兜底——切中心区与四个象限（含 15% 重叠防切坏边界）
  if (items.length === 0 && maxDim >= 360) {
    const halfW = Math.round(width * 0.58)
    const halfH = Math.round(height * 0.58)
    const rightX = Math.max(0, width - halfW)
    const bottomY = Math.max(0, height - halfH)
    const centerX = Math.round((width - halfW) / 2)
    const centerY = Math.round((height - halfH) / 2)

    const regions = [
      { sx: centerX, sy: centerY, sw: halfW, sh: halfH },
      { sx: 0, sy: 0, sw: halfW, sh: halfH },
      { sx: rightX, sy: 0, sw: halfW, sh: halfH },
      { sx: 0, sy: bottomY, sw: halfW, sh: halfH },
      { sx: rightX, sy: bottomY, sw: halfW, sh: halfH },
    ]
    for (const reg of regions) {
      pushUnique(runJsQrOnRegion({ source: canvas, ...reg }))
      if (items.length > 0) break
    }
  }

  return { items, imageWidth: width, imageHeight: height, previewDataUrl }
}

export async function decodeQrFromCanvas(canvas: HTMLCanvasElement): Promise<I_QrDecodeOutput> {
  return decodeCanvas(canvas)
}

/** 从浏览器 File / Blob 解码二维码 */
export async function decodeQrFromBlob(blob: Blob): Promise<I_QrDecodeOutput> {
  const objectUrl = URL.createObjectURL(blob)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('无法解析该图片文件'))
      el.src = objectUrl
    })
    const width = img.naturalWidth || img.width
    const height = img.naturalHeight || img.height
    if (width <= 0 || height <= 0) {
      throw new Error('图片尺寸为空，无法识别')
    }
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (isNil(ctx)) throw new Error('无法创建 Canvas 2D 上下文')
    ctx.drawImage(img, 0, 0, width, height)
    return decodeCanvas(canvas)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/** 从原始 RGBA 像素（如 Tauri 原生剪贴板 readImage()）直接解码二维码 */
export async function decodeQrFromRgba(props: {
  rgba: Uint8Array
  width: number
  height: number
}): Promise<I_QrDecodeOutput> {
  const { rgba, width, height } = props
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    throw new Error('剪贴板图像数据不完整')
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (isNil(ctx)) throw new Error('无法创建 Canvas 2D 上下文')
  const imageData = ctx.createImageData(width, height)
  imageData.data.set(rgba.subarray(0, width * height * 4))
  ctx.putImageData(imageData, 0, 0)
  return decodeCanvas(canvas)
}

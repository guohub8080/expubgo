/**
 * 量图片的宽高比（等高排布要知道每张图多宽）。素材接口不返回图片尺寸，只能加载后量。
 * 量过的按地址记在内存里（本次运行期间有效），再看同一张图不用重量；
 * 没量过的在后台加载，量到一张通知一张。
 */
import { useEffect, useState } from 'react'
import { defaultTo } from 'es-toolkit/compat'

/** 等全部量完最多等这么久；超时先按占位比例排，量到再调整 */
const MEASURE_WAIT_MS = 700

const ratioCache = new Map<string, number>()
const brokenUrls = new Set<string>()
const inflightUrls = new Set<string>()
const listeners = new Set<() => void>()

function notifyListeners(): void {
  for (const listener of listeners) listener()
}

/** 后台加载一张图并记下宽高比；加载失败记作坏图（按 1:1 占位） */
function measure(url: string): void {
  if (url === '' || ratioCache.has(url) || inflightUrls.has(url)) return
  inflightUrls.add(url)
  const image = new Image()
  // 图床按来源放行：带了来源只给占位图
  image.referrerPolicy = 'no-referrer'
  image.onload = () => {
    inflightUrls.delete(url)
    ratioCache.set(url, image.naturalHeight > 0 ? image.naturalWidth / image.naturalHeight : 1)
    notifyListeners()
  }
  image.onerror = () => {
    inflightUrls.delete(url)
    brokenUrls.add(url)
    ratioCache.set(url, 1)
    notifyListeners()
  }
  image.src = url
}

/** 把一张图记作坏图（排布里的 <img> 自己加载失败时用，占位比例 1:1） */
export function markImageBroken(url: string): void {
  if (url === '' || brokenUrls.has(url)) return
  brokenUrls.add(url)
  if (!ratioCache.has(url)) ratioCache.set(url, 1)
  notifyListeners()
}

/**
 * 一组图片的宽高比。ratioOf：没量到的先按 1 给；
 * isReady：全部量到了，或者已经等够了先排（之后量到会自动重排）。
 */
export function useImageRatios(urls: string[]): { ratioOf: (url: string) => number; isBroken: (url: string) => boolean; isReady: boolean } {
  const [, setVersion] = useState(0)
  const [isTimedOut, setIsTimedOut] = useState(false)
  const key = urls.join('\n')

  useEffect(() => {
    const bump = () => setVersion((version) => version + 1)
    listeners.add(bump)
    return () => { listeners.delete(bump) }
  }, [])

  useEffect(() => {
    setIsTimedOut(false)
    for (const url of urls) measure(url)
    const timer = setTimeout(() => setIsTimedOut(true), MEASURE_WAIT_MS)
    return () => clearTimeout(timer)
    // urls 每次渲染都是新数组，按内容判断变没变
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const isMeasured = urls.every((url) => url === '' || ratioCache.has(url))
  return {
    ratioOf: (url) => defaultTo(ratioCache.get(url), 1),
    isBroken: (url) => brokenUrls.has(url),
    isReady: urls.length === 0 || isMeasured || isTimedOut,
  }
}

/** 提前量一批图的宽高比（翻页前把下一页量好，翻过去直接摆） */
export function prefetchImageRatios(urls: string[]): void {
  for (const url of urls) measure(url)
}

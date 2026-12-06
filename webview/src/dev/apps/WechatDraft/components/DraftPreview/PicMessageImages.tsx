/** @jsxImportSource react */
/**
 * 图片消息的图片：按素材 id 经官方素材接口取回二进制，转成本地地址显示。
 * 结果按「账号:素材」缓存在模块里（本地地址不回收——一篇图片消息最多 20 张，量很小），
 * 同一张图在篇目间来回切时不重复取。取不回来的格子显示占位；首张取不到用封面地址顶上。
 */
import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { fetchWechatMaterialBytes } from '@dev/wechatApi'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import type { T_DraftBox } from '../../hooks/useDraftBox'

const objectUrlCache = new Map<string, Promise<string | null>>()

function loadMaterialImage(account: I_WechatApiAccount, mediaId: string): Promise<string | null> {
  const cacheKey = `${account.id}:${mediaId}`
  const cached = objectUrlCache.get(cacheKey)
  if (isNotNil(cached)) return cached
  const request = fetchWechatMaterialBytes({ account, mediaId }).then((result) => {
    if ('error' in result || result.value.data.byteLength === 0) return null
    const { data, contentType } = result.value
    const blob = new Blob([data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer], { type: contentType })
    return URL.createObjectURL(blob)
  })
  objectUrlCache.set(cacheKey, request)
  return request
}

export default function PicMessageImages({ box, imageMediaIds, fallbackUrl }: { box: T_DraftBox; imageMediaIds: string[]; fallbackUrl: string }) {
  const [urls, setUrls] = useState<Array<string | null>>([])
  // 素材列表每次渲染都是新数组，按内容签名做依赖
  const signature = imageMediaIds.join('|')

  useEffect(() => {
    const account = box.activeAccount
    if (imageMediaIds.length === 0) { setUrls(fallbackUrl === '' ? [] : [fallbackUrl]); return }
    if (isNil(account)) { setUrls([]); return }
    let isCancelled = false
    void Promise.all(imageMediaIds.map((mediaId) => loadMaterialImage(account, mediaId))).then((next) => {
      if (!isCancelled) setUrls(next)
    })
    return () => { isCancelled = true }
    // box 里的账号随页面级编排变化时整篇草稿会重挂载，这里不需要跟着重建
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  if (urls.length === 0) return null
  return (
    <div className="mb-4 space-y-2">
      {urls.map((url, index) => {
        const isFallback = url === null && index === 0 && fallbackUrl !== ''
        return url === null && !isFallback ? (
          <div key={imageMediaIds[index]} className="flex aspect-video items-center justify-center rounded-md bg-black/5 text-muted-foreground/50">
            <ImageOff className="size-6" />
          </div>
        ) : (
          <img key={imageMediaIds[index]} src={isFallback ? fallbackUrl : (url ?? fallbackUrl)} alt="" className="w-full rounded-md" draggable={false} />
        )
      })}
    </div>
  )
}

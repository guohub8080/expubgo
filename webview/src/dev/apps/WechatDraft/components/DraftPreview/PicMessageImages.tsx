/** @jsxImportSource react */
/**
 * 图片消息的图片：按素材 id 经官方素材接口取回二进制，转成本地地址显示（取法与缓存见 hooks/materialImage，
 * 与封面原图共用一份：同一张图在篇目间来回切时不重复取）。取不回来的格子显示占位；首张取不到用封面地址顶上。
 */
import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { isNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { loadMaterialImage } from '../../hooks/materialImage'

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
    // 图片挨着排，不加间距和圆角：中栏只渲染内容本身，不自己添装饰
    <div>
      {urls.map((url, index) => {
        const isFallback = isNil(url) && index === 0 && fallbackUrl !== ''
        return isNil(url) && !isFallback ? (
          <div key={imageMediaIds[index]} className="flex aspect-video items-center justify-center bg-black/5 text-muted-foreground/50">
            <ImageOff className="size-6" />
          </div>
        ) : (
          <img key={imageMediaIds[index]} src={isFallback ? fallbackUrl : defaultTo(url, fallbackUrl)} alt="" className="w-full" draggable={false} />
        )
      })}
    </div>
  )
}

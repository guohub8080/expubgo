/**
 * 素材原图：按素材 id 经官方素材接口取回二进制，转成本地地址显示。
 * 结果按「账号:素材」缓存在模块里（本地地址不回收——一次会话里用到的封面、图片消息就那几张），同一张图不重复取。
 *
 * 草稿带回来的封面地址不是原图：是微信按这一篇的展示比例裁过的那张（头条那篇是 2.35:1 的裁切产物，
 * 其余篇是 1:1 的），而裁切坐标是相对原图的——要在原图上裁、要按原图预览，只能从这儿按素材 id 取。
 */
import { useEffect, useState } from 'react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { fetchWechatMaterialBytes } from '@dev/wechatApi'
import { isVirtualDemoWechatAccountId, type I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'

const objectUrlCache = new Map<string, Promise<string | null>>()

/** 取原图的本地地址；取不回来给 null（这一条不留在缓存里，下次再要时重试） */
export function loadMaterialImage(account: I_WechatApiAccount, mediaId: string): Promise<string | null> {
  const cacheKey = `${account.id}:${mediaId}`
  const cached = objectUrlCache.get(cacheKey)
  if (isNotNil(cached)) return cached
  const request = fetchWechatMaterialBytes({ account, mediaId })
    .then((result) => {
      if ('error' in result || result.value.data.byteLength === 0) return null
      const { data, contentType } = result.value
      const blob = new Blob([data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer], { type: contentType })
      return URL.createObjectURL(blob)
    })
    .then((url) => {
      if (isNil(url)) objectUrlCache.delete(cacheKey)
      return url
    })
  objectUrlCache.set(cacheKey, request)
  return request
}

export type T_MaterialImageState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'error' }

const IDLE: T_MaterialImageState = { status: 'idle' }

/** 某一条素材的原图：mediaId 为空、或没有账号时不取 */
export function useMaterialImage(props: { account: I_WechatApiAccount | undefined; mediaId: string }): T_MaterialImageState {
  const [state, setState] = useState<T_MaterialImageState>(IDLE)
  const accountId = props.account?.id

  useEffect(() => {
    const account = props.account
    if (isNil(account) || props.mediaId === '' || isVirtualDemoWechatAccountId(account.id)) {
      setState(IDLE)
      return
    }
    let isCancelled = false
    setState({ status: 'loading' })
    void loadMaterialImage(account, props.mediaId).then((url) => {
      if (isCancelled) return
      setState(isNil(url) ? { status: 'error' } : { status: 'ready', url })
    })
    return () => { isCancelled = true }
    // 账号对象每次渲染都可能是新的，依赖只认账号 id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, props.mediaId])

  return state
}

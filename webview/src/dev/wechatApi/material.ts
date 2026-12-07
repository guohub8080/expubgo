/**
 * 素材接口：取素材的二进制内容。图片消息草稿里的图片在草稿接口里只给素材 id，
 * 要经官方「获取素材」接口取回图片本身（出处见工具库 devDocs/WECHAT_API.md 第 3 节）。
 */
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { fetchHttpBytesDesktop } from '@dev/desktop'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { WECHAT_API_BASE, getAccessToken, readErrcode, readErrmsg, type T_ApiCall } from './client'
import { parseWechatApiError, type I_WechatApiFailure } from './errors'

/** 素材的二进制内容与响应里的内容类型 */
export interface I_WechatMaterialBytes {
  data: Uint8Array
  contentType: string
}

const MATERIAL_UNAVAILABLE: I_WechatApiFailure = { hint: '素材取不回来', ips: [], raw: '' }

/** 接口取回图片时不带内容类型（只给 attachment 的文件名）：按文件头认出是哪一种图 */
function sniffImageType(data: Uint8Array): string {
  const head = data.subarray(0, 12)
  const isStartsWith = (signature: number[]): boolean => signature.every((byte, index) => head[index] === byte)
  if (isStartsWith([0x89, 0x50, 0x4e, 0x47])) return 'image/png'
  if (isStartsWith([0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (isStartsWith([0x47, 0x49, 0x46, 0x38])) return 'image/gif'
  if (isStartsWith([0x42, 0x4d])) return 'image/bmp'
  return ''
}

/** 取素材二进制（图片素材）。素材不存在等错误由接口以 JSON 返回，这里一并转成结构化失败 */
export async function fetchWechatMaterialBytes(props: { account: I_WechatApiAccount; mediaId: string }): Promise<T_ApiCall<I_WechatMaterialBytes>> {
  const token = await getAccessToken(props.account)
  if ('error' in token) return token
  const url = `${WECHAT_API_BASE}/cgi-bin/material/get_material?access_token=${encodeURIComponent(token.value)}`
  let response: Awaited<ReturnType<typeof fetchHttpBytesDesktop>>
  try {
    response = await fetchHttpBytesDesktop(url, { method: 'POST', body: JSON.stringify({ media_id: props.mediaId }) })
  } catch (error) {
    return { error: { hint: '连接微信接口失败，请检查网络', ips: [], raw: error instanceof Error ? error.message : String(error) } }
  }
  if (isNil(response)) return { error: MATERIAL_UNAVAILABLE }
  if (response.contentType.includes('json')) {
    let failure = MATERIAL_UNAVAILABLE
    try {
      const parsed: unknown = JSON.parse(new TextDecoder().decode(response.data))
      const errcode = readErrcode(parsed)
      if (isNotNil(errcode)) failure = parseWechatApiError({ code: errcode, message: readErrmsg(parsed) })
    } catch {
      // 不是合法 JSON：保持默认提示
    }
    return { error: failure }
  }
  return { value: { data: response.data, contentType: response.contentType === '' || response.contentType.includes('octet-stream') ? sniffImageType(response.data) : response.contentType } }
}

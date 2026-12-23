/**
 * 微信官方接口调用通道（桌面专用）。
 *
 * 微信接口不允许网页跨域直连，请求经桌面接缝发出（Rust 侧），纯 Web 运行时拿不到通道、
 * 一律返回「请在桌面版应用里打开」。调用凭据（access_token）按账号缓存在内存：
 * 有效期两小时，提前一分钟作废；凭据不落盘——落盘的只有账号的 AppID / AppSecret（微信配置页管理）。
 * 调用中途凭据失效（后台重置密钥等）时作废缓存、换新凭据重试一次。
 */
import { isNil, isNotNil, isNumber, isPlainObject, isString } from 'es-toolkit/predicate'
import { fetchHttpFormDesktop, fetchHttpTextDesktop, type I_DesktopUploadFile } from '@dev/desktop'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { parseWechatApiError, WECHAT_INVALID_MEDIA_CODES, WECHAT_TOKEN_EXPIRED_CODES, type I_WechatApiFailure } from './errors'

/** 官方接口根地址（放行范围在桌面权限的 http:default 里声明）；同目录的素材接口也用它 */
export const WECHAT_API_BASE = 'https://api.weixin.qq.com'

/** 凭据提前作废的余量：离过期不足这个时间就换新，避免请求路上过期 */
const TOKEN_EXPIRY_MARGIN_MS = 60_000

/** 一次接口调用：成功带值，失败带结构化原因 */
export type T_ApiCall<T> = { value: T } | { error: I_WechatApiFailure }

interface I_TokenCacheEntry {
  token: string
  expireAt: number
}

const tokenCache = new Map<string, I_TokenCacheEntry>()
const tokenRequests = new Map<string, Promise<T_ApiCall<string>>>()

/** 一次请求的发法：拿到带凭据的地址后把请求发出去，响应体解析成 JSON */
type T_Send = (url: string) => Promise<T_ApiCall<unknown>>

/** 把请求发出去并把响应文本解析成 JSON；网络异常、非 JSON 响应都收成结构化失败 */
async function sendJson(url: string, init: { method: 'GET' | 'POST'; body?: string }): Promise<T_ApiCall<unknown>> {
  let text: string | null
  try {
    text = await fetchHttpTextDesktop(url, init)
  } catch (error) {
    return { error: { hint: '连接微信接口失败，请检查网络', ips: [], raw: error instanceof Error ? error.message : String(error) } }
  }
  return parseJsonResponse(text)
}

/** 发一个带 JSON 请求体的 POST */
function postJson(props: { url: string; body: Record<string, unknown> }): Promise<T_ApiCall<unknown>> {
  return sendJson(props.url, { method: 'POST', body: JSON.stringify(props.body) })
}

/** 发一个不带请求体的 GET（官方标注 GET 的接口按 GET 发，不指望接口网关对请求方法的宽容） */
function getJson(props: { url: string }): Promise<T_ApiCall<unknown>> {
  return sendJson(props.url, { method: 'GET' })
}

/** 把接口返回的文本解析成 JSON；非桌面运行时（没有跨域通道）与非 JSON 响应都收成结构化失败 */
function parseJsonResponse(text: string | null): T_ApiCall<unknown> {
  if (isNil(text)) return { error: { hint: '浏览器里无法直连微信接口，请在桌面版应用里打开', ips: [], raw: '' } }
  try {
    return { value: JSON.parse(text) as unknown }
  } catch {
    return { error: { hint: '微信接口返回了无法解析的内容', ips: [], raw: text.slice(0, 200) } }
  }
}

/** 发一个表单请求（文件上传）并解析响应体 */
async function postForm({ url, file }: { url: string; file: I_DesktopUploadFile }): Promise<T_ApiCall<unknown>> {
  let text: string | null
  try {
    text = await fetchHttpFormDesktop(url, { method: 'POST', file })
  } catch (error) {
    return { error: { hint: '连接微信接口失败，请检查网络', ips: [], raw: error instanceof Error ? error.message : String(error) } }
  }
  return parseJsonResponse(text)
}

/** 官方失败返回里的错误码（没有或为 0 都算成功） */
export function readErrcode(value: unknown): number | null {
  if (!isPlainObject(value)) return null
  const code = value.errcode
  return isNumber(code) && code !== 0 ? code : null
}

export function readErrmsg(value: unknown): string {
  return isPlainObject(value) && isString(value.errmsg) ? value.errmsg : ''
}

/** 取稳定版凭据（重复获取不互相顶号）。同账号并发请求共用一次获取 */
export function getAccessToken(account: I_WechatApiAccount): Promise<T_ApiCall<string>> {
  const cached = tokenCache.get(account.id)
  if (isNotNil(cached) && cached.expireAt - Date.now() > TOKEN_EXPIRY_MARGIN_MS) return Promise.resolve({ value: cached.token })
  const inflight = tokenRequests.get(account.id)
  if (isNotNil(inflight)) return inflight
  tokenCache.delete(account.id)
  const request = postJson({
    url: `${WECHAT_API_BASE}/cgi-bin/stable_token`,
    body: { grant_type: 'client_credential', appid: account.appId, secret: account.appSecret },
  }).then((result): T_ApiCall<string> => {
    if ('error' in result) return result
    const token = isPlainObject(result.value) && isString(result.value.access_token) ? result.value.access_token : ''
    const expiresIn = isPlainObject(result.value) && isNumber(result.value.expires_in) ? result.value.expires_in : 0
    const errcode = readErrcode(result.value)
    if (token !== '' && expiresIn > 0) {
      tokenCache.set(account.id, { token, expireAt: Date.now() + expiresIn * 1000 })
      return { value: token }
    }
    return {
      error: isNil(errcode)
        ? { hint: '接口没有返回凭据，请检查网络', ips: [], raw: JSON.stringify(result.value).slice(0, 200) }
        : parseWechatApiError({ code: errcode, message: readErrmsg(result.value) }),
    }
  }).finally(() => { tokenRequests.delete(account.id) })
  tokenRequests.set(account.id, request)
  return request
}

/**
 * 调一个官方接口：path 以 / 开头（相对接口根地址），body 是请求体对象，默认 POST；
 * 官方标注 GET 的接口传 method: 'GET'（不带请求体）。normalize 把成功响应体整理成调用方要的形状。
 * 凭据失效自动换新重试一次。
 * isTreatMissingAsDone：「草稿或素材不存在」按成功处理（删除类接口重试时目标已经不在了）。
 */
export function callWechatApi<T>(props: {
  account: I_WechatApiAccount
  path: string
  body: Record<string, unknown>
  normalize: (raw: unknown) => T
  method?: 'GET'
  isTreatMissingAsDone?: boolean
}): Promise<T_ApiCall<T>> {
  return callWithToken({
    account: props.account,
    path: props.path,
    normalize: props.normalize,
    isTreatMissingAsDone: props.isTreatMissingAsDone === true,
    send: (url) => (props.method === 'GET' ? getJson({ url }) : postJson({ url, body: props.body })),
  })
}

/** 同上，请求体是一个文件（表单上传） */
export function callWechatApiForm<T>(props: {
  account: I_WechatApiAccount
  path: string
  file: I_DesktopUploadFile
  normalize: (raw: unknown) => T
}): Promise<T_ApiCall<T>> {
  return callWithToken({ account: props.account, path: props.path, normalize: props.normalize, send: (url) => postForm({ url, file: props.file }) })
}

/** 作废内存中的凭据缓存（传入 accountId 只清单个账号，省略则全部清空） */
export function invalidateAccessToken(accountId?: string): void {
  if (isNil(accountId)) {
    tokenCache.clear()
    return
  }
  tokenCache.delete(accountId)
}

/** 取凭据 → 发请求 → 认错误码；凭据失效换新重试一次 */
async function callWithToken<T>(props: {
  account: I_WechatApiAccount
  path: string
  normalize: (raw: unknown) => T
  send: T_Send
  isTreatMissingAsDone?: boolean
}): Promise<T_ApiCall<T>> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = await getAccessToken(props.account)
    if ('error' in token) return token
    // path 自带查询段时（如 ?type=image）凭据用 & 接
    const result = await props.send(`${WECHAT_API_BASE}${props.path}${props.path.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token.value)}`)
    if ('error' in result) return result
    const errcode = readErrcode(result.value)
    if (isNil(errcode)) return { value: props.normalize(result.value) }
    if (WECHAT_TOKEN_EXPIRED_CODES.includes(errcode) && attempt === 0) {
      invalidateAccessToken(props.account.id)
      continue
    }
    if (props.isTreatMissingAsDone && WECHAT_INVALID_MEDIA_CODES.includes(errcode)) return { value: props.normalize({}) }
    return { error: parseWechatApiError({ code: errcode, message: readErrmsg(result.value) }) }
  }
  return { error: { hint: '微信接口调用失败', ips: [], raw: '' } }
}

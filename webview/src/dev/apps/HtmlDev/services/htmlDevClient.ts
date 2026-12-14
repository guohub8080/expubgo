/**
 * html-dev 控制面客户端（纯 fetch + EventSource，无 Cookie，Web 与 Tauri 2 打包版通用）。
 *
 * 所有请求均由 ExPubGo 主动发向目标开发服务器（baseUrl）：
 * 1. GET  /__expub__/info      握手与协议版本校验
 * 2. POST /__expub__/ticket    有 Token 时换取短效票据（供 EventSource 与 iframe 免 Cookie 使用）
 * 3. GET  /__expub__/entries   拉取分组与条目清单
 * 4. GET  /__expub__/events    订阅 SSE 实时事件流
 * 5. POST /__expub__/flatten   按能力位调用可选服务端拍平
 */
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil, isPlainObject, isString } from 'es-toolkit/predicate'
import {
  DEV_SERVER_PATHS,
  buildDevServerPayloadPath,
  buildDevServerUrl,
  parseDevServerSseEvent,
  validateDevServerEntries,
  validateDevServerEntryPayload,
  validateDevServerInfo,
  validateDevServerTicket,
  type I_DevServerEntriesResponse,
  type I_DevServerFlattenResponse,
  type I_DevServerInfo,
  type I_DevServerTicketResponse,
  type T_DevServerEntryPayload,
  type T_DevServerSseEvent,
} from '@guohub8080/expub-tool/protocol'

export interface I_ClientResult<T> {
  isOk: boolean
  value?: T
  error?: string
  status?: number
}

const DEFAULT_TIMEOUT_MS = 8000

function buildAuthHeaders(token?: string): Record<string, string> {
  const clean = defaultTo(token, '').trim()
  return clean !== '' ? { Authorization: `Bearer ${clean}` } : {}
}

async function readErrorText(response: Response): Promise<string> {
  try {
    const parsed: unknown = await response.json()
    if (isPlainObject(parsed)) {
      const msg = parsed['error']
      if (isString(msg) && msg.trim() !== '') return msg
    }
  } catch {
    // 忽略非 JSON 错误体
  }
  return `HTTP ${response.status}`
}

export async function fetchDevServerInfo({
  baseUrl,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: {
  baseUrl: string
  timeoutMs?: number
}): Promise<I_ClientResult<I_DevServerInfo>> {
  const url = buildDevServerUrl({ baseUrl, path: DEV_SERVER_PATHS.info })
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const msg = await readErrorText(response)
      return { isOk: false, error: `握手失败（${msg}）`, status: response.status }
    }
    const json: unknown = await response.json()
    const validated = validateDevServerInfo(json)
    if (!validated.isOk) {
      const errs = (validated as { errors: string[] }).errors
      return { isOk: false, error: `服务协议校验失败：${errs.join('；')}` }
    }
    return { isOk: true, value: (validated as { value: I_DevServerInfo }).value }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { isOk: false, error: `无法连接到目标服务器（${detail}）` }
  }
}

export async function requestDevServerTicket({
  baseUrl,
  token,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: {
  baseUrl: string
  token?: string
  timeoutMs?: number
}): Promise<I_ClientResult<I_DevServerTicketResponse>> {
  const url = buildDevServerUrl({ baseUrl, path: DEV_SERVER_PATHS.ticket })
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: buildAuthHeaders(token),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const msg = await readErrorText(response)
      return { isOk: false, error: `鉴权失败（${msg}）`, status: response.status }
    }
    const json: unknown = await response.json()
    const validated = validateDevServerTicket(json)
    if (!validated.isOk) {
      const errs = (validated as { errors: string[] }).errors
      return { isOk: false, error: `票据响应无效：${errs.join('；')}` }
    }
    return { isOk: true, value: (validated as { value: I_DevServerTicketResponse }).value }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { isOk: false, error: `兑换短效票据失败（${detail}）` }
  }
}

export async function fetchDevServerEntries({
  baseUrl,
  token,
  ticket,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: {
  baseUrl: string
  token?: string
  ticket?: string
  timeoutMs?: number
}): Promise<I_ClientResult<I_DevServerEntriesResponse>> {
  const url = buildDevServerUrl({ baseUrl, path: DEV_SERVER_PATHS.entries, ticket })
  try {
    const response = await fetch(url, {
      headers: buildAuthHeaders(token),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const msg = await readErrorText(response)
      return { isOk: false, error: `拉取条目清单失败（${msg}）`, status: response.status }
    }
    const json: unknown = await response.json()
    const validated = validateDevServerEntries(json)
    if (!validated.isOk) {
      const errs = (validated as { errors: string[] }).errors
      return { isOk: false, error: `条目清单校验失败：${errs.join('；')}` }
    }
    return { isOk: true, value: (validated as { value: I_DevServerEntriesResponse }).value }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { isOk: false, error: `拉取条目清单失败（${detail}）` }
  }
}

export async function fetchDevServerEntryPayload({
  baseUrl,
  entryId,
  payloadPath,
  token,
  ticket,
  timeoutMs = 15000,
}: {
  baseUrl: string
  entryId: string
  payloadPath?: string
  token?: string
  ticket?: string
  timeoutMs?: number
}): Promise<I_ClientResult<T_DevServerEntryPayload>> {
  const path = isString(payloadPath) && payloadPath.trim() !== ''
    ? payloadPath.trim()
    : buildDevServerPayloadPath(entryId)
  const url = buildDevServerUrl({ baseUrl, path, ticket })
  try {
    const response = await fetch(url, {
      headers: buildAuthHeaders(token),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!response.ok) {
      const msg = await readErrorText(response)
      return { isOk: false, error: `拉取条目载荷失败（${msg}）`, status: response.status }
    }
    const json: unknown = await response.json()
    const validated = validateDevServerEntryPayload(json)
    if (!validated.isOk) {
      const errs = (validated as { errors: string[] }).errors
      return { isOk: false, error: `条目载荷校验失败：${errs.join('；')}` }
    }
    return { isOk: true, value: (validated as { value: T_DevServerEntryPayload }).value }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { isOk: false, error: `拉取条目载荷失败（${detail}）` }
  }
}

export async function requestDevServerFlatten({
  baseUrl,
  entryId,
  isWriteToDisk = false,
  token,
  ticket,
  timeoutMs = 15000,
}: {
  baseUrl: string
  entryId: string
  isWriteToDisk?: boolean
  token?: string
  ticket?: string
  timeoutMs?: number
}): Promise<I_ClientResult<I_DevServerFlattenResponse>> {
  const url = buildDevServerUrl({ baseUrl, path: DEV_SERVER_PATHS.flatten, ticket })
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...buildAuthHeaders(token),
      },
      body: JSON.stringify({ entryId, writeToDisk: isWriteToDisk }),
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const json = (await response.json().catch(() => null)) as I_DevServerFlattenResponse | null
    if (!response.ok || !isNotNil(json) || !json.ok) {
      const errMsg = isNotNil(json?.error) ? json.error : `HTTP ${response.status}`
      return { isOk: false, error: errMsg, status: response.status }
    }
    return { isOk: true, value: json }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { isOk: false, error: `服务端拍平请求失败（${detail}）` }
  }
}

/** 订阅目标服务器的 SSE 实时事件流（返回取消函数） */
export function subscribeDevServerEvents({
  baseUrl,
  ticket,
  onEvent,
  onOpen,
  onError,
}: {
  baseUrl: string
  ticket?: string
  onEvent: (event: T_DevServerSseEvent) => void
  onOpen?: () => void
  onError?: () => void
}): () => void {
  const url = buildDevServerUrl({ baseUrl, path: DEV_SERVER_PATHS.events, ticket })
  const source = new EventSource(url)

  const handleNamed = (eventName: string) => (ev: MessageEvent) => {
    const rawData = isString(ev.data) ? ev.data : ''
    const parsed = parseDevServerSseEvent({ eventName, rawData })
    if (isNotNil(parsed)) onEvent(parsed)
  }

  const onEntriesChanged = handleNamed('entries-changed')
  const onBuildStatus = handleNamed('build-status')
  const onHeartbeat = handleNamed('heartbeat')

  source.addEventListener('entries-changed', onEntriesChanged)
  source.addEventListener('build-status', onBuildStatus)
  source.addEventListener('heartbeat', onHeartbeat)
  source.onopen = () => onOpen?.()
  source.onerror = () => onError?.()

  return () => {
    source.removeEventListener('entries-changed', onEntriesChanged)
    source.removeEventListener('build-status', onBuildStatus)
    source.removeEventListener('heartbeat', onHeartbeat)
    source.close()
  }
}

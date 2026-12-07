/**
 * 微信官方接口的报错 → 一句人话。
 * 官方失败返回形如 { errcode, errmsg }；40164（IP 不在白名单）会把本机出口 IP 带在报错文案里，
 * 一并抽出来供页面展示与复制。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'

/** 结构化的接口失败：人话提示 + 本机出口 IP（仅白名单类报错有）+ 原始报错 + 官方错误码（本地判定的失败没有） */
export interface I_WechatApiFailure {
  hint: string
  ips: string[]
  raw: string
  code?: number
}

/** 官方错误码 → 一句人话（没列到的码回退成「错误码 N」） */
const WECHAT_API_ERROR_HINTS: Record<string, string> = {
  '-1': '微信接口繁忙，稍后再试',
  '40001': '凭据无效或已失效',
  '40013': 'AppID 不合法',
  '40014': '凭据已过期',
  '40125': 'AppSecret 不正确（重置过就用新密钥）',
  '40164': '本机 IP 不在白名单，复制下方地址去开发者平台添加',
  '42001': '凭据已过期',
  '45009': '调用频率超限，稍后再试',
  '48001': '这个账号没有该接口的权限',
  '40005': '图片格式不支持',
  '40007': '草稿或素材不存在（可能已被删除）',
  '40114': '篇的序号无效',
  '41039': '原文链接无效',
  '45166': '正文被微信拒绝（可能超过长度限制）',
  '53404': '账号已被限制带货能力，请删除商品后重试',
  '53405': '插入的商品信息有误',
  '53406': '请先开通带货能力',
  '88000': '这个账号没有留言权限',
}

/** 「素材 id 无效」类错误码：缓存的封面素材可能已在后台被删，作废缓存重传一次即可恢复 */
export const WECHAT_INVALID_MEDIA_CODES: number[] = [40007]

/** 凭据失效/过期的错误码：作废缓存换新凭据重试一次即可恢复 */
export const WECHAT_TOKEN_EXPIRED_CODES: number[] = [40001, 40014, 42001]

/** 从官方报错里抽本机地址；40164 的 IPv4 与 IPv6 映射形都有 */
export function extractIpsFromWechatError(message: string): string[] {
  const ips: string[] = []
  const push = (ip: string) => {
    if (ip !== '' && !ips.includes(ip)) ips.push(ip)
  }
  // 官方 40164 形如：invalid ip <IPv4> ipv6 <IPv6>, not in whitelist —— 按 ipv6 标记切开
  const marked = /invalid ip\s+(\S+)\s+ipv6\s+(\S+)/.exec(message)
  if (marked !== null) {
    push(marked[1])
    push(marked[2].replace(/,+$/, ''))
    return ips
  }
  // 兜底：先收 IPv6 映射形（::ffff: 前缀），普通 IPv4 已含其中的不再重复收
  for (const match of message.matchAll(/::ffff:\d{1,3}(?:\.\d{1,3}){3}/g)) push(match[0])
  for (const match of message.matchAll(/\d{1,3}(?:\.\d{1,3}){3}/g)) {
    if (!ips.some((ip) => ip.includes(match[0]))) push(match[0])
  }
  return ips
}

/** 官方错误码 + 报错文案 → 结构化失败 */
export function parseWechatApiError({ code, message }: { code: number; message: string }): I_WechatApiFailure {
  return {
    hint: defaultTo(WECHAT_API_ERROR_HINTS[String(code)], `微信接口返回错误码 ${code}`),
    ips: extractIpsFromWechatError(message),
    raw: message,
    code,
  }
}

/** 失败是否属于某类官方错误码（本地判定的失败没有码，一律不算） */
export function isWechatFailureCode(failure: I_WechatApiFailure, codes: number[]): boolean {
  return isNotNil(failure.code) && codes.includes(failure.code)
}

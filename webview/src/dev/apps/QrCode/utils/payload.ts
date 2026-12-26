/**
 * 二维码内容编码器（网址 / 文本 / Wi-Fi / 名片 vCard / 邮箱 / 电话短信）
 * 与识别结果结构化解析器（纯函数，可直接跑 Node 单测）。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import type {
  I_ParsedQrContent,
  I_ParsedQrField,
  I_QrContentState,
  I_QrEmailPayload,
  I_QrSmsPayload,
  I_QrVCardPayload,
  I_QrWifiPayload,
} from '../types'

/** Wi-Fi 字符串中的特殊字符转义（\ ; , : "） */
function escapeWifiValue(raw: string): string {
  return raw.replace(/([\\;,:"])/g, '\\$1')
}

function unescapeWifiValue(raw: string): string {
  return raw.replace(/\\([\\;,:"])/g, '$1')
}

export function buildWifiQrText(wifi: I_QrWifiPayload): string {
  const ssid = wifi.ssid.trim()
  if (ssid === '') return ''
  const enc = wifi.encryption
  const parts = [`T:${enc}`, `S:${escapeWifiValue(ssid)}`]
  if (enc !== 'nopass' && wifi.password !== '') {
    parts.push(`P:${escapeWifiValue(wifi.password)}`)
  }
  if (wifi.isHidden) {
    parts.push('H:true')
  }
  return `WIFI:${parts.join(';')};;`
}

export function buildVCardQrText(vcard: I_QrVCardPayload): string {
  const lines: string[] = ['BEGIN:VCARD', 'VERSION:3.0']
  const name = vcard.fullName.trim()
  const org = vcard.org.trim()
  const title = vcard.title.trim()
  const phone = vcard.phone.trim()
  const email = vcard.email.trim()
  const url = vcard.url.trim()
  const address = vcard.address.trim()

  if (
    name === '' &&
    org === '' &&
    title === '' &&
    phone === '' &&
    email === '' &&
    url === '' &&
    address === ''
  ) {
    return ''
  }

  if (name !== '') {
    lines.push(`FN:${name}`)
    lines.push(`N:;${name};;;`)
  }
  if (org !== '') lines.push(`ORG:${org}`)
  if (title !== '') lines.push(`TITLE:${title}`)
  if (phone !== '') lines.push(`TEL;TYPE=CELL:${phone}`)
  if (email !== '') lines.push(`EMAIL:${email}`)
  if (url !== '') lines.push(`URL:${url}`)
  if (address !== '') lines.push(`ADR:;;${address};;;;`)
  lines.push('END:VCARD')
  return lines.join('\n')
}

export function buildEmailQrText(email: I_QrEmailPayload): string {
  const to = email.to.trim()
  if (to === '') return ''
  const params = new URLSearchParams()
  if (email.subject.trim() !== '') params.set('subject', email.subject.trim())
  if (email.body.trim() !== '') params.set('body', email.body.trim())
  const query = params.toString()
  return query === '' ? `mailto:${to}` : `mailto:${to}?${query}`
}

export function buildSmsQrText(sms: I_QrSmsPayload): string {
  const phone = sms.phone.trim()
  if (phone === '') return ''
  const msg = sms.message.trim()
  if (msg === '') return `tel:${phone}`
  return `SMSTO:${phone}:${msg}`
}

/** 解析多行批量生码文本（自动去除空白行，最多取 60 条防界面卡顿） */
export function parseBatchQrLines(raw: string, maxItems = 60): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .slice(0, maxItems)
}

/** 按当前表单状态拼接最终写入二维码的原始文本 */
export function buildQrPayloadText(state: I_QrContentState): string {
  switch (state.type) {
    case 'text': {
      const trimmed = state.text.trim()
      // 单行网址自动去除首尾空白，多行文本保留原始换行
      if (!trimmed.includes('\n') && /^https?:\/\/\S+$/i.test(trimmed)) {
        return trimmed
      }
      return state.text
    }
    case 'batch':
      return defaultTo(parseBatchQrLines(state.batchLines, 1)[0], '')
    case 'wifi':
      return buildWifiQrText(state.wifi)
    case 'vcard':
      return buildVCardQrText(state.vcard)
    case 'email':
      return buildEmailQrText(state.email)
    case 'sms':
      return buildSmsQrText(state.sms)
  }
}

/** 解析 WIFI:...;; 字符串中的键值对（支持反斜杠转义分号） */
function parseWifiFields(raw: string): Record<string, string> {
  const body = raw.slice(5)
  const map: Record<string, string> = {}
  let key = ''
  let value = ''
  let isReadingValue = false
  let isEscaped = false

  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i]
    if (isEscaped) {
      if (isReadingValue) value += `\\${ch}`
      isEscaped = false
      continue
    }
    if (ch === '\\') {
      isEscaped = true
      continue
    }
    if (!isReadingValue && ch === ':') {
      isReadingValue = true
      continue
    }
    if (ch === ';') {
      if (key !== '') {
        map[key.toUpperCase()] = unescapeWifiValue(value)
      }
      key = ''
      value = ''
      isReadingValue = false
      continue
    }
    if (isReadingValue) value += ch
    else key += ch
  }
  if (key !== '') {
    map[key.toUpperCase()] = unescapeWifiValue(value)
  }
  return map
}

function parseVCardFields(raw: string): I_ParsedQrField[] {
  const fields: I_ParsedQrField[] = []
  const labelMap: Record<string, string> = {
    FN: '姓名',
    ORG: '公司 / 组织',
    TITLE: '职位',
    TEL: '电话',
    EMAIL: '邮箱',
    URL: '网址',
    ADR: '地址',
    NOTE: '备注',
  }

  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    const keyPart = line.slice(0, idx).split(';')[0].trim().toUpperCase()
    const rawValue = line.slice(idx + 1).trim()
    if (rawValue === '') continue
    const label = labelMap[keyPart]
    if (isNotNil(label)) {
      const cleaned = keyPart === 'ADR' ? rawValue.replace(/;+/g, ' ').trim() : rawValue
      if (cleaned !== '') {
        fields.push({ label, value: cleaned })
      }
    }
  }
  return fields
}

/** 将识别到的二维码原始文本结构化分类，供识别结果面板渲染快捷操作 */
export function parseQrContent(raw: string): I_ParsedQrContent {
  const trimmed = raw.trim()

  // 1. Wi-Fi
  if (/^WIFI:/i.test(trimmed)) {
    const map = parseWifiFields(trimmed)
    const ssid = defaultTo(map.S, '')
    const password = defaultTo(map.P, '')
    const encRaw = defaultTo(map.T, 'WPA').toUpperCase()
    const encLabel = encRaw === 'NOPASS' ? '无密码' : encRaw
    const fields: I_ParsedQrField[] = []
    if (ssid !== '') fields.push({ label: '网络名称 (SSID)', value: ssid })
    fields.push({ label: '加密方式', value: encLabel })
    if (password !== '') fields.push({ label: 'Wi-Fi 密码', value: password, isSecret: true })
    if (map.H === 'true') fields.push({ label: '隐藏网络', value: '是' })

    return {
      kind: 'wifi',
      kindLabel: 'Wi-Fi 配置',
      summary: ssid !== '' ? `Wi-Fi：${ssid}` : 'Wi-Fi 连接信息',
      fields,
    }
  }

  // 2. vCard 名片
  if (/^BEGIN:VCARD/i.test(trimmed)) {
    const fields = parseVCardFields(trimmed)
    const nameField = fields.find((f) => f.label === '姓名')
    return {
      kind: 'vcard',
      kindLabel: '电子名片',
      summary: isNotNil(nameField) ? `名片：${nameField.value}` : '电子名片 (vCard)',
      fields,
    }
  }

  // 3. 网址链接
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    let host = trimmed
    try {
      host = new URL(trimmed).host
    } catch {
      // 保留原始文本
    }
    return {
      kind: 'url',
      kindLabel: '网址链接',
      summary: host,
      actionUrl: trimmed,
      actionLabel: '打开链接',
      fields: [{ label: '目标地址', value: trimmed }],
    }
  }

  // 4. 邮箱
  if (/^mailto:/i.test(trimmed)) {
    const withoutScheme = trimmed.slice(7)
    const [addr, queryStr] = withoutScheme.split('?')
    const fields: I_ParsedQrField[] = []
    if (addr !== '') fields.push({ label: '收件人', value: addr })
    if (isNotNil(queryStr)) {
      const params = new URLSearchParams(queryStr)
      const subject = params.get('subject')
      const body = params.get('body')
      if (isNotNil(subject) && subject !== '') fields.push({ label: '主题', value: subject })
      if (isNotNil(body) && body !== '') fields.push({ label: '正文', value: body })
    }
    return {
      kind: 'email',
      kindLabel: '电子邮件',
      summary: addr !== '' ? addr : trimmed,
      actionUrl: trimmed,
      actionLabel: '写邮件',
      fields,
    }
  }

  // 5. 短信
  if (/^SMSTO:/i.test(trimmed)) {
    const rest = trimmed.slice(6)
    const sep = rest.indexOf(':')
    const phone = sep >= 0 ? rest.slice(0, sep) : rest
    const message = sep >= 0 ? rest.slice(sep + 1) : ''
    const fields: I_ParsedQrField[] = []
    if (phone !== '') fields.push({ label: '号码', value: phone })
    if (message !== '') fields.push({ label: '短信内容', value: message })
    return {
      kind: 'sms',
      kindLabel: '短信',
      summary: phone !== '' ? `短信：${phone}` : trimmed,
      fields,
    }
  }

  // 6. 电话
  if (/^tel:/i.test(trimmed)) {
    const phone = trimmed.slice(4)
    return {
      kind: 'phone',
      kindLabel: '电话号码',
      summary: phone,
      actionUrl: trimmed,
      actionLabel: '拨打电话',
      fields: [{ label: '电话号码', value: phone }],
    }
  }

  // 7. 纯文本
  return {
    kind: 'text',
    kindLabel: '纯文本',
    summary: trimmed.length > 48 ? `${trimmed.slice(0, 48)}…` : trimmed,
    fields: [],
  }
}

/** 将识别出的任意原始内容尽量映射回生成表单状态，用于「一键带入美化重生成」 */
export function contentStateFromDecodedText(raw: string, base: I_QrContentState): I_QrContentState {
  const trimmed = raw.trim()
  if (/^WIFI:/i.test(trimmed)) {
    const map = parseWifiFields(trimmed)
    const encUpper = defaultTo(map.T, 'WPA').toUpperCase()
    const encryption = encUpper === 'WEP' ? 'WEP' : encUpper === 'NOPASS' ? 'nopass' : 'WPA'
    return {
      ...base,
      type: 'wifi',
      wifi: {
        ssid: defaultTo(map.S, ''),
        password: defaultTo(map.P, ''),
        encryption,
        isHidden: map.H === 'true',
      },
    }
  }
  if (/^mailto:/i.test(trimmed)) {
    const withoutScheme = trimmed.slice(7)
    const [addr, queryStr] = withoutScheme.split('?')
    const params = new URLSearchParams(defaultTo(queryStr, ''))
    return {
      ...base,
      type: 'email',
      email: {
        to: addr,
        subject: defaultTo(params.get('subject'), ''),
        body: defaultTo(params.get('body'), ''),
      },
    }
  }
  if (/^SMSTO:/i.test(trimmed)) {
    const rest = trimmed.slice(6)
    const sep = rest.indexOf(':')
    return {
      ...base,
      type: 'sms',
      sms: {
        phone: sep >= 0 ? rest.slice(0, sep) : rest,
        message: sep >= 0 ? rest.slice(sep + 1) : '',
      },
    }
  }
  if (/^tel:/i.test(trimmed)) {
    return {
      ...base,
      type: 'sms',
      sms: { phone: trimmed.slice(4), message: '' },
    }
  }
  return { ...base, type: 'text', text: raw }
}

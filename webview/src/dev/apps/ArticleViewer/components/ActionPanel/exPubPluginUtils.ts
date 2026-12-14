/**
 * ExPubPlugin 浏览器扩展共享逻辑与 Hook（纯 TS，不含 JSX 组件，满足 react-refresh 规范）：
 * - useExPubPluginProbe：五态握手探测（probing / ready / missing / stale / outdated）；
 * - extractCleanBodyHtml：完整 HTML 文档提取 body 内正文；
 * - scanNonWechatBodyImages / notifyNonWechatBodyImages：发送前扫描非微信图床（含本地开发服图片）并做非阻塞提醒。
 */
import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { isFunction, isNil, isNotNil, isString } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { PROTOCOL_VERSION, probeExPubExtension } from '@guohub8080/expub-tool/protocol'
import { IS_DESKTOP } from '@dev/desktop'

export type T_ExPubPluginProbeState = 'probing' | 'ready' | 'missing' | 'stale' | 'outdated'

const WECHAT_IMAGE_HOSTS = new Set(['mmbiz.qpic.cn', 'mmbiz.qlogo.cn'])

/** 判断图片地址是否属于微信官方图床（mmbiz.qpic.cn / mmbiz.qlogo.cn） */
function isWechatCdnImageUrl(input: { rawUrl: string }): boolean {
  const raw = input.rawUrl.trim()
  if (raw === '') return false
  const withScheme = raw.startsWith('//')
    ? `https:${raw}`
    : /^[a-z][a-z0-9+.-]*:/i.test(raw)
      ? raw
      : raw.startsWith('mmbiz.')
        ? `https://${raw}`
        : ''
  if (withScheme === '') return false
  try {
    return WECHAT_IMAGE_HOSTS.has(new URL(withScheme).hostname.toLowerCase())
  } catch {
    return false
  }
}

/** 判断图片地址是否为本地开发服务器、局域网或相对路径地址（公众号后台外网必定不可达） */
function isLocalOrRelativeImageUrl(input: { rawUrl: string }): boolean {
  const raw = input.rawUrl.trim()
  if (/^(blob:|file:)/i.test(raw)) return true
  if (!raw.startsWith('//') && !/^[a-z][a-z0-9+.-]*:/i.test(raw)) return true
  const withScheme = raw.startsWith('//') ? `https:${raw}` : raw
  try {
    const host = new URL(withScheme).hostname.toLowerCase()
    if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '[::1]' || host === '::1') {
      return true
    }
    if (host.endsWith('.local')) return true
    if (/^10\.\d+\.\d+\.\d+$/.test(host)) return true
    if (/^192\.168\.\d+\.\d+$/.test(host)) return true
    if (/^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host)) return true
    return false
  } catch {
    return true
  }
}

/** 若导入了完整 HTML 文档（含 <body>），提取 body 内正文片段，避免把整页外框送入公众号编辑器 */
export function extractCleanBodyHtml(input: { rawHtml: string }): string {
  const trimmed = input.rawHtml.trim()
  if (trimmed === '') return ''
  if (!/<body[\s>]/i.test(trimmed) || !isFunction(globalThis.DOMParser)) {
    return input.rawHtml
  }
  const doc = new globalThis.DOMParser().parseFromString(input.rawHtml, 'text/html')
  return doc.body.innerHTML
}

/** 扫描正文 DOM 或 HTML 字符串中的非微信图床图片数量（跳过 #锚点 与内联 data: URI） */
export function scanNonWechatBodyImages(input: { source: ParentNode | string }): {
  nonWechatCount: number
  localDevCount: number
} {
  let scope: ParentNode | null = null
  if (isString(input.source)) {
    if (input.source.trim() !== '' && isFunction(globalThis.DOMParser)) {
      scope = new globalThis.DOMParser().parseFromString(input.source, 'text/html').body
    }
  } else {
    scope = input.source
  }
  if (isNil(scope)) return { nonWechatCount: 0, localDevCount: 0 }

  const raws = new Set<string>()
  scope.querySelectorAll('img, image').forEach((el) => {
    const candidate = defaultTo(
      el.getAttribute('src'),
      defaultTo(el.getAttribute('data-src'), defaultTo(el.getAttribute('href'), el.getAttribute('xlink:href'))),
    )
    if (isNotNil(candidate) && candidate.trim() !== '') {
      raws.add(candidate.trim())
    }
  })

  scope.querySelectorAll<HTMLElement>('[style*="background"]').forEach((el) => {
    const styleText = defaultTo(el.getAttribute('style'), '')
    for (const match of styleText.matchAll(/url\(\s*["']?([^"')]+?)["']?\s*\)/gi)) {
      const candidate = match[1]
      if (isNotNil(candidate) && candidate.trim() !== '') {
        raws.add(candidate.trim())
      }
    }
  })

  let nonWechatCount = 0
  let localDevCount = 0
  raws.forEach((rawUrl) => {
    if (rawUrl.startsWith('#') || /^data:/i.test(rawUrl)) return
    if (isWechatCdnImageUrl({ rawUrl })) return
    nonWechatCount += 1
    if (isLocalOrRelativeImageUrl({ rawUrl })) {
      localDevCount += 1
    }
  })

  return { nonWechatCount, localDevCount }
}

/** 发送至插件前的非阻塞正文图片提醒 */
export function notifyNonWechatBodyImages(input: { source: ParentNode | string }): void {
  const { nonWechatCount, localDevCount } = scanNonWechatBodyImages(input)
  if (nonWechatCount <= 0) return
  if (localDevCount > 0) {
    toast(
      `正文含 ${nonWechatCount} 张本地开发或非微信图床图片，公众号后台无法外网保存，请留意先上传至微信素材库`,
      { icon: '⚠️' },
    )
    return
  }
  toast(
    `正文含 ${nonWechatCount} 张非微信图床外链图片，导入公众号后台可能转存失败，建议先上传至微信素材库`,
    { icon: '⚠️' },
  )
}

/** ExPubPlugin 扩展五态握手探测 Hook（桌面端不探测） */
export function useExPubPluginProbe() {
  const [pluginProbe, setPluginProbe] = useState<T_ExPubPluginProbeState>('probing')
  const [isShowPluginInstallDialog, setIsShowPluginInstallDialog] = useState(false)
  const [pluginProbeNonce, setPluginProbeNonce] = useState(0)

  useEffect(() => {
    if (IS_DESKTOP) return
    let isCancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined = void 0
    let attempts = 0
    setPluginProbe('probing')

    const probeOnce = async (): Promise<T_ExPubPluginProbeState> => {
      const result = await probeExPubExtension(800)
      if (!result.isPresent) return 'missing'
      if (isNil(result.extVersion) || result.extVersion === '') return 'stale'
      if (isNil(result.protocolVersion) || result.protocolVersion < PROTOCOL_VERSION) return 'outdated'
      return 'ready'
    }

    const run = async () => {
      attempts += 1
      const next = await probeOnce()
      if (isCancelled) return
      setPluginProbe(next)
      if (next === 'missing' && attempts < 3) {
        timer = setTimeout(() => {
          if (!isCancelled) void run()
        }, attempts === 1 ? 1000 : 3000)
      }
    }

    void run()
    return () => {
      isCancelled = true
      if (isNotNil(timer)) clearTimeout(timer)
    }
  }, [pluginProbeNonce])

  useEffect(() => {
    if (pluginProbe === 'ready') {
      setIsShowPluginInstallDialog(false)
    }
  }, [pluginProbe])

  const reprobe = useCallback(() => {
    setIsShowPluginInstallDialog(false)
    setPluginProbeNonce((n) => n + 1)
  }, [])

  return {
    pluginProbe,
    isShowPluginInstallDialog,
    setIsShowPluginInstallDialog,
    reprobe,
  }
}

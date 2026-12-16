/**
 * 图书开发（BookDev）远端 ExPubBook 书源持久化状态与 manifest 探测工具。
 */
import { useCallback } from 'react'
import { useAtom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import {
  resolveBookRelativeUrl,
  validateExPubBookManifest,
  type ExPubBookManifest,
} from '@guohub8080/expub-suitekit/book'

export interface I_BookDevSource {
  id: string
  baseUrl: string
  label?: string
  isRemoteModulesAllowed: boolean
  title?: string
  slug?: string
  description?: string
  author?: string
  icon?: string
  chapterCount?: number
  articleCount?: number
  sharedCount?: number
  updatedAt?: string
  lastConnectedAt?: number
}

export interface I_BookDevProbeResult {
  baseUrl: string
  manifest: ExPubBookManifest
  chapterCount: number
  articleCount: number
  sharedCount: number
}

export const bookDevSourcesAtom = atomWithStorage<I_BookDevSource[]>(
  'book-dev.sources.v1',
  [],
)

/**
 * 规整用户输入的静态书包根地址：
 * - 自动补全 http://（如直接粘贴 127.0.0.1:4173）；
 * - 若粘贴了末尾的 manifest.json / index.html 自动剥离；
 * - 统一以斜杠 `/` 结尾。
 */
export function normalizeBookBaseUrl(rawInput: string): string {
  const trimmed = rawInput.trim()
  if (trimmed.length === 0) {
    throw new Error('请输入 ExPubBook 静态产物地址（如 http://127.0.0.1:4173/）')
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`
  let parsed: URL
  try {
    parsed = new URL(withProto)
  } catch {
    throw new Error(`地址格式无效：${rawInput}`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`仅支持 http:// 或 https:// 地址：${rawInput}`)
  }

  let pathname = parsed.pathname.replace(/\/(?:manifest\.json|index\.html)$/i, '/')
  if (!pathname.endsWith('/')) {
    pathname = `${pathname}/`
  }
  return `${parsed.origin}${pathname}`
}

/** 主动拉取并校验远端 ExPubBook 静态包的 manifest.json（带时间戳防缓存）。 */
export async function probeExPubBookManifest(rawUrl: string): Promise<I_BookDevProbeResult> {
  const baseUrl = normalizeBookBaseUrl(rawUrl)
  const manifestUrl = `${resolveBookRelativeUrl({ baseUrl, relativePath: 'manifest.json' })}?t=${Date.now()}`

  let res: Response
  try {
    res = await fetch(manifestUrl, { cache: 'no-store' })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    throw new Error(
      `无法连接到 ${manifestUrl}（请确认静态服务已启动且已开启 CORS 允许跨域）：${msg}`,
    )
  }

  if (!res.ok) {
    throw new Error(`拉取 manifest.json 失败（HTTP ${res.status}）：${manifestUrl}`)
  }

  let rawJson: unknown
  try {
    rawJson = await res.json()
  } catch {
    throw new Error(`返回内容不是有效的 JSON：${manifestUrl}`)
  }

  const manifest = validateExPubBookManifest(rawJson)
  let articleCount = 0
  for (const ch of manifest.chapters) {
    articleCount += ch.articles.length
  }
  const sharedCount = isNotNil(manifest.shared) ? Object.keys(manifest.shared).length : 0

  return {
    baseUrl,
    manifest,
    chapterCount: manifest.chapters.length,
    articleCount,
    sharedCount,
  }
}

function buildUniqueSourceId(options: {
  preferredSlug: string
  existing: readonly I_BookDevSource[]
  baseUrl: string
}): string {
  const existingByUrl = options.existing.find((item) => item.baseUrl === options.baseUrl)
  if (isNotNil(existingByUrl)) return existingByUrl.id

  const usedIds = new Set(options.existing.map((item) => item.id))
  const base = options.preferredSlug.replace(/[^a-zA-Z0-9_-]+/g, '-')
  const safeBase = base.length > 0 ? base : 'book'
  if (!usedIds.has(safeBase)) return safeBase

  let seq = 2
  while (usedIds.has(`${safeBase}-${seq}`)) {
    seq += 1
  }
  return `${safeBase}-${seq}`
}

export function useBookDevStore() {
  const [sources, setSources] = useAtom(bookDevSourcesAtom)

  const upsertFromProbe = useCallback(
    (options: {
      probe: I_BookDevProbeResult
      label?: string
      isRemoteModulesAllowed?: boolean
    }): I_BookDevSource => {
      const { probe } = options
      let savedRecord: I_BookDevSource | null = null

      setSources((prev) => {
        const current = defaultTo(prev, [])
        const id = buildUniqueSourceId({
          preferredSlug: probe.manifest.slug,
          existing: current,
          baseUrl: probe.baseUrl,
        })
        const prevItem = current.find((item) => item.id === id)
        const nextLabel =
          isString(options.label) && options.label.trim().length > 0
            ? options.label.trim()
            : prevItem?.label
        const record: I_BookDevSource = {
          id,
          baseUrl: probe.baseUrl,
          label: nextLabel,
          isRemoteModulesAllowed: defaultTo(
            options.isRemoteModulesAllowed,
            defaultTo(prevItem?.isRemoteModulesAllowed, true),
          ),
          title: probe.manifest.title,
          slug: probe.manifest.slug,
          description: probe.manifest.description,
          author: probe.manifest.author,
          icon: probe.manifest.icon,
          chapterCount: probe.chapterCount,
          articleCount: probe.articleCount,
          sharedCount: probe.sharedCount,
          updatedAt: probe.manifest.updatedAt,
          lastConnectedAt: Date.now(),
        }
        savedRecord = record
        if (isNotNil(prevItem)) {
          return current.map((item) => (item.id === id ? record : item))
        }
        return [record, ...current]
      })

      if (isNil(savedRecord)) {
        return {
          id: probe.manifest.slug,
          baseUrl: probe.baseUrl,
          isRemoteModulesAllowed: defaultTo(options.isRemoteModulesAllowed, true),
          title: probe.manifest.title,
          slug: probe.manifest.slug,
        }
      }
      return savedRecord
    },
    [setSources],
  )

  const toggleRemoteModules = useCallback(
    (sourceId: string) => {
      setSources((prev) =>
        defaultTo(prev, []).map((item) =>
          item.id === sourceId
            ? { ...item, isRemoteModulesAllowed: !item.isRemoteModulesAllowed }
            : item,
        ),
      )
    },
    [setSources],
  )

  const updateLabel = useCallback(
    (options: { sourceId: string; label: string }) => {
      const trimmed = options.label.trim()
      setSources((prev) =>
        defaultTo(prev, []).map((item) =>
          item.id === options.sourceId
            ? { ...item, label: trimmed.length > 0 ? trimmed : void 0 }
            : item,
        ),
      )
    },
    [setSources],
  )

  const removeSource = useCallback(
    (sourceId: string) => {
      setSources((prev) => defaultTo(prev, []).filter((item) => item.id !== sourceId))
    },
    [setSources],
  )

  return {
    sources: defaultTo(sources, []),
    upsertFromProbe,
    toggleRemoteModules,
    updateLabel,
    removeSource,
  }
}

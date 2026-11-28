/**
 * 网络内容源（网络连接制度）—— 壳子侧 store 与协议实现
 *
 * 架构依据见 AGENTS.md「网络连接制度」：壳子永远是 HTTP 客户端，主动 fetch
 * 内容源的 manifest.json；每个源可承载多个作者（publishers 数组），每个作者
 * 注册为独立的 publisher，进入自己的 /view/<作者>/<文章> 子页面（iframe 渲染
 * 编译好的 HTML，与本地插件作者同权并列）。
 *
 * 数据流：
 * - networkSourcesAtom（持久化，localStorage）：已添加的源地址列表
 * - networkManifestsAtom（内存，会话级）：各源最近一次成功拉取的 manifest
 * - 添加源时同步 fetch 校验，成功才入列表；manifest 无效/不可达直接报错给 UI
 */
import { atom, useAtomValue, getDefaultStore } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import { isNil } from 'es-toolkit/predicate'
import { fetchExPubManifest } from '@guohub8080/expub-tool/protocol'
import { defaultTo } from 'es-toolkit/compat'
import { getDayjs } from '@utils/utDateTime/exDayjs'
import { registerNetworkArticle, unregisterNetworkArticles, getLocalPublisherIds } from './articlesLoader'
import type { T_PlatformDecl } from './articlesLoader'

/** 网络源 placeholder 组件（文章渲染由 /view/:netPublisher/:netArticle 参数路由的 iframe 承接） */
const NetworkArticleStub = () => null

/** manifest 作者名（string | string[]）折叠成单行字符串——author/摘要等纯文本场景用；
 *  卡片场景（BookCard 的 name）传原值，数组可渲染成两行 */
export function networkPublisherNameToString(name: string | string[]): string {
  return Array.isArray(name) ? name.join('') : name
}

/**
 * 把 manifest 同步进统一 articleMap（网络文章与本地文章在侧栏/搜索/筛选/最新文章上完全一致）。
 * 先按源标记清掉旧注册再全量注册（refresh 场景下文章列表变更也能正确同步）。
 */
function syncManifestToArticleMap(sourceUrl: string, manifest: NetworkManifest): void {
  unregisterNetworkArticles(sourceUrl)
  for (const p of manifest.publishers) {
    for (const a of p.articles) {
      registerNetworkArticle({
        id: a.id,
        title: a.title,
        stamp: getDayjs(defaultTo(a.stamp, '1970-01-01 00:00:00')),
        author: defaultTo(a.author, networkPublisherNameToString(p.name)),
        subtitle: a.subtitle,
        cover: a.cover,
        tag: a.tag,
        category: a.category,
        platforms: a.platforms,
        jsx: NetworkArticleStub,
        publisherId: p.id,
        publisherName: p.name,
        _filePath: `${sourceUrl}/${a.html}`,
        _network: sourceUrl,
      })
    }
  }
}

// ============================================ 协议类型（manifest.json schema v1） ============================================

/** manifest 内的单篇文章 */
export interface NetworkManifestArticle {
  /** 文章 id（publisher 内唯一，用作路由段；跨 publisher 可重复——壳子按
   *  source + publisher + id 命名空间） */
  id: string
  title: string
  /** 时间戳字符串，精确到秒（"YYYY-MM-DD HH:mm:ss"）——唯一时间字段 */
  stamp: string
  /** 文章作者（列表显示用）；不填回落该文章所属发布者名 */
  author?: string
  /** 副标题（微信摘要），可选；操作面板「复制副标题」用 */
  subtitle?: string
  /** 封面图（url 必填，crops 可选——微信归一化裁剪，键对齐 picCrop_235_1 / picCrop_1_1，
   *  [x1,y1,x2,y2] 0–1 相对原图），可选；壳子按需消费，形状以载荷为准（与上游来源无关） */
  cover?: {
    url: string
    crops?: Partial<Record<'picCrop_235_1' | 'picCrop_1_1', readonly [number, number, number, number]>>
  }
  category?: string
  tag?: string[]
  /** 文章声明的平台版本（分平台渲染）：面板「平台」选择器的选项来源（字符串简写或 { key, name?, html? }） */
  platforms?: T_PlatformDecl[]
  /** 编译好的文章 HTML 相对源根路径，如 articles/2026-09-18-post.html */
  html: string
}

/** manifest 内的单个作者（注册为独立 publisher） */
export interface NetworkManifestPublisher {
  /** 作者 id（要求与壳子内置/其他源的 publisherId 不冲突，冲突时本地静态路由优先遮蔽） */
  id: string
  /** 显示名（书脊/卡片标题）：字符串 = 单行；字符串数组 = 卡片逐行排（两行卡片） */
  name: string | string[]
  /** 头像相对源根路径，可选 */
  avatar?: string
  /** 头像圆角，可选（'999px'=圆形；未声明 = 0 方角，与本地 publisher 一致） */
  avatarRadius?: string
  /** 书本卡片主题色（对齐现有 BookCard 的 PublisherTheme） */
  theme?: {
    spine: [string, string]
    cover: [string, string]
    textColor?: string
  }
  /** 排序权重，可选 */
  weight?: number
  articles: NetworkManifestArticle[]
}

/** 内容源根下的 manifest.json 结构 */
export interface NetworkManifest {
  /** 协议版本，当前为 1 */
  version: number
  publishers: NetworkManifestPublisher[]
}

// ============================================ atoms ============================================

/** 已添加的内容源（持久化；一源一项，url 为源根地址） */
export interface NetworkSource {
  url: string
  addedAt: number
}

export const networkSourcesAtom = atomWithStorage<NetworkSource[]>('network-sources', [])

/** 各源最近一次成功拉取的 manifest（内存态；刷新后由重连/访问时重新拉取） */
export const networkManifestsAtom = atom<Record<string, NetworkManifest>>({})

/** 源连接状态（内存态，会话级）：key 为规范化源根地址。
 *  启动恢复/重连失败不再 toast 打扰，改记录于此，由首页常态小卡片
 *  （NetworkStatusCard）柔性提示并引导进设置页处理。 */
export interface NetworkSourceStatus {
  state: 'pending' | 'ok' | 'error'
  /** state === 'error' 时的人话失败原因 */
  message?: string
}

export const networkSourceStatusAtom = atom<Record<string, NetworkSourceStatus>>({})

// ============================================ 协议校验与拉取 ============================================

class NetworkSourceError extends Error {}

/**
 * 拉取并校验某源的 manifest（协议 fetchExPubManifest 一站式 + 本仓的人话状态码增强）。
 * @param sourceUrl 源根地址（如 http://localhost:6799），末尾斜杠会被规范化
 */
export async function fetchNetworkManifest(sourceUrl: string): Promise<NetworkManifest> {
  const result = await fetchExPubManifest(sourceUrl)
  if (result.ok) return result.value as NetworkManifest
  // strict:false 下判别联合不按 ok 收窄，显式取失败分支（协议保证 ok=false 必有 errors）
  const { errors } = result as { errors: string[] }
  // 协议错误人话化之上补按状态码给提示：404 = 源根没有 manifest.json；5xx = 源端内部错误
  const statusHint = errors[0]?.includes('HTTP 404')
    ? '（源根下没有 manifest.json）'
    : errors[0]?.match(/HTTP 5\d+/)
      ? '（源服务器内部错误，请检查源端终端日志）'
      : errors[0]?.includes('Failed to fetch') || errors[0]?.includes('NetworkError') || errors[0]?.includes('fetch')
        ? '（无法连接源或未开 CORS）'
        : ''
  throw new NetworkSourceError(`${errors.join('；')}${statusHint}`)
}

// ============================================ 写操作（getDefaultStore，非 React 调用点同样可用） ============================================

/**
 * 直接从 localStorage 读已存源（绕开 atomWithStorage 的 hydrate 时序——
 * getDefaultStore 首读返回默认值，异步 hydrate 仅通知订阅者；写操作若基于
 * 未 hydrate 的内存值会覆盖丢失已存源）。
 * 兼容两种落盘格式：jotai v2 实际写裸数组；历史版本曾写 {"state": <值>, "version": 0} 包装。
 */
function readPersistedSources(): NetworkSource[] {
  try {
    const raw = localStorage.getItem('network-sources')
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed as NetworkSource[]
    if (Array.isArray((parsed as { state?: unknown })?.state)) {
      return (parsed as { state: NetworkSource[] }).state
    }
    return []
  } catch {
    return []
  }
}

/**
 * publisher id 撞车检测（实测踩坑：本地 publisher 与网络源同 id 会在 articleMap/
 * 路由层合并错乱，Home 点进后中栏空白）。
 * 检查一个 manifest 的 publishers 是否与 ① 本地 publisher ② 其他网络源撞 id，
 * 返回人话描述列表（空数组 = 无冲突）。
 */
function collectPublisherIdCollisions(sourceUrl: string, manifest: NetworkManifest): string[] {
  const problems: string[] = []
  // 同一 manifest 内也不允许重复（协议校验之外再兜一层，兼容旧版校验器）
  const selfIds = new Set<string>()
  for (const p of manifest.publishers) {
    if (selfIds.has(p.id)) {
      problems.push(`源 ${sourceUrl} 的 manifest 内作者 id「${p.id}」重复（同一 manifest 内 publisher id 必须唯一）`)
    }
    selfIds.add(p.id)
  }
  const localIds = getLocalPublisherIds()
  for (const p of manifest.publishers) {
    if (localIds.has(p.id)) {
      problems.push(`源 ${sourceUrl} 的作者 id「${p.id}」（${networkPublisherNameToString(p.name)}）与本地 publisher 撞车，请改其中一侧的 id`)
    }
  }
  const store = getDefaultStore()
  const others = store.get(networkManifestsAtom)
  for (const [otherRoot, otherManifest] of Object.entries(others)) {
    if (otherRoot === sourceUrl) continue
    const otherIds = new Set(otherManifest.publishers.map((x) => x.id))
    for (const p of manifest.publishers) {
      if (otherIds.has(p.id)) {
        problems.push(`源 ${sourceUrl} 的作者 id「${p.id}」（${networkPublisherNameToString(p.name)}）与已连源 ${otherRoot} 撞车`)
      }
    }
  }
  return problems
}

// ── 源变更串行队列：add/refresh 都会读改写源清单与 articleMap，撞车检测必须原子 ──
let sourceMutationQueue: Promise<unknown> = Promise.resolve()
function enqueueSourceMutation<T>(job: () => Promise<T>): Promise<T> {
  const run = sourceMutationQueue.then(() => job(), () => job())
  sourceMutationQueue = run.then(() => undefined, () => undefined)
  return run
}

export const normalizeSourceUrl = (sourceUrl: string): string => sourceUrl.trim().replace(/\/+$/, '')

export function isSourcePersisted(url: string): boolean {
  return readPersistedSources().some((s) => s.url === url)
}

/**
 * 拉取并写入单个已存源（调用方保证串行）。撞车/拉取失败都不写入——旧 manifest
 * 原样保留，避免用一份会破坏 publisher 唯一性的新清单去动 articleMap。
 */
async function refreshSourceNow(sourceUrl: string): Promise<NetworkManifest | null> {
  const root = normalizeSourceUrl(sourceUrl)
  if (!isSourcePersisted(root)) return null
  const manifest = await fetchNetworkManifest(root)
  // 拉取期间源可能被移除：不写回（否则会复活已删源）
  if (!isSourcePersisted(root)) return null
  const collisions = collectPublisherIdCollisions(root, manifest)
  if (collisions.length > 0) {
    throw new NetworkSourceError(`publisher id 撞车，已拒绝刷新 ${root}：${collisions.join('；')}`)
  }
  const store = getDefaultStore()
  store.set(networkManifestsAtom, { ...store.get(networkManifestsAtom), [root]: manifest })
  syncManifestToArticleMap(root, manifest)
  return manifest
}

/**
 * 添加源：先拉取校验 manifest，成功才写入列表并缓存 manifest。
 * 返回拉取到的 manifest 供 UI 展示；失败抛 NetworkSourceError。
 * publisher id 与本地/其他源撞车时直接拒绝接入（防患于入口）。
 * 撞车检查前先把已存但本会话未加载的源补齐——否则离线/启动竞态里的源
 * 不在 networkManifestsAtom 里，检查会漏。
 */
export function addNetworkSource(sourceUrl: string): Promise<NetworkManifest> {
  const root = normalizeSourceUrl(sourceUrl)
  if (!/^https?:\/\//.test(root)) return Promise.reject(new NetworkSourceError('地址需以 http:// 或 https:// 开头'))

  return enqueueSourceMutation(async () => {
    if (isSourcePersisted(root)) throw new NetworkSourceError('该源已添加')

    const loaded = getDefaultStore().get(networkManifestsAtom)
    const missing = readPersistedSources().map((s) => s.url).filter((url) => isNil(loaded[url]))
    for (const url of missing) {
      try {
        await refreshSourceNow(url)
      } catch (error) {
        if (!isSourcePersisted(url)) continue
        const reason = error instanceof Error ? error.message : String(error)
        throw new NetworkSourceError(`无法确认已存源 ${url} 的作者 id（${reason}）；为避免 publisher id 撞车，请先修复或移除该源再添加`)
      }
    }

    const manifest = await fetchNetworkManifest(root)
    if (isSourcePersisted(root)) throw new NetworkSourceError('该源已添加')
    const collisions = collectPublisherIdCollisions(root, manifest)
    if (collisions.length > 0) throw new NetworkSourceError(collisions.join('；'))

    const store = getDefaultStore()
    store.set(networkSourcesAtom, [...readPersistedSources(), { url: root, addedAt: Date.now() }])
    store.set(networkManifestsAtom, { ...store.get(networkManifestsAtom), [root]: manifest })
    store.set(networkSourceStatusAtom, { ...store.get(networkSourceStatusAtom), [root]: { state: 'ok' } })
    syncManifestToArticleMap(root, manifest)
    return manifest
  })
}

/** 删除源（同时清掉缓存的 manifest 与注册进 articleMap 的文章；合并基线同 add 取 localStorage 实况） */
export function removeNetworkSource(sourceUrl: string): void {
  const store = getDefaultStore()
  const root = normalizeSourceUrl(sourceUrl)
  const persisted = readPersistedSources()
  store.set(networkSourcesAtom, persisted.filter((s) => s.url !== root))
  const manifests = { ...store.get(networkManifestsAtom) }
  delete manifests[root]
  store.set(networkManifestsAtom, manifests)
  const statuses = { ...store.get(networkSourceStatusAtom) }
  delete statuses[root]
  store.set(networkSourceStatusAtom, statuses)
  unregisterNetworkArticles(root)
}

/** 重连某个已存源（刷新其 manifest 缓存并同步 articleMap）；失败写入 networkSourceStatusAtom
 *  并抛错（不 toast——首页常态卡片柔性提示，设置页有自己的反馈条），不影响已存列表。
 *  串行执行；撞车直接拒绝刷新并保留旧 manifest（不允许带病写入，否则路由按
 *  publisher+article 解析时会出现两个源争同一路径）。 */
export function refreshNetworkSource(sourceUrl: string): Promise<NetworkManifest> {
  const root = normalizeSourceUrl(sourceUrl)
  const store = getDefaultStore()
  const setStatus = (status: NetworkSourceStatus) => {
    store.set(networkSourceStatusAtom, { ...store.get(networkSourceStatusAtom), [root]: status })
  }
  setStatus({ state: 'pending' })
  return enqueueSourceMutation(async () => {
    const manifest = await refreshSourceNow(root)
    if (isNil(manifest)) throw new NetworkSourceError('该源已移除，刷新已取消')
    return manifest
  }).then(
    (manifest) => {
      setStatus({ state: 'ok' })
      return manifest
    },
    (error: unknown) => {
      const message = error instanceof Error ? error.message : String(error)
      // 拉取期间源被移除：错误对已不存在的源无意义，清状态而非记失败
      if (isSourcePersisted(root)) {
        setStatus({ state: 'error', message })
      } else {
        const next = { ...store.get(networkSourceStatusAtom) }
        delete next[root]
        store.set(networkSourceStatusAtom, next)
      }
      console.error(`[network-source] 重连失败 ${root}：${message}`)
      throw error
    },
  )
}

/** 重连某批源（刷新其 manifest 缓存）；失败抛错，不影响已存列表 */
export async function refreshNetworkSources(sources: NetworkSource[]): Promise<void> {
  await Promise.allSettled(sources.map((s) => refreshNetworkSource(s.url)))
}

/**
 * 应用启动时恢复网络源：拉取本会话尚无 manifest 的已存源并注册进 articleMap。
 * main.tsx 调用一次；在此之前的恢复只挂在 Home 挂载 effect 上，
 * 直接进文章列表等入口会话内不经过 Home，网络文章就不进列表（已修）。
 */
export function restoreNetworkSources(): void {
  const store = getDefaultStore()
  const persisted = readPersistedSources()
  if (persisted.length === 0) return
  const manifests = store.get(networkManifestsAtom)
  const missing = persisted.filter((s) => isNil(manifests[s.url]))
  if (missing.length === 0) return
  refreshNetworkSources(missing)
}

// ============================================ 查询（供路由/页面消费） ============================================

/** 全部（源 × 作者）展平：每项带源根，供 /view/<作者>/<文章> 解析 */
export interface NetworkPublisherRef {
  sourceUrl: string
  publisher: NetworkManifestPublisher
}

export function getNetworkPublishers(): NetworkPublisherRef[] {
  const manifests = getDefaultStore().get(networkManifestsAtom)
  const refs: NetworkPublisherRef[] = []
  for (const [sourceUrl, manifest] of Object.entries(manifests)) {
    for (const publisher of manifest.publishers) {
      refs.push({ sourceUrl, publisher })
    }
  }
  return refs
}

/** 解析网络文章：作者 id + 文章 id → 源与 iframe URL（找不到返回 null）。
 *  返回 sourceUrl 供元数据 patch 精确定位到同一个源（撞车残留时也不串源）。 */
export interface ResolvedNetworkArticle {
  sourceUrl: string
  publisher: NetworkManifestPublisher
  article: NetworkManifestArticle
  url: string
}

export function resolveNetworkArticle(publisherId: string, articleId: string): ResolvedNetworkArticle | null {
  for (const { sourceUrl, publisher } of getNetworkPublishers()) {
    if (publisher.id !== publisherId) continue
    const article = publisher.articles.find((a) => a.id === articleId)
    if (isNil(article)) continue
    return {
      sourceUrl,
      publisher,
      article,
      url: `${sourceUrl}/${article.html.replace(/^\.\//, '').replace(/^\/+/, '')}`,
    }
  }
  return null
}

/** 解析网络文章 URL（保留的窄接口；需要源信息时用 resolveNetworkArticle） */
export function resolveNetworkArticleUrl(publisherId: string, articleId: string): string | null {
  return defaultTo(resolveNetworkArticle(publisherId, articleId)?.url, null)
}

/** 某作者的 manifest 元信息（头像完整 URL 等）；供 UI 消费 */
export function getNetworkPublisherMeta(publisherId: string): NetworkPublisherRef | null {
  return defaultTo(getNetworkPublishers().find((r) => r.publisher.id === publisherId), null)
}

// ============================================ 消费侧薄 hook ============================================

export function useNetworkSources() {
  return useAtomValue(networkSourcesAtom)
}

export function useNetworkManifests() {
  return useAtomValue(networkManifestsAtom)
}

export function useNetworkSourceStatuses() {
  return useAtomValue(networkSourceStatusAtom)
}

export function useNetworkSourceActions() {
  return {
    add: addNetworkSource,
    remove: removeNetworkSource,
    refresh: refreshNetworkSource,
  }
}

import { Dayjs } from 'dayjs'
import { ReactNode, ComponentType } from 'react'
import { isString, isFunction, isNil, isNotNil, isPlainObject } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { publisherConfigModules, publisherArticleModules } from './publisherBranches.generated'

// ============================================ 类型定义 ============================================

/** 文章声明的平台版本：{ key, name, html? } 对象（与 tool manifest 契约一致）。 */
export type T_PlatformDecl = { key: string; name: string; html?: string }

export interface ArticleMeta {
  title: string
  /** 发布时间戳（精确到秒）——文章 meta 声明的 stamp 字段（本地直出/manifest 透传），全链路唯一时间源 */
  stamp: Dayjs
  id: string
  subtitle?: string
  author?: string
  tag?: string[]
  category?: string
  /** 文章声明的平台版本（分平台渲染）：面板「平台」选择器的选项来源。
   *  必须是 { key, name, html? } 对象数组；缺省/空 = 未声明平台变体，面板不出现平台选择区。 */
  platforms?: T_PlatformDecl[]
  /** 文章封面（微信归一化裁剪模型，ActionPanel 封面区消费）：
   *  crops 键对齐 picCrop_235_1 / picCrop_1_1（[x1,y1,x2,y2] 0–1 相对原图），缺省 = 官方居中裁剪 */
  cover?: {
    url: string
    crops?: Partial<Record<'picCrop_235_1' | 'picCrop_1_1', readonly [number, number, number, number]>>
  }
}

export interface ArticleData extends ArticleMeta {
  jsx: ComponentType
  publisherId?: string
  publisherName?: string | string[]
  _filePath: string
  _textContent?: string
  /** 网络源文章的来源标记（源根 URL），仅网络注册的文章携带 */
  _network?: string
}

export interface ArticleListItem {
  id: string
  /** 视图唯一键 = publisher/id（article id 只保证 publisher 内唯一，列表 key/选中态用它） */
  viewKey: string
  title: string
  /** 副标题（微信摘要）——列表「显示副标题」开关消费 */
  subtitle?: string
  stamp: Dayjs
  author?: string
  tag?: string[]
  category?: string
  publisherId?: string
  path: string
  filePath: string
  /** 文章封面（微信归一化裁剪模型）：SideList 缩略图消费（主图 2.35:1 + 次图 1:1 等高一行） */
  cover?: ArticleMeta['cover']
}

interface PublisherConfig {
  publisherId: string
  publisherName?: string | string[]
  articleDir?: string
  [key: string]: unknown
}

// ============================================ 文章存储 ============================================

const articleMap = new Map<string, ArticleData>()

// ============================================ 工具函数 ============================================

/** 平台声明合法性：与 tool manifest 一致，必须是 { key, name, html? } 对象。 */
const isPlatformDecl = (decl: unknown): decl is T_PlatformDecl =>
  isPlainObject(decl)
  && isString(decl['key']) && decl['key'] !== ''
  && isString(decl['name']) && decl['name'] !== ''
  && (isNil(decl['html']) || (isString(decl['html']) && decl['html'] !== ''))

function validateArticleMeta(meta: Record<string, unknown>, filePath: string): ArticleMeta | null {
  // 检查必填字段
  if (!meta.title || !isString(meta.title)) {
    console.warn(`[articlesLoader] 跳过: ${filePath} - 缺少 title`)
    return null
  }

  if (!meta.stamp || !isFunction((meta.stamp as Dayjs).format)) {
    console.warn(`[articlesLoader] 跳过: ${filePath} - 缺少 stamp 或格式不正确`)
    return null
  }

  if (!isString(meta.id) || meta.id.trim().length === 0) {
    throw new Error(`[articlesLoader] ${filePath} 缺少 id，请填写`)
  }
  const id = meta.id

  const platformsValue = meta.platforms
  if (isNotNil(platformsValue) && (!Array.isArray(platformsValue) || !platformsValue.every(isPlatformDecl))) {
    throw new Error(`[articlesLoader] ${filePath} platforms 必须是 { key, name } 对象数组`)
  }

  return {
    title: meta.title as string,
    stamp: meta.stamp as Dayjs,
    id: id as string,
    subtitle: meta.subtitle as string | undefined,
    author: meta.author as string | undefined,
    tag: Array.isArray(meta.tag) ? meta.tag as string[] : undefined,
    category: meta.category as string | undefined,
    platforms: isNil(platformsValue) ? undefined : platformsValue as T_PlatformDecl[],
    cover: meta.cover as ArticleMeta['cover'],
  }
}

/**
 * 判断文章是否是 demo/示例文章（mock publisher 的占位文章）
 */
function isDemoArticle(id: string, title: string): boolean {
  // ID 包含 demo
  if (id.toLowerCase().includes('demo')) return true
  // 标题包含"示例文章"
  if (title.includes('示例文章')) return true
  return false
}

function registerArticle(data: ArticleData) {
  if (articleMap.has(data.id)) {
    console.warn(`[articlesLoader] ID 冲突: ${data.id} 已存在，跳过 ${data._filePath}`)
    return
  }
  // 跳过 demo 文章
  if (isDemoArticle(data.id, data.title)) {
    console.log(`[articlesLoader] 跳过 demo 文章: ${data.id} - ${data.title}`)
    return
  }
  // ID 不允许以下划线开头（下划线开头的 ID 保留给系统内部使用，如 _empty）
  if (data.id.startsWith('_')) {
    console.warn(`[articlesLoader] ID 以下划线开头，跳过: ${data.id} - ${data._filePath}`)
    return
  }
  articleMap.set(data.id, data)
}

// ============================================ 网络源动态注册（网络连接制度） ============================================

/**
 * 网络源文章动态注册：让网络文章进入统一的 articleMap，
 * 侧栏列表 / 全屏搜索 / 分类筛选 / 最新文章查询等全部消费方自动与本地文章一致。
 *
 * 与本地文章的差异：不参与静态路由生成（generateArticleRoutes 仅构建期跑一次），
 * 网络文章的实际渲染由 /view/:netPublisher/:netArticle 参数路由（iframe）承接，
 * 因此 jsx 传占位组件即可。键按 source + publisher + id 命名空间——本地文章沿用
 * 裸 id，网络文章不再和本地/其他源的同名 id 互相覆盖；本地静态路由在前，天然优先。
 */
function networkArticleKey(data: ArticleData): string {
  return `${defaultTo(data._network, '')}::${defaultTo(data.publisherId, 'expubgo')}::${data.id}`
}

export function registerNetworkArticle(data: ArticleData): void {
  const key = networkArticleKey(data)
  if (articleMap.has(key)) return
  articleMap.set(key, data)
}

/** 网络文章查找（source 不参与查询：publisher id 由 networkSources 的撞车检测保证跨源唯一）；
 *  传入 sourceUrl 时精确限定到该源——元数据 patch 用，撞车残留时也不会串到别的源。 */
function findNetworkArticle(publisherId: string, articleId: string, sourceUrl?: string): ArticleData | undefined {
  for (const data of articleMap.values()) {
    if (
      isNotNil(data._network)
      && (isNil(sourceUrl) || data._network === sourceUrl)
      && (data.publisherId || 'expubgo') === publisherId
      && data.id === articleId
    ) return data
  }
  return undefined
}

/**
 * 按路由 /view/:publisher/:id 取文章：本地裸 id 在前（静态路由优先），
 * 未命中再查网络命名空间。
 */
export function getArticleByView(publisherId: string, articleId: string): ArticleData | undefined {
  const local = articleMap.get(articleId)
  if (isNotNil(local) && (local.publisherId || 'expubgo') === publisherId) return local
  return findNetworkArticle(publisherId, articleId)
}

/**
 * 网络文章元数据补丁（iframe 元数据上报协议消费端）：源页渲染时把自己声明的文章元数据
 * 的一手数据（cover 等）经 postMessage 报给壳子，NetworkArticlePage 收到后打进来——
 * manifest 通道只带列表级字段，这里补齐 manifest 生成端没覆盖的字段。
 * 仅网络文章可打（本地文章不受影响）；patch 里的 undefined 值不覆盖已有值。
 */
export function patchNetworkArticle(sourceUrl: string, publisherId: string, articleId: string, patch: Partial<ArticleData>): void {
  const existing = findNetworkArticle(publisherId, articleId, sourceUrl)
  if (!existing) return
  for (const [key, value] of Object.entries(patch)) {
    if (isNil(value)) continue
    ;(existing as unknown as Record<string, unknown>)[key] = value
  }
}

/** 本地 publisher id 注册表（含系统默认 expubgo），loadAllArticles 装载时收集。
 *  供网络源做撞车检测：网络 manifest 的 publisher id 不得与本地重名（重名会在
 *  articleMap/publisher 路由层合并错乱，实测踩坑：Home 点进后中栏空白）。 */
const localPublisherIds = new Set<string>(['expubgo'])

/** 取本地全部 publisher id（拷贝），网络源 addNetworkSource/refresh 时做冲突检查用 */
export function getLocalPublisherIds(): Set<string> {
  return new Set(localPublisherIds)
}

/** 移除某网络源注册的全部文章（源删除/刷新前重注册时调用；不影响本地文章） */
export function unregisterNetworkArticles(sourceUrl: string): void {
  for (const [id, data] of articleMap) {
    if (data._network === sourceUrl) articleMap.delete(id)
  }
}

// ============================================ 扫描逻辑 ============================================

/**
 * 扫描单个文件
 */
function scanFile(
  module: Record<string, unknown>,
  filePath: string,
  publisherInfo?: { id: string; name?: string | string[] }
) {
  const ext = filePath.split('.').pop()?.toLowerCase()

  // 处理 .tsx / .jsx
  if (ext === 'tsx' || ext === 'jsx') {
    const defaultExport = module.default
    if (!isPlainObject(defaultExport)) {
      console.warn(`[articlesLoader] 跳过: ${filePath} - 没有默认导出`)
      return
    }

    const meta = validateArticleMeta(defaultExport as Record<string, unknown>, filePath)
    if (!meta) return

    const jsx = (defaultExport as Record<string, unknown>).jsx
    if (!jsx || !isFunction(jsx)) {
      console.warn(`[articlesLoader] 跳过: ${filePath} - 缺少 jsx 组件`)
      return
    }

    registerArticle({
      ...meta,
      jsx: jsx as ComponentType,
      publisherId: publisherInfo?.id,
      publisherName: publisherInfo?.name,
      _filePath: filePath,
    })
    return
  }

  // 处理 .mdx
  if (ext === 'mdx') {
    // MDX 文件导出的是变量，不是默认对象
    const title = module.title
    const stamp = module.stamp
    const id = module.id
    const subtitle = module.subtitle
    const cover = module.cover
    const author = module.author
    const tag = module.tag
    const category = module.category

    const meta = validateArticleMeta(
      { title, stamp, id, subtitle, cover, author, tag, category } as Record<string, unknown>,
      filePath
    )
    if (!meta) return

    // MDX 的默认导出是内容组件
    const MDXContent = module.default
    if (!MDXContent || !isFunction(MDXContent)) {
      console.warn(`[articlesLoader] 跳过: ${filePath} - MDX 没有默认导出组件`)
      return
    }

    registerArticle({
      ...meta,
      jsx: MDXContent as ComponentType,
      publisherId: publisherInfo?.id,
      publisherName: publisherInfo?.name,
      _filePath: filePath,
    })
    return
  }
}

/**
 * 判断文件夹是否是文章单位（包含 index.tsx/index.jsx/index.mdx）
 */
function isArticleUnit(folderPath: string, modules: Record<string, Record<string, unknown>>): boolean {
  const indexExts = ['index.tsx', 'index.jsx', 'index.mdx']
  return indexExts.some(ext => {
    const indexPath = `${folderPath}/${ext}`
    return modules[indexPath] !== undefined
  })
}

/**
 * 递归扫描文件夹
 */
function scanFolder(
  folderPath: string,
  modules: Record<string, Record<string, unknown>>,
  publisherInfo?: { id: string; name?: string | string[] }
) {
  // 检查是否是文章单位
  if (isArticleUnit(folderPath, modules)) {
    // 优先使用 index.tsx，然后是 index.jsx，最后是 index.mdx
    const indexFiles = ['index.tsx', 'index.jsx', 'index.mdx']
    for (const indexFile of indexFiles) {
      const indexPath = `${folderPath}/${indexFile}`
      if (modules[indexPath]) {
        scanFile(modules[indexPath], indexPath, publisherInfo)
        return
      }
    }
  }

  // 不是文章单位，继续遍历子内容
  const processedFolders = new Set<string>()

  for (const filePath in modules) {
    if (!filePath.startsWith(folderPath + '/')) continue

    const relativePath = filePath.slice(folderPath.length + 1)
    const firstSegment = relativePath.split('/')[0]

    // 如果是直接子文件（不在子文件夹里）
    if (!relativePath.includes('/')) {
      scanFile(modules[filePath], filePath, publisherInfo)
      continue
    }

    // 如果是子文件夹，只处理一次
    const subFolderPath = `${folderPath}/${firstSegment}`
    if (!processedFolders.has(subFolderPath)) {
      processedFolders.add(subFolderPath)
      scanFolder(subFolderPath, modules, publisherInfo)
    }
  }
}

// ============================================ 加载入口 ============================================

/**
 * 加载所有文章
 */
function loadAllArticles() {
  // 1. 加载默认文章（src/dev/articles/examples/），publisherId 统一为 'expubgo'
  const defaultModules = import.meta.glob('./examples/**/*.{tsx,jsx,mdx}', { eager: true })
  scanFolder('./examples', defaultModules as Record<string, Record<string, unknown>>, {
    id: 'expubgo',
    name: '系统默认',
  })

  // 2. 加载 publisher 配置与文章模块
  // 按名字拆分的 glob 分支在生成文件 publisherBranches.generated.tsx 中（含本地目录名，已 gitignore），
  // 公共代码只消费其导出，选择性构建（tree-shake）由生成文件内的 __PUB_<NAME>__ 守卫完成
  const publisherConfigs = publisherConfigModules as Record<string, { default: PublisherConfig }>
  const allPublisherModules = publisherArticleModules

  for (const configPath in publisherConfigs) {
    const config = publisherConfigs[configPath].default
    if (!config.articleDir) continue

    const publisherDir = configPath.replace('/publisher.config.ts', '')
    const articleDir = `${publisherDir}/${config.articleDir.replace(/^\.\//, '')}`

    // 过滤出当前 publisher 的文章模块
    const publisherModules: Record<string, Record<string, unknown>> = {}
    for (const modulePath in allPublisherModules) {
      if (modulePath.startsWith(articleDir + '/')) {
        publisherModules[modulePath] = allPublisherModules[modulePath]
      }
    }

    if (Object.keys(publisherModules).length === 0) {
      console.warn(`[articlesLoader] Publisher ${config.publisherId} 的文章目录为空: ${articleDir}`)
      continue
    }

    scanFolder(articleDir, publisherModules, {
      id: config.publisherId,
      name: config.publisherName,
    })
    localPublisherIds.add(config.publisherId)
  }

  console.log(`[articlesLoader] 共加载 ${articleMap.size} 篇文章`)
}

// 初始化加载
loadAllArticles()

// ============================================ 导出 API ============================================

/**
 * 根据文章 ID 获取文章数据（裸 id：本地文章；网络文章请用 getArticleByView）
 */
export function getArticleById(articleId: string): ArticleData | undefined {
  return articleMap.get(articleId)
}

/**
 * 获取所有文章 ID（列表展示用；网络文章取原始 id，不含命名空间前缀）
 */
export function getAllArticleIds(): string[] {
  return Array.from(new Set(Array.from(articleMap.values(), (data) => data.id)))
}

/**
 * 获取文章列表（用于侧边栏显示）
 */
export function getArticleListItems(): ArticleListItem[] {
  const items: ArticleListItem[] = []

  for (const data of articleMap.values()) {
    // 生成路径: /view/<publisherId>/<data.id>——map 键对网络文章是命名空间，
    // 不能直接当路由段
    const publisher = data.publisherId || 'expubgo'
    const path = `/view/${publisher}/${data.id}`

    items.push({
      id: data.id,
      viewKey: `${publisher}/${data.id}`,
      title: data.title,
      subtitle: data.subtitle,
      stamp: data.stamp,
      author: data.author,
      tag: data.tag,
      category: data.category,
      publisherId: publisher,
      path,
      filePath: data._filePath,
      cover: data.cover,
    })
  }

  // 按日期降序排序（最新的在前）
  items.sort((a, b) => b.stamp.valueOf() - a.stamp.valueOf())

  return items
}

/**
 * 获取所有标签（去重排序）
 */
export function getAllTags(): string[] {
  const tagSet = new Set<string>()
  for (const data of articleMap.values()) {
    data.tag?.forEach(tag => tagSet.add(tag))
  }
  return Array.from(tagSet).sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

/**
 * 获取所有分类（去重排序）
 */
export function getAllCategories(): string[] {
  const categorySet = new Set<string>()
  for (const data of articleMap.values()) {
    if (data.category) categorySet.add(data.category)
  }
  return Array.from(categorySet).sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

/**
 * 生成文章路由配置
 * 统一格式: :publisherId/<id>
 */
export function generateArticleRoutes(): Array<{ path: string; element: ReactNode }> {
  const routes: Array<{ path: string; element: ReactNode }> = []

  for (const data of articleMap.values()) {
    // 网络文章由 /view/:netPublisher/:netArticle 参数路由承接，不进静态路由表
    if (isNotNil(data._network)) continue
    const ArticleComponent = data.jsx
    const publisher = data.publisherId || 'expubgo'
    routes.push({
      path: `${publisher}/${data.id}`,
      element: <ArticleComponent />,
    })
  }

  return routes
}

/**
 * 获取 publisher 最新的一篇文章 ID（按日期排序）
 */
export function getPublisherLatestArticleId(publisherId: string): string | undefined {
  let latestId: string | undefined
  let latestDate = 0

  for (const data of articleMap.values()) {
    const articlePublisher = data.publisherId || 'expubgo'
    if (articlePublisher === publisherId) {
      const dateValue = data.stamp.valueOf()
      if (dateValue > latestDate) {
        latestDate = dateValue
        latestId = data.id
      }
    }
  }

  return latestId
}

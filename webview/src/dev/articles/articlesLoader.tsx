import { Dayjs } from 'dayjs'
import type { RouteObject } from 'react-router'
import { isString, isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { validateWechatArticle, type I_WechatArticleMeta, type T_StaticHtmlChild } from '@guohub8080/expub-tool/protocol'
import { getDayjs } from '@utils/utDateTime/exDayjs'
import { publisherConfigModules, publisherArticleJsonModules } from './publisherBranches.generated'

// ============================================ 类型定义 ============================================

/** 文章登记项：文章对象的描述信息 + 来源；正文随文件自带，网络文章打开时才拉取 */
export interface ArticleData extends I_WechatArticleMeta {
  /** 正文（拍平后的 JSX）；网络文章在列表阶段只有描述信息，打开时才取 */
  jsx?: T_StaticHtmlChild[]
  publisherId?: string
  publisherName?: string | string[]
  _filePath: string
  /** 正文纯文本（全屏菜单搜索用）；没有正文时为空 */
  _textContent?: string
  /** 网络源文章的来源标记（源根地址），仅网络登记的文章携带 */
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
  /** 文章封面（微信归一化裁剪模型）：SideList 缩略图消费（2.35:1 与 1:1 两档等高一行） */
  cover?: I_WechatArticleMeta['cover']
}

interface PublisherConfig {
  publisherId: string
  publisherName?: string | string[]
  articleDir?: string
  [key: string]: unknown
}

interface PublisherInfo {
  id: string
  name?: string | string[]
}

/** 文章路由的挂载物：本地文章随路由自带文章对象（预渲染在 Node 里直接可读，不需要转换） */
export interface ArticleRouteHandle {
  article: ArticleData
}

// ============================================ 文章存储 ============================================

const articleMap = new Map<string, ArticleData>()

// ============================================ 工具函数 ============================================

/** 文章单位 = 含 index.json 的文件夹（index.json 即文章对象） */
const ARTICLE_FILE = 'index.json'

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

/** 正文纯文本：拼接全部文本节点 */
function collectText(nodes: T_StaticHtmlChild[], into: string[]): void {
  for (const node of nodes) {
    if (isString(node)) into.push(node)
    else collectText(defaultTo(node.children, []), into)
  }
}

/**
 * 登记一个文章对象文件：只认文章对象的形状，不合法直接抛错——
 * 文章文件是转换产物，坏了就是构建出了问题，不能带着病进壳子
 */
function scanArticleFile(article: unknown, filePath: string, publisherInfo?: PublisherInfo) {
  const result = validateWechatArticle(article)
  // strict:false 下判别联合不按 isOk 收窄，失败分支显式取 errors（协议保证 isOk=false 必有）
  if (!result.isOk) {
    const { errors } = result as { errors: string[] }
    throw new Error(`[articlesLoader] ${filePath} 不是合法文章：${errors[0]}`)
  }
  const text: string[] = []
  collectText(result.value.jsx, text)
  registerArticle({
    ...result.value,
    _textContent: text.join(' '),
    publisherId: publisherInfo?.id,
    publisherName: publisherInfo?.name,
    _filePath: filePath,
  })
}

/** 扫描一个文章目录下的全部文章单位 */
function scanArticleDir(articleDir: string, modules: Record<string, unknown>, publisherInfo: PublisherInfo) {
  for (const filePath in modules) {
    if (!filePath.startsWith(`${articleDir}/`) || !filePath.endsWith(`/${ARTICLE_FILE}`)) continue
    scanArticleFile(modules[filePath], filePath, publisherInfo)
  }
}

// ============================================ 网络源动态注册（网络连接制度） ============================================

/**
 * 网络文章动态注册：让网络文章进入统一的 articleMap，
 * 侧栏列表 / 全屏搜索 / 分类筛选 / 最新文章查询等全部消费方自动与本地文章一致。
 *
 * 与本地文章的差异：不进静态路由表（generateArticleRoutes 只列本地文章），网络文章由
 * /wechat/:netPublisher/:netArticle 参数路由的 loader 按清单指向的文件拉取正文。
 * 键按 source + publisher + id 命名空间——本地文章沿用裸 id，网络文章不再和本地/其他源的
 * 同名 id 互相覆盖；本地静态路由在前，天然优先。
 */
function networkArticleKey(data: ArticleData): string {
  return `${defaultTo(data._network, '')}::${defaultTo(data.publisherId, 'expubgo')}::${data.id}`
}

/** 网络文章登记：描述信息来自清单；正文没有（打开时按 file 拉取） */
export function registerNetworkArticle(data: ArticleData): void {
  const key = networkArticleKey(data)
  if (articleMap.has(key)) return
  articleMap.set(key, data)
}

/** 网络文章查找（source 不参与查询：publisher id 由 networkSources 的撞车检测保证跨源唯一） */
function findNetworkArticle(publisherId: string, articleId: string): ArticleData | undefined {
  for (const data of articleMap.values()) {
    if (
      isNotNil(data._network)
      && (data.publisherId || 'expubgo') === publisherId
      && data.id === articleId
    ) return data
  }
  return undefined
}

/**
 * 按列表的视图键取文章登记项（viewKey = publisher/id，本地与网络文章通用）。
 * 只认登记表里已有的内容：网络文章登记时没有正文，要正文走 getArticleByView + 清单解析。
 */
export function getArticleByViewKey(viewKey: string): ArticleData | undefined {
  for (const data of articleMap.values()) {
    if (`${data.publisherId || 'expubgo'}/${data.id}` === viewKey) return data
  }
  return undefined
}

/**
 * 按路由 /wechat/:publisher/:id 取文章登记项：本地裸 id 在前（静态路由优先），
 * 未命中再查网络命名空间。
 */
export function getArticleByView(publisherId: string, articleId: string): ArticleData | undefined {
  const local = articleMap.get(articleId)
  if (isNotNil(local) && (local.publisherId || 'expubgo') === publisherId) return local
  return findNetworkArticle(publisherId, articleId)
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

// ============================================ 加载入口 ============================================

/**
 * 加载所有文章：只认文章对象文件（index.json）。
 * JSX/MDX 是书写期的源码，经转换才成为文章对象；壳子不再直接执行文章代码。
 */
function loadAllArticles() {
  // 1. 内置示例（src/dev/articles/examples/），publisherId 统一为 'expubgo'
  scanArticleDir(
    './examples',
    import.meta.glob('./examples/**/index.json', { eager: true, import: 'default' }) as Record<string, unknown>,
    { id: 'expubgo', name: '系统默认' },
  )

  // 2. 加载 publisher 配置与文章对象文件
  // 按名字拆分的 glob 分支在生成文件 publisherBranches.generated.tsx 中（含本地目录名，已 gitignore），
  // 公共代码只消费其导出，选择性构建（tree-shake）由生成文件内的 __PUB_<NAME>__ 守卫完成
  const publisherConfigs = publisherConfigModules as Record<string, { default: PublisherConfig }>

  for (const configPath in publisherConfigs) {
    const config = publisherConfigs[configPath].default
    if (!config.articleDir) continue

    const publisherDir = configPath.replace('/publisher.config.ts', '')
    const articleDir = `${publisherDir}/${config.articleDir.replace(/^\.\//, '')}`

    scanArticleDir(articleDir, publisherArticleJsonModules, {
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
 * 根据文章 ID 获取文章登记项（裸 id：本地文章；网络文章请用 getArticleByView）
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
    // 生成路径: /wechat/<publisherId>/<data.id>——map 键对网络文章是命名空间，
    // 不能直接当路由段
    const publisher = data.publisherId || 'expubgo'
    const path = `/wechat/${publisher}/${data.id}`

    items.push({
      id: data.id,
      viewKey: `${publisher}/${data.id}`,
      title: data.title,
      subtitle: data.subtitle,
      stamp: getDayjs(data.stamp),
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

/** 文章路由的元素：正文由中栏直接按 handle 里的文章对象画出来，这里不需要再画什么
 *  （路由上给出元素只为让它完整——没有元素的路由匹配上会报「空页面」警告） */
function RouteArticleSlot(): null {
  return null
}

/**
 * 生成本地文章的静态路由：路径 /wechat/<publisherId>/<id>，文章对象挂在 handle 上。
 * 网络文章不进静态表，由 /wechat/:netPublisher/:netArticle 参数路由承接
 */
export function generateArticleRoutes(): RouteObject[] {
  const routes: RouteObject[] = []

  for (const data of articleMap.values()) {
    if (isNotNil(data._network)) continue
    const publisher = data.publisherId || 'expubgo'
    const handle: ArticleRouteHandle = { article: data }
    routes.push({ path: `${publisher}/${data.id}`, handle, element: <RouteArticleSlot /> })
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
      const dateValue = getDayjs(data.stamp).valueOf()
      if (dateValue > latestDate) {
        latestDate = dateValue
        latestId = data.id
      }
    }
  }

  return latestId
}

/**
 * 本地文章 → 写入草稿用的内容。文章列表与正文都取自壳子的文章登记表（articlesLoader）：
 * 本地文章的正文随文件自带；网络源文章打开时才按清单指向的文件拉取。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { fetchWechatArticle, serializeWechatArticleJsx, type I_WechatArticle } from '@guohub8080/expub-tool/protocol'
import { getArticleByViewKey, getArticleListItems, type ArticleListItem } from '@dev/articles/articlesLoader'
import { ensureNetworkManifests, resolveNetworkArticle } from '@dev/articles/networkSources'
import type { I_LocalArticleSource, T_ApiCall } from '@dev/wechatApi'

/** 全部可选的文章（最新在前）。viewKey 是写入时的唯一标识 */
export function listLocalArticles(): ArticleListItem[] {
  return getArticleListItems()
}

/** 按字数截断（官方的长度限制按「字」算，不按字节） */
function clip(text: string, max: number): string {
  const chars = Array.from(text)
  return chars.length > max ? chars.slice(0, max).join('') : text
}

/** 取一篇本地文章的写入内容：标题、作者、摘要、正文 HTML。取不到给一句原因（封面不在这里取：写入只认素材库的素材 id） */
export async function loadLocalArticleSource(props: { viewKey: string }): Promise<T_ApiCall<I_LocalArticleSource>> {
  const item = getArticleListItems().find((candidate) => candidate.viewKey === props.viewKey)
  if (isNil(item)) return { error: { hint: '这篇本地文章找不到了', ips: [], raw: props.viewKey } }

  // 登记表里有正文（本地文章随文件自带）就直接用；网络源文章登记时只有描述信息，按清单指向的文件拉
  const registered = getArticleByViewKey(props.viewKey)
  let article: I_WechatArticle
  if (isNotNil(registered) && isNil(registered._network) && isNotNil(registered.jsx)) {
    article = { ...registered, jsx: registered.jsx }
  } else {
    await ensureNetworkManifests()
    const located = resolveNetworkArticle(item.publisherId, item.id)
    if (isNil(located)) return { error: { hint: '这篇网络文章的来源已失效', ips: [], raw: item.path } }
    const fetched = await fetchWechatArticle({ origin: located.sourceUrl, file: located.file })
    // strict:false 下判别联合不按 isOk 收窄，显式取失败分支
    if (!fetched.isOk) return { error: { hint: '这篇网络文章的正文拉不回来', ips: [], raw: (fetched as { errors: string[] }).errors[0] } }
    article = fetched.value
  }

  let html: string
  try {
    html = serializeWechatArticleJsx(article.jsx)
  } catch (error) {
    return { error: { hint: '这篇文章的正文节点不合法，转不成 HTML', ips: [], raw: error instanceof Error ? error.message : String(error) } }
  }
  return {
    value: {
      title: clip(article.title, 32),
      author: clip(defaultTo(article.author, ''), 16),
      digest: clip(defaultTo(article.subtitle, ''), 120),
      html,
    },
  }
}

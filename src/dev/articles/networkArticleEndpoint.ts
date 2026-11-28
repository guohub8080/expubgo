/**
 * 网络文章协议端点（网络连接制度）
 *
 * iframe 属主 NetworkArticlePage 是壳子与源页 postMessage 对话的唯一入口：contentWindow、
 * 加载就绪、上报订阅与 origin 校验都收在端点内，经本 atom 发布。面板等消费方只拿方法，
 * 不再 querySelector('iframe') 摸 DOM、不再各自监听 load 与 DOM 变化。
 * 命令统一先等源页就绪再发（iframe load + 协议 runtime 露面两级），等待计入调用方的超时预算。
 * 本地文章没有端点（atom 为 null）。
 */
import { atom, useAtomValue } from 'jotai'
import type { I_HtmlResult, I_ImgClickEvent } from '@guohub8080/expub-tool/protocol'

export interface NetworkArticleEndpoint {
  /** 订阅源页加载完成（刷新预览、换文章重挂载都会重新走一遍）；返回取消函数 */
  onLoaded(listener: () => void): () => void
  /** SVG 时钟定格到点击零点后第 sec 秒；源页未应答返回 null */
  freezeSvgClock(sec: number): Promise<{ applied: number } | null>
  /** SVG 时钟续播；源页未应答返回 null */
  unfreezeSvgClock(): Promise<{ applied: number } | null>
  /** 触摸桥开关同步到源页；源页未应答返回 null */
  setTouchBridge(enabled: boolean): Promise<{ enabled: boolean } | null>
  /** 向源页请求当前渲染的 HTML（源页未就绪时由源页挂起到就绪）；未应答返回 null */
  requestHtml(timeoutMs?: number): Promise<I_HtmlResult | null>
  /** 订阅源页图片点击上报（origin 校验在端点内完成）；返回取消函数 */
  subscribeImgClick(handler: (report: I_ImgClickEvent) => void): () => void
}

// 可空 atom 的初值走具名常量：项目未开 strictNullChecks，字面量 null 会被 atom() 的
// 读取函数重载接走（同 coverImageStore.ts）
const NO_ENDPOINT: NetworkArticleEndpoint | null = null

/** 当前网络文章的协议端点：NetworkArticlePage 解析出源页地址后发布，卸载即撤 */
export const networkArticleEndpointAtom = atom<NetworkArticleEndpoint | null>(NO_ENDPOINT)

export function useNetworkArticleEndpoint(): NetworkArticleEndpoint | null {
  return useAtomValue(networkArticleEndpointAtom)
}

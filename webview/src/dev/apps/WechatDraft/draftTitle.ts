/**
 * 草稿的显示标题：没写标题的草稿显示「未命名草稿」（列表、预览、信息栏共用）。
 * 单独成文件而不从列表组件文件里导出：组件文件只导出组件，热更新才不会整页刷新。
 */
import { isNil } from 'es-toolkit/predicate'
import type { I_DraftSummary } from '@dev/wechatApi'

export const draftTitleOf = (item: I_DraftSummary): string => {
  const head = item.articles[0]
  return isNil(head) || head.title === '' ? '未命名草稿' : head.title
}

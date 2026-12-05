
/**
 * 全局设置默认值。
 *
 * 每一项都是“首次访问/重置”时的初始值；用户修改后由 Jotai atom 持久化覆盖。
 * 布局相关默认值来自 expubgo 自己的 preset，suite 不参与。
 */
export const DEFAULT_VALUES = {



















  /**
   * 最后访问的站内路径（含 search/hash）。
   * 用于“返回上次位置”等入口；默认空字符串。
   */
  lastVisitedUrl: '',

} as const;

export type DefaultValues = typeof DEFAULT_VALUES;

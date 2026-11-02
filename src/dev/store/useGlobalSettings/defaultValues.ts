
/**
 * 全局设置默认值。
 *
 * 每一项都是“首次访问/重置”时的初始值；用户修改后由 Jotai atom 持久化覆盖。
 * 布局相关默认值来自 expubgo 自己的 preset，suite 不参与。
 */
export const DEFAULT_VALUES = {
  /** 主题模式；默认 light。可选 light/dark/retro/midnight/forest/caramel/mist/ocean/system。 */
  theme: 'light' as const,

  /** 背景类型；默认 theme，表示跟随当前主题。可选值见 BackgroundMode。 */
  mainBackground: 'theme' as const,

  /**
   * 导航栏高度（px）。
   * 同时驱动 navbar 高度和 ExBookGoSideFrame 的顶部偏移；默认 56。
   */
  navigationHeight: 56,

  /**
   * 中文字体 family id。
   * 默认 minsans-v（MiSans VF，真实多字重）；null 表示回退系统字体栈。
   */
  chineseFontFamily: 'minsans-v',

  /**
   * 英文字体 family id。
   * null 表示跟随中文字体；可填 webfont 注册表里的拉丁 family。
   */
  englishFontFamily: null,

  /**
   * 代码字体 family id。
   * 默认 jb-mono（JetBrains Mono）；null 表示回退系统等宽字体。
   */
  codeFontFamily: 'jb-mono',

  /**
   * 日文字体 family id。
   * null 表示跟随中文字体；日文专用字形按需加载。
   */
  japaneseFontFamily: null,

  /**
   * 细字重（CSS font-weight 数值）。
   * 对应 Tailwind font-light；默认 300。
   */
  fontWeightLight: 300,

  /**
   * 常规字重（CSS font-weight 数值）。
   * body 默认使用它；默认 400。
   */
  fontWeightNormal: 400,

  /**
   * 中等字重（CSS font-weight 数值）。
   * 对应 Tailwind font-medium；默认 500。
   */
  fontWeightMedium: 500,

  /**
   * 半粗字重（CSS font-weight 数值）。
   * 对应 Tailwind font-semibold；默认 600。
   */
  fontWeightSemibold: 600,

  /**
   * 粗字重（CSS font-weight 数值）。
   * 对应 Tailwind font-bold；默认 700。
   */
  fontWeightBold: 700,

  /**
   * 文章正文行高（px）。
   * 只影响文章排版，不影响 book 几何；默认 30。
   */
  articleLineHeight: 30,







  /**
   * 最后访问的站内路径（含 search/hash）。
   * 用于“返回上次位置”等入口；默认空字符串。
   */
  lastVisitedUrl: '',

  /**
   * 站点中心导航面板是否打开。
   * 运行时状态，由 navbar 维护；默认 false。
   */
  isNavigationPanelOpen: false,
} as const;

export type DefaultValues = typeof DEFAULT_VALUES;

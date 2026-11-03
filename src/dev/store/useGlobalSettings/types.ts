import type { ExPubBackgroundType } from '@guohub8080/expub-suitekit/background';
/** 具体主题；每个主题在 themes.css 里定义一套 --color-*。 */
export type BaseTheme =
  /** 亮色主题。 */
  | 'light'
  /** 暗色主题。 */
  | 'dark'
  /** 复古暖色主题。 */
  | 'retro'
  /** 深蓝紫夜间主题。 */
  | 'midnight'
  /** 森林绿主题。 */
  | 'forest'
  /** 焦糖暖色主题。 */
  | 'caramel'
  /** 薄雾灰主题。 */
  | 'mist'
  /** 海洋蓝主题。 */
  | 'ocean';

/** 主题模式：具体主题，或 system（跟随系统亮/暗）。 */
export type ThemeMode = BaseTheme | 'system';

/** 动态背景类型；`theme` 表示跟随当前主题。 */
/** 背景类型；单一来源是套件的 ExPubBackgroundType。 */
export type BackgroundMode = ExPubBackgroundType;

/**
 * 全局设置类型定义
 * 统一管理所有全局设置：主题、字体、导航栏等
 */
export interface GlobalSettingsState {
  /**
   * 主题模式。
   * 具体主题或 system（跟随系统）；持久化字段。
   */
  theme: ThemeMode;

  /** 设置主题；由 Settings 调用。 */
  setTheme: (theme: ThemeMode) => void;

  /** 在亮/暗主题之间切换；其它主题下由站点决定行为。 */
  toggleTheme: () => void;

  /**
   * 动态背景类型。
   * theme = 跟随主题；其它值是具体背景预设；持久化字段。
   */
  mainBackground: BackgroundMode;

  /** 设置动态背景。 */
  setMainDynamicBackround: (bg: BackgroundMode) => void;

  /**
   * 导航栏高度（px）。
   * 同时驱动 navbar 高度和 book 侧栏顶部偏移；持久化字段。
   */
  navigationHeight: number;

  /** 设置导航栏高度（px）。 */
  setNavigationHeight: (height: number) => void;


  /** 设置中文字体 family id。 */
  setChineseFontFamily: (font: string | null) => void;


  /** 设置英文字体 family id。 */
  setEnglishFontFamily: (font: string | null) => void;


  /** 设置代码字体 family id。 */
  setCodeFontFamily: (font: string | null) => void;


  /** 设置日文字体 family id。 */
  setJapaneseFontFamily: (font: string | null) => void;


  /** 设置细字重。 */
  setFontWeightLight: (weight: number) => void;


  /** 设置常规字重。 */
  setFontWeightNormal: (weight: number) => void;


  /** 设置中等字重。 */
  setFontWeightMedium: (weight: number) => void;


  /** 设置半粗字重。 */
  setFontWeightSemibold: (weight: number) => void;


  /** 设置粗字重。 */
  setFontWeightBold: (weight: number) => void;


  /** 设置文章正文行高（px）。 */
  setArticleLineHeight: (height: number) => void;


  /** 设置书籍侧栏宽度（px）。 */
  setBookSideWidth: (width: number) => void;


  /** 设置书籍正文内容宽（px）。 */
  setBookContentWidth: (width: number) => void;


  /** 设置文章内容区内部 padding（px）。 */
  setBookContentPadding: (padding: number) => void;


  /** 设置书籍统一边距（px）。 */
  setBookUniMargin: (gap: number) => void;


  /** 设置书籍目录可见性。 */
  setIsBookTocShow: (show: boolean) => void;

  /** 切换书籍目录可见性。 */
  toggleBookTocShow: () => void;


  /** 设置当前是否在书籍页面。 */
  setIsBookPage: (isBook: boolean) => void;

  /**
   * 最后访问的站内路径（含 search/hash）。
   * 用于返回上次位置；持久化字段；默认空字符串。
   */
  lastVisitedUrl: string;

  /** 记录最后访问路径。 */
  setLastVisitedUrl: (url: string) => void;

  /**
   * 站点中心导航面板是否打开。
   * 运行时状态，由 navbar 维护；不持久化。
   */
  isNavigationPanelOpen: boolean;

  /** 设置中心导航面板开关。 */
  setIsNavigationPanelOpen: (open: boolean) => void;

  /** 切换中心导航面板。 */
  toggleNavigationPanel: () => void;

  /** 恢复所有设置为默认值。 */
  resetStore: () => void;

  /** 只恢复字体相关设置。 */
  resetFontSettings: () => void;
}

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
export type BackgroundMode =
  /** 跟随主题的默认背景。 */
  | 'theme'
  /** 极光渐变。 */
  | 'aurora'
  /** 海洋渐变。 */
  | 'gradient-ocean'
  /** 森林渐变。 */
  | 'gradient-forest'
  /** 黄昏渐变。 */
  | 'gradient-dusk'
  /** 午夜渐变。 */
  | 'gradient-midnight'
  /** 余烬渐变。 */
  | 'gradient-ember'
  /** 星云渐变。 */
  | 'gradient-nebula'
  /** 深渊渐变。 */
  | 'gradient-abyss'
  /** 森林纯色。 */
  | 'solid-forest'
  /** 酒红纯色。 */
  | 'solid-wine'
  /** 暖白纯色。 */
  | 'solid-warmWhite'
  /** 浅灰纯色。 */
  | 'solid-lightGray'
  /** 冷蓝纯色。 */
  | 'solid-coolBlue'
  /** 玫瑰纯色。 */
  | 'solid-rose';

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
  mainDynamicBackround: BackgroundMode;

  /** 设置动态背景。 */
  setMainDynamicBackround: (bg: BackgroundMode) => void;

  /**
   * 导航栏高度（px）。
   * 同时驱动 navbar 高度和 book 侧栏顶部偏移；持久化字段。
   */
  navigationHeight: number;

  /** 设置导航栏高度（px）。 */
  setNavigationHeight: (height: number) => void;

  /**
   * 中文字体 family id。
   * null 表示回退系统字体栈；持久化字段。
   */
  chineseFontFamily: string | null;

  /** 设置中文字体 family id。 */
  setChineseFontFamily: (font: string | null) => void;

  /**
   * 英文字体 family id。
   * null 表示跟随中文字体；持久化字段。
   */
  englishFontFamily: string | null;

  /** 设置英文字体 family id。 */
  setEnglishFontFamily: (font: string | null) => void;

  /**
   * 代码字体 family id。
   * null 表示回退系统等宽字体；持久化字段。
   */
  codeFontFamily: string | null;

  /** 设置代码字体 family id。 */
  setCodeFontFamily: (font: string | null) => void;

  /**
   * 日文字体 family id。
   * null 表示跟随中文字体；持久化字段。
   */
  japaneseFontFamily: string | null;

  /** 设置日文字体 family id。 */
  setJapaneseFontFamily: (font: string | null) => void;

  /**
   * 细字重（CSS font-weight 数值）。
   * 对应 Tailwind font-light；持久化字段。
   */
  fontWeightLight: number;

  /** 设置细字重。 */
  setFontWeightLight: (weight: number) => void;

  /**
   * 常规字重（CSS font-weight 数值）。
   * body 默认使用它；持久化字段。
   */
  fontWeightNormal: number;

  /** 设置常规字重。 */
  setFontWeightNormal: (weight: number) => void;

  /**
   * 中等字重（CSS font-weight 数值）。
   * 对应 Tailwind font-medium；持久化字段。
   */
  fontWeightMedium: number;

  /** 设置中等字重。 */
  setFontWeightMedium: (weight: number) => void;

  /**
   * 半粗字重（CSS font-weight 数值）。
   * 对应 Tailwind font-semibold；持久化字段。
   */
  fontWeightSemibold: number;

  /** 设置半粗字重。 */
  setFontWeightSemibold: (weight: number) => void;

  /**
   * 粗字重（CSS font-weight 数值）。
   * 对应 Tailwind font-bold；持久化字段。
   */
  fontWeightBold: number;

  /** 设置粗字重。 */
  setFontWeightBold: (weight: number) => void;

  /**
   * 文章正文行高（px）。
   * 只影响文章排版；持久化字段。
   */
  articleLineHeight: number;

  /** 设置文章正文行高（px）。 */
  setArticleLineHeight: (height: number) => void;

  /**
   * 书籍侧栏宽度（px）。
   * 同时用于桌面 fixed 侧栏与移动 Sheet；Settings 范围 200-400；持久化字段。
   */
  bookSideWidth: number;

  /** 设置书籍侧栏宽度（px）。 */
  setBookSideWidth: (width: number) => void;

  /**
   * 书籍目录打开时的正文内容宽（px）。
   * Settings 范围 600-1200；持久化字段。
   */
  bookContentWidth: number;

  /** 设置书籍正文内容宽（px）。 */
  setBookContentWidth: (width: number) => void;

  /**
   * 文章内容区内部 padding（px）。
   * Settings 范围 10-60；持久化字段。
   */
  bookContentPadding: number;

  /** 设置文章内容区内部 padding（px）。 */
  setBookContentPadding: (padding: number) => void;

  /**
   * 书籍统一边距（px）。
   * 同时作为内容行安全边距和侧栏缝；Settings 范围 0-40；持久化字段。
   */
  bookUniMargin: number;

  /** 设置书籍统一边距（px）。 */
  setBookUniMargin: (gap: number) => void;

  /**
   * 书籍目录是否可见。
   * 桌面控制 fixed 侧栏显隐；移动端控制目录 Sheet；持久化字段。
   */
  isBookTocShow: boolean;

  /** 设置书籍目录可见性。 */
  setIsBookTocShow: (show: boolean) => void;

  /** 切换书籍目录可见性。 */
  toggleBookTocShow: () => void;

  /**
   * 当前是否在书籍页面。
   * 运行时标记，由 ExBookGoPage 维护；不持久化。
   */
  isBookPage: boolean;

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

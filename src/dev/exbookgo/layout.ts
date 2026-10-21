import type { GuohubLayoutOverrides } from '@guohub8080/guohub-suitekit/layout'

/**
 * expubgo 自己的 book/nav 布局 preset。
 *
 * 这些是 expubgo 长期调校后的值，不属于 suite；
 * suite 只提供中性默认，ExBookGoPage 用 resolveGuohubLayout 合并它们和 Settings。
 */
export const EXPUBGO_LAYOUT_PRESET = {
  /** 导航栏高度（px）；同时驱动 navbar 和 book 侧栏顶部偏移。 */
  navigationHeight: 56,
  exbookgo: {
    /** 目录打开时的正文内容宽（px）。 */
    contentWidth: 735,
    /** 目录关闭（专注态）时的正文内容宽（px）。 */
    focusContentWidth: 650,
    /** 桌面侧栏宽度（px）；移动 Sheet 同宽。 */
    sideWidth: 280,
    /** 内容行安全边距/侧栏缝（px）。 */
    margin: 15,
    /** 文章内容区内部 padding（px）；由 ArticleContent 消费。 */
    padding: 40,
    /** 书页移动布局断点（视口宽，px）。 */
    mobileBreakpoint: 650,
  },
} as const satisfies GuohubLayoutOverrides

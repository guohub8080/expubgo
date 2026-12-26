/**
 * 路由路径常量定义
 * 用于统一管理所有静态路由路径，避免硬编码
 */
const routerPaths = {
  // 首页
  home: "home",

  // 设置页面
  settings: "settings",

  // 文档
  userDoc: "user_doc",

  // SVG组件文档
  svgComponentsDoc: "svg_components_doc",

  // 图书开发（ExPubBook 远端静态书包效果预览）
  bookDev: "book-dev",

  // 工具
  qrCode: "qr-code",
  shadowTool: "shadow-tool",
  rotate3d: "rotate3d",
  wordCloud: "word-cloud",
  wechatCoverMaker: "wechat-cover-maker",
  wechatSettings: "wechat-settings",

  // 前端相关
  // 通用 HTML/SVG 高级开发（独立开发服务器接入）
  htmlDev: "html-dev",
  // 微信文章预览
  wechatArticleViewer: "wechat",
  // 微信草稿箱
  wechatDraft: "wechat-draft",
  // 微信本地草稿箱
  wechatLocalDraft: "wechat-local-draft",
  // 微信素材库
  wechatMaterial: "wechat-material",
  color: "color",
  classInline: "class-inline",
  svgReact: "svg-react",

  // 外部链接
  github: "https://github.com/guohub8080/expubgo",
} as const;

export default routerPaths;

// 导出类型定义，方便TypeScript使用
export type RouterPath = typeof routerPaths[keyof typeof routerPaths];
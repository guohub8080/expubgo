/**
 * 二维码生成与识别工具的核心类型、草料精选色板/渐变与预设样式。
 */

export type T_QrContentType = 'url' | 'text' | 'wifi' | 'vcard' | 'email' | 'sms' | 'batch'

export type T_QrErrorLevel = 'L' | 'M' | 'Q' | 'H'

export type T_QrDotStyle =
  | 'square'
  | 'rounded'
  | 'liquid'
  | 'dots'
  | 'small-dots'
  | 'small-square'
  | 'h-bars'
  | 'v-bars'
  | 'tiles'
  | 'diamond'
  | 'star'
  | 'grid'

export type T_QrEyeStyle =
  | 'square'
  | 'rounded'
  | 'circle'
  | 'thin-circle'
  | 'leaf'
  | 'single-corner'
  | 'bubble'
  | 'diamond'
  | 'star'
  | 'dot-matrix'

export type T_QrForegroundMode = 'solid' | 'gradient' | 'image'

export type T_QrGradientDirection = 'none' | 'horizontal' | 'vertical' | 'diagonal' | 'radial'

export type T_QrFrameStyle =
  | 'none'
  | 'scan-box'
  | 'bottom-label'
  | 'card'
  | 'top-bottom'
  | 'horizontal-info'
  | 'wechat-banner'
  | 'poster'

export type T_QrBuiltinLogo =
  | 'none'
  | 'wechat'
  | 'mp'
  | 'miniprogram'
  | 'alipay'
  | 'wifi'
  | 'phone'
  | 'vcard'
  | 'email'
  | 'link'
  | 'location'
  | 'expub'
  | 'custom'

export type T_QrLogoShape = 'original' | 'square' | 'rounded' | 'circle'

export interface I_QrWifiPayload {
  ssid: string
  password: string
  encryption: 'WPA' | 'WEP' | 'nopass'
  isHidden: boolean
}

export interface I_QrVCardPayload {
  fullName: string
  org: string
  title: string
  phone: string
  email: string
  url: string
  address: string
}

export interface I_QrEmailPayload {
  to: string
  subject: string
  body: string
}

export interface I_QrSmsPayload {
  phone: string
  message: string
}

export interface I_QrContentState {
  type: T_QrContentType
  url: string
  text: string
  batchLines: string
  wifi: I_QrWifiPayload
  vcard: I_QrVCardPayload
  email: I_QrEmailPayload
  sms: I_QrSmsPayload
}

export interface I_QrStyleConfig {
  errorLevel: T_QrErrorLevel
  /** 0 表示按内容自动计算最小版本，1–15 表示手动锁定最低码版本 */
  qrVersion: number
  margin: number
  exportSize: number
  dotStyle: T_QrDotStyle
  eyeStyle: T_QrEyeStyle
  fgMode: T_QrForegroundMode
  fgColor: string
  fgColorEnd: string
  gradientDirection: T_QrGradientDirection
  fgImageDataUrl: string
  bgColor: string
  isTransparentBg: boolean
  bgImageDataUrl: string
  bgImageOpacity: number
  isCustomEyeColor: boolean
  eyeOuterColor: string
  eyeInnerColor: string
  logoType: T_QrBuiltinLogo
  customLogoDataUrl: string
  logoShape: T_QrLogoShape
  isLogoBgCutout: boolean
  logoScale: number
  logoRadius: number
  frameStyle: T_QrFrameStyle
  frameTitle: string
  frameSubtitle: string
  /** 横版信息卡 / 竖版海报的附加说明行（换行分隔） */
  frameExtraLines: string
  frameBgColor: string
  frameTextColor: string
}

export interface I_QrStylePreset {
  id: string
  name: string
  subtitle: string
  swatch: string
  patch: Partial<I_QrStyleConfig>
}

export interface I_QrSavedStyle {
  id: string
  name: string
  createdAt: number
  style: I_QrStyleConfig
}

export interface I_QrCornerPoint {
  x: number
  y: number
}

export interface I_QrDecodedItem {
  raw: string
  corners: [I_QrCornerPoint, I_QrCornerPoint, I_QrCornerPoint, I_QrCornerPoint] | null
  engine: 'barcode-detector' | 'jsqr'
}

export type T_ParsedQrKind = 'url' | 'wifi' | 'vcard' | 'email' | 'phone' | 'sms' | 'text'

export interface I_ParsedQrField {
  label: string
  value: string
  isSecret?: boolean
}

export interface I_ParsedQrContent {
  kind: T_ParsedQrKind
  kindLabel: string
  summary: string
  actionUrl?: string
  actionLabel?: string
  fields: I_ParsedQrField[]
}

export interface I_QrHistoryEntry {
  id: string
  mode: 'generate' | 'decode'
  content: string
  kindLabel: string
  createdAt: number
}

/** 高对比精选纯色色板（参考草料常用印刷与微信配色） */
export const QR_SOLID_SWATCHES: ReadonlyArray<string> = [
  '#111827',
  '#202E55',
  '#1E4299',
  '#31318A',
  '#0169B6',
  '#3B75A9',
  '#07C160',
  '#00716D',
  '#204834',
  '#3D7263',
  '#8A2930',
  '#DC2626',
  '#EA580C',
  '#D97706',
  '#6D28D9',
  '#4E3021',
]

/** 精选高可读双色渐变推荐（参考草料渐变色库） */
export const QR_GRADIENT_SWATCHES: ReadonlyArray<{
  name: string
  start: string
  end: string
}> = [
  { name: '深海蓝', start: '#013479', end: '#011E45' },
  { name: '商务蓝', start: '#1D4ED8', end: '#06B6D4' },
  { name: '晴空蓝', start: '#4A90E2', end: '#3A70B0' },
  { name: '翡翠青', start: '#04777A', end: '#024647' },
  { name: '微信绿', start: '#0F172A', end: '#07C160' },
  { name: '森林绿', start: '#68B56B', end: '#21938E' },
  { name: '石墨灰', start: '#64748B', end: '#1E293B' },
  { name: '极光紫', start: '#4F46E5', end: '#9333EA' },
  { name: '暮光紫', start: '#C86DD7', end: '#864A9E' },
  { name: '绯红焰', start: '#DA251C', end: '#A61C15' },
  { name: '珊瑚橙', start: '#EA580C', end: '#E11D48' },
  { name: '暖阳金', start: '#F59E0B', end: '#EA580C' },
]

export const DEFAULT_QR_CONTENT: I_QrContentState = {
  type: 'url',
  url: 'https://expubgo.pages.dev/',
  text: 'ExPubGo 二维码工具：本地离线生成与识别，支持 Command+V 粘贴图片。',
  batchLines: [
    'https://expubgo.pages.dev/',
    'https://expubgo.pages.dev/qr-code',
    'ExPubGo-SN-2026001',
    'ExPubGo-SN-2026002',
  ].join('\n'),
  wifi: {
    ssid: '',
    password: '',
    encryption: 'WPA',
    isHidden: false,
  },
  vcard: {
    fullName: '',
    org: '',
    title: '',
    phone: '',
    email: '',
    url: '',
    address: '',
  },
  email: {
    to: '',
    subject: '',
    body: '',
  },
  sms: {
    phone: '',
    message: '',
  },
}

export const DEFAULT_QR_STYLE: I_QrStyleConfig = {
  errorLevel: 'M',
  qrVersion: 0,
  margin: 2,
  exportSize: 1000,
  dotStyle: 'square',
  eyeStyle: 'square',
  fgMode: 'solid',
  fgColor: '#111827',
  fgColorEnd: '#07C160',
  gradientDirection: 'none',
  fgImageDataUrl: '',
  bgColor: '#FFFFFF',
  isTransparentBg: false,
  bgImageDataUrl: '',
  bgImageOpacity: 0.22,
  isCustomEyeColor: false,
  eyeOuterColor: '#07C160',
  eyeInnerColor: '#111827',
  logoType: 'none',
  customLogoDataUrl: '',
  logoShape: 'rounded',
  isLogoBgCutout: true,
  logoScale: 0.2,
  logoRadius: 16,
  frameStyle: 'none',
  frameTitle: 'ExPubGo',
  frameSubtitle: '微信扫一扫查看',
  frameExtraLines: '编号：EP-2026-01\n扫码查看详细资料与最新更新',
  frameBgColor: '#FFFFFF',
  frameTextColor: '#111827',
}

export const QR_STYLE_PRESETS: I_QrStylePreset[] = [
  {
    id: 'classic',
    name: '经典极简',
    subtitle: '方块 · 无框',
    swatch: '#111827',
    patch: {
      dotStyle: 'square',
      eyeStyle: 'square',
      fgMode: 'solid',
      fgColor: '#111827',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      frameStyle: 'none',
    },
  },
  {
    id: 'wechat-scan',
    name: '微信扫一扫',
    subtitle: '黑线框 · 经典',
    swatch: '#111827',
    patch: {
      dotStyle: 'square',
      eyeStyle: 'rounded',
      fgMode: 'solid',
      fgColor: '#111827',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      frameStyle: 'scan-box',
      frameTitle: '微信扫一扫',
      frameSubtitle: '长按识别或扫描二维码',
      frameBgColor: '#FFFFFF',
      frameTextColor: '#111827',
    },
  },
  {
    id: 'horizontal-info',
    name: '横版信息卡',
    subtitle: '左文右码 · 标签',
    swatch: '#1E4299',
    patch: {
      dotStyle: 'square',
      eyeStyle: 'square',
      fgMode: 'solid',
      fgColor: '#111827',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      frameStyle: 'horizontal-info',
      frameTitle: 'ExPubGo 资产说明',
      frameSubtitle: '微信扫一扫查看详情',
      frameExtraLines: '编号：EP-2026-01\n状态：正常运行\n说明：扫码获取完整档案',
      frameBgColor: '#FFFFFF',
      frameTextColor: '#0F172A',
    },
  },
  {
    id: 'wechat-banner',
    name: '公众号横卡',
    subtitle: '绿底引导 · 微信',
    swatch: '#07C160',
    patch: {
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      fgMode: 'solid',
      fgColor: '#064E3B',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: true,
      eyeOuterColor: '#07C160',
      eyeInnerColor: '#065F46',
      logoType: 'wechat',
      frameStyle: 'wechat-banner',
      frameTitle: '微信扫一扫关注',
      frameSubtitle: '长按识别二维码，订阅最新推文',
      frameBgColor: '#07C160',
      frameTextColor: '#FFFFFF',
    },
  },
  {
    id: 'liquid-ocean',
    name: '液态深海',
    subtitle: '液化 · 叶眼',
    swatch: '#2563EB',
    patch: {
      dotStyle: 'liquid',
      eyeStyle: 'leaf',
      fgMode: 'gradient',
      fgColor: '#1D4ED8',
      fgColorEnd: '#06B6D4',
      gradientDirection: 'diagonal',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: true,
      eyeOuterColor: '#1E40AF',
      eyeInnerColor: '#0284C7',
      frameStyle: 'card',
      frameSubtitle: '扫码立即访问',
      frameBgColor: '#F8FAFC',
      frameTextColor: '#1E3A8A',
    },
  },
  {
    id: 'poster-blue',
    name: '竖版展板',
    subtitle: '海报头 · 引导',
    swatch: '#0169B6',
    patch: {
      dotStyle: 'tiles',
      eyeStyle: 'single-corner',
      fgMode: 'solid',
      fgColor: '#0F172A',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: true,
      eyeOuterColor: '#0169B6',
      eyeInnerColor: '#0F172A',
      frameStyle: 'poster',
      frameTitle: '扫码查看全部内容',
      frameSubtitle: '手机微信或浏览器直接扫描',
      frameExtraLines: 'ExPubGo 离线本地生成',
      frameBgColor: '#0169B6',
      frameTextColor: '#FFFFFF',
    },
  },
  {
    id: 'dots-coral',
    name: '波点暖橙',
    subtitle: '圆点 · 气泡眼',
    swatch: '#EA580C',
    patch: {
      dotStyle: 'dots',
      eyeStyle: 'bubble',
      fgMode: 'gradient',
      fgColor: '#EA580C',
      fgColorEnd: '#E11D48',
      gradientDirection: 'radial',
      bgColor: '#FFFBEB',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: true,
      eyeOuterColor: '#C2410C',
      eyeInnerColor: '#BE123C',
      frameStyle: 'none',
    },
  },
  {
    id: 'diamond-violet',
    name: '星菱极光',
    subtitle: '星形 · 双标',
    swatch: '#7C3AED',
    patch: {
      dotStyle: 'star',
      eyeStyle: 'diamond',
      fgMode: 'gradient',
      fgColor: '#4F46E5',
      fgColorEnd: '#9333EA',
      gradientDirection: 'diagonal',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      frameStyle: 'top-bottom',
      frameTitle: '扫码打开',
      frameSubtitle: '长按识别或扫描二维码',
      frameBgColor: '#FFFFFF',
      frameTextColor: '#312E81',
    },
  },
  {
    id: 'dark-gold',
    name: '暗夜鎏金',
    subtitle: '横条纹 · 细圆眼',
    swatch: '#D97706',
    patch: {
      dotStyle: 'h-bars',
      eyeStyle: 'thin-circle',
      fgMode: 'gradient',
      fgColor: '#F59E0B',
      fgColorEnd: '#FDE68A',
      gradientDirection: 'vertical',
      bgColor: '#0F172A',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: true,
      eyeOuterColor: '#FBBF24',
      eyeInnerColor: '#FEF3C7',
      frameStyle: 'card',
      frameSubtitle: 'SCAN ME',
      frameBgColor: '#0F172A',
      frameTextColor: '#FDE68A',
    },
  },
]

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
    name: '经典墨黑',
    subtitle: '默认 · 方块',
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
      logoType: 'none',
      frameStyle: 'none',
    },
  },
  {
    id: 'soft-ink',
    name: '柔润墨黑',
    subtitle: '圆角 · 纯黑',
    swatch: '#18181B',
    patch: {
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      fgMode: 'solid',
      fgColor: '#18181B',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      logoType: 'none',
      frameStyle: 'none',
    },
  },
  {
    id: 'wechat-green',
    name: '微信翠绿',
    subtitle: '默认 · 绿白',
    swatch: '#06964B',
    patch: {
      dotStyle: 'square',
      eyeStyle: 'square',
      fgMode: 'solid',
      fgColor: '#06964B',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      logoType: 'none',
      frameStyle: 'none',
    },
  },
  {
    id: 'deep-forest',
    name: '深松墨绿',
    subtitle: '圆角 · 墨绿',
    swatch: '#065F46',
    patch: {
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      fgMode: 'solid',
      fgColor: '#065F46',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      logoType: 'none',
      frameStyle: 'none',
    },
  },
  {
    id: 'cobalt-blue',
    name: '商务钴蓝',
    subtitle: '默认 · 深蓝',
    swatch: '#1D4ED8',
    patch: {
      dotStyle: 'square',
      eyeStyle: 'square',
      fgMode: 'solid',
      fgColor: '#1D4ED8',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      logoType: 'none',
      frameStyle: 'none',
    },
  },
  {
    id: 'ocean-grad',
    name: '深海蓝青',
    subtitle: '液化 · 渐变',
    swatch: '#0284C7',
    patch: {
      dotStyle: 'liquid',
      eyeStyle: 'rounded',
      fgMode: 'gradient',
      fgColor: '#1E3A8A',
      fgColorEnd: '#0284C7',
      gradientDirection: 'diagonal',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      logoType: 'none',
      frameStyle: 'none',
    },
  },
  {
    id: 'slate-indigo',
    name: '石墨靛蓝',
    subtitle: '圆角 · 渐变',
    swatch: '#4F46E5',
    patch: {
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      fgMode: 'gradient',
      fgColor: '#1E293B',
      fgColorEnd: '#4F46E5',
      gradientDirection: 'diagonal',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      logoType: 'none',
      frameStyle: 'none',
    },
  },
  {
    id: 'crimson-ink',
    name: '朱砂印红',
    subtitle: '默认 · 绯红',
    swatch: '#991B1B',
    patch: {
      dotStyle: 'square',
      eyeStyle: 'square',
      fgMode: 'solid',
      fgColor: '#991B1B',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      logoType: 'none',
      frameStyle: 'none',
    },
  },
  {
    id: 'obsidian-white',
    name: '暗夜反白',
    subtitle: '深底 · 纯白',
    swatch: '#0F172A',
    patch: {
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      fgMode: 'solid',
      fgColor: '#F8FAFC',
      gradientDirection: 'none',
      bgColor: '#0F172A',
      isTransparentBg: false,
      bgImageDataUrl: '',
      isCustomEyeColor: false,
      logoType: 'none',
      frameStyle: 'none',
    },
  },
]

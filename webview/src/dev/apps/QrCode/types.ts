/**
 * 二维码生成与识别工具的核心类型与草料风格预设。
 */

export type T_QrContentType = 'url' | 'text' | 'wifi' | 'vcard' | 'email' | 'sms'

export type T_QrErrorLevel = 'L' | 'M' | 'Q' | 'H'

export type T_QrDotStyle = 'square' | 'rounded' | 'dots' | 'liquid' | 'diamond'

export type T_QrEyeStyle = 'square' | 'rounded' | 'circle' | 'leaf'

export type T_QrGradientDirection = 'none' | 'horizontal' | 'vertical' | 'diagonal'

export type T_QrFrameStyle = 'none' | 'bottom-label' | 'card' | 'top-bottom'

export type T_QrBuiltinLogo = 'none' | 'wechat' | 'expub' | 'custom'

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
  wifi: I_QrWifiPayload
  vcard: I_QrVCardPayload
  email: I_QrEmailPayload
  sms: I_QrSmsPayload
}

export interface I_QrStyleConfig {
  errorLevel: T_QrErrorLevel
  margin: number
  exportSize: number
  dotStyle: T_QrDotStyle
  eyeStyle: T_QrEyeStyle
  fgColor: string
  fgColorEnd: string
  gradientDirection: T_QrGradientDirection
  bgColor: string
  isTransparentBg: boolean
  isCustomEyeColor: boolean
  eyeOuterColor: string
  eyeInnerColor: string
  logoType: T_QrBuiltinLogo
  customLogoDataUrl: string
  logoScale: number
  logoRadius: number
  frameStyle: T_QrFrameStyle
  frameTitle: string
  frameSubtitle: string
  frameBgColor: string
  frameTextColor: string
}

export interface I_QrStylePreset {
  id: string
  name: string
  swatch: string
  patch: Partial<I_QrStyleConfig>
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

export const DEFAULT_QR_CONTENT: I_QrContentState = {
  type: 'url',
  url: 'https://expubgo.pages.dev/',
  text: 'ExPubGo 二维码工具：本地离线生成与识别，支持 Command+V 粘贴图片。',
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
  margin: 3,
  exportSize: 1000,
  dotStyle: 'rounded',
  eyeStyle: 'rounded',
  fgColor: '#111827',
  fgColorEnd: '#07C160',
  gradientDirection: 'none',
  bgColor: '#FFFFFF',
  isTransparentBg: false,
  isCustomEyeColor: false,
  eyeOuterColor: '#07C160',
  eyeInnerColor: '#111827',
  logoType: 'none',
  customLogoDataUrl: '',
  logoScale: 0.2,
  logoRadius: 12,
  frameStyle: 'none',
  frameTitle: 'ExPubGo',
  frameSubtitle: '微信扫一扫查看',
  frameBgColor: '#FFFFFF',
  frameTextColor: '#111827',
}

export const QR_STYLE_PRESETS: I_QrStylePreset[] = [
  {
    id: 'classic',
    name: '经典极简',
    swatch: '#111827',
    patch: {
      dotStyle: 'square',
      eyeStyle: 'square',
      fgColor: '#111827',
      gradientDirection: 'none',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      isCustomEyeColor: false,
      frameStyle: 'none',
    },
  },
  {
    id: 'wechat-green',
    name: '微信生态',
    swatch: '#07C160',
    patch: {
      dotStyle: 'rounded',
      eyeStyle: 'rounded',
      fgColor: '#0F172A',
      fgColorEnd: '#07C160',
      gradientDirection: 'diagonal',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
      isCustomEyeColor: true,
      eyeOuterColor: '#07C160',
      eyeInnerColor: '#065F46',
      frameStyle: 'bottom-label',
      frameSubtitle: '微信扫一扫',
      frameBgColor: '#FFFFFF',
      frameTextColor: '#065F46',
    },
  },
  {
    id: 'liquid-ocean',
    name: '液态深海',
    swatch: '#2563EB',
    patch: {
      dotStyle: 'liquid',
      eyeStyle: 'leaf',
      fgColor: '#1D4ED8',
      fgColorEnd: '#06B6D4',
      gradientDirection: 'diagonal',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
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
    id: 'dots-coral',
    name: '波点暖橙',
    swatch: '#EA580C',
    patch: {
      dotStyle: 'dots',
      eyeStyle: 'circle',
      fgColor: '#EA580C',
      fgColorEnd: '#E11D48',
      gradientDirection: 'horizontal',
      bgColor: '#FFFBEB',
      isTransparentBg: false,
      isCustomEyeColor: true,
      eyeOuterColor: '#C2410C',
      eyeInnerColor: '#BE123C',
      frameStyle: 'none',
    },
  },
  {
    id: 'diamond-violet',
    name: '菱格极光',
    swatch: '#7C3AED',
    patch: {
      dotStyle: 'diamond',
      eyeStyle: 'rounded',
      fgColor: '#4F46E5',
      fgColorEnd: '#9333EA',
      gradientDirection: 'diagonal',
      bgColor: '#FFFFFF',
      isTransparentBg: false,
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
    swatch: '#D97706',
    patch: {
      dotStyle: 'rounded',
      eyeStyle: 'leaf',
      fgColor: '#F59E0B',
      fgColorEnd: '#FDE68A',
      gradientDirection: 'vertical',
      bgColor: '#0F172A',
      isTransparentBg: false,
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

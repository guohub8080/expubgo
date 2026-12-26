/**
 * 二维码内置高清矢量 Logo 图库（11 款高频图标，纯 SVG 零外链，支持离线导出与微缩预览）。
 */
import type { T_QrBuiltinLogo } from '../types'

export interface I_BuiltinLogoMeta {
  value: Exclude<T_QrBuiltinLogo, 'none' | 'custom'>
  label: string
  bg: string
  /** 32×32 视口内的矢量图形元素片段 */
  glyphSvg: string
}

export const BUILTIN_LOGO_GALLERY: ReadonlyArray<I_BuiltinLogoMeta> = [
  {
    value: 'wechat',
    label: '微信',
    bg: '#07C160',
    glyphSvg: [
      '<ellipse cx="12.5" cy="13.5" rx="7.6" ry="6.4" fill="#FFFFFF"/>',
      '<circle cx="10" cy="12.4" r="1.15" fill="#07C160"/>',
      '<circle cx="15" cy="12.4" r="1.15" fill="#07C160"/>',
      '<ellipse cx="20.4" cy="19.6" rx="6.4" ry="5.3" fill="#FFFFFF" stroke="#07C160" stroke-width="1.2"/>',
      '<circle cx="18.3" cy="18.8" r="0.95" fill="#07C160"/>',
      '<circle cx="22.5" cy="18.8" r="0.95" fill="#07C160"/>',
    ].join(''),
  },
  {
    value: 'mp',
    label: '公众号',
    bg: '#10B981',
    glyphSvg: [
      '<circle cx="12.2" cy="12.2" r="4.6" fill="none" stroke="#FFFFFF" stroke-width="2.1"/>',
      '<circle cx="19.8" cy="19.8" r="4.6" fill="none" stroke="#FFFFFF" stroke-width="2.1"/>',
      '<path d="M15.4 15.4 L16.6 16.6" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>',
    ].join(''),
  },
  {
    value: 'miniprogram',
    label: '小程序',
    bg: '#6366F1',
    glyphSvg: [
      '<path d="M16 7.5 A8.5 8.5 0 1 1 8.6 20.2" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round"/>',
      '<path d="M16 12.2 C19 12.2 19 19.8 16 19.8 C13 19.8 13 12.2 16 12.2 Z" fill="none" stroke="#FFFFFF" stroke-width="2.1"/>',
      '<circle cx="16" cy="16" r="1.6" fill="#FFFFFF"/>',
    ].join(''),
  },
  {
    value: 'alipay',
    label: '支付宝',
    bg: '#1677FF',
    glyphSvg: [
      '<path d="M9 11.2 H23 M16 7.8 V14.2 M10.2 14.2 H21.6 C20.4 18.4 16.4 21.8 10.6 22.8 M13 17 C16.6 19.6 20.4 21.5 24 22.6" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    ].join(''),
  },
  {
    value: 'wifi',
    label: 'Wi-Fi',
    bg: '#0284C7',
    glyphSvg: [
      '<path d="M7.2 13.5 A12.4 12.4 0 0 1 24.8 13.5" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round"/>',
      '<path d="M10.4 17 A8 8 0 0 1 21.6 17" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round"/>',
      '<path d="M13.5 20.4 A3.8 3.8 0 0 1 18.5 20.4" fill="none" stroke="#FFFFFF" stroke-width="2.3" stroke-linecap="round"/>',
      '<circle cx="16" cy="23.5" r="1.7" fill="#FFFFFF"/>',
    ].join(''),
  },
  {
    value: 'phone',
    label: '电话',
    bg: '#0D9488',
    glyphSvg: [
      '<path d="M10.5 8.5 H13.5 L14.8 12.5 L12.8 14 C13.8 16.3 15.7 18.2 18 19.2 L19.5 17.2 L23.5 18.5 V21.5 C23.5 22.6 22.6 23.5 21.5 23.5 C14.5 23 9 17.5 8.5 10.5 C8.5 9.4 9.4 8.5 10.5 8.5 Z" fill="#FFFFFF"/>',
    ].join(''),
  },
  {
    value: 'vcard',
    label: '名片',
    bg: '#4F46E5',
    glyphSvg: [
      '<rect x="6.5" y="9" width="19" height="14" rx="2.5" fill="none" stroke="#FFFFFF" stroke-width="2"/>',
      '<circle cx="12.2" cy="14.6" r="2.1" fill="#FFFFFF"/>',
      '<path d="M9.4 19.8 C9.8 18 14.6 18 15 19.8" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>',
      '<path d="M17.5 13.5 H22.5 M17.5 17.5 H21.5" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round"/>',
    ].join(''),
  },
  {
    value: 'email',
    label: '邮箱',
    bg: '#EA580C',
    glyphSvg: [
      '<rect x="6.5" y="9.5" width="19" height="13" rx="2.2" fill="none" stroke="#FFFFFF" stroke-width="2.1"/>',
      '<path d="M7.5 11 L16 17.2 L24.5 11" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
    ].join(''),
  },
  {
    value: 'link',
    label: '网址',
    bg: '#2563EB',
    glyphSvg: [
      '<circle cx="16" cy="16" r="8.2" fill="none" stroke="#FFFFFF" stroke-width="2"/>',
      '<ellipse cx="16" cy="16" rx="3.8" ry="8.2" fill="none" stroke="#FFFFFF" stroke-width="1.8"/>',
      '<path d="M8.2 16 H23.8" stroke="#FFFFFF" stroke-width="1.8"/>',
    ].join(''),
  },
  {
    value: 'location',
    label: '定位',
    bg: '#E11D48',
    glyphSvg: [
      '<path d="M16 7.5 C11.9 7.5 8.8 10.6 8.8 14.7 C8.8 19.8 16 25 16 25 C16 25 23.2 19.8 23.2 14.7 C23.2 10.6 20.1 7.5 16 7.5 Z" fill="#FFFFFF"/>',
      '<circle cx="16" cy="14.5" r="2.7" fill="#E11D48"/>',
    ].join(''),
  },
  {
    value: 'expub',
    label: 'ExPub',
    bg: '#111827',
    glyphSvg: [
      '<path d="M8.5 10 H23.5 V13.2 H12.5 V14.6 H21.2 V17.6 H12.5 V19 H23.5 V22.2 H8.5 Z" fill="#FFFFFF"/>',
    ].join(''),
  },
]

export function findBuiltinLogoMeta(
  logoType: T_QrBuiltinLogo,
): I_BuiltinLogoMeta | undefined {
  return BUILTIN_LOGO_GALLERY.find((item) => item.value === logoType)
}

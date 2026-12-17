/** @jsxImportSource react */
/**
 * 微信公众号专区内置「虚拟模拟样例」专属矢量头像（离线零外链，独立拆分以支持 Fast Refresh）。
 */
import { useId } from 'react'

export function VirtualDemoAvatar({ className = 'h-full w-full' }: { className?: string }) {
  const prefix = useId().replace(/:/g, '')
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <linearGradient id={`${prefix}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34C08A" />
          <stop offset="100%" stopColor="#177A57" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${prefix}-bg)`} />
      <circle cx="94" cy="26" r="24" fill="#FFFFFF" fillOpacity="0.14" />
      <circle cx="24" cy="98" r="18" fill="#0B3B2A" fillOpacity="0.18" />
      <g fill="#FFFFFF">
        <rect x="26" y="34" width="46" height="34" rx="10" fillOpacity="0.96" />
        <path d="M36 66 L32 76 L45 68 Z" fillOpacity="0.96" />
        <rect x="50" y="54" width="44" height="32" rx="9" fill="#D1FAE5" />
        <path d="M84 84 L88 93 L76 86 Z" fill="#D1FAE5" />
      </g>
      <circle cx="43" cy="51" r="3.2" fill="#177A57" />
      <circle cx="55" cy="51" r="3.2" fill="#177A57" />
      <rect x="60" y="66" width="24" height="3.2" rx="1.6" fill="#177A57" fillOpacity="0.72" />
      <rect x="60" y="73" width="16" height="3.2" rx="1.6" fill="#177A57" fillOpacity="0.48" />
    </svg>
  )
}

/** @jsxImportSource react */
/**
 * 微信公众号专区内置「虚拟模拟样例」专属矢量头像：
 * 深海钴蓝底板与浅天蓝书封形成清晰明暗层次，居中凸显 ExPubGo 原生蓝青六边形立方体 favicon。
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
          <stop offset="0%" stopColor="#163E7A" />
          <stop offset="55%" stopColor="#0F2A54" />
          <stop offset="100%" stopColor="#091A36" />
        </linearGradient>
        <radialGradient id={`${prefix}-glow`} cx="50%" cy="46%" r="48%">
          <stop offset="0%" stopColor="#4DD0E1" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#4DD0E1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${prefix}-bg)`} />
      <rect width="120" height="120" fill={`url(#${prefix}-glow)`} />
      {/* 极克制的浅青线框圆环，增强深底空间层次 */}
      <g stroke="#7DD3FC" strokeOpacity="0.14" strokeWidth="1" fill="none">
        <circle cx="60" cy="60" r="46" />
        <line x1="60" y1="0" x2="60" y2="120" strokeOpacity="0.07" />
        <line x1="0" y1="60" x2="120" y2="60" strokeOpacity="0.07" />
      </g>
      {/* 柔和投影 + 原生 ExPubGo 蓝青六边形 favicon 居中 */}
      <g transform="translate(15.3 16.6) scale(0.15)" opacity="0.34">
        <path
          fill="#020B18"
          d="M297.6,20.3L51.6,162.3v284.1l246,142,246-142V162.3L297.6,20.3Z"
        />
      </g>
      <g transform="translate(15.3 14.2) scale(0.15)">
        <path
          fill="#FFFFFF"
          d="M297.6,20.3L51.6,162.3v284.1l246,142,246-142V162.3L297.6,20.3Z"
        />
        <path
          fill="#1976D2"
          d="M106.3,225.4v189.4l164,94.7v-189.4l-164-94.7ZM243,51.8l54.7-31.6,246,142v31.6l-218.7,126.3v189.4s164-94.7,164-94.7v-63.1l-109.3,63.1v-63.1l164-94.7v189.4s-246,142-246,142L51.6,446.4V162.3l27.3-15.8,218.7,126.3,164-94.7L243,51.8Z"
        />
        <polygon fill="#4DD0E1" points="79 146.5 297.6 20.3 297.6 272.8 79 146.5" />
      </g>
    </svg>
  )
}

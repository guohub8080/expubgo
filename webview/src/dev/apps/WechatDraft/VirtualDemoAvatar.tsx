/** @jsxImportSource react */
/**
 * 微信公众号专区内置「虚拟模拟样例」专属矢量头像：
 * 以 ExPubGo 原生蓝青六边形立方体 favicon 为视觉主体（离线零外链，独立拆分以支持 Fast Refresh）。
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
          <stop offset="0%" stopColor="#F2F8FF" />
          <stop offset="55%" stopColor="#E1F0FF" />
          <stop offset="100%" stopColor="#C8E3FF" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${prefix}-bg)`} />
      {/* 极轻的建筑十字底纹与角落六边形线框 */}
      <g stroke="#1976D2" strokeOpacity="0.09" strokeWidth="1" fill="none">
        <line x1="60" y1="0" x2="60" y2="120" />
        <line x1="0" y1="60" x2="120" y2="60" />
        <circle cx="60" cy="60" r="46" />
      </g>
      {/* 柔和投影 + 原生 ExPubGo 蓝青六边形 favicon 居中 */}
      <g transform="translate(15.3 16.4) scale(0.15)" opacity="0.14">
        <path
          fill="#0B2E66"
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

/** @jsxImportSource react */
/**
 * ExBookGo开发（BookDev）专属图标：
 * 以分离书脊 + 金色书签的精装书轮廓为底，搭配 ExPubGo 品牌钴蓝渐变封面与居中白边 ExPubGo favicon 徽章。
 */
import { useId } from 'react'

export function BookDevIcon({ className = 'w-9 h-9' }: { className?: string }) {
  const uid = useId().replace(/:/g, '')
  const coverGradId = `expub-book-dev-cover-${uid}`
  const spineGradId = `expub-book-dev-spine-${uid}`
  const ribbonGradId = `expub-book-dev-ribbon-${uid}`

  return (
    <svg
      className={className}
      viewBox="0 0 1024 1024"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <linearGradient id={coverGradId} x1="8%" y1="4%" x2="92%" y2="96%">
          <stop offset="0%" stopColor="#2196F3" />
          <stop offset="50%" stopColor="#1976D2" />
          <stop offset="100%" stopColor="#0D47A1" />
        </linearGradient>
        <linearGradient id={spineGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1565C0" />
          <stop offset="100%" stopColor="#0A3478" />
        </linearGradient>
        <linearGradient id={ribbonGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFD666" />
          <stop offset="55%" stopColor="#EBBA50" />
          <stop offset="100%" stopColor="#D49A2A" />
        </linearGradient>
      </defs>

      {/* 主封面外框（原始路径） */}
      <path
        d="M225.28 0h665.6a51.2 51.2 0 0 1 51.2 51.2v921.6a51.2 51.2 0 0 1-51.2 51.2H225.28V0z"
        fill={`url(#${coverGradId})`}
      />

      {/* 左侧独立书脊（深一阶钴蓝，拉开层次） */}
      <path
        d="M133.12 0h51.2v1024h-51.2a51.2 51.2 0 0 1-51.2-51.2V51.2a51.2 51.2 0 0 1 51.2-51.2z"
        fill={`url(#${spineGradId})`}
      />

      {/* 右上角金色书签（带极轻微底影） */}
      <path
        d="M573.44 16h204.8v204.8a20.48 20.48 0 0 1-20.48 20.48l-82.5344-30.72L593.92 241.28a20.48 20.48 0 0 1-20.48-20.48V16z"
        fill="#061D42"
        opacity="0.22"
      />
      <path
        d="M573.44 0h204.8v204.8a20.48 20.48 0 0 1-20.48 20.48l-82.5344-30.72L593.92 225.28a20.48 20.48 0 0 1-20.48-20.48V0z"
        fill={`url(#${ribbonGradId})`}
      />

      {/* 封面居中偏下：ExPubGo favicon 白边珐琅徽章 */}
      <g transform="translate(339.6 358) scale(0.82)" opacity="0.24">
        <path
          fill="#061D42"
          stroke="#061D42"
          strokeWidth="44"
          strokeLinejoin="round"
          d="M297.6,20.3L51.6,162.3v284.1l246,142,246-142V162.3L297.6,20.3Z"
        />
      </g>
      <g transform="translate(339.6 342) scale(0.82)">
        <path
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth="44"
          strokeLinejoin="round"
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

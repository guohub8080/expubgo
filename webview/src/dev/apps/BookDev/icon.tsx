/** @jsxImportSource react */
/**
 * ExPubBook开发（BookDev）专属图标：
 * 纯净中性珍珠白封面 + 缎面炭灰独立书脊 + 品牌青色书签 + 居中原生 ExPubGo 蓝青品牌徽章，
 * 以无色偏的极简精装书底色搭配同色系青色书签衬托品牌主色，在亮/暗主题与小尺寸下均清晰锐利。
 */
import { useId } from 'react'

export function BookDevIcon({ className = 'w-9 h-9' }: { className?: string }) {
  const uid = useId().replace(/:/g, '')
  const coverGradId = `expub-book-dev-cover-${uid}`
  const spineGradId = `expub-book-dev-spine-${uid}`
  const ribbonGradId = `expub-book-dev-ribbon-${uid}`
  const coverClipId = `expub-book-dev-clip-${uid}`

  return (
    <svg
      className={className}
      viewBox="0 0 1024 1024"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <linearGradient id={coverGradId} x1="12%" y1="4%" x2="90%" y2="96%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="56%" stopColor="#F4F5F7" />
          <stop offset="100%" stopColor="#E6E8EC" />
        </linearGradient>
        <linearGradient id={spineGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#464C58" />
          <stop offset="100%" stopColor="#252932" />
        </linearGradient>
        <linearGradient id={ribbonGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#5DE2EF" />
          <stop offset="55%" stopColor="#38C7D8" />
          <stop offset="100%" stopColor="#1DA6BA" />
        </linearGradient>
        <clipPath id={coverClipId}>
          <path d="M225.28 0h665.6a51.2 51.2 0 0 1 51.2 51.2v921.6a51.2 51.2 0 0 1-51.2 51.2H225.28V0z" />
        </clipPath>
      </defs>

      {/* 主封面外框（纯净中性珍珠白 + 内裁切极细灰边，亮/暗主题均轮廓分明且零色偏） */}
      <path
        d="M225.28 0h665.6a51.2 51.2 0 0 1 51.2 51.2v921.6a51.2 51.2 0 0 1-51.2 51.2H225.28V0z"
        fill={`url(#${coverGradId})`}
      />
      <path
        d="M225.28 0h665.6a51.2 51.2 0 0 1 51.2 51.2v921.6a51.2 51.2 0 0 1-51.2 51.2H225.28V0z"
        fill="none"
        stroke="#C5CBD4"
        strokeWidth="26"
        clipPath={`url(#${coverClipId})`}
      />

      {/* 左侧独立书脊（缎面深炭灰精装书脊，暗模式下亦保有清晰层次） */}
      <path
        d="M133.12 0h51.2v1024h-51.2a51.2 51.2 0 0 1-51.2-51.2V51.2a51.2 51.2 0 0 1 51.2-51.2z"
        fill={`url(#${spineGradId})`}
      />

      {/* 右上角品牌青色书签（呼应 ExPubGo 徽章青色切面，避免撞色） */}
      <path
        d="M573.44 16h204.8v204.8a20.48 20.48 0 0 1-20.48 20.48l-82.5344-30.72L593.92 241.28a20.48 20.48 0 0 1-20.48-20.48V16z"
        fill="#0F172A"
        opacity="0.11"
      />
      <path
        d="M573.44 0h204.8v204.8a20.48 20.48 0 0 1-20.48 20.48l-82.5344-30.72L593.92 225.28a20.48 20.48 0 0 1-20.48-20.48V0z"
        fill={`url(#${ribbonGradId})`}
      />

      {/* 封面视觉中心：原生 ExPubGo favicon 蓝青六边形品牌徽章（带柔和纸面投影） */}
      <g transform="translate(333.7 372) scale(0.84)" opacity="0.1">
        <path
          fill="#0F172A"
          d="M297.6,20.3L51.6,162.3v284.1l246,142,246-142V162.3L297.6,20.3Z"
        />
      </g>
      <g transform="translate(333.7 358) scale(0.84)">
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

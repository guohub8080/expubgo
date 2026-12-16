/** @jsxImportSource react */
/**
 * ExBookGo开发（BookDev）专属图标：
 * 以经典精装书轮廓为底，搭配 ExPubGo 品牌钴蓝渐变封面、侧/底书页浅底与居中带白边徽章的 ExPubGo favicon。
 */
import { useId } from 'react'

export function BookDevIcon({ className = 'w-9 h-9' }: { className?: string }) {
  const uid = useId().replace(/:/g, '')
  const coverGradId = `expub-book-dev-cover-${uid}`
  const pageGradId = `expub-book-dev-page-${uid}`

  return (
    <svg
      className={className}
      viewBox="0 0 1024 1024"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <linearGradient id={coverGradId} x1="12%" y1="6%" x2="88%" y2="94%">
          <stop offset="0%" stopColor="#2196F3" />
          <stop offset="52%" stopColor="#1976D2" />
          <stop offset="100%" stopColor="#0D47A1" />
        </linearGradient>
        <linearGradient id={pageGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5FAFF" />
          <stop offset="100%" stopColor="#DCEEFF" />
        </linearGradient>
      </defs>

      {/* 侧边 + 底部连续书页浅底（在亮/暗主题下都呈现干净的纸页厚度） */}
      <path
        d="M780 184 H870 V850 C870 894 836 926 792 926 H232 C182 926 148 890 148 846 V750 C148 726 180 712 224 712 H780 Z"
        fill={`url(#${pageGradId})`}
      />

      {/* 精装书外轮廓与底页横纹（保留原始矢量几何） */}
      <path
        d="M889.856 172.032a29.696 29.696 0 0 0-31.744 31.744v635.392a68.096 68.096 0 0 1-62.976 63.488H241.152c-37.888 0-81.92-31.744-81.92-63.488V768c0-31.744 37.888-51.2 75.776-51.2h528.896a29.696 29.696 0 0 0 31.744-31.744V165.888A113.152 113.152 0 0 0 669.696 51.2H241.152C171.52 51.2 102.4 89.6 102.4 165.888v698.88A134.656 134.656 0 0 0 222.208 972.8h573.44A125.952 125.952 0 0 0 921.6 851.968V204.8a33.792 33.792 0 0 0-31.744-31.744zM768 781.824H256a31.744 31.744 0 0 0 0 63.488h512a31.744 31.744 0 0 0 0-63.488z"
        fill={`url(#${coverGradId})`}
      />

      {/* 左侧书脊微高光，增强精装质感 */}
      <path
        d="M188 94 V684"
        stroke="#81D4FA"
        strokeOpacity="0.34"
        strokeWidth="16"
        strokeLinecap="round"
      />

      {/* 封面光学居中：ExPubGo favicon 白边珐琅徽章（带轻微压印投影） */}
      <g transform="translate(258 184) scale(0.70)" opacity="0.24">
        <path
          fill="#061D42"
          stroke="#061D42"
          strokeWidth="44"
          strokeLinejoin="round"
          d="M297.6,20.3L51.6,162.3v284.1l246,142,246-142V162.3L297.6,20.3Z"
        />
      </g>
      <g transform="translate(258 170) scale(0.70)">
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

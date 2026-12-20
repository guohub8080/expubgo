/** @jsxImportSource react */
/**
 * 词云工具（WordCloud）专属图标：
 * 柔和云朵轮廓承载错落排布的彩色词条块，兼顾 Home 卡片与 Navbar 胶囊尺寸辨识度。
 */
import { useId } from 'react'

export function WordCloudIcon({ className = 'w-9 h-9' }: { className?: string }) {
  const uid = useId().replace(/:/g, '')
  const cloudGradId = `expub-word-cloud-bg-${uid}`
  const accentGradId = `expub-word-cloud-accent-${uid}`

  return (
    <svg
      className={className}
      viewBox="0 0 1024 1024"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <linearGradient id={cloudGradId} x1="8%" y1="10%" x2="92%" y2="92%">
          <stop offset="0%" stopColor="#EBF5FF" />
          <stop offset="55%" stopColor="#D6ECFF" />
          <stop offset="100%" stopColor="#C1E1FF" />
        </linearGradient>
        <linearGradient id={accentGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2F80ED" />
          <stop offset="100%" stopColor="#5B5CE6" />
        </linearGradient>
      </defs>

      {/* 主云朵轮廓底 */}
      <path
        d="M782 818H256c-119.3 0-216-94.8-216-212 0-104.2 76.7-191 178-208.5C249.4 261.3 372.4 162 518.5 162c151.6 0 278.7 107.4 307.4 250.3C917.2 431.7 984 511.2 984 607c0 116.5-90.5 211-202 211z"
        fill={`url(#${cloudGradId})`}
      />
      <path
        d="M782 818H256c-119.3 0-216-94.8-216-212 0-104.2 76.7-191 178-208.5C249.4 261.3 372.4 162 518.5 162c151.6 0 278.7 107.4 307.4 250.3C917.2 431.7 984 511.2 984 607c0 116.5-90.5 211-202 211z"
        fill="none"
        stroke="#92C5FD"
        strokeWidth="24"
      />

      {/* 上层副词条（珊瑚橙 + 青绿） */}
      <rect x="336" y="328" width="212" height="62" rx="31" fill="#FF6B57" />
      <rect x="576" y="336" width="140" height="50" rx="25" fill="#14B8A6" />

      {/* 视觉中心主词条（品牌蓝紫渐变，权重最高） */}
      <rect x="208" y="446" width="448" height="106" rx="53" fill={`url(#${accentGradId})`} />
      {/* 右侧次级竖排/短词条（琥珀金） */}
      <rect x="688" y="458" width="152" height="82" rx="41" fill="#F59E0B" />

      {/* 底层错落词条（玫瑰粉 + 天蓝 + 靛青圆点） */}
      <rect x="252" y="608" width="166" height="62" rx="31" fill="#EC4899" />
      <rect x="448" y="608" width="286" height="62" rx="31" fill="#0EA5E9" />
      <circle cx="786" cy="639" r="31" fill="#6366F1" />
    </svg>
  )
}

export default WordCloudIcon

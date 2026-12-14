/** @jsxImportSource react */
/**
 * html-dev 高级开发专属图标（首页卡片与导航栏共用）。
 */
export function HtmlDevIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1024 1024"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect x="64" y="112" width="896" height="800" rx="140" fill="#6366F1" opacity="0.16" />
      <rect x="112" y="160" width="800" height="704" rx="108" fill="#6366F1" />
      <rect x="112" y="160" width="800" height="156" rx="108" fill="#4F46E5" />
      <rect x="112" y="248" width="800" height="68" fill="#4F46E5" />
      <circle cx="204" cy="238" r="26" fill="#A5B4FC" />
      <circle cx="284" cy="238" r="26" fill="#C7D2FE" />
      <circle cx="364" cy="238" r="26" fill="#34D399" />
      <path
        d="M368 468 L244 584 L368 700"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="62"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M656 468 L780 584 L656 700"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="62"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M548 430 L476 738"
        fill="none"
        stroke="#A5F3FC"
        strokeWidth="58"
        strokeLinecap="round"
      />
    </svg>
  )
}

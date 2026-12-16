/** @jsxImportSource react */
/**
 * 图书开发（BookDev）专属图标（首页卡片与导航栏共用）。
 */
export function BookDevIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 1024 1024"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect x="72" y="96" width="880" height="832" rx="148" fill="#0EA5E9" opacity="0.16" />
      <path
        d="M192 224 C192 184 224 152 264 152 H484 C500 152 512 164 512 180 V812 C512 812 468 776 384 776 H232 C210 776 192 758 192 736 Z"
        fill="#0EA5E9"
      />
      <path
        d="M832 224 C832 184 800 152 760 152 H540 C524 152 512 164 512 180 V812 C512 812 556 776 640 776 H792 C814 776 832 758 832 736 Z"
        fill="#0284C7"
      />
      <path
        d="M368 412 L274 492 L368 572"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="52"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M656 412 L750 492 L656 572"
        fill="none"
        stroke="#E0F2FE"
        strokeWidth="52"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M546 376 L478 608"
        fill="none"
        stroke="#BAE6FD"
        strokeWidth="48"
        strokeLinecap="round"
      />
      <circle cx="772" cy="764" r="118" fill="#38BDF8" />
      <path
        d="M724 764 L758 798 L824 730"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="40"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

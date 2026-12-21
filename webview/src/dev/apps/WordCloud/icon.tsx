/** @jsxImportSource react */
/**
 * 词云工具（WordCloud）专属图标：
 * 错落几何色块排布（蓝 / 金黄 / 珊瑚橙），兼顾 Home 卡片与 Navbar 胶囊尺寸辨识度。
 */
export function WordCloudIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="-28 -28 1080 1080"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M255.8976 0.4096h306.5856V204.8H255.8976V0.4096zM766.8736 204.8v306.5856h-204.3904V204.8h204.3904z m255.488 51.0976v306.5856h-204.3904V255.8976h204.3904z"
        fill="#2679FF"
      />
      <path
        d="M817.9712 766.8736H511.3856v-204.3904h306.5856z"
        fill="#FCCA1E"
      />
      <path
        d="M766.8736 1022.3616H460.288v-204.3904h306.5856v204.3904z m-510.976-204.3904V511.3856H460.288v306.5856H255.8976z m-255.488-51.0976V460.288H204.8v306.5856H0.4096z"
        fill="#2679FF"
      />
      <path
        d="M204.8 255.8976h306.5856V460.288H204.8z"
        fill="#FB7643"
      />
    </svg>
  )
}

export default WordCloudIcon

/** @jsxImportSource react */
/**
 * 微信公众号专区内置「虚拟模拟样例」专属矢量头像：
 * 无底色透明承载原生 ExPubGo 蓝青六边形立方体 favicon，靠纯白六边形外框与蓝青几何体块自然拉开对比。
 */
export function VirtualDemoAvatar({ className = 'h-full w-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      {/* 极克制的底部投影，让透明无底色的六边形徽章在浅色书封上立体浮起 */}
      <g transform="translate(4.9 6.2) scale(0.185)" opacity="0.16">
        <path
          fill="#0F2E57"
          d="M297.6,20.3L51.6,162.3v284.1l246,142,246-142V162.3L297.6,20.3Z"
        />
      </g>
      {/* 原生 ExPubGo 蓝青六边形立方体 favicon（无背景色） */}
      <g transform="translate(4.9 3.6) scale(0.185)">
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

/** @jsxImportSource react */
/**
 * 导航右侧常驻动作（套件 navbar 的 actions 槽里站点自留的部分）：
 * 设置入口 + 桌面版标识（仅桌面构建） + GitHub。路由声明的 navbarSlots.actions（viewer/书页目录等）
 * 由套件壳合并在这些之前渲染。
 */
import { useNavigate } from "react-router";
import { IoLogoGithub } from "react-icons/io5";
import { DesktopBadge } from "./DesktopBadge";

export function NavbarActions() {
  const navigate = useNavigate();

  return (
    <>
      <DesktopBadge />
      {/* 设置按钮 */}
      <a
        href="/settings"
        onClick={(e) => { e.preventDefault(); navigate('/settings'); }}
        className="size-6 flex items-center justify-center hover:opacity-80 hover:scale-110 transition-all duration-300"
      >
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="size-5" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <span className="sr-only">Settings</span>
      </a>

      {/* GitHub 按钮 */}
      <a
        href="https://github.com/guohub8080"
        target="_blank"
        rel="noopener noreferrer"
        className="size-6 flex items-center justify-center hover:opacity-80 hover:scale-110 transition-all duration-300 max-lg:hidden"
      >
        <IoLogoGithub className="w-5 h-5 text-foreground" />
        <span className="sr-only">Github</span>
      </a>
    </>
  )
}

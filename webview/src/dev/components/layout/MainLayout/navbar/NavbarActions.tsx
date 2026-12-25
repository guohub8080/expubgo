/** @jsxImportSource react */
/**
 * 导航右侧常驻动作（套件 navbar 的 actions 槽里站点自留的部分）：
 * 设置入口 + GitHub。页面级动作（viewer/草稿箱/书页目录等）由页面通过
 * <ExPubNavbarSlot> 声明式注入到这些之前渲染。
 */
import { useLocation, useNavigate } from "react-router";
import { GithubIcon } from "@dev/components/icons/GithubIcon.tsx";
import { ExPubNavbarButton } from "@guohub8080/expub-suitekit/layout";

export function NavbarActions() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <>
      <ExPubNavbarButton
        label="设置"
        href="/settings"
        isActive={location.pathname.startsWith('/settings')}
        onClick={(e) => {
          e.preventDefault();
          navigate('/settings');
        }}
      >
        <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="size-5" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </ExPubNavbarButton>

      <ExPubNavbarButton
        label="GitHub"
        href="https://github.com/guohub8080"
        target="_blank"
        className="max-lg:hidden"
      >
        <GithubIcon className="size-5" />
      </ExPubNavbarButton>
    </>
  )
}

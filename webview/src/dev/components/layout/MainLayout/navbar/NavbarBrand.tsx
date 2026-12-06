/** @jsxImportSource react */
/**
 * 导航品牌区（套件 navbar 的 brand 槽内容）：站点 logo + 字标。
 * 几何/滚动状态由套件框架给（brandState.scrolled）；首页未滚动时
 * logo 淡出是站点品牌视觉，不是路由关注点，故在此自行判路由。
 */
import { useLocation, useNavigate } from "react-router";
import type { ExPubNavbarBrandState } from "@guohub8080/expub-suitekit/layout";
import { useExPubSuiteKitConfig } from "@guohub8080/expub-suitekit";
import { cn } from "@shadcn/lib/utils.ts";
import logoUrl from "@assets/svgs/logoSvg/favicon.svg";
import PureText from "@assets/svgs/logoSvg/PureText.tsx";

export function NavbarBrand(state: ExPubNavbarBrandState) {
  const navigate = useNavigate();
  const location = useLocation();
  const { values: { navbar } } = useExPubSuiteKitConfig();
  const iconSize = navbar.height * 0.45;

  const isHomePage = location.pathname === '/home' || location.pathname === '/home/' || location.pathname === '/';

  return (
    <a href={import.meta.env.BASE_URL} onClick={(e) => { e.preventDefault(); navigate('/home/'); }}>
      <div className={cn(
        "flex items-center gap-4 hover:scale-105 transition-all duration-300 cursor-pointer",
        isHomePage && !state.scrolled && "opacity-0 pointer-events-none hover:scale-100 cursor-default"
      )}>
        <img
          src={logoUrl}
          alt="Logo"
          className="drop-shadow-[0_0_8px_rgba(59,130,246,0.3)] hover:drop-shadow-[0_0_12px_rgba(59,130,246,0.5)] transition-all duration-300"
          style={{
            width: `${iconSize}px`,
            height: `${iconSize}px`
          }}
        />
        {/* 字标：导航栏进入窄屏紧凑形态时收起。紧凑与否由套件给（断点在 MainLayout 的
            centerInlineBreakpoint 一处声明）——和中区胶囊并入行内是同一次渲染切换的，不会错帧 */}
        <div
          className={cn(
            "h-[22px] w-auto -ml-2.5 transition-all duration-300 items-start pt-[5px]",
            state.isCompact ? "hidden" : "flex"
          )}
        >
          <PureText />
        </div>
      </div>
    </a>
  )
}

/** @jsxImportSource react */
/**
 * 导航品牌区（套件 navbar 的 brand 槽内容）：使用套件标准件 ExPubNavbarBrand，
 * Logo 尺寸自动跟随导航栏高度、紧凑断点同帧收起字标、首页未滚动时淡出。
 */
import { useLocation, useNavigate } from "react-router";
import {
  ExPubNavbarBrand,
  type ExPubNavbarBrandState,
} from "@guohub8080/expub-suitekit/layout";
import logoUrl from "@assets/svgs/logoSvg/favicon.svg";
import PureText from "@assets/svgs/logoSvg/PureText.tsx";

export function NavbarBrand(state: ExPubNavbarBrandState) {
  const navigate = useNavigate();
  const location = useLocation();
  const isHomePage = location.pathname === '/home' || location.pathname === '/home/' || location.pathname === '/';

  return (
    <ExPubNavbarBrand
      href={import.meta.env.BASE_URL}
      ariaLabel="返回首页"
      isCompact={state.isCompact}
      isHidden={isHomePage && !state.isScrolled}
      onClick={(e) => {
        e.preventDefault();
        navigate('/home/');
      }}
      logo={
        <img
          src={logoUrl}
          alt="Logo"
          className="drop-shadow-[0_0_8px_rgba(59,130,246,0.3)] hover:drop-shadow-[0_0_12px_rgba(59,130,246,0.5)] transition-all duration-300"
        />
      }
      wordmark={
        <div className="h-[22px] w-auto -ml-1 flex items-start pt-[5px]">
          <PureText />
        </div>
      }
    />
  )
}

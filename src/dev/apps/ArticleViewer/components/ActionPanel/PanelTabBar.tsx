import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import faviconSvg from '@dev/assets/svgs/logoSvg/favicon.svg';

/**
 * ActionPanel 的 Tab 栏（head）——独立成件，视觉设计只改本文件，不动面板主体。
 *
 * 两套形态：
 * - 移动端（<lg）：等宽下划线 Tab + 独立窄占位关闭钮（48px 参与 flex 布局，不悬浮压 Tab，避免点击冲突）
 * - 宽屏（lg+）：head 整体隐形（透明无分隔线）。左端 ExPubGo 图标位（非交互），
 *   预览选项 / 文章配置 两 Tab 平分剩余宽度填满 head；竖直边 + 顶部小圆角（经典文件夹 Tab），
 *   -mb-px 压过卡片顶线：选中态 bg-card 盖线与卡片连成一体，未选态透明压线
 */

/** Tab 定义：key 即 actionPanelTabAtom 取值 */
const ACTION_PANEL_TABS = [
  ['preview', '预览选项'],
  ['article', '文章配置'],
] as const;

export type ActionPanelTabKey = (typeof ACTION_PANEL_TABS)[number][0];

/** 宽屏 Tab（文件夹样式）——竖直边 + 顶部小圆角；宽度权重选中态更高（flex-[1.2] vs flex-1），
 *  flex 按比例分剩余宽度：一个变长另一个自动补短，总和恒等于 head 宽度（右缘永远钉在卡片边框上），
 *  flex-grow 可动画——切换时宽窄与高矮同时渐变。
 *  -ml-px 与左邻 Tab 共享分隔线（无缝相接），-mb-px 底边压过卡片顶线 1px：
 *  选中态 bg-card 盖线与卡片连成一体；未选态透明压线（无 border-b，底边开放） */
function ShapedTab({ active, onClick, children }: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`-mb-px -ml-px flex min-w-0 cursor-pointer items-center justify-center truncate border-x border-t transition-all duration-200 ${
        active
          ? 'h-9 flex-[1.2] rounded-t-lg border-border bg-card px-6 text-sm font-medium text-foreground'
          : 'h-7 flex-1 rounded-t-md border-border/70 bg-transparent px-4 text-[13px] font-normal text-muted-foreground hover:bg-accent/60 hover:text-foreground'
      }`}
    >
      {children}
    </button>
  );
}

/** Tab 栏容器：移动端下划线形态 + 关闭占位；宽屏异形形态。isMobileDrawer 控制移动抽屉圆角 */
export default function PanelTabBar({ activeTab, onTabChange, isMobileDrawer, onClose }: {
  activeTab: ActionPanelTabKey;
  onTabChange: (tab: ActionPanelTabKey) => void;
  isMobileDrawer?: boolean;
  onClose?: () => void;
}) {
  return (
    <div
      className={`flex-shrink-0 border-b bg-slate-300 lg:border-b-0 lg:bg-transparent ${
        isMobileDrawer ? 'rounded-t-none' : 'rounded-t-lg'
      }`}
    >
      {/* 移动端：等宽下划线 Tab + 关闭窄占位 */}
      <div className="flex items-stretch lg:hidden">
        {ACTION_PANEL_TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => onTabChange(key)}
            className={`relative flex-1 py-3 text-sm font-medium transition-colors ${
              activeTab === key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
            {activeTab === key && (
              <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-primary" />
            )}
          </button>
        ))}

        {/* 移动端关闭按钮：独立占一个窄 tab 位参与布局；桌面端隐藏 */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex w-12 flex-shrink-0 items-center justify-center text-foreground/70 transition-colors hover:bg-white/20 hover:text-foreground"
            aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* 宽屏 head：三个 Tab 无缝相接（共享分隔线）整体骑在卡片上——首位 ExPubGo 图标 Tab
          （非交互、与卡片连体的常驻位），预览选项 / 文章配置 平分剩余宽度；
          行高定死 h-9（选中态高度），切换时高低变化不影响行盒，head 不起伏 */}
      <div className="hidden h-9 items-end lg:flex">
        <div
          className="-mb-px flex h-9 w-11 select-none items-center justify-center rounded-t-lg border-x border-t border-border bg-card"
          aria-hidden="true"
        >
          <img src={faviconSvg} alt="" className="size-5" draggable={false} />
        </div>
        {ACTION_PANEL_TABS.map(([key, label]) => (
          <ShapedTab key={key} active={activeTab === key} onClick={() => onTabChange(key)}>
            {label}
          </ShapedTab>
        ))}
      </div>
    </div>
  );
}

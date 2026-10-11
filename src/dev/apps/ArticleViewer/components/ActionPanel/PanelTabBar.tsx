import type { ReactNode } from 'react';
import { X } from 'lucide-react';

/**
 * ActionPanel 的 Tab 栏（head）——独立成件，视觉设计只改本文件，不动面板主体。
 *
 * 两套形态：
 * - 移动端（<lg）：等宽下划线 Tab + 独立窄占位关闭钮（48px 参与 flex 布局，不悬浮压 Tab，避免点击冲突）
 * - 宽屏（lg+）：head 整体隐形（透明无分隔线），预览选项 / 文章配置 两个圆角竖边 Tab 分占 head
 *   （选中白芯盖线连体、未选深灰芯）；-mb-px 底边压过卡片顶线 1px 与卡片连体
 */

/** Tab 定义：key 即 actionPanelTabAtom 取值 */
const ACTION_PANEL_TABS = [
  ['preview', '预览选项'],
  ['article', '文章配置'],
] as const;

export type ActionPanelTabKey = (typeof ACTION_PANEL_TABS)[number][0];

/** 宽屏 Tab（竖边 + 顶部圆角的文件夹样式）：
 *  - 宽度权重选中态更高（flex-[1.2] vs flex-1），flex 互补分宽总和恒定，右缘钉在卡片边框上；
 *    flex-grow 可动画，切换时宽窄与高矮同时渐变
 *  - 选中态白芯（bg-card）盖线与卡片连体；未选态深灰芯（muted-foreground/20，比 accent 深）
 *  - -mb-px 底边压过卡片顶线 1px；首 Tab 不带 -ml-px（对齐卡片左边框），其后 Tab -ml-px 共享分隔线 */
function ShapedTab({ active, onClick, joined, children }: {
  active: boolean;
  onClick: () => void;
  joined?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`-mb-px ${joined ? '-ml-px' : ''} flex min-w-0 cursor-pointer items-center justify-center truncate border-x border-t transition-all duration-200 ${
        active
          ? 'h-10 flex-[1.2] rounded-t-lg border-border bg-card px-6 text-sm font-medium text-foreground'
          : 'h-8 flex-1 rounded-t-md border-border/70 bg-muted-foreground/20 px-4 text-[13px] font-normal text-muted-foreground hover:bg-muted-foreground/30 hover:text-foreground'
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

      {/* 宽屏 head：两个圆角竖边 Tab 分占整行（首 Tab 左缘、末 Tab 右缘与卡片左右边框重合）；
          行高定死 h-10（选中态高度），切换时高低变化不影响行盒，head 不起伏 */}
      <div className="hidden h-10 items-end lg:flex">
        {ACTION_PANEL_TABS.map(([key, label], i) => (
          <ShapedTab key={key} active={activeTab === key} onClick={() => onTabChange(key)} joined={i > 0}>
            {label}
          </ShapedTab>
        ))}
      </div>
    </div>
  );
}

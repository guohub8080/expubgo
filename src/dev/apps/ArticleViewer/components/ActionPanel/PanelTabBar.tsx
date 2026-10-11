import type { ReactNode } from 'react';
import { X } from 'lucide-react';

/**
 * ActionPanel 的 Tab 栏（head）——独立成件，视觉设计只改本文件，不动面板主体。
 *
 * 两套形态：
 * - 移动端（<lg）：等宽下划线 Tab + 独立窄占位关闭钮（48px 参与 flex 布局，不悬浮压 Tab，避免点击冲突）
 * - 宽屏（lg+）：head 整体隐形（透明无分隔线），画面只剩异形 Tab 本体——选中态更大，未选小一号
 */

/** Tab 定义：key 即 actionPanelTabAtom 取值 */
const ACTION_PANEL_TABS = [
  ['preview', '预览选项'],
  ['article', '文章配置'],
] as const;

export type ActionPanelTabKey = (typeof ACTION_PANEL_TABS)[number][0];

/** 宽屏异形 Tab（文件夹样式）：SVG 轮廓经 preserveAspectRatio=none 随按钮拉伸——同一形状
 *  天然适配选中/未选两种尺寸（选中更高更宽、未选小一号）。head 在宽屏整体隐形（透明无分隔线），
 *  画面只剩 Tab 本体：顶边线由卡片顶描边充当（描边路径只画两侧弧肩不画顶边，绝对对齐无双线），
 *  底边不封口——Tab 向下与面板内容自然融为一体。 */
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
      className={`group relative flex cursor-pointer items-center justify-center transition-all duration-200 ${
        active
          ? 'h-9 px-6 text-sm font-medium text-foreground'
          : 'h-7 px-4 text-[13px] font-normal text-muted-foreground hover:text-foreground'
      }`}
    >
      <svg
        className="pointer-events-none absolute inset-x-0 top-0 -bottom-px overflow-visible"
        viewBox="0 0 100 36"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* 填充层：完整轮廓隐式封底封顶，底端越过卡片顶线 1px（svg -bottom-px 越线，盖线连体）；选中态填充卡片同色，未选透明仅悬停显形 */}
        <path
          d="M 0 36 L 0 15 C 0 5 4 0 14 0 L 86 0 C 96 0 100 5 100 15 L 100 36"
          className={active
            ? 'fill-card'
            : 'fill-transparent group-hover:fill-accent/60'}
        />
        {/* 描边层：仅两侧弧肩（M 抬笔跳过顶边），弧肩终点落在 y=0 正好接上卡片顶描边。
            不用 non-scaling-stroke：它按屏幕空间光栅化、无视口外溢且顶端被像素量化削平
            （0.75 单位外扩也救不回）；普通用户空间描边 x/y 两向拉伸都≈1，粗细视觉恒定，
            且遵守 overflow-visible——描边外半可正常画出视口，圆头收口完整 */}
        <path
          d="M 0 36 L 0 15 C 0 5 4 0 14 0 M 86 0 C 96 0 100 5 100 15 L 100 36"
          strokeWidth={1}
          strokeLinecap="round"
          className={`fill-none ${active ? 'stroke-border' : 'stroke-border/70'}`}
        />
      </svg>
      <span className="relative">{children}</span>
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

      {/* 宽屏异形 Tab：行高定死 h-9（选中态高度）——切换时长短线高度变化不影响行盒，head 不起伏；
          items-end 底部对齐，选中态更大，未选小一号，肩线直接从顶部长出 */}
      <div className="hidden h-9 items-end gap-1.5 px-4 lg:flex">
        {ACTION_PANEL_TABS.map(([key, label]) => (
          <ShapedTab key={key} active={activeTab === key} onClick={() => onTabChange(key)}>
            {label}
          </ShapedTab>
        ))}
      </div>
    </div>
  );
}

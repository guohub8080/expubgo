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

/** 弧肩椭圆角：水平半径小、竖直半径大 → 外倾弧线肩（Tailwind 任意值不支持二值半径，inline style 直写） */
const SHOULDER_RADIUS = {
  active: { borderTopLeftRadius: '14px 30px', borderTopRightRadius: '14px 30px' },
  inactive: { borderTopLeftRadius: '10px 22px', borderTopRightRadius: '10px 22px' },
} as const;

/** 宽屏异形 Tab（文件夹样式）——纯 div/CSS 实现：
 *  - 弧肩 = 椭圆角（见 SHOULDER_RADIUS），选中态更高更宽、未选小一号
 *  - 描边 = 原生 border（主题色，浏览器矢量渲染，无 SVG 光栅化伪影）
 *  - -mb-px 让底边压过卡片顶线 1px：选中态 bg-card 盖线与卡片连成一体；未选态透明压线，
 *    侧边线干净穿过线行（border-b-0 底边开放） */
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
      style={active ? SHOULDER_RADIUS.active : SHOULDER_RADIUS.inactive}
      className={`-mb-px cursor-pointer border border-b-0 transition-all duration-200 ${
        active
          ? 'h-9 border-border bg-card px-6 text-sm font-medium text-foreground'
          : 'h-7 border-border/70 bg-transparent px-4 text-[13px] font-normal text-muted-foreground hover:bg-accent/60 hover:text-foreground'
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

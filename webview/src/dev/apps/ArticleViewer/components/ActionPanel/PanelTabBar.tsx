import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { defaultTo } from 'es-toolkit/compat';

/**
 * ActionPanel 的 Tab 栏（head）——独立成件，视觉设计只改本文件，不动面板主体。
 * 微信草稿箱的右栏也用它：Tab 的组由调用方给（不给就是下面这一组），图标跟着组走。
 *
 * 两套形态：
 * - 移动端（<lg）：等宽下划线 Tab + 独立窄占位关闭钮（48px 参与 flex 布局，不悬浮压 Tab，避免点击冲突）
 * - 宽屏（lg+）：head 整体隐形（透明无分隔线），预览配置 / 文章配置 两个圆角竖边 Tab 分占 head
 *   （选中白芯盖线连体、未选深灰芯）；-mb-px 底边压过卡片顶线 1px 与卡片连体
 */

/** Tab 定义：key 即 actionPanelTabAtom 取值 */
const ACTION_PANEL_TABS = [
  ['preview', '预览配置'],
  ['article', '文章配置'],
] as const;

export type ActionPanelTabKey = (typeof ACTION_PANEL_TABS)[number][0];

/** 上面这一组 Tab 与图标的宽松写法：键当普通字符串用——别的面板不传自己的组时顶上 */
const DEFAULT_TABS: readonly (readonly [string, string])[] = ACTION_PANEL_TABS;

/** 激活态 Tab 左侧图标容器：固定 20px 方盒，flex 居中（内容始终中心缩放）；svg 百分比尺寸随容器缩放；
 *  未激活时方盒（连同右边距）过渡为 0，图标随容器等比收拢，文字两种态都保持居中 */
function TabLeadingIcon({ isActive, children }: { isActive: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={`flex items-center justify-center transition-all duration-200 ${isActive ? 'mr-2 h-5 w-5' : 'mr-0 h-0 w-0'}`}
    >
      {children}
    </span>
  );
}

/** 预览选项图标：眼形（白底纹 + 蓝瞳） */
export function EyeIcon() {
  return (
    <svg viewBox="0 0 1365 1024" className="h-full w-full" fill="none" aria-hidden="true">
      <path
        d="M682.666667 0A732.728889 732.728889 0 0 0 1.024 464.782222 732.956444 732.956444 0 0 0 682.666667 929.564444a732.956444 732.956444 0 0 0 681.642666-464.782222A732.728889 732.728889 0 0 0 682.666667 0z m0 774.712889a309.930667 309.930667 0 0 1 0-619.747556 309.930667 309.930667 0 0 1 0 619.747556zM682.666667 278.755556c-102.855111 0-185.912889 83.057778-185.912889 185.912888 0 102.855111 83.057778 185.912889 185.912889 185.912889 102.855111 0 185.912889-83.057778 185.912889-185.912889 0-102.855111-83.057778-185.912889-185.912889-185.912888z"
        fill="#FFFFFF"
      />
      <path
        d="M682.666667 0A732.728889 732.728889 0 0 0 1.024 464.782222 732.956444 732.956444 0 0 0 682.666667 929.564444a732.956444 732.956444 0 0 0 681.642666-464.782222A732.728889 732.728889 0 0 0 682.666667 0z m0 774.712889a309.930667 309.930667 0 0 1 0-619.747556 309.930667 309.930667 0 0 1 0 619.747556zM682.666667 278.755556c-102.855111 0-185.912889 83.057778-185.912889 185.912888 0 102.855111 83.057778 185.912889 185.912889 185.912889 102.855111 0 185.912889-83.057778 185.912889-185.912889 0-102.855111-83.057778-185.912889-185.912889-185.912888z"
        fill="#2C9CFA"
      />
    </svg>
  );
}

/** 文章配置图标：文档 + 编辑笔（草稿箱右栏的「文章」Tab 也用它） */
export function DocPenIcon() {
  return (
    <svg viewBox="0 0 1024 1024" className="h-full w-full" fill="none" aria-hidden="true">
      <path
        d="M715.733333 769.834667c-4.266667 4.650667-147.456 18.944-147.456 18.944-11.178667 1.706667-22.698667-6.570667-23.296-17.109334 0 0-15.872-138.24-11.605333-142.890666l285.653333-311.765334V138.24c0-29.098667-25.984-52.949333-57.728-52.949333H185.728C153.984 85.333333 128 109.184 128 138.368v747.264C128 914.773333 153.984 938.666667 185.728 938.666667h575.744c31.744 0 57.642667-23.850667 57.642667-53.034667V657.066667l-103.381334 112.810666z"
        fill="#0070FF"
      />
      <path
        d="M270.122667 230.997333h291.84c7.68 0 14.08 7.253333 14.08 16v44.8c0 8.832-6.314667 16-14.08 16H270.122667c-7.808 0-14.122667-7.125333-14.165334-15.957333V246.997333c0-8.789333 6.4-16 14.122667-16zM480.469333 500.906667H270.165333c-7.808 0-14.122667-7.125333-14.165333-15.957334v-44.8c0-8.789333 6.4-16 14.122667-16h210.346666c7.765333 0 14.08 7.210667 14.08 15.957334v44.8c0 8.832-6.272 16-14.08 16.042666z"
        fill="#FFFFFF"
      />
      <path
        d="M598.4 746.197333a11.733333 11.733333 0 0 1-13.738667-12.202666s0.512-98.816 3.626667-102.016l301.226667-322.133334a14.208 14.208 0 0 1 20.010666-0.682666l86.357334 80.768a14.250667 14.250667 0 0 1 0.64 19.968l-301.226667 322.133333c-3.157333 3.328-96.938667 14.208-96.938667 14.208l0.042667-0.042667z"
        fill="#19BAF9"
      />
    </svg>
  );
}

/** 各 Tab 的激活态图标 */
const TAB_ICONS: Record<ActionPanelTabKey, ReactNode> = {
  preview: <EyeIcon />,
  article: <DocPenIcon />,
};

interface I_PanelTabBarProps<K extends string> {
  activeTab: K;
  /** 键的类型只从 activeTab / tabs 推，不从回调推（NoInfer）：不这样的话，把状态仓库的 setter 直接交进来，
   *  键会被推宽成 string，反而对不上 */
  onTabChange: (tab: NoInfer<K>) => void;
  /** Tab 的组：[键, 名字]；不给就是文章预览页那一组 */
  tabs?: readonly (readonly [K, string])[];
  /** 各 Tab 激活态左侧的图标，按键取；没给的 Tab 不带图标 */
  tabIcons?: Readonly<Record<string, ReactNode>>;
  isMobileDrawer?: boolean;
  /** 给了就在移动端形态的末尾放一个关闭钮（桌面端不显示） */
  onClose?: () => void;
}

/** 宽屏 Tab（竖边 + 顶部圆角的文件夹样式）：
 *  - 宽度权重选中态更高（flex-[1.2] vs flex-1），flex 互补分宽总和恒定，右缘钉在卡片边框上；
 *    flex-grow 可动画，切换时宽窄与高矮同时渐变
 *  - 选中态白芯（bg-card）盖线与卡片连体 + 左侧图标展开；未选态蓝灰芯 + 图标收拢为 0
 *  - -mb-px 底边压过卡片顶线 1px；首 Tab 不带 -ml-px（对齐卡片左边框），其后 Tab -ml-px 共享分隔线 */
function ShapedTab({ isActive, onClick, isJoined, icon, children }: {
  isActive: boolean;
  onClick: () => void;
  isJoined?: boolean;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      className={`-mb-px ${isJoined ? '-ml-px' : ''} flex min-w-0 cursor-pointer items-center justify-center truncate border-x border-t transition-all duration-200 ${
        isActive
          ? 'h-11 flex-[1.2] rounded-t-lg border-border bg-card px-6 text-sm font-medium text-foreground'
          : 'h-8 flex-1 rounded-t-md border-border bg-muted/85 px-4 text-[13px] font-normal text-muted-foreground hover:bg-accent hover:text-foreground'
      }`}
    >
      <TabLeadingIcon isActive={isActive}>{icon}</TabLeadingIcon>
      <span className="relative">{children}</span>
    </button>
  );
}

/** Tab 栏容器：移动端下划线形态 + 关闭占位；宽屏异形形态。isMobileDrawer 控制移动抽屉圆角 */
export default function PanelTabBar<K extends string>({ activeTab, onTabChange, tabs, tabIcons, isMobileDrawer, onClose }: I_PanelTabBarProps<K>) {
  const list = defaultTo(tabs, DEFAULT_TABS as readonly (readonly [K, string])[]);
  const icons = defaultTo(tabIcons, TAB_ICONS);
  return (
    <div
      className={`flex-shrink-0 border-b border-border bg-muted lg:border-b-0 lg:bg-transparent ${
        isMobileDrawer ? 'rounded-t-none' : 'rounded-t-lg'
      }`}
    >
      {/* 移动端：等宽下划线 Tab + 关闭窄占位 */}
      <div className="flex items-stretch lg:hidden">
        {list.map(([key, label]) => (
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
            className="flex w-12 flex-shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* 宽屏 head：圆角竖边 Tab 分占整行（首 Tab 左缘、末 Tab 右缘与卡片左右边框重合）；
          行高定死 h-11（选中态高度），切换时高低变化不影响行盒，head 不起伏 */}
      <div className="hidden h-11 items-end lg:flex">
        {list.map(([key, label], i) => (
          <ShapedTab
            key={key}
            isActive={activeTab === key}
            onClick={() => onTabChange(key)}
            isJoined={i > 0}
            icon={icons[key]}
          >
            {label}
          </ShapedTab>
        ))}
      </div>
    </div>
  );
}

import { atom, useAtomValue, useSetAtom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { defaultTo } from 'es-toolkit/compat';

/**
 * ArticleViewer 布局常量
 */
export const ARTICLE_VIEWER_LAYOUT = {
  SIDE_LIST_WIDTH: 320,      // 左侧文章列表宽度
  ACTION_PANEL_WIDTH: 320,   // 右侧操作面板宽度
  PREVIEW_MAX_WIDTH: 650,    // 预览区最大宽度
  PREVIEW_MIN_WIDTH: 300,    // 预览区最小宽度
  PREVIEW_DEFAULT_PADDING: 30, // 预览区默认内边距
  // 三栏最小拼宽 = 左 320 + 间距 20 + 中 650 + 间距 20 + 右 320 + 10 缓冲；低于此值左栏走抽屉。
  // Navigation 按钮与 ArticleViewer 布局必须同用此值——曾各自 1280/1340 不一致，
  // 在 1280~1339 死区点击按钮走了内联分支，而内联栏被布局阈值隐藏，点了没反应
  LEFT_DRAWER_BREAKPOINT: 1340,
  RIGHT_DRAWER_BREAKPOINT: 1024,
} as const;

/**
 * ArticleViewer 状态管理（Jotai atoms）
 * 管理侧边栏的显示/隐藏状态（包括移动端抽屉）
 */

// ────── 持久化字段 ──────
// 存储键是落盘标识，不随变量改名：键跟着变，已存的设置会被重置
const st = <T,>(key: string, def: T) => atomWithStorage<T>(`pub-editor.${key}`, def);

export const isShowSideListAtom = st<boolean>('showSideList', true);
export const isShowActionPanelAtom = st<boolean>('showActionPanel', true);
export const previewWidthAtom = st<number>('previewWidth', ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH);
export const previewMaxWidthAtom = st<number>('previewMaxWidth', ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH);
export const previewPaddingAtom = st<number>('previewPadding', ARTICLE_VIEWER_LAYOUT.PREVIEW_DEFAULT_PADDING);
export const isShowPreviewBorderAtom = st<boolean>('showPreviewBorder', false);
export const previewBorderColorAtom = st<string>('previewBorderColor', 'transparent');
export const previewBackgroundColorAtom = st<string>('previewBackgroundColor', '#ffffff');
// SVG 交互文章：鼠标事件桥（桌面 mousedown/up → touchstart/end，默认关——必须显式开启，
// 避免静默桥接搅乱真实触摸测试，见 AGENTS「事件桥」教训）
export const isSvgMouseBridgeAtom = st<boolean>('svgMouseBridge', false);
// SVG 交互文章：冻结时间功能开关（开后显示定格检查控件）
export const isSvgTimeFreezeAtom = st<boolean>('svgTimeFreeze', false);
// 微信图片点击弹出模拟（真 <img> 点按弹查看器，svg 背景图天然不弹——任意文章可用，
// 用于本地验证「防误弹/强弹出」策略，不必上真机）
export const isImgPopSimAtom = st<boolean>('imgPopSim', false);
// SVG 交互：XRay 透视拖拽（框选 data-layout-key 元素可视化调位，默认关）
export const isSvgXRayAtom = st<boolean>('svgXRay', false);
// 预览选项区块折叠态（width/padding/canvas/border/xray* → 缺省即折叠，显式 false 才展开；
// key 带 2 = 弃用旧 key（旧值里残留显式展开态，换 key 让「默认全折叠」立即生效））
export const panelSectionCollapsedAtom = st<Record<string, boolean>>('panelSectionCollapsed2', {});
// ActionPanel 顶部 Tab：preview=预览选项 / article=文章配置（按钮表两 Tab 共有）
export const actionPanelTabAtom = st<'preview' | 'article'>('action-panel-tab', 'preview');
// XRay 透视拖拽：位置框/选中边框/选中内容填充颜色（仅 dev 框线视觉，不进产物）
export const xrayFrameColorAtom = st<string>('xrayFrameColor', '#1976D2');
export const xraySelectedColorAtom = st<string>('xraySelectedColor', '#DC2626');
export const xrayFillColorAtom = st<string>('xrayFillColor', '#DC2626');
export const xrayFillOpacityAtom = st<number>('xrayFillOpacity', 70);
// 文章列表（SideList）显示开关（Settings「文章列表」卡片；默认全开保持现状）
export const isSideListShowCoverAtom = st<boolean>('sideListShowCover', true);
export const isSideListShowTagAtom = st<boolean>('sideListShowTag', false);
export const isSideListShowStampAtom = st<boolean>('sideListShowStamp', true);
export const isSideListShowAuthorAtom = st<boolean>('sideListShowAuthor', false);
export const isSideListShowSubtitleAtom = st<boolean>('sideListShowSubtitle', true);
/** 时间展示样式（仅在显示时间开启时有意义）：false=仅日期，true=详细到秒 */
export const isSideListStampDetailAtom = st<boolean>('sideListStampDetail', false);

// ────── 纯内存字段 ──────
export const isMobileShowSideListAtom = atom<boolean>(false);
export const isMobileShowActionPanelAtom = atom<boolean>(false);
export const isShowFullscreenMenuAtom = atom<boolean>(false);
// 预览区域最大可用宽度（根据容器动态计算）
export const previewMaxAvailableWidthAtom = atom<number>(ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH);

// 预览区内容 DOM 引用：ref 不需要响应式，模块级单例即可（旧 store 也是非持久化字段）。
// 直接当 React ref 挂在 <article> 上：文章容器按 key 重挂载时 React 自动换向，不必手动同步
export const previewContentRef: { current: HTMLDivElement | null } = { current: null };

// 页面级 SVG 时钟实例（index.tsx 创建，见 svgClockRef 纪律）：面板只是控制它的显示层，
// 面板开关不影响时钟存活（时钟挂面板里会随右栏关闭被销毁——触摸模拟同时代的踩坑）
export const svgClockRef: {
  current: { freeze: (props: { sec: number }) => number; unfreeze: () => number } | null;
} = { current: null };

// XRay 透视模式的中栏来源（纯内存：PreviewArea 写入、ActionPanel 显示）。/view 平时画静态成品，
// 透视开启后临时改挂 JSX 源才调得了参——off=透视未开、loading=正在取源码、live=源码活渲染中、
// static=仍是静态成品（没有可加载的源码，原因见 message）
export type T_XrayLiveState = 'off' | 'loading' | 'live' | 'static';
export const xrayLiveAtom = atom<{ state: T_XrayLiveState; message: string }>({ state: 'off', message: '' });

// 刷新预览 nonce：+1 令文章容器按 React key 重挂载（全新 DOM、SMIL/状态归零，替代旧 innerHTML hack）
export const previewRefreshNonceAtom = atom(0);
export const bumpPreviewRefreshAtom = atom(null, (_get, set) => set(previewRefreshNonceAtom, (n) => n + 1));

// 刷新预览的滚动还原位：刷新按钮存当时的 window.scrollY，PreviewArea 等内容长回后
// 跳回原阅读处并清空（一次性消费）。重挂载瞬间内容高度塌陷，滚动会被钳到顶，所以要还原。
// 初值走具名常量：项目未开 strictNullChecks，字面量 null 会被 atom() 的「读取函数」重载接走
const NO_RESTORE_POS: number | null = null;
export const previewScrollRestoreAtom = atom<number | null>(NO_RESTORE_POS);

// 「记住浏览位置」开关（预览配置）：开启时滚动位置持续写入 localStorage（钳到内容底部），
// 下次刷新自动跳回；关闭即清掉已存的滚动位。maxScroll 是滚动时的钳制上限（文档高-视口高）
export const isRememberScrollAtom = st<boolean>('rememberScroll', false);
export const rememberedScrollPosAtom = st<number>('rememberedScrollPos', 0);
export const setRememberedScrollPosAtom = atom(
  null,
  (get, set, maxScroll: number) => {
    if (!get(isRememberScrollAtom)) return;
    set(rememberedScrollPosAtom, Math.min(Math.round(window.scrollY), Math.max(0, maxScroll)));
  },
);

// ────── write atoms（toggle 语义）──────
export const toggleSideListAtom = atom(null, (get, set) => set(isShowSideListAtom, !get(isShowSideListAtom)));
export const toggleActionPanelAtom = atom(null, (get, set) => set(isShowActionPanelAtom, !get(isShowActionPanelAtom)));
export const toggleShowPreviewBorderAtom = atom(null, (get, set) => set(isShowPreviewBorderAtom, !get(isShowPreviewBorderAtom)));

/**
 * 消费侧薄 hook（保持原 useArticleViewerStore API，组件零改动）
 */
export function useArticleViewerStore() {
  const isShowSideList = useAtomValue(isShowSideListAtom);
  const isShowActionPanel = useAtomValue(isShowActionPanelAtom);
  const isMobileShowSideList = useAtomValue(isMobileShowSideListAtom);
  const isMobileShowActionPanel = useAtomValue(isMobileShowActionPanelAtom);
  const isShowFullscreenMenu = useAtomValue(isShowFullscreenMenuAtom);
  const previewWidth = useAtomValue(previewWidthAtom);
  const previewMaxAvailableWidth = useAtomValue(previewMaxAvailableWidthAtom);
  const previewMaxWidth = useAtomValue(previewMaxWidthAtom);
  const previewPadding = useAtomValue(previewPaddingAtom);
  const isShowPreviewBorder = useAtomValue(isShowPreviewBorderAtom);
  const previewBorderColor = useAtomValue(previewBorderColorAtom);
  const previewBackgroundColor = useAtomValue(previewBackgroundColorAtom);
  const isSvgMouseBridge = useAtomValue(isSvgMouseBridgeAtom);
  const isSvgTimeFreeze = useAtomValue(isSvgTimeFreezeAtom);
  const isImgPopSim = useAtomValue(isImgPopSimAtom);
  const isSvgXRay = useAtomValue(isSvgXRayAtom);
  const panelSectionCollapsed = useAtomValue(panelSectionCollapsedAtom);
  const actionPanelTab = useAtomValue(actionPanelTabAtom);
  const xrayFrameColor = useAtomValue(xrayFrameColorAtom);
  const xraySelectedColor = useAtomValue(xraySelectedColorAtom);
  const xrayFillColor = useAtomValue(xrayFillColorAtom);
  const xrayFillOpacity = useAtomValue(xrayFillOpacityAtom);
  const previewRefreshNonce = useAtomValue(previewRefreshNonceAtom);
  const isSideListShowCover = useAtomValue(isSideListShowCoverAtom);
  const isSideListShowTag = useAtomValue(isSideListShowTagAtom);
  const isSideListShowStamp = useAtomValue(isSideListShowStampAtom);
  const isSideListShowAuthor = useAtomValue(isSideListShowAuthorAtom);
  const isSideListShowSubtitle = useAtomValue(isSideListShowSubtitleAtom);
  const isSideListStampDetail = useAtomValue(isSideListStampDetailAtom);

  const toggleSideList = useSetAtom(toggleSideListAtom);
  const toggleActionPanel = useSetAtom(toggleActionPanelAtom);
  const toggleShowPreviewBorder = useSetAtom(toggleShowPreviewBorderAtom);

  const setIsShowSideList = useSetAtom(isShowSideListAtom);
  const setIsShowActionPanel = useSetAtom(isShowActionPanelAtom);
  const setMobileSideList = useSetAtom(isMobileShowSideListAtom);
  const setMobileActionPanel = useSetAtom(isMobileShowActionPanelAtom);
  const setFullscreenMenu = useSetAtom(isShowFullscreenMenuAtom);
  const setPreviewWidth = useSetAtom(previewWidthAtom);
  const setPreviewMaxAvailableWidth = useSetAtom(previewMaxAvailableWidthAtom);
  const setPreviewMaxWidth = useSetAtom(previewMaxWidthAtom);
  const setPreviewPadding = useSetAtom(previewPaddingAtom);
  const setPreviewBorderColor = useSetAtom(previewBorderColorAtom);
  const setPreviewBackgroundColor = useSetAtom(previewBackgroundColorAtom);
  const setIsSvgMouseBridge = useSetAtom(isSvgMouseBridgeAtom);
  const setIsSvgTimeFreeze = useSetAtom(isSvgTimeFreezeAtom);
  const setIsImgPopSim = useSetAtom(isImgPopSimAtom);
  const setIsSvgXRay = useSetAtom(isSvgXRayAtom);
  const xrayLive = useAtomValue(xrayLiveAtom);
  const setXrayLive = useSetAtom(xrayLiveAtom);
  const setPanelSectionCollapsed = useSetAtom(panelSectionCollapsedAtom);
  const setActionPanelTab = useSetAtom(actionPanelTabAtom);
  const setXrayFrameColor = useSetAtom(xrayFrameColorAtom);
  const setXraySelectedColor = useSetAtom(xraySelectedColorAtom);
  const setXrayFillColor = useSetAtom(xrayFillColorAtom);
  const setXrayFillOpacity = useSetAtom(xrayFillOpacityAtom);
  const setIsSideListShowCover = useSetAtom(isSideListShowCoverAtom);
  const setIsSideListShowTag = useSetAtom(isSideListShowTagAtom);
  const setIsSideListShowStamp = useSetAtom(isSideListShowStampAtom);
  const setIsSideListShowAuthor = useSetAtom(isSideListShowAuthorAtom);
  const setIsSideListShowSubtitle = useSetAtom(isSideListShowSubtitleAtom);
  const setIsSideListStampDetail = useSetAtom(isSideListStampDetailAtom);
  const refreshPreview = useSetAtom(bumpPreviewRefreshAtom);
  const previewScrollRestore = useAtomValue(previewScrollRestoreAtom);
  const setPreviewScrollRestore = useSetAtom(previewScrollRestoreAtom);
  const isRememberScroll = useAtomValue(isRememberScrollAtom);
  const setIsRememberScroll = useSetAtom(isRememberScrollAtom);
  const rememberedScrollPos = useAtomValue(rememberedScrollPosAtom);
  const setRememberedScrollPos = useSetAtom(setRememberedScrollPosAtom);

  return {
    isShowSideList,
    isShowActionPanel,
    isMobileShowSideList,
    isMobileShowActionPanel,
    isShowFullscreenMenu,
    previewWidth,
    previewMaxAvailableWidth,
    previewMaxWidth,
    previewPadding,
    isShowPreviewBorder,
    previewBorderColor,
    previewBackgroundColor,
    isSvgMouseBridge,
    isSvgTimeFreeze,
    isImgPopSim,
    isSvgXRay,
    panelSectionCollapsed,
    actionPanelTab,
    xrayFrameColor,
    xraySelectedColor,
    xrayFillColor,
    xrayFillOpacity,
    previewRefreshNonce,
    isSideListShowCover,
    isSideListShowTag,
    isSideListShowStamp,
    isSideListShowAuthor,
    isSideListShowSubtitle,
    isSideListStampDetail,
    previewScrollRestore,
    setPreviewScrollRestore,
    isRememberScroll,
    setIsRememberScroll,
    rememberedScrollPos,
    setRememberedScrollPos,
    refreshPreview,
    previewContentRef,

    toggleSideList,
    toggleActionPanel,
    toggleShowPreviewBorder,

    setSideList: setIsShowSideList,
    setActionPanel: setIsShowActionPanel,
    setMobileSideList,
    setMobileActionPanel,
    setFullscreenMenu,
    setPreviewWidth,
    setPreviewMaxAvailableWidth,
    setPreviewMaxWidth,
    setPreviewPadding,
    setPreviewBorderColor,
    setPreviewBackgroundColor,
    setIsSvgMouseBridge,
    setIsSvgTimeFreeze,
    setIsImgPopSim,
    setIsSvgXRay,
    xrayLive,
    setXrayLive,
    setXrayFrameColor,
    setXraySelectedColor,
    setXrayFillColor,
    setXrayFillOpacity,
    setIsSideListShowCover,
    setIsSideListShowTag,
    setIsSideListShowStamp,
    setIsSideListShowAuthor,
    setIsSideListShowSubtitle,
    setIsSideListStampDetail,
    togglePanelSection: (key: string) => setPanelSectionCollapsed(prev => ({ ...prev, [key]: !defaultTo(prev[key], true) })),
    setActionPanelTab,
  };
}

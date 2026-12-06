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
const st = <T,>(key: string, def: T) => atomWithStorage<T>(`pub-editor.${key}`, def);

export const showSideListAtom = st<boolean>('showSideList', true);
export const showActionPanelAtom = st<boolean>('showActionPanel', true);
export const previewWidthAtom = st<number>('previewWidth', ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH);
export const previewMaxWidthAtom = st<number>('previewMaxWidth', ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH);
export const previewPaddingAtom = st<number>('previewPadding', ARTICLE_VIEWER_LAYOUT.PREVIEW_DEFAULT_PADDING);
export const showPreviewBorderAtom = st<boolean>('showPreviewBorder', false);
export const previewBorderColorAtom = st<string>('previewBorderColor', 'transparent');
export const previewBackgroundColorAtom = st<string>('previewBackgroundColor', '#ffffff');
// SVG 交互文章：鼠标事件桥（桌面 mousedown/up → touchstart/end，默认关——必须显式开启，
// 避免静默桥接搅乱真实触摸测试，见 AGENTS「事件桥」教训）。存储键沿用旧名 svgMouseBridge：键跟着改，已存的开关会被重置
export const isSvgMouseBridgeAtom = st<boolean>('svgMouseBridge', false);
// SVG 交互文章：冻结时间功能开关（开后显示定格检查控件）
export const svgTimeFreezeAtom = st<boolean>('svgTimeFreeze', false);
// 微信图片点击弹出模拟（真 <img> 点按弹查看器，svg 背景图天然不弹——任意文章可用，
// 用于本地验证「防误弹/强弹出」策略，不必上真机）
export const imgPopSimAtom = st<boolean>('imgPopSim', false);
// SVG 交互：XRay 透视拖拽（框选 data-layout-key 元素可视化调位，默认关）
export const svgXRayAtom = st<boolean>('svgXRay', false);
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
export const sideListShowCoverAtom = st<boolean>('sideListShowCover', true);
export const sideListShowTagAtom = st<boolean>('sideListShowTag', false);
export const sideListShowStampAtom = st<boolean>('sideListShowStamp', true);
export const sideListShowAuthorAtom = st<boolean>('sideListShowAuthor', false);
export const sideListShowSubtitleAtom = st<boolean>('sideListShowSubtitle', true);
/** 时间展示样式（仅在显示时间开启时有意义）：false=仅日期，true=详细到秒 */
export const sideListStampDetailAtom = st<boolean>('sideListStampDetail', false);

// ────── 纯内存字段 ──────
export const mobileShowSideListAtom = atom<boolean>(false);
export const mobileShowActionPanelAtom = atom<boolean>(false);
export const showFullscreenMenuAtom = atom<boolean>(false);
// 预览区域最大可用宽度（根据容器动态计算）
export const previewMaxAvailableWidthAtom = atom<number>(ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH);

// 预览区内容 DOM 引用：ref 不需要响应式，模块级单例即可（旧 store 也是非持久化字段）。
// 直接当 React ref 挂在 <article> 上：文章容器按 key 重挂载时 React 自动换向，不必手动同步
export const previewContentRef: { current: HTMLDivElement | null } = { current: null };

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
export const rememberScrollAtom = st<boolean>('rememberScroll', false);
export const rememberedScrollPosAtom = st<number>('rememberedScrollPos', 0);
export const setRememberedScrollPosAtom = atom(
  null,
  (get, set, maxScroll: number) => {
    if (!get(rememberScrollAtom)) return;
    set(rememberedScrollPosAtom, Math.min(Math.round(window.scrollY), Math.max(0, maxScroll)));
  },
);

// ────── write atoms（toggle 语义）──────
export const toggleSideListAtom = atom(null, (get, set) => set(showSideListAtom, !get(showSideListAtom)));
export const toggleActionPanelAtom = atom(null, (get, set) => set(showActionPanelAtom, !get(showActionPanelAtom)));
export const toggleShowPreviewBorderAtom = atom(null, (get, set) => set(showPreviewBorderAtom, !get(showPreviewBorderAtom)));

/**
 * 消费侧薄 hook（保持原 useArticleViewerStore API，组件零改动）
 */
export function useArticleViewerStore() {
  const showSideList = useAtomValue(showSideListAtom);
  const showActionPanel = useAtomValue(showActionPanelAtom);
  const mobileShowSideList = useAtomValue(mobileShowSideListAtom);
  const mobileShowActionPanel = useAtomValue(mobileShowActionPanelAtom);
  const showFullscreenMenu = useAtomValue(showFullscreenMenuAtom);
  const previewWidth = useAtomValue(previewWidthAtom);
  const previewMaxAvailableWidth = useAtomValue(previewMaxAvailableWidthAtom);
  const previewMaxWidth = useAtomValue(previewMaxWidthAtom);
  const previewPadding = useAtomValue(previewPaddingAtom);
  const showPreviewBorder = useAtomValue(showPreviewBorderAtom);
  const previewBorderColor = useAtomValue(previewBorderColorAtom);
  const previewBackgroundColor = useAtomValue(previewBackgroundColorAtom);
  const isSvgMouseBridge = useAtomValue(isSvgMouseBridgeAtom);
  const svgTimeFreeze = useAtomValue(svgTimeFreezeAtom);
  const imgPopSim = useAtomValue(imgPopSimAtom);
  const svgXRay = useAtomValue(svgXRayAtom);
  const panelSectionCollapsed = useAtomValue(panelSectionCollapsedAtom);
  const actionPanelTab = useAtomValue(actionPanelTabAtom);
  const xrayFrameColor = useAtomValue(xrayFrameColorAtom);
  const xraySelectedColor = useAtomValue(xraySelectedColorAtom);
  const xrayFillColor = useAtomValue(xrayFillColorAtom);
  const xrayFillOpacity = useAtomValue(xrayFillOpacityAtom);
  const previewRefreshNonce = useAtomValue(previewRefreshNonceAtom);
  const sideListShowCover = useAtomValue(sideListShowCoverAtom);
  const sideListShowTag = useAtomValue(sideListShowTagAtom);
  const sideListShowStamp = useAtomValue(sideListShowStampAtom);
  const sideListShowAuthor = useAtomValue(sideListShowAuthorAtom);
  const sideListShowSubtitle = useAtomValue(sideListShowSubtitleAtom);
  const sideListStampDetail = useAtomValue(sideListStampDetailAtom);

  const toggleSideList = useSetAtom(toggleSideListAtom);
  const toggleActionPanel = useSetAtom(toggleActionPanelAtom);
  const toggleShowPreviewBorder = useSetAtom(toggleShowPreviewBorderAtom);

  const setShowSideList = useSetAtom(showSideListAtom);
  const setShowActionPanel = useSetAtom(showActionPanelAtom);
  const setMobileSideList = useSetAtom(mobileShowSideListAtom);
  const setMobileActionPanel = useSetAtom(mobileShowActionPanelAtom);
  const setFullscreenMenu = useSetAtom(showFullscreenMenuAtom);
  const setPreviewWidth = useSetAtom(previewWidthAtom);
  const setPreviewMaxAvailableWidth = useSetAtom(previewMaxAvailableWidthAtom);
  const setPreviewMaxWidth = useSetAtom(previewMaxWidthAtom);
  const setPreviewPadding = useSetAtom(previewPaddingAtom);
  const setPreviewBorderColor = useSetAtom(previewBorderColorAtom);
  const setPreviewBackgroundColor = useSetAtom(previewBackgroundColorAtom);
  const setIsSvgMouseBridge = useSetAtom(isSvgMouseBridgeAtom);
  const setSvgTimeFreeze = useSetAtom(svgTimeFreezeAtom);
  const setImgPopSim = useSetAtom(imgPopSimAtom);
  const setSvgXRay = useSetAtom(svgXRayAtom);
  const xrayLive = useAtomValue(xrayLiveAtom);
  const setXrayLive = useSetAtom(xrayLiveAtom);
  const setPanelSectionCollapsed = useSetAtom(panelSectionCollapsedAtom);
  const setActionPanelTab = useSetAtom(actionPanelTabAtom);
  const setXrayFrameColor = useSetAtom(xrayFrameColorAtom);
  const setXraySelectedColor = useSetAtom(xraySelectedColorAtom);
  const setXrayFillColor = useSetAtom(xrayFillColorAtom);
  const setXrayFillOpacity = useSetAtom(xrayFillOpacityAtom);
  const setSideListShowCover = useSetAtom(sideListShowCoverAtom);
  const setSideListShowTag = useSetAtom(sideListShowTagAtom);
  const setSideListShowStamp = useSetAtom(sideListShowStampAtom);
  const setSideListShowAuthor = useSetAtom(sideListShowAuthorAtom);
  const setSideListShowSubtitle = useSetAtom(sideListShowSubtitleAtom);
  const setSideListStampDetail = useSetAtom(sideListStampDetailAtom);
  const refreshPreview = useSetAtom(bumpPreviewRefreshAtom);
  const previewScrollRestore = useAtomValue(previewScrollRestoreAtom);
  const setPreviewScrollRestore = useSetAtom(previewScrollRestoreAtom);
  const rememberScroll = useAtomValue(rememberScrollAtom);
  const setRememberScroll = useSetAtom(rememberScrollAtom);
  const rememberedScrollPos = useAtomValue(rememberedScrollPosAtom);
  const setRememberedScrollPos = useSetAtom(setRememberedScrollPosAtom);

  return {
    showSideList,
    showActionPanel,
    mobileShowSideList,
    mobileShowActionPanel,
    showFullscreenMenu,
    previewWidth,
    previewMaxAvailableWidth,
    previewMaxWidth,
    previewPadding,
    showPreviewBorder,
    previewBorderColor,
    previewBackgroundColor,
    isSvgMouseBridge,
    svgTimeFreeze,
    imgPopSim,
    svgXRay,
    panelSectionCollapsed,
    actionPanelTab,
    xrayFrameColor,
    xraySelectedColor,
    xrayFillColor,
    xrayFillOpacity,
    previewRefreshNonce,
    sideListShowCover,
    sideListShowTag,
    sideListShowStamp,
    sideListShowAuthor,
    sideListShowSubtitle,
    sideListStampDetail,
    previewScrollRestore,
    setPreviewScrollRestore,
    rememberScroll,
    setRememberScroll,
    rememberedScrollPos,
    setRememberedScrollPos,
    refreshPreview,
    previewContentRef,

    toggleSideList,
    toggleActionPanel,
    toggleShowPreviewBorder,

    setSideList: setShowSideList,
    setActionPanel: setShowActionPanel,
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
    setSvgTimeFreeze,
    setImgPopSim,
    setSvgXRay,
    xrayLive,
    setXrayLive,
    setXrayFrameColor,
    setXraySelectedColor,
    setXrayFillColor,
    setXrayFillOpacity,
    setSideListShowCover,
    setSideListShowTag,
    setSideListShowStamp,
    setSideListShowAuthor,
    setSideListShowSubtitle,
    setSideListStampDetail,
    togglePanelSection: (key: string) => setPanelSectionCollapsed(prev => ({ ...prev, [key]: !defaultTo(prev[key], true) })),
    setActionPanelTab,
  };
}

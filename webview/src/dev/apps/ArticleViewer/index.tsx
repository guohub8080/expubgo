import { useExPubSettings } from '@guohub8080/expub-suitekit'
import { ExPubNavbarSlot } from '@guohub8080/expub-suitekit/layout'
import React, { useState, useEffect, useRef } from 'react';
import { getDefaultStore } from 'jotai';
import { useExPubSvgClock } from '@guohub8080/expub-tool/protocol-hook';
import SideList from './components/SideList';
import PreviewArea from './components/PreviewArea';
import ActionPanel from './components/ActionPanel';
import { ImgPopSim } from './components/ImgPopSim';
import { ViewNavbarActions } from './NavbarActions';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@shadcn/components/ui/sheet.tsx';
import { useArticleViewerStore, previewWidthAtom, svgClockRef, ARTICLE_VIEWER_LAYOUT } from './store/useArticleViewerStore';


/**
 * ArticleViewer 主布局组件
 * 三栏布局：左侧文章列表 + 中间预览区 + 右侧操作功能
 *
 * 布局说明：
 * - 宽屏模式：三栏作为整体居中，左右侧边栏在预览区两侧，各有20px间距
 * - 左栏 (SideList): 文章列表，sticky 定位，固定宽度 280px
 * - 中栏 (PreviewArea): 文章预览，正常流，最大宽度 800px
 * - 右栏 (ActionPanel): 操作功能，sticky 定位，固定宽度 320px
 *
 * 响应式逻辑：
 * - Desktop (≥1340px): 三栏都显示，整体居中
 * - Medium (1024px-1339px): 中栏+右栏显示，左侧通过抽屉打开
 * - Tablet & Mobile (<1024px): 只显示中栏，左右侧边栏都通过抽屉打开
 */
export default function ArticleViewer() {
  // 获取导航栏高度
  const navigationHeight = useExPubSettings().values.navbar.height;

// viewer 自有统一间距（与书页设置无关，自成一套）
const VIEWER_UNI_MARGIN = 15;

  // 检测是否应该使用抽屉模式
  // <1340px 左侧使用抽屉（避免挤压中间预览区），<1024px 左右都使用抽屉
  const [isShouldUseLeftDrawer, setIsShouldUseLeftDrawer] = useState(false);
  const [isShouldUseRightDrawer, setIsShouldUseRightDrawer] = useState(false);

  // 中栏容器引用，用于计算可用宽度
  const mainContainerRef = React.useRef<HTMLDivElement>(null);

  // PC 端和移动端状态管理
  const {
    isShowSideList,
    isShowActionPanel,
    setSideList,
    setActionPanel,
    isMobileShowSideList,
    isMobileShowActionPanel,
    setMobileSideList,
    setMobileActionPanel,
    setPreviewMaxAvailableWidth,
    setPreviewWidth,
    previewMaxWidth
  } = useArticleViewerStore();

  // 监听窗口大小变化并自动调整侧边栏显示 + 计算预览区最大可用宽度
  useEffect(() => {
    let lastBreakpoint: 'narrow' | 'medium' | 'wide' | null = null;

    const handleResize = () => {
      const width = window.innerWidth;

      // 检测是否应该使用抽屉模式（阈值统一取 ARTICLE_VIEWER_LAYOUT，与 Navigation 按钮同源）
      setIsShouldUseLeftDrawer(width < ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT);
      setIsShouldUseRightDrawer(width < ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT);

      // 确定当前断点
      let currentBreakpoint: 'narrow' | 'medium' | 'wide';
      if (width >= ARTICLE_VIEWER_LAYOUT.LEFT_DRAWER_BREAKPOINT) {
        currentBreakpoint = 'wide';
      } else if (width >= ARTICLE_VIEWER_LAYOUT.RIGHT_DRAWER_BREAKPOINT) {
        currentBreakpoint = 'medium';
      } else {
        currentBreakpoint = 'narrow';
      }

      // 只在断点变化时自动调整侧边栏，避免覆盖用户的手动操作
      if (lastBreakpoint !== currentBreakpoint) {
        if (currentBreakpoint === 'wide') {
          // 宽屏（≥1280px）：三栏都显示
          setSideList(true);
          setActionPanel(true);
        } else if (currentBreakpoint === 'medium') {
          // 中屏（1024px-1339px）：中栏+右栏，左侧抽屉
          setSideList(false);
          setActionPanel(true);
        } else {
          // 窄屏（<1024px）：只显示中栏，左右都抽屉
          setSideList(false);
          setActionPanel(false);
        }
        lastBreakpoint = currentBreakpoint;
      }

      // 计算中栏实际可用宽度
      // 布局未完成时 offsetWidth 可能为 0（懒加载首帧竞态），必须跳过，
      // 否则 Math.min(650, 0) = 0 会经 atomWithStorage 把 previewWidth 永久污染成 0
      if (mainContainerRef.current && mainContainerRef.current.offsetWidth > 0) {
        const containerWidth = mainContainerRef.current.offsetWidth;
        // 不减去任何间距，确保内容与容器无缝贴合
        const availableWidth = containerWidth;
        // 取最小值：配置的最大宽度 vs 实际可用宽度
        const maxAllowedWidth = Math.min(ARTICLE_VIEWER_LAYOUT.PREVIEW_MAX_WIDTH, availableWidth);
        setPreviewMaxAvailableWidth(maxAllowedWidth);

        // 函数式读取当前值，避免把 previewWidth 放进依赖数组（否则每次调宽度都重建 effect 并重置断点记忆）
        const currentWidth = getDefaultStore().get(previewWidthAtom);
        // 超出可用宽度时收敛；低于最小宽度（历史脏数据，如曾被污染成 0）时恢复为可用最大宽度
        if (currentWidth > maxAllowedWidth || currentWidth < ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH) {
          setPreviewWidth(maxAllowedWidth);
        }
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    // 使用 ResizeObserver 监听容器大小变化
    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });

    if (mainContainerRef.current) {
      resizeObserver.observe(mainContainerRef.current);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
    };
  }, [setSideList, setActionPanel, setPreviewMaxAvailableWidth, setPreviewWidth]);

  // 计算实际显示的栏数和布局方式
  const isShowLeftColumn = isShowSideList && !isShouldUseLeftDrawer;
  const isShowRightColumn = isShowActionPanel && !isShouldUseRightDrawer;
  const visibleColumns = [isShowLeftColumn, true, isShowRightColumn].filter(Boolean).length;

  // SVG 交互：鼠标事件桥（桌面 mousedown/up → touchstart/end）。挂在页面级而不是 ActionPanel——
  // 面板开关会卸载右栏，桥挂在那里会跟着消失（右栏关着时触摸模拟静默失效，2026-12-06 实测踩坑）。
  // 配对语义（同真实触摸）：touchstart 记录目标，touchend 派发给同一目标；
  // 按下不在预览区内则整轮忽略——杜绝「按在面板、抬在文章」凭空产生的孤儿 touchend。
  // 派发到命中节点本身（= 热区 rect/音频卡等 pointer-events:painted 元素），
  // 事件沿祖先冒泡触发各动画事件基——派发到背景节点会导致背景组动前景组不动（AGENTS 教训）。
  // 点击零点（「冻结时间」的基准）由时钟引擎在 document 级 touchend 自动记录——
  // 桥接合成的 touchend 同样冒泡，天然被引擎捕获。
  const bridgePressRef = useRef<{ target: Element; x: number; y: number } | null>(null);
  const { isSvgMouseBridge, previewContentRef } = useArticleViewerStore();

  // SVG 时钟引擎（协议 hook）：集体定格/续播 + touchend 点击零点自动记录。页面级创建——
  // 此前挂在 ActionPanel 里，右栏关闭即销毁（同触摸桥一起踩的坑）；面板经 svgClockRef 控制它
  const svgClock = useExPubSvgClock({ getRoot: () => previewContentRef.current });
  svgClockRef.current = svgClock;
  useEffect(() => {
    if (!isSvgMouseBridge) return;
    const makeTouch = (type: 'touchstart' | 'touchend', target: Element, x: number, y: number) => {
      let ev: Event;
      try {
        const touch = new Touch({ identifier: 1, target: target as EventTarget, clientX: x, clientY: y });
        ev = new TouchEvent(type, { bubbles: true, cancelable: true, composed: true, touches: [touch], targetTouches: [touch], changedTouches: [touch] });
      } catch {
        try {
          ev = new TouchEvent(type, { bubbles: true, cancelable: true, composed: true }); // 无 Touch 构造器的浏览器
        } catch {
          // 桌面壳的系统网页视图没有触摸事件构造器（2026-12-07 实测：TouchEvent 未定义）：SMIL 的事件基
          // 按事件名监听、不认事件类，派发同名的普通事件同样起跑。少了这层兜底，监听器会在这里抛异常
          // 中断——一次触摸都派发不出去，桌面壳里触摸模拟整个失效
          ev = new Event(type, { bubbles: true, cancelable: true, composed: true });
        }
      }
      target.dispatchEvent(ev);
    };
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      bridgePressRef.current = null;
      if ((e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities?.firesTouchEvents) return; // 触摸屏合成的 mouse 事件不再回桥
      const target = e.target as Element | null;
      if (!target || !previewContentRef.current?.contains(target)) return;
      bridgePressRef.current = { target, x: e.clientX, y: e.clientY };
      makeTouch('touchstart', target, e.clientX, e.clientY);
    };
    const onUp = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const press = bridgePressRef.current;
      bridgePressRef.current = null;
      if (!press) return; // 无配对 touchstart 的抬起（按在面板外等）不派发
      makeTouch('touchend', press.target, press.x, press.y);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('mouseup', onUp);
    };
  }, [isSvgMouseBridge, previewContentRef]);


  return (
    <div
      className="w-full relative flex justify-center"
      style={{ minHeight: `calc(100vh - ${navigationHeight}px)` }}
    >
      <ExPubNavbarSlot>
        <ViewNavbarActions />
      </ExPubNavbarSlot>
      {/* 图片弹出模拟：页面级组件，自带开关与全屏查看器（面板只管开关本身） */}
      <ImgPopSim />
      {/* 左侧抽屉 - 小于1280px时使用 */}
      <Sheet open={isMobileShowSideList} onOpenChange={(isOpen) => {
        if (!isOpen) {
          const active = document.activeElement
          if (active instanceof HTMLElement && active.closest('[data-slot="sheet-content"]')) active.blur()
        }
        setMobileSideList(isOpen)
      }}>
        <SheetContent side="left" className="p-0" hideClose={true} style={{ width: `${ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH}px` }}>
          <SheetTitle className="sr-only">文章列表</SheetTitle>
          <SheetDescription className="sr-only">微信文章预览目录</SheetDescription>
          <SideList isInDrawer />
        </SheetContent>
      </Sheet>

      {/* 右侧抽屉 - 小于1024px时使用 */}
      <Sheet open={isMobileShowActionPanel} onOpenChange={(isOpen) => {
        if (!isOpen) {
          const active = document.activeElement
          if (active instanceof HTMLElement && active.closest('[data-slot="sheet-content"]')) active.blur()
        }
        setMobileActionPanel(isOpen)
      }}>
        <SheetContent side="right" className="p-0" hideClose={true} style={{ width: `${ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH}px` }}>
          <SheetTitle className="sr-only">预览配置</SheetTitle>
          <SheetDescription className="sr-only">调整文章预览设置</SheetDescription>
          <ActionPanel />
        </SheetContent>
      </Sheet>

      {/* 三栏容器 - 根据显示栏数动态居中。间距统一 VIEWER_UNI_MARGIN（viewer 自有值：中缝 gap、
          侧栏左右外缘、侧栏上下留白全部一个值） */}
      <div
        className="flex w-full relative"
        style={{
          maxWidth: visibleColumns === 3 ? '1440px' :
            visibleColumns === 2 ? '1200px' :
              '800px',
          justifyContent: 'center',
          gap: VIEWER_UNI_MARGIN,
        }}
      >
        {/* 左栏：文章列表 - sticky 定位。padding 只留外缘与上下（uni）；内侧（右）贴齐——
            卡片对中缝的视觉间距 = 容器 gap 一个 uni，与右栏对称 */}
        {isShowLeftColumn && (
          <aside
            className="flex-shrink-0 sticky"
            style={{
              width: `${ARTICLE_VIEWER_LAYOUT.SIDE_LIST_WIDTH}px`,
              height: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingLeft: VIEWER_UNI_MARGIN,
              paddingTop: VIEWER_UNI_MARGIN,
              paddingBottom: VIEWER_UNI_MARGIN,
            }}
          >
            <SideList />
          </aside>
        )}

        {/* 中栏：预览区 - 正常流 */}
        <main
          ref={mainContainerRef}
          className="flex-1"
          style={{
            maxWidth: `${previewMaxWidth}px`,
            minWidth: 0,
          }}
        >
          <PreviewArea />
        </main>

        {/* 右栏：操作功能 - sticky 定位（上下与右侧留白同 VIEWER_UNI_MARGIN） */}
        {isShowRightColumn && (
          <aside
            className="flex-shrink-0 sticky flex flex-col"
            style={{
              width: `${ARTICLE_VIEWER_LAYOUT.ACTION_PANEL_WIDTH}px`,
              maxHeight: `calc(100vh - ${navigationHeight}px)`,
              top: `${navigationHeight}px`,
              zIndex: 40,
              paddingTop: VIEWER_UNI_MARGIN,
              paddingBottom: VIEWER_UNI_MARGIN,
              paddingRight: VIEWER_UNI_MARGIN,
            }}
          >
            {/* 面板卡片由 ActionPanel 自持（Tab 栏骑卡片上方，卡片不封顶=无 head） */}
            <ActionPanel />
          </aside>
        )}
      </div>
    </div>
  );
}


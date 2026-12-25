/** @jsxImportSource react */
import { Outlet, useLocation, useMatches } from 'react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { isNil, isNotNil } from 'es-toolkit/predicate';
import { defaultTo } from 'es-toolkit/compat';
import { serializeWechatArticleJsx } from '@guohub8080/expub-tool/protocol';
import { Empty, EmptyDescription, EmptyHeader, EmptyIcon, EmptyTitle } from '@shadcn/components/ui/empty.tsx';
import { useArticleViewerStore } from '@apps/ArticleViewer/store/useArticleViewerStore';
import { articleSourcePathOf } from '@dev/articles/articleSourceMap';
import { loadArticleSource } from '@dev/articles/liveArticleSource';
import type { ArticleRouteHandle } from '@dev/articles/articlesLoader';
import type { I_StaticArticleSource } from '@guohub8080/expub-tool/html';
import type { NetworkArticleLoaderData } from '@apps/ArticleViewer/routes';
import XRayLayoutLayer from '../XRayLayoutLayer';

/**
 * 中栏：文章预览区组件
 * 功能：把当前路由的文章对象（节点树）画出来；XRay 透视模式开启时临时改挂文章的 JSX 源（调参）
 */
export default function PreviewArea() {
  const { previewWidth, previewPadding, previewBorderColor, previewBackgroundColor, previewContentRef, previewRefreshNonce, isSvgXRay, setXrayLive, previewScrollRestore, setPreviewScrollRestore, isRememberScroll, rememberedScrollPos, setRememberedScrollPos } = useArticleViewerStore();
  const location = useLocation();

  // 当前路由挂的文章：本地文章在 handle 上（随静态路由自带，预渲染在 Node 里直接可读），
  // 网络文章在参数路由的 loader 数据里（打开时才拉取）。两种来源同一条渲染路径
  const matches = useMatches();
  const leaf = matches[matches.length - 1];
  const loaderData = leaf?.data as NetworkArticleLoaderData | undefined;
  const handleArticle = (leaf?.handle as ArticleRouteHandle | undefined)?.article;
  const routeArticle = defaultTo(handleArticle, defaultTo(loaderData?.article, null));
  const loadError = defaultTo(loaderData?.error, null);
  // 正文（拍平后的 JSX）→ HTML 文本，直接写进 <article>：没有包裹层，容器 innerHTML 即文章原样
  const articleHtml = useMemo(() => {
    const jsx = routeArticle?.jsx;
    return isNil(jsx) ? '' : serializeWechatArticleJsx(jsx);
  }, [routeArticle]);

  // XRay 透视模式 = 源码活渲染：文章对象是静态快照（字段 → 属性的映射不在里面），调不了参；
  // 开启透视后中栏临时改挂同目录的 JSX 源（React 活值，useXRay 播种、面板编辑回流才跑得起来），
  // 关闭即回到静态成品。只有开发环境取得到源码（liveArticleSource 里短路）；网络文章天然没有源码。
  // 来源状态写进 store 供面板显示。结果记着来源路径：换文章而新源码未到时照旧画静态，不串文章
  const [liveSource, setLiveSource] = useState<{ path: string; source: I_StaticArticleSource } | null>(null);
  const livePath = isNotNil(handleArticle) ? articleSourcePathOf(handleArticle._filePath) : null;
  const isHasRouteArticle = isNotNil(routeArticle);
  useEffect(() => {
    if (!isSvgXRay || (isNil(livePath) && !isHasRouteArticle)) {
      setXrayLive((prev) => (prev.state === 'off' ? prev : { state: 'off', message: '' }));
      return;
    }
    if (isNil(livePath)) {
      setXrayLive({ state: 'static', message: '' });
      return;
    }
    let isCancelled = false;
    setXrayLive((prev) => (prev.state === 'loading' ? prev : { state: 'loading', message: '' }));
    loadArticleSource(livePath).then((result) => {
      if (isCancelled) return;
      if (isNotNil(result.source)) {
        setLiveSource({ path: livePath, source: result.source });
        setXrayLive({ state: 'live', message: '' });
      } else {
        setXrayLive({ state: 'static', message: result.error });
      }
    });
    return () => { isCancelled = true; };
  }, [isSvgXRay, livePath, isHasRouteArticle, setXrayLive]);
  const liveJsx = isSvgXRay && isNotNil(liveSource) && liveSource.path === livePath ? liveSource.source.jsx : null;

  // 刷新预览的滚动还原：nonce 变化（非首载）且带着还原位 → 等内容长回再跳回原阅读处。
  // 重挂载瞬间内容高度塌陷，窗口滚动被钳到顶；rAF 轮询等
  // 高度够到还原位（10s 兜底，文章变短时也照跳，scrollTo 自会钳制）。
  const lastNonceRef = useRef(previewRefreshNonce);
  useEffect(() => {
    if (lastNonceRef.current === previewRefreshNonce) return; // 首载/无关渲染不动
    lastNonceRef.current = previewRefreshNonce;
    const y = previewScrollRestore;
    if (isNil(y)) return;
    const started = Date.now();
    const tryScroll = () => {
      const isTallEnough = document.documentElement.scrollHeight >= y + window.innerHeight;
      if (isTallEnough || Date.now() - started > 10000) {
        window.scrollTo({ top: y });
        setPreviewScrollRestore(null); // 一次性消费
      } else {
        requestAnimationFrame(tryScroll);
      }
    };
    requestAnimationFrame(tryScroll);
    // previewScrollRestore 刻意不入 deps：只在 nonce 变化那一拍消费，平时变更不触发
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewRefreshNonce]);

  // 「记住浏览位置」：开启时滚动持续写入持久化 atom（钳到当前文档最底——内容高度动态变化，
  // 旧的过深位置刷新后跳不回去，钳到当时最底即可）；关闭时由开关回调清位。
  // 节流 300ms：scroll 事件高频触发，逐条写 localStorage 没必要
  // 静默期（挂载后 3.5s）：挂载早期文档还矮，浏览器原生滚动恢复/还原循环的中间位置
  // 都是过渡值，写入存储会把记忆位越磨越浅（实测 600 → 74 的侵蚀链），静默期一概不存
  const suppressSaveUntilRef = useRef(0);
  useEffect(() => {
    if (isRememberScroll) suppressSaveUntilRef.current = Date.now() + 3500;
  }, [isRememberScroll]);
  const lastSaveRef = useRef(0);
  useEffect(() => {
    if (!isRememberScroll) return;
    const onScroll = () => {
      if (Date.now() < suppressSaveUntilRef.current) return;
      // 塌陷态的钳制位置不落盘：源页热重载/内容塌陷时文档缩到视口级，浏览器把滚动钳到顶，
      // 这类非用户意愿的位置写进存储会把记忆位磨没（编辑-刷新跳顶的另一半元凶）
      if (document.documentElement.scrollHeight - window.innerHeight < 400) return;
      const now = Date.now();
      if (now - lastSaveRef.current < 300) return;
      lastSaveRef.current = now;
      setRememberedScrollPos(document.documentElement.scrollHeight - window.innerHeight);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isRememberScroll, setRememberedScrollPos]);

  // 记忆位置统一还原器（interval 300ms，刻意不依赖 rAF——自动化/特殊环境 rAF 停摆）：
  // 「未长成/塌陷」= maxScroll<400，挂载初期（文章还没画出来）、源页热重载
  // 归零都算；长成那一刻若贴顶（<50，原生恢复/钳顶的落点）且有记忆位（>50）→ 跳回。
  // 用户主动在顶时 saved 已随之变小、不硬拽；nonce 刷新的精确还原仍由上方 previewScrollRestore
  // rAF 循环负责（两者目标一致，先到者生效，后到者见 scrollY≥50 自然让位）。pos 经 ref 读最新
  // 值，effect 只随开关重建——避免滚动落盘（300ms 一拍）反复重建 interval
  const rememberedPosRef = useRef(rememberedScrollPos);
  rememberedPosRef.current = rememberedScrollPos;
  useEffect(() => {
    if (!isRememberScroll) return;
    let isCollapsed = true; // 挂载即视为未长成——覆盖初始矮文档到长成的迁移
    const timer = setInterval(() => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll < 400) {
        isCollapsed = true;
        return;
      }
      if (!isCollapsed) return;
      isCollapsed = false;
      const target = rememberedPosRef.current;
      if (window.scrollY < 50 && target > 50) {
        window.scrollTo({ top: Math.min(target, maxScroll) });
      }
    }, 300);
    return () => clearInterval(timer);
  }, [isRememberScroll]);

  // 路由变化时滚动到顶部（首挂载除外——首次进页的落点属于上面的「挂载恢复」：
  // 两者在同一帧各发一次滚动，置顶的 smooth 动画会覆盖恢复的瞬时跳转，实测曾致
  // 存了 600px 刷新仍回顶；换文章（pathname 后续变化）照常置顶）
  const firstPathRef = useRef(true);
  useEffect(() => {
    if (firstPathRef.current) {
      firstPathRef.current = false;
      return;
    }
    // 使用 requestAnimationFrame 确保在渲染完成后滚动
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }, [location.pathname]);

  return (
    <div className="h-auto pb-0 flex flex-col items-center" style={{ marginBottom: 50 }}>
      {/* 画布容器 - 宽度由 slider 控制 */}
      <div
        className="relative flex flex-col"
        style={{
          width: `${previewWidth}px`,
          maxWidth: '100%',
          backgroundColor: previewBackgroundColor,
          transition: 'background-color 0.3s ease-in-out, width 0.2s ease-out',
          boxShadow: previewBackgroundColor !== 'transparent'
            ? '0 1px 3px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.05)'
            : 'none',
        }}
      >
        {/* 内容区域 - padding 在这里 */}
        <div
          className="relative"
          style={{
            padding: previewPadding,
            transition: 'padding 0.2s ease-out',
          }}
        >
          {/* 动态边框 - 框住内容 */}
          {previewBorderColor !== 'transparent' && (
            <svg
              style={{
                position: 'absolute',
                top: previewPadding,
                left: previewPadding,
                width: `calc(100% - ${previewPadding * 2}px)`,
                height: `calc(100% - ${previewPadding * 2}px)`,
                pointerEvents: 'none',
                overflow: 'hidden',
              }}
            >
              <rect
                x="1"
                y="1"
                width="calc(100% - 2px)"
                height="calc(100% - 2px)"
                fill="none"
                stroke={previewBorderColor}
                strokeWidth="2"
                strokeDasharray="8 4"
                style={{
                  animation: 'border-dash-flow 120s linear infinite',
                  transition: 'stroke 0.3s ease-in-out',
                }}
              />
            </svg>
          )}

          {/* 文章容器 <article>，三种变体 key 各异（切换即整体重挂载）：
              ① 透视模式的源码活渲染——中栏直接挂 JSX 源（React 活值），仅调参用；
              ② 静态成品——文章对象的节点树序列化成的 HTML 整段写入（自增 markup，不经任何改写），
                 复制/发送取的就是这个容器的 innerHTML；key 带 nonce：刷新预览时整个容器按 React
                 正规流程重挂载（全新 DOM、SMIL 时间线与事件基归零）
              ③ 占位——暂无文章 / 加载失败 / 工具页，不挂内容引用（复制、发送读的是正文容器）
              内容引用是模块级 ref，直接挂在 ①② 上（重挂载时 React 自动换向）。
              XRay 透视拖拽包裹文章层：框选 useXRay 登记的元素可视化调位 */}
          <XRayLayoutLayer isActive={isSvgXRay} rootRef={previewContentRef}>
          {isNotNil(liveJsx) ? (
            <article
              key={`live-${previewRefreshNonce}`}
              ref={previewContentRef}
              className="prose prose-slate dark:prose-invert max-w-none"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                overflowWrap: 'break-word',
              }}
            >
              {liveJsx}
            </article>
          ) : articleHtml !== '' ? (
            <article
              key={`static-${previewRefreshNonce}`}
              ref={previewContentRef}
              className="prose prose-slate dark:prose-invert max-w-none"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                overflowWrap: 'break-word',
              }}
              dangerouslySetInnerHTML={{ __html: articleHtml }}
            />
          ) : (
            <article
              className="prose prose-slate dark:prose-invert max-w-none"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                overflowWrap: 'break-word',
              }}
            >
              {isNotNil(loadError) ? (
                <div className="flex min-h-[400px] items-center justify-center px-4 py-16">
                  <Empty className="max-w-sm border-0 bg-transparent">
                    <EmptyIcon className="text-error-foreground">
                      <AlertTriangle />
                    </EmptyIcon>
                    <EmptyHeader>
                      <EmptyTitle>文章加载失败</EmptyTitle>
                      <EmptyDescription>{loadError}</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </div>
              ) : (
                <Outlet />
              )}
            </article>
          )}
          </XRayLayoutLayer>
        </div>
      </div>
    </div>
  );
}

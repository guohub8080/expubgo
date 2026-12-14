/** @jsxImportSource react */
/**
 * 图片弹出模拟（页面级组件，挂 ArticleViewer 根）：开启后点击预览区内真 <img> → 全屏查看器
 * （模拟微信阅读端行为，任意文章可用）。svg 背景图不是 img 标签，天然不触发——与微信一致。
 *
 * 状态与监听都在本组件（页面级恒挂载）：此前整套挂在 ActionPanel 里，右栏面板关闭即卸载，
 * 模拟静默失效——面板只是设置的显示层，预览行为与它无关（站长定的结构与状态解耦原则）。
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Slider } from '@shadcn/components/ui/slider.tsx';
import { useArticleViewerStore } from '../../store/useArticleViewerStore';
import { IMG_POP_SIM_OPEN_EVENT } from './events';

export function ImgPopSim() {
  const { isImgPopSim, previewContentRef } = useArticleViewerStore();
  // 图片弹出模拟：当前弹出的图片 src（null=关闭）
  const [imgPopSrc, setImgPopSrc] = useState<string | null>(null);
  // 查看器底色与缩放模式
  const [imgPopBg, setImgPopBg] = useState<'black-trans' | 'white-trans' | 'black' | 'white' | 'gray'>('black-trans');
  const [imgPopFit, setImgPopFit] = useState<'full' | 'fit'>('fit');
  // 图片缩放（百分比，50–300；经 CSS zoom 实现，放大后图片区可滚动平移）
  const [imgPopZoom, setImgPopZoom] = useState(100);

  // 点击预览区内真 <img> → 打开查看器；监听挂 document 存活于刷新重挂载
  useEffect(() => {
    if (!isImgPopSim) return;
    const onClick = (e: MouseEvent) => {
      const root = previewContentRef.current;
      if (!root) return;
      const el = e.target as Element | null;
      if (!el || !root.contains(el)) return;
      const img = el.closest('img');
      if (!img || !root.contains(img)) return;
      e.preventDefault();
      const src = img.getAttribute('src');
      if (src) {
        // 每次打开都回到合适大小 + 100%，不带上一次的缩放
        setImgPopZoom(100);
        setImgPopSrc(src);
      }
    };
    const onExternalOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ src?: string }>).detail;
      if (detail?.src) {
        setImgPopZoom(100);
        setImgPopSrc(detail.src);
      }
    };
    document.addEventListener('click', onClick);
    window.addEventListener(IMG_POP_SIM_OPEN_EVENT, onExternalOpen);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener(IMG_POP_SIM_OPEN_EVENT, onExternalOpen);
    };
  }, [isImgPopSim, previewContentRef]);

  // Esc 关闭查看器
  useEffect(() => {
    if (!imgPopSrc) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setImgPopSrc(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [imgPopSrc]);

  if (!isImgPopSim) return null;

  return (
    <>
      {/* 图片弹出模拟查看器（仿微信：全屏、图片居中、点击/Esc 关闭）——经 Portal 挂 body 防外层 transform 劫持。
          底部工具条：底色（黑半透/白半透/纯黑/纯白/中性灰）× 大小（100%/缩放合适）× 缩放滑块（50–300%，放大后图片区可滚动平移），检验图片在不同底上的观感 */}
      {imgPopSrc && createPortal(
        <div
          onClick={() => setImgPopSrc(null)}
          className={`fixed inset-0 z-[10000] flex flex-col cursor-zoom-out transition-colors ${
            imgPopBg === 'black-trans' ? 'bg-black/90' :
            imgPopBg === 'white-trans' ? 'bg-white/90' :
            imgPopBg === 'black' ? 'bg-black' :
            imgPopBg === 'white' ? 'bg-white' : 'bg-neutral-500'
          }`}
          role="dialog"
          aria-label="图片查看器（点击关闭）"
        >
          {/* 图片区:flex-1 吃掉工具条以外的高度——100% 模式在此区内撑满,先扣 bar 再满;
              四周留 16px 呼吸边,不顶着全屏边沿。overflow-auto 配合 CSS zoom：
              放大超过容器后出滚动条，可平移看细节 */}
          <div className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-auto">
            <img
              src={imgPopSrc}
              alt=""
              className={`select-none transition-all ${
                imgPopFit === 'full'
                  ? 'w-full h-full object-contain'
                  : 'max-h-full max-w-full object-contain'
              }`}
              style={{ zoom: imgPopZoom / 100 }}
              draggable={false}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
          {/* 关闭钮：右上角悬浮，不依赖点背景 / Esc（触屏场景也要能关） */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setImgPopSrc(null);
            }}
            aria-label="关闭图片"
            className="absolute right-4 top-4 z-10 flex size-9 items-center justify-center rounded-full bg-black/50 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/70"
          >
            <X className="size-5" />
          </button>
          {/* 底部工具条:流内占位(原 absolute 悬浮会压住图片底部),底色（文字钮）+ 大小（点击不冒泡关闭）——统一文字按钮，选中态高亮反色 */}
          <div
            className="mb-6 self-center flex items-center gap-1 rounded-full bg-black/70 px-3 py-1.5 backdrop-blur-sm"
            onClick={(e) => e.stopPropagation()}
          >
            {([
              ['black-trans', '黑半透'],
              ['white-trans', '白半透'],
              ['black', '纯黑'],
              ['white', '纯白'],
              ['gray', '中性灰'],
            ] as const).map(([key, name]) => (
              <button
                key={key}
                type="button"
                onClick={() => setImgPopBg(key)}
                className={`rounded-full px-2.5 py-2 text-xs leading-none transition-colors ${
                  imgPopBg === key ? 'bg-white text-black font-medium' : 'text-white/80 hover:bg-white/15'
                }`}
              >
                {name}
              </button>
            ))}
            <div className="h-5 w-px bg-white/25 mx-1" />
            {([['full', '100%'], ['fit', '合适大小']] as const).map(([key, name]) => (
              <button
                key={key}
                type="button"
                onClick={() => setImgPopFit(key)}
                className={`rounded-full px-2.5 py-2 text-xs leading-none transition-colors ${
                  imgPopFit === key ? 'bg-white text-black font-medium' : 'text-white/80 hover:bg-white/15'
                }`}
              >
                {name}
              </button>
            ))}
            {/* 缩放滑块：50–300%，点百分数回 100% */}
            <div className="h-5 w-px bg-white/25 mx-1" />
            <div className="flex items-center gap-2 px-1">
              <span className="text-xs leading-none text-white/80 select-none">缩放</span>
              <Slider
                value={[imgPopZoom]}
                onValueChange={(value: number[]) => setImgPopZoom(value[0])}
                min={50}
                max={300}
                step={10}
                className="w-28"
                aria-label="图片缩放"
              />
              <button
                type="button"
                onClick={() => setImgPopZoom(100)}
                title="重置为 100%"
                className="w-11 text-right text-xs leading-none tabular-nums text-white/80 transition-colors hover:text-white"
              >
                {imgPopZoom}%
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

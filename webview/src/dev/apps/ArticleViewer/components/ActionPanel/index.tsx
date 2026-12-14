/** @jsxImportSource react */
import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router';
import { Copy, FileCode, Check, RefreshCw, RotateCcw, Pause, Play, Type, Text, Scan, Shapes, HelpCircle, Loader2, Crop, Image as ImageIcon, Images } from 'lucide-react';
import { Button } from '@shadcn/components/ui/button.tsx';
import { ButtonGroup, ButtonGroupItem, ButtonTable, ButtonTableRow } from '@shadcn/components/ui/button-group.tsx';
import { Slider } from '@shadcn/components/ui/slider.tsx';
import { Label } from '@shadcn/components/ui/label.tsx';
import { Switch } from '@shadcn/components/ui/switch.tsx';
import { Input } from '@shadcn/components/ui/input.tsx';
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@shadcn/components/ui/dialog.tsx';
import { HexColorPicker } from 'react-colorful';
import toast from 'react-hot-toast';
import { isNotNil, isNil } from 'es-toolkit/predicate';
import { defaultTo } from 'es-toolkit/compat';
import { cn } from '@shadcn/lib/utils.ts';
import { svgClockRef, useArticleViewerStore, ARTICLE_VIEWER_LAYOUT } from '@apps/ArticleViewer/store/useArticleViewerStore';
import { getArticleByView } from '@dev/articles/articlesLoader';
import { useXrayEntries } from '@guohub8080/expub-tool/xray';
import { sendExPubInject, type I_WechatCover } from '@guohub8080/expub-tool/protocol';
import { setXrayPanelHost } from '../XRayLayoutLayer';
import {
  ExPubPluginInstallDialog,
  ExPubPluginSendButtonRow,
} from './ExPubPluginControls';
import {
  notifyNonWechatBodyImages,
  useExPubPluginProbe,
} from './exPubPluginUtils';
import PanelTabBar from './PanelTabBar';
import PanelCard from './PanelCard';
import SectionHead from './SectionHead';
import { CoverCropEditor } from '@dev/components/wechatCoverCrop/CoverCropEditor';
import { CoverConfigDialog, CoverConfigDialogFooter, CoverSourceRow } from '@dev/components/wechatCoverCrop/CoverConfigDialog';
import { coverPreviewStyle, type CoverCropTuple, type CoverRatioKey } from '@dev/components/wechatCoverCrop/cropModel';
import { NumberField, NumberFieldGroup, NumberFieldDecrement, NumberFieldIncrement, NumberFieldInput } from '@shadcn/components/ui/number-field.tsx';

/**
 * 右栏：操作功能组件
 * 专业的 UI/UX 设计，遵循现代设计原则
 */

/** 帮助弹窗里的键盘键帽样式 */
const KBD = 'rounded border border-border bg-muted px-1 py-px font-mono text-[10px] text-muted-foreground';

// 判断颜色是否为浅色（用于决定使用黑色还是白色圆点）
const isLightColor = (color: string): boolean => {
  // 处理 rgb() 格式
  const rgbMatch = color.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (rgbMatch) {
    const [, r, g, b] = rgbMatch;
    const brightness = (parseInt(r) * 299 + parseInt(g) * 587 + parseInt(b) * 114) / 1000;
    return brightness > 128;
  }

  // 处理 hex 格式
  const hexMatch = color.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (hexMatch) {
    const [, r, g, b] = hexMatch;
    const brightness = (parseInt(r, 16) * 299 + parseInt(g, 16) * 587 + parseInt(b, 16) * 114) / 1000;
    return brightness > 128;
  }

  // 默认返回 false（使用白色圆点）
  return false;
};

// 预设画布颜色
const CANVAS_PRESET_COLORS = [
  { value: 'transparent', label: '透明', display: '#ffffff' },
  { value: '#ffffff', label: '白色', display: '#ffffff' },
  { value: '#f8fafc', label: '浅灰', display: '#f8fafc' },
  { value: '#e2e8f0', label: '灰色', display: '#e2e8f0' },
  { value: '#94a3b8', label: '中灰', display: '#94a3b8' },
  { value: '#475569', label: '深灰', display: '#475569' },
  { value: '#1e293b', label: '暗灰', display: '#1e293b' },
  { value: '#000000', label: '黑色', display: '#000000' },
  { value: '#ef4444', label: '红色', display: '#ef4444' },
  { value: '#22c55e', label: '绿色', display: '#22c55e' },
  { value: '#3b82f6', label: '蓝色', display: '#3b82f6' },
] as const;

/** SectionHead 徽章取值：透明显示「无」，其余颜色大写 */
const colorBadgeValue = (color: string) => (color.toLowerCase() === 'transparent' ? '—' : color.toUpperCase());

// 预设边框颜色
const BORDER_PRESET_COLORS = [
  { value: 'transparent', label: '透明', display: '#ffffff' },
  { value: '#ffffff', label: '白色', display: '#ffffff' },
  { value: '#000000', label: '黑色', display: '#000000' },
  { value: '#ef4444', label: '红色', display: '#ef4444' },
  { value: '#3b82f6', label: '蓝色', display: '#3b82f6' },
] as const;


/** 微信图床地址校验：只认 mmbiz.qpic.cn 域名，协议可省略（http/https/无协议皆可） */
function isWechatImgUrl(u: string): boolean {
  return isNotNil(tryWechatImgUrl(u));
}

/** 归一为浏览器可用的绝对地址（无协议补 https:、协议相对补 https:）；非微信图床返回 null */
function tryWechatImgUrl(u: string): string | null {
  const raw = u.trim();
  if (raw === '') return null;
  const withScheme = raw.startsWith('//')
    ? `https:${raw}`
    : /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    return new URL(withScheme).hostname === 'mmbiz.qpic.cn' ? new URL(withScheme).toString() : null;
  } catch {
    return null;
  }
}

/** 消费用途的微信图地址（img src / 背景图 / 复制导出）：已通过校验时把协议补全 */
function normalizeWechatImgUrl(u: string): string {
  return defaultTo(tryWechatImgUrl(u), u);
}






/** XRay 颜色区块（位置框/选中）：SectionHead 折叠 + 预设色板 + 自定义取色 */
const XRAY_COLOR_PRESETS = [
  { value: '#1976D2', label: '蓝' },
  { value: '#7C3AED', label: '紫' },
  { value: '#DC2626', label: '红' },
  { value: '#059669', label: '绿' },
  { value: '#D97706', label: '橙' },
  { value: '#DB2777', label: '粉' },
  { value: '#111827', label: '黑' },
  { value: '#F59E0B', label: '黄' },
] as const;

function XRayColorSection({ title, isCollapsed, onToggle, color, onChange, opacity, onOpacityChange }: { title: string; isCollapsed: boolean; onToggle: () => void; color: string; onChange: (c: string) => void; opacity?: number; onOpacityChange?: (v: number) => void }) {
  const isPreset = XRAY_COLOR_PRESETS.some(c => c.value === color);
  return (
    <div className="space-y-4">
      <SectionHead title={title} value={color.toUpperCase()} isCollapsed={isCollapsed} onToggle={onToggle} />
      {isCollapsed !== true && (
        <div className="grid grid-cols-9 gap-1.5">
          {XRAY_COLOR_PRESETS.map(c => (
            <button
              key={c.value}
              type="button"
              onClick={() => onChange(c.value)}
              title={c.label}
              className={`relative aspect-square w-full cursor-pointer rounded-md transition-all duration-200 hover:scale-105
                after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                ${color.toUpperCase() === c.value ? 'after:opacity-100' : 'after:opacity-0'}`}
              style={{ backgroundColor: c.value }}
            />
          ))}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                title="自定义颜色"
                className={`relative aspect-square w-full cursor-pointer overflow-visible rounded-md border-2 border-dashed transition-all duration-200 hover:scale-105
                  after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                  after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                  ${!isPreset ? 'after:opacity-100 border-primary/60' : 'after:opacity-0 border-muted-foreground/40 hover:border-primary/60'}`}
                style={{ backgroundColor: isPreset ? 'transparent' : color }}
              >
                {isPreset ? (
                  <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5 p-1">
                    <div className="rounded-sm" style={{ backgroundColor: '#ef4444' }} />
                    <div className="rounded-sm" style={{ backgroundColor: '#22c55e' }} />
                    <div className="rounded-sm" style={{ backgroundColor: '#3b82f6' }} />
                    <div className="rounded-sm" style={{ backgroundColor: '#f59e0b' }} />
                  </div>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="size-2 rounded-full" style={{ backgroundColor: isLightColor(color) ? '#000000' : '#ffffff' }} />
                  </div>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-6" align="center" sideOffset={10}>
              <div className="flex flex-col items-center space-y-3">
                <HexColorPicker color={color} onChange={c => onChange(c.toUpperCase())} style={{ width: '240px', height: '180px' }} />
                <div className="flex items-center gap-2" style={{ width: '240px' }}>
                  <div className="h-10 w-10 rounded border-2 border-border flex-shrink-0" style={{ backgroundColor: color }} />
                  <Input
                    type="text"
                    value={color.toUpperCase()}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value.toUpperCase())}
                    className="text-sm flex-1"
                    style={{ fontFamily: 'var(--expub-code-font-family)' }}
                    placeholder="#1976D2"
                  />
                </div>
              </div>
            </PopoverContent>
          </Popover>
          {isNotNil(opacity) && isNotNil(onOpacityChange) && (
            <div className="col-span-9 flex items-center gap-3 pt-1">
              <span className="shrink-0 text-xs text-muted-foreground select-none">不透明度</span>
              <Slider
                value={[opacity]}
                onValueChange={(v: number[]) => onOpacityChange(v[0])}
                min={0}
                max={100}
                step={5}
                className="flex-1"
              />
              <span className="w-9 shrink-0 text-right text-xs text-muted-foreground" style={{ fontFamily: 'var(--expub-code-font-family)' }}>{opacity}%</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export interface I_ActionPanelArticleOverride {
  id: string;
  /** 跨开发服/跨源的唯一重置键（如 endpointId::entryId），避免不同开发服同名条目切换时残留旧封面 */
  scopeKey?: string;
  title: string;
  subtitle?: string;
  cover?: I_WechatCover;
}

export interface I_ActionPanelProps {
  /** 是否由外部模式（如微信高级开发）托管当前文章数据 */
  isExternalArticle?: boolean;
  /** 外部模式传入的当前文章元数据与封面 */
  articleOverride?: I_ActionPanelArticleOverride | null;
  /** 桌面端 Tauri 下是否仍渲染「发送至ExPubPlugin插件」按钮并置灰禁用 */
  isShowDisabledPluginOnDesktop?: boolean;
}

export default function ActionPanel(props: I_ActionPanelProps = {}) {
  const {
    previewWidth,
    setPreviewWidth,
    previewMaxAvailableWidth,
    previewPadding,
    setPreviewPadding,
    previewBorderColor,
    setPreviewBorderColor,
    previewBackgroundColor,
    setPreviewBackgroundColor,
    previewContentRef,
    setMobileActionPanel,
    isSvgMouseBridge,
    setIsSvgMouseBridge,
    isSvgTimeFreeze,
    isSvgXRay,
    isImgPopSim,
    setIsSvgTimeFreeze,
    setIsImgPopSim,
    setIsSvgXRay,
    xrayLive,
    panelSectionCollapsed,
    actionPanelTab,
    setActionPanelTab,
    togglePanelSection,
    xrayFrameColor,
    setXrayFrameColor,
    xraySelectedColor,
    setXraySelectedColor,
    xrayFillColor,
    setXrayFillColor,
    xrayFillOpacity,
    setXrayFillOpacity,
    refreshPreview,
    setPreviewScrollRestore,
    isRememberScroll,
    setIsRememberScroll,
    setRememberedScrollPos
  } = useArticleViewerStore();

  // 当前文章：外部模式（如微信高级开发）优先使用传入的 articleOverride；否则按路由 /wechat/:publisher/:id 查登记项
  const location = useLocation();
  const publisherId = defaultTo(location.pathname.split('/')[2], '');
  const articleId = defaultTo(location.pathname.split('/')[3], '');
  const routeArticle = articleId ? getArticleByView(publisherId, articleId) : void 0;
  const article = props.isExternalArticle === true
    ? (isNotNil(props.articleOverride) ? props.articleOverride : void 0)
    : routeArticle;

  // XRay 通道订阅：文章没有 useXRay 绑定时，XRay 区只剩空状态红字提示
  //（三个颜色折叠区跟随隐藏——没有可调对象，颜色配置无意义）
  const xrayEntries = useXrayEntries()
  const isHasXrayEntries = xrayEntries.length > 0

  // SVG 交互：鼠标事件桥已上移到 ArticleViewer 页面级（index.tsx）——面板开关会卸载本组件，
  // 桥挂在这里会跟着消失（右栏关着时触摸模拟静默失效，2026-12-06 实测踩坑）。

  // SVG 冻结时间（点击后第 X 秒）——冻结/续播的执行体在页面级时钟（svgClockRef），这里只是它的旋钮
  const [freezeSec, setFreezeSec] = useState(30);

  // 判断是否在移动端抽屉中（< 1024px 且抽屉打开）
  const [isMobileDrawer, setIsMobileDrawer] = useState(false);
  useEffect(() => {
    const checkMobile = () => {
      setIsMobileDrawer(window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobileDrawer(window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // 复制成功状态
  const [isCopyRichTextSuccess, setIsCopyRichTextSuccess] = useState(false);
  const [isCopyTitleSuccess, setIsCopyTitleSuccess] = useState(false);
  const [isCopySubtitleSuccess, setIsCopySubtitleSuccess] = useState(false);
  const [isCopyCoverSuccess, setIsCopyCoverSuccess] = useState(false);
  const [isCopyHTMLSuccess, setIsCopyHTMLSuccess] = useState(false);
  // 复制中状态:两个复制按钮互斥（双击会发两次剪贴板写入）
  const [copying, setCopying] = useState<'rich' | 'html' | null>(null);
  // 发送至 expub-wechat-plugin 中状态
  const [isSendToExPubWeChatPlugin, setIsSendToExPubWeChatPlugin] = useState(false);
  // 封面图折叠区（占位，功能待实现）——默认折叠只留区块头
  const [isCoverCollapsed, setIsCoverCollapsed] = useState(true);
  // 封面图设置弹窗与图片地址：域名必须是微信图床（mmbiz.qpic.cn，不限协议），
  // 校验通过后预览才生效；裁剪点位 = 微信官方归一化模型（picCrop_235_1 / picCrop_1_1，
  // [x1,y1,x2,y2] 0–1 相对原图），键缺失 = 官方默认居中，可原样直通插件 mp_editor_change_cover
  const [isShowCoverSettings, setIsShowCoverSettings] = useState(false);
  // 初始值来自文章 meta 声明的 cover 属性（同 title/subtitle 的携带方式），会话内可改
  const [coverUrl, setCoverUrl] = useState(() => defaultTo(article?.cover?.url, ''));
  const [coverCrops, setCoverCrops] = useState<Partial<Record<CoverRatioKey, CoverCropTuple>>>(() => defaultTo(article?.cover?.crops, {}));
  // 跨开发服/跨源唯一身份键：避免两个开发服恰好都有同名 entryId 时切换不重播种封面
  const articleIdentityKey = props.isExternalArticle === true
    ? defaultTo(props.articleOverride?.scopeKey, defaultTo(article?.id, ''))
    : `${publisherId}/${defaultTo(article?.id, '')}`;
  // 记录用户是否在面板内主动提交或移除过封面（未手改时自动跟随微信高级开发源码的 cover 热更新）
  const [isCoverEditedInPanel, setIsCoverEditedInPanel] = useState(false);
  const declaredCoverSignature = JSON.stringify({
    url: defaultTo(article?.cover?.url, ''),
    c235: defaultTo(article?.cover?.crops?.picCrop_235_1, null),
    c11: defaultTo(article?.cover?.crops?.picCrop_1_1, null),
  });
  // 切换文章或开发服时无条件重播种并清除手改标记
  useEffect(() => {
    setIsCoverEditedInPanel(false);
    setCoverUrl(defaultTo(article?.cover?.url, ''));
    setCoverCrops(defaultTo(article?.cover?.crops, {}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articleIdentityKey]);
  // 同一篇文章源码 cover 热更新时：若未在面板手改过封面，自动同步最新 cover，不阻塞热开发流
  useEffect(() => {
    if (!isCoverEditedInPanel) {
      setCoverUrl(defaultTo(article?.cover?.url, ''));
      setCoverCrops(defaultTo(article?.cover?.crops, {}));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articleIdentityKey, declaredCoverSignature]);
  const coverBigCrop = coverCrops['picCrop_235_1'];
  const coverSmallCrop = coverCrops['picCrop_1_1'];
  // 弹窗草稿：打开时从正式值播种，点「确认」才提交，取消/直接关闭即丢弃
  const [draftUrl, setDraftUrl] = useState('');
  const [draftCrops, setDraftCrops] = useState<Partial<Record<CoverRatioKey, CoverCropTuple>>>({});
  const draftBigCrop = draftCrops['picCrop_235_1'];
  const draftSmallCrop = draftCrops['picCrop_1_1'];
  /** 打开封面配置弹窗：草稿从正式值播种（确认才提交，取消/关闭即丢弃）——按钮与两个预览容器共用 */
  const openCoverSettings = () => {
    setDraftUrl(coverUrl);
    setDraftCrops({ ...coverCrops });
    setIsShowCoverSettings(true);
  };
  // 图片验证反馈：地址变更即转「验证中」，编辑器图加载回执后落到 ok（带原图尺寸）/error
  const [coverImgStatus, setCoverImgStatus] = useState<{ state: 'idle' | 'loading' | 'ok' | 'error'; w?: number; h?: number }>({ state: 'idle' });
  const isCoverUrlValid = isWechatImgUrl(coverUrl);
  const isDraftUrlValid = isWechatImgUrl(draftUrl);
  const isDraftUrlInvalid = draftUrl !== '' && !isDraftUrlValid;
  // 折叠区预览图加载失败标记（coverUrl 变更即重置）——失败时用占位图标，不显示裂图
  const [isCoverPreviewImgError, setIsCoverPreviewImgError] = useState(false);
  useEffect(() => { setIsCoverPreviewImgError(false); }, [coverUrl]);
  // 发送前封面提示（非阻塞）：未配置封面 / 配置与文章声明不一致（或文章未声明）→ toast 提醒，流程照常
  const isCoverMissing = !isCoverUrlValid;
  // 从本文图片选择：展开时扫描预览容器正文，微信图床图可选，非微信图床（本地/外链）
  // 置灰说明——封面必须已上传微信图床（本地与网络文章都画在同一个预览容器里）
  const [isShowArticleImages, setIsShowArticleImages] = useState(false);
  const [articleCoverImages, setArticleCoverImages] = useState<{ usable: string[]; blocked: string[] } | null>(null);
  const toggleArticleImages = async () => {
    const isNext = !isShowArticleImages;
    setIsShowArticleImages(isNext);
    if (!isNext) return;
    setArticleCoverImages(null);
    const raws = new Set<string>();
    const scope: ParentNode | null = previewContentRef.current;
    if (isNotNil(scope)) {
      scope.querySelectorAll('img, image').forEach(el => {
        const v = defaultTo(el.getAttribute('src'), defaultTo(el.getAttribute('href'), el.getAttribute('xlink:href')));
        if (isNotNil(v) && v !== '') raws.add(v);
      });
      scope.querySelectorAll<HTMLElement>('[style*="background"]').forEach(el => {
        const m = /url\(["']?([^"')]+)["']?\)/.exec(defaultTo(el.getAttribute('style'), ''));
        if (isNotNil(m) && isNotNil(m[1])) raws.add(m[1]);
      });
    }
    const usable: string[] = [];
    const blocked: string[] = [];
    raws.forEach(raw => {
      const u = tryWechatImgUrl(raw);
      if (isNotNil(u)) usable.push(u);
      else blocked.push(raw);
    });
    setArticleCoverImages({ usable, blocked });
  };
  const isCoverMatchesArticle = (() => {
    if (isCoverMissing) return true;
    const declared = article?.cover;
    if (isNil(declared) || declared.url === '') return false;
    if (tryWechatImgUrl(declared.url) !== tryWechatImgUrl(coverUrl)) return false;
    const isCropSame = (key: CoverRatioKey) => {
      const a = coverCrops[key];
      const b = declared.crops?.[key];
      if (isNil(a) && isNil(b)) return true;
      if (isNil(a) || isNil(b)) return false;
      return a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
    };
    return isCropSame('picCrop_235_1') && isCropSame('picCrop_1_1');
  })();

  // 若用户把面板里调好的封面贴回源码保存（此时面板值与新声明重新一致），自动解除手改态以便后续继续跟随热更新
  useEffect(() => {
    const isDeclaredEmpty = isNil(article?.cover) || article.cover.url === '';
    if (isCoverEditedInPanel && isCoverMatchesArticle && (!isCoverMissing || isDeclaredEmpty)) {
      setIsCoverEditedInPanel(false);
    }
  }, [article?.cover, isCoverEditedInPanel, isCoverMatchesArticle, isCoverMissing]);

  const {
    pluginProbe,
    isShowPluginInstallDialog,
    setIsShowPluginInstallDialog,
    reprobe: reprobeExPubPlugin,
  } = useExPubPluginProbe();

  /** 发送至插件：正文 HTML 与「复制富文本」同源（预览容器的 innerHTML）；
   *  封面有效时随载荷携带——键名即 mp_editor_change_cover 的 picCrop 参数，插件侧原样消费 */
  const sendToPlugin = async () => {
    if (pluginProbe !== 'ready' || isSendToExPubWeChatPlugin) return;
    setIsSendToExPubWeChatPlugin(true);
    try {
      const html = previewContentRef.current?.innerHTML;
      if (!html) {
        toast.error('未取得正文 HTML（预览未就绪？）');
        return;
      }
      // 协议注入（v4）：载荷只带可序列化数据，消息名/reqId 配对由 tool 统一处理
      const ack = await sendExPubInject({
        payload: {
          title: defaultTo(article?.title, ''),
          subtitle: defaultTo(article?.subtitle, ''),
          ...(isCoverUrlValid && {
            cover: {
              oriImgUrl: coverUrl,
              ...(isNotNil(coverBigCrop) && { picCrop_235_1: [...coverBigCrop] }),
              ...(isNotNil(coverSmallCrop) && { picCrop_1_1: [...coverSmallCrop] }),
            },
          }),
          html,
          articleId: defaultTo(article?.id, ''),
          timestamp: Date.now(),
        },
      });
      if (isNil(ack)) {
        toast.error('插件未响应：请确认扩展已启用');
      } else if (!ack.isOk) {
        toast.error(`插件接收失败：${defaultTo(ack.error, '未知错误')}`);
      } else {
        toast.success('已发送至插件');
      }
    } catch (error) {
      console.error('发送至插件失败:', error);
      toast.error(`发送失败：${(error as Error).message}`);
    } finally {
      setIsSendToExPubWeChatPlugin(false);
    }
  };

  // 复制富文本到剪贴板
  const handleCopyRichText = async () => {
    if (copying) return;
    setCopying('rich');
    try {
      const sourceEl: HTMLElement | null = previewContentRef.current;
      if (!sourceEl) {
        return;
      }

      // 预览 DOM 即文章对象画出来的原样——复制零过滤（预览页纯度原则：唯一合法变换 = 无变换）
      const htmlContent = sourceEl.innerHTML;
      const blob = new Blob([htmlContent], { type: 'text/html' });
      const plainText = sourceEl.textContent || '';

      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': blob,
          'text/plain': new Blob([plainText], { type: 'text/plain' })
        })
      ]);

      setIsCopyRichTextSuccess(true);
      setTimeout(() => setIsCopyRichTextSuccess(false), 1000);
    } catch (error) {
      console.error('复制失败:', error);
    } finally {
      setCopying(null);
    }
  };

  // 复制HTML文字到剪贴板
  const handleCopyHTML = async () => {
    if (copying) return;
    setCopying('html');
    try {
      const rawHtml = previewContentRef.current?.innerHTML;
      if (!rawHtml) {
        return;
      }

      const htmlContent = rawHtml
        .replace(/\s+/g, ' ')
        .replace(/>\s+</g, '><')
        .replace(/\s+\/>/g, '/>')
        .trim();

      await navigator.clipboard.writeText(htmlContent);

      setIsCopyHTMLSuccess(true);
      setTimeout(() => setIsCopyHTMLSuccess(false), 1000);
    } catch (error) {
      console.error('复制失败:', error);
    } finally {
      setCopying(null);
    }
  };

  return (<>

    <div className="min-h-0 flex flex-col select-none">
    {/* // 最外层的p-0不允许做任何修改 */}
    {/* <div className="h-full flex flex-col pt-0 pr-1 overflow-y-auto"> */}
      {/* 整个 ActionPanel 作为一张完整的卡片， pt-0不允许修改 */}
      {/* <Card className="bg-card pt-0 rounded-lg"> */}
        {/* Header = Tab 栏（预览配置 / 文章配置）：形态与视觉集中在 PanelTabBar.tsx，单独演化不动面板主体。
            Tab 栏骑在下方卡片之上——卡片不封顶（无 head），Tab 即自定义 head */}
        <PanelTabBar
          activeTab={actionPanelTab}
          onTabChange={setActionPanelTab}
          isMobileDrawer={isMobileDrawer}
          onClose={() => setMobileActionPanel(false)}
        />

        {/* 无 head 卡片（PanelCard 独立分叉，勿动共享 Card）：顶部无圆角，顶边线即 Tab 基线；
            移动端抽屉 Sheet 已有底色，卡片退化为无 chrome 容器 */}
        <PanelCard className={isMobileDrawer ? 'rounded-none border-0 bg-transparent' : undefined}>
        {/* 内容区域。滚动条按需出现（auto）：两个 Tab 内容一长一短，内容短的 Tab 不留轨道。
            经典滚动条环境下两个 Tab 的内容宽度因此相差一个滚动条宽，但两段内容整块替换，不存在同屏对比 */}
        <div className="flex-1 min-h-0 overflow-y-auto pt-4 pb-0">
          <div className="space-y-3">
          {/* 预览设置区域（Tab=preview 渲染：尺寸/颜色调节 + 图片弹出模拟）。
              space-y-3：区块间隔 12px，与区块自带 pb-3 对称——分隔线居中在上下两块内容之间 */}
          <section className="space-y-3">
            {actionPanelTab === 'preview' && (<>
            {/* 内容宽度控制  border-b px-5 pb-2 不允许修改*/}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead title="内容宽度" value={previewWidth} isCollapsed={panelSectionCollapsed.width !== false} onToggle={() => togglePanelSection('width')} />
                {panelSectionCollapsed.width === false && (<>
                  <Slider
                    value={[previewWidth]}
                    onValueChange={(value: number[]) => setPreviewWidth(value[0])}
                    min={ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}
                    max={previewMaxAvailableWidth}
                    step={10}
                    className="w-full"
                  />
                  <div className="flex items-center justify-between text-xs text-muted-foreground" style={{ fontFamily: 'var(--expub-code-font-family)' }}>
                    <span>{ARTICLE_VIEWER_LAYOUT.PREVIEW_MIN_WIDTH}</span>
                    <span>{previewMaxAvailableWidth}</span>
                  </div>
                </>)}
              </div>

              {/* 内边距控制 border-b px-5 pb-2 不允许修改 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead title="内边距" value={previewPadding} isCollapsed={panelSectionCollapsed.padding !== false} onToggle={() => togglePanelSection('padding')} />
                {panelSectionCollapsed.padding === false && (<>
                  <Slider
                    value={[previewPadding]}
                    onValueChange={(value: number[]) => setPreviewPadding(value[0])}
                    min={0}
                    max={100}
                    step={5}
                    className="w-full"
                  />
                  <div className="flex items-center justify-between text-xs text-muted-foreground" style={{ fontFamily: 'var(--expub-code-font-family)' }}>
                    <span>0</span>
                    <span>100</span>
                  </div>
                </>)}
              </div>

              {/* 画布颜色（展开态 pb-4：色板收尾多 4px 呼吸，折叠回标准 12px 档） */}
              <div className={cn('space-y-4 border-b px-5', panelSectionCollapsed.canvas === false ? 'pb-4' : 'pb-3')}>
                <SectionHead title="画布颜色" value={colorBadgeValue(previewBackgroundColor)} isCollapsed={panelSectionCollapsed.canvas !== false} onToggle={() => togglePanelSection('canvas')} />

                {/* 预设颜色选项（折叠时隐藏） */}
                {panelSectionCollapsed.canvas === false && (
                <div className="grid grid-cols-6 gap-2">
                  {CANVAS_PRESET_COLORS.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => setPreviewBackgroundColor(color.value)}
                      className={`relative aspect-square w-full rounded-md border-2 transition-all duration-200 hover:scale-105 cursor-pointer
                        after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                        after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                        ${previewBackgroundColor === color.value ? 'after:opacity-100' : 'after:opacity-0'}`}
                      style={{
                        backgroundColor: color.display,
                        borderColor: 'rgb(226, 232, 240)',
                      }}
                      title={color.label}
                    >
                      {/* 透明背景的棋盘格 */}
                      {color.value === 'transparent' && (
                        <div
                          className="absolute inset-0 rounded-sm"
                          style={{
                            backgroundImage: `
                              linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
                              linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)
                            `,
                            backgroundSize: '16px 16px',
                            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                          }}
                        />
                      )}
                    </button>
                  ))}

                  {/* 自定义颜色取色器 - 简洁设计 */}
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className={`relative aspect-square w-full rounded-md border-2 border-dashed transition-all duration-200 hover:scale-105 cursor-pointer overflow-hidden
                          after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                          after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                          ${!CANVAS_PRESET_COLORS.some(c => c.value === previewBackgroundColor) ? 'after:opacity-100 border-primary/60' : 'after:opacity-0 border-muted-foreground/40 hover:border-primary/60'}`}
                        style={{
                          backgroundColor: !CANVAS_PRESET_COLORS.some(c => c.value === previewBackgroundColor)
                            ? previewBackgroundColor
                            : 'transparent',
                        }}
                        title="自定义颜色"
                      >
                        {/* 如果未选自定义颜色，显示4色块网格 */}
                        {CANVAS_PRESET_COLORS.some(c => c.value === previewBackgroundColor) && (
                          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 p-1.5 gap-1">
                            <div className="rounded-sm" style={{ backgroundColor: '#ef4444' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#22c55e' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#3b82f6' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#f59e0b' }} />
                          </div>
                        )}

                        {/* 如果已选自定义颜色，显示圆圈图标 */}
                        {!CANVAS_PRESET_COLORS.some(c => c.value === previewBackgroundColor) && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div
                              className="w-2 h-2 rounded-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
                              style={{
                                backgroundColor: isLightColor(previewBackgroundColor) ? '#000000' : '#ffffff'
                              }}
                            />
                          </div>
                        )}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-6" align="center" sideOffset={10}>
                      <div className="flex flex-col items-center space-y-3">
                        {/* react-colorful 颜色选择器 - 居中 */}
                        <HexColorPicker
                          color={previewBackgroundColor === 'transparent' ? '#ffffff' : previewBackgroundColor}
                          onChange={(color) => setPreviewBackgroundColor(color.toUpperCase())}
                          style={{ width: '240px', height: '180px' }}
                        />
                        {/* 颜色值输入框 - 与选择器同宽对齐 */}
                        <div className="flex items-center gap-2" style={{ width: '240px' }}>
                          <div
                            className="w-10 h-10 rounded border-2 border-border flex-shrink-0"
                            style={{ backgroundColor: previewBackgroundColor }}
                          />
                          <Input
                            type="text"
                            value={previewBackgroundColor.toUpperCase()}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPreviewBackgroundColor(e.target.value.toUpperCase())}
                            className="font-mono text-sm flex-1"
                            placeholder="#FFFFFF"
                          />
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                )}
              </div>

              {/* 边框颜色（展开态 pb-4：色板收尾多 4px 呼吸，折叠回标准 12px 档） */}
              <div className={cn('space-y-4 border-b px-5', panelSectionCollapsed.border === false ? 'pb-4' : 'pb-3')}>
                <SectionHead title="边框颜色" value={colorBadgeValue(previewBorderColor)} isCollapsed={panelSectionCollapsed.border !== false} onToggle={() => togglePanelSection('border')} />

                {/* 预设颜色选项（折叠时隐藏） */}
                {panelSectionCollapsed.border === false && (
                <div className="grid grid-cols-6 gap-2">
                  {BORDER_PRESET_COLORS.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => setPreviewBorderColor(color.value)}
                      className={`relative aspect-square w-full rounded-md border-2 transition-all duration-200 hover:scale-105 cursor-pointer
                        after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                        after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                        ${previewBorderColor === color.value ? 'after:opacity-100' : 'after:opacity-0'}`}
                      style={{
                        backgroundColor: color.display,
                        borderColor: 'rgb(226, 232, 240)',
                      }}
                      title={color.label}
                    >
                      {/* 透明背景的棋盘格 */}
                      {color.value === 'transparent' && (
                        <div
                          className="absolute inset-0 rounded-sm"
                          style={{
                            backgroundImage: `
                              linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
                              linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
                              linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)
                            `,
                            backgroundSize: '16px 16px',
                            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                          }}
                        />
                      )}
                    </button>
                  ))}

                  {/* 自定义颜色取色器 */}
                  <Popover>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className={`relative aspect-square w-full rounded-md border-2 border-dashed transition-all duration-200 hover:scale-105 cursor-pointer overflow-hidden
                          after:content-[''] after:absolute after:bottom-[-6px] after:left-1/2 after:-translate-x-1/2
                          after:w-3/4 after:h-1 after:bg-primary after:rounded-full after:transition-opacity after:duration-200
                          ${!BORDER_PRESET_COLORS.some(c => c.value === previewBorderColor) ? 'after:opacity-100 border-primary/60' : 'after:opacity-0 border-muted-foreground/40 hover:border-primary/60'}`}
                        style={{
                          backgroundColor: !BORDER_PRESET_COLORS.some(c => c.value === previewBorderColor)
                            ? previewBorderColor
                            : 'transparent',
                        }}
                        title="自定义颜色"
                      >
                        {/* 如果未选自定义颜色，显示4色块网格 */}
                        {BORDER_PRESET_COLORS.some(c => c.value === previewBorderColor) && (
                          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 p-1.5 gap-1">
                            <div className="rounded-sm" style={{ backgroundColor: '#ef4444' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#22c55e' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#3b82f6' }} />
                            <div className="rounded-sm" style={{ backgroundColor: '#f59e0b' }} />
                          </div>
                        )}

                        {/* 如果已选自定义颜色，显示圆圈图标 */}
                        {!BORDER_PRESET_COLORS.some(c => c.value === previewBorderColor) && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div
                              className="w-2 h-2 rounded-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
                              style={{
                                backgroundColor: isLightColor(previewBorderColor) ? '#000000' : '#ffffff'
                              }}
                            />
                          </div>
                        )}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-6" align="center" sideOffset={10}>
                      <div className="flex flex-col items-center space-y-3">
                        {/* react-colorful 颜色选择器 - 居中 */}
                        <HexColorPicker
                          color={previewBorderColor === 'transparent' ? '#ffffff' : previewBorderColor}
                          onChange={(color) => setPreviewBorderColor(color.toUpperCase())}
                          style={{ width: '240px', height: '180px' }}
                        />
                        {/* 颜色值输入框 - 与选择器同宽对齐 */}
                        <div className="flex items-center gap-2" style={{ width: '240px' }}>
                          <div
                            className="w-10 h-10 rounded border-2 border-border flex-shrink-0"
                            style={{ backgroundColor: previewBorderColor }}
                          />
                          <Input
                            type="text"
                            value={previewBorderColor.toUpperCase()}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPreviewBorderColor(e.target.value.toUpperCase())}
                            className="font-mono text-sm flex-1"
                            placeholder="#FFFFFF"
                          />
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                )}
              </div>
            </>)}
            {/* Tab=article 渲染：封面图 + SVG 专属配置 + XRay 透视拖拽 */}
            {actionPanelTab === 'article' && (<>
              {/* 封面图：文章封面配置区（微信归一化裁剪模型），默认折叠只留区块头 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead
                  title="封面图"
                  value={
                    isCoverMissing
                      ? (isNotNil(article?.cover) && article?.cover?.url !== '') ? '原文有封面' : '未设置'
                      : isCoverMatchesArticle ? '已设置'
                        : (isNil(article?.cover) || article?.cover?.url === '') ? '未保存' : '留意修改'
                  }
                  valueClassName={
                    // 未设置但原文有封面 / 有改动未保存 = 橙色提醒；已设置/已一致 = 默认蓝
                    (isCoverMissing && isNotNil(article?.cover) && article?.cover?.url !== '') || (!isCoverMissing && !isCoverMatchesArticle)
                      ? 'bg-orange-500 text-white hover:bg-orange-500'
                      : undefined
                  }
                  isCollapsed={isCoverCollapsed}
                  onToggle={() => setIsCoverCollapsed(v => !v)}
                />
                {isCoverCollapsed !== true && (
                  <div className="space-y-3">
                    {/* 预览行：2.35:1 与 1:1 两档同排等高——宽按 2.35:1 分配则高度天然相等，随面板宽自适应。
                        点击任一预览即打开配置弹窗（与「配置封面图」按钮同路） */}
                    <div className="flex gap-3">
                      <div
                        className="flex-[2.35_1_0%] cursor-pointer overflow-hidden rounded-md border bg-muted/40"
                        style={{ aspectRatio: '2.35 / 1' }}
                        onClick={openCoverSettings}
                      >
                        {isCoverUrlValid ? (
                          isNotNil(coverBigCrop) ? (
                            <div className="h-full w-full" style={coverPreviewStyle(coverUrl, coverBigCrop)} />
                          ) : isCoverPreviewImgError ? (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <ImageIcon className="size-5 opacity-60" />
                            </div>
                          ) : <img src={coverUrl} alt="封面预览" className="h-full w-full object-cover" onError={() => setIsCoverPreviewImgError(true)} />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted-foreground">
                            <ImageIcon className="size-5 opacity-50" />
                            <span className="text-xs">未设置封面</span>
                          </div>
                        )}
                      </div>
                      <div
                        className="flex-1 cursor-pointer overflow-hidden rounded-md border bg-muted/40"
                        style={{ aspectRatio: '1 / 1' }}
                        onClick={openCoverSettings}
                      >
                        {isCoverUrlValid ? (
                          isNotNil(coverSmallCrop) ? (
                            <div className="h-full w-full" style={coverPreviewStyle(coverUrl, coverSmallCrop)} />
                          ) : isCoverPreviewImgError ? (
                            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                              <ImageIcon className="size-5 opacity-60" />
                            </div>
                          ) : <img src={coverUrl} alt="封面 1:1 预览" className="h-full w-full object-cover" onError={() => setIsCoverPreviewImgError(true)} />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                            <ImageIcon className="size-4 opacity-50" />
                          </div>
                        )}
                      </div>
                    </div>
                    {/* 按钮行：连体横排，高度对齐全局面板按钮档 */}
                    <ButtonGroup>
                      <ButtonGroupItem
                        className="h-9"
                        onClick={openCoverSettings}
                      >
                        <Crop className="size-4" />
                        配置封面图
                      </ButtonGroupItem>
                      <ButtonGroupItem
                        className="h-9"
                        disabled={!isCoverUrlValid}
                        onClick={async () => {
                          if (!isCoverUrlValid) return;
                          const crops: Partial<Record<CoverRatioKey, CoverCropTuple>> = {};
                          if (isNotNil(coverBigCrop)) crops['picCrop_235_1'] = coverBigCrop;
                          if (isNotNil(coverSmallCrop)) crops['picCrop_1_1'] = coverSmallCrop;
                          try {
                            await navigator.clipboard.writeText(JSON.stringify(
                              Object.keys(crops).length > 0 ? { oriImgUrl: coverUrl, crops } : { oriImgUrl: coverUrl },
                              null, 2,
                            ));
                            setIsCopyCoverSuccess(true);
                            setTimeout(() => setIsCopyCoverSuccess(false), 1000);
                          } catch (error) {
                            console.error('复制失败:', error);
                          }
                        }}
                      >
                        {isCopyCoverSuccess
                          ? <><Check className="size-4" />已复制</>
                          : <><Copy className="size-4" />复制封面信息</>}
                      </ButtonGroupItem>
                    </ButtonGroup>
                  </div>
                )}
              </div>
              {/* SVG 功能区：所有文章常驻（任意文章都可能含 SVG） */}
              <div className="space-y-4 border-b px-5 pb-3">
                <SectionHead
                  title="SVG 专属配置"
                  icon={<Shapes className="size-4 text-primary" />}
                  value={`${(isSvgMouseBridge ? 1 : 0) + (isSvgTimeFreeze ? 1 : 0)}/2`}
                  isCollapsed={panelSectionCollapsed.svg !== false}
                  onToggle={() => togglePanelSection('svg')}
                />
                {panelSectionCollapsed.svg === false && (<>
                {/* 鼠标事件桥：微信里交互走 touch 事件，桌面鼠标点不动；桥接后可在桌面预览触发 */}
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="svg-mouse-bridge" className="text-xs text-muted-foreground cursor-pointer">
                    {isSvgMouseBridge ? '已开启移动端点击模拟' : '移动端触摸模拟关闭'}
                    <span className="block text-[11px] text-muted-foreground/70">
                      {isSvgMouseBridge ? '点击事件为 touch 触发' : '点击事件作为 click 触发'}
                    </span>
                  </Label>
                  <Switch
                    id="svg-mouse-bridge"
                    checked={isSvgMouseBridge}
                    onCheckedChange={(v) => setIsSvgMouseBridge(v)}
                  />
                </div>
                {/* 冻结时间开关：开后才显示定格检查控件 */}
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="svg-time-freeze" className="text-xs text-muted-foreground cursor-pointer">
                    {isSvgTimeFreeze ? '已开启冻结时间检查' : '未开启冻结时间功能'}
                    <span className="block text-[11px] text-muted-foreground/70">
                      {isSvgTimeFreeze ? '可定格在点击后第 X 秒检查画面' : '作品将正常播放'}
                    </span>
                  </Label>
                  <Switch
                    id="svg-time-freeze"
                    checked={isSvgTimeFreeze}
                    onCheckedChange={(v) => setIsSvgTimeFreeze(v)}
                  />
                </div>
                {isSvgTimeFreeze && (
                <div className="flex items-center gap-2">
                  {/* shadcn 风格 NumberField（Base UI 原语封装） */}
                  <NumberField
                    value={freezeSec}
                    onValueChange={(val) => setFreezeSec(Math.max(0, Number(defaultTo(val, 0))))}
                    min={0}
                    step={0.5}
                    className="w-20"
                  >
                    <NumberFieldGroup>
                      <NumberFieldInput aria-label="冻结秒数" />
                      <NumberFieldIncrement />
                      <NumberFieldDecrement />
                    </NumberFieldGroup>
                  </NumberField>
                  <span className="text-sm text-muted-foreground shrink-0">秒</span>
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      const applied = defaultTo(svgClockRef.current?.freeze({ sec: freezeSec }), 0);
                      toast.success(applied > 0 ? `已冻结 ${applied} 条 SVG 时间线` : '文中无 SVG 时间线');
                    }}
                  >
                    <Pause className="size-4" />
                    冻结
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => {
                      svgClockRef.current?.unfreeze();
                    }}
                    aria-label="继续播放"
                  >
                    <Play className="size-4" />
                  </Button>
                </div>
                )}
                </>)}
              </div>
              {/* XRay 透视拖拽（归「文章配置」Tab，与 SVG 专属配置平级）：head 右侧即开关；
                  开启后其操作面板（列表/精调/还原/复制）经 Portal 注入下方占位 div，随本栏滚动。
                  pb-3 与其他区块同款：底距 12px，分隔线居中在上下内容之间。所有文章常驻 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium flex items-center gap-1.5">
                    <Scan className="size-4 text-primary" />
                    XRay 透视模式
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <Dialog>
                      <DialogTrigger asChild>
                        <button
                          type="button"
                          aria-label="XRay 透视模式使用说明"
                          title="这是什么功能？"
                          className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                        >
                          <HelpCircle className="size-4" />
                        </button>
                      </DialogTrigger>
                      <DialogContent className="max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>XRay 透视模式</DialogTitle>
                          <DialogDescription>
                            在预览区给文章里的 SVG 元素套上可拖拽的虚线框，点选、拖动、数值精调完成排版。所有编辑只作用于预览，不写回任何文件：调完点「复制全部调整信息」，把 JSON 贴回文章源码，再跑 pnpm gen:articles。
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 text-sm">
                          <div>
                            <div className="mb-1.5 text-xs font-semibold text-muted-foreground">文章接入（useXRay）</div>
                            <ul className="space-y-1.5 leading-relaxed">
                              <li>
                                在文章渲染体组件内调用 <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{'const { xrayProperties, ref } = useXRay(数据条目)'}</code>——数据条目传引用（字面量先提成常量，保证单一数据源）。
                              </li>
                              <li>
                                把 <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">xrayProperties</code> 展开写进目标元素的 style，<code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">ref</code> 挂到同一元素（g/rect/image/text…）——该元素即被登记为可调图层。
                              </li>
                              <li>
                                开启本模式后，中栏临时改挂这篇文章的 JSX 源（仅开发环境）：画布上出现该元素的虚线框，面板出现它的图层与属性。
                              </li>
                              <li>
                                网络文章、以及本地没有 JSX 源的文章，开启后中栏仍是静态成品，调不了参——XRay 区会标明中栏当前是哪一种。
                              </li>
                            </ul>
                          </div>
                          <div className="border-t pt-3">
                            <div className="mb-2 text-xs font-semibold text-muted-foreground">操作方式</div>
                            <div className="space-y-2.5">
                              {([
                                {
                                  tag: '画布',
                                  lines: [
                                    <>开启后预览区出现虚线框（右上角名称徽章），点框选中、按住拖动；<kbd className={KBD}>方向键</kbd> ±1、<kbd className={KBD}>Shift</kbd> + <kbd className={KBD}>方向键</kbd> ±10 微调。</>,
                                  ],
                                },
                                {
                                  tag: '面板',
                                  lines: [
                                    <>下拉或 <kbd className={KBD}>‹</kbd> <kbd className={KBD}>›</kbd> 步进选择元素，自动滚动定位到画面。</>,
                                    <>X / Y / Scale / Rotation 数值精调；锁定后该项不再响应拖拽。</>,
                                    <>缩放不动点与旋转支点可分别指定：九宫格锚点，或输入元素本地坐标（viewBox 单位）自定义，默认 center。</>,
                                    <>缓动曲线卡直接调 <kbd className={KBD}>x1/y1/x2/y2</kbd> 四数（曲线编辑器导出的两个中间控制点），面板只做数值输入与曲线预览。</>,
                                  ],
                                },
                                {
                                  tag: '数据',
                                  lines: [
                                    <>「还原」回到当前项开启时坐标，「全部」全量还原。</>,
                                    <>「复制全部调整信息」导出各项调整后的数值 JSON（按 key 对账），贴回文章源码的数据条目，再跑 <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">pnpm gen:articles</code> 生成新的文章对象。要复制文章成品，先关闭本模式（中栏回到静态成品）。</>,
                                  ],
                                },
                              ] as const).map(g => (
                                <div key={g.tag} className="flex gap-2.5">
                                  <span className="mt-px h-fit shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground select-none">{g.tag}</span>
                                  <ul className="min-w-0 flex-1 space-y-1 leading-relaxed">
                                    {g.lines.map((line, i) => <li key={i}>{line}</li>)}
                                  </ul>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                        <DialogFooter>
                          <DialogClose asChild>
                            <Button variant="outline">知道了</Button>
                          </DialogClose>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    <Switch
                      id="svg-xray"
                      aria-label="XRay 透视模式开关"
                      checked={isSvgXRay}
                      onCheckedChange={(v) => setIsSvgXRay(v)}
                    />
                  </div>
                </div>
                {/* 中栏来源（透视开启时显示）：源码活渲染才调得了参；静态成品 = 这篇文章没有
                    可加载的 JSX 源。来源状态由 PreviewArea 写入 store */}
                {isSvgXRay && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {xrayLive.state === 'live' && (props.isExternalArticle === true
                      ? '中栏：开发服务器活组件直挂（纯前端内存预览，不修改源码）。调完点下方「复制全部调整信息」贴回源码即可'
                      : '中栏：源码活渲染。调完点下方「复制全部调整信息」贴回源码，再跑 pnpm gen:articles')}
                    {xrayLive.state === 'loading' && '正在加载文章源码…'}
                    {xrayLive.state === 'static' && (xrayLive.message === ''
                      ? '中栏：静态 HTML 内容（无 useXRay 活组件绑定，调不了参）'
                      : `源码加载失败：${xrayLive.message}`)}
                  </p>
                )}
                {/* 位置框 / 选中颜色（XRay 区最前，可折叠同预览选项风格；仅影响 dev 框线，不进产物）。
                    空状态（无绑定元素）整体隐藏——只剩注入面板的红字提示 */}
                {isHasXrayEntries && (<>
                <XRayColorSection
                  title="位置框颜色"
                  isCollapsed={panelSectionCollapsed.xrayFrame !== false}
                  onToggle={() => togglePanelSection('xrayFrame')}
                  color={xrayFrameColor}
                  onChange={setXrayFrameColor}
                />
                <XRayColorSection
                  title="选中边框颜色"
                  isCollapsed={panelSectionCollapsed.xraySel !== false}
                  onToggle={() => togglePanelSection('xraySel')}
                  color={xraySelectedColor}
                  onChange={setXraySelectedColor}
                />
                <XRayColorSection
                  title="选中内容颜色"
                  isCollapsed={panelSectionCollapsed.xrayFill !== false}
                  onToggle={() => togglePanelSection('xrayFill')}
                  color={xrayFillColor}
                  onChange={setXrayFillColor}
                  opacity={xrayFillOpacity}
                  onOpacityChange={setXrayFillOpacity}
                />
                </>)}
                {/* XRay 面板宿主：XRayLayoutLayer Portal 的注入目标（setXrayPanelHost 响应式
                    写入，挂载/卸载即时换向；宿主不在时面板不渲染，不兜底挂 body——那会撑高
                    文档、让页面滚动条开关）。挂载条件=透视开启：
                    active 时 Portal 总有内容（空状态提示或操作面板）；关闭时 Portal
                    不渲染，留 0 高占位只会白吃 space-y 的 16px 间距。
                    -mt-1：注入内容与上方间距收 16→12px，与线下 pb-3 对称 */}
                {isSvgXRay && (<div ref={setXrayPanelHost} className="-mt-1" />)}
              </div>
            </>)}
            {/* Tab=preview 第二段：图片弹出模拟（预览行为模拟，任意文章可用） */}
            {actionPanelTab === 'preview' && (<>
              {/* 图片弹出模拟（任意文章可用）：模拟微信「点 <img> 弹查看器」行为
                  （svg 背景图天然不弹），用于本地验证防误弹/强弹出策略 */}
              <div className="space-y-4 border-b px-5 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="svg-img-pop-sim" className="text-xs text-muted-foreground cursor-pointer">
                    {isImgPopSim ? '已开启图片弹出模拟' : '未开启图片弹出功能'}
                    <span className="block text-[11px] text-muted-foreground/70">
                      {isImgPopSim ? '点击图片将模拟微信弹出' : '点击图片将不模拟微信弹出'}
                    </span>
                  </Label>
                  <Switch
                    id="svg-img-pop-sim"
                    checked={isImgPopSim}
                    onCheckedChange={(v) => setIsImgPopSim(v)}
                  />
                </div>
                {/* 记住浏览位置：开启时滚动持续写入持久化存储，刷新后自动跳回（钳到当时最底）；关闭即清位 */}
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="remember-scroll" className="text-xs text-muted-foreground cursor-pointer">
                    {isRememberScroll ? '已开启浏览位置记忆' : '未开启浏览位置记忆'}
                    <span className="block text-[11px] text-muted-foreground/70">
                      {isRememberScroll ? '刷新后自动回到当前阅读处' : '刷新后回到页面顶部'}
                    </span>
                  </Label>
                  <Switch
                    id="remember-scroll"
                    checked={isRememberScroll}
                    onCheckedChange={(v) => {
                      setIsRememberScroll(v); // 开关本体必须先写，否则写位 atom 的守卫直接 return
                      if (!v) setRememberedScrollPos(0); // 关闭即清掉已存滚动位
                      else setRememberedScrollPos(document.documentElement.scrollHeight - window.innerHeight);
                    }}
                  />
                </div>
              </div>
            </>)}

            </section>

            {/* 功能按钮区——ButtonTable 表格化：行间横线、格间竖线；占满面板宽度贴底。
                （-mt-3 只抵消外层 space-y-3 的 12px 间隔贴上——按钮表上缘的细线=上一区块
                自带的 border-b，负 margin 多吃 12px 会把线骑盖掉；表自身不画 border-b——
                贴底后由 Card 外框自带的底边框收尾，天然跟随圆角，宽窄屏一致） */}
            <section className="p-0 -mt-3">
              <ButtonTable className="rounded-none border-0 border-b lg:border-b-0">
              {/* 第一行：刷新预览 + 刷新页面 */}
              <ButtonTableRow>
                <ButtonGroupItem
                  className="h-11"
                  onClick={() => {
                    // nonce+1 令文章容器按 React key 正规重挂载：全新 DOM，SVG/SMIL/HTML 状态全部归零。
                    // 先存当前阅读位(PreviewArea 等内容长回后跳回)——重挂载瞬间高度塌陷会把滚动钳到顶;
                    // 原 scrollIntoView 顶到预览区头就是丢位置的元凶,撤掉
                    setPreviewScrollRestore(window.scrollY);
                    refreshPreview();
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span className="text-sm font-medium">刷新预览</span>
                </ButtonGroupItem>
                <ButtonGroupItem
                  className="h-11"
                  onClick={() => window.location.reload()}
                >
                  <RefreshCw className="h-4 w-4" />
                  <span className="text-sm font-medium">刷新页面</span>
                </ButtonGroupItem>
              </ButtonTableRow>

              {/* 第二行：发送至插件（位于复制标题上方）。Web 五态探测发送，桌面端按需置灰 */}
              <ExPubPluginSendButtonRow
                probeState={pluginProbe}
                isSending={isSendToExPubWeChatPlugin}
                isShowDisabledOnDesktop={props.isShowDisabledPluginOnDesktop}
                onOpenInstallDialog={() => setIsShowPluginInstallDialog(true)}
                onSendClick={() => {
                  if (isCoverMissing) {
                    toast('未配置封面图：本次发送不携带封面，微信端需手动设置', { icon: '⚠️' });
                  } else if (!isCoverMatchesArticle) {
                    toast('封面为面板内前端调整（与文章声明不一致，刷新即失），已按当前配置携带', { icon: '⚠️' });
                  }
                  if (isNotNil(previewContentRef.current)) {
                    notifyNonWechatBodyImages({ source: previewContentRef.current });
                  }
                  void sendToPlugin();
                }}
              />

              {/* 第三行：复制标题 + 复制副标题 */}
              <ButtonTableRow>
                {/* 复制标题：粘贴到微信编辑器的文章标题栏 */}
                <ButtonGroupItem
                  className="h-11"
                  onClick={async () => {
                      if (!article?.title) return;
                      try {
                        await navigator.clipboard.writeText(article.title);
                        setIsCopyTitleSuccess(true);
                        setTimeout(() => setIsCopyTitleSuccess(false), 1000);
                      } catch (error) {
                        console.error('复制失败:', error);
                      }
                    }}
                  >
                    {isCopyTitleSuccess ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span className="text-sm font-medium">已复制</span>
                      </>
                    ) : (
                      <>
                        <Type className="h-4 w-4" />
                        <span className="text-sm font-medium">复制标题</span>
                      </>
                    )}
                  </ButtonGroupItem>

                {/* 复制副标题：粘贴到微信编辑器的摘要栏（文章 meta.subtitle，缺副标题时禁用） */}
                <ButtonGroupItem
                  className="h-11"
                  disabled={!article?.subtitle}
                  onClick={async () => {
                      if (!article?.subtitle) return;
                      try {
                        await navigator.clipboard.writeText(article.subtitle);
                        setIsCopySubtitleSuccess(true);
                        setTimeout(() => setIsCopySubtitleSuccess(false), 1000);
                      } catch (error) {
                        console.error('复制失败:', error);
                      }
                    }}
                  >
                    {isCopySubtitleSuccess ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span className="text-sm font-medium">已复制</span>
                      </>
                    ) : (
                      <>
                        <Text className="h-4 w-4" />
                        <span className="text-sm font-medium">复制副标题</span>
                      </>
                    )}
                </ButtonGroupItem>
              </ButtonTableRow>

              {/* 第三行：复制富文本 + 复制HTML源码——竖排大格：icon 在上、文字在下可换行 */}
              <ButtonTableRow>
                <ButtonGroupItem
                  className="h-[68px] flex-col gap-1 px-2 whitespace-normal"
                  onClick={handleCopyRichText}
                  disabled={isNotNil(copying)}
                >
                  {copying === 'rich' ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-sm font-medium">复制中…</span>
                    </>
                  ) : isCopyRichTextSuccess ? (
                    <>
                      <Check className="h-5 w-5" />
                      <span className="text-sm font-medium">复制成功</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-5 w-5" />
                      <span className="text-sm font-medium">复制富文本</span>
                    </>
                  )}
                </ButtonGroupItem>

                <ButtonGroupItem
                  className="h-[68px] flex-col gap-1 px-2 whitespace-normal"
                  onClick={handleCopyHTML}
                  disabled={isNotNil(copying)}
                >
                  {copying === 'html' ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="text-sm font-medium">复制中…</span>
                    </>
                  ) : isCopyHTMLSuccess ? (
                    <>
                      <Check className="h-5 w-5" />
                      <span className="text-sm font-medium">复制成功</span>
                    </>
                  ) : (
                    <>
                      <FileCode className="h-5 w-5" />
                      <span className="text-sm font-medium">复制HTML源码</span>
                    </>
                  )}
                </ButtonGroupItem>
              </ButtonTableRow>
              </ButtonTable>
            </section>

            {/* 插件安装说明——探测未通过时点击按钮弹出 */}
            <ExPubPluginInstallDialog
              isOpen={isShowPluginInstallDialog}
              probeState={pluginProbe}
              onOpenChange={setIsShowPluginInstallDialog}
              onReprobe={reprobeExPubPlugin}
            />

            {/* 封面图设置弹窗——图片地址 + 双比例归一化裁剪（picCrop 官方模型）；弹窗的壳子与草稿箱共用一份 */}
              <CoverConfigDialog isOpen={isShowCoverSettings} onOpenChange={setIsShowCoverSettings}>
                  {/* 地址行（addonBefore 形态，同 XRay 检查器）：左 muted 标签块 + 无边框输入 + 右侧验证状态 */}
                  <CoverSourceRow label="图片地址" status={coverImgStatus} isInvalid={isDraftUrlInvalid} invalidText="仅支持 mmbiz.qpic.cn">
                    <input
                      id="cover-image-url"
                      value={draftUrl}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        setDraftUrl(e.target.value);
                        setDraftCrops({}); // 换图 = 旧坐标对新图失效，回落官方默认居中
                        setCoverImgStatus({ state: isWechatImgUrl(e.target.value) ? 'loading' : 'idle' });
                      }}
                      placeholder="https://mmbiz.qpic.cn/mmbiz_png/…"
                      aria-invalid={isDraftUrlInvalid}
                      className="h-full min-w-0 flex-1 border-0 bg-transparent pl-2.5 pr-2 font-mono text-xs outline-none"
                    />
                  </CoverSourceRow>
                  {/* 从本文图片选择：正文里的微信图床图一键填入；非微信图床图置灰展示并说明 */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => void toggleArticleImages()}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Images className="size-3.5" />
                      {isShowArticleImages ? '收起本文图片' : '从本文图片选择'}
                    </button>
                    {isShowArticleImages && (isNil(articleCoverImages) ? (
                      <p className="text-xs text-muted-foreground">正在扫描本文图片…</p>
                    ) : articleCoverImages.usable.length === 0 && articleCoverImages.blocked.length === 0 ? (
                      <p className="text-xs text-muted-foreground">本文中没有找到图片。</p>
                    ) : (
                      <div className="space-y-2">
                        {articleCoverImages.usable.length > 0 && (
                          <div className="columns-3 gap-2 lg:columns-6">
                            {articleCoverImages.usable.map(u => (
                              <button
                                key={u}
                                type="button"
                                title={u}
                                onClick={() => {
                                  setDraftUrl(u);
                                  setDraftCrops({}); // 换图 = 旧坐标作废
                                  setCoverImgStatus({ state: 'loading' });
                                  setIsShowArticleImages(false);
                                }}
                                className="mb-2 block w-full cursor-pointer break-inside-avoid overflow-hidden rounded-md border transition-shadow hover:ring-2 hover:ring-primary"
                              >
                                <img src={u} alt="本文图片" draggable={false} className="h-auto max-h-60 w-full object-contain" />
                              </button>
                            ))}
                          </div>
                        )}
                        {articleCoverImages.blocked.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] leading-relaxed text-muted-foreground">
                              另有 {articleCoverImages.blocked.length} 张非微信图床图片（本地/外链）不能用作封面——封面必须是已上传到微信图床（mmbiz.qpic.cn）的图片，请先在公众号素材库上传。
                            </p>
                            <div className="columns-3 gap-2 lg:columns-6">
                              {articleCoverImages.blocked.map(u => (
                                <div key={u} title="非微信图床图片，不能用作封面" className="mb-2 w-full break-inside-avoid overflow-hidden rounded-md border opacity-40 grayscale">
                                  <img src={u} alt="不可用图片" draggable={false} className="h-auto max-h-60 w-full object-contain" />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {/* 裁剪（通用规范）：两个窗格都是 2.35:1 的图片框，图整个摆在框里不动；
                      左窗格叠 2.35:1 的选择框、右窗格叠 1:1 的选择框，框上八个点——拖框平移、拖点改大小，
                      动的是框不是图；框外压暗。四格坐标可手改，确认后联动预览。
                      两格等宽（都是 2.35:1 的框，等宽才等大、图在两格里的比例才一样） */}
                  <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
                    <div className="min-w-0">
                      <CoverCropEditor
                        label="文章封面"
                        description="900 × 383"
                        aspect={2.35}
                        url={isDraftUrlValid ? normalizeWechatImgUrl(draftUrl) : ''}
                        crop={defaultTo(draftBigCrop, null)}
                        onChange={(c) => setDraftCrops(prev => ({ ...prev, 'picCrop_235_1': c }))}
                        onImgStatus={(isOk, w, h) => setCoverImgStatus(isOk ? { state: 'ok', w, h } : { state: 'error' })}
                      />
                    </div>
                    <div className="min-w-0">
                      <CoverCropEditor
                        label="分享卡片与列表"
                        description="383 × 383"
                        aspect={1}
                        url={isDraftUrlValid ? normalizeWechatImgUrl(draftUrl) : ''}
                        crop={defaultTo(draftSmallCrop, null)}
                        onChange={(c) => setDraftCrops(prev => ({ ...prev, 'picCrop_1_1': c }))}
                        onImgStatus={(isOk, w, h) => setCoverImgStatus(isOk ? { state: 'ok', w, h } : { state: 'error' })}
                      />
                    </div>
                  </div>
                  {/* 会话式确认/取消：草稿仅在确认时提交到正式值；左下「移除封面」清空草稿与正式值 */}
                  <CoverConfigDialogFooter
                    onRemove={() => {
                      setIsCoverEditedInPanel(true);
                      setCoverUrl('');
                      setCoverCrops({});
                      setDraftUrl('');
                      setDraftCrops({});
                      setIsShowCoverSettings(false); // 移除即关闭弹窗（预览区随之回落未设置态）
                    }}
                    onCancel={() => setIsShowCoverSettings(false)}
                    onConfirm={() => {
                      setIsCoverEditedInPanel(true);
                      // 提交时归一为带协议的绝对地址（无协议输入自动补 https:）
                      setCoverUrl(isDraftUrlValid ? normalizeWechatImgUrl(draftUrl) : draftUrl);
                      setCoverCrops(draftCrops);
                      setIsShowCoverSettings(false);
                    }}
                  />
              </CoverConfigDialog>
          </div>
          </div>
        </PanelCard>
    </div>
 </> );
}

import React, { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from '@shadcn/components/ui/card.tsx';
import { Button } from '@shadcn/components/ui/button.tsx';
import { Badge } from '@shadcn/components/ui/badge.tsx';
import { cn } from '@shadcn/lib/utils.ts';
import { FontSelect } from '@dev/components/settings/FontSelect';
import { Slider } from '@shadcn/components/ui/slider.tsx';
import { Switch } from '@shadcn/components/ui/switch.tsx';
import useGlobalSettings from '@dev/store/useGlobalSettings';
import {
  useExPubSettings,
  type ExPubBackgroundPresetType,
  type ExPubBookSettings,
  type ExPubBookSettingsKey,
  type WebfontSettings,
  type WebfontSettingsKey,
} from '@guohub8080/expub-suitekit'
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { isNil, isNotNil } from 'es-toolkit/predicate';
import { isEmpty } from 'es-toolkit/compat';
import { ArrowLeft } from 'lucide-react';
import NetworkSourcesSettings from './components/NetworkSourcesSettings';
import SideListSettings from './components/SideListSettings';

/**
 * 设置页面组件
 * 包含主题设置、中文字体、英文字体和代码字体设置
 */
const Settings: React.FC = () => {
  const navigate = useNavigate();

  // 从 useGlobalSettings 获取所有设置
  const {
    lastVisitedUrl,
  } = useGlobalSettings()
  // 套件设置统一收口：一个 hook 读全部、分线写、单线重置
  const { values: suite, set, reset, fields } = useExPubSettings();
  const book = suite.book;
  const navbar = suite.navbar;
  const fonts = suite.webfont;
  const theme = suite.theme;
  const appearance = suite;  // background 平铺在 values 根上
  const setBookSetting = <K extends ExPubBookSettingsKey>(key: K, value: ExPubBookSettings[K]) =>
    set({ section: 'book', value: { [key]: value } });
  const setFont = <K extends WebfontSettingsKey>(key: K, value: WebfontSettings[K]) =>
    set({ section: 'webfont', value: { [key]: value } });
  const setTheme = (t: string) => set({ section: 'theme', value: t });
  const setMainBackground = (bg: ExPubBackgroundPresetType) => set({ section: 'background', value: bg });
  const resetBookSettings = () => reset('book');
  const resetFontSettings = () => reset('webfont');

  // 返回上次浏览的页面
  const handleBackToLastVisited = () => {
    if (!isEmpty(lastVisitedUrl) && isNotNil(lastVisitedUrl)) {
      navigate(lastVisitedUrl);
    }
  };

  // 深链引导：#network-sources 锚点滚动到「网页连接」分区（首页未连接卡片的点击入口）；
  // 一键直连 /settings?source=<源地址> 也滚到这里——自动连接由分区自己处理
  const location = useLocation();
  const [searchParams] = useSearchParams();
  useEffect(() => {
    if (location.hash !== '#network-sources' && isNil(searchParams.get('source'))) return;
    document.getElementById('network-sources')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [location.hash, searchParams]);

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* 返回按钮 - 左上角 */}
      {!isEmpty(lastVisitedUrl) && isNotNil(lastVisitedUrl) && (
        <div className="mb-4">
          <Button
            variant="default"
            size="sm"
            onClick={handleBackToLastVisited}
            className="rounded-full"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="mr-1">返回上次浏览</span>
          </Button>
        </div>
      )}

      {/* 标题区域 - 居中 */}
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-foreground mb-2">网页浏览偏好设置</h1>
        <p className="text-muted-foreground">欢迎来到 ExPubGo，这里是配置中心</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 网页连接（网络内容源）——整行宽度；id 供首页未连接卡片锚点深链 */}
        <Card id="network-sources" className="lg:col-span-2 pb-4 scroll-mt-6">
          <CardHeader>
            <CardTitle className="text-xl">网页连接</CardTitle>
            <CardDescription>
              连接本地或远程内容源，动态接收作者与文章（数据留在源端，不经过本站）
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-0">
            <NetworkSourcesSettings />
          </CardContent>
        </Card>

        {/* 主题配色——独立卡（左）：一行四个 × 两行；色块不带自身边框避免双层描边裁切。
            名单、标签、预览色都来自套件（fields.themePresets），站点不保存主题清单 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">主题配色</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-4 gap-3">
              {fields.themePresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setTheme(preset.id)}
                  className={cn(
                    'group relative h-14 w-full rounded-xl transition-all duration-200 overflow-hidden',
                    theme === preset.id
                      ? 'ring-2 ring-primary ring-offset-2'
                      : 'hover:-translate-y-0.5'
                  )}
                >
                  <div className="absolute inset-0" style={{ backgroundColor: preset.color }} />
                  <span className={cn(
                    'relative z-10 text-xs font-semibold px-2 py-1 rounded-md',
                    preset.isDark ? 'bg-black/30 text-white' : 'bg-white/70 text-gray-800'
                  )}>
                    {preset.label}
                  </span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 背景样式——独立卡（右）：约三行（5 列，「跟随主题」占两格），三行+gap 总高对齐左侧主题配色两行 h-14 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">背景样式</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-5 gap-2">
              {[
                { value: 'theme', label: '跟随主题', preview: 'from-slate-300 via-indigo-200 to-rose-200' },
                { value: 'aurora', label: '极光', preview: 'from-emerald-400 via-cyan-400 to-blue-400' },
                { value: 'gradient-ocean', label: '海洋', preview: 'from-sky-300 via-teal-200 to-emerald-200' },
                { value: 'gradient-forest', label: '森林', preview: 'from-emerald-300 via-lime-200 to-teal-200' },
                { value: 'gradient-dusk', label: '黄昏', preview: 'from-violet-300 via-fuchsia-200 to-rose-200' },
                { value: 'gradient-midnight', label: '午夜', preview: 'from-slate-800 via-indigo-900 to-slate-900' },
                { value: 'gradient-ember', label: '余烬', preview: 'from-red-900 via-orange-900 to-amber-900' },
                { value: 'gradient-nebula', label: '星云', preview: 'from-purple-900 via-fuchsia-900 to-pink-900' },
                { value: 'gradient-abyss', label: '深渊', preview: 'from-slate-950 via-cyan-950 to-slate-900' },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setMainBackground(item.value as ExPubBackgroundPresetType)}
                  className={cn(
                    'group relative h-9 w-full rounded-xl transition-all duration-200 overflow-hidden',
                    appearance.background === item.value
                      ? 'ring-2 ring-primary ring-offset-2'
                      : 'hover:-translate-y-0.5'
                  )}
                >
                  <div className={cn('absolute inset-0 bg-gradient-to-br', item.preview)} />
                  <span className="relative z-10 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/30 text-white">
                    {item.label}
                  </span>
                </button>
              ))}
              {[
                { value: 'solid-forest', label: '墨绿', color: '#064e3b' },
                { value: 'solid-wine', label: '酒红', color: '#4c0519' },
                { value: 'solid-warmWhite', label: '米白', color: '#FAFAF7' },
                { value: 'solid-lightGray', label: '浅灰', color: '#F4F4F5' },
                { value: 'solid-coolBlue', label: '浅蓝', color: '#EDF2F7' },
                { value: 'solid-rose', label: '玫瑰', color: '#FFF1F2' },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setMainBackground(item.value as ExPubBackgroundPresetType)}
                  className={cn(
                    'group relative h-9 w-full rounded-xl transition-all duration-200 overflow-hidden',
                    appearance.background === item.value
                      ? 'ring-2 ring-primary ring-offset-2'
                      : 'hover:-translate-y-0.5'
                  )}
                >
                  <div className="absolute inset-0" style={{ backgroundColor: item.color }} />
                  <span className="relative z-10 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/20 text-white">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 文章列表（SideList 显示开关）——左 */}
        <SideListSettings />

        {/* 导航栏——右：高度滑块 + 收起开关 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">导航栏</CardTitle>
            <CardDescription>
              配置顶部导航栏的高度与收起
            </CardDescription>
            <CardAction>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => reset('navbar')}
              >
                重置
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* 高度 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">导航栏高度</label>
                  <Badge variant="secondary">{navbar.height}px</Badge>
                </div>
                <Slider
                  value={[navbar.height]}
                  onValueChange={(value) => set({ section: 'navbar', value: { height: value[0] } })}
                  min={fields.navbar.height.min}
                  max={fields.navbar.height.max}
                  step={fields.navbar.height.step}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  调整顶部导航栏的高度（40-96px）
                </p>
              </div>

              {/* 收起开关 */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <label className="text-sm font-medium">收起导航栏</label>
                  <p className="text-xs text-muted-foreground">
                    高度收到 0（带过渡动画），刷新后保持；与个别页面不渲染导航是两回事
                  </p>
                </div>
                <Switch
                  checked={navbar.isHidden}
                  onCheckedChange={(isChecked) => set({ section: 'navbar', value: { isHidden: isChecked } })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 书籍设置——右 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">书籍设置</CardTitle>
            <CardDescription>
              配置书籍阅读页面的布局与正文排版参数
            </CardDescription>
            <CardAction>
              <Button
                variant="destructive"
                size="sm"
                onClick={resetBookSettings}
              >
                重置
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* 侧边栏宽度 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">侧边栏宽度</label>
                  <Badge variant="secondary">{book.sideWidth}px</Badge>
                </div>
                <Slider
                  value={[book.sideWidth]}
                  onValueChange={(value) => setBookSetting('sideWidth', value[0])}
                  min={fields.book.sideWidth.min}
                  max={fields.book.sideWidth.max}
                  step={fields.book.sideWidth.step}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  调整书籍目录侧边栏的宽度（200-400px）
                </p>
              </div>

              {/* 内容区宽度 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">内容区宽度</label>
                  <Badge variant="secondary">{book.contentWidth}px</Badge>
                </div>
                <Slider
                  value={[book.contentWidth]}
                  onValueChange={(value) => setBookSetting('contentWidth', value[0])}
                  min={fields.book.contentWidth.min}
                  max={fields.book.contentWidth.max}
                  step={fields.book.contentWidth.step}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  调整书籍内容区域的最大宽度（600-1200px）
                </p>
              </div>

              {/* 内容区内边距 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">内容区内边距</label>
                  <Badge variant="secondary">{book.padding}px</Badge>
                </div>
                <Slider
                  value={[book.padding]}
                  onValueChange={(value) => setBookSetting('padding', value[0])}
                  min={fields.book.padding.min}
                  max={fields.book.padding.max}
                  step={fields.book.padding.step}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  调整内容区域的内边距（10-60px）
                </p>
              </div>

              {/* 统一边距 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">统一边距</label>
                  <Badge variant="secondary">{book.margin}px</Badge>
                </div>
                <Slider
                  value={[book.margin]}
                  onValueChange={(value) => setBookSetting('margin', value[0])}
                  min={fields.book.margin.min}
                  max={fields.book.margin.max}
                  step={fields.book.margin.step}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  调整内容行视口边距与侧栏间距（0-40px）
                </p>
              </div>

              {/* 正文字号（标题与代码块按比例联动） */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">正文字号</label>
                  <Badge variant="secondary">{book.fontSize}px</Badge>
                </div>
                <Slider
                  value={[book.fontSize]}
                  onValueChange={(value) => setBookSetting('fontSize', value[0])}
                  min={fields.book.fontSize.min}
                  max={fields.book.fontSize.max}
                  step={fields.book.fontSize.step}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  文章正文基准字号；各级标题与行内代码按比例缩放（14-22px）
                </p>
              </div>

              {/* 正文行高 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">正文行高</label>
                  <Badge variant="secondary">{book.lineHeight}px</Badge>
                </div>
                <Slider
                  value={[book.lineHeight]}
                  onValueChange={(value) => setBookSetting('lineHeight', value[0])}
                  min={fields.book.lineHeight.min}
                  max={fields.book.lineHeight.max}
                  step={fields.book.lineHeight.step}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  文章正文与列表的行高（22-44px）
                </p>
              </div>

              {/* 段落间距 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">段落间距</label>
                  <Badge variant="secondary">{book.paragraphGap}px</Badge>
                </div>
                <Slider
                  value={[book.paragraphGap]}
                  onValueChange={(value) => setBookSetting('paragraphGap', value[0])}
                  min={fields.book.paragraphGap.min}
                  max={fields.book.paragraphGap.max}
                  step={fields.book.paragraphGap.step}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  控制段落、列表、引用块与代码块之间的竖向间距（8-32px）
                </p>
              </div>

              {/* 标题自动编号开关 */}
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <label className="text-sm font-medium">标题自动编号</label>
                  <p className="text-xs text-muted-foreground">
                    为文章二级至四级标题显示自动编号徽章（1 / 1.1 / 1.1.1）
                  </p>
                </div>
                <Switch
                  aria-label="标题自动编号"
                  checked={book.isHeadingNumbered}
                  onCheckedChange={(isChecked) => setBookSetting('isHeadingNumbered', isChecked)}
                />
              </div>

              {/* 文章皮肤：名单来自套件（fields.bookSkins），一键切换、即时生效、持久化 */}
              <div className="space-y-2">
                <label className="text-sm font-medium">文章皮肤</label>
                <div className="flex flex-wrap gap-2">
                  {fields.bookSkins.map((skin) => (
                    <button
                      key={skin.id}
                      type="button"
                      title={skin.description}
                      aria-pressed={book.skin === skin.id}
                      onClick={() => setBookSetting('skin', skin.id)}
                      className={cn(
                        'rounded-full border px-3 py-1 text-sm transition-colors',
                        book.skin === skin.id
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:bg-accent'
                      )}
                    >
                      {skin.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {fields.bookSkins.find((skin) => skin.id === book.skin)?.description}
                </p>
              </div>

              {/* 代码块高亮主题：独立于站点明暗主题，名单来自套件（fields.codeThemes） */}
              <div className="space-y-2">
                <label className="text-sm font-medium">代码块高亮主题</label>
                <div className="flex flex-wrap gap-2">
                  {fields.codeThemes.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      title={item.description}
                      aria-pressed={book.codeTheme === item.id}
                      onClick={() => setBookSetting('codeTheme', item.id)}
                      className={cn(
                        'rounded-full border px-3 py-1 text-sm transition-colors',
                        book.codeTheme === item.id
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-foreground hover:bg-accent'
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {fields.codeThemes.find((item) => item.id === book.codeTheme)?.description}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 字体设置 - 包含选择和字重 */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-xl">字体设置</CardTitle>
            <CardDescription>
              配置字体和字重参数
            </CardDescription>
            <CardAction>
              <Button
                variant="destructive"
                size="sm"
                onClick={resetFontSettings}
              >
                重置
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="space-y-8">
              {/* 字体选择 - 三列（目录驱动，全族按风格分组） */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* 中文默认字体：仅 CJK 覆盖族 */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">中文默认字体</label>
                  <FontSelect
                    value={fonts.chinese}
                    onChange={(v) => setFont('chinese', v)}
                    placeholder="选择中文默认字体"
                    restrict={['cjk-']}
                    systemValue="system"
                    systemLabel="系统默认字体"
                  />
                </div>

                {/* 英文默认字体：全部拉丁族（排除 CJK 族——CJK 字体在英文槽会截走中文渲染） */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">英文默认字体</label>
                  <FontSelect
                    value={fonts.english}
                    onChange={(v) => setFont('english', v)}
                    placeholder="跟随中文字体"
                    followValue="follow-chinese"
                    followLabel="跟随中文"
                    isExcludeChinese
                  />
                </div>

                {/* 代码字体：等宽优先 + CJK 兜底（代码里的中文注释） */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">代码字体</label>
                  <FontSelect
                    value={fonts.code}
                    onChange={(v) => setFont('code', v)}
                    placeholder="跟随英文字体"
                    followValue="follow-english"
                    followLabel="跟随英文"
                    restrict={['monospace', 'cjk-']}
                    systemValue="system"
                    systemLabel="系统默认等宽字体"
                  />
                </div>
              </div>

              {/* 分隔线 */}
              <div className="border-t border-border" />

              {/* 字重设置 */}
              <div className="space-y-6">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium">字重调整</label>
                  <span className="text-xs text-muted-foreground">调整 Tailwind 字重类的具体数值</span>
                </div>
                <div className="space-y-5">
                  {/* font-light */}
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="min-w-[100px]">font-light</Badge>
                        <Badge variant="secondary">{fonts.light}</Badge>
                      </div>
                      <Slider
                        value={[fonts.light]}
                        onValueChange={(value) => setFont('light', value[0])}
                        min={fields.webfontWeightRange.min}
                        max={fields.webfontWeightRange.max}
                        step={fields.webfontWeightRange.step}
                        className="flex-1"
                      />
                    </div>
                    <p className="text-base font-light sm:pl-[116px]">
                      轻字重预览 Light Weight Preview
                    </p>
                  </div>

                  {/* font-normal */}
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex items-center gap-3">
                        <Badge variant="default" className="min-w-[100px]">font-normal</Badge>
                        <Badge variant="default">{fonts.normal}</Badge>
                      </div>
                      <Slider
                        value={[fonts.normal]}
                        onValueChange={(value) => setFont('normal', value[0])}
                        min={fields.webfontWeightRange.min}
                        max={fields.webfontWeightRange.max}
                        step={fields.webfontWeightRange.step}
                        className="flex-1"
                      />
                    </div>
                    <p className="text-base font-normal sm:pl-[116px]">
                      正常字重预览 Normal Weight Preview（默认）
                    </p>
                  </div>

                  {/* font-medium */}
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="min-w-[100px]">font-medium</Badge>
                        <Badge variant="secondary">{fonts.medium}</Badge>
                      </div>
                      <Slider
                        value={[fonts.medium]}
                        onValueChange={(value) => setFont('medium', value[0])}
                        min={fields.webfontWeightRange.min}
                        max={fields.webfontWeightRange.max}
                        step={fields.webfontWeightRange.step}
                        className="flex-1"
                      />
                    </div>
                    <p className="text-base font-medium sm:pl-[116px]">
                      中等字重预览 Medium Weight Preview
                    </p>
                  </div>

                  {/* font-semibold */}
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="min-w-[100px]">font-semibold</Badge>
                        <Badge variant="secondary">{fonts.semibold}</Badge>
                      </div>
                      <Slider
                        value={[fonts.semibold]}
                        onValueChange={(value) => setFont('semibold', value[0])}
                        min={fields.webfontWeightRange.min}
                        max={fields.webfontWeightRange.max}
                        step={fields.webfontWeightRange.step}
                        className="flex-1"
                      />
                    </div>
                    <p className="text-base font-semibold sm:pl-[116px]">
                      半粗字重预览 Semibold Weight Preview
                    </p>
                  </div>

                  {/* font-bold */}
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="min-w-[100px]">font-bold</Badge>
                        <Badge variant="secondary">{fonts.bold}</Badge>
                      </div>
                      <Slider
                        value={[fonts.bold]}
                        onValueChange={(value) => setFont('bold', value[0])}
                        min={fields.webfontWeightRange.min}
                        max={fields.webfontWeightRange.max}
                        step={fields.webfontWeightRange.step}
                        className="flex-1"
                      />
                    </div>
                    <p className="text-base font-bold sm:pl-[116px]">
                      粗字重预览 Bold Weight Preview
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 字体预览 */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-xl">字体预览</CardTitle>
            <CardDescription>
              查看当前字体配置的实际效果
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="p-5 border rounded-lg bg-muted/50 space-y-5">
              {/* 中文预览 */}
              <div className="space-y-3">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-primary/10 text-primary text-xs font-medium">
                  文字预览
                </span>
                <div className="text-lg leading-relaxed">
                  落霞与孤鹜齐飞，秋水共长天一色。
                </div>
                <div className="text-muted-foreground">
                  A lazy fox jumps over the quick brown dog.
                </div>
                <div className="text-sm text-muted-foreground/70 tracking-wide">
                  {",.!?;:\"\"'()'[]{}{'}{'}} 《》「」【】、。，；：！？…—·@#$%&*+-=/<>"}
                </div>
              </div>

              {/* 代码字体预览 */}
              <div className="space-y-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-700 text-slate-200 text-xs font-medium">
                  代码预览
                </span>
                <div className="p-3 bg-slate-900 text-slate-100 rounded-lg code-font-family text-sm">
                  <div>// 这是代码字体预览</div>
                  <div>function hello() {'{'}</div>
                  <div className='px-4'>    console.log("Hello, World!");</div>
                  <div className='px-4'>  return "代码字体显示效果";</div>
                  <div>{'}'}</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

      </div>
    </div>
  );
};

export default Settings;

import React, { useEffect } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, Check } from 'lucide-react'
import { isEmpty } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  useExPubSafeArea,
  useExPubSettings,
  type ExPubBackgroundPresetType,
  type ExPubBookSettings,
  type ExPubBookSettingsKey,
  type ExPubDisplayMode,
  type ExPubSafeAreaTopReason,
} from '@guohub8080/expub-suitekit'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { PageContainer } from '@shadcn/components/ui/page-shell.tsx'
import { SettingRow, SettingSection } from '@shadcn/components/ui/setting-section.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import useGlobalSettings from '@dev/store/useGlobalSettings'
import NetworkSourcesSettings from './components/NetworkSourcesSettings'
import SideListSettings from './components/SideListSettings'
import { ChineseFontCard, CodeFontCard, EnglishFontCard } from './components/WebfontSlotCards'

const GRADIENT_BACKGROUNDS: ReadonlyArray<{
  value: ExPubBackgroundPresetType
  label: string
  preview: string
}> = [
  { value: 'theme', label: '跟随主题', preview: 'from-slate-300 via-indigo-200 to-rose-200' },
  { value: 'aurora', label: '极光', preview: 'from-emerald-400 via-cyan-400 to-blue-400' },
  { value: 'gradient-ocean', label: '海洋', preview: 'from-sky-300 via-teal-200 to-emerald-200' },
  { value: 'gradient-forest', label: '森林', preview: 'from-emerald-300 via-lime-200 to-teal-200' },
  { value: 'gradient-dusk', label: '黄昏', preview: 'from-violet-300 via-fuchsia-200 to-rose-200' },
  { value: 'gradient-midnight', label: '午夜', preview: 'from-slate-800 via-indigo-900 to-slate-900' },
  { value: 'gradient-ember', label: '余烬', preview: 'from-red-900 via-orange-900 to-amber-900' },
  { value: 'gradient-nebula', label: '星云', preview: 'from-purple-900 via-fuchsia-900 to-pink-900' },
  { value: 'gradient-abyss', label: '深渊', preview: 'from-slate-950 via-cyan-950 to-slate-900' },
]

const SOLID_BACKGROUNDS: ReadonlyArray<{
  value: ExPubBackgroundPresetType
  label: string
  color: string
  isLight: boolean
}> = [
  { value: 'solid-forest', label: '墨绿', color: '#064e3b', isLight: false },
  { value: 'solid-wine', label: '酒红', color: '#4c0519', isLight: false },
  { value: 'solid-warmWhite', label: '米白', color: '#FAFAF7', isLight: true },
  { value: 'solid-lightGray', label: '浅灰', color: '#F4F4F5', isLight: true },
  { value: 'solid-coolBlue', label: '浅蓝', color: '#EDF2F7', isLight: true },
  { value: 'solid-rose', label: '玫瑰', color: '#FFF1F2', isLight: true },
]

/**
 * 偏好设置页：
 * - 头部保持轻量通用（左上返回胶囊 + 简洁主副标题），各子站均可无负担复用；
 * - 主体采用响应式双栏瀑布排布（窄屏单列紧凑堆叠、宽屏 max-w-6xl 双列平衡分栏 + 底部整宽字体工作区），
 *   消除宽屏大面积留白与等高网格空洞，同时兼容最窄 400px 视口。
 */
const SAFE_AREA_PX_QUICK_VALUES: ReadonlyArray<number> = [0, 24, 44, 59]

const DISPLAY_MODE_LABELS: Record<ExPubDisplayMode, string> = {
  browser: '普通网页',
  standalone: 'PWA 独立窗口',
  fullscreen: '全屏态',
  'minimal-ui': '精简浏览器',
  'window-controls-overlay': '桌面标题栏覆盖',
}

function describeSafeAreaReason(props: {
  reason: ExPubSafeAreaTopReason
  rawTop: number
  appliedTop: number
}): string {
  switch (props.reason) {
    case 'forced-system':
      return `已强制跟随系统 env(safe-area-inset-top)，当前上报 ${props.rawTop}px`
    case 'custom-zero':
      return '已手动设为 0px，顶部安全区避让关闭'
    case 'custom-px':
      return `已手动固定顶部安全区为 ${props.appliedTop}px`
    case 'standalone':
      return `检测到独立应用窗口，已自动启用系统顶部安全区（${props.appliedTop}px）`
    case 'fullscreen':
      return `检测到全屏显示态，已自动启用系统顶部安全区（${props.appliedTop}px）`
    case 'browser-managed':
      return `浏览器上报 ${props.rawTop}px，但普通网页已由系统自带顶栏避让，已自动抑制为 0px`
    case 'none':
      return '当前运行环境无系统顶部安全区（0px）'
  }
}

const Settings: React.FC = () => {
  const navigate = useNavigate()
  const { lastVisitedUrl } = useGlobalSettings()
  const { values: suite, set, reset, fields } = useExPubSettings()
  const safeArea = useExPubSafeArea()
  const book = suite.book
  const navbar = suite.navbar
  const theme = suite.theme
  const appearance = suite

  const setBookSetting = <K extends ExPubBookSettingsKey>(
    key: K,
    value: ExPubBookSettings[K],
  ) => set({ section: 'book', value: { [key]: value } })

  const setTheme = (nextTheme: string) => set({ section: 'theme', value: nextTheme })
  const setMainBackground = (bg: ExPubBackgroundPresetType) =>
    set({ section: 'background', value: bg })
  const resetBookSettings = () => reset('book')

  const isHasBackUrl = !isEmpty(lastVisitedUrl) && isNotNil(lastVisitedUrl)
  const handleBackNavigation = () => {
    if (isHasBackUrl) {
      navigate(lastVisitedUrl)
    } else {
      navigate('/home/')
    }
  }

  // 深链引导：#network-sources 锚点或 ?source=<源地址> 自动滚动至「网页连接」分区
  const location = useLocation()
  const [searchParams] = useSearchParams()
  useEffect(() => {
    if (location.hash !== '#network-sources' && isNil(searchParams.get('source'))) return
    document.getElementById('network-sources')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [location.hash, searchParams])

  const activeBookSkin = fields.bookSkins.find((skin) => skin.id === book.skin)
  const activeCodeTheme = fields.codeThemes.find((item) => item.id === book.codeTheme)
  const activeSafeAreaMode = fields.safeAreaTopModes.find((item) => item.id === navbar.safeAreaTop)

  const bookSliderItems: ReadonlyArray<{
    key: 'sideWidth' | 'contentWidth' | 'padding' | 'margin' | 'fontSize' | 'lineHeight' | 'paragraphGap'
    label: string
    desc: string
  }> = [
    { key: 'sideWidth', label: '目录侧边栏宽度', desc: '书籍目录侧栏宽度（200–400px）' },
    { key: 'contentWidth', label: '正文内容区宽度', desc: '书籍正文最大阅读宽度（600–1200px）' },
    { key: 'padding', label: '内容区内边距', desc: '正文卡片内部留白（10–60px）' },
    { key: 'margin', label: '视口与栏间边距', desc: '视口外边距与侧栏间距（0–40px）' },
    { key: 'fontSize', label: '正文基准字号', desc: '各级标题与代码按此等比缩放（14–22px）' },
    { key: 'lineHeight', label: '正文行高', desc: '文章正文与列表行高（22–44px）' },
    { key: 'paragraphGap', label: '段落竖向间距', desc: '段落、列表与代码块间距（8–32px）' },
  ]

  return (
    <PageContainer width="wide" className="max-w-6xl gap-4 px-3.5 pt-0 pb-12 sm:px-6">
      {/* 轻量返回行（页面标题已由顶部导航栏胶囊呈现，避免重复大标题） */}
      <div className="flex items-center justify-between gap-3">
        <Button
          size="sm"
          variant="default"
          onClick={handleBackNavigation}
          className="rounded-full px-3.5 before:rounded-full"
        >
          <ArrowLeft className="size-3.5" />
          <span>{isHasBackUrl ? '返回上次浏览' : '返回首页'}</span>
        </Button>
      </div>

      {/* 统一双栏瀑布布局：全页卡片同宽双列排布（窄屏单列、宽屏 lg+ 双列独立堆叠，无三列挤压） */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {/* 左栏：连接与布局（网页内容源连接 + 顶部导航栏 + 文章列表 + 书籍阅读与排版） */}
        <div className="flex flex-col gap-5">
          <SettingSection
            id="network-sources"
            className="scroll-mt-6"
            title="网页内容源连接"
            description="连接本机或远程内容源，动态接收作者与文章（数据留在源端，不经过本站）"
          >
            <div className="p-4 sm:p-5">
              <NetworkSourcesSettings />
            </div>
          </SettingSection>

          <SettingSection
            title="顶部导航栏"
            description="配置顶部导航栏高度与顶部安全区避让策略"
            onReset={() => reset('navbar')}
          >
            <SettingRow
              label="导航栏高度"
              description="调整顶部导航栏像素高度（40–96px）"
              badge={<Badge variant="secondary">{navbar.height}px</Badge>}
            >
              <div className="w-full min-[480px]:w-44 xl:w-52">
                <Slider
                  value={[navbar.height]}
                  onValueChange={(value) => set({ section: 'navbar', value: { height: value[0] } })}
                  min={fields.navbar.height.min}
                  max={fields.navbar.height.max}
                  step={fields.navbar.height.step}
                />
              </div>
            </SettingRow>

            <SettingRow
              label="顶部安全区"
              description={activeSafeAreaMode?.description}
              badge={<Badge variant="secondary">{safeArea.appliedTop}px</Badge>}
              layout="stack"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {fields.safeAreaTopModes.map((modeItem) => {
                    const isSelected = navbar.safeAreaTop === modeItem.id
                    return (
                      <Button
                        key={modeItem.id}
                        size="sm"
                        variant={isSelected ? 'default' : 'outline'}
                        title={modeItem.description}
                        aria-pressed={isSelected}
                        onClick={() =>
                          set({ section: 'navbar', value: { safeAreaTop: modeItem.id } })
                        }
                      >
                        {modeItem.label}
                      </Button>
                    )
                  })}
                </div>

                {navbar.safeAreaTop === 'custom' && (
                  <div className="space-y-2.5 rounded-xl border border-border/75 bg-muted/20 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">
                        自定义顶部安全区高度（0–120px）
                      </span>
                      <Badge variant="secondary">{navbar.safeAreaTopPx}px</Badge>
                    </div>
                    <Slider
                      value={[navbar.safeAreaTopPx]}
                      onValueChange={(value) =>
                        set({ section: 'navbar', value: { safeAreaTopPx: value[0] } })
                      }
                      min={fields.navbar.safeAreaTopPx.min}
                      max={fields.navbar.safeAreaTopPx.max}
                      step={fields.navbar.safeAreaTopPx.step}
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {SAFE_AREA_PX_QUICK_VALUES.map((px) => {
                        const isPicked = navbar.safeAreaTopPx === px
                        return (
                          <Button
                            key={px}
                            type="button"
                            size="xs"
                            variant={isPicked ? 'default' : 'outline'}
                            onClick={() =>
                              set({ section: 'navbar', value: { safeAreaTopPx: px } })
                            }
                          >
                            {px}px
                          </Button>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-1 rounded-xl border border-border/70 bg-muted/20 px-3 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-muted-foreground">
                    <span>
                      环境：
                      <strong className="font-semibold text-foreground">
                        {DISPLAY_MODE_LABELS[safeArea.displayMode]}
                      </strong>
                    </span>
                    <span>
                      系统上报：
                      <strong className="font-semibold text-foreground">
                        {safeArea.rawInsets.top}px
                      </strong>
                    </span>
                    <span>
                      当前生效：
                      <strong className="font-semibold text-foreground">
                        {safeArea.appliedTop}px
                      </strong>
                    </span>
                  </div>
                  <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                    {describeSafeAreaReason({
                      reason: safeArea.reason,
                      rawTop: safeArea.rawInsets.top,
                      appliedTop: safeArea.appliedTop,
                    })}
                  </p>
                </div>
              </div>
            </SettingRow>
          </SettingSection>

          <SideListSettings />

          <SettingSection
            title="书籍阅读与排版"
            description="配置书籍文档页面的栏宽比例、字号行高、文章皮肤与代码高亮主题"
            onReset={resetBookSettings}
          >
            {bookSliderItems.map((item) => {
              const range = fields.book[item.key]
              const currentValue = book[item.key]
              return (
                <SettingRow
                  key={item.key}
                  label={item.label}
                  description={item.desc}
                  badge={<Badge variant="secondary">{currentValue}px</Badge>}
                >
                  <div className="w-full min-[480px]:w-44 xl:w-52">
                    <Slider
                      value={[currentValue]}
                      onValueChange={(value) => setBookSetting(item.key, value[0])}
                      min={range.min}
                      max={range.max}
                      step={range.step}
                    />
                  </div>
                </SettingRow>
              )
            })}

            <SettingRow
              label="标题自动编号"
              description="为文章二级至四级标题显示自动层级编号徽章（1 / 1.1 / 1.1.1）"
            >
              <Switch
                aria-label="标题自动编号"
                checked={book.isHeadingNumbered}
                onCheckedChange={(isChecked) => setBookSetting('isHeadingNumbered', isChecked)}
              />
            </SettingRow>

            <SettingRow
              label="文章排版皮肤"
              description={activeBookSkin?.description}
              layout="stack"
            >
              <div className="flex flex-wrap gap-2">
                {fields.bookSkins.map((skin) => {
                  const isSelected = book.skin === skin.id
                  return (
                    <Button
                      key={skin.id}
                      size="sm"
                      variant={isSelected ? 'default' : 'outline'}
                      title={skin.description}
                      aria-pressed={isSelected}
                      onClick={() => setBookSetting('skin', skin.id)}
                    >
                      {skin.label}
                    </Button>
                  )
                })}
              </div>
            </SettingRow>

            <SettingRow
              label="代码块高亮主题"
              description={activeCodeTheme?.description}
              layout="stack"
            >
              <div className="flex flex-wrap gap-2">
                {fields.codeThemes.map((item) => {
                  const isSelected = book.codeTheme === item.id
                  return (
                    <Button
                      key={item.id}
                      size="sm"
                      variant={isSelected ? 'default' : 'outline'}
                      title={item.description}
                      aria-pressed={isSelected}
                      onClick={() => setBookSetting('codeTheme', item.id)}
                    >
                      {item.label}
                    </Button>
                  )
                })}
              </div>
            </SettingRow>
          </SettingSection>
        </div>

        {/* 右栏：视觉与三槽独立字体（外观与背景 + 中文字体 + 英文字体 + 代码字体） */}
        <div className="flex flex-col gap-5">
          <SettingSection
            title="外观与背景"
            description="切换 ExPub 家族 8 套主题色板与全局背景画布样式"
          >
            <SettingRow
              label="主题配色"
              description="色彩令牌实时同步至导航栏、弹窗、输入框与全部组件状态"
              layout="stack"
            >
              <div className="grid grid-cols-2 gap-2.5 min-[520px]:grid-cols-4">
                {fields.themePresets.map((preset) => {
                  const isSelected = theme === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setTheme(preset.id)}
                      className={cn(
                        'group relative flex h-12 w-full cursor-pointer items-center justify-between overflow-hidden rounded-xl px-2.5 transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isSelected
                          ? 'ring-2 ring-primary ring-offset-2 ring-offset-background'
                          : 'ring-1 ring-border/70 hover:ring-foreground/25',
                      )}
                    >
                      <div className="absolute inset-0" style={{ backgroundColor: preset.color }} />
                      <span
                        className={cn(
                          'relative z-10 truncate rounded-md px-2 py-0.5 text-xs font-semibold',
                          preset.isDark ? 'bg-black/35 text-white' : 'bg-white/80 text-slate-900',
                        )}
                      >
                        {preset.label}
                      </span>
                      {isSelected && (
                        <span className="relative z-10 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs">
                          <Check className="size-3" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </SettingRow>

            <SettingRow
              label="背景样式"
              description="支持跟随当前主题底色，或指定渐变光晕与纯色画布"
              layout="stack"
            >
              <div className="grid grid-cols-3 gap-2 min-[520px]:grid-cols-5">
                {GRADIENT_BACKGROUNDS.map((item) => {
                  const isSelected = appearance.background === item.value
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setMainBackground(item.value)}
                      className={cn(
                        'group relative flex h-9 w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isSelected
                          ? 'ring-2 ring-primary ring-offset-2 ring-offset-background'
                          : 'ring-1 ring-border/60 hover:ring-foreground/25',
                      )}
                    >
                      <div className={cn('absolute inset-0 bg-gradient-to-br', item.preview)} />
                      <span className="relative z-10 rounded bg-black/35 px-1.5 py-0.5 text-[11px] font-medium text-white">
                        {item.label}
                      </span>
                    </button>
                  )
                })}
                {SOLID_BACKGROUNDS.map((item) => {
                  const isSelected = appearance.background === item.value
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setMainBackground(item.value)}
                      className={cn(
                        'group relative flex h-9 w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isSelected
                          ? 'ring-2 ring-primary ring-offset-2 ring-offset-background'
                          : 'ring-1 ring-border/70 hover:ring-foreground/25',
                      )}
                    >
                      <div className="absolute inset-0" style={{ backgroundColor: item.color }} />
                      <span
                        className={cn(
                          'relative z-10 rounded px-1.5 py-0.5 text-[11px] font-medium',
                          item.isLight ? 'bg-black/10 text-slate-800' : 'bg-black/35 text-white',
                        )}
                      >
                        {item.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </SettingRow>
          </SettingSection>

          <ChineseFontCard />
          <EnglishFontCard />
          <CodeFontCard />
        </div>
      </div>
    </PageContainer>
  )
}

export default Settings

import React from 'react'
import { RotateCcw } from 'lucide-react'
import { defaultTo, isArray } from 'es-toolkit/compat'
import { isNotNil, isString } from 'es-toolkit/predicate'
import {
  buildFontVariationSettings,
  buildWebfontFamilyStack,
  resolveWebfontFamilyAxes,
  useExPubSettings,
  type WebFontMeta,
  type WebfontAxesMap,
  type WebfontResolvedAxis,
  type WebfontWeightKey,
} from '@guohub8080/expub-suitekit'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { SettingRow, SettingSection } from '@shadcn/components/ui/setting-section.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { FontSelect } from '@dev/components/settings/FontSelect'

const WEIGHT_ITEMS: ReadonlyArray<{
  key: WebfontWeightKey
  token: string
  previewClass: string
  shortCn: string
  isPrimary?: boolean
}> = [
  { key: 'light', token: 'font-light', previewClass: 'font-light', shortCn: '细体' },
  {
    key: 'normal',
    token: 'font-normal',
    previewClass: 'font-normal',
    shortCn: '常规',
    isPrimary: true,
  },
  { key: 'medium', token: 'font-medium', previewClass: 'font-medium', shortCn: '中等' },
  { key: 'semibold', token: 'font-semibold', previewClass: 'font-semibold', shortCn: '半粗' },
  { key: 'bold', token: 'font-bold', previewClass: 'font-bold', shortCn: '粗体' },
]

const ENGLISH_VF_SHOWCASE: ReadonlyArray<{ family: string; label: string }> = [
  { family: 'inter-v', label: 'Inter (2轴)' },
  { family: 'fraunces-v', label: 'Fraunces (4轴)' },
  { family: 'recursive-v', label: 'Recursive (5轴)' },
  { family: 'roboto-flex-v', label: 'Roboto Flex (13轴)' },
]

function formatWeightsBadgeText(meta: WebFontMeta | undefined): string | undefined {
  if (!isNotNil(meta) || !isArray(meta.weights) || meta.weights.length === 0) return void 0
  if (meta.kind === 'vf' && meta.weights.length >= 2) {
    return `wght ${meta.weights[0]}–${meta.weights[meta.weights.length - 1]}`
  }
  return `字重 ${meta.weights.join(' / ')}`
}

function FontCapabilityBadges({
  family,
  meta,
  emptyLabel,
}: {
  family: string | null
  meta: WebFontMeta | undefined
  emptyLabel: string
}) {
  if (!isString(family) || !isNotNil(meta)) {
    return (
      <Badge variant="outline" size="sm">
        {emptyLabel}
      </Badge>
    )
  }

  const weightsText = formatWeightsBadgeText(meta)
  const nonWghtAxes = isArray(meta.axes)
    ? meta.axes.filter(([tag]) => tag !== 'wght').map(([tag]) => tag)
    : []

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant={meta.kind === 'vf' ? 'info' : 'outline'} size="sm">
        {meta.kind === 'vf' ? '可变字体 VF' : '静态字体'}
      </Badge>
      {isNotNil(weightsText) && (
        <Badge variant="secondary" size="sm" className="font-mono">
          {weightsText}
        </Badge>
      )}
      {nonWghtAxes.length > 0 && (
        <Badge variant="outline" size="sm" className="font-mono">
          +{nonWghtAxes.join(' / ')}
        </Badge>
      )}
    </div>
  )
}

function VfAxisControlList({
  axes,
  onChangeAxis,
  onResetAllAxes,
}: {
  axes: readonly WebfontResolvedAxis[]
  onChangeAxis: (tag: string, nextValue: number) => void
  onResetAllAxes: () => void
}) {
  const isAnyCustomized = axes.some((axis) => !axis.isDefault)
  const isTwoColGrid = axes.length >= 2

  return (
    <div className="space-y-2">
      {isAnyCustomized && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onResetAllAxes}
            className="text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3" />
            重置当前字体可变轴
          </Button>
        </div>
      )}
      <div
        className={cn(
          'rounded-xl border border-border bg-control p-3',
          isTwoColGrid
            ? 'grid grid-cols-1 gap-3 min-[520px]:grid-cols-2'
            : 'space-y-2',
        )}
      >
        {axes.map((axis) => (
          <div
            key={axis.tag}
            className={cn(
              'space-y-2',
              isTwoColGrid && 'rounded-lg border border-border/55 bg-background/45 px-3 py-2.5',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <Badge
                  variant={axis.isDefault ? 'outline' : 'default'}
                  size="sm"
                  className="shrink-0 font-mono"
                >
                  {axis.tag}
                </Badge>
                <span className="truncate text-xs font-medium text-foreground" title={axis.description}>
                  {axis.label}
                </span>
                <span className="truncate text-[11px] text-muted-foreground">
                  ({axis.min}–{axis.max})
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                  {axis.value}
                </span>
                {!axis.isDefault && (
                  <button
                    type="button"
                    title={`恢复默认 (${axis.defaultValue})`}
                    onClick={() => onChangeAxis(axis.tag, axis.defaultValue)}
                    className="inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <RotateCcw className="size-3" />
                  </button>
                )}
              </div>
            </div>

            <Slider
              value={[axis.value]}
              onValueChange={(val) => onChangeAxis(axis.tag, val[0])}
              min={axis.min}
              max={axis.max}
              step={axis.step}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

function useWebfontSlotActions() {
  const { values, set, fields, webfontCatalog } = useExPubSettings()
  const fonts = values.webfont

  const updateFamilyAxis = (family: string, tag: string, nextValue: number) => {
    const prevFamilyAxes = defaultTo(fonts.axes[family], {})
    const nextAxes: WebfontAxesMap = {
      ...fonts.axes,
      [family]: {
        ...prevFamilyAxes,
        [tag]: nextValue,
      },
    }
    set({ section: 'webfont', value: { axes: nextAxes } })
  }

  const clearFamilyAxes = (family: string | null) => {
    if (!isString(family)) return
    const nextAxes: WebfontAxesMap = {}
    for (const [key, record] of Object.entries(fonts.axes)) {
      if (key !== family) {
        nextAxes[key] = record
      }
    }
    set({ section: 'webfont', value: { axes: nextAxes } })
  }

  return {
    fonts,
    fields,
    webfontCatalog,
    set,
    updateFamilyAxis,
    clearFamilyAxes,
  }
}

/**
 * 1. 中文字体独立卡片：
 * 选择中文主字体 + 该字体非 wght 可变轴（如有）+ 全站五档语义字重映射 + 中文专属实时排版预览
 */
export const ChineseFontCard: React.FC = () => {
  const { fonts, fields, webfontCatalog, set, updateFamilyAxis, clearFamilyAxes } =
    useWebfontSlotActions()

  const chineseFamily = fonts.chinese
  const chineseMeta = isString(chineseFamily) ? webfontCatalog[chineseFamily] : void 0
  const chineseAxes = resolveWebfontFamilyAxes({
    family: chineseFamily,
    axes: fonts.axes,
    catalog: webfontCatalog,
  })
  const nonWeightChineseAxes = chineseAxes.filter((axis) => axis.tag !== 'wght')
  const chineseVariationCss = buildFontVariationSettings(
    Object.fromEntries(
      nonWeightChineseAxes.filter((a) => !a.isDefault).map((a) => [a.tag, a.value]),
    ),
  )
  const chinesePreviewStack = buildWebfontFamilyStack({
    families: isString(chineseFamily) ? [chineseFamily] : [],
    catalog: webfontCatalog,
  })

  const handleResetChinese = () => {
    const nextAxes: WebfontAxesMap = {}
    for (const [key, record] of Object.entries(fonts.axes)) {
      if (key !== chineseFamily) nextAxes[key] = record
    }
    set({
      section: 'webfont',
      value: {
        chinese: 'minsans-v',
        light: 300,
        normal: 400,
        medium: 500,
        semibold: 600,
        bold: 700,
        axes: nextAxes,
      },
    })
  }

  return (
    <SettingSection
      title="中文字体"
      description="配置全站中文主字体族、可变轴与五档语义字重梯度"
      onReset={handleResetChinese}
    >
      <SettingRow
        label="中文主字体族"
        description="用于全站中文标题、正文与界面文本"
        badge={
          <FontCapabilityBadges
            family={chineseFamily}
            meta={chineseMeta}
            emptyLabel="系统默认中文字体"
          />
        }
      >
        <div className="w-full min-[480px]:w-52 xl:w-56">
          <FontSelect
            value={chineseFamily}
            onChange={(v) => set({ section: 'webfont', value: { chinese: v } })}
            placeholder="选择中文默认字体"
            restrict={['cjk-']}
            systemValue="system"
            systemLabel="系统默认字体"
          />
        </div>
      </SettingRow>

      {isString(chineseFamily) && nonWeightChineseAxes.length > 0 && (
        <SettingRow
          label="中文字体扩展可变轴"
          description="按当前中文字族独立记忆的 OpenType 可变轴"
          layout="stack"
        >
          <VfAxisControlList
            axes={nonWeightChineseAxes}
            onChangeAxis={(tag, val) => updateFamilyAxis(chineseFamily, tag, val)}
            onResetAllAxes={() => clearFamilyAxes(chineseFamily)}
          />
        </SettingRow>
      )}

      <SettingRow
        label="正文五档字重映射"
        description={
          isNotNil(chineseMeta) &&
          chineseMeta.kind === 'vf' &&
          isArray(chineseMeta.weights) &&
          chineseMeta.weights.length >= 2
            ? `当前 ${chineseMeta.label} 连续字重轴范围 wght ${chineseMeta.weights[0]}–${chineseMeta.weights[chineseMeta.weights.length - 1]}，映射至全站五档语义字重`
            : '映射 Tailwind 五档语义字重（保留标题与正文的粗细层级，不锁死单值 wght）'
        }
        layout="stack"
      >
        <div className="divide-y divide-border/60 rounded-xl border border-border bg-control px-3.5">
          {WEIGHT_ITEMS.map((item) => {
            const weightVal = fonts[item.key]
            return (
              <div
                key={item.key}
                className="grid grid-cols-[6.75rem_minmax(0,1fr)_4.5rem] items-center gap-3 py-2.5"
              >
                <Badge
                  variant={item.isPrimary ? 'default' : 'outline'}
                  size="sm"
                  className="w-fit font-mono"
                >
                  {item.token}
                </Badge>
                <Slider
                  value={[weightVal]}
                  onValueChange={(value) =>
                    set({ section: 'webfont', value: { [item.key]: value[0] } })
                  }
                  min={fields.webfontWeightRange.min}
                  max={fields.webfontWeightRange.max}
                  step={fields.webfontWeightRange.step}
                />
                <div className="flex items-center justify-end gap-1.5 text-right">
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {weightVal}
                  </span>
                  <span className={cn('text-xs text-foreground', item.previewClass)}>
                    {item.shortCn}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </SettingRow>

      <SettingRow label="中文排版实时预览" layout="stack">
        <div
          className="space-y-2.5 rounded-xl border border-border bg-control p-3.5"
          style={{
            fontFamily: chinesePreviewStack,
            fontVariationSettings: chineseVariationCss,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="info" size="sm">
              {isNotNil(chineseMeta) ? chineseMeta.label : '系统中文字体'}
            </Badge>
            <span className="text-[11px] font-medium text-muted-foreground">
              中文标题 · 正文灰度 · 全角标点
            </span>
          </div>
          <h3 className="text-base font-bold tracking-tight text-foreground">
            从活字排印到数字屏幕的阅读秩序
          </h3>
          <p className="text-sm font-normal leading-relaxed text-foreground/90">
            落霞与孤鹜齐飞，秋水共长天一色。良好的中文字重梯度能让长文阅读呼吸自如，《书名号》「直角引号」——破折号……省略号均清晰均衡。
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 pt-2 text-xs text-foreground">
            {WEIGHT_ITEMS.map((item) => (
              <span key={item.key} className={item.previewClass}>
                {item.shortCn}({fonts[item.key]})
              </span>
            ))}
          </div>
        </div>
      </SettingRow>
    </SettingSection>
  )
}

/**
 * 2. 英文字体独立卡片：
 * 选择西文字体 + 按字族独立记忆的全部 VF 轴滑块（opsz / wdth / GRAD / SOFT / WONK / CASL / slnt…）+ 西文专属实时预览
 */
export const EnglishFontCard: React.FC = () => {
  const { fonts, webfontCatalog, set, updateFamilyAxis, clearFamilyAxes } =
    useWebfontSlotActions()

  const englishFamily = fonts.english
  const englishMeta = isString(englishFamily) ? webfontCatalog[englishFamily] : void 0
  const englishAxes = resolveWebfontFamilyAxes({
    family: englishFamily,
    axes: fonts.axes,
    catalog: webfontCatalog,
  })
  const nonWeightEnglishAxes = englishAxes.filter((axis) => axis.tag !== 'wght')
  const wghtAxis = englishAxes.find((axis) => axis.tag === 'wght')

  const englishVariationRecord = Object.fromEntries(
    nonWeightEnglishAxes.filter((a) => !a.isDefault).map((a) => [a.tag, a.value]),
  )
  const englishVariationCss = buildFontVariationSettings(englishVariationRecord)
  const englishPreviewStack = isString(englishFamily)
    ? buildWebfontFamilyStack({
        families: [englishFamily],
        catalog: webfontCatalog,
      })
    : 'var(--expub-theme-font-family)'

  const handleResetEnglish = () => {
    const nextAxes: WebfontAxesMap = {}
    for (const [key, record] of Object.entries(fonts.axes)) {
      if (key !== englishFamily) nextAxes[key] = record
    }
    set({
      section: 'webfont',
      value: {
        english: null,
        axes: nextAxes,
      },
    })
  }

  return (
    <SettingSection
      title="英文字体"
      description="独立指定拉丁西文字体族，每个可变字体的专属 VF 轴均自动单独保存"
      onReset={handleResetEnglish}
    >
      <SettingRow
        label="西文字体族"
        description="自动排除覆盖中文的字族，防止截走中文字形渲染"
        badge={
          <FontCapabilityBadges
            family={englishFamily}
            meta={englishMeta}
            emptyLabel="跟随中文字体"
          />
        }
      >
        <div className="w-full min-[480px]:w-52 xl:w-56">
          <FontSelect
            value={englishFamily}
            onChange={(v) => set({ section: 'webfont', value: { english: v } })}
            placeholder="跟随中文字体"
            followValue="follow-chinese"
            followLabel="跟随中文"
            isExcludeChinese
          />
        </div>
      </SettingRow>

      {!isString(englishFamily) && (
        <SettingRow
          label="多轴可变字体快速体验"
          description="每款 VF 拥有不同的专属可变轴，点击即可切换并单独记忆调校"
          layout="stack"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {ENGLISH_VF_SHOWCASE.map((item) =>
              isNotNil(webfontCatalog[item.family]) ? (
                <button
                  key={item.family}
                  type="button"
                  onClick={() => set({ section: 'webfont', value: { english: item.family } })}
                  className="inline-flex h-7 cursor-pointer items-center rounded-lg border border-border bg-control px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {item.label}
                </button>
              ) : null,
            )}
          </div>
        </SettingRow>
      )}

      {isString(englishFamily) && nonWeightEnglishAxes.length > 0 && (
        <SettingRow
          label={`${defaultTo(englishMeta?.label, englishFamily)} 可变轴调校`}
          description="切走字体后再切回仍保留当前字族已保存的轴参数"
          layout="stack"
        >
          <VfAxisControlList
            axes={nonWeightEnglishAxes}
            onChangeAxis={(tag, val) => updateFamilyAxis(englishFamily, tag, val)}
            onResetAllAxes={() => clearFamilyAxes(englishFamily)}
          />
        </SettingRow>
      )}

      {isString(englishFamily) &&
        nonWeightEnglishAxes.length === 0 &&
        isNotNil(englishMeta) && (
          <SettingRow
            label="可变轴说明"
            description={
              englishMeta.kind === 'vf' && isNotNil(wghtAxis)
                ? `当前可变字体仅含连续字重轴（wght ${wghtAxis.min}–${wghtAxis.max}），由正文五档语义字重联动驱动。`
                : '当前为静态西文字体，不包含可调节的 OpenType 可变轴。'
            }
          />
        )}

      <SettingRow label="英文与数字实时预览" layout="stack">
        <div
          className="space-y-2.5 rounded-xl border border-border bg-control p-3.5"
          style={{
            fontFamily: englishPreviewStack,
            fontVariationSettings: englishVariationCss,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="info" size="sm">
              {isNotNil(englishMeta) ? englishMeta.label : 'Following CJK Stack'}
            </Badge>
            <span className="font-mono text-[11px] text-muted-foreground">
              {englishVariationCss === 'normal'
                ? 'variation: normal'
                : englishVariationCss}
            </span>
          </div>
          <h3 className="text-base font-bold tracking-tight text-foreground">
            The Craft of Variable Typography
          </h3>
          <p className="text-sm font-normal leading-relaxed text-foreground/90">
            Sphinx of black quartz, judge my vow. Optical sizing, width, and grade adapt
            fluidly across headlines, body copy, and dense data interfaces.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">
              $128,450.80 · +98.64% · 00:42.18
            </span>
            <span className="font-mono text-[11px]">Il1 | O0o | rn/m | &amp; @ %</span>
          </div>
        </div>
      </SettingRow>
    </SettingSection>
  )
}

/**
 * 3. 代码字体独立卡片：
 * 选择等宽代码字体 + 按字族独立记忆的全部 VF 轴（含独立代码字重轴 wght 及 wdth / MONO 等）+ 深色代码实时预览
 */
export const CodeFontCard: React.FC = () => {
  const { fonts, fields, webfontCatalog, set, updateFamilyAxis, clearFamilyAxes } =
    useWebfontSlotActions()

  const codeFamily = fonts.code
  const codeMeta = isString(codeFamily) ? webfontCatalog[codeFamily] : void 0
  const codeAxes = resolveWebfontFamilyAxes({
    family: codeFamily,
    axes: fonts.axes,
    catalog: webfontCatalog,
  })

  const codeWghtAxis = codeAxes.find((axis) => axis.tag === 'wght')
  const effectiveCodeWeight = isNotNil(codeWghtAxis)
    ? Math.round(codeWghtAxis.value)
    : fonts.codeWeight
  const codeNonWeightCss = buildFontVariationSettings(
    Object.fromEntries(
      codeAxes.filter((a) => a.tag !== 'wght' && !a.isDefault).map((a) => [a.tag, a.value]),
    ),
  )

  const handleResetCode = () => {
    const nextAxes: WebfontAxesMap = {}
    for (const [key, record] of Object.entries(fonts.axes)) {
      if (key !== codeFamily) nextAxes[key] = record
    }
    set({
      section: 'webfont',
      value: {
        code: 'jb-mono',
        codeWeight: 400,
        axes: nextAxes,
      },
    })
  }

  return (
    <SettingSection
      title="代码字体"
      description="独立控制代码块与等宽读数字体族、专属代码字重及全部可变轴"
      onReset={handleResetCode}
    >
      <SettingRow
        label="等宽代码字体族"
        description="代码块、行内代码与数值面板使用，内置中文字体注释回退"
        badge={
          <FontCapabilityBadges
            family={codeFamily}
            meta={codeMeta}
            emptyLabel="跟随英文或系统等宽"
          />
        }
      >
        <div className="w-full min-[480px]:w-52 xl:w-56">
          <FontSelect
            value={codeFamily}
            onChange={(v) => set({ section: 'webfont', value: { code: v } })}
            placeholder="跟随英文字体"
            followValue="follow-english"
            followLabel="跟随英文"
            restrict={['monospace', 'cjk-']}
            systemValue="system"
            systemLabel="系统默认等宽字体"
          />
        </div>
      </SettingRow>

      {isString(codeFamily) && codeAxes.length > 0 ? (
        <SettingRow
          label={`${defaultTo(codeMeta?.label, codeFamily)} 可变轴调校`}
          description="代码槽拥有独立字重通道，调节 wght 与字宽等可变轴不会影响正文排版"
          layout="stack"
        >
          <VfAxisControlList
            axes={codeAxes}
            onChangeAxis={(tag, val) => updateFamilyAxis(codeFamily, tag, val)}
            onResetAllAxes={() => clearFamilyAxes(codeFamily)}
          />
        </SettingRow>
      ) : (
        <SettingRow
          label="代码基准字重"
          description="调整静态或系统等宽字体的默认代码字重（100–900）"
          badge={<Badge variant="secondary">{fonts.codeWeight}</Badge>}
        >
          <div className="w-full min-[480px]:w-44 xl:w-52">
            <Slider
              value={[fonts.codeWeight]}
              onValueChange={(val) =>
                set({ section: 'webfont', value: { codeWeight: val[0] } })
              }
              min={fields.webfontWeightRange.min}
              max={fields.webfontWeightRange.max}
              step={fields.webfontWeightRange.step}
            />
          </div>
        </SettingRow>
      )}

      <SettingRow label="代码与注释实时预览" layout="stack">
        <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="secondary" size="sm" className="bg-slate-800 text-slate-200">
              {isNotNil(codeMeta) ? codeMeta.label : 'System Mono'} · wght {effectiveCodeWeight}
            </Badge>
            <span className="code-font-family text-[11px] text-slate-400">
              {codeNonWeightCss === 'normal' ? '0O / 1lI / === / =>' : codeNonWeightCss}
            </span>
          </div>
          <div className="code-font-family overflow-x-auto space-y-0.5 text-xs leading-relaxed">
            <div className="text-slate-400">// 校验等宽对齐、符号辨识与中文注释回退</div>
            <div>
              <span className="text-sky-400">const</span>{' '}
              <span className="text-amber-300">mapAxis</span> = (v:{' '}
              <span className="text-emerald-300">number</span>) =&gt; v * 1.25;
            </div>
            <div>
              <span className="text-sky-400">return</span>{' '}
              <span className="text-rose-300">`宽 ${'{'}mapAxis(512){'}'}px · Il1 vs O0o`</span>;
            </div>
          </div>
        </div>
      </SettingRow>
    </SettingSection>
  )
}

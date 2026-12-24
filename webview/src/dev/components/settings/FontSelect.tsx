/**
 * 字体选择下拉：从站点 webfont kit 目录生成选项（平铺不分组）
 *
 * - restrict：限定可选的 category（如代码字体只列 monospace + CJK 兜底）
 * - followValue / followLabel：提供「跟随」语义的默认项（传 null 则不显示该项）
 * - systemValue：提供「系统默认」退出项
 * - 自动标注可变字体（VF 及可变轴数量）与静态字体
 */
import { defaultTo, isArray } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shadcn/components/ui/select.tsx'
import { webfont } from '@dev/siteWebfont.ts'

interface FontSelectProps {
  value: string | null
  onChange: (value: string | null) => void
  placeholder: string
  /** 限定可选 category（cjk- 前缀匹配前缀段） */
  restrict?: string[]
  /** 排除覆盖中文的族（英文槽专用：CJK 字体在英文槽会按 CSS 栈先到先得吞掉中文渲染） */
  isExcludeChinese?: boolean
  /** 「跟随」项的 value（如 follow-chinese）；onChange 会把该值归一为 null */
  followValue?: string
  followLabel?: string
  /** 「系统默认」项的 value（如 system） */
  systemValue?: string
  systemLabel?: string
}

export function FontSelect({
  value,
  onChange,
  placeholder,
  restrict,
  isExcludeChinese,
  followValue,
  followLabel,
  systemValue,
  systemLabel,
}: FontSelectProps) {
  const fonts = webfont
    .catalogByCategory()
    .map((g) => ({
      ...g,
      fonts: isExcludeChinese ? g.fonts.filter((f) => !f.meta.isChineseCovered) : g.fonts,
    }))
    .filter((g) => {
      if (g.fonts.length === 0) return false
      if (!isNotNil(restrict)) return true
      return restrict.some((r) => (r.endsWith('-') ? g.key.startsWith(r) : g.key === r))
    })
    .flatMap((g) => g.fonts)

  const handle = (v: string) => {
    if (v === followValue || v === systemValue) onChange(null)
    else onChange(v)
  }

  const display = defaultTo(value, defaultTo(followValue, defaultTo(systemValue, 'none')))

  return (
    <Select value={display} onValueChange={handle}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {isNotNil(followValue) && (
          <SelectItem value={followValue}>{defaultTo(followLabel, '跟随')}</SelectItem>
        )}
        {fonts.map(({ family, meta }) => {
          const axisCount = isArray(meta.axes) ? meta.axes.length : 0
          const kindSuffix =
            meta.kind === 'vf'
              ? axisCount > 1
                ? ` · VF ${axisCount}轴`
                : ' · VF'
              : '（静态）'
          return (
            <SelectItem key={family} value={family}>
              {meta.label}
              {kindSuffix}
            </SelectItem>
          )
        })}
        {isNotNil(systemValue) && (
          <SelectItem value={systemValue}>{defaultTo(systemLabel, '系统默认')}</SelectItem>
        )}
      </SelectContent>
    </Select>
  )
}

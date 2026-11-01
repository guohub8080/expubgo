/**
 * 字体选择下拉：从站点 webfont kit 目录生成选项（平铺不分组）
 *
 * - restrict：限定可选的 category（如代码字体只列 monospace + CJK 兜底）
 * - followValue / followLabel：提供「跟随」语义的默认项（传 null 则不显示该项）
 * - systemValue：提供「系统默认」退出项
 * - 选中非系统/follow 的值时，值本身就是 webfont kit 注册表的 family key，
 *   懒加载由 GlobalSettingsEffects → ensureWebfont 自动完成
 */
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@shadcn/components/ui/select.tsx'
import { defaultTo } from 'es-toolkit/compat'
import { catalogByCategory } from '@dev/store/useGlobalSettings/webfontCatalog.ts'

interface FontSelectProps {
  value: string | null
  onChange: (value: string | null) => void
  placeholder: string
  /** 限定可选 category（cjk- 前缀匹配前缀段） */
  restrict?: string[]
  /** 排除覆盖中文的族（英文槽专用：CJK 字体在英文槽会按 CSS 栈先到先得吞掉中文渲染） */
  excludeChinese?: boolean
  /** 「跟随」项的 value（如 follow-chinese）；onChange 会把该值归一为 null */
  followValue?: string
  followLabel?: string
  /** 「系统默认」项的 value（如 system） */
  systemValue?: string
  systemLabel?: string
}

export function FontSelect({ value, onChange, placeholder, restrict, excludeChinese, followValue, followLabel, systemValue, systemLabel }: FontSelectProps) {
  // 选项平铺：按目录顺序直接列出，不做分组；restrict/excludeChinese 的过滤规则不变
  const fonts = catalogByCategory()
    .map((g) => ({ ...g, fonts: excludeChinese ? g.fonts.filter((f) => !f.meta.coversChinese) : g.fonts }))
    .filter((g) => {
      if (g.fonts.length === 0) return false
      if (!restrict) return true
      return restrict.some((r) => (r.endsWith('-') ? g.key.startsWith(r) : g.key === r))
    })
    .flatMap((g) => g.fonts)

  const handle = (v: string) => {
    if (v === followValue || v === systemValue) onChange(null)
    else onChange(v)
  }

  // 显示值归一：null → follow/system 的占位（Select 需要非空 value 才显示）
  const display = defaultTo(value, defaultTo(followValue, defaultTo(systemValue, 'none')))

  return (
    <Select value={display} onValueChange={handle}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {followValue && <SelectItem value={followValue}>{defaultTo(followLabel, '跟随')}</SelectItem>}
        {fonts.map(({ family, meta }) => (
          <SelectItem key={family} value={family}>
            {meta.label}
            {meta.kind === 'vf' ? '' : '（静态）'}
          </SelectItem>
        ))}
        {systemValue && <SelectItem value={systemValue}>{defaultTo(systemLabel, '系统默认')}</SelectItem>}
      </SelectContent>
    </Select>
  )
}

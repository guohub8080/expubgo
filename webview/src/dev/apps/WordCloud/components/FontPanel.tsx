/**
 * 左侧「字体」面板：直连 guohub-fonts 五层 CDN 按需分片字体 + 本地 .ttf/.otf/.woff2 上传。
 */
import { Check, Loader2, Sparkles, Upload } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import type { WordCloudFontOption } from '../types'

interface FontPanelProps {
  fonts: readonly WordCloudFontOption[]
  primaryFontKey: string
  loadingFontKey: string | null
  loadedFontKeys: ReadonlySet<string>
  onSelectFont: (key: string) => void
  onUploadFont: (file: File) => void
}

const GROUPS: ReadonlyArray<{ key: WordCloudFontOption['group']; title: string; subtitle: string }> = [
  { key: 'cjk', title: '中文字体', subtitle: 'guohub-fonts CDN · 按当前词表按需分片秒载' },
  { key: 'latin', title: '拉丁与标题字体', subtitle: '中文字符自动无缝回退至主中文字体' },
  { key: 'mono', title: '等宽字体', subtitle: '代码与数据可视化风格' },
  { key: 'custom', title: '本地上传字体', subtitle: '浏览器端纯本地解析，零上传' },
]

export function FontPanel({
  fonts,
  primaryFontKey,
  loadingFontKey,
  loadedFontKeys,
  onSelectFont,
  onUploadFont,
}: FontPanelProps) {
  return (
    <div className="p-3 space-y-4 overflow-y-auto h-full">
      {/* 上传本地字体 */}
      <label className="flex flex-col items-center justify-center gap-1.5 p-4 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/60 hover:bg-muted/30 transition-colors text-center">
        <Upload className="w-5 h-5 text-primary" />
        <span className="text-xs font-medium text-foreground">导入本地字体文件</span>
        <span className="text-[11px] text-muted-foreground">
          支持 .ttf / .otf / .woff2 / .woff，纯浏览器本地解析矢量轮廓
        </span>
        <input
          type="file"
          accept=".ttf,.otf,.woff2,.woff"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (isNotNil(file)) onUploadFont(file)
            e.currentTarget.value = ''
          }}
        />
      </label>

      {GROUPS.map((group) => {
        const items = fonts.filter((f) => f.group === group.key)
        if (items.length === 0) return null
        return (
          <div key={group.key} className="space-y-2">
            <div>
              <div className="text-xs font-medium text-foreground">{group.title}</div>
              <div className="text-[11px] text-muted-foreground">{group.subtitle}</div>
            </div>
            <div className="space-y-1.5">
              {items.map((font) => {
                const isActive = primaryFontKey === font.key
                const isLoading = loadingFontKey === font.key
                const isLoaded = loadedFontKeys.has(font.key)
                return (
                  <button
                    key={font.key}
                    type="button"
                    onClick={() => onSelectFont(font.key)}
                    className={`w-full flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-all ${
                      isActive
                        ? 'border-primary bg-primary/10 shadow-xs'
                        : 'border-border bg-card/60 hover:border-primary/50 hover:bg-muted/30'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {font.label}
                        </span>
                        {font.isVariable && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-primary/15 text-primary text-[10px] font-medium shrink-0">
                            <Sparkles className="w-2.5 h-2.5" />
                            VF
                          </span>
                        )}
                        {isLoaded && !isLoading && (
                          <span className="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] shrink-0">
                            已缓存
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {font.description}
                      </div>
                    </div>
                    <div className="shrink-0 w-5 flex items-center justify-center">
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 text-primary animate-spin" />
                      ) : isActive ? (
                        <Check className="w-4 h-4 text-primary" />
                      ) : null}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}

      <div className="rounded-lg bg-muted/40 border border-border/60 p-2.5 text-[11px] text-muted-foreground leading-relaxed">
        提示：在「内容」表格中也可以为任意单个词语单独指定字体；若为含中文的词语选择英文字体，引擎会自动将中文字符无缝回退至当前主中文字体，避免缺字方块。
      </div>
    </div>
  )
}

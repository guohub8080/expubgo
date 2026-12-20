/**
 * 左侧「字体」面板（全 shadcn/ui 改造）：
 * - Card / Button / Badge / Label / ScrollArea / Separator。
 */
import { useRef } from 'react'
import { Check, Loader2, Sparkles, Upload } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge'
import { Button } from '@shadcn/components/ui/button'
import { Card, CardContent } from '@shadcn/components/ui/card'
import { Label } from '@shadcn/components/ui/label'
import { ScrollArea } from '@shadcn/components/ui/scroll-area'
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
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
    <ScrollArea className="h-full">
      <div className="p-3.5 space-y-4">
        {/* 上传本地字体 */}
        <Card className="border-dashed border-2 shadow-none py-4 hover:border-primary/60 transition-colors">
          <CardContent className="px-4 flex flex-col items-center gap-1.5 text-center">
            <Upload className="size-5 text-primary" />
            <div className="text-xs font-medium text-foreground">导入本地字体文件</div>
            <p className="text-[11px] text-muted-foreground">
              支持 .ttf / .otf / .woff2 / .woff，纯浏览器本地解析矢量轮廓
            </p>
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="mt-1"
              onClick={() => fileInputRef.current?.click()}
            >
              选择字体文件
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ttf,.otf,.woff2,.woff"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (isNotNil(file)) onUploadFont(file)
                e.currentTarget.value = ''
              }}
            />
          </CardContent>
        </Card>

        {GROUPS.map((group) => {
          const items = fonts.filter((f) => f.group === group.key)
          if (items.length === 0) return null
          return (
            <div key={group.key} className="space-y-2">
              <div className="space-y-0.5">
                <Label className="text-xs font-semibold">{group.title}</Label>
                <div className="text-[11px] text-muted-foreground">{group.subtitle}</div>
              </div>
              <div className="space-y-1.5">
                {items.map((font) => {
                  const isActive = primaryFontKey === font.key
                  const isLoading = loadingFontKey === font.key
                  const isLoaded = loadedFontKeys.has(font.key)
                  return (
                    <Button
                      key={font.key}
                      type="button"
                      variant={isActive ? 'secondary' : 'outline'}
                      onClick={() => onSelectFont(font.key)}
                      className={`w-full h-auto justify-between p-2.5 text-left shadow-none ${
                        isActive
                          ? 'border-primary bg-primary/10 hover:bg-primary/15'
                          : 'bg-card/60 hover:border-primary/50'
                      }`}
                    >
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-foreground truncate">
                            {font.label}
                          </span>
                          {font.isVariable && (
                            <Badge variant="secondary" className="h-4 px-1 text-[10px] gap-0.5">
                              <Sparkles className="size-2.5" />
                              VF
                            </Badge>
                          )}
                          {isLoaded && !isLoading && (
                            <Badge
                              variant="outline"
                              className="h-4 px-1.5 text-[10px] border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                            >
                              已缓存
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] font-normal text-muted-foreground truncate">
                          {font.description}
                        </div>
                      </div>
                      <div className="shrink-0 w-5 flex items-center justify-center">
                        {isLoading ? (
                          <Loader2 className="size-4 text-primary animate-spin" />
                        ) : isActive ? (
                          <Check className="size-4 text-primary" />
                        ) : null}
                      </div>
                    </Button>
                  )
                })}
              </div>
            </div>
          )
        })}

        <Card className="bg-muted/40 shadow-none py-2.5">
          <CardContent className="px-3 text-[11px] text-muted-foreground leading-relaxed">
            提示：在「内容」表格中也可以为任意单个词语单独指定字体；若为含中文的词语选择英文字体，引擎会自动将中文字符无缝回退至当前主中文字体，避免缺字方块。
          </CardContent>
        </Card>
      </div>
    </ScrollArea>
  )
}

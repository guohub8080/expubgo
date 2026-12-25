/**
 * 导入单词弹窗（全 shadcn/ui 改造）：
 * - Dialog / Tabs / Textarea / Checkbox / Label / Input / Card / Badge / ScrollArea / Button。
 */
import { useMemo, useRef, useState } from 'react'
import { FileText, Sparkles, Upload } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge'
import { Button } from '@shadcn/components/ui/button'
import { Card, CardContent } from '@shadcn/components/ui/card'
import { Checkbox } from '@shadcn/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@shadcn/components/ui/dialog'
import { Input } from '@shadcn/components/ui/input'
import { Label } from '@shadcn/components/ui/label'
import { ScrollArea } from '@shadcn/components/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import { Textarea } from '@shadcn/components/ui/textarea'
import { parseImportedWords, type OfflineSegmentOptions } from '../presets'

interface ImportWordsDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onConfirmImport: (
    items: Array<{ text: string; weight: number }>,
    mode: 'replace' | 'append',
  ) => void
}

type ImportTab = 'simple' | 'segment' | 'file'

const SAMPLE_ARTICLE = `在信息爆炸的时代，数据可视化与词云设计让复杂文本瞬间拥有清晰的视觉焦点。
通过精准的矢量字形轮廓碰撞、书法田字格与纯色底框搭配、以及灵活的中文智能分词与词频统计，
创作者可以在几秒钟内生成适配微信公众号封面、演示海报与知识图谱的高清无水印矢量词云。
好排版离不开字体美学、色彩层次与恰到好处的留白呼吸感。`

export function ImportWordsDialog({
  isOpen,
  onOpenChange,
  onConfirmImport,
}: ImportWordsDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [tab, setTab] = useState<ImportTab>('simple')
  const [rawText, setRawText] = useState('')
  const [isMergeDuplicates, setIsMergeDuplicates] = useState(true)
  const [isFilterStopwords, setIsFilterStopwords] = useState(true)
  const [isStripDigits, setIsStripDigits] = useState(false)
  const [isStripChinese, setIsStripChinese] = useState(false)
  const [isStripEnglish, setIsStripEnglish] = useState(false)
  const [isStripSpaces, setIsStripSpaces] = useState(true)
  const [isLimitLength, setIsLimitLength] = useState(false)
  const [minLength, setMinLength] = useState(2)
  const [maxLength, setMaxLength] = useState(8)
  const [loadedFileName, setLoadedFileName] = useState<string | null>(null)

  const parsed = useMemo(() => {
    if (rawText.trim().length === 0) return []
    const opts: OfflineSegmentOptions = {
      mode: tab === 'segment' ? 'segment' : 'simple',
      isMergeDuplicates,
      isStripDigits,
      isStripChinese,
      isStripEnglish,
      isStripSpaces,
      isFilterStopwords: tab === 'segment' ? isFilterStopwords : false,
      isLimitLength,
      minLength,
      maxLength,
    }
    return parseImportedWords(rawText, opts)
  }, [
    rawText,
    tab,
    isMergeDuplicates,
    isStripDigits,
    isStripChinese,
    isStripEnglish,
    isStripSpaces,
    isFilterStopwords,
    isLimitLength,
    minLength,
    maxLength,
  ])

  const handleTabSwitch = (raw: string) => {
    const next = raw as ImportTab
    setTab(next)
    if (next === 'segment') {
      setIsLimitLength(true)
      setIsFilterStopwords(true)
    } else if (next === 'simple') {
      setIsLimitLength(false)
    }
  }

  const handleReadFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      setRawText(String(reader.result))
      setLoadedFileName(file.name)
    }
    reader.readAsText(file, 'utf-8')
  }

  const handleApply = (mode: 'replace' | 'append') => {
    if (parsed.length === 0) return
    onConfirmImport(parsed, mode)
    onOpenChange(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>导入词表 / 智能分词</DialogTitle>
          <DialogDescription>
            支持每行「词语 权重」或逗号分隔导入，也支持直接粘贴整篇文章离线中文智能分词统计词频。
          </DialogDescription>
        </DialogHeader>

        {/* shadcn Tabs 模式切换 */}
        <Tabs value={tab} onValueChange={handleTabSwitch}>
          <TabsList size="sm" className="w-full grid grid-cols-3">
            <TabsTrigger value="simple" className="text-xs gap-1.5">
              <FileText className="size-3.5" />
              简单导入
            </TabsTrigger>
            <TabsTrigger value="segment" className="text-xs gap-1.5">
              <Sparkles className="size-3.5" />
              智能分词
            </TabsTrigger>
            <TabsTrigger value="file" className="text-xs gap-1.5">
              <Upload className="size-3.5" />
              CSV / TXT 文件
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* 文件选择区 */}
        {tab === 'file' && (
          <Card className="border-dashed border-2 shadow-none hover:border-primary/60 transition-colors">
            <CardContent className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-medium text-foreground truncate">
                  {isNotNil(loadedFileName)
                    ? `已载入：${loadedFileName}`
                    : '选择本地 .csv 或 .txt 词表文件'}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  支持 UTF-8 编码，每行「词语,词频」或「词语 词频」
                </div>
              </div>
              <Button
                type="button"
                size="xs"
                className="shrink-0"
                onClick={() => fileInputRef.current?.click()}
              >
                浏览文件
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (isNotNil(file)) handleReadFile(file)
                  e.currentTarget.value = ''
                }}
              />
            </CardContent>
          </Card>
        )}

        {/* shadcn Textarea 文本输入区 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground font-normal">
              {tab === 'segment'
                ? '粘贴任意中文或中英混排正文（纯浏览器 Intl.Segmenter 本地分词）'
                : '每行输入一个词（可加空格或逗号指定词频，如：人工智能 80）'}
            </Label>
            {tab === 'segment' && (
              <Button
                type="button"
                variant="link"
                size="xs"
                className="h-auto p-0 text-xs"
                onClick={() => setRawText(SAMPLE_ARTICLE)}
              >
                填入示例文章
              </Button>
            )}
          </div>
          <Textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={6}
            placeholder={
              tab === 'segment'
                ? '粘贴文章内容，将自动切分词语并统计词频…'
                : '词云设计 100\n矢量导出 60\n视觉创意 45\n字体美学, 30'
            }
            className="min-h-32 text-xs md:text-xs leading-relaxed resize-y"
          />
        </div>

        {/* shadcn Checkbox 清洗与过滤选项 */}
        <Card className="bg-muted/20 shadow-none">
          <CardContent className="px-3.5 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="flex items-center gap-1.5">
                <Checkbox
                  id="wc-imp-merge"
                  checked={isMergeDuplicates}
                  onCheckedChange={(v) => setIsMergeDuplicates(v === true)}
                />
                <Label htmlFor="wc-imp-merge" className="text-xs font-normal cursor-pointer">
                  合并重复词
                </Label>
              </div>

              {tab === 'segment' && (
                <div className="flex items-center gap-1.5">
                  <Checkbox
                    id="wc-imp-stop"
                    checked={isFilterStopwords}
                    onCheckedChange={(v) => setIsFilterStopwords(v === true)}
                  />
                  <Label htmlFor="wc-imp-stop" className="text-xs font-normal cursor-pointer">
                    过滤停用词
                  </Label>
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <Checkbox
                  id="wc-imp-digits"
                  checked={isStripDigits}
                  onCheckedChange={(v) => setIsStripDigits(v === true)}
                />
                <Label htmlFor="wc-imp-digits" className="text-xs font-normal cursor-pointer">
                  去除数字
                </Label>
              </div>

              <div className="flex items-center gap-1.5">
                <Checkbox
                  id="wc-imp-en"
                  checked={isStripEnglish}
                  onCheckedChange={(v) => setIsStripEnglish(v === true)}
                />
                <Label htmlFor="wc-imp-en" className="text-xs font-normal cursor-pointer">
                  去除英文
                </Label>
              </div>

              <div className="flex items-center gap-1.5">
                <Checkbox
                  id="wc-imp-cn"
                  checked={isStripChinese}
                  onCheckedChange={(v) => setIsStripChinese(v === true)}
                />
                <Label htmlFor="wc-imp-cn" className="text-xs font-normal cursor-pointer">
                  去除中文
                </Label>
              </div>

              <div className="flex items-center gap-1.5">
                <Checkbox
                  id="wc-imp-space"
                  checked={isStripSpaces}
                  onCheckedChange={(v) => setIsStripSpaces(v === true)}
                />
                <Label htmlFor="wc-imp-space" className="text-xs font-normal cursor-pointer">
                  去除空格
                </Label>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="wc-imp-len"
                checked={isLimitLength}
                onCheckedChange={(v) => setIsLimitLength(v === true)}
              />
              <Label htmlFor="wc-imp-len" className="text-xs font-normal cursor-pointer">
                限制字数范围
              </Label>
              <Input
                size="xs"
                type="number"
                min={1}
                max={20}
                disabled={!isLimitLength}
                value={minLength}
                onChange={(e) => {
                  const n = Number.parseInt(e.target.value, 10)
                  if (!Number.isNaN(n)) setMinLength(Math.max(1, Math.min(20, n)))
                }}
                className="w-14 text-center"
              />
              <span className="text-xs text-muted-foreground">至</span>
              <Input
                size="xs"
                type="number"
                min={1}
                max={40}
                disabled={!isLimitLength}
                value={maxLength}
                onChange={(e) => {
                  const n = Number.parseInt(e.target.value, 10)
                  if (!Number.isNaN(n)) setMaxLength(Math.max(1, Math.min(40, n)))
                }}
                className="w-14 text-center"
              />
              <span className="text-xs text-muted-foreground">字</span>
            </div>
          </CardContent>
        </Card>

        {/* shadcn ScrollArea + Badge 实时解析预览 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold">解析预览</Label>
            <Badge variant="secondary" className="text-[11px] tabular-nums">
              共 {parsed.length} 个词
            </Badge>
          </div>
          <ScrollArea className="h-24 rounded-md border border-border/70 bg-muted/20">
            <div className="p-2.5 flex flex-wrap gap-1.5">
              {parsed.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  输入文本后将在此实时预览解析结果
                </span>
              ) : (
                parsed.slice(0, 24).map((item, idx) => (
                  <Badge
                    key={`${item.text}-${idx}`}
                    variant="outline"
                    className="bg-background font-normal text-[11px] gap-1"
                  >
                    <span>{item.text}</span>
                    <span className="text-muted-foreground font-mono">×{item.weight}</span>
                  </Badge>
                ))
              )}
              {parsed.length > 24 && (
                <Badge variant="secondary" className="text-[11px] font-normal">
                  …另 {parsed.length - 24} 词
                </Badge>
              )}
            </div>
          </ScrollArea>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={parsed.length === 0}
            onClick={() => handleApply('append')}
          >
            追加到当前词表
          </Button>
          <Button size="sm" disabled={parsed.length === 0} onClick={() => handleApply('replace')}>
            替换当前词表
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

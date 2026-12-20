/**
 * 导入单词弹窗：简单词表粘贴 + 浏览器原生 Intl.Segmenter 离线中文智能分词 + CSV/TXT 本地文件导入。
 */
import { useMemo, useState } from 'react'
import { FileText, Sparkles, Upload } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@shadcn/components/ui/dialog'
import { Input } from '@shadcn/components/ui/input'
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

  const handleTabSwitch = (next: ImportTab) => {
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

        {/* 模式切换 */}
        <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-muted p-1">
          {(
            [
              ['simple', '简单导入', FileText],
              ['segment', '智能分词', Sparkles],
              ['file', 'CSV / TXT 文件', Upload],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => handleTabSwitch(key)}
              className={`flex items-center justify-center gap-1.5 py-1.5 text-xs rounded-md transition-colors ${
                tab === key
                  ? 'bg-background text-foreground font-medium shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* 文件选择区 */}
        {tab === 'file' && (
          <label className="flex items-center justify-between gap-3 px-4 py-3 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/60 hover:bg-muted/30 transition-colors">
            <div className="space-y-0.5">
              <div className="text-xs font-medium text-foreground">
                {isNotNil(loadedFileName) ? `已载入：${loadedFileName}` : '选择本地 .csv 或 .txt 词表文件'}
              </div>
              <div className="text-[11px] text-muted-foreground">
                支持 UTF-8 编码，每行「词语,词频」或「词语 词频」
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-primary text-primary-foreground text-xs shrink-0">
              浏览文件
            </span>
            <input
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (isNotNil(file)) handleReadFile(file)
                e.currentTarget.value = ''
              }}
            />
          </label>
        )}

        {/* 文本输入区 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {tab === 'segment'
                ? '粘贴任意中文或中英混排正文（纯浏览器 Intl.Segmenter 本地分词）'
                : '每行输入一个词（可加空格或逗号指定词频，如：人工智能 80）'}
            </span>
            {tab === 'segment' && (
              <button
                type="button"
                onClick={() => setRawText(SAMPLE_ARTICLE)}
                className="text-xs text-primary hover:underline"
              >
                填入示例文章
              </button>
            )}
          </div>
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={6}
            placeholder={
              tab === 'segment'
                ? '粘贴文章内容，将自动切分词语并统计词频…'
                : '词云设计 100\n矢量导出 60\n视觉创意 45\n字体美学, 30'
            }
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs leading-relaxed text-foreground outline-none focus:ring-2 focus:ring-ring resize-y"
          />
        </div>

        {/* 清洗与过滤选项 */}
        <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isMergeDuplicates}
                onChange={(e) => setIsMergeDuplicates(e.target.checked)}
                className="accent-primary"
              />
              合并重复词
            </label>
            {tab === 'segment' && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFilterStopwords}
                  onChange={(e) => setIsFilterStopwords(e.target.checked)}
                  className="accent-primary"
                />
                过滤停用词
              </label>
            )}
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isStripDigits}
                onChange={(e) => setIsStripDigits(e.target.checked)}
                className="accent-primary"
              />
              去除数字
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isStripEnglish}
                onChange={(e) => setIsStripEnglish(e.target.checked)}
                className="accent-primary"
              />
              去除英文
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isStripChinese}
                onChange={(e) => setIsStripChinese(e.target.checked)}
                className="accent-primary"
              />
              去除中文
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isStripSpaces}
                onChange={(e) => setIsStripSpaces(e.target.checked)}
                className="accent-primary"
              />
              去除空格
            </label>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isLimitLength}
                onChange={(e) => setIsLimitLength(e.target.checked)}
                className="accent-primary"
              />
              限制字数范围
            </label>
            <Input
              type="number"
              min={1}
              max={20}
              disabled={!isLimitLength}
              value={minLength}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10)
                if (!Number.isNaN(n)) setMinLength(Math.max(1, Math.min(20, n)))
              }}
              className="w-14 h-6 text-xs text-center"
            />
            <span className="text-muted-foreground">至</span>
            <Input
              type="number"
              min={1}
              max={40}
              disabled={!isLimitLength}
              value={maxLength}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10)
                if (!Number.isNaN(n)) setMaxLength(Math.max(1, Math.min(40, n)))
              }}
              className="w-14 h-6 text-xs text-center"
            />
            <span className="text-muted-foreground">字</span>
          </div>
        </div>

        {/* 实时解析预览 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">解析预览</span>
            <span className="text-muted-foreground tabular-nums">共 {parsed.length} 个词</span>
          </div>
          <div className="min-h-12 max-h-24 overflow-y-auto rounded-md border border-border/70 bg-muted/20 p-2 flex flex-wrap gap-1.5">
            {parsed.length === 0 ? (
              <span className="text-[11px] text-muted-foreground">输入文本后将在此实时预览解析结果</span>
            ) : (
              parsed.slice(0, 24).map((item, idx) => (
                <span
                  key={`${item.text}-${idx}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-background border border-border text-[11px]"
                >
                  <span className="text-foreground">{item.text}</span>
                  <span className="text-muted-foreground font-mono">×{item.weight}</span>
                </span>
              ))
            )}
            {parsed.length > 24 && (
              <span className="text-[11px] text-muted-foreground self-center">
                …另 {parsed.length - 24} 词
              </span>
            )}
          </div>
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

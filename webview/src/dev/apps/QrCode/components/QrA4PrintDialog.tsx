/** @jsxImportSource react */
/**
 * 「排版到 A4 纸上」弹窗（coss Dialog）：
 * - 支持将单枚二维码按行列铺满 A4，或将多行批量生成的多个不同二维码依次拼版；
 * - 实时预览 210×297mm 矢量排版，一键调起系统打印 / 另存为 PDF，或下载高清 A4 PNG / SVG。
 */
import { useMemo, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { isNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@shadcn/components/ui/dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { toast } from '@shadcn/lib/toast'
import { cn } from '@shadcn/lib/utils'
import { saveFileDesktop } from '@dev/desktop'
import type { I_QrStyleConfig } from '../types'
import {
  buildA4PrintSheetSvg,
  triggerA4BrowserPrint,
  type I_A4PrintEntry,
} from '../utils/a4PrintLayout'
import { rasterizeQrSvgToPng } from '../utils/qrSvgRenderer'

const A4_GRID_PRESETS: ReadonlyArray<{ label: string; cols: number; rows: number }> = [
  { label: '2 × 3（6 枚）', cols: 2, rows: 3 },
  { label: '3 × 4（12 枚）', cols: 3, rows: 4 },
  { label: '4 × 5（20 枚）', cols: 4, rows: 5 },
  { label: '5 × 7（35 枚）', cols: 5, rows: 7 },
]

export interface I_QrA4PrintDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: I_A4PrintEntry[]
  style: I_QrStyleConfig
}

function downloadBlobBrowser(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function QrA4PrintDialog({
  open,
  onOpenChange,
  entries,
  style,
}: I_QrA4PrintDialogProps) {
  const isLandscapeLabel =
    style.frameStyle === 'horizontal-info' || style.frameStyle === 'wechat-banner'
  const [cols, setCols] = useState(isLandscapeLabel ? 2 : 3)
  const [rows, setRows] = useState(isLandscapeLabel ? 4 : 4)
  const [pageTitle, setPageTitle] = useState('')
  const [isShowCutLines, setIsShowCutLines] = useState(true)
  const [isShowCaption, setIsShowCaption] = useState(entries.length > 1)
  const [isExporting, setIsExporting] = useState(false)

  const sheet = useMemo(() => {
    if (!open || entries.length === 0) return null
    try {
      return buildA4PrintSheetSvg({
        entries,
        style,
        config: {
          cols,
          rows,
          isShowCutLines,
          isShowCaption,
          pageTitle,
        },
      })
    } catch {
      return null
    }
  }, [open, entries, style, cols, rows, isShowCutLines, isShowCaption, pageTitle])

  const handlePrint = () => {
    if (isNil(sheet)) return
    triggerA4BrowserPrint(sheet.svg, pageTitle.trim() !== '' ? pageTitle.trim() : 'ExPubGo A4 二维码拼版')
  }

  const handleDownloadPng = async () => {
    if (isNil(sheet)) return
    setIsExporting(true)
    try {
      const { blob, bytes } = await rasterizeQrSvgToPng({
        svg: sheet.svg,
        width: sheet.width,
        height: sheet.height,
        exportWidthPx: 2480,
      })
      const fileName = `expub-qr-a4-${cols}x${rows}.png`
      const desktopPath = await saveFileDesktop({ fileName, data: bytes })
      if (isNil(desktopPath)) {
        downloadBlobBrowser(blob, fileName)
        toast.success('已导出 300DPI A4 高清 PNG')
      } else if (desktopPath !== '') {
        toast.success('已保存 A4 高清 PNG')
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : '导出 A4 图片失败')
    } finally {
      setIsExporting(false)
    }
  }

  const handleDownloadSvg = async () => {
    if (isNil(sheet)) return
    const fileName = `expub-qr-a4-${cols}x${rows}.svg`
    const bytes = new TextEncoder().encode(sheet.svg)
    const desktopPath = await saveFileDesktop({ fileName, data: bytes })
    if (isNil(desktopPath)) {
      const blob = new Blob([sheet.svg], { type: 'image/svg+xml;charset=utf-8' })
      downloadBlobBrowser(blob, fileName)
      toast.success('已导出 A4 矢量 SVG')
    } else if (desktopPath !== '') {
      toast.success('已保存 A4 矢量 SVG')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>排版到 A4 纸上</DialogTitle>
          <DialogDescription>
            {entries.length > 1
              ? `批量拼版模式：当前共 ${entries.length} 条内容，单页最多排布 ${cols * rows} 枚。`
              : `单码平铺模式：将当前二维码铺满整张 A4（210×297mm，共 ${cols * rows} 枚），可直接打印或另存为 PDF。`}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-[240px_minmax(0,1fr)]">
          {/* 左：实时 A4 矢量预览 */}
          <div className="flex items-center justify-center rounded-xl border border-border/80 bg-muted/35 p-3">
            {isNil(sheet) ? (
              <div className="flex aspect-[210/297] w-full max-w-[200px] items-center justify-center rounded-lg bg-white text-xs text-muted-foreground shadow-sm">
                暂无可排版内容
              </div>
            ) : (
              <div
                className="aspect-[210/297] w-full max-w-[208px] overflow-hidden rounded-md border border-border/70 bg-white shadow-sm [&_svg]:block [&_svg]:h-full [&_svg]:w-full"
                dangerouslySetInnerHTML={{ __html: sheet.svg }}
              />
            )}
          </div>

          {/* 右：拼版参数 */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">每页排布网格</Label>
              <div className="flex flex-wrap gap-1.5">
                {A4_GRID_PRESETS.map((preset) => {
                  const isActive = cols === preset.cols && rows === preset.rows
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setCols(preset.cols)
                        setRows(preset.rows)
                      }}
                      className={cn(
                        'h-8 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors',
                        isActive
                          ? 'border-primary/35 bg-primary/10 text-primary'
                          : 'border-border/75 bg-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                      )}
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="qr-a4-cols" className="text-xs">每行列数（1–6）</Label>
                <Input
                  id="qr-a4-cols"
                  type="number"
                  min={1}
                  max={6}
                  value={cols}
                  onChange={(e) => setCols(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qr-a4-rows" className="text-xs">每页行数（1–8）</Label>
                <Input
                  id="qr-a4-rows"
                  type="number"
                  min={1}
                  max={8}
                  value={rows}
                  onChange={(e) => setRows(Math.max(1, Math.min(8, Number(e.target.value) || 1)))}
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qr-a4-title" className="text-xs">页眉标题（可选）</Label>
              <Input
                id="qr-a4-title"
                value={pageTitle}
                onChange={(e) => setPageTitle(e.target.value)}
                placeholder="留空则不显示页眉，例如：设备巡检二维码汇总"
              />
            </div>

            <div className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/75 bg-muted/15">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-xs text-foreground">显示裁切虚线边框</span>
                <Switch
                  size="sm"
                  checked={isShowCutLines}
                  onCheckedChange={setIsShowCutLines}
                />
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-xs text-foreground">每枚下方附带编码文字标注</span>
                <Switch
                  size="sm"
                  checked={isShowCaption}
                  onCheckedChange={setIsShowCaption}
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isNil(sheet)}
            onClick={() => void handleDownloadSvg()}
          >
            <Download className="size-3.5" />
            导出 A4 SVG
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isNil(sheet) || isExporting}
            onClick={() => void handleDownloadPng()}
          >
            <Download className="size-3.5" />
            导出 300DPI PNG
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isNil(sheet)}
            onClick={handlePrint}
          >
            <Printer className="size-3.5" />
            打印 / 另存为 PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

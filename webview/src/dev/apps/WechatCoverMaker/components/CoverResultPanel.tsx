/** @jsxImportSource react */
/**
 * 成品卡：左段 2.35:1、右段 1:1 无缝相接的一张 3.35:1 长图，三个出口——保存本地、复制到剪贴板、上传素材库。
 * 抬头右边是成品尺寸与文件大小；内容区左边是预览（就是导出的那张画布），右边是两段各自的尺寸；底栏左边一句说明，右边三个出口。
 * 出口的结果（已保存、已复制…）只对当时那一份成品有效：换图、动框之后成品变了，这句话就收起。
 * 两格没放齐时预览用两段各自的裁剪预览拼个样子，并写明还差哪一格（两段之间不画线：成品本来就是连着的一张图）。
 * 保存与复制在桌面版走系统的「存储为」对话框与系统剪贴板；桌面版的页面在普通浏览器里打开（没有桌面运行时）时，
 * 退回浏览器自己的下载与剪贴板。上传要调微信接口，只有桌面版有；传到哪个公众号由页面第一行的公众号页头决定。
 * 文件名带上成品尺寸与时间：传进素材库后，在选封面的选择器里按文件名找得出来。
 */
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Copy, Loader2, Save, Upload } from 'lucide-react'
import toast from 'react-hot-toast'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { Separator } from '@shadcn/components/ui/separator.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { copyImageDesktop, isDesktopRuntime, saveFileDesktop } from '@dev/desktop'
import routerPaths from '@dev/router/paths.ts'
import { COVER_COMBINED_AR, coverPreviewStyle } from '@dev/components/wechatCoverCrop/cropModel'
import { MATERIAL_UPLOAD_RULES, uploadMaterial } from '@dev/wechatApi'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { COVER_LEFT_ASPECT, COVER_MAX_HEIGHT, COVER_STANDARD_HEIGHT, coverFileNameOf } from '../compose'
import type { I_CoverSegment, T_ComposedCover } from '../hooks/useComposedCover'

/** 左段落在成品宽度的百分之几（右段占剩下的） */
const SPLIT_PERCENT = (COVER_LEFT_ASPECT / COVER_COMBINED_AR) * 100

const EMPTY_PREVIEW_HINT = '上面两格各放一张图，这里就是拼好的封面'
const EXPORT_HINT = '上传后，在草稿箱里点「配置封面图」选它，两档自动取左段和右段。'
const NO_ACCOUNT_HINT = '还没有添加公众号：先在第一行添加，再上传'
const BROWSER_HINT = '拖动裁剪框或滚轮缩放，成品跟着变'
const UNEXPORTABLE_HINT = '有一格取不到像素（浏览器里的微信图），保存、复制、上传请在桌面版应用里用'

/** 一次出口的结果：成了记一句绿的，砸了记一句红的。连同它对应的那一份成品一起记 */
interface I_ActionRecord {
  png: Blob
  tone: 'ok' | 'error'
  text: string
}

interface I_CoverResultPanelProps {
  output: T_ComposedCover
  left: I_CoverSegment | null
  right: I_CoverSegment | null
  /** 两格各自还差什么（空串 = 不差） */
  leftHint: string
  rightHint: string
  /** 上传到哪个公众号的素材库；一个账号都没有就是 undefined */
  account: I_WechatApiAccount | undefined
}

/** 浏览器里保存：做成下载 */
function downloadInBrowser(props: { blob: Blob; fileName: string }): void {
  const url = URL.createObjectURL(props.blob)
  const link = document.createElement('a')
  link.href = url
  link.download = props.fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** 一段的倍率徽章：放大写倍数（整倍不带小数：2 倍；其余一位：1.9 倍），缩小写百分比（缩小到 25%）；基本一比一时不缀 */
function scaleBadge(scale: number): string | null {
  if (scale > 1.005) return `放大 ${scale.toFixed(1).replace(/\.0$/, '')} 倍`
  if (scale < 0.995) return `缩小到 ${Math.round(scale * 100)}%`
  return null
}

/** 字节数 → 人话（KB / MB） */
function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

/** 一段的尺寸：哪一段、用在哪、多大；不是一比一的缀一枚徽章 */
function SegmentRow(props: { label: string; usage: string; width: number; height: number; scale: number }) {
  const badge = scaleBadge(props.scale)
  return (
    <div className="flex select-none items-center gap-2 py-3">
      <span className="text-xs text-muted-foreground">{props.label}</span>
      <span className="text-xs text-muted-foreground">{props.usage}</span>
      {isNotNil(badge) && <Badge variant="secondary">{badge}</Badge>}
      <span className="ml-auto text-sm font-semibold tabular-nums">{props.width} × {props.height}</span>
    </div>
  )
}

export default function CoverResultPanel({ output, left, right, leftHint, rightHint, account }: I_CoverResultPanelProps) {
  const navigate = useNavigate()
  const { canvasRef, spec, png, isExportable } = output
  /** 最近一次出口的结果。成品一变（换图、动框），上次那句话说的是另一张图，就不再显示 */
  const [record, setRecord] = useState<I_ActionRecord | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const isDesktop = isDesktopRuntime()
  const isReady = isNotNil(spec) && isNotNil(png)
  const status = isNotNil(record) && record.png === png ? record : null

  const run = async (props: { task: () => Promise<string | null> }) => {
    if (isBusy || isNil(png)) return
    const target = png
    setIsBusy(true)
    try {
      const text = await props.task()
      if (isNotNil(text)) setRecord({ png: target, tone: 'ok', text })
    } catch (error) {
      setRecord({ png: target, tone: 'error', text: describe(error) })
    } finally {
      setIsBusy(false)
    }
  }

  const save = async (): Promise<string | null> => {
    if (isNil(spec) || isNil(png)) return null
    const fileName = coverFileNameOf({ width: spec.width, height: spec.height, date: new Date() })
    if (isDesktop) {
      try {
        const path = await saveFileDesktop({ fileName, data: new Uint8Array(await png.arrayBuffer()) })
        // 在对话框里取消了：什么都不记
        if (isNil(path) || path === '') return null
        return `已保存：${path}`
      } catch (error) {
        throw new Error(`保存失败：${describe(error)}`)
      }
    }
    downloadInBrowser({ blob: png, fileName })
    return `已交给浏览器下载：${fileName}`
  }

  const copy = async (): Promise<string | null> => {
    if (isNil(png)) return null
    try {
      if (isDesktop) {
        await copyImageDesktop({ data: new Uint8Array(await png.arrayBuffer()) })
      } else {
        // 这一句要在点击的那一下里发出（浏览器认的是用户手势），前面不能夹着等待
        if (isNil(window.ClipboardItem)) throw new Error('这个浏览器不支持把图片写进剪贴板')
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      }
      return '已复制，去编辑器里粘贴'
    } catch (error) {
      throw new Error(`复制失败：${describe(error)}`)
    }
  }

  /** 上传到页面第一行选中的公众号的素材库；一个账号都没有就先去添加 */
  const upload = async (): Promise<string | null> => {
    if (isNil(spec) || isNil(png)) return null
    if (isNil(account)) {
      toast('先添加公众号，再上传')
      navigate(`/${routerPaths.wechatSettings}`)
      return null
    }
    // 素材库的图片限 10M（文件大小，不是像素）。成品高度封了顶之后到不了这个数，留着是兜底
    if (png.size > MATERIAL_UPLOAD_RULES.image.maxBytes) {
      throw new Error(`上传失败：成品 ${formatBytes(png.size)}，超过微信的上限（${MATERIAL_UPLOAD_RULES.image.limit}）`)
    }
    const fileName = coverFileNameOf({ width: spec.width, height: spec.height, date: new Date() })
    const result = await uploadMaterial({ account, type: 'image', fileName, contentType: 'image/png', data: new Uint8Array(await png.arrayBuffer()) })
    if ('error' in result) throw new Error(`上传失败：${result.error.hint}`)
    toast.success('已上传到素材库')
    return `已上传到「${account.name}」的素材库：${fileName}`
  }

  /** 两格没放齐时，一段的样子：有图画这段的裁剪预览，没图写还差什么 */
  const renderSegment = (props: { segment: I_CoverSegment | null; hint: string }) => (
    isNil(props.segment) ? (
      <div className="flex h-full items-center justify-center px-3 text-center text-xs text-muted-foreground">{props.hint}</div>
    ) : (
      <div className="h-full" style={coverPreviewStyle(props.segment.image.url, props.segment.crop)} />
    )
  )

  const isBothEmpty = isNil(left) && isNil(right)
  const isBothPlaced = isNotNil(left) && isNotNil(right)

  return (
    <Card data-cover-result="" className="gap-4">
      <CardHeader>
        <CardTitle>成品</CardTitle>
        <CardDescription>3.35 : 1，左段 2.35:1 接右段 1:1</CardDescription>
        <CardAction>
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold tabular-nums">{isNotNil(spec) ? `${spec.width} × ${spec.height}` : '— × —'}</span>
            {isNotNil(png) && <span data-cover-result-size="" className="text-xs text-muted-foreground tabular-nums">{formatBytes(png.size)}</span>}
          </div>
        </CardAction>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-2">
          {/* 预览：拼出来就是导出的那张画布；没拼出来时两段各画各的（左段占左边、右段占右边，中间不画线） */}
          <div
            className={cn('relative aspect-[3.35/1] w-full select-none overflow-hidden rounded-lg bg-muted/40', isNotNil(spec) ? 'border shadow-md' : 'border border-dashed')}
          >
            <canvas ref={canvasRef} className={cn('block h-full w-full', isNil(spec) && 'hidden')} />
            {isNil(spec) && (isBothEmpty ? (
              <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-muted-foreground">{EMPTY_PREVIEW_HINT}</div>
            ) : (
              <div className="absolute inset-0 flex">
                <div className="h-full shrink-0" style={{ width: `${SPLIT_PERCENT}%` }}>{renderSegment({ segment: left, hint: leftHint })}</div>
                <div className="h-full shrink-0" style={{ width: `${100 - SPLIT_PERCENT}%` }}>{renderSegment({ segment: right, hint: rightHint })}</div>
              </div>
            ))}
          </div>

          {/* 两段各自的尺寸 */}
          {isNotNil(spec) ? (
            <div>
              <SegmentRow label="左段" usage="文章封面" width={spec.leftWidth} height={spec.height} scale={spec.leftScale} />
              <Separator />
              <SegmentRow label="右段" usage="分享卡片与列表" width={spec.rightWidth} height={spec.height} scale={spec.rightScale} />
            </div>
          ) : (
            <p className="select-none text-sm text-muted-foreground">两格都放上图后拼出成品，高度不低于 {COVER_STANDARD_HEIGHT}、不高于 {COVER_MAX_HEIGHT}</p>
          )}
        </div>
      </CardContent>

      <CardFooter className="flex-wrap gap-x-4 gap-y-3 border-t pt-4">
        {/* 左边一句：先说这次出口的结果，没有结果时说还差什么、接下来怎么用 */}
        <p className="min-w-0 flex-1 text-xs select-none" aria-live="polite">
          {isBusy ? (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />处理中…</span>
          ) : isNotNil(status) ? (
            <span className={cn('break-all', status.tone === 'ok' ? 'text-primary' : 'text-destructive')}>{status.text}</span>
          ) : (
            <span className="text-muted-foreground">
              {isBothPlaced && !isExportable ? UNEXPORTABLE_HINT : isDesktop && isNil(account) ? NO_ACCOUNT_HINT : isDesktop ? EXPORT_HINT : BROWSER_HINT}
            </span>
          )}
        </p>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="outline" disabled={!isReady || isBusy} onClick={() => void run({ task: save })}>
            <Save />
            保存本地
          </Button>
          <Button variant="outline" disabled={!isReady || isBusy} onClick={() => void run({ task: copy })}>
            <Copy />
            复制到剪贴板
          </Button>
          {isDesktop && (
            <Button disabled={!isReady || isBusy} onClick={() => void run({ task: upload })}>
              <Upload />
              上传素材库
            </Button>
          )}
        </div>
      </CardFooter>
    </Card>
  )
}

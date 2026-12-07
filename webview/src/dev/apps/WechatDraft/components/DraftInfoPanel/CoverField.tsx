/** @jsxImportSource react */
/**
 * 「封面」：两档预览（2.35:1 与 1:1，两图等高，随栏宽自适应）+「配置封面图」弹窗。
 * 预览的排版照文章预览页右栏的做法（`flex-[2.35_1_0%]` 对 `flex-1`）。
 * 弹窗与文章预览页是同一个壳（`CoverConfigDialog`），从上到下：来源那一行、「从素材库选择」、
 * 两档裁切（`CoverCropEditor`，图不动、选择框动）、「取消 / 确认」。
 * 没有「移除封面」：微信的图文必须带封面，公众平台自己也不给移除，要换只能换一张。
 *
 * 封面只认素材库的素材 id：微信的封面字段只认永久素材 id。来源有两条路——「从素材库选择」直接列素材库的图
 * （选中的那条自带素材 id 与原图地址）；或者把素材库「复制 ID」复制出来的素材 id 贴进 / 输进来源那一行。
 * **只给 id 也看得到图**：没有地址时按素材 id 经官方素材接口把原图取回来（`loadMaterialImage`，按素材缓存），
 * 取不到才提示素材库里没有它。上传图片是素材库页的活，这里不传图。
 * 原稿自己的封面带的是微信裁过的地址，不能当原图裁：进弹窗先按素材 id 取原图（取不到才将就着用它裁）。
 * 弹窗里的改动点「确认」才记进这一篇的未保存修改，点「保存修改」才整篇写进微信。
 */
import { useEffect, useRef, useState } from 'react'
import { Crop, Image as ImageIcon, Images } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils.ts'
import { CoverCropEditor } from '@dev/components/wechatCoverCrop/CoverCropEditor'
import { CoverConfigDialog, CoverConfigDialogFooter, CoverSourceRow, type I_CoverSourceStatus } from '@dev/components/wechatCoverCrop/CoverConfigDialog'
import type { CoverCropTuple } from '@dev/components/wechatCoverCrop/cropModel'
import type { I_DraftCrop } from '@dev/wechatApi'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import MaterialImagePicker from '@apps/WechatMaterial/components/MaterialImagePicker'
import { draftCoverStyle } from '../../draftCover'
import { loadMaterialImage } from '../../hooks/materialImage'
import { parseCoverPaste, type I_PastedCover } from './coverPaste'
import { COVER_RATIO_MAIN, COVER_RATIO_SQUARE, cropTupleOf, withCrop } from './coverCrops'

interface I_CoverFieldProps {
  /** 当前的公众号：列素材库、按素材 id 取原图都用它 */
  account: I_WechatApiAccount | undefined
  /** 当前封面的素材 id；空串 = 没有 */
  thumbMediaId: string
  /** 当前封面的预览地址；空串 = 手上没有图可看 */
  thumbUrl: string
  /** 这个地址是不是原稿带的（微信裁过的那张）：是的话进弹窗先按素材 id 取原图 */
  isThumbDerived: boolean
  /** 封面落定了没有：原稿自己带封面素材，或者已经选了素材库的图。没落定微信不让保存 */
  isCoverSet: boolean
  crops: I_DraftCrop[]
  isWriting: boolean
  /** 有没保存的封面改动（换过图 / 改过裁剪） */
  isDirty: boolean
  /** 换成素材库里的图：素材 id 必给；地址只用来预览，可以不给（给了 id 就取得到图） */
  onChangeCover: (cover: I_PastedCover) => void
  onReset: () => void
  onChangeCrops: (crops: I_DraftCrop[]) => void
}

const IDLE_STATUS: I_CoverSourceStatus = { state: 'idle' }
const PANE_EMPTY_HINT = '从素材库选一张，或输入素材 ID'
const PANE_LOADING_HINT = '正在按素材 ID 取这张素材的原图…'
const PANE_MISSING_HINT = '这个素材 ID 取不到图：素材库里没有它，或不属于当前公众号'
/** 输入素材 id 后停手这么久再去取图（边输边取会发一串废请求；素材 id 一般是整段贴进来的，贴完只取一次） */
const RESOLVE_DEBOUNCE_MS = 400

export default function CoverField({ account, thumbMediaId, thumbUrl, isThumbDerived, isCoverSet, crops, isWriting, isDirty, onChangeCover, onReset, onChangeCrops }: I_CoverFieldProps) {
  const [isShowConfig, setIsShowConfig] = useState(false)
  const [isShowLibrary, setIsShowLibrary] = useState(false)
  /** 来源那一行里的文本：素材 id */
  const [sourceText, setSourceText] = useState('')
  /** 来源的原图地址：从素材库选的、贴「地址 + ID」来的自带；只给了 id 的按 id 取 */
  const [sourceUrl, setSourceUrl] = useState('')
  /** 这次打开弹窗后换过图：换过图，两档的裁剪从空起（旧坐标对新图作废） */
  const [isSourceChanged, setIsSourceChanged] = useState(false)
  const [draftMain, setDraftMain] = useState<CoverCropTuple | null>(null)
  const [draftSquare, setDraftSquare] = useState<CoverCropTuple | null>(null)
  const [imgStatus, setImgStatus] = useState<I_CoverSourceStatus>(IDLE_STATUS)
  /** 正在按素材 id 取图：取到之前不给裁 */
  const [isSourceLoading, setIsSourceLoading] = useState(false)
  /** 按素材 id 没取到图（素材库里没有这条） */
  const [isSourceMissing, setIsSourceMissing] = useState(false)
  const accountRef = useRef(account)
  accountRef.current = account
  const accountId = account?.id

  const isHasPreviewUrl = thumbUrl !== ''
  const isBusy = isWriting
  const sourceMediaId = sourceText.trim()

  /** 打开弹窗：来源与两档裁剪先取现在这一篇的。原稿带的地址是裁过的图，不当原图用——先空着，取图那一步按素材 id 取原图 */
  const openConfig = () => {
    setSourceText(thumbMediaId)
    setSourceUrl(isThumbDerived ? '' : thumbUrl)
    setIsSourceChanged(false)
    setIsSourceMissing(false)
    setDraftMain(cropTupleOf(crops, COVER_RATIO_MAIN))
    setDraftSquare(cropTupleOf(crops, COVER_RATIO_SQUARE))
    setImgStatus(!isThumbDerived && thumbUrl !== '' ? { state: 'loading' } : IDLE_STATUS)
    setIsShowLibrary(false)
    setIsShowConfig(true)
  }

  // 来源只有素材 id、没有地址时（输 / 贴了 id，或原稿封面的原图还没取）：按素材 id 把原图取回来。
  useEffect(() => {
    const mediaId = sourceText.trim()
    if (!isShowConfig || mediaId === '' || sourceUrl !== '' || accountId === undefined) return
    let isCancelled = false
    const timer = window.setTimeout(() => {
      const current = accountRef.current
      if (isNil(current)) return
      setIsSourceLoading(true)
      setImgStatus({ state: 'loading' })
      void loadMaterialImage(current, mediaId).then((url) => {
        if (isCancelled) return
        setIsSourceLoading(false)
        setIsSourceMissing(isNil(url))
        // 没取到、而这正是原稿自己的封面：将就着用它带的那个裁过的地址
        const next = isNotNil(url) ? url : mediaId === thumbMediaId ? thumbUrl : ''
        setSourceUrl(next)
        setImgStatus(next === '' ? IDLE_STATUS : { state: 'loading' })
      })
    }, RESOLVE_DEBOUNCE_MS)
    return () => {
      isCancelled = true
      window.clearTimeout(timer)
      setIsSourceLoading(false)
    }
  }, [accountId, isShowConfig, sourceText, sourceUrl, thumbMediaId, thumbUrl])

  /** 换来源（从素材库选了、贴进来了、手输了）：换了图，两档裁剪从空起 */
  const applySource = (next: I_PastedCover) => {
    setSourceText(next.mediaId)
    setSourceUrl(next.url)
    setIsSourceChanged(true)
    setIsSourceMissing(false)
    setDraftMain(null)
    setDraftSquare(null)
    setImgStatus(next.url === '' ? IDLE_STATUS : { state: 'loading' })
  }

  /** 确认时写回的两档：动过的那档写新值；没动过的那档，图没换就原样保留，换过图就不带（微信按居中裁） */
  const nextCrops = (): I_DraftCrop[] => {
    let next = isSourceChanged ? [] : crops
    const mainTuple = isSourceChanged ? draftMain : defaultTo(draftMain, cropTupleOf(crops, COVER_RATIO_MAIN))
    const squareTuple = isSourceChanged ? draftSquare : defaultTo(draftSquare, cropTupleOf(crops, COVER_RATIO_SQUARE))
    if (isNotNil(mainTuple)) next = withCrop(next, COVER_RATIO_MAIN, mainTuple)
    if (isNotNil(squareTuple)) next = withCrop(next, COVER_RATIO_SQUARE, squareTuple)
    return next
  }

  const confirmConfig = () => {
    const mediaId = sourceMediaId
    // 还是现在这张图、又没取到原图：沿用现在看着的这个地址
    const url = mediaId === thumbMediaId && sourceUrl === '' ? thumbUrl : sourceUrl
    if (mediaId !== thumbMediaId || isSourceChanged) onChangeCover({ mediaId, url })
    onChangeCrops(nextCrops())
    setIsShowConfig(false)
  }

  const onPaneImgStatus = (isOk: boolean, w?: number, h?: number) => {
    setImgStatus(isOk ? { state: 'ok', w: defaultTo(w, 0), h: defaultTo(h, 0) } : { state: 'error' })
  }

  const paneUrl = isSourceLoading ? '' : sourceUrl
  const paneHint = isSourceLoading
    ? PANE_LOADING_HINT
    : isSourceMissing
      ? isNil(account) ? '还没有添加公众号' : PANE_MISSING_HINT
      : PANE_EMPTY_HINT
  const previewClass = 'relative overflow-hidden rounded-md bg-muted ring-1 ring-border/70 transition-shadow hover:ring-primary/60 disabled:pointer-events-none disabled:opacity-60'

  return (
    <div className="space-y-2">
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={openConfig}
          disabled={isBusy}
          title="2.35:1 · 点这里配置封面"
          className={cn(previewClass, 'flex-[2.35_1_0%]')}
          style={{ aspectRatio: '2.35 / 1' }}
        >
          <span className="absolute inset-0" style={draftCoverStyle({ thumbUrl, crops }, COVER_RATIO_MAIN)} />
          {!isHasPreviewUrl && <ImageIcon className="absolute inset-0 m-auto size-5 text-muted-foreground/50" />}
        </button>
        <button
          type="button"
          onClick={openConfig}
          disabled={isBusy}
          title="1:1 · 点这里配置封面"
          className={cn(previewClass, 'flex-1')}
          style={{ aspectRatio: '1 / 1' }}
        >
          <span className="absolute inset-0" style={draftCoverStyle({ thumbUrl, crops }, COVER_RATIO_SQUARE)} />
        </button>
      </div>

      {/* 两档各挂一行小字（比例 + 用途）：光看两个框不知道方的那张是用在哪的 */}
      <div className="flex items-center gap-2 text-[11px] leading-4 text-muted-foreground">
        <span className="flex-[2.35_1_0%] truncate">2.35:1 · 文章封面</span>
        <span className="flex-1 truncate">1:1 · 分享卡片</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" onClick={openConfig} disabled={isBusy}>
          <Crop className="size-3" />
          配置封面图
        </Button>
        {isDirty && (
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground" onClick={onReset} disabled={isBusy}>还原封面</Button>
        )}
      </div>

      {!isCoverSet && <p className="text-xs leading-relaxed text-amber-700">这篇没有封面，保存前先配一个。</p>}
      {isCoverSet && !isHasPreviewUrl && <p className="text-xs leading-relaxed text-muted-foreground">封面换了，但图没取到，看不到预览。</p>}

      <CoverConfigDialog isOpen={isShowConfig} onOpenChange={setIsShowConfig}>
        <CoverSourceRow label="素材 ID" status={imgStatus}>
          <input
            value={sourceText}
            onChange={(event) => applySource({ mediaId: event.target.value, url: '' })}
            onPaste={(event) => {
              // 素材库「复制地址 + ID」是两行，单行输入框留不住换行：贴进来的整段先认一遍
              event.preventDefault()
              applySource(parseCoverPaste(event.clipboardData.getData('text')))
            }}
            placeholder="从下面的素材库选一张，或输入素材 ID"
            aria-label="素材 ID"
            spellCheck={false}
            autoComplete="off"
            className="h-full min-w-0 flex-1 border-0 bg-transparent pl-2.5 pr-2 font-mono text-xs outline-none"
          />
        </CoverSourceRow>
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setIsShowLibrary((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <Images className="size-3.5" />
            {isShowLibrary ? '收起素材库' : '从素材库选择'}
          </button>
          {isShowLibrary && (
            <MaterialImagePicker
              account={account}
              selectedMediaId={sourceMediaId}
              onPick={(item) => {
                applySource({ mediaId: item.mediaId, url: item.url })
                setIsShowLibrary(false)
              }}
            />
          )}
        </div>
        {/* 两格等宽：都是 2.35:1 的图片框（图不动、选择框动），等宽才等大，图在两格里的比例一样 */}
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <CoverCropEditor
              label="文章封面"
              description="900 × 383"
              aspect={2.35}
              url={paneUrl}
              crop={draftMain}
              onChange={setDraftMain}
              onImgStatus={onPaneImgStatus}
              emptyHint={paneHint}
            />
          </div>
          <div className="min-w-0">
            <CoverCropEditor
              label="分享卡片与列表"
              description="383 × 383"
              aspect={1}
              url={paneUrl}
              crop={draftSquare}
              onChange={setDraftSquare}
              onImgStatus={onPaneImgStatus}
              emptyHint={paneHint}
            />
          </div>
        </div>
        <CoverConfigDialogFooter
          onCancel={() => setIsShowConfig(false)}
          onConfirm={confirmConfig}
          isConfirmDisabled={sourceMediaId === '' || isSourceLoading}
        />
      </CoverConfigDialog>
    </div>
  )
}

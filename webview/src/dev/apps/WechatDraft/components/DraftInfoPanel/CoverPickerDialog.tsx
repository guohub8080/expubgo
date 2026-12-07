/** @jsxImportSource react */
/**
 * 草稿箱的「配置封面图」弹窗：封面只能从素材库里挑。
 * 微信的封面字段只认永久素材的 id——手填 id 对人不对路，所以这里不给填，选图只有「从素材库选择」一条路。
 * 壳子与文章预览页那个是同一个（`CoverConfigDialog`）：来源那一行、标题与宽高、底部按钮，所以两页的弹窗一样宽、裁切窗格一样大。
 * 来源那一行与「从素材库选择」并成一行（按钮在行的右端，不另占一行）：行里显示选中的是哪条素材；
 * 点开，素材库选择器（`MaterialImagePicker`，翻页看、能按文件名找）收在一个带边框的面板里，就在这一行的正下方；
 * 再下面是两档裁切（`CoverCropEditor`，图不动、选择框动）。没有封面时素材库默认展开，选完自动收起，让裁切窗格回到眼前。
 * 原稿自己的封面带的是微信裁过的地址，不能当原图裁：进来先按素材 id 取原图（取不到才将就着用它裁）。
 * 当前篇换封面、编排稿里的本地文章配封面，用的都是这一个；点「确认」才把结果交出去。
 */
import { useEffect, useRef, useState } from 'react'
import { Images } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils.ts'
import { CoverCropEditor } from '@dev/components/wechatCoverCrop/CoverCropEditor'
import { CoverConfigDialog, CoverConfigDialogFooter, CoverSourceRow, type I_CoverSourceStatus } from '@dev/components/wechatCoverCrop/CoverConfigDialog'
import type { CoverCropTuple } from '@dev/components/wechatCoverCrop/cropModel'
import type { I_DraftCrop, I_MaterialItem } from '@dev/wechatApi'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import MaterialImagePicker from '@apps/WechatMaterial/components/MaterialImagePicker'
import { materialNameOf } from '@apps/WechatMaterial/utils'
import { loadMaterialImage } from '../../hooks/materialImage'
import type { I_PendingCover, I_SlotCover } from '../../store/useWechatDraftStore'
import { COVER_RATIO_MAIN, COVER_RATIO_SQUARE, cropTupleOf, withCrop } from './coverCrops'

/** 弹窗确认后交出去的：新封面 + 换没换图（没换图、只动了裁剪时，调用方按原封面素材写坐标） */
export interface I_CoverPickResult {
  cover: I_PendingCover
  isSourceChanged: boolean
}

interface I_CoverPickerDialogProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  account: I_WechatApiAccount | undefined
  /** 现在的封面；没有就是 undefined */
  cover: I_SlotCover | undefined
  /** 现在的封面地址是不是原稿带的（微信裁过的那张）：是的话先按素材 id 取原图 */
  isThumbDerived?: boolean
  onConfirm: (result: I_CoverPickResult) => void
}

export default function CoverPickerDialog({ isOpen, onOpenChange, account, cover, isThumbDerived, onConfirm }: I_CoverPickerDialogProps) {
  return (
    <CoverConfigDialog isOpen={isOpen} onOpenChange={onOpenChange}>
      {/* 内容随弹窗打开挂载：每次打开都从这一篇现在的封面起 */}
      {isOpen && (
        <CoverPickerForm
          account={account}
          cover={cover}
          isThumbDerived={isThumbDerived === true}
          onConfirm={onConfirm}
          onCancel={() => onOpenChange(false)}
        />
      )}
    </CoverConfigDialog>
  )
}

/** 弹窗里当前的封面来源 */
interface I_CoverSource {
  thumbMediaId: string
  /** 原图的地址；空串 = 手上没有图可看 */
  url: string
  /** 从素材库选的才有名字；原稿自己的封面没有 */
  name: string
}

const IDLE_STATUS: I_CoverSourceStatus = { state: 'idle' }
const PANE_EMPTY_HINT = '从素材库选一张'
const PANE_LOADING_HINT = '正在取这张素材的原图…'
const PANE_MISSING_HINT = '这条素材取不到图：素材库里没有它，或不属于当前公众号'

function CoverPickerForm({ account, cover, isThumbDerived, onConfirm, onCancel }: {
  account: I_WechatApiAccount | undefined
  cover: I_SlotCover | undefined
  isThumbDerived: boolean
  onConfirm: (result: I_CoverPickResult) => void
  onCancel: () => void
}) {
  const [source, setSource] = useState<I_CoverSource>(() => ({
    thumbMediaId: defaultTo(cover?.thumbMediaId, ''),
    // 原稿带的地址是裁过的图，不当原图用：先空着，取图那一步按素材 id 取原图
    url: isThumbDerived ? '' : defaultTo(cover?.previewUrl, ''),
    name: '',
  }))
  /** 这次打开弹窗后换过图：换过图，两档的裁剪从空起（旧坐标对新图作废） */
  const [isSourceChanged, setIsSourceChanged] = useState(false)
  const [draftMain, setDraftMain] = useState<CoverCropTuple | null>(() => cropTupleOf(defaultTo(cover?.crops, []), COVER_RATIO_MAIN))
  const [draftSquare, setDraftSquare] = useState<CoverCropTuple | null>(() => cropTupleOf(defaultTo(cover?.crops, []), COVER_RATIO_SQUARE))
  /** 动过选择框没有：没换图也没动过框，两档坐标原样交回去 */
  const [isCropTouched, setIsCropTouched] = useState(false)
  const [imgStatus, setImgStatus] = useState<I_CoverSourceStatus>(() => (!isThumbDerived && defaultTo(cover?.previewUrl, '') !== '' ? { state: 'loading' } : IDLE_STATUS))
  /** 正在按素材 id 取图：取到之前不给裁 */
  const [isSourceLoading, setIsSourceLoading] = useState(false)
  /** 按素材 id 没取到图 */
  const [isSourceMissing, setIsSourceMissing] = useState(false)
  /** 素材库展开着没有：没有封面就默认展开 */
  const [isShowLibrary, setIsShowLibrary] = useState(isNil(cover) || cover.thumbMediaId === '')
  /** 素材库第一次展开后一直挂着（收起只是藏起来）：再展开不用重新取 */
  const [isLibraryMounted, setIsLibraryMounted] = useState(isShowLibrary)
  const rootRef = useRef<HTMLDivElement>(null)
  /** 进来时这篇自己的封面（原图取不到时将就着用它的地址） */
  const ownCover = useRef({ thumbMediaId: defaultTo(cover?.thumbMediaId, ''), previewUrl: defaultTo(cover?.previewUrl, '') }).current
  const accountRef = useRef(account)
  accountRef.current = account
  const accountId = account?.id

  // 编辑器的回调要一直是同一个（它拿去挂原生滚轮监听）
  const changeMain = useRef((tuple: CoverCropTuple) => { setIsCropTouched(true); setDraftMain(tuple) }).current
  const changeSquare = useRef((tuple: CoverCropTuple) => { setIsCropTouched(true); setDraftSquare(tuple) }).current

  // 来源只有素材 id、没有地址时（原稿封面的原图还没取）：按素材 id 把原图取回来
  useEffect(() => {
    const current = accountRef.current
    const mediaId = source.thumbMediaId
    if (isNil(current) || mediaId === '' || source.url !== '') return
    let isCancelled = false
    setIsSourceLoading(true)
    setImgStatus({ state: 'loading' })
    void loadMaterialImage(current, mediaId).then((url) => {
      if (isCancelled) return
      setIsSourceLoading(false)
      setIsSourceMissing(isNil(url))
      // 没取到、而这正是原稿自己的封面：将就着用它带的那个裁过的地址
      const next = isNotNil(url) ? url : mediaId === ownCover.thumbMediaId ? ownCover.previewUrl : ''
      setSource((prev) => (prev.thumbMediaId !== mediaId || prev.url !== '' ? prev : { ...prev, url: next }))
      setImgStatus(next === '' ? IDLE_STATUS : { state: 'loading' })
    })
    return () => { isCancelled = true }
    // ownCover 是进来时就定下的常量（不随渲染变），不进依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, source.thumbMediaId, source.url])

  /** 从素材库选了一张：换了图，两档裁剪从空起；素材库收起，弹窗回到顶上（裁切窗格就在眼前） */
  const pick = (item: I_MaterialItem) => {
    setSource({ thumbMediaId: item.mediaId, url: item.url, name: materialNameOf(item) })
    setIsSourceChanged(true)
    setIsSourceMissing(false)
    setIsCropTouched(false)
    setDraftMain(null)
    setDraftSquare(null)
    setImgStatus({ state: 'loading' })
    setIsShowLibrary(false)
    rootRef.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 })
  }

  const toggleLibrary = () => {
    setIsLibraryMounted(true)
    setIsShowLibrary((prev) => !prev)
  }

  /** 确认时写回的两档：动过的那档写新值；没动过的那档，图没换就原样保留，换过图就不带（微信按居中裁） */
  const nextCrops = (): I_DraftCrop[] => {
    if (!isSourceChanged && !isCropTouched) return defaultTo(cover?.crops, [])
    let next = isSourceChanged ? [] : defaultTo(cover?.crops, [])
    if (isNotNil(draftMain)) next = withCrop(next, COVER_RATIO_MAIN, draftMain)
    if (isNotNil(draftSquare)) next = withCrop(next, COVER_RATIO_SQUARE, draftSquare)
    return next
  }

  const confirm = () => {
    onConfirm({ isSourceChanged, cover: { thumbMediaId: source.thumbMediaId, previewUrl: source.url, crops: nextCrops() } })
  }

  const paneUrl = isSourceLoading ? '' : source.url
  const paneHint = isSourceLoading
    ? PANE_LOADING_HINT
    : isSourceMissing
      ? PANE_MISSING_HINT
      : PANE_EMPTY_HINT
  const sourceName = source.name === '' ? '当前封面' : source.name

  return (
    <div ref={rootRef} className="space-y-5">
      {/* 来源那一行与「从素材库选择」并成一行（按钮在行的右端，不另占一行）；素材库点开在它的正下方，收在一个带边框的面板里。
          这一行整行不可选中；面板本身不加——里面有输入框（找、跳页） */}
      <div className="space-y-2">
        <div className="flex select-none items-center gap-2">
          <div className="min-w-0 flex-1">
            <CoverSourceRow label="封面素材" status={imgStatus}>
              <span className="flex min-w-0 flex-1 items-center gap-1.5 pl-2.5 pr-2 text-xs">
                {source.thumbMediaId === '' ? (
                  <span className="text-muted-foreground">还没有选</span>
                ) : (
                  <>
                    <Images className="size-3.5 shrink-0 text-primary" />
                    <span className="truncate" title={sourceName}>{sourceName}</span>
                  </>
                )}
              </span>
            </CoverSourceRow>
          </div>
          <Button size="sm" variant="outline" className="h-8 shrink-0 gap-1 px-2.5 text-xs" onClick={toggleLibrary} aria-expanded={isShowLibrary}>
            <Images className="size-3.5" />
            {isShowLibrary ? '收起素材库' : '从素材库选择'}
          </Button>
        </div>
        {isLibraryMounted && (
          <div className={cn('rounded-lg border p-2.5', !isShowLibrary && 'hidden')}>
            <MaterialImagePicker account={account} selectedMediaId={source.thumbMediaId} onPick={pick} />
          </div>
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
            onChange={changeMain}
            onImgStatus={(isOk, w, h) => setImgStatus(isOk ? { state: 'ok', w: defaultTo(w, 0), h: defaultTo(h, 0) } : { state: 'error' })}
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
            onChange={changeSquare}
            onImgStatus={(isOk, w, h) => setImgStatus(isOk ? { state: 'ok', w: defaultTo(w, 0), h: defaultTo(h, 0) } : { state: 'error' })}
            emptyHint={paneHint}
          />
        </div>
      </div>

      <CoverConfigDialogFooter
        onCancel={onCancel}
        onConfirm={confirm}
        isConfirmDisabled={source.thumbMediaId === '' || isSourceLoading}
      />
    </div>
  )
}

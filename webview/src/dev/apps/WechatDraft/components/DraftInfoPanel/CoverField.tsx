/** @jsxImportSource react */
/**
 * 「封面」：两档预览（2.35:1 与 1:1，两图等高，随栏宽自适应）+ 裁切弹窗 + 换封面。
 * 预览的排版照文章预览页右栏的做法（`flex-[2.35_1_0%]` 对 `flex-1`），裁切直接用同一套编辑器
 * （`@dev/components/wechatCoverCrop`）——两档各一个窗格，窗格里的画面就是裁出来的样子。
 * 两档都是同一张原图裁出来的两个框：2.35:1（900×383）用于文章封面，1:1（383×383）用于分享卡片与列表。
 * 两档不另起叫法：比例和尺寸本身就说明了是哪一档，标签只写用途。
 *
 * 换封面只认素材库：微信的封面字段只认永久素材 id，上传图片是素材库的活（那边有列表、分页、删除），
 * 这里不传图——「换封面」贴的是从素材库复制出来的素材 id，地址只用来预览。
 * 裁完、换完都只记进这一篇的未保存修改，点「保存修改」才整篇写进微信。
 */
import { useState } from 'react'
import { Crop, Image as ImageIcon, Link2 } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@shadcn/components/ui/dialog.tsx'
import { defaultTo } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils.ts'
import { CoverCropEditor } from '@dev/components/wechatCoverCrop/CoverCropEditor'
import type { CoverCropTuple } from '@dev/components/wechatCoverCrop/cropModel'
import type { I_DraftCrop } from '@dev/wechatApi'
import { draftCoverStyle } from '../../draftCover'
import type { I_PastedCover } from './coverPaste'
import { COVER_RATIO_MAIN, COVER_RATIO_SQUARE, cropTupleOf, withCrop } from './coverCrops'
import PasteCoverDialog from './PasteCoverDialog'

interface I_CoverFieldProps {
  /** 预览用的地址；空串 = 手上没有图可看 */
  thumbUrl: string
  /** 封面落定了没有：原稿自己带封面素材，或者已经贴了素材 id。没落定微信不让保存 */
  isCoverSet: boolean
  crops: I_DraftCrop[]
  isWriting: boolean
  /** 有没保存的封面改动（换过封面 / 改过裁剪） */
  isDirty: boolean
  /** 换成素材库里的图：素材 id 必给；地址只用来预览，可以不给 */
  onChangeCover: (cover: I_PastedCover) => void
  onReset: () => void
  onChangeCrops: (crops: I_DraftCrop[]) => void
}

export default function CoverField({ thumbUrl, isCoverSet, crops, isWriting, isDirty, onChangeCover, onReset, onChangeCrops }: I_CoverFieldProps) {
  const [isShowCrop, setIsShowCrop] = useState(false)
  const [isShowPaste, setIsShowPaste] = useState(false)
  const [draftMain, setDraftMain] = useState<CoverCropTuple | null>(null)
  const [draftSquare, setDraftSquare] = useState<CoverCropTuple | null>(null)

  /** 手上有图可看（换了封面但只贴了 id 时为假：封面是落定的，只是看不到预览、也没法裁） */
  const isHasPreviewUrl = thumbUrl !== ''
  const isBusy = isWriting

  /** 打开弹窗：草稿值先取现有的两档（没有就留空 = 编辑器按官方居中裁显示） */
  const openCrop = () => {
    setDraftMain(cropTupleOf(crops, COVER_RATIO_MAIN))
    setDraftSquare(cropTupleOf(crops, COVER_RATIO_SQUARE))
    setIsShowCrop(true)
  }

  /** 保存裁剪：只回写动过的那一档，另一档原样保留 */
  const saveCrop = () => {
    let next = crops
    const mainTuple = defaultTo(draftMain, cropTupleOf(crops, COVER_RATIO_MAIN))
    const squareTuple = defaultTo(draftSquare, cropTupleOf(crops, COVER_RATIO_SQUARE))
    if (!isNil(mainTuple)) next = withCrop(next, COVER_RATIO_MAIN, mainTuple)
    if (!isNil(squareTuple)) next = withCrop(next, COVER_RATIO_SQUARE, squareTuple)
    onChangeCrops(next)
    setIsShowCrop(false)
  }

  const previewClass = 'relative overflow-hidden rounded-md bg-muted ring-1 ring-border/70 transition-shadow hover:ring-primary/60 disabled:pointer-events-none disabled:opacity-60'

  return (
    <div className="space-y-2">
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={openCrop}
          disabled={!isHasPreviewUrl || isBusy}
          title="2.35:1 · 点这里裁切"
          className={cn(previewClass, 'flex-[2.35_1_0%]')}
          style={{ aspectRatio: '2.35 / 1' }}
        >
          <span className="absolute inset-0" style={draftCoverStyle({ thumbUrl, crops }, COVER_RATIO_MAIN)} />
          {!isHasPreviewUrl && <ImageIcon className="absolute inset-0 m-auto size-5 text-muted-foreground/50" />}
        </button>
        <button
          type="button"
          onClick={openCrop}
          disabled={!isHasPreviewUrl || isBusy}
          title="1:1 · 点这里裁切"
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
        <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" onClick={openCrop} disabled={!isHasPreviewUrl || isBusy}>
          <Crop className="size-3" />
          裁切
        </Button>
        <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" onClick={() => setIsShowPaste(true)} disabled={isBusy}>
          <Link2 className="size-3" />
          换封面
        </Button>
        {isDirty && (
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground" onClick={onReset} disabled={isBusy}>还原封面</Button>
        )}
      </div>

      {!isCoverSet && <p className="text-xs leading-relaxed text-amber-700">这篇的封面没有素材 id，保存前先「换封面」贴一个。</p>}
      {isCoverSet && !isHasPreviewUrl && <p className="text-xs leading-relaxed text-muted-foreground">封面已换成素材库里的图，没给地址，看不到预览。</p>}

      <PasteCoverDialog isOpen={isShowPaste} onOpenChange={setIsShowPaste} onApply={onChangeCover} />

      <Dialog open={isShowCrop} onOpenChange={setIsShowCrop}>
        <DialogContent aria-describedby={undefined} className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-1.5"><ImageIcon className="size-4" />封面裁切</DialogTitle>
            <DialogDescription>同一张原图裁两个框：2.35:1（900×383）是文章封面，1:1（383×383）用于分享卡片与列表缩略。</DialogDescription>
          </DialogHeader>
          {/* 两列宽度按 2.35 : 1 分配、不加内边距——窗格比例即裁切比例，所以两档自然等高 */}
          <div className="grid grid-cols-1 items-start gap-4 md:[grid-template-columns:2.35fr_1fr]">
            <div className="min-w-0">
              <CoverCropEditor
                label="文章封面"
                description="900 × 383"
                aspect={2.35}
                url={thumbUrl}
                crop={draftMain}
                onChange={setDraftMain}
              />
            </div>
            <div className="min-w-0">
              <CoverCropEditor
                label="分享卡片与列表"
                description="383 × 383"
                aspect={1}
                url={thumbUrl}
                crop={draftSquare}
                onChange={setDraftSquare}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">取消</Button>
            </DialogClose>
            <Button onClick={saveCrop}>用这组裁剪</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

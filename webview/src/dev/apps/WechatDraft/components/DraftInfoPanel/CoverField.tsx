/** @jsxImportSource react */
/**
 * 「封面」：两档预览（2.35:1 与 1:1，两图等高，随栏宽自适应）+「配置封面图」弹窗。
 * 预览的排版照文章预览页右栏的做法（`flex-[2.35_1_0%]` 对 `flex-1`）。
 * 弹窗（`CoverPickerDialog`）与文章预览页是同一个壳：封面只能从素材库里挑（微信的封面字段只认永久素材 id，
 * 手填对人不友好，不给填），选完在两档裁切里定框。上传图片是素材库页的活，这里不传图。
 * 没有「移除封面」：微信的图文必须带封面，公众平台自己也不给移除，要换只能换一张。
 * 弹窗里的改动点「确认」才记进这一篇的未保存修改，点「保存修改」才整篇写进微信。
 */
import { useState } from 'react'
import { Crop, Image as ImageIcon } from 'lucide-react'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { draftCoverStyle } from '../../draftCover'
import type { I_PendingCover } from '../../store/useWechatDraftStore'
import CoverPickerDialog, { type I_CoverPickResult } from './CoverPickerDialog'
import { COVER_RATIO_MAIN, COVER_RATIO_SQUARE } from './coverCrops'

interface I_CoverFieldProps {
  /** 当前的公众号：列素材库、按素材 id 取原图都用它 */
  account: I_WechatApiAccount | undefined
  /** 现在的封面（预览用的地址是原图；原稿自己的封面进弹窗时另取原图） */
  cover: I_PendingCover
  /** 这个地址是不是原稿带的（微信裁过的那张）：是的话进弹窗先按素材 id 取原图 */
  isThumbDerived: boolean
  /** 封面落定了没有：原稿自己带封面素材，或者已经选了素材库的图。没落定微信不让保存 */
  isCoverSet: boolean
  isWriting: boolean
  /** 有没保存的封面改动（换过图 / 改过裁剪） */
  isDirty: boolean
  onConfirm: (result: I_CoverPickResult) => void
  onReset: () => void
}

export default function CoverField({ account, cover, isThumbDerived, isCoverSet, isWriting, isDirty, onConfirm, onReset }: I_CoverFieldProps) {
  const [isShowConfig, setIsShowConfig] = useState(false)
  const thumbUrl = cover.previewUrl

  const isHasPreviewUrl = thumbUrl !== ''
  const isBusy = isWriting
  const previewClass = 'relative overflow-hidden rounded-md bg-muted ring-1 ring-border/70 transition-shadow hover:ring-primary/60 disabled:pointer-events-none disabled:opacity-60'

  return (
    <div className="space-y-2">
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => setIsShowConfig(true)}
          disabled={isBusy}
          title="2.35:1 · 点这里配置封面"
          className={cn(previewClass, 'flex-[2.35_1_0%]')}
          style={{ aspectRatio: '2.35 / 1' }}
        >
          <span className="absolute inset-0" style={draftCoverStyle({ thumbUrl, crops: cover.crops }, COVER_RATIO_MAIN)} />
          {!isHasPreviewUrl && <ImageIcon className="absolute inset-0 m-auto size-5 text-muted-foreground/50" />}
        </button>
        <button
          type="button"
          onClick={() => setIsShowConfig(true)}
          disabled={isBusy}
          title="1:1 · 点这里配置封面"
          className={cn(previewClass, 'flex-1')}
          style={{ aspectRatio: '1 / 1' }}
        >
          <span className="absolute inset-0" style={draftCoverStyle({ thumbUrl, crops: cover.crops }, COVER_RATIO_SQUARE)} />
        </button>
      </div>

      {/* 两档各挂一行小字（比例 + 用途）：光看两个框不知道方的那张是用在哪的 */}
      <div className="flex select-none items-center gap-2 text-[11px] leading-4 text-muted-foreground">
        <span className="flex-[2.35_1_0%] truncate">2.35:1 · 文章封面</span>
        <span className="flex-1 truncate">1:1 · 分享卡片</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" onClick={() => setIsShowConfig(true)} disabled={isBusy}>
          <Crop className="size-3" />
          配置封面图
        </Button>
        {isDirty && (
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground" onClick={onReset} disabled={isBusy}>还原封面</Button>
        )}
      </div>

      {!isCoverSet && <p className="text-xs leading-relaxed text-amber-700 select-none">这篇没有封面，保存前先配一个。</p>}
      {isCoverSet && !isHasPreviewUrl && <p className="text-xs leading-relaxed text-muted-foreground select-none">封面换了，但图没取到，看不到预览。</p>}

      <CoverPickerDialog
        isOpen={isShowConfig}
        onOpenChange={setIsShowConfig}
        account={account}
        cover={cover}
        isThumbDerived={isThumbDerived}
        onConfirm={(result) => {
          onConfirm(result)
          setIsShowConfig(false)
        }}
      />
    </div>
  )
}

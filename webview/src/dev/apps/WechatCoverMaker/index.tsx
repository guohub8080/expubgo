/** @jsxImportSource react */
/**
 * 微信封面制作 —— 两档分开做，拼成一张长图。
 * 版面是站长 2026-12-08 从几版样稿里挑定的「三张卡片」，竖着三行：
 *   第一行是公众号页头——选公众号，一个账号都没有就是「添加公众号」（上传素材库、从素材库选图都归它名下）；
 *   第二行两张裁切卡并排：2.35:1 与 1:1，各用各的图、各裁各的（图不动、框动）；
 *   第三行成品卡：左右无缝相接的 3.35:1 长图，可以保存本地、复制到剪贴板、上传素材库——
 *   传进素材库后在草稿箱里选它当封面，两档自动取左段 / 右段。
 * 卡片按组件自己的组合规矩来（抬头 / 内容 / 底栏），间距用 flex + gap，不手拼卡片里的样式。
 * 尺寸：成品高度不低于官方标准的 383，两格裁剪区不足的放大、超过的维持原分辨率（算法在 compose.ts）。
 * 微信图的像素只有桌面版取得到（图床不给跨域许可）：浏览器里微信图看得见、导不出，本地图片在哪儿都能拼；
 * 浏览器里没有公众号接口，页头也就不出现。
 */
import { useMemo } from 'react'
import { useAtomValue } from 'jotai'
import { defaultTo } from 'es-toolkit/compat'
import { isDesktopRuntime } from '@dev/desktop'
import WechatAccountHeader from '@dev/components/wechatAccount/WechatAccountHeader'
import { activeWechatAccountIdAtom, wechatApiAccountsAtom } from '@apps/WechatSettings/store/configStore'
import { COVER_LEFT_ASPECT } from './compose'
import { slotBlockedReason } from './slotImage'
import { segmentOf, useComposedCover } from './hooks/useComposedCover'
import { useCoverSlot } from './hooks/useCoverSlot'
import CoverSlotCard from './components/CoverSlotCard'
import CoverResultPanel from './components/CoverResultPanel'

export default function WechatCoverMaker() {
  const accounts = useAtomValue(wechatApiAccountsAtom)
  const activeAccountId = useAtomValue(activeWechatAccountIdAtom)
  /** 成品传到哪个公众号的素材库：上次选的那个；已被移除（或没选过）取第一个 */
  const account = defaultTo(accounts.find((item) => item.id === activeAccountId), accounts[0])

  const left = useCoverSlot({ aspect: COVER_LEFT_ASPECT })
  const right = useCoverSlot({ aspect: 1 })
  const leftSegment = useMemo(() => segmentOf({ image: left.image, crop: left.crop }), [left.image, left.crop])
  const rightSegment = useMemo(() => segmentOf({ image: right.image, crop: right.crop }), [right.image, right.crop])
  const output = useComposedCover({ left: leftSegment, right: rightSegment })

  return (
    <section className="w-full px-4 pt-3 pb-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        {/* 第一行：选公众号（与素材库页同一个页头） */}
        {isDesktopRuntime() && <WechatAccountHeader />}

        {/* 第二行：两张裁切卡并排——都是 2.35:1 的图片框，等宽才等大；窄屏上下排 */}
        <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
          <CoverSlotCard side="left" slot={left} aspect={COVER_LEFT_ASPECT} label="文章封面" description="900 × 383" account={account} />
          <CoverSlotCard side="right" slot={right} aspect={1} label="分享卡片与列表" description="383 × 383" account={account} />
        </div>

        {/* 第三行：成品卡（预览在左，两段尺寸在右，底栏是三个出口） */}
        <CoverResultPanel
          output={output}
          left={leftSegment}
          right={rightSegment}
          leftHint={slotBlockedReason({ image: left.image, isLoading: left.isLoading, failure: left.failure })}
          rightHint={slotBlockedReason({ image: right.image, isLoading: right.isLoading, failure: right.failure })}
          account={account}
        />
      </div>
    </section>
  )
}

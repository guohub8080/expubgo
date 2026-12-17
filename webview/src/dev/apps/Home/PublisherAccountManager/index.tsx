import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAtomValue, useSetAtom } from 'jotai'
import { Plus } from 'lucide-react'
import { defaultTo, has } from 'es-toolkit/compat'
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils'
import { isDesktopRuntime } from '@dev/desktop'
import { fetchDraftCount } from '@dev/wechatApi'
import NetworkStatusCard from '@dev/apps/Home/NetworkStatusCard'
import { WechatMpIcon } from '@apps/WechatSettings/icon'
import {
  VIRTUAL_DEMO_WECHAT_ACCOUNT,
  VIRTUAL_DEMO_WECHAT_ACCOUNT_ID,
  activeWechatAccountIdAtom,
  isVirtualWechatDemoHiddenAtom,
  isVirtualWechatDemoVisible,
  resolveWechatBookAppearance,
  wechatApiAccountsAtom,
  wechatDraftCountCacheAtom,
} from '@apps/WechatSettings/store/configStore'
import { VirtualDemoAvatar } from '@apps/WechatDraft/VirtualDemoAvatar'
import { VIRTUAL_DEMO_DRAFT_COUNT } from '@apps/WechatDraft/virtualDemo'
import routerPaths from '@dev/router/paths'
import googleColors from '@dev/styles/static/googleColors.ts'
import { wechatManageCards } from '../cardsConfig'

const isWebImageUrl = (value: string): boolean => /^https?:\/\//i.test(value)

/** 判断 6 位十六进制封面色是否为深色（用于自动反白封面上的小篇数数字） */
function isDarkHexColor(hex: string): boolean {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim())
  if (isNil(match)) return false
  const value = Number.parseInt(match[1], 16)
  const r = (value >> 16) & 255
  const g = (value >> 8) & 255
  const b = value & 255
  return (r * 299 + g * 587 + b * 114) / 1000 < 145
}

export default function PublisherAccountManager() {
  const navigate = useNavigate()
  const accounts = useAtomValue(wechatApiAccountsAtom)
  const isVirtualDemoHidden = useAtomValue(isVirtualWechatDemoHiddenAtom)
  const setActiveAccountId = useSetAtom(activeWechatAccountIdAtom)
  const draftCountCache = useAtomValue(wechatDraftCountCacheAtom)
  const setDraftCountCache = useSetAtom(wechatDraftCountCacheAtom)

  useEffect(() => {
    if (accounts.length === 0 || !isDesktopRuntime()) return
    let isCancelled = false
    void Promise.all(
      accounts.map(async (account) => {
        const result = await fetchDraftCount({ account })
        if ('error' in result) return null
        return [account.id, result.value] as const
      }),
    ).then((entries) => {
      if (isCancelled) return
      const validEntries = entries.filter(isNotNil)
      if (validEntries.length === 0) return
      setDraftCountCache((prev) => {
        const next: Record<string, number> = { ...prev }
        let isChanged = false
        for (const [id, count] of validEntries) {
          if (next[id] !== count) {
            next[id] = count
            isChanged = true
          }
        }
        return isChanged ? next : prev
      })
    })
    return () => {
      isCancelled = true
    }
  }, [accounts, setDraftCountCache])

  const handleOpenAccountDraft = (accountId: string) => {
    setActiveAccountId(accountId)
    navigate(`/${routerPaths.wechatDraft}`)
  }

  const isShowVirtualDemo = isVirtualWechatDemoVisible({
    realAccountCount: accounts.length,
    isHidden: isVirtualDemoHidden,
  })
  const virtualAppearance = resolveWechatBookAppearance({
    account: VIRTUAL_DEMO_WECHAT_ACCOUNT,
    fallbackIndex: 0,
  })

  return (
    <div className="flex flex-col items-center gap-8 mt-8">
      {/* 微信公众号专区提示胶囊 + 未连接内容源胶囊 */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary">
          <WechatMpIcon className="w-3.5 h-3.5" />
          <span className="text-xs font-medium">微信公众号专区</span>
        </div>
        <NetworkStatusCard />
      </div>

      {/* 微信账号书本卡片（125×155 竖版比例）：虚拟模拟样例默认排在第一位，有真实账号（总数 > 1）后可点进隐藏 */}
      <div className="flex flex-wrap justify-center gap-x-12 gap-y-16 pb-10">
        {isShowVirtualDemo && (
          <BookCard
            key={VIRTUAL_DEMO_WECHAT_ACCOUNT_ID}
            variant="account"
            onClick={() => handleOpenAccountDraft(VIRTUAL_DEMO_WECHAT_ACCOUNT_ID)}
            initial="示"
            name={VIRTUAL_DEMO_WECHAT_ACCOUNT.name}
            avatar={
              <div className="h-full w-full overflow-hidden" style={{ borderRadius: virtualAppearance.avatarRadius }}>
                <VirtualDemoAvatar />
              </div>
            }
            avatarRadius={virtualAppearance.avatarRadius}
            spineColors={virtualAppearance.spine}
            coverColors={virtualAppearance.cover}
            textColor={virtualAppearance.textColor}
            coverCount={VIRTUAL_DEMO_DRAFT_COUNT}
            bottomLabel={`${VIRTUAL_DEMO_WECHAT_ACCOUNT.name} · 模拟`}
            title={
              accounts.length > 0
                ? '点击查看虚拟模拟样例（进入后可隐藏）'
                : '点击体验虚拟模拟样例草稿箱'
            }
          />
        )}

        {accounts.map((account, index) => {
          const appearance = resolveWechatBookAppearance({ account, fallbackIndex: index })
          const avatarUrl = defaultTo(account.avatarUrl, '').trim()
          const usableAvatar = avatarUrl !== '' && isWebImageUrl(avatarUrl) ? avatarUrl : void 0
          const displayName = account.name.trim() !== '' ? account.name : account.appId
          const initial = defaultTo(displayName[0], '微')
          const draftCount = has(draftCountCache, account.id) ? draftCountCache[account.id] : null

          return (
            <BookCard
              key={account.id}
              variant="account"
              onClick={() => handleOpenAccountDraft(account.id)}
              initial={initial}
              name={displayName}
              avatar={usableAvatar}
              avatarRadius={appearance.avatarRadius}
              spineColors={appearance.spine}
              coverColors={appearance.cover}
              textColor={appearance.textColor}
              coverCount={draftCount}
              bottomLabel={displayName}
              title={`进入「${displayName}」草稿箱`}
            />
          )
        })}

        {accounts.length === 0 && (
          <button
            type="button"
            onClick={() => navigate(`/${routerPaths.wechatSettings}`)}
            title="前往微信公众号配置添加账号"
            className="group relative flex flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-border bg-card/60 px-2 text-center text-muted-foreground transition-all duration-300 hover:border-primary/50 hover:bg-accent/50 hover:text-foreground cursor-pointer"
            style={{ width: 125, height: 155 }}
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
              <Plus className="size-5" />
            </span>
            <span className="text-xs font-medium leading-tight">添加公众号</span>
            <span className="text-[11px] text-muted-foreground/80 leading-tight">配置后直达草稿箱</span>
          </button>
        )}
      </div>

      {/* 微信公众号专区核心入口：公众号配置、云端素材库、云端/本地草稿箱、封面制作（与下方工具卡片同宽同韵律） */}
      <div className="flex flex-wrap justify-center gap-3 w-full max-w-5xl">
        {wechatManageCards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => navigate(`/${card.href.replace(/^#?\/?/, '')}`)}
            className="group w-[280px] rounded-lg border border-border bg-card backdrop-blur-sm p-4 text-left shadow-sm transition-all duration-300 hover:border-border/80 hover:shadow-xl hover:scale-[1.02] cursor-pointer"
          >
            <div className="flex items-center gap-3 h-full">
              <div
                className="shrink-0 w-10 h-10 flex items-center justify-center transition-transform duration-300 group-hover:scale-110"
                style={{ color: card.color }}
              >
                {card.icon}
              </div>
              <div className="flex flex-col gap-1 flex-1 justify-center">
                <p className="m-0 font-normal text-base text-foreground">{card.title}</p>
                <p className="m-0 text-muted-foreground text-sm">{card.description}</p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

export function BookCard({
  onClick,
  initial,
  name,
  avatar,
  spineColors,
  coverColors,
  avatarRadius,
  textColor,
  articleCount,
  badge,
  variant = 'classic',
  coverCount,
  bottomLabel,
  title,
}: {
  onClick: () => void
  initial: string
  name: string | string[]
  avatar?: string | React.ReactNode
  spineColors: [string, string]
  coverColors: [string, string]
  avatarRadius?: string
  textColor?: string
  articleCount?: number
  badge?: React.ReactNode
  /** classic：封面印发布者名 + 书底文章数（供文章预览侧栏）；account：同比例 125×155，封面内上头像+下小篇数，书底显示账号名 */
  variant?: 'classic' | 'account'
  /** account 形态封面上显示的草稿篇数；null 表示未拉取到（显示 --） */
  coverCount?: number | null
  /** account 形态书本外部下方展示的账号名称 */
  bottomLabel?: string
  title?: string
}) {
  const spineGrad = `linear-gradient(to bottom, ${spineColors[0]}, ${spineColors[1]})`
  const coverGrad = `linear-gradient(to bottom right, ${coverColors[0]}, ${coverColors[1]})`
  const [isHovered, setIsHovered] = useState(false)
  const [isAvatarBroken, setIsAvatarBroken] = useState(false)

  useEffect(() => {
    setIsAvatarBroken(false)
  }, [avatar])

  const isAccount = variant === 'account'
  const isStringAvatarUsable = isString(avatar) && avatar !== '' && !isAvatarBroken
  const resolvedCount = defaultTo(articleCount, 0)
  const avatarSizeClass = isAccount ? 'w-[70px] h-[70px]' : 'w-[64px] h-[64px]'
  const isDarkCover = isDarkHexColor(coverColors[1])
  const formattedCoverCount = isNil(coverCount)
    ? '--'
    : coverCount > 999
      ? '999+'
      : String(coverCount)

  return (
    <div
      onClick={onClick}
      title={title}
      className="group cursor-pointer relative"
      style={{ width: 125, height: 155 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* 纸页梯形 - 左窄右宽透视 */}
      <div
        className="transition-all duration-300"
        style={{
          position: 'absolute',
          top: 2,
          left: 0,
          width: 129,
          height: 151,
          background: 'linear-gradient(to bottom right, rgba(255,255,255,0.9), rgba(255,255,255,0.4))',
          borderRadius: 10,
          border: '1px solid var(--color-border)',
          boxShadow: isHovered ? '4px 6px 12px rgba(0,0,0,0.1)' : '2px 3px 6px rgba(0,0,0,0.06)',
          transform: isHovered
            ? 'perspective(500px) rotateY(-5deg) translateX(5px)'
            : 'perspective(500px) rotateY(-5deg) translateY(2px)',
          transformOrigin: '0% 50%',
        }}
      />
      {/* 中间页 - hover时从两页之间探出 */}
      <div
        className="transition-all duration-300"
        style={{
          position: 'absolute',
          top: 1.5,
          left: 0.5,
          width: 128,
          height: 152,
          // 纯白底（横线在内层 div 上，便于左右留白、被封面完全遮住）
          backgroundColor: 'rgb(255,255,255)',
          borderRadius: 10,
          border: '1px solid var(--color-border)',
          zIndex: 6,
          transform: isHovered
            ? 'perspective(400px) rotateY(-14deg) rotateZ(6deg) scale(0.9) translateX(18px) translateY(-7px)'
            : 'perspective(500px) rotateY(-2deg) rotateZ(0.3deg)',
          transformOrigin: '0% 50%',
          boxShadow: isHovered ? '2px 3px 8px rgba(0,0,0,0.08)' : '1px 1px 3px rgba(0,0,0,0.03)',
        }}
      >
        {/* 横线纹理区域 - 限制在中间，左右留 paddingX，被封面遮住时不外露 */}
        <div
          style={{
            position: 'absolute',
            top: 10,
            bottom: 10,
            left: 14,
            right: 6,
            // 笔记本横线：灰色，每 14px 一条。先画 1px 线再留 13px 间隔，确保第一条线紧贴顶部
            backgroundImage: 'repeating-linear-gradient(to bottom, rgba(110, 110, 110, 0.16) 0px, rgba(110, 110, 110, 0.16) 1px, transparent 1px, transparent 14px)',
          }}
        />
        {/* 左侧装订孔（红色竖线，模拟活页本打孔线） */}
        <div
          style={{
            position: 'absolute',
            left: 6,
            top: 0,
            bottom: 0,
            width: 1,
            background: 'rgba(220, 38, 38, 0.25)',
          }}
        />
      </div>
      {/* 封面层 */}
      <div
        className={cn(
          'absolute top-0 left-0',
          'rounded-xl overflow-hidden',
          'flex flex-col',
          'border transition-all duration-300',
          'z-10',
          'border-border',
        )}
        style={{
          background: coverGrad,
          width: 125,
          height: 155,
          boxShadow: isHovered ? '0 2px 8px rgba(0,0,0,0.12)' : 'none',
          transform: isHovered
            ? 'translateY(0px) perspective(700px) rotateY(-25deg) '
            : 'none',
          transformOrigin: '0% 50%',
        }}
      >
        {/* 书脊 */}
        <div className="absolute left-0 top-0 bottom-0 w-[8px] z-10" style={{ background: spineGrad }}>
          <div className="absolute top-[20%] left-1.5 right-1 h-px bg-white/25" />
          <div className="absolute top-[50%] left-1.5 right-1 h-px bg-white/25" />
          <div className="absolute top-[80%] left-1.5 right-1 h-px bg-white/25" />
        </div>
        {/* 书脊分界线 */}
        <div className="absolute left-[8px] top-0 bottom-0 w-px bg-black/8 dark:bg-white/10 z-[2]" />
        {/* 封面内虚线 */}
        <div
          className="absolute top-2 bottom-2 left-[12px] w-[2px] pointer-events-none z-[3]"
          style={{ background: 'repeating-linear-gradient(to bottom, rgba(0,0,0,0.08) 0px, rgba(0,0,0,0.08) 5px, transparent 5px, transparent 10px)' }}
        />
        {/* 微信书封右下角半透明灰色微信图标（紧贴右下角安全区，不遮挡居中篇数与头像） */}
        {isAccount && (
          <svg
            aria-hidden
            viewBox="40 260 840 700"
            xmlns="http://www.w3.org/2000/svg"
            className="pointer-events-none absolute right-[7px] bottom-[7px] z-[4] h-[18px] w-[21px] select-none"
            style={{
              color: isDarkCover ? 'rgba(226, 232, 240, 0.22)' : 'rgba(100, 116, 139, 0.22)',
            }}
          >
            <path
              fill="currentColor"
              d="M614.4 461.129143C589.933714 343.771429 470.454857 267.849143 328.667429 267.849143 170.605714 267.849143 40.228571 377.014857 40.228571 513.901714c0 79.872 43.885714 145.042286 115.712 193.828572l-29.257142 87.990857 101.010285-50.541714c35.876571 6.546286 65.206857 14.628571 101.046857 14.628571a159.890286 159.890286 0 0 0 27.684572-1.609143 246.052571 246.052571 0 0 1-8.118857-60.306286c-1.645714-127.085714 129.28-236.909714 266.166857-236.909714m-178.176-69.485714a35.876571 35.876571 0 0 1 0 71.716571c-21.174857 0-43.885714-14.628571-43.885714-35.84 1.609143-22.820571 22.820571-35.876571 43.885714-35.876571zM234.057143 463.396571c-21.211429 0-43.885714-14.628571-43.885714-35.84s21.174857-35.876571 43.885714-35.876571a34.230857 34.230857 0 0 1 35.84 35.876571c1.609143 21.174857-13.056 35.84-35.84 35.84z"
            />
            <path
              fill="currentColor"
              d="M873.289143 702.171429c0-115.712-115.675429-208.457143-244.443429-208.457143-136.850286 0-246.052571 94.500571-246.052571 208.457143 0 115.712 107.556571 208.457143 246.052571 208.457142 29.257143 0 57.051429-6.509714 86.381715-14.628571l79.835428 43.885714-21.174857-71.716571c57.051429-43.885714 99.401143-102.656 99.401143-166.217143z m-324.278857-37.485715c-14.628571 0-29.257143-14.628571-29.257143-29.257143s14.628571-29.257143 29.257143-29.257142c21.174857 0 35.84 14.628571 35.84 29.257142 0 16.310857-14.628571 29.257143-35.84 29.257143z m158.061714 0c-14.628571 0-29.257143-14.628571-29.257143-29.257143s14.628571-29.257143 29.257143-29.257142c21.174857 0 35.84 14.628571 35.84 29.257142 0 16.310857-14.628571 29.257143-35.84 29.257143z"
            />
          </svg>
        )}
        {/* 头像 */}
        <div
          className={cn(
            'flex flex-col items-center relative z-10 pl-[8px]',
            isAccount ? 'pt-[20px]' : 'h-[88px] justify-end pb-1',
          )}
        >
          {isStringAvatarUsable ? (
            <img
              src={avatar}
              alt={isString(name) ? name : name.join('')}
              className={cn(avatarSizeClass, 'object-cover group-hover:scale-105 transition-transform duration-300')}
              style={{ borderRadius: defaultTo(avatarRadius, 0) }}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setIsAvatarBroken(true)}
            />
          ) : isNotNil(avatar) && !isString(avatar) ? (
            <div
              className={cn(avatarSizeClass, 'group-hover:scale-105 transition-transform duration-300')}
              style={{ borderRadius: defaultTo(avatarRadius, 0) }}
            >
              {avatar}
            </div>
          ) : (
            <div
              className={cn(
                avatarSizeClass,
                'flex items-center justify-center text-white text-2xl font-medium group-hover:scale-105 transition-transform duration-300',
              )}
              style={{ background: spineGrad, borderRadius: defaultTo(avatarRadius, 0) }}
            >
              {initial}
            </div>
          )}
        </div>
        {/* 封面下半区：account 形态靠下放草稿箱图标与篇数数字；classic 形态继续显示发布者名称 */}
        {isAccount ? (
          <div className="flex-1 flex items-end justify-center relative z-10 pl-[8px] pb-3">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums"
              style={{
                color: isDarkCover ? 'rgba(248, 250, 252, 0.88)' : 'rgba(51, 65, 85, 0.82)',
                backgroundColor: isDarkCover ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.06)',
              }}
            >
              <svg
                className="size-3 shrink-0 opacity-80"
                viewBox="0 0 1024 1024"
                fill="currentColor"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden
              >
                <path d="M833.5 608V65H191.9v543H64.3v351.7h896V608H833.5zM255.9 129h513.6v479H657.4l-68.9 127.8h-152l-67-127.8H255.9V129z m640.4 766.7h-768V672h202.5l66.9 127.8h228.9l69-127.8h200.8v223.7z" />
                <path d="M355 228.7h319.2v64H355zM355 416.2h253.6v64H355z" />
              </svg>
              <span>{formattedCoverCount}</span>
            </span>
          </div>
        ) : (
          <div
            className="px-2 flex-1 flex items-center justify-center text-center relative z-10 ml-[6px]"
            style={{ color: defaultTo(textColor, googleColors.gray900) }}
          >
            {!isString(name) ? (
              <div className="flex flex-col leading-snug max-w-full">
                {name.map((line, i) => (
                  <span key={i} className="text-sm font-normal truncate max-w-full">
                    {line}
                  </span>
                ))}
              </div>
            ) : (
              <span
                className={cn(
                  'font-normal leading-snug line-clamp-2 break-words w-full',
                  name.length <= 4 ? 'text-base' : 'text-sm',
                )}
              >
                {name}
              </span>
            )}
          </div>
        )}
      </div>

      {/* 书本外底部区：account 形态放轻质展台铭牌；classic 形态继续放底部角标/文章数 */}
      <div className={cn('absolute left-0 right-0 flex justify-center', isAccount ? 'top-[166px]' : '-bottom-8')}>
        {isAccount ? (
          <span
            className="inline-flex max-w-[144px] items-center rounded-full border border-border/75 bg-card/90 px-3 py-0.5 text-[12px] font-medium text-foreground/90 shadow-2xs backdrop-blur-xs transition-all duration-300 group-hover:border-primary/45 group-hover:text-foreground group-hover:shadow-sm"
            title={defaultTo(bottomLabel, isString(name) ? name : name.join(''))}
          >
            <span className="truncate leading-5">
              {defaultTo(bottomLabel, isString(name) ? name : name.join(''))}
            </span>
          </span>
        ) : isNotNil(badge) ? (
          badge
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            {resolvedCount > 999 ? '999+' : resolvedCount}
          </span>
        )}
      </div>
    </div>
  )
}

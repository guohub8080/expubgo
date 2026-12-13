import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAtomValue, useSetAtom } from 'jotai'
import { ChevronRight, FileStack, Plus } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil, isString } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils'
import NetworkStatusCard from '@dev/apps/Home/NetworkStatusCard'
import { WechatMpIcon } from '@apps/WechatSettings/icon'
import {
  activeWechatAccountIdAtom,
  wechatApiAccountsAtom,
} from '@apps/WechatSettings/store/configStore'
import routerPaths from '@dev/router/paths'
import googleColors from '@dev/styles/static/googleColors.ts'

const AVATAR_FALLBACK_GRADIENTS: [string, string][] = [
  ['#16a34a', '#059669'],
  ['#0284c7', '#2563eb'],
  ['#7c3aed', '#6366f1'],
  ['#d97706', '#ea580c'],
  ['#db2777', '#e11d48'],
]

const isWebImageUrl = (value: string): boolean => /^https?:\/\//i.test(value)

function WechatAccountCard({
  name,
  initial,
  avatarUrl,
  fallbackGradient,
  onClick,
}: {
  name: string
  initial: string
  avatarUrl?: string
  fallbackGradient: [string, string]
  onClick: () => void
}) {
  const [isAvatarBroken, setIsAvatarBroken] = useState(false)

  useEffect(() => {
    setIsAvatarBroken(false)
  }, [avatarUrl])

  const isAvatarUsable = isString(avatarUrl) && avatarUrl !== '' && !isAvatarBroken

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-3.5 w-[280px] rounded-xl border border-border bg-card backdrop-blur-sm px-4 py-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md cursor-pointer"
    >
      {isAvatarUsable ? (
        <img
          src={avatarUrl}
          alt={name}
          className="size-11 shrink-0 rounded-xl object-cover ring-1 ring-border/60 transition-transform duration-200 group-hover:scale-105"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setIsAvatarBroken(true)}
        />
      ) : (
        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-base font-semibold text-white transition-transform duration-200 group-hover:scale-105"
          style={{
            background: `linear-gradient(135deg, ${fallbackGradient[0]}, ${fallbackGradient[1]})`,
          }}
        >
          {initial}
        </span>
      )}

      <div className="min-w-0 flex-1 flex flex-col gap-0.5">
        <span className="text-[15px] font-medium text-foreground truncate">{name}</span>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <FileStack className="size-3 shrink-0" />
          <span>进入草稿箱</span>
        </span>
      </div>

      <ChevronRight className="size-4 shrink-0 text-muted-foreground/45 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
    </button>
  )
}

export default function PublisherAccountManager() {
  const navigate = useNavigate()
  const accounts = useAtomValue(wechatApiAccountsAtom)
  const setActiveAccountId = useSetAtom(activeWechatAccountIdAtom)

  const handleOpenAccountDraft = (accountId: string) => {
    setActiveAccountId(accountId)
    navigate(`/${routerPaths.wechatDraft}`)
  }

  const isEmpty = accounts.length === 0

  return (
    <div className="flex flex-col items-center gap-6 mt-6">
      {/* 微信公众号管理提示胶囊 + 未连接内容源胶囊 */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary">
          <WechatMpIcon className="w-3.5 h-3.5" />
          <span className="text-xs font-medium">微信公众号管理</span>
        </div>
        <NetworkStatusCard />
      </div>

      {/* 公众号卡片列表：与下方工具卡片统一 280px 宽与间距；点击账号直达对应微信草稿箱 */}
      <div className="flex flex-wrap justify-center gap-3 w-full max-w-5xl">
        {accounts.map((account, index) => {
          const fallbackGradient =
            AVATAR_FALLBACK_GRADIENTS[index % AVATAR_FALLBACK_GRADIENTS.length]
          const avatarUrl = defaultTo(account.avatarUrl, '').trim()
          const usableAvatar = avatarUrl !== '' && isWebImageUrl(avatarUrl) ? avatarUrl : void 0
          const displayName = account.name.trim() !== '' ? account.name : account.appId
          const initial = defaultTo(displayName[0], '微')

          return (
            <WechatAccountCard
              key={account.id}
              name={displayName}
              initial={initial}
              avatarUrl={usableAvatar}
              fallbackGradient={fallbackGradient}
              onClick={() => handleOpenAccountDraft(account.id)}
            />
          )
        })}

        {/* 末尾常驻虚线卡片：0 账号与多账号共用同一个添加/管理入口 */}
        <button
          type="button"
          onClick={() => navigate(`/${routerPaths.wechatSettings}`)}
          title="前往微信配置添加或管理公众号账号"
          className="group flex items-center gap-3.5 w-[280px] rounded-xl border border-dashed border-border bg-card/50 backdrop-blur-sm px-4 py-3.5 text-left text-muted-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-accent/50 hover:text-foreground cursor-pointer"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-105">
            <Plus className="size-5" />
          </span>
          <div className="min-w-0 flex-1 flex flex-col gap-0.5">
            <span className="text-[15px] font-medium text-foreground/90 truncate">
              {isEmpty ? '添加公众号' : '添加或管理公众号'}
            </span>
            <span className="text-xs text-muted-foreground truncate">
              {isEmpty ? '配置后点击直达草稿箱' : '前往微信配置管理账号'}
            </span>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground/40 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
        </button>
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
}) {
  const spineGrad = `linear-gradient(to bottom, ${spineColors[0]}, ${spineColors[1]})`
  const coverGrad = `linear-gradient(to bottom right, ${coverColors[0]}, ${coverColors[1]})`
  const [isHovered, setIsHovered] = useState(false)
  const [isAvatarBroken, setIsAvatarBroken] = useState(false)

  useEffect(() => {
    setIsAvatarBroken(false)
  }, [avatar])

  const isStringAvatarUsable = isString(avatar) && avatar !== '' && !isAvatarBroken
  const resolvedCount = defaultTo(articleCount, 0)

  return (
    <div
      onClick={onClick}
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
        {/* 封面光泽 */}
        <div className="absolute top-0 right-0 w-1/2 h-1/2 bg-gradient-to-bl from-white/20 to-transparent rounded-tr-xl z-[1]" />
        {/* 封面内虚线 */}
        <div
          className="absolute top-2 bottom-2 left-[12px] w-[2px] pointer-events-none z-[3]"
          style={{ background: 'repeating-linear-gradient(to bottom, rgba(0,0,0,0.08) 0px, rgba(0,0,0,0.08) 5px, transparent 5px, transparent 10px)' }}
        />
        {/* 头像 */}
        <div className="h-[88px] flex flex-col items-center justify-end relative z-10 pb-1 pl-[8px]">
          {isStringAvatarUsable ? (
            <img
              src={avatar}
              alt={isString(name) ? name : name.join('')}
              className="w-[64px] h-[64px] object-cover group-hover:scale-105 transition-transform duration-300"
              style={{ borderRadius: defaultTo(avatarRadius, 0) }}
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setIsAvatarBroken(true)}
            />
          ) : isNotNil(avatar) && !isString(avatar) ? (
            <div
              className="w-[64px] h-[64px] group-hover:scale-105 transition-transform duration-300"
              style={{ borderRadius: defaultTo(avatarRadius, 0) }}
            >
              {avatar}
            </div>
          ) : (
            <div
              className="w-[64px] h-[64px] flex items-center justify-center text-white text-xl font-medium group-hover:scale-105 transition-transform duration-300"
              style={{ background: spineGrad, borderRadius: defaultTo(avatarRadius, 0) }}
            >
              {initial}
            </div>
          )}
        </div>
        {/* 名称 */}
        <div
          className="px-2 flex-1 flex items-center justify-center text-center relative z-10 ml-[6px]"
          style={{ color: defaultTo(textColor, googleColors.gray900) }}
        >
          {!isString(name) ? (
            <div className="flex flex-col leading-snug">
              {name.map((line, i) => (
                <span key={i} className="text-sm font-normal">{line}</span>
              ))}
            </div>
          ) : (
            <span className="text-base font-normal leading-tight truncate w-full">{name}</span>
          )}
        </div>
      </div>

      {/* 底部角标（微信账号显示草稿箱，ArticleViewer 侧栏弹窗继续显示文章数） */}
      <div className="absolute -bottom-8 left-0 right-0 flex justify-center">
        {isNotNil(badge) ? (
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

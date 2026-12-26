/** @jsxImportSource react */
/**
 * 微信开发者平台入口卡：配置页顶部（full）与 40164 IP 白名单报错卡内（compact）共用，
 * 保持一致的 coss 卡片质感与微信绿操作入口，适配全量亮暗主题。
 */
import { ArrowUpRight, Fingerprint, KeyRound, Network } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils'
import { WechatDevPlatformIcon } from '../icon'

/** 微信开发者平台：AppSecret 查看与重置、IP 白名单都在这里管理 */
export const WECHAT_DEV_PLATFORM_URL = 'https://developers.weixin.qq.com/platform/'

/** 开发者平台里管理的三样东西（full 形态入口卡上逐项列出） */
const PLATFORM_ITEMS = [
  { icon: Fingerprint, label: 'AppID', detail: '开发者 ID' },
  { icon: KeyRound, label: 'AppSecret', detail: '应用密钥' },
  { icon: Network, label: 'IP 白名单', detail: '本机出口 IP' },
]

export interface I_WechatDevPlatformCardProps {
  /** full：配置页完整入口（含 AppID/AppSecret/IP 白名单三标签）；compact：报错卡内紧凑跳转卡 */
  variant?: 'full' | 'compact'
  title?: string
  description?: string
  className?: string
}

export function WechatDevPlatformCard({
  variant,
  title,
  description,
  className,
}: I_WechatDevPlatformCardProps) {
  const mode = defaultTo(variant, 'full')
  const isCompact = mode === 'compact'
  const resolvedTitle = defaultTo(
    title,
    isCompact ? '打开微信开发者平台添加 IP 白名单' : '打开微信开发者平台绑定微信公众号',
  )

  return (
    <a
      href={WECHAT_DEV_PLATFORM_URL}
      target="_blank"
      rel="noreferrer"
      className={cn(
        'group block rounded-xl border border-border bg-card shadow-xs/5 transition-colors hover:border-[#07C160]/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        isCompact ? 'px-3 py-2.5' : 'p-3.5 min-[480px]:p-4',
        className,
      )}
    >
      <div className={cn('flex items-center', isCompact ? 'gap-2.5' : 'gap-3')}>
        <WechatDevPlatformIcon
          className={cn(
            'shrink-0',
            isCompact ? 'size-6' : 'hidden size-7 min-[400px]:block',
          )}
        />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'font-semibold text-foreground',
              isCompact ? 'text-xs leading-4.5' : 'text-sm leading-5',
            )}
          >
            {resolvedTitle}
          </p>
          {isNotNil(description) && description !== '' && (
            <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#07C160] font-medium text-white transition-colors group-hover:bg-[#06ad56]',
            isCompact ? 'h-7 px-2 text-xs' : 'h-8 px-2.5 text-xs',
          )}
        >
          <span className={isCompact ? 'hidden min-[320px]:inline' : 'hidden min-[360px]:inline'}>
            打开
          </span>
          <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>

      {!isCompact && (
        <div className="mt-3 flex flex-wrap gap-2">
          {PLATFORM_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-muted/50 px-2.5 py-1 text-xs"
              >
                <Icon className="size-3.5 shrink-0 text-[#07C160]" />
                <span className="font-medium text-foreground">{item.label}</span>
                <span className="text-[11px] text-muted-foreground">{item.detail}</span>
              </span>
            )
          })}
        </div>
      )}
    </a>
  )
}

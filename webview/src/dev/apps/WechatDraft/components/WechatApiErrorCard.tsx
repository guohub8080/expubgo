/** @jsxImportSource react */
/**
 * 微信接口失败的展示卡：浅红底，一句人话提示；白名单类报错带出的本机出口 IP 可复制；
 * 可重试的场景带一个「重试」。草稿箱的列表与详情共用。
 */
import { useState } from 'react'
import { AlertCircle, CheckCircle2, Copy } from 'lucide-react'
import { toast } from '@shadcn/lib/toast'
import { Alert } from '@shadcn/components/ui/alert.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import type { I_WechatApiFailure } from '@dev/wechatApi'
import { isNotNil } from 'es-toolkit/predicate'

export function WechatApiErrorCard({ failure, onRetry }: { failure: I_WechatApiFailure; onRetry?: () => void }) {
  const [copiedIp, setCopiedIp] = useState<string | null>(null)
  const copyIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip)
      setCopiedIp(ip)
      setTimeout(() => setCopiedIp(null), 1500)
    } catch {
      toast.error('复制失败')
    }
  }
  return (
    <Alert variant="error" className="block space-y-3 p-3.5">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-error-foreground" />
        <p className="text-sm leading-relaxed font-medium text-error-foreground">{failure.hint}</p>
      </div>
      {failure.ips.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground select-none">本机出口 IP</p>
          {failure.ips.map((ip) => (
            <div key={ip} className="flex items-center gap-2 rounded-lg border border-border/70 bg-control px-2.5 py-1.5">
              <span className="w-9 shrink-0 text-center font-mono text-[10px] font-medium text-muted-foreground select-none">
                {ip.includes(':') ? 'IPv6' : 'IPv4'}
              </span>
              <code className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">{ip}</code>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => void copyIp(ip)}
                aria-label={`复制 ${ip}`}
                title="复制"
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                {copiedIp === ip ? (
                  <CheckCircle2 className="size-3.5 text-success-foreground" />
                ) : (
                  <Copy className="size-3.5" />
                )}
              </Button>
            </div>
          ))}
        </div>
      )}
      {(isNotNil(onRetry) || failure.raw !== '') && (
        <div className="flex items-center gap-3">
          {isNotNil(onRetry) && (
            <Button size="xs" variant="outline" onClick={onRetry}>
              重试
            </Button>
          )}
          {failure.raw !== '' && (
            <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground" title={failure.raw}>
              {failure.raw}
            </span>
          )}
        </div>
      )}
    </Alert>
  )
}

/** @jsxImportSource react */
/**
 * 微信接口失败的统一 coss Alert 展示卡：
 * - 严格基于 coss Alert / AlertTitle / AlertDescription / AlertAction / Badge / Button 原语；
 * - 40164 IP 白名单类报错带出本机出口 IP 列表（单条/全部一键复制）并直接复用「微信开发者平台」入口卡；
 * - 草稿箱列表/详情、素材库与微信配置验证弹窗全站共用，消除重复实现。
 */
import { useState } from 'react'
import { AlertCircle, Check, ChevronRight, Copy, RefreshCw } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { toast } from '@shadcn/lib/toast'
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from '@shadcn/components/ui/alert.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { WechatDevPlatformCard } from '@apps/WechatSettings/components/WechatDevPlatformCard'
import type { I_WechatApiFailure } from '@dev/wechatApi'

export function WechatApiErrorCard({
  failure,
  onRetry,
}: {
  failure: I_WechatApiFailure
  onRetry?: () => void
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const hasIps = failure.ips.length > 0
  const hasRetry = isNotNil(onRetry)
  const hasRaw = failure.raw !== ''

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      toast.success(`已复制${label}`)
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev))
      }, 1500)
    } catch {
      toast.error('复制失败')
    }
  }

  return (
    <Alert variant="error" className="gap-y-2.5 p-3.5 shadow-xs/5">
      <AlertCircle />
      <AlertTitle className="text-error-foreground">{failure.hint}</AlertTitle>

      {hasRetry && !hasIps && (
        <AlertAction>
          <Button
            type="button"
            size="xs"
            variant="outline"
            className="bg-card"
            onClick={onRetry}
          >
            <RefreshCw className="size-3" />
            重试
          </Button>
        </AlertAction>
      )}

      {(hasIps || hasRaw) && (
        <AlertDescription className="col-span-full gap-2.5 [svg~&]:col-start-1">
          {hasIps && (
            <>
              <div className="overflow-hidden rounded-xl border border-border/80 bg-card shadow-xs/5">
                <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-muted/35 px-3 py-1.5">
                  <span className="text-[11px] font-medium text-muted-foreground select-none">
                    本机出口 IP
                  </span>
                  {failure.ips.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      className="h-5 gap-1 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                      onClick={() => void copyText('__all__', failure.ips.join('\n'), '全部 IP')}
                    >
                      {copiedKey === '__all__' ? (
                        <Check className="size-3 text-success-foreground" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      复制全部
                    </Button>
                  )}
                </div>

                <div className="divide-y divide-border/60">
                  {failure.ips.map((ip) => {
                    const isCopied = copiedKey === ip
                    return (
                      <div key={ip} className="flex items-center gap-2 px-3 py-2">
                        <Badge
                          variant="secondary"
                          size="sm"
                          className="shrink-0 font-mono text-[10px]"
                        >
                          {ip.includes(':') ? 'IPv6' : 'IPv4'}
                        </Badge>
                        <code
                          className="min-w-0 flex-1 truncate font-mono text-xs text-foreground select-all"
                          title={ip}
                        >
                          {ip}
                        </code>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => void copyText(ip, ip, ' IP')}
                          aria-label={`复制 ${ip}`}
                          title="复制"
                          className="shrink-0 text-muted-foreground hover:text-foreground"
                        >
                          {isCopied ? (
                            <Check className="size-3.5 text-success-foreground" />
                          ) : (
                            <Copy className="size-3.5" />
                          )}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              </div>

              <WechatDevPlatformCard
                variant="compact"
                description="进入开发者平台 → IP 白名单，粘贴上方地址后重试"
              />
            </>
          )}

          {(hasRetry && hasIps) || hasRaw ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              {hasRetry && hasIps && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="bg-card"
                  onClick={onRetry}
                >
                  <RefreshCw className="size-3" />
                  添加后重试
                </Button>
              )}

              {hasRaw && (
                <details className="group/raw min-w-0 flex-1">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors select-none hover:text-foreground">
                    <ChevronRight className="size-3 transition-transform group-open/raw:rotate-90" />
                    查看原始报错
                  </summary>
                  <pre className="mt-1.5 whitespace-pre-wrap break-all rounded-lg border border-border/70 bg-card/80 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
                    {failure.raw}
                  </pre>
                </details>
              )}
            </div>
          ) : null}
        </AlertDescription>
      )}
    </Alert>
  )
}

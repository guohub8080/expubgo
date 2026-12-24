/** @jsxImportSource react */
/**
 * 公众号页头：头像 + 公众号名 / AppID + 「切换公众号」下拉；一个账号都没有时整行只剩「添加公众号」。
 * 素材库页、封面制作页共用：凡是按公众号取数、往公众号里上传的页面，第一行都是它——进来先看清现在是哪个公众号，
 * 不然上传时不知道传到哪儿去。当前公众号记在共享的账号 id 里，各页来回切不各记各的。
 * 行末可以放这一页自己的操作（上传、刷新），由调用方作为 children 传进来，统一锁定为 32px (`sm`) 高度栅格。
 */
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useAtomValue, useSetAtom } from 'jotai'
import { Check, ChevronsUpDown, Plus } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@shadcn/components/ui/dropdown-menu.tsx'
import { ControlSizeProvider } from '@shadcn/lib/control-size.tsx'
import routerPaths from '@dev/router/paths.ts'
import { AvatarView } from '@apps/WechatSettings'
import { activeWechatAccountIdAtom, wechatApiAccountsAtom } from '@apps/WechatSettings/store/configStore'

/** 没有头像图时，头像位里显示名称首字 */
function NameInitial({ name, className }: { name: string; className: string }) {
  return (
    <span className={`flex h-full w-full items-center justify-center bg-primary/10 font-semibold text-primary ${className}`}>
      {name.slice(0, 1)}
    </span>
  )
}

export default function WechatAccountHeader({ children }: { children?: ReactNode }) {
  const navigate = useNavigate()
  const accounts = useAtomValue(wechatApiAccountsAtom)
  const activeAccountId = useAtomValue(activeWechatAccountIdAtom)
  const setActiveAccountId = useSetAtom(activeWechatAccountIdAtom)
  /** 当前公众号：上次选的那个；已被移除（或没选过）取第一个 */
  const activeAccount = defaultTo(accounts.find((account) => account.id === activeAccountId), accounts[0])
  const accountName = defaultTo(activeAccount?.name, '')

  /** 去微信配置页添加公众号 */
  const goAddAccount = () => navigate(`/${routerPaths.wechatSettings}`)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 select-none">
      <div className="flex min-w-0 items-center gap-3">
        {isNotNil(activeAccount) ? (
          <>
            {/* 头像只当头像，名称就是这一页的标题（导航栏已经写了页面名） */}
            <AvatarView url={defaultTo(activeAccount.avatarUrl, '')} className="size-10 rounded-xl ring-1 ring-border">
              <NameInitial name={accountName} className="text-base" />
            </AvatarView>
            <div className="min-w-0 space-y-0.5 leading-tight">
              <h1 className="truncate font-heading text-base font-semibold tracking-tight text-foreground">
                {accountName}
              </h1>
              <p className="truncate font-mono text-[11px] text-muted-foreground tabular-nums">
                {activeAccount.appId}
              </p>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="ml-0.5 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground data-popup-open:border-ring/50 data-popup-open:bg-accent/70 data-popup-open:text-foreground"
                >
                  切换公众号
                  <ChevronsUpDown className="size-3.5 opacity-65" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64 p-1.5">
                {accounts.map((account) => {
                  const isCurrent = account.id === activeAccount.id
                  return (
                    <DropdownMenuItem
                      key={account.id}
                      onSelect={() => {
                        if (!isCurrent) setActiveAccountId(account.id)
                      }}
                      className="gap-3 px-2 py-2"
                    >
                      <AvatarView url={defaultTo(account.avatarUrl, '')} className="size-8 rounded-lg ring-1 ring-border/60">
                        <NameInitial name={account.name} className="text-xs" />
                      </AvatarView>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{account.name}</span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">
                          {account.appId}
                        </span>
                      </span>
                      {isCurrent && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
                      {isCurrent && <span className="sr-only">当前</span>}
                    </DropdownMenuItem>
                  )
                })}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={goAddAccount} className="gap-3 px-2 py-2 text-muted-foreground">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-control">
                    <Plus className="size-3.5" />
                  </span>
                  添加公众号
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={goAddAccount}
            className="border-dashed text-muted-foreground hover:text-foreground"
          >
            <Plus className="size-3.5" />
            添加公众号
          </Button>
        )}
      </div>
      {isNotNil(children) && (
        <ControlSizeProvider size="sm">
          <div className="flex shrink-0 items-center gap-2">{children}</div>
        </ControlSizeProvider>
      )}
    </div>
  )
}

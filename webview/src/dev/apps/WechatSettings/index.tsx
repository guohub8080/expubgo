/**
 * 微信配置 —— 公众号官方接口凭据，支持多个账号。
 * 上：已添加的账号；下：添加新账号。只负责记住（localStorage 落盘），
 * 本页不做任何微信网络请求。
 */
import { useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { Eye, EyeOff, ExternalLink, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { wechatApiAccountsAtom, type I_WechatApiAccount } from './store/configStore'

/** 微信开发者平台：AppSecret 查看与重置、IP 白名单都在这里管理 */
const DEVELOPER_PLATFORM_URL = 'https://developers.weixin.qq.com/platform/'

/** 已添加账号的一行：名称 + AppID，密钥默认打码可切换显示，尾部移除 */
function AccountRow({ account, onRemove }: { account: I_WechatApiAccount; onRemove: () => void }) {
  const [isShowSecret, setIsShowSecret] = useState(false)
  return (
    <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{account.name}</p>
        <p className="truncate font-mono text-xs text-muted-foreground">{account.appId}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 font-mono text-xs text-muted-foreground">
        <span>{isShowSecret ? account.appSecret : '••••••••'}</span>
        <button
          type="button"
          onClick={() => setIsShowSecret(!isShowSecret)}
          aria-label={isShowSecret ? '隐藏密钥' : '显示密钥'}
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          {isShowSecret ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        </button>
      </div>
      <Button
        size="icon"
        variant="ghost"
        className="size-7 text-muted-foreground/60 hover:text-red-500"
        onClick={onRemove}
        title={`移除「${account.name}」`}
      >
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  )
}

const WechatSettings = () => {
  const accounts = useAtomValue(wechatApiAccountsAtom)
  const setAccounts = useSetAtom(wechatApiAccountsAtom)
  const [name, setName] = useState('')
  const [appId, setAppId] = useState('')
  const [appSecret, setAppSecret] = useState('')
  const [isShowSecret, setIsShowSecret] = useState(false)

  const isFormReady = name.trim() !== '' && appId.trim() !== '' && appSecret.trim() !== ''

  const add = () => {
    if (!isFormReady) return
    const account: I_WechatApiAccount = {
      id: crypto.randomUUID(),
      name: name.trim(),
      appId: appId.trim(),
      appSecret: appSecret.trim(),
    }
    setAccounts([...accounts, account])
    setName('')
    setAppId('')
    setAppSecret('')
    setIsShowSecret(false)
    toast.success(`已添加「${account.name}」（仅本机）`)
  }

  const remove = (account: I_WechatApiAccount) => {
    setAccounts(accounts.filter((item) => item.id !== account.id))
    toast.success(`已移除「${account.name}」`)
  }

  return (
    <section className="w-full px-4 pb-4">
      <div className="w-full max-w-[900px] mx-auto flex flex-col gap-4">
        {/* 顶部去向：桌面壳把站外链接交给系统浏览器，网页端为新标签页 */}
        <p className="text-sm leading-relaxed text-muted-foreground">
          凭据与 IP 白名单在{' '}
          <a
            href={DEVELOPER_PLATFORM_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 text-primary underline-offset-2 hover:underline"
          >
            微信开发者平台
            <ExternalLink className="size-3.5" />
          </a>
          {' '}管理。凭据仅保存在本机浏览器，不上传到任何服务器。
        </p>

        {/* 已添加的账号 */}
        <Card>
          <CardHeader>
            <CardTitle>已添加的账号</CardTitle>
            {accounts.length > 0 && <CardDescription>{accounts.length} 个账号</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-2">
            {accounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">还没有添加账号，在下方填入名称、AppID 与 AppSecret。</p>
            ) : (
              accounts.map((account) => <AccountRow key={account.id} account={account} onRemove={() => remove(account)} />)
            )}
          </CardContent>
        </Card>

        {/* 添加账号 */}
        <Card>
          <CardHeader>
            <CardTitle>添加账号</CardTitle>
            <CardDescription>对应官方服务端 API 的 appid 与 secret 参数；调用接口的机器 IP 需先加入公众号后台的 IP 白名单</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wechat-account-name">账号名称</Label>
              <Input
                id="wechat-account-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="自定义备注，如「主号」「活动号」"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wechat-appid">AppID（开发者 ID）</Label>
              <Input
                id="wechat-appid"
                value={appId}
                onChange={(event) => setAppId(event.target.value)}
                placeholder="wx 开头的 AppID，如 wx888888888888"
                spellCheck={false}
                autoComplete="off"
                className="font-mono text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wechat-secret">AppSecret（应用密钥）</Label>
              <div className="relative">
                <Input
                  id="wechat-secret"
                  type={isShowSecret ? 'text' : 'password'}
                  value={appSecret}
                  onChange={(event) => setAppSecret(event.target.value)}
                  placeholder="32 位密钥，仅在微信开发者平台可见"
                  spellCheck={false}
                  autoComplete="off"
                  className="pr-10 font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => setIsShowSecret(!isShowSecret)}
                  aria-label={isShowSecret ? '隐藏密钥' : '显示密钥'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                >
                  {isShowSecret ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            <Button size="sm" onClick={add} disabled={!isFormReady}>
              <Plus className="size-3.5" />
              添加
            </Button>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}

export default WechatSettings

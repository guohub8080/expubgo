/**
 * 微信配置 —— 公众号官方接口凭据，支持多个账号。
 * 上：已添加的账号；下：添加新账号。添加时先用凭据调官方「获取凭据」接口验证
 * （稳定版 stable_token，不会顶掉已在服务器上使用的普通 access_token），通过才入库。
 * 凭据仅落盘本机；验证请求走桌面接缝（微信接口不允许网页跨域直连）。
 */
import { useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { Eye, EyeOff, ExternalLink, Loader2, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { fetchHttpTextDesktop } from '@dev/desktop'
import { wechatApiAccountsAtom, type I_WechatApiAccount } from './store/configStore'

/** 微信开发者平台：AppSecret 查看与重置、IP 白名单都在这里管理 */
const DEVELOPER_PLATFORM_URL = 'https://developers.weixin.qq.com/platform/'

/** 验证端点：官方「获取稳定版接口调用凭据」，重复调用不互相顶号（出处 devDocs/WECHAT_API.md 第 2 节） */
const VERIFY_ENDPOINT = 'https://api.weixin.qq.com/cgi-bin/stable_token'

/** 官方错误码 → 一句人话；40164 的原始报错里带本机出口 IP，照着去开发者平台加白即可 */
const VERIFY_ERROR_HINTS: Record<string, string> = {
  '40013': 'AppID 不合法',
  '40125': 'AppSecret 不正确（若在开发者平台重置过密钥，要用重置后的新密钥）',
  '41002': '缺少 AppID 参数',
  '41004': '缺少 AppSecret 参数',
  '40164': '本机 IP 不在公众号后台的 IP 白名单里——下方详情里有本机出口 IP，去微信开发者平台加上后重试',
}

/** 官方报错 → 展示文本：人话提示 + 原始详情（含 rid / IP，排查用） */
function describeVerifyError({ code, message }: { code: number; message: string }): string {
  const hint = defaultTo(VERIFY_ERROR_HINTS[String(code)], `微信接口返回错误码 ${code}`)
  return message === '' ? hint : `${hint}（${message}）`
}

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
  const [isVerifying, setIsVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<string | null>(null)

  const isFormReady = name.trim() !== '' && appId.trim() !== '' && appSecret.trim() !== ''

  /** 添加 = 先验证后入库：调一次官方接口，凭据有效（且本机 IP 在白名单）才写入 */
  const add = async () => {
    if (!isFormReady || isVerifying) return
    setVerifyError(null)
    setIsVerifying(true)
    try {
      const text = await fetchHttpTextDesktop(VERIFY_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify({ grant_type: 'client_credential', appid: appId.trim(), secret: appSecret.trim() }),
      })
      // 非桌面运行时（纯 Web 页、或桌面版页面开在普通浏览器里）：没有跨域通道，不添加
      if (isNil(text)) {
        setVerifyError('浏览器里连不上微信接口（跨域限制），验证要在桌面版里进行；桌面版请从应用窗口打开本页')
        return
      }
      const result = JSON.parse(text) as { errcode?: number; errmsg?: string; access_token?: string }
      if (isNotNil(result.errcode)) {
        setVerifyError(describeVerifyError({ code: result.errcode, message: defaultTo(result.errmsg, '') }))
        return
      }
      if (isNil(result.access_token) || result.access_token === '') {
        setVerifyError('微信接口没有返回凭据，请检查网络后重试')
        return
      }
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
      toast.success(`已验证并添加「${account.name}」（仅本机）`)
    } catch {
      setVerifyError('连接微信接口失败，请检查网络后重试')
    } finally {
      setIsVerifying(false)
    }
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
            {accounts.length > 0 && <CardDescription>{accounts.length} 个账号（添加时均已通过官方接口验证）</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-2">
            {accounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">还没有添加账号，在下方填入名称、AppID 与 AppSecret，保存前会先调官方接口验证。</p>
            ) : (
              accounts.map((account) => <AccountRow key={account.id} account={account} onRemove={() => remove(account)} />)
            )}
          </CardContent>
        </Card>

        {/* 添加账号 */}
        <Card>
          <CardHeader>
            <CardTitle>添加账号</CardTitle>
            <CardDescription>点「添加」会先用凭据调一次官方接口验证（AppID、Secret、本机 IP 白名单三者都对才通过），不会影响已在服务器上使用的普通凭据</CardDescription>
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
            {isNotNil(verifyError) && (
              <p className="rounded-lg border border-red-500/25 bg-red-500/8 px-3 py-2 text-xs leading-relaxed text-destructive">
                {verifyError}
              </p>
            )}
            <Button size="sm" onClick={() => void add()} disabled={!isFormReady || isVerifying}>
              {isVerifying ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              {isVerifying ? '验证中…' : '添加'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </section>
  )
}

export default WechatSettings

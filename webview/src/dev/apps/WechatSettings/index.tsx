/**
 * 微信配置 —— 公众号官方接口凭据，支持多个账号。
 * 上：已添加的账号；下：添加新账号。添加时先用凭据调官方「获取凭据」接口验证
 * （稳定版 stable_token，不会顶掉已在服务器上使用的普通 access_token），通过才入库。
 * 凭据仅落盘本机；验证请求走桌面接缝（微信接口不允许网页跨域直连）。
 */
import { useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { AlertCircle, CheckCircle2, Copy, Eye, EyeOff, ExternalLink, KeyRound, Loader2, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { fetchHttpTextDesktop } from '@dev/desktop'
import { wechatApiAccountsAtom, type I_WechatApiAccount } from './store/configStore'

/** 微信开发者平台：AppSecret 查看与重置、IP 白名单都在这里管理 */
const DEVELOPER_PLATFORM_URL = 'https://developers.weixin.qq.com/platform/'

/** 验证端点：官方「获取稳定版接口调用凭据」，重复调用不互相顶号（出处 devDocs/WECHAT_API.md 第 2 节） */
const VERIFY_ENDPOINT = 'https://api.weixin.qq.com/cgi-bin/stable_token'

/** 官方错误码 → 一句人话 */
const VERIFY_ERROR_HINTS: Record<string, string> = {
  '40013': 'AppID 不合法',
  '40125': 'AppSecret 不正确（若在开发者平台重置过密钥，要用重置后的新密钥）',
  '41002': '缺少 AppID 参数',
  '41004': '缺少 AppSecret 参数',
  '40164': '本机 IP 还没加进公众号后台的 IP 白名单，复制下方出口 IP 去微信开发者平台加上，再回来重试',
}

/** 结构化的验证失败：人话提示 + 可复制的本机出口 IP + 原始详情（排查用） */
interface I_VerifyFailure {
  hint: string
  ip: string | null
  raw: string
}

/** 官方报错 → 结构化失败；IP 从原始报错里抽 IPv4（官方会把本机出口 IP 带回来） */
function parseVerifyError({ code, message }: { code: number; message: string }): I_VerifyFailure {
  const hint = defaultTo(VERIFY_ERROR_HINTS[String(code)], `微信接口返回错误码 ${code}`)
  const match = /(\d{1,3}(?:\.\d{1,3}){3})/.exec(message)
  return { hint, ip: match ? match[1] : null, raw: message }
}

/** 已添加账号的一行（iOS 列表行）：彩色 squircle 首字 + 名称/已验证徽章 + AppID + 密钥打码 + 移除 */
function AccountRow({ account, onRemove }: { account: I_WechatApiAccount; onRemove: () => void }) {
  const [isShowSecret, setIsShowSecret] = useState(false)
  const initial = account.name.trim()[0] || '?'
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-[22%] bg-gradient-to-br from-primary/25 to-primary/10 text-sm font-semibold text-primary select-none">
        {initial}
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <span className="truncate">{account.name}</span>
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-500/10 px-1.5 py-px text-[10px] font-normal text-emerald-600">
            <CheckCircle2 className="size-2.5" />
            已验证
          </span>
        </p>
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
        className="size-7 shrink-0 text-muted-foreground/60 hover:text-red-500"
        onClick={onRemove}
        title={`移除「${account.name}」`}
      >
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  )
}

/** 验证失败的警示卡：人话提示 + 出口 IP 复制块 + 原始详情小字 */
function VerifyErrorCard({ failure }: { failure: I_VerifyFailure }) {
  const [isCopiedIp, setIsCopiedIp] = useState(false)
  const copyIp = async () => {
    if (isNil(failure.ip)) return
    try {
      await navigator.clipboard.writeText(failure.ip)
      setIsCopiedIp(true)
      setTimeout(() => setIsCopiedIp(false), 1500)
    } catch {
      toast.error('复制失败')
    }
  }
  return (
    <div className="rounded-lg border border-red-500/25 bg-red-500/8 p-3">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-500" />
        <p className="text-sm leading-relaxed text-red-600 dark:text-red-400">{failure.hint}</p>
      </div>
      {isNotNil(failure.ip) && (
        <div className="mt-2 flex items-center gap-2 pl-6">
          <span className="text-xs text-muted-foreground select-none">本机出口 IP</span>
          <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs">{failure.ip}</code>
          <Button size="sm" variant="outline" className="h-6 gap-1 px-2 text-xs" onClick={() => void copyIp()}>
            {isCopiedIp ? <CheckCircle2 className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
            {isCopiedIp ? '已复制' : '复制'}
          </Button>
        </div>
      )}
      {failure.raw !== '' && (
        <p className="mt-2 break-all pl-6 font-mono text-[11px] leading-relaxed text-muted-foreground/70">{failure.raw}</p>
      )}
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
  const [verifyError, setVerifyError] = useState<I_VerifyFailure | null>(null)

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
        setVerifyError({ hint: '浏览器里连不上微信接口（跨域限制），验证要在桌面版里进行——请从应用窗口打开本页再添加', ip: null, raw: '' })
        return
      }
      const result = JSON.parse(text) as { errcode?: number; errmsg?: string; access_token?: string }
      if (isNotNil(result.errcode)) {
        setVerifyError(parseVerifyError({ code: result.errcode, message: defaultTo(result.errmsg, '') }))
        return
      }
      if (isNil(result.access_token) || result.access_token === '') {
        setVerifyError({ hint: '微信接口没有返回凭据，请检查网络后重试', ip: null, raw: text.slice(0, 200) })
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
      setVerifyError({ hint: '连接微信接口失败，请检查网络后重试', ip: null, raw: '' })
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
      <div className="w-full max-w-[900px] mx-auto flex flex-col gap-5">

        {/* 顶部去向卡：开发者平台入口 + 本机存储说明 */}
        <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-[22%] bg-primary/10 text-primary">
            <KeyRound className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">凭据与 IP 白名单都在微信开发者平台管理</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              添加时本页会用凭据调一次官方接口做真实验证；凭据仅保存在本机浏览器，不上传到任何服务器
            </p>
          </div>
          <a
            href={DEVELOPER_PLATFORM_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
          >
            打开开发者平台
            <ExternalLink className="size-3.5 text-muted-foreground" />
          </a>
        </div>

        {/* 已添加的账号（inset grouped 列表，条目间细分割线） */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-medium">已添加的账号</h3>
            {accounts.length > 0 && <span className="text-xs text-muted-foreground">{accounts.length} 个 · 添加时均已验证</span>}
          </div>
          <div className="overflow-hidden rounded-xl border bg-card [&>*+*]:border-t [&>*+*]:border-border/70">
            {accounts.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <KeyRound className="mx-auto size-8 text-muted-foreground/40" />
                <p className="mt-2 text-sm text-muted-foreground">还没有添加账号</p>
                <p className="mt-1 text-xs text-muted-foreground/70">在下方填入名称、AppID 与 AppSecret，保存前会先调官方接口验证</p>
              </div>
            ) : (
              accounts.map((account) => <AccountRow key={account.id} account={account} onRemove={() => remove(account)} />)
            )}
          </div>
        </div>

        {/* 添加账号 */}
        <div className="space-y-2">
          <h3 className="px-1 text-sm font-medium">添加账号</h3>
          <div className="space-y-4 rounded-xl border bg-card p-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                  placeholder="wx 开头的 AppID"
                  spellCheck={false}
                  autoComplete="off"
                  className="font-mono text-sm"
                />
              </div>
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
            {isNotNil(verifyError) && <VerifyErrorCard failure={verifyError} />}
            <div className="flex items-center gap-3">
              <Button size="sm" onClick={() => void add()} disabled={!isFormReady || isVerifying}>
                {isVerifying ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
                {isVerifying ? '验证中…' : '添加并验证'}
              </Button>
              <p className="text-xs text-muted-foreground">
                调用接口的机器 IP 需先加入公众号后台的 IP 白名单
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default WechatSettings

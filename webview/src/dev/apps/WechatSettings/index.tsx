/**
 * 微信配置 —— 公众号官方接口凭据，支持多个账号。
 * 页面只放「已添加的账号」；添加/编辑都走按钮弹出的对话框：AppID 或 Secret 变更时
 * 先调官方「获取凭据」接口（稳定版 stable_token，不会顶掉已在服务器上使用的普通
 * access_token）重新验证，只改名称则直接保存。凭据仅落盘本机；验证请求走桌面接缝
 * （微信接口不允许网页跨域直连）。
 * 布局：单列居中（最宽 672），任何窗口宽度下比例一致；开发者平台入口在最上面。
 */
import { useState } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { AlertCircle, CheckCircle2, Copy, Eye, EyeOff, ExternalLink, KeyRound, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { fetchHttpTextDesktop } from '@dev/desktop'
import googleColors from '@assets/colors/googleColors.ts'
import { wechatApiAccountsAtom, type I_WechatApiAccount } from './store/configStore'

/** 微信开发者平台：AppSecret 查看与重置、IP 白名单都在这里管理 */
const DEVELOPER_PLATFORM_URL = 'https://developers.weixin.qq.com/platform/'

/** 验证端点：官方「获取稳定版接口调用凭据」，重复调用不互相顶号（出处 devDocs/WECHAT_API.md 第 2 节） */
const VERIFY_ENDPOINT = 'https://api.weixin.qq.com/cgi-bin/stable_token'

/** 官方错误码 → 一句人话 */
const VERIFY_ERROR_HINTS: Record<string, string> = {
  '40013': 'AppID 不合法',
  '40125': 'AppSecret 不正确（重置过就用新密钥）',
  '41002': '缺少 AppID',
  '41004': '缺少 AppSecret',
  '40164': '本机 IP 不在白名单，复制下方地址去开发者平台添加',
}

/** 结构化的验证失败：人话提示 + 本机地址（可点击复制）+ 原始详情（排查用） */
interface I_VerifyFailure {
  hint: string
  ips: string[]
  raw: string
}

/** 从官方报错里抽本机地址；40164 会把出口 IP 带回来，IPv4 与 IPv6 映射形都有 */
function extractIps(message: string): string[] {
  const ips: string[] = []
  const push = (ip: string) => {
    if (ip !== '' && !ips.includes(ip)) ips.push(ip)
  }
  // 官方 40164 形如：invalid ip <IPv4> ipv6 <IPv6>, not in whitelist —— 按 ipv6 标记切开
  const marked = /invalid ip\s+(\S+)\s+ipv6\s+(\S+)/.exec(message)
  if (isNotNil(marked)) {
    push(marked[1])
    push(marked[2].replace(/,+$/, ''))
    return ips
  }
  // 兜底：先收 IPv6 映射形（::ffff: 前缀），普通 IPv4 已含其中的不再重复收
  for (const match of message.matchAll(/::ffff:\d{1,3}(?:\.\d{1,3}){3}/g)) push(match[0])
  for (const match of message.matchAll(/\d{1,3}(?:\.\d{1,3}){3}/g)) {
    if (!ips.some((ip) => ip.includes(match[0]))) push(match[0])
  }
  return ips
}

function parseVerifyError({ code, message }: { code: number; message: string }): I_VerifyFailure {
  const hint = defaultTo(VERIFY_ERROR_HINTS[String(code)], `微信接口返回错误码 ${code}`)
  return { hint, ips: extractIps(message), raw: message }
}

/**
 * 已添加账号的一行（iOS 列表行）：彩色 squircle 首字 + 名称/已验证徽章/编辑移除，
 * 第二行 AppID 与密钥打码。窄窗口下首字与徽章文字依次收起、密钥自动换到下一行，不挤爆
 */
function AccountRow({ account, onEdit, onRemove }: { account: I_WechatApiAccount; onEdit: () => void; onRemove: () => void }) {
  const [isShowSecret, setIsShowSecret] = useState(false)
  const initial = account.name.trim()[0] || '?'
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <div className="hidden size-9 shrink-0 items-center justify-center rounded-[22%] bg-gradient-to-br from-primary/25 to-primary/10 text-sm font-semibold text-primary select-none min-[400px]:flex">
        {initial}
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-1.5">
          <p className="min-w-0 truncate text-sm font-medium">{account.name}</p>
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-500/10 px-1 py-px text-[10px] font-normal text-emerald-600 min-[360px]:pl-1.5">
            <CheckCircle2 className="size-2.5" />
            <span className="hidden min-[360px]:inline">已验证</span>
          </span>
          <div className="ml-auto flex shrink-0 items-center">
            <Button
              size="icon"
              variant="ghost"
              className="size-7 text-muted-foreground/60 hover:text-foreground"
              onClick={onEdit}
              title={`修改「${account.name}」`}
            >
              <Pencil className="size-3.5" />
            </Button>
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
        </div>
        <div className="flex flex-wrap items-center gap-x-2 font-mono text-xs text-muted-foreground">
          <span className="min-w-0 truncate">{account.appId}</span>
          <span className="flex items-center gap-1.5">
            <span>{isShowSecret ? account.appSecret : '••••••••'}</span>
            <button
              type="button"
              onClick={() => setIsShowSecret(!isShowSecret)}
              aria-label={isShowSecret ? '隐藏密钥' : '显示密钥'}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {isShowSecret ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}

/** 验证失败的警示卡：整卡浅红底，红色只留在人话提示；出口 IP 与原始报错为中性数据块 */
function VerifyErrorCard({ failure }: { failure: I_VerifyFailure }) {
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
    <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/8 p-3">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive mix-blend-multiply" />
        <p className="text-sm leading-relaxed mix-blend-multiply" style={{ color: googleColors.gray800 }}>
          {failure.hint}
        </p>
      </div>
      {failure.ips.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground select-none">本机出口 IP</p>
          {failure.ips.map((ip) => (
            <div key={ip} className="flex items-center gap-2 rounded-md bg-background/60 px-2 py-1.5">
              <span className="w-9 shrink-0 text-center text-[10px] font-medium text-muted-foreground select-none">
                {ip.includes(':') ? 'IPv6' : 'IPv4'}
              </span>
              <code className="min-w-0 flex-1 truncate font-mono text-xs">{ip}</code>
              <button
                type="button"
                onClick={() => void copyIp(ip)}
                aria-label={`复制 ${ip}`}
                title="复制"
                className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {copiedIp === ip ? <CheckCircle2 className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
              </button>
            </div>
          ))}
        </div>
      )}
      {failure.raw !== '' && (
        <div>
          <p className="text-xs font-medium text-muted-foreground select-none">原始报错</p>
          <pre className="mt-1.5 whitespace-pre-wrap break-all rounded-md bg-background/60 px-2 py-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
            {failure.raw}
          </pre>
        </div>
      )}
    </div>
  )
}

const WechatSettings = () => {
  const accounts = useAtomValue(wechatApiAccountsAtom)
  const setAccounts = useSetAtom(wechatApiAccountsAtom)
  const [isAddOpen, setIsAddOpen] = useState(false)
  /** 编辑中的账号 id：非空 = 对话框是「修改」形态 */
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [appId, setAppId] = useState('')
  const [appSecret, setAppSecret] = useState('')
  const [isShowSecret, setIsShowSecret] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<I_VerifyFailure | null>(null)

  const isFormReady = name.trim() !== '' && appId.trim() !== '' && appSecret.trim() !== ''
  const isEditing = isNotNil(editingId)

  /** 打开添加对话框：干净表单（无上次残留的输入与报错） */
  const openAdd = () => {
    setEditingId(null)
    setName('')
    setAppId('')
    setAppSecret('')
    setIsShowSecret(false)
    setVerifyError(null)
    setIsAddOpen(true)
  }

  /** 打开修改对话框：表单预填该账号现值；只改名称不重新验证，改凭据则先验证 */
  const openEdit = (account: I_WechatApiAccount) => {
    setEditingId(account.id)
    setName(account.name)
    setAppId(account.appId)
    setAppSecret(account.appSecret)
    setIsShowSecret(false)
    setVerifyError(null)
    setIsAddOpen(true)
  }

  /** 提交：新增必走验证；修改时凭据没变直接存，变了重新验证。通过才写盘 */
  const submit = async () => {
    if (!isFormReady || isVerifying) return
    const next = { name: name.trim(), appId: appId.trim(), appSecret: appSecret.trim() }
    const existing = isNotNil(editingId) ? accounts.find((account) => account.id === editingId) : undefined
    const credentialsChanged = isNil(existing) || existing.appId !== next.appId || existing.appSecret !== next.appSecret
    if (isNotNil(existing) && !credentialsChanged) {
      setAccounts(accounts.map((account) => (account.id === editingId ? { ...account, name: next.name } : account)))
      setIsAddOpen(false)
      toast.success(`已修改「${next.name}」`)
      return
    }
    setVerifyError(null)
    setIsVerifying(true)
    try {
      const text = await fetchHttpTextDesktop(VERIFY_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify({ grant_type: 'client_credential', appid: next.appId, secret: next.appSecret }),
      })
      // 非桌面运行时（纯 Web 页、或桌面版页面开在普通浏览器里）：没有跨域通道，不写盘
      if (isNil(text)) {
        setVerifyError({ hint: '浏览器里无法直连微信接口，请在桌面版应用里操作', ips: [], raw: '' })
        return
      }
      const result = JSON.parse(text) as { errcode?: number; errmsg?: string; access_token?: string }
      if (isNotNil(result.errcode)) {
        setVerifyError(parseVerifyError({ code: result.errcode, message: defaultTo(result.errmsg, '') }))
        return
      }
      if (isNil(result.access_token) || result.access_token === '') {
        setVerifyError({ hint: '接口没有返回凭据，请检查网络', ips: [], raw: text.slice(0, 200) })
        return
      }
      if (isNotNil(existing)) {
        setAccounts(accounts.map((account) => (account.id === editingId ? { ...account, ...next } : account)))
        toast.success(`已验证并修改「${next.name}」`)
      } else {
        setAccounts([...accounts, { id: crypto.randomUUID(), ...next }])
        toast.success(`已验证并添加「${next.name}」`)
      }
      setIsAddOpen(false)
    } catch {
      setVerifyError({ hint: '连接微信接口失败，请检查网络', ips: [], raw: '' })
    } finally {
      setIsVerifying(false)
    }
  }

  const remove = (account: I_WechatApiAccount) => {
    setAccounts(accounts.filter((item) => item.id !== account.id))
    toast.success(`已移除「${account.name}」`)
  }

  return (
    <section className="w-full px-4 pt-3 pb-6">
      <div className="mx-auto w-full max-w-2xl space-y-4">
        {/* 开发者平台入口：凭据与 IP 白名单都在那里管理 */}
        <div className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
          <div className="hidden size-9 shrink-0 items-center justify-center rounded-[22%] bg-primary/10 text-primary min-[480px]:flex">
            <KeyRound className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              <span className="min-[400px]:hidden">开发者平台</span>
              <span className="hidden min-[400px]:inline">微信开发者平台</span>
            </p>
            <p className="hidden truncate text-xs text-muted-foreground min-[360px]:block">AppID、AppSecret 与 IP 白名单在那里管理</p>
          </div>
          <a
            href={DEVELOPER_PLATFORM_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors hover:bg-accent"
          >
            <span className="hidden min-[400px]:inline">打开开发者平台</span>
            <span className="min-[400px]:hidden">打开</span>
            <ExternalLink className="size-3.5 text-muted-foreground" />
          </a>
        </div>

        {/* 已添加的账号（inset grouped 列表）；添加/编辑入口在行尾与右上角 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 px-1">
            <h3 className="flex shrink-0 items-baseline gap-2 whitespace-nowrap text-sm font-medium">
              已添加的账号
              {accounts.length > 0 && (
                <span className="hidden text-xs font-normal text-muted-foreground min-[400px]:inline">{accounts.length} 个</span>
              )}
            </h3>
            {accounts.length > 0 && (
              <Button size="sm" variant="outline" className="h-7 shrink-0 gap-1 px-2.5 text-xs" onClick={openAdd}>
                <Plus className="hidden size-3.5 min-[400px]:block" />
                添加账号
              </Button>
            )}
          </div>
          <div className="overflow-hidden rounded-xl border bg-card [&>*+*]:border-t [&>*+*]:border-border/70">
            {accounts.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <KeyRound className="mx-auto size-8 text-muted-foreground/40" />
                <p className="mt-2 text-sm text-muted-foreground">还没有添加账号</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground/70">调官方接口验证后保存，凭据仅存本机</p>
                <Button size="sm" variant="outline" className="mt-3 gap-1" onClick={openAdd}>
                  <Plus className="size-3.5" />
                  添加账号
                </Button>
              </div>
            ) : (
              accounts.map((account) => (
                <AccountRow
                  key={account.id}
                  account={account}
                  onEdit={() => openEdit(account)}
                  onRemove={() => remove(account)}
                />
              ))
            )}
          </div>
          <p className="px-1 text-xs text-muted-foreground">添加时经官方接口验证，凭据仅保存在本机</p>
        </div>
      </div>

      {/* 添加 / 修改账号：点按钮弹出的对话框（错误就地展示，成功自动关闭） */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent aria-describedby={undefined} className="flex max-w-md flex-col rounded-lg max-[480px]:max-w-[calc(100vw-2rem)]">
          <DialogHeader>
            <DialogTitle>{isEditing ? '修改账号' : '添加账号'}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? '只改名称直接保存；改了 AppID 或 Secret 会先调官方接口重新验证'
                : '先调官方接口验证凭据，通过才添加'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>
              取消
            </Button>
            <Button onClick={() => void submit()} disabled={!isFormReady || isVerifying}>
              {isVerifying ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              {isVerifying ? '验证中…' : isEditing ? '保存修改' : '添加并验证'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

export default WechatSettings

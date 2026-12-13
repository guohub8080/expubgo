/**
 * 微信配置 —— 公众号官方接口凭据，支持多个账号。
 * 页面只放「已添加的账号」；添加/编辑都走按钮弹出的对话框：AppID 或 Secret 变更时
 * 先调官方「获取凭据」接口（稳定版 stable_token，不会顶掉已在服务器上使用的普通
 * access_token）重新验证，只改名称则直接保存。凭据仅落盘本机；验证请求走桌面接缝
 * （微信接口不允许网页跨域直连）。
 * 布局：单列居中（最宽 672），任何窗口宽度下比例一致；开发者平台入口在最上面。
 */
import { useEffect, useState, type ReactNode } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { AlertCircle, ArrowUpRight, CheckCircle2, Copy, Eye, EyeOff, Fingerprint, KeyRound, Loader2, Network, Pencil, Plus, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { fetchHttpTextDesktop } from '@dev/desktop'
import googleColors from '@assets/colors/googleColors.ts'
import { BookCard } from '@apps/Home/PublisherAccountManager'
import {
  DEFAULT_BOOK_AVATAR_RADIUS,
  DEFAULT_WECHAT_BOOK_PRESETS,
  resolveWechatBookAppearance,
  wechatApiAccountsAtom,
  type I_WechatAccountBookPreset,
  type I_WechatApiAccount,
} from './store/configStore'
import { WechatDevPlatformIcon, WechatSettingsIcon } from './icon'

/** 微信开发者平台：AppSecret 查看与重置、IP 白名单都在这里管理 */
const DEVELOPER_PLATFORM_URL = 'https://developers.weixin.qq.com/platform/'

/** 开发者平台里管理的三样东西（入口卡片上逐项列出） */
const PLATFORM_ITEMS = [
  { icon: Fingerprint, label: 'AppID', detail: '开发者 ID' },
  { icon: KeyRound, label: 'AppSecret', detail: '应用密钥' },
  { icon: Network, label: 'IP 白名单', detail: '本机出口 IP' },
]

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

/** 凭据小块（与入口卡片同一种块）：标签 + 等宽值，右上角复制；密钥块多一个显示/隐藏 */
function CredentialTile({ label, value, isMaskable }: { label: string; value: string; isMaskable: boolean }) {
  const [isShowSecret, setIsShowSecret] = useState(false)
  const [isCopied, setIsCopied] = useState(false)
  const isMasked = isMaskable && !isShowSecret
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 1500)
    } catch {
      toast.error('复制失败')
    }
  }
  return (
    <div className="min-w-0 rounded-lg bg-muted/50 px-3 py-2.5">
      <div className="flex items-center">
        <span className="text-[11px] font-medium text-muted-foreground select-none">{label}</span>
        <div className="ml-auto flex items-center">
          {isMaskable && (
            <button
              type="button"
              onClick={() => setIsShowSecret(!isShowSecret)}
              aria-label={isShowSecret ? '隐藏密钥' : '显示密钥'}
              title={isShowSecret ? '隐藏密钥' : '显示密钥'}
              className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {isShowSecret ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => void copy()}
            aria-label={`复制 ${label}`}
            title="复制"
            className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {isCopied ? <CheckCircle2 className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
          </button>
        </div>
      </div>
      <p className="mt-1 truncate font-mono text-xs">{isMasked ? '••••••••••••' : value}</p>
    </div>
  )
}

/** 首页书本头像圆角快捷档 */
const AVATAR_RADIUS_OPTIONS = [
  { label: '直角', value: '0px' },
  { label: '微圆', value: '8px' },
  { label: '标准', value: '12px' },
  { label: '大圆角', value: '20px' },
  { label: '圆形', value: '50%' },
]

/** 深色封面配套的浅色标题字色 */
const LIGHT_BOOK_TEXT_COLOR = '#f8fafc'

const HEX6_RE = /^#[0-9a-f]{6}$/i
const HEX3_RE = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i

/** 原生 <input type="color"> 严格要求 6 位 #rrggbb；用户输入半截时回落到上一个合法色 */
function toColorPickerHex({ value, fallback }: { value: string; fallback: string }): string {
  const trimmed = value.trim()
  if (HEX6_RE.test(trimmed)) return trimmed
  const shortMatch = HEX3_RE.exec(trimmed)
  if (isNotNil(shortMatch)) {
    return `#${shortMatch[1]}${shortMatch[1]}${shortMatch[2]}${shortMatch[2]}${shortMatch[3]}${shortMatch[3]}`
  }
  return fallback
}

/** 单个书本颜色输入项：色块取色器 + 十六进制手动输入 */
function BookColorField({
  id,
  label,
  value,
  fallback,
  onChange,
}: {
  id: string
  label: string
  value: string
  fallback: string
  onChange: (next: string) => void
}) {
  const pickerValue = toColorPickerHex({ value, fallback })
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-[11px] text-muted-foreground select-none">
        {label}
      </label>
      <div className="flex items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1 focus-within:ring-1 focus-within:ring-ring">
        <input
          type="color"
          value={pickerValue}
          onChange={(event) => onChange(event.target.value)}
          aria-label={`选择${label}`}
          className="size-5 shrink-0 cursor-pointer rounded border border-border/60 bg-transparent p-0"
        />
        <input
          id={id}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/\s+/g, ''))}
          spellCheck={false}
          autoComplete="off"
          maxLength={9}
          className="w-full min-w-0 bg-transparent font-mono text-xs text-foreground outline-none"
        />
      </div>
    </div>
  )
}

/** 判断一个字符串是不是可用的网页图片链接（仅 http/https；官方接口给不了公众号头像，由用户自填） */
const isWebImageUrl = (value: string): boolean => /^https?:\/\//i.test(value)

/**
 * 账号头像：网页链接图片拉伸成圆角矩形；空链接或加载失败回退为圆角矩形占位块。
 * children 是占位块里的内容（如名称首字），有图可显示时不渲染。
 * 微信草稿箱页、素材库页也用它画账号头像，所以对外导出
 */
export function AvatarView({ url, className, children }: { url: string; className: string; children?: ReactNode }) {
  const [isBroken, setIsBroken] = useState(false)
  useEffect(() => {
    setIsBroken(false)
  }, [url])
  const isUsable = url !== '' && isWebImageUrl(url) && !isBroken
  const boxClass = `${className} shrink-0 overflow-hidden bg-black/5 select-none`
  if (!isUsable) return <div className={boxClass} aria-hidden>{children}</div>
  return (
    <img
      src={url}
      alt=""
      className={`${boxClass} object-fill`}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setIsBroken(true)}
    />
  )
}

/**
 * 已添加账号的一张卡：名称/头像/已验证徽章/编辑移除，下面 AppID 与 AppSecret 两块凭据。
 * 窄窗口下徽章文字收起、两块凭据上下排
 */
function AccountCard({
  account,
  index,
  onEdit,
  onRemove,
}: {
  account: I_WechatApiAccount
  index: number
  onEdit: () => void
  onRemove: () => void
}) {
  const appearance = resolveWechatBookAppearance({ account, fallbackIndex: index })
  return (
    <div className="rounded-xl border bg-card p-3 min-[480px]:p-4">
      <div className="flex items-center gap-2">
        <AvatarView url={defaultTo(account.avatarUrl, '')} className="size-9 rounded-lg" />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{account.name}</p>
        <span
          className="hidden h-5 w-4 shrink-0 overflow-hidden rounded-[3px] border border-border/80 min-[420px]:inline-flex"
          title={`首页书本外观（圆角 ${appearance.avatarRadius}）`}
          aria-hidden
        >
          <span
            className="h-full w-1.5"
            style={{ background: `linear-gradient(to bottom, ${appearance.spine[0]}, ${appearance.spine[1]})` }}
          />
          <span
            className="h-full flex-1"
            style={{ background: `linear-gradient(to bottom right, ${appearance.cover[0]}, ${appearance.cover[1]})` }}
          />
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-500/10 px-1 py-px text-[10px] font-normal text-emerald-600 min-[360px]:pl-1.5">
          <CheckCircle2 className="size-2.5" />
          <span className="hidden min-[360px]:inline">已验证</span>
        </span>
        <div className="flex shrink-0 items-center">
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
      <div className="mt-3 grid grid-cols-1 gap-2 min-[520px]:grid-cols-2">
        <CredentialTile label="AppID" value={account.appId} isMaskable={false} />
        <CredentialTile label="AppSecret" value={account.appSecret} isMaskable />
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
  const [avatarUrl, setAvatarUrl] = useState('')
  const [spineTop, setSpineTop] = useState(DEFAULT_WECHAT_BOOK_PRESETS[0].spine[0])
  const [spineBottom, setSpineBottom] = useState(DEFAULT_WECHAT_BOOK_PRESETS[0].spine[1])
  const [coverStart, setCoverStart] = useState(DEFAULT_WECHAT_BOOK_PRESETS[0].cover[0])
  const [coverEnd, setCoverEnd] = useState(DEFAULT_WECHAT_BOOK_PRESETS[0].cover[1])
  const [bookTextColor, setBookTextColor] = useState<string | undefined>(void 0)
  const [avatarRadius, setAvatarRadius] = useState(DEFAULT_BOOK_AVATAR_RADIUS)
  const [isShowSecret, setIsShowSecret] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<I_VerifyFailure | null>(null)

  const isFormReady = name.trim() !== '' && appId.trim() !== '' && appSecret.trim() !== ''
  /** 头像填了但不是网页链接：拦下提交，一行提示 */
  const isAvatarInvalid = avatarUrl.trim() !== '' && !isWebImageUrl(avatarUrl.trim())
  const isEditing = isNotNil(editingId)
  const fallbackAppearance = resolveWechatBookAppearance({ fallbackIndex: accounts.length })
  const resolvedSpine: [string, string] = [
    toColorPickerHex({ value: spineTop, fallback: fallbackAppearance.spine[0] }),
    toColorPickerHex({ value: spineBottom, fallback: fallbackAppearance.spine[1] }),
  ]
  const resolvedCover: [string, string] = [
    toColorPickerHex({ value: coverStart, fallback: fallbackAppearance.cover[0] }),
    toColorPickerHex({ value: coverEnd, fallback: fallbackAppearance.cover[1] }),
  ]
  const resolvedAvatarRadius = avatarRadius.trim() !== '' ? avatarRadius.trim() : DEFAULT_BOOK_AVATAR_RADIUS
  const previewName = name.trim() !== '' ? name.trim() : '公众号名称'
  const previewInitial = defaultTo(previewName[0], '微')
  const previewAvatar = avatarUrl.trim() !== '' && isWebImageUrl(avatarUrl.trim()) ? avatarUrl.trim() : void 0

  const applyPreset = (preset: I_WechatAccountBookPreset) => {
    setSpineTop(preset.spine[0])
    setSpineBottom(preset.spine[1])
    setCoverStart(preset.cover[0])
    setCoverEnd(preset.cover[1])
    setBookTextColor(preset.textColor)
  }

  /** 打开添加对话框：干净表单（无上次残留的输入与报错，默认轮换一套浅色书本配色） */
  const openAdd = () => {
    const initialAppearance = resolveWechatBookAppearance({ fallbackIndex: accounts.length })
    setEditingId(null)
    setName('')
    setAppId('')
    setAppSecret('')
    setAvatarUrl('')
    setSpineTop(initialAppearance.spine[0])
    setSpineBottom(initialAppearance.spine[1])
    setCoverStart(initialAppearance.cover[0])
    setCoverEnd(initialAppearance.cover[1])
    setBookTextColor(initialAppearance.textColor)
    setAvatarRadius(initialAppearance.avatarRadius)
    setIsShowSecret(false)
    setVerifyError(null)
    setIsAddOpen(true)
  }

  /** 打开修改对话框：表单预填该账号现值；只改名称/头像/外观不重新验证，改凭据则先验证 */
  const openEdit = (account: I_WechatApiAccount, index: number) => {
    const appearance = resolveWechatBookAppearance({ account, fallbackIndex: index })
    setEditingId(account.id)
    setName(account.name)
    setAppId(account.appId)
    setAppSecret(account.appSecret)
    setAvatarUrl(defaultTo(account.avatarUrl, ''))
    setSpineTop(appearance.spine[0])
    setSpineBottom(appearance.spine[1])
    setCoverStart(appearance.cover[0])
    setCoverEnd(appearance.cover[1])
    setBookTextColor(appearance.textColor)
    setAvatarRadius(appearance.avatarRadius)
    setIsShowSecret(false)
    setVerifyError(null)
    setIsAddOpen(true)
  }

  /** 提交：新增必走验证；修改时凭据没变直接存，变了重新验证。通过才写盘 */
  const submit = async () => {
    if (!isFormReady || isAvatarInvalid || isVerifying) return
    const avatar = avatarUrl.trim()
    const bookTheme = {
      spine: resolvedSpine,
      cover: resolvedCover,
      ...(isNotNil(bookTextColor) ? { textColor: bookTextColor } : {}),
    }
    const next = {
      name: name.trim(),
      appId: appId.trim(),
      appSecret: appSecret.trim(),
      avatarUrl: avatar === '' ? void 0 : avatar,
      bookTheme,
      avatarRadius: resolvedAvatarRadius,
    }
    const existing = isNotNil(editingId) ? accounts.find((account) => account.id === editingId) : void 0
    const credentialsChanged = isNil(existing) || existing.appId !== next.appId || existing.appSecret !== next.appSecret
    if (isNotNil(existing) && !credentialsChanged) {
      setAccounts(
        accounts.map((account) =>
          account.id === editingId
            ? {
                ...account,
                name: next.name,
                avatarUrl: next.avatarUrl,
                bookTheme: next.bookTheme,
                avatarRadius: next.avatarRadius,
              }
            : account,
        ),
      )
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
      <div className="mx-auto w-full max-w-2xl space-y-10">
        {/* 开发者平台入口：半透明灰底的入口卡，与下面白底的账号卡区分；整卡可点 */}
        <a
          href={DEVELOPER_PLATFORM_URL}
          target="_blank"
          rel="noreferrer"
          className="group block rounded-xl border border-black/10 bg-black/5 p-3 transition-colors hover:border-[#07C160]/70 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring min-[480px]:p-4"
        >
          <div className="flex items-center gap-3">
            <WechatDevPlatformIcon className="hidden size-7 shrink-0 min-[400px]:block" />
            <p className="min-w-0 flex-1 text-sm leading-5 font-semibold">打开微信开发者平台绑定微信公众号</p>
            <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#07C160] pr-2.5 pl-2.5 text-xs font-medium text-white transition-colors group-hover:bg-[#06ad56] min-[360px]:gap-1 min-[360px]:pr-2">
              <span className="hidden min-[360px]:inline">打开</span>
              <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
          {/* 在那里管理的三样东西：半透明小胶囊，自动换行 */}
          <div className="mt-3 flex flex-wrap gap-2">
            {PLATFORM_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C8E6C9]/60 bg-white/45 pr-3 pl-2.5 py-1 text-xs backdrop-blur-[2px]"
                >
                  <Icon className="size-3.5 shrink-0 text-[#07C160]" />
                  <span className="font-medium">{item.label}</span>
                  <span className="text-[11px] text-muted-foreground">{item.detail}</span>
                </span>
              )
            })}
          </div>
        </a>

        {/* 已添加的账号：每个账号一张卡；添加入口在右上角与空态里 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 px-1">
            <h3 className="flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-semibold">
              已添加的账号
              {accounts.length > 0 && (
                <span className="hidden rounded-full bg-muted px-1.5 py-px text-[11px] font-normal text-muted-foreground min-[400px]:inline">
                  {accounts.length}
                </span>
              )}
            </h3>
            {accounts.length > 0 && (
              <Button size="sm" variant="outline" className="h-7 shrink-0 gap-1 px-2.5 text-xs" onClick={openAdd}>
                <Plus className="hidden size-3.5 min-[400px]:block" />
                添加账号
              </Button>
            )}
          </div>
          {accounts.length === 0 ? (
            <div className="rounded-xl border bg-card px-4 py-10 text-center">
              <WechatSettingsIcon className="mx-auto size-10 opacity-90" />
              <p className="mt-3 text-sm font-medium">还没有添加账号</p>
              <p className="mt-1 text-xs text-muted-foreground">调官方接口验证后保存，凭据仅存本机</p>
              <Button size="sm" variant="outline" className="mt-4 gap-1" onClick={openAdd}>
                <Plus className="size-3.5" />
                添加账号
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {accounts.map((account, index) => (
                <AccountCard
                  key={account.id}
                  account={account}
                  index={index}
                  onEdit={() => openEdit(account, index)}
                  onRemove={() => remove(account)}
                />
              ))}
            </div>
          )}
          <p className="px-1 text-xs text-muted-foreground">添加时经官方接口验证，凭据仅保存在本机</p>
        </div>
      </div>

      {/* 添加 / 修改账号：点按钮弹出的对话框（错误就地展示，成功自动关闭） */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent
          aria-describedby={void 0}
          className="flex max-h-[90vh] max-w-xl flex-col overflow-y-auto rounded-lg max-[540px]:max-w-[calc(100vw-2rem)]"
        >
          <DialogHeader>
            <DialogTitle>{isEditing ? '修改账号' : '添加账号'}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? '只改名称、头像或书本外观会直接保存；凭据有改动才重新验证'
                : '先调官方接口验证凭据，通过才添加'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 min-[520px]:grid-cols-2">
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
                <Label htmlFor="wechat-account-avatar">头像（网页链接，可选）</Label>
                <div className="flex items-start gap-2">
                  <AvatarView url={avatarUrl.trim()} className="size-9 rounded-lg" />
                  {/* 链接往往很长：多行文本域自动折行、随内容长高；粘贴夹带的换行与空格直接去掉 */}
                  <Textarea
                    id="wechat-account-avatar"
                    value={avatarUrl}
                    onChange={(event) => setAvatarUrl(event.target.value.replace(/\s+/g, ''))}
                    placeholder="https://… 图片地址"
                    spellCheck={false}
                    autoComplete="off"
                    rows={1}
                    className="min-h-9 flex-1 py-[7px] font-mono text-sm"
                  />
                </div>
                {isAvatarInvalid && <p className="text-xs text-destructive">仅支持 http/https 网页链接</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 min-[520px]:grid-cols-2">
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
                    placeholder="32 位密钥，仅在开发者平台可见"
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
            </div>

            {/* 首页书本外观：实时 BookCard 预览 + 预设色板 + 书脊/封面 4 色 + 头像圆角 + 字色 */}
            <div className="space-y-3 rounded-xl border border-border/80 bg-muted/25 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground select-none">首页书本外观</span>
                <div className="inline-flex items-center rounded-md border border-border/80 bg-background p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setBookTextColor(void 0)}
                    className={`rounded px-2 py-0.5 transition-colors cursor-pointer ${
                      isNil(bookTextColor)
                        ? 'bg-primary text-primary-foreground font-medium'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    深色字
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookTextColor(LIGHT_BOOK_TEXT_COLOR)}
                    className={`rounded px-2 py-0.5 transition-colors cursor-pointer ${
                      isNotNil(bookTextColor)
                        ? 'bg-primary text-primary-foreground font-medium'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    浅色字
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center gap-4 min-[520px]:flex-row min-[520px]:items-start">
                {/* 左侧实时书本预览 */}
                <div className="flex shrink-0 flex-col items-center justify-center rounded-lg border border-border/60 bg-background/80 px-5 py-4">
                  <BookCard
                    onClick={() => {}}
                    initial={previewInitial}
                    name={previewName}
                    avatar={previewAvatar}
                    avatarRadius={resolvedAvatarRadius}
                    spineColors={resolvedSpine}
                    coverColors={resolvedCover}
                    textColor={bookTextColor}
                    badge={<></>}
                  />
                </div>

                {/* 右侧配色预设 + 4 色 + 圆角 */}
                <div className="w-full min-w-0 flex-1 space-y-3">
                  {/* 一键配色预设 */}
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_WECHAT_BOOK_PRESETS.map((preset) => {
                      const isActive =
                        resolvedSpine[0].toLowerCase() === preset.spine[0].toLowerCase() &&
                        resolvedSpine[1].toLowerCase() === preset.spine[1].toLowerCase() &&
                        resolvedCover[0].toLowerCase() === preset.cover[0].toLowerCase() &&
                        resolvedCover[1].toLowerCase() === preset.cover[1].toLowerCase()
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                            isActive
                              ? 'border-primary bg-primary/10 text-primary font-medium'
                              : 'border-border/80 bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                          }`}
                        >
                          <span className="inline-flex h-3 w-3 overflow-hidden rounded-full border border-black/10">
                            <span
                              className="h-full w-1/2"
                              style={{ background: preset.spine[0] }}
                            />
                            <span
                              className="h-full w-1/2"
                              style={{ background: preset.cover[0] }}
                            />
                          </span>
                          <span>{preset.label}</span>
                        </button>
                      )
                    })}
                  </div>

                  {/* 4 个核心颜色：书脊上/下 + 封面左上/右下 */}
                  <div className="grid grid-cols-2 gap-2">
                    <BookColorField
                      id="wechat-book-spine-top"
                      label="书脊上色"
                      value={spineTop}
                      fallback={fallbackAppearance.spine[0]}
                      onChange={setSpineTop}
                    />
                    <BookColorField
                      id="wechat-book-spine-bottom"
                      label="书脊下色"
                      value={spineBottom}
                      fallback={fallbackAppearance.spine[1]}
                      onChange={setSpineBottom}
                    />
                    <BookColorField
                      id="wechat-book-cover-start"
                      label="封面左上色"
                      value={coverStart}
                      fallback={fallbackAppearance.cover[0]}
                      onChange={setCoverStart}
                    />
                    <BookColorField
                      id="wechat-book-cover-end"
                      label="封面右下色"
                      value={coverEnd}
                      fallback={fallbackAppearance.cover[1]}
                      onChange={setCoverEnd}
                    />
                  </div>

                  {/* 封面头像圆角 */}
                  <div className="space-y-1.5">
                    <label htmlFor="wechat-book-avatar-radius" className="block text-[11px] text-muted-foreground select-none">
                      封面头像圆角
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {AVATAR_RADIUS_OPTIONS.map((option) => {
                        const isSelected = resolvedAvatarRadius === option.value
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setAvatarRadius(option.value)}
                            className={`rounded-md border px-2 py-1 text-[11px] transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-primary bg-primary/10 text-primary font-medium'
                                : 'border-border/80 bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                            }`}
                          >
                            {option.label}
                          </button>
                        )
                      })}
                      <Input
                        id="wechat-book-avatar-radius"
                        value={avatarRadius}
                        onChange={(event) => setAvatarRadius(event.target.value.replace(/\s+/g, ''))}
                        placeholder="12px"
                        spellCheck={false}
                        autoComplete="off"
                        className="h-7 w-20 px-2 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {isNotNil(verifyError) && <VerifyErrorCard failure={verifyError} />}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>
              取消
            </Button>
            <Button onClick={() => void submit()} disabled={!isFormReady || isAvatarInvalid || isVerifying}>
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

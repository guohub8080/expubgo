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
import { AlertCircle, ArrowUpRight, CheckCircle2, Copy, Eye, EyeOff, FileStack, Fingerprint, KeyRound, Loader2, Lock, Network, Pencil, Plus, Trash2 } from 'lucide-react'
import { HexColorPicker } from 'react-colorful'
import toast from 'react-hot-toast'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { clamp, defaultTo, isFinite } from 'es-toolkit/compat'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { fetchHttpTextDesktop } from '@dev/desktop'
import googleColors from '@assets/colors/googleColors.ts'
import { BookCard } from '@apps/Home/PublisherAccountManager'
import {
  DEFAULT_BOOK_AVATAR_RADIUS,
  DEFAULT_WECHAT_BOOK_PRESETS,
  resolveWechatBookAppearance,
  resolveWechatBookCoverName,
  wechatApiAccountsAtom,
  type I_WechatAccountBookPreset,
  type I_WechatApiAccount,
  type T_WechatBookCoverTitleMode,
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

/** 可复制的明文凭据小块（如 AppID）：标签 + 等宽值，右上角复制 */
function CredentialTile({ label, value }: { label: string; value: string }) {
  const [isCopied, setIsCopied] = useState(false)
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
      <p className="mt-1 truncate font-mono text-xs">{value}</p>
    </div>
  )
}

/** 已保存的只写密钥块：不接收也不渲染密钥明文，无明文查看与复制入口，仅支持在编辑里输入新密钥覆盖 */
function SealedSecretTile({ label }: { label: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/50 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground select-none">{label}</span>
        <span className="inline-flex items-center gap-1 py-1 text-[10px] text-muted-foreground/80 select-none">
          <Lock className="size-3" />
          <span>已保存 · 不可查看</span>
        </span>
      </div>
      <p className="mt-1 truncate font-mono text-xs tracking-wider text-muted-foreground select-none">
        ••••••••••••••••
      </p>
    </div>
  )
}

/** 书本封面头像是 64×64，圆角 32px 即正圆（50%） */
const MAX_AVATAR_RADIUS_PX = 32

/** 深色封面配套的浅色标题字色 */
const LIGHT_BOOK_TEXT_COLOR = '#F8FAFC'

const HEX6_RE = /^#[0-9a-f]{6}$/i
const HEX3_RE = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i

/** 规整为合法 6 位大写 #RRGGBB；输入不完整时回落到上一个合法色 */
function toValidHex({ value, fallback }: { value: string; fallback: string }): string {
  const trimmed = value.trim()
  if (HEX6_RE.test(trimmed)) return trimmed.toUpperCase()
  const shortMatch = HEX3_RE.exec(trimmed)
  if (isNotNil(shortMatch)) {
    return `#${shortMatch[1]}${shortMatch[1]}${shortMatch[2]}${shortMatch[2]}${shortMatch[3]}${shortMatch[3]}`.toUpperCase()
  }
  return fallback.toUpperCase()
}

/** 将存储的 avatarRadius（'0px' / '12px' / '50%'）映射为滑块数值 0..32 */
function parseAvatarRadiusPx(raw: string): number {
  const trimmed = raw.trim()
  if (trimmed.endsWith('%')) {
    const pct = Number.parseFloat(trimmed)
    return isFinite(pct) ? clamp(Math.round((pct / 50) * MAX_AVATAR_RADIUS_PX), 0, MAX_AVATAR_RADIUS_PX) : 12
  }
  const px = Number.parseFloat(trimmed)
  return isFinite(px) ? clamp(Math.round(px), 0, MAX_AVATAR_RADIUS_PX) : 12
}

/** 滑块数值 0..32 转为 CSS 圆角值（到顶 32 输出 '50%'） */
function formatAvatarRadiusValue(px: number): string {
  if (px >= MAX_AVATAR_RADIUS_PX) return '50%'
  return `${clamp(Math.round(px), 0, MAX_AVATAR_RADIUS_PX)}px`
}

/** shadcn Popover + HexColorPicker 取色器按钮，与 ActionPanel 视觉体系保持一致 */
function BookColorPicker({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string
  value: string
  fallback: string
  onChange: (next: string) => void
}) {
  const validHex = toValidHex({ value, fallback })
  return (
    <Popover modal>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-9 w-full justify-between gap-2 px-2.5 font-normal"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className="size-4 shrink-0 rounded border border-black/15 shadow-xs"
              style={{ backgroundColor: validHex }}
            />
            <span className="truncate text-xs text-muted-foreground">{label}</span>
          </span>
          <span className="shrink-0 font-mono text-[11px] text-foreground/80">{validHex}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="z-[60] w-auto p-4 pointer-events-auto" align="center" sideOffset={8}>
        <div className="flex flex-col items-center space-y-3">
          <HexColorPicker
            color={validHex}
            onChange={(color) => onChange(color.toUpperCase())}
            style={{ width: '220px', height: '164px' }}
          />
          <div className="flex items-center gap-2" style={{ width: '220px' }}>
            <div
              className="size-9 shrink-0 rounded-md border border-border"
              style={{ backgroundColor: validHex }}
            />
            <Input
              type="text"
              value={value.toUpperCase()}
              onChange={(event) => onChange(event.target.value.replace(/\s+/g, '').toUpperCase())}
              spellCheck={false}
              autoComplete="off"
              maxLength={7}
              placeholder={fallback}
              className="h-9 flex-1 font-mono text-xs"
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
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
  onEditAppearance,
  onRemove,
}: {
  account: I_WechatApiAccount
  index: number
  onEdit: () => void
  onEditAppearance: () => void
  onRemove: () => void
}) {
  const appearance = resolveWechatBookAppearance({ account, fallbackIndex: index })
  return (
    <div className="rounded-xl border bg-card p-3 min-[480px]:p-4">
      <div className="flex items-center gap-2">
        <AvatarView url={defaultTo(account.avatarUrl, '')} className="size-9 rounded-lg" />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{account.name}</p>
        <button
          type="button"
          onClick={onEditAppearance}
          className="hidden h-5 w-4 shrink-0 cursor-pointer overflow-hidden rounded-[3px] border border-border/80 transition-transform hover:scale-110 min-[420px]:inline-flex"
          title="调整首页书本外观"
          aria-label={`调整「${account.name}」的首页书本外观`}
        >
          <span
            className="h-full w-1.5"
            style={{ background: `linear-gradient(to bottom, ${appearance.spine[0]}, ${appearance.spine[1]})` }}
          />
          <span
            className="h-full flex-1"
            style={{ background: `linear-gradient(to bottom right, ${appearance.cover[0]}, ${appearance.cover[1]})` }}
          />
        </button>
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
        <CredentialTile label="AppID" value={account.appId} />
        <SealedSecretTile label="AppSecret" />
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
  const [dialogTab, setDialogTab] = useState<'basic' | 'appearance'>('basic')
  const [name, setName] = useState('')
  const [appId, setAppId] = useState('')
  const [appSecret, setAppSecret] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [spineTop, setSpineTop] = useState(DEFAULT_WECHAT_BOOK_PRESETS[0].spine[0])
  const [spineBottom, setSpineBottom] = useState(DEFAULT_WECHAT_BOOK_PRESETS[0].spine[1])
  const [coverStart, setCoverStart] = useState(DEFAULT_WECHAT_BOOK_PRESETS[0].cover[0])
  const [coverEnd, setCoverEnd] = useState(DEFAULT_WECHAT_BOOK_PRESETS[0].cover[1])
  const [bookTextColor, setBookTextColor] = useState<string | undefined>(void 0)
  const [coverTitleMode, setCoverTitleMode] = useState<T_WechatBookCoverTitleMode>('auto')
  const [coverTitle, setCoverTitle] = useState('')
  const [avatarRadiusPx, setAvatarRadiusPx] = useState(() => parseAvatarRadiusPx(DEFAULT_BOOK_AVATAR_RADIUS))
  const [isShowSecret, setIsShowSecret] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<I_VerifyFailure | null>(null)

  const isEditing = isNotNil(editingId)
  /** 编辑态允许留空 AppSecret（沿用已保存密钥），新增态必须填写 */
  const isFormReady = name.trim() !== '' && appId.trim() !== '' && (isEditing || appSecret.trim() !== '')
  /** 头像填了但不是网页链接：拦下提交，一行提示 */
  const isAvatarInvalid = avatarUrl.trim() !== '' && !isWebImageUrl(avatarUrl.trim())
  const fallbackAppearance = resolveWechatBookAppearance({ fallbackIndex: accounts.length })
  const resolvedSpine: [string, string] = [
    toValidHex({ value: spineTop, fallback: fallbackAppearance.spine[0] }),
    toValidHex({ value: spineBottom, fallback: fallbackAppearance.spine[1] }),
  ]
  const resolvedCover: [string, string] = [
    toValidHex({ value: coverStart, fallback: fallbackAppearance.cover[0] }),
    toValidHex({ value: coverEnd, fallback: fallbackAppearance.cover[1] }),
  ]
  const resolvedAvatarRadius = formatAvatarRadiusValue(avatarRadiusPx)
  const previewName = name.trim() !== '' ? name.trim() : '公众号名称'
  const previewInitial = defaultTo(previewName[0], '微')
  const previewAvatar = avatarUrl.trim() !== '' && isWebImageUrl(avatarUrl.trim()) ? avatarUrl.trim() : void 0
  const isPreviewHideCoverTitle = coverTitleMode === 'hidden'
  const previewCoverName = resolveWechatBookCoverName({
    mode: coverTitleMode,
    customTitle: coverTitle,
    fallbackName: previewName,
  })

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
    setDialogTab('basic')
    setName('')
    setAppId('')
    setAppSecret('')
    setAvatarUrl('')
    setSpineTop(initialAppearance.spine[0])
    setSpineBottom(initialAppearance.spine[1])
    setCoverStart(initialAppearance.cover[0])
    setCoverEnd(initialAppearance.cover[1])
    setBookTextColor(initialAppearance.textColor)
    setCoverTitleMode(initialAppearance.coverTitleMode)
    setCoverTitle(initialAppearance.coverTitle)
    setAvatarRadiusPx(parseAvatarRadiusPx(initialAppearance.avatarRadius))
    setIsShowSecret(false)
    setVerifyError(null)
    setIsAddOpen(true)
  }

  /** 打开修改对话框：不回填旧 AppSecret（保存后前端不可再取回）；留空则沿用原密钥 */
  const openEdit = (account: I_WechatApiAccount, index: number, initialTab: 'basic' | 'appearance' = 'basic') => {
    const appearance = resolveWechatBookAppearance({ account, fallbackIndex: index })
    setEditingId(account.id)
    setDialogTab(initialTab)
    setName(account.name)
    setAppId(account.appId)
    setAppSecret('')
    setAvatarUrl(defaultTo(account.avatarUrl, ''))
    setSpineTop(appearance.spine[0])
    setSpineBottom(appearance.spine[1])
    setCoverStart(appearance.cover[0])
    setCoverEnd(appearance.cover[1])
    setBookTextColor(appearance.textColor)
    setCoverTitleMode(appearance.coverTitleMode)
    setCoverTitle(appearance.coverTitle)
    setAvatarRadiusPx(parseAvatarRadiusPx(appearance.avatarRadius))
    setIsShowSecret(false)
    setVerifyError(null)
    setIsAddOpen(true)
  }

  /** 关闭对话框时立刻清空内存中的密钥输入态 */
  const handleDialogOpenChange = (isOpen: boolean) => {
    setIsAddOpen(isOpen)
    if (!isOpen) {
      setAppSecret('')
      setIsShowSecret(false)
    }
  }

  /** 提交：新增必走验证；修改时留空 AppSecret 沿用原密钥，凭据没变直接存，变了重新验证。通过才写盘 */
  const submit = async () => {
    if (!isFormReady || isAvatarInvalid || isVerifying) return
    const existing = isNotNil(editingId) ? accounts.find((account) => account.id === editingId) : void 0
    const avatar = avatarUrl.trim()
    const trimmedAppId = appId.trim()
    const trimmedSecret = appSecret.trim()
    const effectiveSecret =
      isNotNil(existing) && trimmedSecret === '' ? existing.appSecret : trimmedSecret
    const trimmedCoverTitle = coverTitle.trim()
    const bookTheme = {
      spine: resolvedSpine,
      cover: resolvedCover,
      ...(isNotNil(bookTextColor) ? { textColor: bookTextColor } : {}),
      coverTitleMode,
      ...(coverTitleMode === 'custom' && trimmedCoverTitle !== '' ? { coverTitle: trimmedCoverTitle } : {}),
    }
    const next = {
      name: name.trim(),
      appId: trimmedAppId,
      appSecret: effectiveSecret,
      avatarUrl: avatar === '' ? void 0 : avatar,
      bookTheme,
      avatarRadius: resolvedAvatarRadius,
    }
    const credentialsChanged =
      isNil(existing) ||
      existing.appId !== next.appId ||
      (trimmedSecret !== '' && existing.appSecret !== trimmedSecret)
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
      handleDialogOpenChange(false)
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
      handleDialogOpenChange(false)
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
                  onEdit={() => openEdit(account, index, 'basic')}
                  onEditAppearance={() => openEdit(account, index, 'appearance')}
                  onRemove={() => remove(account)}
                />
              ))}
            </div>
          )}
          <p className="px-1 text-xs text-muted-foreground">添加时经官方接口验证，凭据仅保存在本机</p>
        </div>
      </div>

      {/* 添加 / 修改账号：基础凭据与书本外观分 Tabs，避免单屏拥挤 */}
      <Dialog open={isAddOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          aria-describedby={void 0}
          className="flex max-h-[90vh] max-w-md flex-col overflow-y-auto rounded-lg max-[480px]:max-w-[calc(100vw-2rem)]"
        >
          <DialogHeader>
            <DialogTitle>{isEditing ? '修改账号' : '添加账号'}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? '只改名称、头像或书本外观直接保存；凭据变动才重新验证'
                : '先调官方接口验证凭据，通过才添加'}
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={dialogTab}
            onValueChange={(value) => setDialogTab(value === 'appearance' ? 'appearance' : 'basic')}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="basic">基础与凭据</TabsTrigger>
              <TabsTrigger value="appearance">书本外观</TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="wechat-account-avatar">头像（网页链接，可选）</Label>
                <AvatarView url={avatarUrl.trim()} className="size-20 rounded-lg" />
                {/* 链接往往很长：多行文本域自动折行、随内容长高（默认一行高，与普通输入框等高）；
                    网址里不该有空白，粘贴夹带的换行与空格直接去掉 */}
                <Textarea
                  id="wechat-account-avatar"
                  value={avatarUrl}
                  onChange={(event) => setAvatarUrl(event.target.value.replace(/\s+/g, ''))}
                  placeholder="https://… 图片地址"
                  spellCheck={false}
                  autoComplete="off"
                  rows={1}
                  className="min-h-9 py-[7px] font-mono text-sm"
                />
                {isAvatarInvalid && <p className="text-xs text-destructive">仅支持 http/https 网页链接</p>}
              </div>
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
                    type={!isEditing && isShowSecret ? 'text' : 'password'}
                    value={appSecret}
                    onChange={(event) => setAppSecret(event.target.value)}
                    placeholder={
                      isEditing
                        ? '留空保持原密钥不变，输入新密钥将覆盖'
                        : '32 位密钥，仅在微信开发者平台可见'
                    }
                    spellCheck={false}
                    autoComplete="new-password"
                    className={isEditing ? 'font-mono text-sm' : 'pr-10 font-mono text-sm'}
                  />
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => setIsShowSecret(!isShowSecret)}
                      aria-label={isShowSecret ? '隐藏密钥' : '显示密钥'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {isShowSecret ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  )}
                </div>
                {isEditing && (
                  <p className="text-[11px] text-muted-foreground">
                    原密钥已锁定不可查看；若需更换，直接粘贴新密钥并验证保存
                  </p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="appearance" className="mt-4 space-y-5">
              {/* 顶部居中实时书本预览舞台（含底部胶囊，所见即所得） */}
              <div className="flex items-center justify-center rounded-xl border border-border/70 bg-muted/30 pt-5 pb-12">
                <BookCard
                  onClick={() => {}}
                  initial={previewInitial}
                  name={previewCoverName}
                  avatar={previewAvatar}
                  avatarRadius={resolvedAvatarRadius}
                  spineColors={resolvedSpine}
                  coverColors={resolvedCover}
                  textColor={bookTextColor}
                  isHideCoverTitle={isPreviewHideCoverTitle}
                  badge={
                    isPreviewHideCoverTitle ? (
                      <span className="inline-flex max-w-[136px] items-center rounded-full bg-slate-200 dark:bg-slate-700 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                        <span className="truncate">{previewName}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
                        <FileStack className="size-2.5" />
                        <span>草稿箱</span>
                      </span>
                    )
                  }
                />
              </div>

              {/* 封面文字显示方式：跟随账号名 / 自定义两行 / 隐藏（名字移至书底胶囊） */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-xs text-muted-foreground">封面文字</Label>
                  <Tabs
                    value={coverTitleMode}
                    onValueChange={(value) => {
                      const nextMode: T_WechatBookCoverTitleMode =
                        value === 'custom' || value === 'hidden' ? value : 'auto'
                      if (nextMode === 'custom' && coverTitle.trim() === '' && name.trim() !== '') {
                        setCoverTitle(name.trim())
                      }
                      setCoverTitleMode(nextMode)
                    }}
                  >
                    <TabsList className="h-7 p-0.5">
                      <TabsTrigger value="auto" className="h-6 px-2 text-[11px]">
                        跟随账号名
                      </TabsTrigger>
                      <TabsTrigger value="custom" className="h-6 px-2 text-[11px]">
                        自定义
                      </TabsTrigger>
                      <TabsTrigger value="hidden" className="h-6 px-2 text-[11px]">
                        隐藏
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                {coverTitleMode === 'custom' && (
                  <div className="space-y-1">
                    <Textarea
                      value={coverTitle}
                      onChange={(event) => setCoverTitle(event.target.value)}
                      placeholder={'第一行\n第二行（按回车换行，最多两行）'}
                      rows={2}
                      className="min-h-14 resize-none text-sm leading-snug"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      按回车分成两行；留空时自动回落为账号名称
                    </p>
                  </div>
                )}
                {coverTitleMode === 'hidden' && (
                  <p className="text-[11px] text-muted-foreground">
                    封面仅保留居中头像，账号名称改在书本底部胶囊展示
                  </p>
                )}
              </div>

              {/* 配色预设：6 套干净双色小书色块 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground">快捷配色</Label>
                  {!isPreviewHideCoverTitle && (
                    <Tabs
                      value={isNotNil(bookTextColor) ? 'light' : 'dark'}
                      onValueChange={(value) => setBookTextColor(value === 'light' ? LIGHT_BOOK_TEXT_COLOR : void 0)}
                    >
                      <TabsList className="h-7 p-0.5">
                        <TabsTrigger value="dark" className="h-6 px-2.5 text-[11px]">
                          深色字
                        </TabsTrigger>
                        <TabsTrigger value="light" className="h-6 px-2.5 text-[11px]">
                          浅色字
                        </TabsTrigger>
                      </TabsList>
                    </Tabs>
                  )}
                </div>
                <div className="grid grid-cols-6 gap-2.5 pt-0.5">
                  {DEFAULT_WECHAT_BOOK_PRESETS.map((preset) => {
                    const isActive =
                      resolvedSpine[0] === preset.spine[0].toUpperCase() &&
                      resolvedSpine[1] === preset.spine[1].toUpperCase() &&
                      resolvedCover[0] === preset.cover[0].toUpperCase() &&
                      resolvedCover[1] === preset.cover[1].toUpperCase()
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        title={preset.label}
                        className="group flex flex-col items-center gap-1.5 cursor-pointer outline-none"
                      >
                        <span
                          className={`flex h-10 w-8 overflow-hidden rounded-[5px] border border-black/10 shadow-xs transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-sm ${
                            isActive ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''
                          }`}
                        >
                          <span
                            className="h-full w-2 shrink-0"
                            style={{ background: `linear-gradient(to bottom, ${preset.spine[0]}, ${preset.spine[1]})` }}
                          />
                          <span
                            className="h-full flex-1"
                            style={{ background: `linear-gradient(to bottom right, ${preset.cover[0]}, ${preset.cover[1]})` }}
                          />
                        </span>
                        <span
                          className={`text-[11px] leading-none transition-colors ${
                            isActive ? 'font-medium text-foreground' : 'text-muted-foreground group-hover:text-foreground'
                          }`}
                        >
                          {preset.label}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 4 个自定义颜色：shadcn Popover + HexColorPicker */}
              <div className="space-y-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">书脊渐变</Label>
                    <span
                      className="h-2 w-14 rounded-full border border-black/10"
                      style={{ background: `linear-gradient(to right, ${resolvedSpine[0]}, ${resolvedSpine[1]})` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <BookColorPicker
                      label="上色"
                      value={spineTop}
                      fallback={fallbackAppearance.spine[0]}
                      onChange={setSpineTop}
                    />
                    <BookColorPicker
                      label="下色"
                      value={spineBottom}
                      fallback={fallbackAppearance.spine[1]}
                      onChange={setSpineBottom}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">封面渐变</Label>
                    <span
                      className="h-2 w-14 rounded-full border border-black/10"
                      style={{ background: `linear-gradient(to right, ${resolvedCover[0]}, ${resolvedCover[1]})` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <BookColorPicker
                      label="左上"
                      value={coverStart}
                      fallback={fallbackAppearance.cover[0]}
                      onChange={setCoverStart}
                    />
                    <BookColorPicker
                      label="右下"
                      value={coverEnd}
                      fallback={fallbackAppearance.cover[1]}
                      onChange={setCoverEnd}
                    />
                  </div>
                </div>
              </div>

              {/* 封面头像圆角：shadcn Slider + 实时刻度 */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground">封面头像圆角</Label>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs text-foreground">
                      {avatarRadiusPx >= MAX_AVATAR_RADIUS_PX ? '圆形 (50%)' : `${avatarRadiusPx}px`}
                    </span>
                  </div>
                </div>
                <Slider
                  value={[avatarRadiusPx]}
                  onValueChange={(values: number[]) => setAvatarRadiusPx(defaultTo(values[0], 12))}
                  min={0}
                  max={MAX_AVATAR_RADIUS_PX}
                  step={2}
                />
                <div className="flex items-center justify-between text-[10px] text-muted-foreground/80 select-none">
                  <button type="button" onClick={() => setAvatarRadiusPx(0)} className="cursor-pointer hover:text-foreground">
                    直角
                  </button>
                  <button type="button" onClick={() => setAvatarRadiusPx(12)} className="cursor-pointer hover:text-foreground">
                    标准
                  </button>
                  <button type="button" onClick={() => setAvatarRadiusPx(MAX_AVATAR_RADIUS_PX)} className="cursor-pointer hover:text-foreground">
                    圆形
                  </button>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {isNotNil(verifyError) && <VerifyErrorCard failure={verifyError} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => handleDialogOpenChange(false)}>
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

/**
 * 微信配置 —— 公众号官方接口凭据，支持多个账号。
 * 页面只放「已添加的账号」；添加/编辑都走按钮弹出的对话框：AppID 或 Secret 变更时
 * 先调官方「获取凭据」接口（稳定版 stable_token，不会顶掉已在服务器上使用的普通
 * access_token）重新验证，只改名称则直接保存。凭据仅落盘本机；验证请求走桌面接缝
 * （微信接口不允许网页跨域直连）。
 */
import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  Network,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { toast } from '@shadcn/lib/toast'
import { clamp, defaultTo, has, isFinite } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@shadcn/components/ui/dialog.tsx'
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyHeader,
  EmptyIcon,
  EmptyTitle,
} from '@shadcn/components/ui/empty.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@shadcn/components/ui/input-group.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { PageContainer } from '@shadcn/components/ui/page-shell.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import { ColorPicker } from '@shadcn/components/ui/color-picker.tsx'
import { fetchHttpTextDesktop } from '@dev/desktop'
import { BookCard } from '@apps/Home/PublisherAccountManager'
import { WechatLocalDraftIcon } from '@apps/WechatLocalDraft/icon'
import { useLocalDraftGroups } from '@apps/WechatLocalDraft/store/localGroupStore'
import { WechatDevPlatformIcon, WechatMpIcon, WechatSettingsIcon } from './icon'
import { LocalGroupsTab } from './LocalGroupsTab'
import {
  DEFAULT_BOOK_AVATAR_RADIUS,
  DEFAULT_WECHAT_BOOK_PRESETS,
  isVirtualWechatDemoHiddenAtom,
  resolveWechatBookAppearance,
  wechatApiAccountsAtom,
  wechatDraftCountCacheAtom,
  type I_WechatAccountBookPreset,
  type I_WechatApiAccount,
} from './store/configStore'

/** 微信开发者平台：AppSecret 查看与重置、IP 白名单都在这里管理 */
const DEVELOPER_PLATFORM_URL = 'https://developers.weixin.qq.com/platform/'

/** 开发者平台里管理的三样东西（入口卡片上逐项列出） */
const PLATFORM_ITEMS = [
  { icon: Fingerprint, label: 'AppID', detail: '开发者 ID' },
  { icon: KeyRound, label: 'AppSecret', detail: '应用密钥' },
  { icon: Network, label: 'IP 白名单', detail: '本机出口 IP' },
]

/** 验证端点：官方「获取稳定版接口调用凭据」，重复调用不互相顶号 */
const VERIFY_ENDPOINT = 'https://api.weixin.qq.com/cgi-bin/stable_token'

/** 官方错误码 → 一句人话 */
const VERIFY_ERROR_HINTS: Record<string, string> = {
  '40013': 'AppID 不合法',
  '40125': 'AppSecret 不正确（重置过就用新密钥）',
  '41002': '缺少 AppID',
  '41004': '缺少 AppSecret',
  '40164': '本机 IP 不在白名单，复制下方地址去开发者平台添加',
}

interface I_VerifyFailure {
  hint: string
  ips: string[]
  raw: string
}

function extractIps(message: string): string[] {
  const ips: string[] = []
  const push = (ip: string) => {
    if (ip !== '' && !ips.includes(ip)) ips.push(ip)
  }
  const marked = /invalid ip\s+(\S+)\s+ipv6\s+(\S+)/.exec(message)
  if (isNotNil(marked)) {
    push(marked[1])
    push(marked[2].replace(/,+$/, ''))
    return ips
  }
  for (const match of message.matchAll(/::ffff:\d{1,3}(?:\.\d{1,3}){3}/g)) push(match[0])
  for (const match of message.matchAll(/\d{1,3}(?:\.\.\d{1,3}|\.\d{1,3}){2}/g)) {
    if (!ips.some((ip) => ip.includes(match[0]))) push(match[0])
  }
  return ips
}

function parseVerifyError({ code, message }: { code: number; message: string }): I_VerifyFailure {
  const hint = defaultTo(VERIFY_ERROR_HINTS[String(code)], `微信接口返回错误码 ${code}`)
  return { hint, ips: extractIps(message), raw: message }
}

/** 可复制的明文凭据小块（如 AppID）：实心 bg-control 底，标签 + 等宽值 */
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
    <div className="min-w-0 rounded-lg border border-border/70 bg-control px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground select-none">{label}</span>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={`复制 ${label}`}
          title="复制"
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {isCopied ? (
            <CheckCircle2 className="size-3.5 text-success-foreground" />
          ) : (
            <Copy className="size-3.5" />
          )}
        </button>
      </div>
      <p className="mt-1 truncate font-mono text-xs text-foreground">{value}</p>
    </div>
  )
}

/** 已保存的只写密钥块 */
function SealedSecretTile({ label }: { label: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-border/70 bg-control px-3 py-2.5">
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

const MAX_AVATAR_RADIUS_PX = 35

const HEX6_RE = /^#[0-9a-f]{6}$/i
const HEX3_RE = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i

function toValidHex({ value, fallback }: { value: string; fallback: string }): string {
  const trimmed = value.trim()
  if (HEX6_RE.test(trimmed)) return trimmed.toUpperCase()
  const shortMatch = HEX3_RE.exec(trimmed)
  if (isNotNil(shortMatch)) {
    return `#${shortMatch[1]}${shortMatch[1]}${shortMatch[2]}${shortMatch[2]}${shortMatch[3]}${shortMatch[3]}`.toUpperCase()
  }
  return fallback.toUpperCase()
}

function parseAvatarRadiusPx(raw: string): number {
  const trimmed = raw.trim()
  if (trimmed.endsWith('%')) {
    const pct = Number.parseFloat(trimmed)
    return isFinite(pct)
      ? clamp(Math.round((pct / 50) * MAX_AVATAR_RADIUS_PX), 0, MAX_AVATAR_RADIUS_PX)
      : 12
  }
  const px = Number.parseFloat(trimmed)
  return isFinite(px) ? clamp(Math.round(px), 0, MAX_AVATAR_RADIUS_PX) : 12
}

function formatAvatarRadiusValue(px: number): string {
  if (px >= MAX_AVATAR_RADIUS_PX) return '50%'
  return `${clamp(Math.round(px), 0, MAX_AVATAR_RADIUS_PX)}px`
}

const isWebImageUrl = (value: string): boolean => /^https?:\/\//i.test(value)

export function AvatarView({
  url,
  className,
  children,
}: {
  url: string
  className: string
  children?: ReactNode
}) {
  const [isBroken, setIsBroken] = useState(false)
  useEffect(() => {
    setIsBroken(false)
  }, [url])
  const isUsable = url !== '' && isWebImageUrl(url) && !isBroken
  const boxClass = `${className} shrink-0 overflow-hidden bg-muted select-none`
  if (!isUsable) {
    return (
      <div className={boxClass} aria-hidden>
        {children}
      </div>
    )
  }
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
    <div className="rounded-xl border border-border bg-card p-3.5 shadow-xs/5 min-[480px]:p-4">
      <div className="flex items-center gap-2.5">
        <AvatarView url={defaultTo(account.avatarUrl, '')} className="size-9 rounded-lg ring-1 ring-border/70">
          <span className="flex h-full w-full items-center justify-center bg-primary/10 text-xs font-semibold text-primary">
            {account.name.slice(0, 1)}
          </span>
        </AvatarView>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{account.name}</p>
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
        <Badge variant="success" size="sm">
          <CheckCircle2 />
          <span className="hidden min-[360px]:inline">已验证</span>
        </Badge>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            size="icon-xs"
            variant="ghost"
            className="text-muted-foreground hover:text-foreground"
            onClick={onEdit}
            title={`修改「${account.name}」`}
          >
            <Pencil className="size-3.5" />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            className="text-muted-foreground hover:bg-destructive/10 hover:text-error-foreground"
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

/** 验证失败警示卡：适配全量 8 套主题色，不用 mix-blend-multiply 硬写深灰 */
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
    <div className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/8 p-3.5">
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
              <button
                type="button"
                onClick={() => void copyIp(ip)}
                aria-label={`复制 ${ip}`}
                title="复制"
                className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                {copiedIp === ip ? (
                  <CheckCircle2 className="size-3.5 text-success-foreground" />
                ) : (
                  <Copy className="size-3.5" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}
      {failure.raw !== '' && (
        <div>
          <p className="text-xs font-medium text-muted-foreground select-none">原始报错</p>
          <pre className="mt-1.5 whitespace-pre-wrap break-all rounded-lg border border-border/70 bg-control px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground">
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
  const draftCountCache = useAtomValue(wechatDraftCountCacheAtom)
  const [isAddOpen, setIsAddOpen] = useState(false)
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
  const [avatarRadiusPx, setAvatarRadiusPx] = useState(() =>
    parseAvatarRadiusPx(DEFAULT_BOOK_AVATAR_RADIUS),
  )
  const [isShowSecret, setIsShowSecret] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<I_VerifyFailure | null>(null)

  const isEditing = isNotNil(editingId)
  const isFormReady =
    name.trim() !== '' && appId.trim() !== '' && (isEditing || appSecret.trim() !== '')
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
  const previewAvatar =
    avatarUrl.trim() !== '' && isWebImageUrl(avatarUrl.trim()) ? avatarUrl.trim() : void 0
  const previewCount =
    isNotNil(editingId) && has(draftCountCache, editingId) ? draftCountCache[editingId] : 12

  const applyPreset = (preset: I_WechatAccountBookPreset) => {
    setSpineTop(preset.spine[0])
    setSpineBottom(preset.spine[1])
    setCoverStart(preset.cover[0])
    setCoverEnd(preset.cover[1])
  }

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
    setAvatarRadiusPx(parseAvatarRadiusPx(initialAppearance.avatarRadius))
    setIsShowSecret(false)
    setVerifyError(null)
    setIsAddOpen(true)
  }

  const openEdit = (
    account: I_WechatApiAccount,
    index: number,
    initialTab: 'basic' | 'appearance' = 'basic',
  ) => {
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
    setAvatarRadiusPx(parseAvatarRadiusPx(appearance.avatarRadius))
    setIsShowSecret(false)
    setVerifyError(null)
    setIsAddOpen(true)
  }

  const handleDialogOpenChange = (isOpen: boolean) => {
    setIsAddOpen(isOpen)
    if (!isOpen) {
      setAppSecret('')
      setIsShowSecret(false)
    }
  }

  const submit = async () => {
    if (!isFormReady || isAvatarInvalid || isVerifying) return
    const existing = isNotNil(editingId)
      ? accounts.find((account) => account.id === editingId)
      : void 0
    const avatar = avatarUrl.trim()
    const trimmedAppId = appId.trim()
    const trimmedSecret = appSecret.trim()
    const effectiveSecret =
      isNotNil(existing) && trimmedSecret === '' ? existing.appSecret : trimmedSecret
    const bookTheme = {
      spine: resolvedSpine,
      cover: resolvedCover,
    }
    const next = {
      name: name.trim(),
      appId: trimmedAppId,
      appSecret: effectiveSecret,
      avatarUrl: avatar === '' ? void 0 : avatar,
      bookTheme,
      avatarRadius: resolvedAvatarRadius,
    }
    const isCredentialsChanged =
      isNil(existing) ||
      existing.appId !== next.appId ||
      (trimmedSecret !== '' && existing.appSecret !== trimmedSecret)
    if (isNotNil(existing) && !isCredentialsChanged) {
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
        body: JSON.stringify({
          grant_type: 'client_credential',
          appid: next.appId,
          secret: next.appSecret,
        }),
      })
      if (isNil(text)) {
        setVerifyError({
          hint: '浏览器里无法直连微信接口，请在桌面版应用里操作',
          ips: [],
          raw: '',
        })
        return
      }
      const result = JSON.parse(text) as {
        errcode?: number
        errmsg?: string
        access_token?: string
      }
      if (isNotNil(result.errcode)) {
        setVerifyError(
          parseVerifyError({ code: result.errcode, message: defaultTo(result.errmsg, '') }),
        )
        return
      }
      if (isNil(result.access_token) || result.access_token === '') {
        setVerifyError({ hint: '接口没有返回凭据，请检查网络', ips: [], raw: text.slice(0, 200) })
        return
      }
      if (isNotNil(existing)) {
        setAccounts(
          accounts.map((account) => (account.id === editingId ? { ...account, ...next } : account)),
        )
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

  const { groups: localGroups } = useLocalDraftGroups()
  const [isVirtualDemoHidden, setIsVirtualDemoHidden] = useAtom(isVirtualWechatDemoHiddenAtom)
  const [searchParams, setSearchParams] = useSearchParams()
  const activeSettingsTab =
    searchParams.get('tab') === 'local-groups' ? 'local-groups' : 'accounts'
  const handleSettingsTabChange = (nextTab: string) => {
    if (nextTab === 'local-groups') {
      setSearchParams({ tab: 'local-groups' }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  return (
    <PageContainer width="narrow" className="max-w-2xl gap-5 pt-3 pb-8">
      <Tabs value={activeSettingsTab} onValueChange={handleSettingsTabChange} className="w-full">
        <TabsList
          size="lg"
          className="grid h-11 w-full grid-cols-2 rounded-xl border border-border/80 bg-muted/75 p-1 shadow-xs/5 [&_[data-slot=tabs-indicator]]:rounded-lg [&_[data-slot=tabs-indicator]]:shadow-xs [&_[data-slot=tabs-indicator]]:ring-1 [&_[data-slot=tabs-indicator]]:ring-border/50"
        >
          <TabsTrigger value="accounts" className="gap-1.5 rounded-lg px-1.5 text-xs font-medium sm:gap-2 sm:px-2 sm:text-[13.5px]">
            <WechatMpIcon className="size-4 shrink-0 opacity-85 transition-opacity group-data-active:opacity-100" />
            <span className="truncate">公众号账号</span>
            <Badge
              variant="secondary"
              size="sm"
              className="bg-foreground/8 text-muted-foreground group-data-active:bg-success/15 group-data-active:text-success-foreground"
            >
              {accounts.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="local-groups" className="gap-1.5 rounded-lg px-1.5 text-xs font-medium sm:gap-2 sm:px-2 sm:text-[13.5px]">
            <WechatLocalDraftIcon className="size-[18px] shrink-0 opacity-85 transition-opacity group-data-active:opacity-100" />
            <span className="truncate">本地微信草稿分组</span>
            <Badge
              variant="secondary"
              size="sm"
              className="bg-foreground/8 text-muted-foreground group-data-active:bg-info/15 group-data-active:text-info-foreground"
            >
              {localGroups.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="mt-2.5 space-y-5">
          {/* 开发者平台入口卡：适配全量亮暗主题 */}
          <a
            href={DEVELOPER_PLATFORM_URL}
            target="_blank"
            rel="noreferrer"
            className="group block rounded-xl border border-border bg-card p-3.5 shadow-xs/5 transition-colors hover:border-[#07C160]/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none min-[480px]:p-4"
          >
            <div className="flex items-center gap-3">
              <WechatDevPlatformIcon className="hidden size-7 shrink-0 min-[400px]:block" />
              <p className="min-w-0 flex-1 text-sm leading-5 font-semibold text-foreground">
                打开微信开发者平台绑定微信公众号
              </p>
              <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#07C160] px-2.5 text-xs font-medium text-white transition-colors group-hover:bg-[#06ad56]">
                <span className="hidden min-[360px]:inline">打开</span>
                <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {PLATFORM_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-control px-2.5 py-1 text-xs"
                  >
                    <Icon className="size-3.5 shrink-0 text-[#07C160]" />
                    <span className="font-medium text-foreground">{item.label}</span>
                    <span className="text-[11px] text-muted-foreground">{item.detail}</span>
                  </span>
                )
              })}
            </div>
          </a>

          {/* 已添加的账号 */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 px-0.5">
              <h3 className="flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-semibold text-foreground">
                已添加的账号
                {accounts.length > 0 && <Badge variant="secondary" size="sm">{accounts.length}</Badge>}
              </h3>
              {accounts.length > 0 && (
                <Button size="sm" variant="outline" onClick={openAdd}>
                  <Plus className="size-3.5" />
                  添加账号
                </Button>
              )}
            </div>

            {accounts.length === 0 ? (
              <Empty className="border-solid bg-card py-10">
                <EmptyIcon>
                  <WechatSettingsIcon className="size-6" />
                </EmptyIcon>
                <EmptyHeader>
                  <EmptyTitle>还没有添加公众号账号</EmptyTitle>
                  <EmptyDescription>调用官方稳定凭据接口验证后保存，密钥仅落盘本机</EmptyDescription>
                </EmptyHeader>
                <EmptyActions>
                  <Button size="sm" onClick={openAdd}>
                    <Plus className="size-3.5" />
                    添加账号
                  </Button>
                </EmptyActions>
              </Empty>
            ) : (
              <div className="space-y-2.5">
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

            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs text-muted-foreground">
              <p>添加时经官方接口验证，凭据仅保存在本机</p>
              {accounts.length > 0 && isVirtualDemoHidden && (
                <button
                  type="button"
                  onClick={() => {
                    setIsVirtualDemoHidden(false)
                    toast.success('已恢复首页模拟样例显示')
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 text-primary transition-colors hover:underline"
                >
                  <Eye className="size-3.5" />
                  <span>恢复首页模拟样例</span>
                </button>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="local-groups" className="mt-2.5">
          <LocalGroupsTab />
        </TabsContent>
      </Tabs>

      {/* 添加 / 修改账号对话框 */}
      <Dialog open={isAddOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent
          aria-describedby={void 0}
          className="max-w-md max-[480px]:max-w-[calc(100vw-2rem)]"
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
            <TabsList className="grid w-full grid-cols-2" size="sm">
              <TabsTrigger value="basic">基础与凭据</TabsTrigger>
              <TabsTrigger value="appearance">书本外观</TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="mt-3 space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="wechat-account-avatar">头像（网页链接，可选）</Label>
                <AvatarView url={avatarUrl.trim()} className="size-16 rounded-xl ring-1 ring-border" />
                <Textarea
                  id="wechat-account-avatar"
                  value={avatarUrl}
                  onChange={(event) => setAvatarUrl(event.target.value.replace(/\s+/g, ''))}
                  placeholder="https://… 图片地址"
                  spellCheck={false}
                  autoComplete="off"
                  rows={1}
                  className="min-h-9 py-1.5 font-mono text-xs"
                />
                {isAvatarInvalid && (
                  <p className="text-xs text-error-foreground">仅支持 http/https 网页链接</p>
                )}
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
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wechat-secret">AppSecret（应用密钥）</Label>
                {isEditing ? (
                  <Input
                    id="wechat-secret"
                    type="password"
                    value={appSecret}
                    onChange={(event) => setAppSecret(event.target.value)}
                    placeholder="留空保持原密钥不变，输入新密钥将覆盖"
                    spellCheck={false}
                    autoComplete="new-password"
                    className="font-mono"
                  />
                ) : (
                  <InputGroup>
                    <InputGroupInput
                      id="wechat-secret"
                      type={isShowSecret ? 'text' : 'password'}
                      value={appSecret}
                      onChange={(event) => setAppSecret(event.target.value)}
                      placeholder="32 位密钥，仅在微信开发者平台可见"
                      spellCheck={false}
                      autoComplete="new-password"
                      className="font-mono"
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        size="icon-xs"
                        aria-label={isShowSecret ? '隐藏密钥' : '显示密钥'}
                        onClick={() => setIsShowSecret(!isShowSecret)}
                      >
                        {isShowSecret ? <EyeOff /> : <Eye />}
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                )}
                {isEditing && (
                  <p className="text-[11px] text-muted-foreground">
                    原密钥已锁定不可查看；若需更换，直接粘贴新密钥并验证保存
                  </p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="appearance" className="mt-3 space-y-4">
              <div className="flex items-center justify-center rounded-xl border border-border/70 bg-muted/30 pt-5 pb-12">
                <BookCard
                  variant="account"
                  onClick={() => {}}
                  initial={previewInitial}
                  name={previewName}
                  avatar={previewAvatar}
                  avatarRadius={resolvedAvatarRadius}
                  spineColors={resolvedSpine}
                  coverColors={resolvedCover}
                  coverCount={previewCount}
                  bottomLabel={previewName}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">快捷配色</Label>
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
                        className="group flex cursor-pointer flex-col items-center gap-1.5 outline-none"
                      >
                        <span
                          className={`flex h-10 w-8 overflow-hidden rounded-[5px] border border-border shadow-xs transition-all duration-200 group-hover:-translate-y-0.5 ${
                            isActive ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''
                          }`}
                        >
                          <span
                            className="h-full w-2 shrink-0"
                            style={{
                              background: `linear-gradient(to bottom, ${preset.spine[0]}, ${preset.spine[1]})`,
                            }}
                          />
                          <span
                            className="h-full flex-1"
                            style={{
                              background: `linear-gradient(to bottom right, ${preset.cover[0]}, ${preset.cover[1]})`,
                            }}
                          />
                        </span>
                        <span
                          className={`text-[11px] leading-none transition-colors ${
                            isActive
                              ? 'font-medium text-foreground'
                              : 'text-muted-foreground group-hover:text-foreground'
                          }`}
                        >
                          {preset.label}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">书脊渐变</Label>
                    <span
                      className="h-2 w-14 rounded-full border border-border"
                      style={{
                        background: `linear-gradient(to right, ${resolvedSpine[0]}, ${resolvedSpine[1]})`,
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <ColorPicker
                      modal
                      align="center"
                      sideOffset={8}
                      contentClassName="z-80 pointer-events-auto"
                      label="上色"
                      title="书脊上色"
                      value={spineTop}
                      fallback={fallbackAppearance.spine[0]}
                      onChange={(c) => setSpineTop(c.toUpperCase())}
                    />
                    <ColorPicker
                      modal
                      align="center"
                      sideOffset={8}
                      contentClassName="z-80 pointer-events-auto"
                      label="下色"
                      title="书脊下色"
                      value={spineBottom}
                      fallback={fallbackAppearance.spine[1]}
                      onChange={(c) => setSpineBottom(c.toUpperCase())}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">封面渐变</Label>
                    <span
                      className="h-2 w-14 rounded-full border border-border"
                      style={{
                        background: `linear-gradient(to right, ${resolvedCover[0]}, ${resolvedCover[1]})`,
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <ColorPicker
                      modal
                      align="center"
                      sideOffset={8}
                      contentClassName="z-80 pointer-events-auto"
                      label="左上"
                      title="封面左上色"
                      value={coverStart}
                      fallback={fallbackAppearance.cover[0]}
                      onChange={(c) => setCoverStart(c.toUpperCase())}
                    />
                    <ColorPicker
                      modal
                      align="center"
                      sideOffset={8}
                      contentClassName="z-80 pointer-events-auto"
                      label="右下"
                      title="封面右下色"
                      value={coverEnd}
                      fallback={fallbackAppearance.cover[1]}
                      onChange={(c) => setCoverEnd(c.toUpperCase())}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground">封面头像圆角</Label>
                  <span className="font-mono text-xs text-foreground tabular-nums">
                    {avatarRadiusPx >= MAX_AVATAR_RADIUS_PX ? '圆形 (50%)' : `${avatarRadiusPx}px`}
                  </span>
                </div>
                <Slider
                  value={[avatarRadiusPx]}
                  onValueChange={(values: number[]) => setAvatarRadiusPx(defaultTo(values[0], 12))}
                  min={0}
                  max={MAX_AVATAR_RADIUS_PX}
                  step={1}
                />
                <div className="flex items-center justify-between text-[10px] text-muted-foreground/80 select-none">
                  <button
                    type="button"
                    onClick={() => setAvatarRadiusPx(0)}
                    className="cursor-pointer hover:text-foreground"
                  >
                    直角
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvatarRadiusPx(12)}
                    className="cursor-pointer hover:text-foreground"
                  >
                    标准
                  </button>
                  <button
                    type="button"
                    onClick={() => setAvatarRadiusPx(MAX_AVATAR_RADIUS_PX)}
                    className="cursor-pointer hover:text-foreground"
                  >
                    圆形
                  </button>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {isNotNil(verifyError) && <VerifyErrorCard failure={verifyError} />}
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => handleDialogOpenChange(false)}>
              取消
            </Button>
            <Button
              size="sm"
              onClick={() => void submit()}
              disabled={!isFormReady || isAvatarInvalid || isVerifying}
            >
              {isVerifying ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              {isVerifying ? '验证中…' : isEditing ? '保存修改' : '添加并验证'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}

export default WechatSettings

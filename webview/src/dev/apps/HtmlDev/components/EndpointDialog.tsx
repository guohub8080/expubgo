/** @jsxImportSource react */
/**
 * 目标开发服 / 订阅源配置弹窗：纯 HTTP/HTTPS 地址输入 + 一键探测 `/__expub__/info.json`（零 Token 配置）。
 */
import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Plug, ShieldAlert, Trash2 } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import {
  normalizeDevServerBaseUrl,
  resolveDevServerExPubAssetUrl,
  type I_DevServerInfo,
} from '@guohub8080/expub-tool/protocol'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@shadcn/components/ui/dialog.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { fetchDevServerInfo } from '../services/htmlDevClient'
import type { I_HtmlDevEndpoint } from '../store/useHtmlDevStore'

interface I_EndpointDialogProps {
  isOpen: boolean
  editingEndpoint: I_HtmlDevEndpoint | null
  onOpenChange: (isOpen: boolean) => void
  onSave: (input: { id?: string; name: string; baseUrl: string }) => void
  onDelete?: (id: string) => void
}

export default function EndpointDialog({
  isOpen,
  editingEndpoint,
  onOpenChange,
  onSave,
  onDelete,
}: I_EndpointDialogProps) {
  const [name, setName] = useState('')
  const [baseUrl, setBaseUrl] = useState('http://127.0.0.1:4321')
  const [isTesting, setIsTesting] = useState(false)
  const [testInfo, setTestInfo] = useState<I_DevServerInfo | null>(null)
  const [testError, setTestError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    if (isNotNil(editingEndpoint)) {
      setName(editingEndpoint.name)
      setBaseUrl(editingEndpoint.baseUrl)
    } else {
      setName('')
      setBaseUrl('http://127.0.0.1:4321')
    }
    setTestInfo(null)
    setTestError(null)
  }, [isOpen, editingEndpoint])

  const normalized = normalizeDevServerBaseUrl(baseUrl)
  const isUrlValid = normalized !== ''

  const handleTest = async () => {
    if (!isUrlValid || isTesting) return
    setIsTesting(true)
    setTestInfo(null)
    setTestError(null)
    try {
      const infoRes = await fetchDevServerInfo({ baseUrl: normalized })
      if (!infoRes.isOk || isNilInfo(infoRes.value)) {
        setTestError(defaultTo(infoRes.error, '连接失败'))
        return
      }
      setTestInfo(infoRes.value)
      if (name.trim() === '') {
        setName(infoRes.value.account.name)
      }
    } finally {
      setIsTesting(false)
    }
  }

  const handleSubmit = () => {
    if (!isUrlValid) return
    onSave({
      id: editingEndpoint?.id,
      name: name.trim() !== '' ? name.trim() : defaultTo(testInfo?.account.name, normalized),
      baseUrl: normalized,
    })
    onOpenChange(false)
  }

  const testAvatarUrl =
    isNotNil(testInfo?.account.avatar) && testInfo.account.avatar.trim() !== ''
      ? resolveDevServerExPubAssetUrl({ baseUrl: normalized, assetPath: testInfo.account.avatar })
      : null

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>{isNotNil(editingEndpoint) ? '编辑开发服 / 订阅源' : '添加开发服 / 订阅源'}</DialogTitle>
          <DialogDescription>
            填入符合 <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">/__expub__/info.json</code> 协议的本地开发服或静态订阅地址（如 <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">127.0.0.1:4321</code> 或 GitHub Pages 地址）。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="html-dev-url" className="text-xs">
              服务或订阅地址（baseUrl）
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="html-dev-url"
                value={baseUrl}
                onChange={(e) => {
                  setBaseUrl(e.target.value)
                  setTestInfo(null)
                  setTestError(null)
                }}
                placeholder="http://127.0.0.1:4321 或 https://user.github.io/repo"
                className="h-9 flex-1 font-mono text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0 gap-1.5 px-3 text-xs"
                disabled={!isUrlValid || isTesting}
                onClick={() => void handleTest()}
              >
                {isTesting ? <Loader2 className="size-3.5 animate-spin" /> : <Plug className="size-3.5" />}
                <span>测试连接</span>
              </Button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="html-dev-name" className="text-xs">
              显示名称（可选）
            </Label>
            <Input
              id="html-dev-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="留空则连接后自动使用账号名"
              className="h-9 text-xs"
            />
          </div>

          {isNotNil(testInfo) && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/8 px-3 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-400">
                {isNotNil(testAvatarUrl) && testAvatarUrl !== '' ? (
                  <img
                    src={testAvatarUrl}
                    alt={testInfo.account.name}
                    className="size-5 shrink-0 rounded object-cover"
                  />
                ) : (
                  <CheckCircle2 className="size-4 shrink-0" />
                )}
                <span>已连通：{testInfo.account.name}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Badge variant="secondary" className="text-[10px]">
                  {testInfo.protocol} v{testInfo.version}
                </Badge>
                <Badge variant="secondary" className="text-[10px]">
                  共 {testInfo.wechat.total} 篇
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  {testInfo.wechat.pageSize} 篇/页 · {testInfo.wechat.totalPages} 页
                </Badge>
                {isNotNil(testInfo.wechat.searchIndex) && (
                  <Badge variant="outline" className="text-[10px]">支持全量搜索</Badge>
                )}
              </div>
            </div>
          )}

          {isNotNil(testError) && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-xs text-destructive">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              <span className="leading-relaxed">{testError}</span>
            </div>
          )}
        </div>

        <DialogFooter className="flex items-center justify-between gap-2 sm:justify-between">
          <div>
            {isNotNil(editingEndpoint) && isNotNil(onDelete) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => {
                  onDelete(editingEndpoint.id)
                  onOpenChange(false)
                }}
              >
                <Trash2 className="size-3.5" />
                <span>删除源</span>
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="button" size="sm" disabled={!isUrlValid} onClick={handleSubmit}>
              保存并连接
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function isNilInfo(info: I_DevServerInfo | undefined): info is undefined {
  return !isNotNil(info)
}

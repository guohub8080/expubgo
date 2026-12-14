/** @jsxImportSource react */
/**
 * 目标开发服务器端点配置弹窗：新增/编辑端点地址与可选 Token，并内置实时握手连通性自检。
 */
import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Plug, ShieldAlert, Trash2 } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import {
  buildDevServerUrl,
  normalizeDevServerBaseUrl,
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
import { fetchDevServerInfo, requestDevServerTicket } from '../services/htmlDevClient'
import type { I_HtmlDevEndpoint } from '../store/useHtmlDevStore'

interface I_EndpointDialogProps {
  isOpen: boolean
  editingEndpoint: I_HtmlDevEndpoint | null
  onOpenChange: (isOpen: boolean) => void
  onSave: (input: { id?: string; name: string; baseUrl: string; token?: string }) => void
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
  const [baseUrl, setBaseUrl] = useState('http://127.0.0.1:5173')
  const [token, setToken] = useState('')
  const [isTesting, setIsTesting] = useState(false)
  const [testInfo, setTestInfo] = useState<I_DevServerInfo | null>(null)
  const [testError, setTestError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    if (isNotNil(editingEndpoint)) {
      setName(editingEndpoint.name)
      setBaseUrl(editingEndpoint.baseUrl)
      setToken(defaultTo(editingEndpoint.token, ''))
    } else {
      setName('')
      setBaseUrl('http://127.0.0.1:5173')
      setToken('')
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
      if (!infoRes.isOk) {
        setTestError(infoRes.error)
        return
      }
      if (infoRes.value.capabilities.authRequired) {
        const ticketRes = await requestDevServerTicket({
          baseUrl: normalized,
          token: token.trim() !== '' ? token.trim() : void 0,
        })
        if (!ticketRes.isOk) {
          setTestError(`已握手到「${infoRes.value.project.name}」，但${ticketRes.error}`)
          return
        }
      }
      setTestInfo(infoRes.value)
      if (name.trim() === '') {
        setName(infoRes.value.project.name)
      }
    } finally {
      setIsTesting(false)
    }
  }

  const handleSubmit = () => {
    if (!isUrlValid) return
    onSave({
      id: editingEndpoint?.id,
      name: name.trim() !== '' ? name.trim() : defaultTo(testInfo?.project.name, normalized),
      baseUrl: normalized,
      token: token.trim() !== '' ? token.trim() : void 0,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>{isNotNil(editingEndpoint) ? '编辑开发服务器' : '连接开发服务器'}</DialogTitle>
          <DialogDescription>
            填写你自己的开发服务器地址（如 <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">192.168.1.1:8080</code> 或 <code className="rounded bg-muted px-1 py-0.5 font-mono text-[11px]">127.0.0.1:5173</code>），由 ExPubGo 主动发起握手并拉取条目，不限语言与目录结构。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3.5 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="html-dev-url" className="text-xs">
              服务器地址（baseUrl）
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
                placeholder="http://127.0.0.1:5173"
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
              placeholder="留空则握手后自动使用服务端工程名"
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="html-dev-token" className="text-xs">
              访问 Token（可选）
            </Label>
            <Input
              id="html-dev-token"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="仅目标服务器启用鉴权时需要填写"
              className="h-9 font-mono text-xs"
            />
          </div>

          {isNotNil(testInfo) && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/8 px-3 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-400">
                {isNotNil(testInfo.project.avatar) && testInfo.project.avatar.trim() !== '' ? (
                  <img
                    src={
                      /^https?:\/\/|^data:/i.test(testInfo.project.avatar.trim())
                        ? testInfo.project.avatar.trim()
                        : buildDevServerUrl({ baseUrl: normalized, path: testInfo.project.avatar.trim() })
                    }
                    alt={testInfo.project.name}
                    className="size-5 shrink-0 rounded object-cover"
                  />
                ) : (
                  <CheckCircle2 className="size-4 shrink-0" />
                )}
                <span>握手成功：{testInfo.project.name}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Badge variant="secondary" className="text-[10px]">
                  {testInfo.serverName} v{testInfo.serverVersion}
                </Badge>
                <Badge variant="secondary" className="text-[10px]">
                  协议 v{testInfo.protocolVersion}
                </Badge>
                {testInfo.capabilities.hmr && (
                  <Badge variant="outline" className="text-[10px]">HMR</Badge>
                )}
                {testInfo.capabilities.xray && (
                  <Badge variant="outline" className="text-[10px]">XRay</Badge>
                )}
                {testInfo.capabilities.flatten && (
                  <Badge variant="outline" className="text-[10px]">服务端拍平</Badge>
                )}
                {testInfo.capabilities.authRequired && (
                  <Badge variant="outline" className="text-[10px]">Token 已验证</Badge>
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
                <span>删除端点</span>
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

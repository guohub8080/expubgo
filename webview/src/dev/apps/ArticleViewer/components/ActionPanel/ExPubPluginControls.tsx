/** @jsxImportSource react */
/**
 * ExPubPlugin 浏览器扩展发送按钮行与安装引导弹窗（仅导出 React 组件）。
 */
import { AlertTriangle, ChevronRight, Loader2, PlugZap, RefreshCw, Send } from 'lucide-react'
import { GithubIcon } from '@dev/components/icons/GithubIcon.tsx'
import { IS_DESKTOP } from '@dev/desktop'
import { Alert, AlertDescription } from '@shadcn/components/ui/alert.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { ButtonGroupItem, ButtonTableRow } from '@shadcn/components/ui/button-group.tsx'
import { Dialog, DialogContent, DialogHeader, DialogPanel, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import type { T_ExPubPluginProbeState } from './exPubPluginUtils'

export interface I_ExPubPluginSendButtonRowProps {
  probeState: T_ExPubPluginProbeState
  isSending: boolean
  isDisabled?: boolean
  isShowDisabledOnDesktop?: boolean
  onSendClick: () => void
  onOpenInstallDialog: () => void
}

/** ButtonTable 中的「发送至ExPubPlugin插件」行（Web 五态 + 桌面端可选置灰展示） */
export function ExPubPluginSendButtonRow(props: I_ExPubPluginSendButtonRowProps) {
  if (IS_DESKTOP) {
    if (props.isShowDisabledOnDesktop !== true) return null
    return (
      <ButtonTableRow>
        <ButtonGroupItem
          className="h-11"
          disabled
          title="桌面客户端不含浏览器扩展环境，可直接点击下方复制富文本粘贴至公众号后台"
        >
          <Send className="h-4 w-4" />
          <span className="text-sm font-medium">发送至ExPubPlugin插件</span>
        </ButtonGroupItem>
      </ButtonTableRow>
    )
  }

  const isButtonDisabled =
    props.isSending ||
    props.probeState === 'probing' ||
    (props.probeState === 'ready' && props.isDisabled === true)

  return (
    <ButtonTableRow>
      <ButtonGroupItem
        className="h-11"
        disabled={isButtonDisabled}
        onClick={() => {
          if (props.probeState !== 'ready') {
            props.onOpenInstallDialog()
            return
          }
          props.onSendClick()
        }}
      >
        {props.probeState === 'probing' ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm font-medium">检测插件中…</span>
          </>
        ) : props.probeState === 'missing' ? (
          <>
            <PlugZap className="h-4 w-4" />
            <span className="text-sm font-medium">未检测到ExPubPlugin插件</span>
          </>
        ) : props.probeState === 'stale' ? (
          <>
            <RefreshCw className="h-4 w-4" />
            <span className="text-sm font-medium">插件已更新，请刷新页面</span>
          </>
        ) : props.probeState === 'outdated' ? (
          <>
            <PlugZap className="h-4 w-4" />
            <span className="text-sm font-medium">插件版本过旧，请更新</span>
          </>
        ) : props.isSending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm font-medium">发送中…</span>
          </>
        ) : (
          <>
            <Send className="h-4 w-4" />
            <span className="text-sm font-medium">发送至ExPubPlugin插件</span>
          </>
        )}
      </ButtonGroupItem>
    </ButtonTableRow>
  )
}

export interface I_ExPubPluginInstallDialogProps {
  isOpen: boolean
  probeState: T_ExPubPluginProbeState
  onOpenChange: (isOpen: boolean) => void
  onReprobe: () => void
}

/** ExPubPlugin 未检测到 / 孤儿实例 / 协议过旧时的引导弹窗 */
export function ExPubPluginInstallDialog(props: I_ExPubPluginInstallDialogProps) {
  return (
    <Dialog open={props.isOpen} onOpenChange={props.onOpenChange}>
      <DialogContent aria-describedby={void 0} className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {props.probeState === 'stale'
              ? '刷新页面以启用插件'
              : props.probeState === 'outdated'
                ? '更新 ExPubPlugin插件'
                : '安装 ExPubPlugin插件'}
          </DialogTitle>
        </DialogHeader>
        <DialogPanel className="space-y-2.5 py-2">
          {props.probeState === 'stale' && (
            <Alert variant="warning" className="py-2.5">
              <AlertTriangle />
              <AlertDescription className="text-warning-foreground">
                检测到当前页面的插件脚本是旧实例（扩展更新/重载后未刷新）。请先按 F5 刷新本页面，再点「重新检测插件」。
              </AlertDescription>
            </Alert>
          )}
          {props.probeState === 'outdated' && (
            <Alert variant="warning" className="py-2.5">
              <AlertTriangle />
              <AlertDescription className="text-warning-foreground">
                检测到旧版插件协议。请更新到最新版并刷新页面，再点「重新检测插件」。
              </AlertDescription>
            </Alert>
          )}
          {[
            {
              icon: (
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg">
                  <path d="M923.69886 761.758375a328.212997 328.212997 0 0 1-41.986312 18.793873 408.90669 408.90669 0 0 1-143.553199 25.991526c-189.138338 0-353.884628-129.957632-353.884629-297.10314a125.479092 125.479092 0 0 1 65.578621-109.16441c-171.144204 7.197653-215.129864 185.539511-215.129865 289.905486 0 295.503661 272.311222 325.493884 331.092059 325.493884 31.589701 0 79.174188-9.197002 107.964802-18.394003l5.198305-1.599479a511.833134 511.833134 0 0 0 266.313178-211.131168 15.994785 15.994785 0 0 0-4.798436-21.99283 16.834512 16.834512 0 0 0-16.794524-0.799739z" fill="#0F5197" />
                  <path d="M422.662206 965.29202A317.816387 317.816387 0 0 1 331.891798 880.119787a322.734783 322.734783 0 0 1 117.961543-479.843563 132.47681 132.47681 0 0 1 61.979793-15.994786 130.317514 130.317514 0 0 1 102.766497 51.983053 128.79801 128.79801 0 0 1 25.591657 74.775622c0-0.799739 97.968061-318.29623-319.895709-318.296231-175.54277 0-319.895709 166.745638-319.895709 312.698056a521.50998 521.50998 0 0 0 48.384226 223.926996 512.113043 512.113043 0 0 0 625.396111 268.312526 303.02121 303.02121 0 0 1-251.518001-32.38944z" fill="#0C88DA" />
                  <path d="M609.001456 595.412606c-3.198957 3.998696-13.195698 9.996741-13.195698 22.792569 0 10.396611 6.797784 20.393351 18.793873 28.790614 57.581228 39.986964 165.945899 34.788658 166.345769 34.788659a238.922108 238.922108 0 0 0 121.160499-33.18918 245.120087 245.120087 0 0 0 121.56037-211.531038c1.199609-89.570799-31.989571-149.151374-45.185269-175.54277a440.496391 440.496391 0 0 0-83.732702-113.842886 493.639066 493.639066 0 0 0-142.673486-97.088347A582.530086 582.530086 0 0 0 511.833134 0.006718 511.833134 511.833134 0 0 0 0 504.642199c1.999348-145.952417 147.152026-263.91396 319.895709-263.91396 13.995437 0 93.969365 1.199609 167.945247 40.386833 65.178751 34.388789 99.567539 75.575361 123.159848 116.761934 24.791917 42.786051 29.190483 96.368582 29.190484 117.961543s-10.79648 53.182662-31.189832 79.574057z" fill="#2CC3D5" />
                  <path d="M649.548237 15.12179s372.638514 385.154434-48.544174 593.246592c0 0-27.231122 45.225256 102.846471 68.61763 0 0 215.489747 46.824734 302.461393-142.513538 17.51429-59.380641 33.109206-151.390644-13.195698-253.797259a427.860511 427.860511 0 0 0-76.974905-113.682937 546.381871 546.381871 0 0 0-113.083134-94.68913c-68.457682-34.988593-153.509953-57.181358-153.509953-57.181358z" fill="#49D668" />
                </svg>
              ),
              name: 'Edge 插件商店',
              desc: '官方商店安装，可自动更新',
              href: 'https://microsoftedge.microsoft.com/addons/detail/nbpemcmeidndafddcdoajmdegjaemdef',
            },
            {
              icon: (
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg">
                  <path d="M160 32c-12 0-24.8 4.8-33.6 14.4S112 68 112 80v864c0 12 4.8 24.8 14.4 33.6 9.6 9.6 21.6 14.4 33.6 14.4h704c12 0 24.8-4.8 33.6-14.4 9.6-9.6 14.4-21.6 14.4-33.6V304L640 32H160z" fill="#5ACC9B" />
                  <path d="M912 304H688c-12 0-24.8-4.8-33.6-14.4-9.6-8.8-14.4-21.6-14.4-33.6V32l272 272z" fill="#BDEBD7" />
                  <path d="M500.8 684.8c3.2 2.4 6.4 4.8 11.2 4.8 4 0 8-1.6 11.2-4.8l142.4-136c2.4-2.4 3.2-5.6 1.6-8.8-1.6-3.2-4-4.8-7.2-4.8H576v-136c0-4-1.6-8-4.8-11.2-3.2-3.2-7.2-4.8-11.2-4.8H464c-4 0-8 1.6-11.2 4.8-3.2 3.2-4.8 7.2-4.8 11.2v136H364c-3.2 0-6.4 1.6-7.2 4.8-1.6 3.2 0 6.4 1.6 8.8l142.4 136zM712 751.2H312c-8.8 0-16 7.2-16 16s7.2 16 16 16h400c8.8 0 16-7.2 16-16s-7.2-16-16-16z" fill="#FFFFFF" />
                </svg>
              ),
              name: '直接下载 ZIP',
              desc: '最新版 v0.3.6 · 手动安装',
              href: 'https://assets.guohub.top/expubgo/expubgo-wechat-plugin-v0.3.6.zip',
            },
            {
              icon: <GithubIcon className="h-5 w-5 shrink-0" />,
              name: '通过 GitHub 安装',
              desc: '插件源码仓库与安装说明',
              href: 'https://github.com/guohub8080/expub-plugin',
            },
          ].map((opt) => (
            <a
              key={opt.name}
              href={opt.href}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-lg border border-border p-3 no-underline transition-colors hover:bg-accent"
            >
              {opt.icon}
              <span className="min-w-0">
                <span className="block text-sm font-medium leading-tight text-foreground">{opt.name}</span>
                <span className="block text-xs leading-tight mt-1 text-muted-foreground">{opt.desc}</span>
              </span>
              <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
            </a>
          ))}
          <div className="rounded-lg bg-muted/50 p-3 space-y-1.5">
            <p className="text-xs font-medium text-foreground">ZIP 安装步骤</p>
            <ol className="text-xs text-muted-foreground leading-relaxed space-y-1">
              <li>① 打开扩展管理页 edge://extensions 或 chrome://extensions，开启「开发者模式」。</li>
              <li>② 将 ZIP 拖入扩展页即可直接安装；也可解压后点「加载解压缩的扩展」。</li>
              <li>③ 安装完成后请刷新页面重试。</li>
            </ol>
          </div>
          <p className="text-xs text-warning-foreground">
            手机浏览器可能存在兼容性问题，推荐在电脑上使用。
          </p>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={props.onReprobe}
          >
            <RefreshCw className="size-4" />
            重新检测插件
          </Button>
        </DialogPanel>
      </DialogContent>
    </Dialog>
  )
}

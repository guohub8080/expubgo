/** @jsxImportSource react */
/**
 * 微信配置 工具图标（export 导出复用：Home 卡片 / Navigation 等任意消费方）
 * 尺寸由消费方通过 className 控制，如 <WechatSettingsIcon className="w-9 h-9" />
 */
import { KeyRound } from 'lucide-react'

export const WechatSettingsIcon = ({ className = 'w-9 h-9' }: { className?: string }) => (
  <div className={className}>
    <KeyRound className="w-full h-full" strokeWidth={1.8} />
  </div>
)

export default WechatSettingsIcon

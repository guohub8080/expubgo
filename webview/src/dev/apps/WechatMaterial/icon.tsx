/** @jsxImportSource react */
/**
 * 素材库 工具图标（Home 卡片 / Navigation 共用）。
 * 尺寸由消费方通过 className 控制，如 <WechatMaterialIcon className="w-9 h-9" />
 */
import { Images } from 'lucide-react'

export const WechatMaterialIcon = ({ className = 'w-9 h-9' }: { className?: string }) => (
  <Images className={className} aria-hidden />
)

export default WechatMaterialIcon

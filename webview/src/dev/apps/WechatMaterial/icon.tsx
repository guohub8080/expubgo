/** @jsxImportSource react */
/**
 * 素材库 工具图标（Home 卡片 / Navigation / 页头共用）。
 * 尺寸由消费方通过 className 控制，如 <WechatMaterialIcon className="w-9 h-9" />
 */
export const WechatMaterialIcon = ({ className = 'w-9 h-9' }: { className?: string }) => (
  <svg className={className} viewBox="-64 -64 1152 1152" version="1.1" xmlns="http://www.w3.org/2000/svg">
    <path d="M0 0h348.16l163.84 122.88h512v819.2H0z" fill="#2360FF" />
    <path d="M0 266.24h1024v757.76H0z" fill="#239AFF" />
    <path
      d="M405.504 667.648l40.96 69.632 102.4-174.08 6.144-8.192 4.096-8.192 22.528-34.816 20.48 2.048 14.336 2.048 14.336 24.576 6.144 12.288 8.192 12.288L798.72 821.248 729.088 860.16l-131.072-219.136-104.448 174.08-22.528 40.96h-45.056l-20.48-36.864-2.048-2.048v-2.048l-40.96-69.632-65.536 110.592-71.68-38.912 90.112-149.504 8.192-14.336 8.192-14.336 14.336-24.576h28.672l14.336 24.576"
      fill="#FFFFFF"
    />
    <path d="M286.72 450.56m-61.44 0a61.44 61.44 0 1 0 122.88 0 61.44 61.44 0 1 0-122.88 0Z" fill="#FFFFFF" />
  </svg>
)

export default WechatMaterialIcon

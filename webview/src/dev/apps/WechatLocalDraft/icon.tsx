/** @jsxImportSource react */
/**
 * 本地草稿箱 工具图标（青绿收纳盒 + 稿页，供 Home 卡片 / Navigation / SideList 共用）
 * 尺寸由消费方通过 className 控制，如 <WechatLocalDraftIcon className="w-9 h-9" />
 */
export const WechatLocalDraftIcon = ({ className = 'w-9 h-9' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M840 176H184c-35.3 0-64 28.7-64 64v384h784V240c0-35.3-28.7-64-64-64z"
      fill="#99F6E4"
    />
    <path
      d="M784 112H240c-26.5 0-48 21.5-48 48v448h640V160c0-26.5-21.5-48-48-48z"
      fill="#FFFFFF"
    />
    <path
      d="M320 264h384c17.7 0 32 14.3 32 32s-14.3 32-32 32H320c-17.7 0-32-14.3-32-32s14.3-32 32-32zM320 400h288c17.7 0 32 14.3 32 32s-14.3 32-32 32H320c-17.7 0-32-14.3-32-32s14.3-32 32-32z"
      fill="#2DD4BF"
    />
    <path
      d="M896 560H678.4c-19.6 0-37.3 11.7-44.8 29.8-18.8 45.2-63.5 76.2-115.6 76.2h-12c-52.1 0-96.8-31-115.6-76.2-7.5-18.1-25.2-29.8-44.8-29.8H128c-35.3 0-64 28.7-64 64v224c0 35.3 28.7 64 64 64h768c35.3 0 64-28.7 64-64V624c0-35.3-28.7-64-64-64z"
      fill="#0D9488"
    />
    <path
      d="M416 768h192c17.7 0 32 14.3 32 32s-14.3 32-32 32H416c-17.7 0-32-14.3-32-32s14.3-32 32-32z"
      fill="#CCFBF1"
    />
  </svg>
)

export default WechatLocalDraftIcon

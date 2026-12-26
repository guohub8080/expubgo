/** @jsxImportSource react */
/**
 * 二维码工具图标（首页卡片、导航栏、胶囊统一复用），尺寸由消费方通过 className 控制。
 */
export const QrCodeIcon = ({ className = 'w-9 h-9' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <rect x="4" y="4" width="40" height="40" rx="10" fill="#07C160" fillOpacity="0.12" />
    {/* 左上码眼 */}
    <rect x="9" y="9" width="12" height="12" rx="3" stroke="#07C160" strokeWidth="2.8" />
    <rect x="13" y="13" width="4" height="4" rx="1" fill="#07C160" />
    {/* 右上码眼 */}
    <rect x="27" y="9" width="12" height="12" rx="3" stroke="#07C160" strokeWidth="2.8" />
    <rect x="31" y="13" width="4" height="4" rx="1" fill="#07C160" />
    {/* 左下码眼 */}
    <rect x="9" y="27" width="12" height="12" rx="3" stroke="#07C160" strokeWidth="2.8" />
    <rect x="13" y="31" width="4" height="4" rx="1" fill="#07C160" />
    {/* 右下数据码点 */}
    <rect x="26" y="26" width="4.2" height="4.2" rx="1.2" fill="#0D9488" />
    <rect x="34.8" y="26" width="4.2" height="4.2" rx="1.2" fill="#07C160" />
    <rect x="30.4" y="30.4" width="4.2" height="4.2" rx="1.2" fill="#07C160" />
    <rect x="26" y="34.8" width="4.2" height="4.2" rx="1.2" fill="#07C160" />
    <rect x="34.8" y="34.8" width="4.2" height="4.2" rx="1.2" fill="#0D9488" />
  </svg>
)

export default QrCodeIcon

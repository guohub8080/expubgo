/**
 * 导航面板内容。
 *
 * 只负责点击行为：站内导航、外链打开、关闭面板。
 * 分组和列表渲染由 suite 的 ExPubNavList 负责；
 * 配置来自 @dev/navigation/expubNavConfig，而不是 Home cards。
 */
import { useNavigate } from 'react-router'
import {
  ExPubNavList,
  type ExPubNavItem,
} from '@guohub8080/expub-suitekit/navigator'
import { expubNavConfig } from '@dev/navigation/expubNavConfig.tsx'

interface NavigationPanelProps {
  onNavigate?: () => void
}

function toRouterPath(href: string): string {
  return `/${href.replace(/^#?\/?/, '')}`
}

export default function NavigationPanel({
  onNavigate,
}: NavigationPanelProps) {
  const navigate = useNavigate()

  const handleSelect = (item: ExPubNavItem) => {
    if (item.href?.startsWith('http')) {
      window.open(item.href, '_blank', 'noopener,noreferrer')
    } else if (item.href) {
      navigate(toRouterPath(item.href))
    }
    onNavigate?.()
  }

  return <ExPubNavList groups={expubNavConfig.groups} onSelect={handleSelect} />
}

/**
 * 导航面板内容。
 *
 * 只负责点击行为：站内导航、外链打开、关闭面板。
 * 分组和列表渲染由 suite 的 GuohubSiteNavList 负责；
 * 配置来自 @dev/navigation/guohubNavConfig，而不是 Home cards。
 */
import { useNavigate } from 'react-router'
import {
  GuohubSiteNavList,
  type GuohubSiteNavItem,
} from '@guohub8080/guohub-suitekit/site'
import { guohubNavConfig } from '@dev/navigation/guohubNavConfig.tsx'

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

  const handleSelect = (item: GuohubSiteNavItem) => {
    if (item.href?.startsWith('http')) {
      window.open(item.href, '_blank', 'noopener,noreferrer')
    } else if (item.href) {
      navigate(toRouterPath(item.href))
    }
    onNavigate?.()
  }

  return <GuohubSiteNavList groups={guohubNavConfig.groups} onSelect={handleSelect} />
}

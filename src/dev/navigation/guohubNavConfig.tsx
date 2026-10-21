/**
 * Navbar 导航配置。
 *
 * 和 Home cards 完全独立：
 * - Home 卡片只决定首页展示
 * - 这里只决定 navbar 面板里的分组/条目
 * - publisher 工具作为独立分组追加，不复用 Home CardData
 */
import {
  BookOpen,
  Box,
  Code2,
  CodeXml,
  FileText,
  Home as HomeIcon,
  Palette,
  Package,
  Settings as SettingsIcon,
  Square,
  Wrench,
} from 'lucide-react'
import { IoLogoGithub } from 'react-icons/io5'
import type {
  GuohubSiteNavGroup,
  GuohubSiteNavItem,
} from '@guohub8080/guohub-suitekit/site'
import { defaultTo } from 'es-toolkit/compat'
import { userDocumentConfig } from '@books/UserDocument/data/info.tsx'
import { svgToolFunctionsConfig } from '@book-svg-tool/data/info.tsx'
import { svgComponentsDocConfig } from '@books/SvgComponentsDoc/data/info.tsx'
import { WechatCoverIcon } from '@apps/WechatCoverMaker/icon'
import { publisherNavItems } from '@dev/tools/publisherToolsLoader.tsx'
import routerPaths from '@dev/router/paths.ts'

function icon(node: React.ReactNode): React.ReactNode {
  return <span className="block w-full h-full">{node}</span>
}

const mainGroup: GuohubSiteNavGroup = {
  id: 'main',
  collapsible: false,
  items: [
    {
      id: 'home',
      title: '主页',
      description: '返回首页',
      href: `/${routerPaths.home}/`,
      icon: icon(<HomeIcon className="w-full h-full" />),
      color: '#3b82f6',
    },
    {
      id: 'settings',
      title: '设置',
      description: '个性化设置和偏好配置',
      href: `/${routerPaths.settings}`,
      icon: icon(<SettingsIcon className="w-full h-full" />),
      color: '#607D8B',
    },
    {
      id: 'github',
      title: 'GitHub',
      description: '访问项目仓库',
      href: 'https://github.com/guohub8080',
      icon: icon(<IoLogoGithub className="w-full h-full" />),
      color: '#24292e',
    },
  ],
}

const contentGroup: GuohubSiteNavGroup = {
  id: 'content',
  title: '内容与手册',
  icon: icon(<BookOpen className="w-full h-full" />),
  accent: '#4585F5',
  items: [
    {
      id: 'editor',
      title: '浏览文章',
      description: '可复制到公众号或其他平台',
      href: `/${routerPaths.articleviewer}`,
      icon: icon(<FileText className="w-full h-full" />),
      color: '#2589FF',
    },
    {
      id: 'user-doc',
      title: userDocumentConfig.title,
      description: defaultTo(userDocumentConfig.description, ''),
      href: `/${routerPaths.userDoc}`,
      icon: icon(userDocumentConfig.icon),
      color: '#4585F5',
    },
    {
      id: 'svg-docs',
      title: svgToolFunctionsConfig.title,
      description: '动画效果、组件使用',
      href: `/${routerPaths.svgToolFunctions}`,
      icon: icon(svgToolFunctionsConfig.icon),
      color: '#3b82f6',
    },
    {
      id: 'svg-components-doc',
      title: svgComponentsDocConfig.title,
      description: defaultTo(svgComponentsDocConfig.description, ''),
      href: `/${routerPaths.svgComponentsDoc}`,
      icon: icon(svgComponentsDocConfig.icon),
      color: '#11AA66',
    },
  ],
}

const toolsGroup: GuohubSiteNavGroup = {
  id: 'tools',
  title: '工具箱',
  icon: icon(<Wrench className="w-full h-full" />),
  accent: '#E0A800',
  items: [
    {
      id: 'wechat-cover-maker',
      title: '微信封面制作',
      description: '公众号封面图制作工具',
      href: `/${routerPaths.wechatCoverMaker}`,
      icon: icon(<WechatCoverIcon className="w-full h-full" />),
      color: '#639B77',
    },
    {
      id: 'color',
      title: '色彩工具',
      description: '色彩搭配和调色板工具',
      href: `/${routerPaths.color}`,
      icon: icon(<Palette className="w-full h-full" />),
      color: '#E65100',
    },
    {
      id: 'shadow-tool',
      title: '阴影工具',
      description: '可视化阴影调节工具',
      href: `/${routerPaths.shadowTool}`,
      icon: icon(<Square className="w-full h-full" />),
      color: '#607D8B',
    },
    {
      id: 'svg-react',
      title: '组件转换',
      description: '将原生 svg 转为 React 函数组件',
      href: `/${routerPaths.svgReact}`,
      icon: icon(<Code2 className="w-full h-full" />),
      color: '#2589FF',
    },
    {
      id: 'class-inline',
      title: '转化 class 样式',
      description: '将 class 样式转化为 inline style',
      href: `/${routerPaths.classInline}`,
      icon: icon(<CodeXml className="w-full h-full" />),
      color: '#C2185B',
    },
    {
      id: 'rotate3d',
      title: '3D 旋转工具',
      description: '3D CSS 可视化生成',
      href: `/${routerPaths.rotate3d}`,
      icon: icon(<Box className="w-full h-full" />),
      color: '#5286FA',
    },
  ],
}

const publisherGroup: GuohubSiteNavGroup = {
  id: 'publisher',
  title: 'Publisher 工具',
  icon: icon(<Package className="w-full h-full" />),
  accent: '#7C4DFF',
  items: publisherNavItems,
}

export interface GuohubNavConfig {
  groups: GuohubSiteNavGroup[]
}

/** navbar 面板配置；空组自动忽略。 */
export const guohubNavConfig: GuohubNavConfig = {
  groups: [
    mainGroup,
    contentGroup,
    toolsGroup,
    publisherGroup,
  ].filter((group) => group.items.length > 0),
}

function normalizeHref(href: string): string {
  if (href.startsWith('http')) return href
  const normalized = `/${href.replace(/^#?\/?/, '')}`.replace(/\/+$/, '')
  return normalized.length > 0 ? normalized : '/'
}

/** 按当前路径找 navbar 条目；用于 center 胶囊的标题/图标。 */
export function findGuohubNavItemByPath(
  pathname: string,
): GuohubSiteNavItem | null {
  const current = normalizeHref(pathname)
  const candidates = guohubNavConfig.groups
    .flatMap((group) => group.items)
    .filter(
      (item): item is GuohubSiteNavItem & { href: string } =>
        typeof item.href === 'string' && !item.href.startsWith('http'),
    )
    .sort(
      (a, b) =>
        normalizeHref(b.href).length - normalizeHref(a.href).length,
    )

  return (
    candidates.find((item) => {
      const href = normalizeHref(item.href)
      return current === href || current.startsWith(`${href}/`)
    }) ?? null
  )
}

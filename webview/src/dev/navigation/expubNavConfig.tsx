/**
 * Navbar 导航配置。
 *
 * 和 Home cards 完全独立：
 * - Home 卡片只决定首页展示
 * - 这里只决定 navbar 面板里的分组/条目
 * - 本地插件作为独立分组追加，不复用 Home CardData
 */
import {
  BookOpen,
  Box,
  Code2,
  CodeXml,
  FileText,
  Puzzle,
  Settings as SettingsIcon,
  Square,
  Wrench,
} from 'lucide-react'
import faviconUrl from '@assets/svgs/logoSvg/favicon.svg'
import { GithubIcon } from '@dev/components/icons/GithubIcon.tsx'
import type {
  ExPubNavGroup,
  ExPubNavItem,
} from '@guohub8080/expub-suitekit/layout'
import { defaultTo } from 'es-toolkit/compat'
import { isString } from 'es-toolkit/predicate'
import { userDocumentConfig } from '@books/UserDocument/data/info.tsx'
import { svgComponentsDocConfig } from '@books/SvgComponentsDoc/data/info.tsx'
import { ColorIcon } from '@apps/Color/icon'
import { QrCodeIcon } from '@apps/QrCode/icon'
import { WordCloudIcon } from '@apps/WordCloud/icon'
import { WechatCoverIcon } from '@apps/WechatCoverMaker/icon'
import { WechatMpIcon, WechatSettingsIcon } from '@apps/WechatSettings/icon'
import { WechatMaterialIcon } from '@apps/WechatMaterial/icon'
import { WechatDraftIcon } from '@apps/WechatDraft/icon'
import { WechatLocalDraftIcon } from '@apps/WechatLocalDraft/icon'
import { HtmlDevIcon } from '@apps/HtmlDev/icon'
import { BookDevIcon } from '@apps/BookDev/icon'
import { pluginNavItems } from '@dev/plugins/pluginsLoader.tsx'
import routerPaths from '@dev/router/paths.ts'

const mainGroup: ExPubNavGroup = {
  id: 'main',
  items: [
    {
      id: 'home',
      title: '主页',
      description: '返回首页',
      href: `/${routerPaths.home}/`,
      icon: <img src={faviconUrl} alt="" className="h-full w-full object-contain" />,
      color: '#1976D2',
    },
    {
      id: 'settings',
      title: '设置',
      description: '个性化设置和偏好配置',
      href: `/${routerPaths.settings}`,
      icon: <SettingsIcon className="w-full h-full" />,
      color: '#607D8B',
    },
    {
      id: 'github',
      title: 'GitHub',
      description: '访问项目仓库',
      href: 'https://github.com/guohub8080',
      icon: <GithubIcon className="w-full h-full" />,
      color: 'var(--color-foreground)',
    },
  ],
}

const wechatGroup: ExPubNavGroup = {
  id: 'wechat',
  title: '微信公众号专区',
  icon: <WechatMpIcon className="w-full h-full" />,
  accent: '#07C160',
  items: [
    {
      id: 'wechat-settings',
      title: '微信公众号配置',
      description: '添加或管理微信公众号',
      href: `/${routerPaths.wechatSettings}`,
      icon: <WechatSettingsIcon className="w-full h-full" />,
      color: '#07C160',
    },
    {
      id: 'wechat-material',
      title: '微信云端素材库',
      description: '管理远程图片声音视频等素材',
      href: `/${routerPaths.wechatMaterial}`,
      icon: <WechatMaterialIcon className="w-full h-full" />,
      color: '#239AFF',
    },
    {
      id: 'wechat-draft',
      title: '微信云端草稿箱',
      description: '管理远程推送草稿',
      href: `/${routerPaths.wechatDraft}`,
      icon: <WechatDraftIcon className="w-full h-full" />,
      color: '#FFCA28',
    },
    {
      id: 'wechat-local-draft',
      title: '本地微信公众号草稿',
      description: '纯本地 HTML 草稿编辑与预览',
      href: `/${routerPaths.wechatLocalDraft}`,
      icon: <WechatLocalDraftIcon className="w-full h-full" />,
      color: '#437ED1',
    },
    {
      id: 'html-dev',
      title: '微信高级开发',
      description: '连接服务器实时预览图文',
      href: `/${routerPaths.htmlDev}`,
      icon: <HtmlDevIcon className="w-full h-full" />,
      color: '#6366F1',
    },
    {
      id: 'wechat-cover-maker',
      title: '微信封面制作',
      description: '公众号封面图制作工具',
      href: `/${routerPaths.wechatCoverMaker}`,
      icon: <WechatCoverIcon className="w-full h-full" />,
      color: '#639B77',
    },
    {
      id: 'wechat-article-viewer',
      title: '微信文章预览',
      description: '公众号文章预览与发送',
      href: `/${routerPaths.wechatArticleViewer}`,
      icon: <FileText className="w-full h-full" />,
      color: '#2589FF',
    },
  ],
}

const docsGroup: ExPubNavGroup = {
  id: 'docs',
  title: '手册与文档',
  icon: <BookOpen className="w-full h-full" />,
  accent: '#4585F5',
  items: [
    {
      id: 'user-doc',
      title: userDocumentConfig.title,
      description: defaultTo(userDocumentConfig.description, ''),
      href: `/${routerPaths.userDoc}`,
      icon: userDocumentConfig.icon,
      color: '#4585F5',
    },
    {
      id: 'book-dev',
      title: 'ExPubBook开发',
      description: '通过服务器预览图书内容',
      href: `/${routerPaths.bookDev}`,
      icon: <BookDevIcon className="w-full h-full" />,
      color: '#1976D2',
    },
    {
      id: 'svg-components-doc',
      title: svgComponentsDocConfig.title,
      description: defaultTo(svgComponentsDocConfig.description, ''),
      href: `/${routerPaths.svgComponentsDoc}`,
      icon: svgComponentsDocConfig.icon,
      color: '#11AA66',
    },
  ],
}

const toolsGroup: ExPubNavGroup = {
  id: 'tools',
  title: '工具箱',
  icon: <Wrench className="w-full h-full" />,
  accent: '#E0A800',
  items: [
    {
      id: 'color',
      title: '色彩工具',
      description: '色彩搭配和调色板工具',
      href: `/${routerPaths.color}`,
      icon: <ColorIcon className="w-full h-full" />,
      color: '#FF6600',
    },
    {
      id: 'qr-code',
      title: '二维码工具',
      description: '二维码生成与识别工具',
      href: `/${routerPaths.qrCode}`,
      icon: <QrCodeIcon className="w-full h-full" />,
      color: '#FF7744',
    },
    {
      id: 'word-cloud',
      title: '词云工具',
      description: '可视化词云设计与生成工具',
      href: `/${routerPaths.wordCloud}`,
      icon: <WordCloudIcon className="w-full h-full" />,
      color: '#2F80ED',
    },
    {
      id: 'shadow-tool',
      title: '阴影工具',
      description: '可视化阴影调节工具',
      href: `/${routerPaths.shadowTool}`,
      icon: <Square className="w-full h-full" />,
      color: '#607D8B',
    },
    {
      id: 'svg-react',
      title: '组件转换',
      description: '将原生 svg 转为 React 函数组件',
      href: `/${routerPaths.svgReact}`,
      icon: <Code2 className="w-full h-full" />,
      color: '#2589FF',
    },
    {
      id: 'class-inline',
      title: '转化 class 样式',
      description: '将 class 样式转化为 inline style',
      href: `/${routerPaths.classInline}`,
      icon: <CodeXml className="w-full h-full" />,
      color: '#C2185B',
    },
    {
      id: 'rotate3d',
      title: '3D 旋转工具',
      description: '3D CSS 可视化生成',
      href: `/${routerPaths.rotate3d}`,
      icon: <Box className="w-full h-full" />,
      color: '#5286FA',
    },
  ],
}

// 本地插件（webview/plugins/<id>/，目录不入库）：没有插件时这一组为空，自动不显示
const pluginsGroup: ExPubNavGroup = {
  id: 'plugins',
  title: '插件',
  icon: <Puzzle className="w-full h-full" />,
  accent: '#7C4DFF',
  items: pluginNavItems,
}

export interface ExPubNavConfig {
  groups: ExPubNavGroup[]
}

/** navbar 面板配置；空组自动忽略。 */
export const expubNavConfig: ExPubNavConfig = {
  groups: [
    mainGroup,
    wechatGroup,
    docsGroup,
    toolsGroup,
    pluginsGroup,
  ].filter((group) => group.items.length > 0),
}

function normalizeHref(href: string): string {
  if (href.startsWith('http')) return href
  const normalized = `/${href.replace(/^#?\/?/, '')}`.replace(/\/+$/, '')
  return normalized.length > 0 ? normalized : '/'
}

/** 按当前路径找 navbar 条目；用于 center 胶囊的标题/图标。 */
export function findExPubNavItemByPath(
  pathname: string,
): ExPubNavItem | null {
  const current = normalizeHref(pathname)
  const candidates = expubNavConfig.groups
    .flatMap((group) => group.items)
    .filter(
      (item): item is ExPubNavItem & { href: string } =>
        isString(item.href) && !item.href.startsWith('http'),
    )
    .sort(
      (a, b) =>
        normalizeHref(b.href).length - normalizeHref(a.href).length,
    )

  return defaultTo(
    candidates.find((item) => {
      const href = normalizeHref(item.href)
      return current === href || current.startsWith(`${href}/`)
    }),
    null,
  )
}

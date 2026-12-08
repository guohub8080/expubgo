/**
 * 本地插件的加载器（协议见 devDocs/PLUGIN_SPEC.md）
 *
 * 一个插件 = webview/plugins/<id>/ 下的 plugin.config.ts（登记）+ index.tsx（这一页），可带 icon.tsx。
 * 插件目录不入库：这里用通配 glob 发现它——通配路径里不含任何插件的名字，所以不需要生成的分支文件
 * （没有插件目录时三个 glob 都是空的，壳子和没有这套制度时一样）。
 * 登记合格的插件自动得到三样：首页卡片、导航「插件」分组里的一条、路由 plugins/<id>。
 * 不合格的报一行并跳过，不让壳子跟着起不来。
 */
import type { ComponentType, ReactNode } from 'react'
import type { RouteObject } from 'react-router'
import { isNil, isNotNil, isString } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import type { CardData } from '@dev/apps/Home/cardsConfig'
import { Lazy, resilientLazy } from '@dev/router/routeComponents'

/** 清单（plugin.config.ts 的默认导出）。必填只有 id 与 name；alias / permissions / rust 由构建脚本读，这里不碰 */
export interface I_PluginManifest {
  id: string
  name: string
  description?: string
  color?: string
}

interface I_PluginEntry {
  id: string
  manifest: I_PluginManifest
  loadPage: () => Promise<{ default: ComponentType }>
  icon: ReactNode
}

export interface I_PluginNavItem {
  id: string
  title: string
  description: string
  icon: ReactNode
  href: string
  color: string
}

const PLUGIN_COLOR_FALLBACK = '#7C4DFF'

const configModules = import.meta.glob('/plugins/*/plugin.config.ts', { eager: true }) as Record<string, { default: I_PluginManifest }>
const pageLoaders = import.meta.glob('/plugins/*/index.tsx') as Record<string, () => Promise<{ default: ComponentType }>>
const iconModules = import.meta.glob('/plugins/*/icon.tsx', { eager: true, import: 'default' }) as Record<string, ReactNode>

/** 模块路径 /plugins/<目录名>/… → 目录名 */
const dirOf = (modulePath: string): string => defaultTo(modulePath.split('/')[2], '')

const skip = (props: { dir: string; reason: string }): void => {
  console.warn(`[plugins] 跳过 plugins/${props.dir}：${props.reason}`)
}

/** 读清单并校验：id 必须等于目录名，name 必填；不合格返回 null（已经报过原因） */
const readManifest = (props: { dir: string; configPath: string }): I_PluginManifest | null => {
  const raw: Partial<I_PluginManifest> | undefined = configModules[props.configPath]?.default
  if (isNil(raw)) {
    skip({ dir: props.dir, reason: '清单没有默认导出' })
    return null
  }
  if (!isString(raw.id)) {
    skip({ dir: props.dir, reason: '清单里缺 id' })
    return null
  }
  if (raw.id !== props.dir) {
    skip({ dir: props.dir, reason: `清单里的 id 是「${raw.id}」，与目录名不一致` })
    return null
  }
  if (!isString(raw.name) || raw.name === '') {
    skip({ dir: props.dir, reason: '清单里缺 name' })
    return null
  }
  return {
    id: raw.id,
    name: raw.name,
    description: isString(raw.description) ? raw.description : undefined,
    color: isString(raw.color) ? raw.color : undefined,
  }
}

const entries: I_PluginEntry[] = Object.keys(configModules).flatMap((configPath) => {
  const dir = dirOf(configPath)
  const manifest = readManifest({ dir, configPath })
  if (isNil(manifest)) return []
  const loadPage = pageLoaders[`/plugins/${dir}/index.tsx`]
  if (isNil(loadPage)) {
    skip({ dir, reason: '找不到 index.tsx' })
    return []
  }
  return [{ id: manifest.id, manifest, loadPage, icon: iconModules[`/plugins/${dir}/icon.tsx`] }]
})

/** 卡片与导航上的图标：有 icon.tsx 用它；没有就画一个带名字首字的圆角块 */
const renderIcon = (entry: I_PluginEntry): ReactNode => {
  if (isNotNil(entry.icon)) {
    return <div className="w-9 h-9">{entry.icon}</div>
  }
  return (
    <div className="w-9 h-9">
      <svg className="w-full h-full" viewBox="0 0 1024 1024">
        <rect x="64" y="64" width="896" height="896" rx="200" fill={defaultTo(entry.manifest.color, PLUGIN_COLOR_FALLBACK)} />
        <text x="512" y="530" textAnchor="middle" dominantBaseline="central" fontSize="480" fill="#FFFFFF" fontFamily="system-ui, sans-serif">
          {Array.from(entry.manifest.name)[0]}
        </text>
      </svg>
    </div>
  )
}

/** 导航「插件」分组里的条目 */
export const pluginNavItems: I_PluginNavItem[] = entries.map((entry) => ({
  id: `plugin-${entry.id}`,
  title: entry.manifest.name,
  description: defaultTo(entry.manifest.description, ''),
  icon: renderIcon(entry),
  href: `/plugins/${entry.id}`,
  color: defaultTo(entry.manifest.color, PLUGIN_COLOR_FALLBACK),
}))

/** 首页卡片：与导航条目同源 */
export const pluginCards: CardData[] = pluginNavItems.map((item) => ({ ...item, column: 'tools' }))

/** 路由 plugins/<id>：懒加载，和其他功能页同一个写法 */
export function generatePluginRoutes(): RouteObject[] {
  return entries.map((entry) => {
    const Page = resilientLazy(entry.loadPage)
    return {
      path: `plugins/${entry.id}`,
      element: <Lazy><Page /></Lazy>,
    }
  })
}

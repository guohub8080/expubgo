/**
 * expubgo 站点级路由 chrome 元信息（独立于套件，保持套件 100% 路由无关）。
 *
 * 路由通过 handle[EXPUBGO_ROUTE_META_KEY] 声明当前页是否展示顶栏、中区胶囊或背景；
 * MainLayout 通过 useRouteChromeMeta() 聚合匹配链路并透传给 <ExPubShell>。
 */
import { useMatches } from 'react-router'
import { defaultTo } from 'es-toolkit/compat'
import { isPlainObject } from 'es-toolkit/predicate'

export const EXPUBGO_ROUTE_META_KEY = 'expubgo-chrome' as const

export interface ExPubGoRouteChromeMeta {
  isNavbar?: boolean
  isNavCapsule?: boolean
  isBackground?: boolean
}

export interface ResolvedExPubGoRouteChromeMeta {
  isNavbar: boolean
  isNavCapsule: boolean
  isBackground: boolean
}

export function useRouteChromeMeta(): ResolvedExPubGoRouteChromeMeta {
  const matches = useMatches()
  const resolved: ResolvedExPubGoRouteChromeMeta = {
    isNavbar: true,
    isNavCapsule: true,
    isBackground: true,
  }

  for (const match of matches) {
    const handle = match.handle
    if (!isPlainObject(handle)) continue
    const meta = handle[EXPUBGO_ROUTE_META_KEY] as ExPubGoRouteChromeMeta | undefined
    if (!isPlainObject(meta)) continue
    resolved.isNavbar = defaultTo(meta.isNavbar, resolved.isNavbar)
    resolved.isNavCapsule = defaultTo(meta.isNavCapsule, resolved.isNavCapsule)
    resolved.isBackground = defaultTo(meta.isBackground, resolved.isBackground)
  }

  return resolved
}

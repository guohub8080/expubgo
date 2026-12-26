import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Navigate, type RouteObject } from 'react-router'
import MainLayout from '../components/layout/MainLayout'
import Home from '../apps/Home'
import Settings from '../apps/Settings'
import { bookRoutes, listBookPrerenderPaths } from "../apps/BookPage/routes";
import { generatePluginRoutes } from "@dev/plugins/pluginsLoader";
import { Lazy, resilientLazy } from './routeComponents'
import NotFound from '../apps/NotFound'
import { viewRoutes } from '../apps/ArticleViewer/routes'
import { wechatDraftRoutes } from '../apps/WechatDraft/routes'
import { wechatLocalDraftRoutes } from '../apps/WechatLocalDraft/routes'
import { wechatMaterialRoutes } from '../apps/WechatMaterial/routes'
import { htmlDevRoutes } from '../apps/HtmlDev/routes'
import { bookDevRoutes } from '../apps/BookDev/routes'
import { EXPUBGO_ROUTE_META_KEY } from './routeMeta'

// 直接加载：Home、Settings、MainLayout（含 Navigation）首屏必须就位
// 其他页面懒加载
const Color = resilientLazy(() => import('../apps/Color'))
const QrCode = resilientLazy(() => import('../apps/QrCode'))
const ShadowTool = resilientLazy(() => import('../apps/ShadowTool'))
const Rotate3D = resilientLazy(() => import('../apps/Rotate3D'))
const WechatCoverMaker = resilientLazy(() => import('../apps/WechatCoverMaker'))
const WechatSettings = resilientLazy(() => import('../apps/WechatSettings'))
const SvgReactConverter = resilientLazy(() => import('../apps/SvgReactConverter'))
const ClassToInline = resilientLazy(() => import('../apps/ClassToInline'))
const WordCloud = resilientLazy(() => import('../apps/WordCloud'))

//
// 路由树本体（纯数据 + JSX 元素，与运行环境无关）：
// - 浏览器入口：router/index.tsx 用 createBrowserRouter 消费（真路径，无井号）
// - 预渲染入口：scripts/prerender/entry.server.tsx 用 createStaticHandler 消费
// 两侧同树，水合天然对齐
//
export const mainRoutes: RouteObject[] = [
    {
        path: "",
        element: <Navigate to="/home/" replace />
    },
    {
        path: "/",
        element: <MainLayout/>,
        children:  [
            {
                path: "home",
                handle: { [EXPUBGO_ROUTE_META_KEY]: { isNavCapsule: false } },
                element: <Home />
            },
            ...bookRoutes,
            ...bookDevRoutes,
            ...generatePluginRoutes(),
            {
                path: "settings",
                element: <Settings />
            },
            {
                path: "color",
                element: <Lazy><Color /></Lazy>
            },
            {
                path: "qr-code",
                element: <Lazy><QrCode /></Lazy>
            },
            {
                path: "shadow-tool",
                element: <Lazy><ShadowTool /></Lazy>
            },
            {
                path: "rotate3d",
                element: <Lazy><Rotate3D /></Lazy>
            },
            {
                path: "word-cloud",
                element: <Lazy><WordCloud /></Lazy>
            },
            {
                path: "wechat-cover-maker",
                element: <Lazy><WechatCoverMaker /></Lazy>
            },
            {
                path: "wechat-settings",
                element: <Lazy><WechatSettings /></Lazy>
            },
            {
                path: "svg-react",
                element: <Lazy><SvgReactConverter /></Lazy>
            },
            {
                path: "class-inline",
                element: <Lazy><ClassToInline /></Lazy>
            },
            viewRoutes,
            wechatDraftRoutes,
            wechatLocalDraftRoutes,
            wechatMaterialRoutes,
            htmlDevRoutes,
            {
                // 兜底：未知路径渲染 404 页（MainLayout children 内声明全关——
                // 错地址不打断视觉聚焦；宿主以 404.html 应答 → 路由水合命中此处）
                path: "*",
                handle: { [EXPUBGO_ROUTE_META_KEY]: { isNavbar: false, isBackground: false } },
                element: <Lazy><NotFound /></Lazy>,
            }
        ]
    },
]

/**
 * 预渲染路径枚举：从路由树静态推导全部可预渲染的叶子路径。
 * 跳过：参数段（:x，运行时数据）、通配（*）、根重定向（空段）、
 * 无 path 的 index 路由（默认跳转，无独立内容）。
 * 父路由有孩子时不下钻后仍会经孩子产出叶子路径；纯参数孩子的父（如 wechat）自然无产出。
 */
export function listPrerenderPaths(): string[] {
    const paths: string[] = []
    const walk = (routes: RouteObject[], prefix: string): void => {
        for (const route of routes) {
            const seg = route.path
            if (isNil(seg)) continue
            if (seg === '' || seg.includes(':') || seg.includes('*')) continue
            const full = `${prefix}/${seg}`.replace(/\/{2,}/g, '/')
            if (isNotNil(route.children) && route.children.length > 0) {
                walk(route.children, full)
            } else {
                paths.push(full)
            }
        }
    }
    walk(mainRoutes, '')
    paths.push(...listBookPrerenderPaths())
    return paths
}

import { createBrowserRouter, createHashRouter } from 'react-router'
import { mainRoutes } from './routes'

//
// 路由器协议双模式：
// - 正常构建（docs/ 多镜像部署）：BrowserRouter 真路径（无井号）。basename 从
//   vite BASE_URL 推导（GH Pages 构建 = /expubgo，根域镜像 = /）
// - 单文件产物（SINGLE_FILE=true，file:// 双击直开）：HashRouter——无服务器，
//   真路径没有文件可命中，hash 是唯一可用的客户端路由空间
//
// 路由树本体在 ./routes.tsx，与预渲染入口共享
const baseUrl = import.meta.env.BASE_URL
const basename = baseUrl !== '/' ? baseUrl.replace(/\/+$/, '') : undefined

declare const __SINGLE_FILE__: boolean

const future = {
    // 关闭 startTransition：开启时跳转懒加载路由会保留旧画面等 chunk（不显示
    // Suspense fallback），移动端首访大 chunk 有数秒"像没点一样"。关闭后导航为
    // 紧急更新，<Lazy> 的 LoadingFallback 立即上屏——先跳转再加载
    v7_startTransition: false,
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
} as const

const router = __SINGLE_FILE__
    ? createHashRouter(mainRoutes, { future })
    : createBrowserRouter(mainRoutes, { basename, future })

export default router

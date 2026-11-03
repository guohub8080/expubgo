/**
 * viewer 域路由（自包含：页面 + 路由 + navbar 按钮声明）。
 *
 * 中心路由表只引用这里——viewer 的 navbar 注入（handle.navbarSlots）、
 * 子路由（本地文章/网络源/兜底）全部随域维护。
 */
import { Navigate } from "react-router";
import type { RouteObject } from "react-router";
import { generateArticleRoutes } from "@dev/articles/articlesLoader";
import { Lazy, resilientLazy } from "@dev/router/routeComponents";
import { EXPUB_ROUTE_HANDLE_KEY } from "@guohub8080/expub-suitekit/layout"
import { ViewNavbarActions } from "./NavbarActions";

const ArticleViewer = resilientLazy(() => import("./index"))
const EmptyArticle = resilientLazy(() => import("./components/EmptyArticle"))
const NetworkArticlePage = resilientLazy(() => import("@dev/articles/NetworkArticlePage"))

export const viewRoutes: RouteObject = {
    path: "view",
    // 壳协议：viewer 页 navbar 右区注入列表/面板两按钮（匹配即挂载）
    handle: { [EXPUB_ROUTE_HANDLE_KEY]: { navbarSlots: { actions: <ViewNavbarActions /> } } },
    element: <Lazy><ArticleViewer /></Lazy>,
    children: [
        {
            index: true,
            element: <Navigate to="/view/expubgo/default" replace />
        },
        ...generateArticleRoutes(),
        {
            // 网络源文章（运行时数据，参数路由；本地静态路由在前优先匹配，publisher id 冲突时本地遮蔽网络）
            path: ":netPublisher/:netArticle",
            element: <Lazy><NetworkArticlePage /></Lazy>,
        },
        {
            path: "*",
            element: <Lazy><EmptyArticle /></Lazy>
        }
    ],
}

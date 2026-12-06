/**
 * viewer 域路由（自包含：页面 + 路由 + navbar 按钮声明）。
 *
 * 中心路由表只引用这里——viewer 的 navbar 注入（handle.navbarSlots）、
 * 子路由（本地文章/网络源/兜底）全部随域维护。
 */
import { Navigate } from "react-router";
import type { LoaderFunctionArgs, RouteObject } from "react-router";
import { isNil } from "es-toolkit/predicate";
import { defaultTo } from "es-toolkit/compat";
import { generateArticleRoutes, getArticleListItems } from "@dev/articles/articlesLoader";
import { Lazy, resilientLazy, LoadingFallback } from "@dev/router/routeComponents";
import { EXPUB_ROUTE_HANDLE_KEY } from "@guohub8080/expub-suitekit/layout"
import { fetchWechatArticle, type I_WechatArticle } from "@guohub8080/expub-tool/protocol";
import { ViewNavbarActions } from "./NavbarActions";
import { ensureNetworkManifests, resolveNetworkArticle } from "@dev/articles/networkSources";

const ArticleViewer = resilientLazy(() => import("./index"))
const EmptyArticle = resilientLazy(() => import("./components/EmptyArticle"))

/** 进 /wechat 的落点：最新一篇文章；一篇都没有时落到占位地址（显示「暂无文章」） */
const VIEW_ENTRY_PATH = defaultTo(getArticleListItems()[0]?.path, "/wechat/expubgo/default")

/** 网络文章的 loader 结果：成功带文章对象；拉取失败带一句人话原因；
 *  地址查不到任何登记文章时两者皆空（交给路由自带的「暂无文章」占位页） */
export interface NetworkArticleLoaderData {
    article: I_WechatArticle | null
    error: string | null
}

/**
 * 网络文章：按清单指向的文件拉取文章对象，交给中栏渲染（与本地文章同一条渲染路径）。
 * 本地文章走静态路由，到不了这里。刷新直达时清单缓存是空的，先把已存源的清单接上再解析。
 */
async function networkArticleLoader({ params }: LoaderFunctionArgs): Promise<NetworkArticleLoaderData> {
    const publisher = params.netPublisher
    const articleId = params.netArticle
    const unknown: NetworkArticleLoaderData = { article: null, error: null }
    if (isNil(publisher) || isNil(articleId)) return unknown
    await ensureNetworkManifests()
    const located = resolveNetworkArticle(publisher, articleId)
    if (isNil(located)) return unknown
    const result = await fetchWechatArticle({ origin: located.sourceUrl, file: located.file })
    if (result.ok) return { article: result.value, error: null }
    // strict:false 下判别联合不按 ok 收窄，显式取失败分支（协议保证 ok=false 必有 errors）
    const { errors } = result as { errors: string[] }
    return { article: null, error: errors[0] }
}

export const viewRoutes: RouteObject = {
    path: "wechat",
    // 壳协议：viewer 页 navbar 右区注入列表/面板两按钮（匹配即挂载）
    handle: { [EXPUB_ROUTE_HANDLE_KEY]: { navbarSlots: { actions: <ViewNavbarActions /> } } },
    element: <Lazy><ArticleViewer /></Lazy>,
    children: [
        {
            index: true,
            element: <Navigate to={VIEW_ENTRY_PATH} replace />
        },
        // 本地文章：静态路由，文章对象挂在 handle 上（在前优先；publisher id 冲突时本地遮蔽网络）
        ...generateArticleRoutes(),
        {
            // 网络源文章（运行时数据，参数路由）：loader 拉取文章对象，中栏按它渲染；
            // 没拉到文章（地址查不到）时本路由自己的占位页经中栏 <Outlet /> 显示。
            // 首次打开要等 loader（拉清单 + 拉文章）：这段时间中栏显示加载占位，不白屏
            path: ":netPublisher/:netArticle",
            loader: networkArticleLoader,
            element: <Lazy><EmptyArticle /></Lazy>,
            hydrateFallbackElement: <LoadingFallback />,
        },
        {
            path: "*",
            element: <Lazy><EmptyArticle /></Lazy>
        }
    ],
}

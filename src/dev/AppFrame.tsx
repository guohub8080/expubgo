import React from 'react'
import { Toaster } from 'react-hot-toast'

/**
 * 应用外框：路由器之外的全局挂件（目前只有提示容器 Toaster）。
 *
 * 浏览器端水合的树与预渲染渲染的树必须是同一棵：客户端渲染了、预渲染 HTML 里却没有的节点，
 * React 19 判为水合失败，丢掉预渲染内容整页重渲（线上曾因此每个内页都报 #418——预渲染入口
 * 只渲染了路由器，Toaster 的容器只在浏览器端出现）。所以两端都从这里取外框：App.tsx 放
 * RouterProvider，scripts/prerender/entry.server.tsx 放 StaticRouterProvider，不再各写一份。
 *
 * 本模块不能 import 路由器：router/index.tsx 在模块加载时就创建浏览器路由器，Node 里跑不了。
 */
export const AppFrame = ({ children }: { children: React.ReactNode }) => (
    <>
        {children}
        <Toaster position="top-center" />
    </>
)

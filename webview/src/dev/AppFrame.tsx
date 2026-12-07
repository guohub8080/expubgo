import React from 'react'
import { Toaster } from 'react-hot-toast'

/** 导航栏的高度（各窗口宽度下都是 56px） */
const NAVBAR_HEIGHT = 56
/** 提示条与导航栏之间留的间距 */
const TOASTER_GAP = 6
/**
 * 提示容器的上沿：容器里第一条提示的盒子就贴着容器上沿（没有额外留白），
 * 所以取「导航栏高 + 间距」= 62px，提示条整条落在导航栏下方、离栏 6px，不压导航栏
 */
const TOASTER_TOP = NAVBAR_HEIGHT + TOASTER_GAP

/**
 * 应用外框：路由器之外的全局挂件（目前只有提示容器 Toaster）。
 *
 * 浏览器端水合的树与预渲染渲染的树必须是同一棵：客户端渲染了、预渲染 HTML 里却没有的节点，
 * React 19 判为水合失败，丢掉预渲染内容整页重渲（线上曾因此每个内页都报 #418——预渲染入口
 * 只渲染了路由器，Toaster 的容器只在浏览器端出现）。所以两端都从这里取外框：App.tsx 放
 * RouterProvider，scripts/prerender/entry.server.tsx 放 StaticRouterProvider，不再各写一份。
 * 容器的内联样式两端也必须一致（写死的数值，不随运行环境变）。
 *
 * 本模块不能 import 路由器：router/index.tsx 在模块加载时就创建浏览器路由器，Node 里跑不了。
 */
export const AppFrame = ({ children }: { children: React.ReactNode }) => (
    <>
        {children}
        <Toaster position="top-center" containerStyle={{ top: TOASTER_TOP }} />
    </>
)

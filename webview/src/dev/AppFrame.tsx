import React, { useState } from 'react'
import { ExPubProvider } from '@guohub8080/expub-suitekit'
import { ToastProvider } from '@shadcn/components/ui/toast.tsx'
import { createHostExPubBookSharedPool } from 'virtual:expub-book-host-shared'
import { webfont } from './siteWebfont.ts'

/** 导航栏的高度（各窗口宽度下都是 56px） */
const NAVBAR_HEIGHT = 56
/** 提示条与导航栏之间留的间距 */
const TOASTER_GAP = 6
/**
 * 提示容器的上沿：容器里第一条提示的盒子就贴着容器上沿（没有额外留白），
 * 取「导航栏高 + 间距 + 生效顶部安全区」= calc(62px + var(--expub-safe-area-top, 0px))，
 * 普通网页自动为 62px，独立全屏/手动顶部安全区时同步下移、绝不压住导航栏。
 */
const TOASTER_TOP = `calc(${NAVBAR_HEIGHT + TOASTER_GAP}px + var(--expub-safe-area-top, 0px))`

const EXPUB_DEFAULTS = {
    theme: 'light',
    webfont: {
        chinese: 'minsans-v',
        code: 'jb-mono',
    },
} as const

/**
 * 应用外框：路由器之外的全局上下文（<ExPubProvider>）与 Base UI 提示容器（<ToastProvider>）。
 *
 * 浏览器端 App.tsx 与预渲染入口 scripts/prerender/entry.server.tsx 共用同一外框，
 * 保证 SSR 与客户端首帧渲染树完全一致（零 #418 水合冲突）。
 */
export const AppFrame = ({ children }: { children: React.ReactNode }) => {
    const [bookSharedPool] = useState(() => createHostExPubBookSharedPool())
    return (
        <ExPubProvider
            webfontKit={webfont}
            defaults={EXPUB_DEFAULTS}
            bookSharedPool={bookSharedPool}
        >
            <ToastProvider position="top-center" viewportStyle={{ top: TOASTER_TOP }}>
                {children}
            </ToastProvider>
        </ExPubProvider>
    )
}

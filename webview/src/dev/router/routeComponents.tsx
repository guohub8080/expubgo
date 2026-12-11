import React, { Suspense, useCallback, useEffect, useState } from 'react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button'

// 加载占位
export const LoadingFallback = () => (
	<div className="flex items-center justify-center min-h-[60vh]">
		<div className="flex gap-2">
			<div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
			<div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
			<div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
		</div>
	</div>
)

// 懒加载包装
export const Lazy = ({ children }: { children: React.ReactNode }) => (
	<Suspense fallback={<LoadingFallback />}>
		{children}
	</Suspense>
)

// 加载失败占位：一句短语 + 重试，不再炸整页错误边界
const LoadFailedFallback = ({ onRetry }: { onRetry: () => void }) => (
	<div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
		<p className="text-sm text-muted-foreground">
			{import.meta.env.DEV ? '开发服务器未连接' : '页面资源加载失败'}
		</p>
		<Button variant="outline" size="sm" onClick={onRetry}>
			重试
		</Button>
	</div>
)

/**
 * 带恢复能力的懒加载：动态 import 失败（dev server 掉线、网络抖动、部署后旧 chunk 失效）
 * 时渲染可重试占位，而不是让 React.lazy 把异常抛进路由错误边界炸整页。
 * - 成功后模块级缓存 resolved，路由反复挂载零闪烁
 * - vite ws 重连（vite:ws:connect）自动重试；「重试」按钮手动重拉
 *   （dev server 恢复时 vite client 自身还会整页 reload，此处是双保险）
 */
export function resilientLazy(load: () => Promise<{ default: React.ComponentType<any> }>) {
	// 组件必须装盒存取：直接 setComponent(组件函数) 会被 React 当 updater 回调调用，
	// useState(组件函数) 也会被当 lazy initializer 调用
	let resolved: { Loaded: React.ComponentType<any> } | null = null
	let pending: Promise<unknown> | null = null

	function ResilientLazy() {
		const [component, setComponent] = useState<{ Loaded: React.ComponentType<any> } | null>(resolved)
		const [isFailed, setIsFailed] = useState(false)

		const attempt = useCallback(() => {
			setIsFailed(false)
			if (isNotNil(resolved)) {
				setComponent(resolved)
				return
			}
				if (isNil(pending)) {
					pending = load()
						.then((mod) => {
							resolved = { Loaded: mod.default }
							setComponent(resolved)
						})
						.catch(() => {
							setIsFailed(true)
						})
						.finally(() => {
							pending = null
						})
				}
		}, [])

		useEffect(() => {
			attempt()
			window.addEventListener('vite:ws:connect', attempt)
			return () => window.removeEventListener('vite:ws:connect', attempt)
		}, [attempt])

		if (isNotNil(component)) {
			const { Loaded } = component
			return <Loaded />
		}
		if (isFailed) return <LoadFailedFallback onRetry={attempt} />
		return <LoadingFallback />
	}
	return ResilientLazy
}

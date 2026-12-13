import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'
import { Code2, RotateCcw } from 'lucide-react'

export interface I_SmilPlaygroundCardProps {
  title: string
  subtitle?: string
  controls?: ReactNode
  children: ReactNode
  /** 外部依赖变化时自动重新挂载 SVG 并刷新编译产物文本 */
  resetToken?: string | number
  /** 默认是否展开底层 SMIL 标签源码 */
  isDefaultShowMarkup?: boolean
}

/**
 * 统一交互式 SMIL 预览卡片（SSR 水合安全，适配亮/暗主题）
 *
 * - 顶部：标题 + 可选交互控制条 + 重播按钮 + SMIL 产物开关
 * - 中部：实时 SVG 舞台（通过 replayKey 强制重建 SMIL 节点，规避运行中动画不可热改参数特性）
 * - 底部（可选）：客户端挂载后从真实 DOM 抓取生成的 <animate*> / <set> 标签，保证“所见即所编译”
 */
export function SmilPlaygroundCard(props: I_SmilPlaygroundCardProps) {
  const { title, subtitle, controls, children, resetToken, isDefaultShowMarkup = false } = props
  const [replayKey, setReplayKey] = useState(0)
  const [isShowMarkup, setIsShowMarkup] = useState(isDefaultShowMarkup)
  const [markup, setMarkup] = useState('')
  const stageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isShowMarkup) return
    const root = stageRef.current
    if (!isNotNil(root)) return
    const tags = [...root.querySelectorAll('animate, animateTransform, animateMotion, set')]
    const formatted = tags.map((el) =>
      el.outerHTML.replace(/ ([a-zA-Z-]+)=/g, '\n  $1='),
    ).join('\n')
    setMarkup(defaultTo(formatted, ''))
  }, [isShowMarkup, replayKey, resetToken])

  const mountKey = `${defaultTo(resetToken, '')}-${replayKey}`

  return (
    <div
      data-expub-prose-ignore=""
      className="not-prose my-5 overflow-hidden rounded-xl border"
      style={{
        borderColor: 'var(--border, rgba(128,128,128,0.22))',
        backgroundColor: 'var(--card, transparent)',
      }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          borderColor: 'var(--border, rgba(128,128,128,0.2))',
          backgroundColor: 'var(--muted, rgba(128,128,128,0.06))',
        }}
      >
        <div className="min-w-0">
          <div className="text-sm font-semibold leading-snug">{title}</div>
          {isNotNil(subtitle) && (
            <div className="mt-0.5 text-xs opacity-70">{subtitle}</div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {controls}
          <button
            type="button"
            onClick={() => setReplayKey((k) => k + 1)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-80"
            style={{ borderColor: 'var(--border, rgba(128,128,128,0.3))' }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重播
          </button>
          <button
            type="button"
            onClick={() => setIsShowMarkup((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-opacity hover:opacity-80"
            style={{
              borderColor: 'var(--border, rgba(128,128,128,0.3))',
              backgroundColor: isShowMarkup ? 'var(--primary, #2563eb)' : 'transparent',
              color: isShowMarkup ? 'var(--primary-foreground, #fff)' : 'inherit',
            }}
          >
            <Code2 className="h-3.5 w-3.5" />
            {isShowMarkup ? '隐藏 SMIL 产物' : '查看 SMIL 产物'}
          </button>
        </div>
      </div>

      <div
        ref={stageRef}
        key={mountKey}
        className="flex items-center justify-center p-5"
      >
        {children}
      </div>

      {isShowMarkup && (
        <pre
          className="m-0 overflow-x-auto border-t p-3.5 font-mono text-xs leading-relaxed"
          style={{
            borderColor: 'var(--border, rgba(128,128,128,0.2))',
            backgroundColor: 'var(--muted, rgba(128,128,128,0.08))',
          }}
        >
          {markup.length > 0 ? markup : '（无 SMIL 标签）'}
        </pre>
      )}
    </div>
  )
}

import { useState } from 'react'
import { animateX, simBack, simBounce, simElastic } from '@guohub8080/expub-tool/smil'
import { SmilPlaygroundCard } from '../SmilPlaygroundCard'

export function OvershootSimDemo() {
  const [direction, setDirection] = useState<'out' | 'in'>('out')

  const controls = (
    <div className="inline-flex gap-1">
      {(['out', 'in'] as const).map((dir) => (
        <button
          key={dir}
          type="button"
          onClick={() => setDirection(dir)}
          className="cursor-pointer rounded-md border px-2.5 py-0.5 text-xs font-medium"
          style={{
            borderColor: 'var(--border, rgba(128,128,128,0.3))',
            backgroundColor: direction === dir ? 'var(--primary, #2563eb)' : 'transparent',
            color: direction === dir ? 'var(--primary-foreground, #fff)' : 'inherit',
          }}
        >
          direction: {dir}
        </button>
      ))}
    </div>
  )

  return (
    <SmilPlaygroundCard
      title="过冲族多段合规模拟（keySplines 全程 [0, 1]）"
      subtitle="simBack 过冲回落 / simBounce 精确二次抛物线碰撞 / simElastic 阻尼衰减"
      controls={controls}
      resetToken={direction}
    >
      <svg viewBox="0 0 380 185" className="w-full max-w-lg rounded-lg border border-black/10 bg-white dark:bg-zinc-900">
        {/* 起点 / 终点参考虚线 */}
        <line x1={48} y1={12} x2={48} y2={175} stroke="currentColor" strokeOpacity={0.18} strokeDasharray="3 3" />
        <line x1={278} y1={12} x2={278} y2={175} stroke="currentColor" strokeOpacity={0.28} strokeDasharray="3 3" />

        <text x={14} y={24} fontSize={11} fill="currentColor" fillOpacity={0.7}>simBack ({direction})</text>
        <rect x={48} y={32} width={28} height={22} rx={5} fill="#f59e0b">
          {animateX.segments({
            from: 48,
            segments: simBack({ from: 48, to: 250, direction, dur: 1.2 }),
            repeatCount: 'indefinite',
          })}
        </rect>

        <text x={14} y={82} fontSize={11} fill="currentColor" fillOpacity={0.7}>simBounce ({direction}) — 精确抛物线 quadIn/quadOut</text>
        <rect x={48} y={90} width={28} height={22} rx={5} fill="#ef4444">
          {animateX.segments({
            from: 48,
            segments: simBounce({ from: 48, to: 250, direction, dur: 1.6 }),
            repeatCount: 'indefinite',
          })}
        </rect>

        <text x={14} y={140} fontSize={11} fill="currentColor" fillOpacity={0.7}>simElastic ({direction}) — 阻尼振荡至 0.005</text>
        <rect x={48} y={148} width={28} height={22} rx={5} fill="#8b5cf6">
          {animateX.segments({
            from: 48,
            segments: simElastic({ from: 48, to: 250, direction, dur: 1.4 }),
            repeatCount: 'indefinite',
          })}
        </rect>
      </svg>
    </SmilPlaygroundCard>
  )
}

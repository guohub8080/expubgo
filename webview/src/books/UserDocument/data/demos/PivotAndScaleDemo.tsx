import { useState } from 'react'
import {
  KEY_SPLINES_PRESETS,
  PivotGroup,
  transformScale,
} from '@guohub8080/expub-tool/smil'
import { SmilPlaygroundCard } from '../SmilPlaygroundCard'

export function PivotAndScaleDemo() {
  const [pivotChoice, setPivotChoice] = useState<'center' | 'topLeft' | 'bottomRight'>('center')

  const pivotCoords: Record<typeof pivotChoice, readonly [number, number]> = {
    center: [90, 70],
    topLeft: [50, 35],
    bottomRight: [130, 105],
  }
  const pivot = pivotCoords[pivotChoice]

  const controls = (
    <div className="inline-flex gap-1">
      {(
        [
          { id: 'center', label: '中心 [90,70]' },
          { id: 'topLeft', label: '左上 [50,35]' },
          { id: 'bottomRight', label: '右下 [130,105]' },
        ] as const
      ).map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => setPivotChoice(opt.id)}
          className="cursor-pointer rounded-md border px-2 py-0.5 text-xs"
          style={{
            borderColor: 'var(--border, rgba(128,128,128,0.3))',
            backgroundColor: pivotChoice === opt.id ? 'var(--primary, #2563eb)' : 'transparent',
            color: pivotChoice === opt.id ? 'var(--primary-foreground, #fff)' : 'inherit',
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )

  return (
    <SmilPlaygroundCard
      title="正交三层 <PivotGroup> + 单标签 transformScale（等比脉冲 vs 镜像翻牌 [-1, 1]）"
      subtitle="左：绕可选锚点等比脉冲；右：非等比缩放 [1,1] ↔ [-1,1] 实现水平翻牌"
      controls={controls}
      resetToken={pivotChoice}
    >
      <svg viewBox="0 0 380 140" className="w-full max-w-lg rounded-lg border border-black/10 bg-white dark:bg-zinc-900">
        {/* 左图：PivotGroup 等比脉冲 */}
        <rect x={50} y={35} width={80} height={70} rx={8} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeDasharray="3 3" />
        <PivotGroup
          pivot={pivot}
          animation={transformScale.segments({
            from: 1,
            segments: [
              { dur: 0.9, to: 0.45, keySplines: KEY_SPLINES_PRESETS.STANDARD_IN_OUT },
              { dur: 0.9, to: 1, keySplines: KEY_SPLINES_PRESETS.STANDARD_IN_OUT },
            ],
            repeatCount: 'indefinite',
          })}
        >
          <rect x={50} y={35} width={80} height={70} rx={8} fill="#3b82f6" fillOpacity={0.85} />
        </PivotGroup>
        <circle cx={pivot[0]} cy={pivot[1]} r={4} fill="#ef4444" />
        <text x={90} y={128} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>
          PivotGroup 锚点缩放
        </text>

        {/* 分割线 */}
        <line x1={190} y1={16} x2={190} y2={124} stroke="currentColor" strokeOpacity={0.14} />

        {/* 右图：非等比 [-1, 1] 翻牌 */}
        <PivotGroup
          pivot={[285, 70]}
          animation={transformScale.keyframes({
            dur: 2.2,
            keyframes: [
              { at: 0, value: [1, 1] },
              { at: 0.45, value: [-1, 1] },
              { at: 0.55, value: [-1, 1] },
              { at: 1, value: [1, 1] },
            ],
            keySplines: KEY_SPLINES_PRESETS.CUBIC_IN_OUT,
            repeatCount: 'indefinite',
          })}
        >
          <g>
            <rect x={245} y={35} width={80} height={70} rx={8} fill="#8b5cf6" />
            <text x={285} y={76} textAnchor="middle" fontSize={16} fontWeight="bold" fill="#fff">
              FLIP
            </text>
          </g>
        </PivotGroup>
        <text x={285} y={128} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>
          非等比 scale([-1, 1]) 翻牌
        </text>
      </svg>
    </SmilPlaygroundCard>
  )
}

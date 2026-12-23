import { useState } from 'react'
import { defaultTo } from 'es-toolkit/compat'
import { animateX, KEY_SPLINES_PRESETS } from '@guohub8080/expub-tool/smil'
import type { T_KeySplinesPresetName } from '@guohub8080/expub-tool/smil'
import { SmilPlaygroundCard } from '../SmilPlaygroundCard'

const FAMILIES: ReadonlyArray<{ id: string; label: string; keys: readonly T_KeySplinesPresetName[] }> = [
  { id: 'standard', label: 'Standard', keys: ['LINEAR', 'STANDARD', 'STANDARD_IN', 'STANDARD_OUT', 'STANDARD_IN_OUT'] },
  { id: 'power', label: 'Quad / Cubic', keys: ['QUAD_IN', 'QUAD_OUT', 'QUAD_IN_OUT', 'CUBIC_IN', 'CUBIC_OUT', 'CUBIC_IN_OUT'] },
  { id: 'steep', label: 'Quart / Quint', keys: ['QUART_IN', 'QUART_OUT', 'QUART_IN_OUT', 'QUINT_IN', 'QUINT_OUT', 'QUINT_IN_OUT'] },
  { id: 'curve', label: 'Sine / Expo / Circ', keys: ['SINE_IN_OUT', 'EXPO_IN', 'EXPO_OUT', 'EXPO_IN_OUT', 'CIRC_IN', 'CIRC_OUT'] },
]

const BAR_COLORS = ['#64748b', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899']

export function EasingPresetsDemo() {
  const [familyId, setFamilyId] = useState('standard')
  const family = defaultTo(FAMILIES.find((f) => f.id === familyId), FAMILIES[0])

  const controls = (
    <div className="inline-flex flex-wrap gap-1">
      {FAMILIES.map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => setFamilyId(f.id)}
          className="cursor-pointer rounded-md border px-2 py-0.5 text-xs"
          style={{
            borderColor: 'var(--border, rgba(128,128,128,0.3))',
            backgroundColor: f.id === family.id ? 'var(--primary, #2563eb)' : 'transparent',
            color: f.id === family.id ? 'var(--primary-foreground, #fff)' : 'inherit',
          }}
        >
          {f.label}
        </button>
      ))}
    </div>
  )

  const rowH = 32
  const svgH = family.keys.length * rowH + 16

  return (
    <SmilPlaygroundCard
      title={`KEY_SPLINES_PRESETS 实时对比 — ${family.label}`}
      subtitle="全部 26 条固定预设严格落在 [0, 1]（SMIL 规范安全，真实样本 9,786 条 100% 合规）"
      controls={controls}
      resetToken={family.id}
    >
      <svg viewBox={`0 0 420 ${svgH}`} className="w-full max-w-xl rounded-lg border border-black/10 bg-white dark:bg-zinc-900">
        <line x1={138} y1={8} x2={138} y2={svgH - 8} stroke="currentColor" strokeOpacity={0.18} strokeDasharray="3 3" />
        <line x1={390} y1={8} x2={390} y2={svgH - 8} stroke="currentColor" strokeOpacity={0.18} strokeDasharray="3 3" />
        {family.keys.map((name, idx) => {
          const y = 14 + idx * rowH
          const spline = KEY_SPLINES_PRESETS[name]
          return (
            <g key={name}>
              <text x={12} y={y + 13} fontSize={10} fontFamily="monospace" fill="currentColor" fillOpacity={0.78}>
                {name}
              </text>
              <rect x={138} y={y + 2} width={22} height={16} rx={4} fill={BAR_COLORS[idx % BAR_COLORS.length]}>
                {animateX.segments({
                  from: 138,
                  segments: [
                    { dur: 1.4, to: 368, keySplines: spline },
                    { dur: 0.4 },
                    { dur: 1.4, to: 138, keySplines: spline },
                    { dur: 0.4 },
                  ],
                  repeatCount: 'indefinite',
                })}
              </rect>
            </g>
          )
        })}
      </svg>
    </SmilPlaygroundCard>
  )
}

import { useState } from 'react'
import { defaultTo } from 'es-toolkit/compat'
import {
  animateX,
  hold,
  KEY_SPLINES_PRESETS,
  transformTranslate,
} from '@guohub8080/expub-tool/smil'
import { SmilPlaygroundCard } from '../SmilPlaygroundCard'

type T_DemoMode = 'segments' | 'keyframes' | 'value' | 'to' | 'by'

const MODE_LABELS: ReadonlyArray<{ id: T_DemoMode; label: string; desc: string }> = [
  { id: 'segments', label: '1. segments（段长）', desc: '顺向创作主力：from + 段长数组，省略 to 即 hold' },
  { id: 'keyframes', label: '2. keyframes（比例点）', desc: '逆向 1:1 对拍：按 [0,1] 比例点 at 直接编译 keyTimes' },
  { id: 'value', label: '3. value（单值冻结）', desc: '无 keyTimes 单值写法：点方块立即冻结到目标 x' },
  { id: 'to', label: '4. to（两点 / 单目标）', desc: 'from+to 带缓动或 to-only 从当前渲染态出发' },
  { id: 'by', label: '5. by（相对增量）', desc: '配合 accumulate="sum" 每轮递增推进' },
]

export function FiveModesDemo() {
  const [mode, setMode] = useState<T_DemoMode>('segments')
  const current = defaultTo(MODE_LABELS.find((m) => m.id === mode), MODE_LABELS[0])

  const modeTabs = (
    <div className="flex flex-wrap gap-1">
      {MODE_LABELS.map((item) => {
        const isActive = item.id === mode
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setMode(item.id)}
            className="cursor-pointer rounded-md border px-2 py-0.5 text-xs transition-opacity hover:opacity-85"
            style={{
              borderColor: 'var(--border, rgba(128,128,128,0.3))',
              backgroundColor: isActive ? 'var(--primary, #2563eb)' : 'transparent',
              color: isActive ? 'var(--primary-foreground, #fff)' : 'inherit',
            }}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )

  return (
    <SmilPlaygroundCard
      title={`5 种互斥 W3C 值模式 — ${current.label}`}
      subtitle={current.desc}
      controls={modeTabs}
      resetToken={mode}
      isDefaultShowMarkup
    >
      <svg viewBox="0 0 360 84" className="w-full max-w-md rounded-lg border border-black/10 bg-white dark:bg-zinc-900">
        <line x1={24} y1={42} x2={336} y2={42} stroke="currentColor" strokeOpacity={0.18} strokeDasharray="4 4" />
        <circle cx={24} cy={42} r={3} fill="currentColor" fillOpacity={0.35} />
        <circle cx={304} cy={42} r={3} fill="currentColor" fillOpacity={0.35} />

        {mode === 'segments' && (
          <rect x={24} y={26} width={32} height={32} rx={6} fill="#3b82f6">
            {animateX.segments({
              from: 24,
              segments: [
                { dur: 0.9, to: 304, keySplines: KEY_SPLINES_PRESETS.CUBIC_OUT },
                hold(0.5),
                { dur: 0.9, to: 24, keySplines: KEY_SPLINES_PRESETS.STANDARD_IN_OUT },
              ],
              repeatCount: 'indefinite',
            })}
          </rect>
        )}

        {mode === 'keyframes' && (
          <rect x={24} y={26} width={32} height={32} rx={6} fill="#10b981">
            {animateX.keyframes({
              dur: 2.4,
              keyframes: [
                { at: 0, value: 24 },
                { at: 0.35, value: 304 },
                { at: 0.65, value: 304 },
                { at: 1, value: 24 },
              ],
              keySplines: KEY_SPLINES_PRESETS.STANDARD_IN_OUT,
              repeatCount: 'indefinite',
            })}
          </rect>
        )}

        {mode === 'value' && (
          <g style={{ cursor: 'pointer' }}>
            <text x={180} y={16} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>
              点击蓝色方块，触发单值冻结 values=&quot;280&quot;
            </text>
            <rect x={24} y={26} width={48} height={32} rx={6} fill="#f59e0b">
              {animateX.stay({
                value: 280,
                dur: 0.001,
                begin: 'click',
                fill: 'freeze',
              })}
            </rect>
          </g>
        )}

        {mode === 'to' && (
          <rect x={24} y={26} width={32} height={32} rx={6} fill="#8b5cf6">
            {animateX.to({
              from: 24,
              to: 304,
              dur: 1.2,
              keySplines: KEY_SPLINES_PRESETS.EXPO_OUT,
              fill: 'freeze',
            })}
          </rect>
        )}

        {mode === 'by' && (
          <rect x={24} y={26} width={32} height={32} rx={6} fill="#ec4899">
            {transformTranslate.by({
              by: { x: 70, y: 0 },
              dur: 0.7,
              keySplines: KEY_SPLINES_PRESETS.STANDARD_OUT,
              additive: 'sum',
              accumulate: 'sum',
              repeatCount: 4,
              fill: 'freeze',
            })}
          </rect>
        )}
      </svg>
    </SmilPlaygroundCard>
  )
}

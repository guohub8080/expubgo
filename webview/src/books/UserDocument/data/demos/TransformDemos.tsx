import {
  hold,
  KEY_SPLINES_PRESETS,
  PivotGroup,
  transformRotate,
  transformSkewX,
  transformTranslate,
} from '@guohub8080/expub-tool/smil'
import { SmilPlaygroundCard } from '../SmilPlaygroundCard'

export function TransformDemos() {
  return (
    <SmilPlaygroundCard
      title="transformTranslate / transformRotate / transformSkewX 同屏对比"
      subtitle="三者全部严格输出单标签且默认 additive='replace'（不反转 W3C 默认行为）"
    >
      <svg viewBox="0 0 420 130" className="w-full max-w-xl rounded-lg border border-black/10 bg-white dark:bg-zinc-900">
        {/* 1. translate (to + by + hold) */}
        <g>
          <rect x={16} y={36} width={34} height={34} rx={6} fill="#3b82f6">
            {transformTranslate.segments({
              from: { x: 0, y: 0 },
              segments: [
                { dur: 0.9, by: { x: 76 }, keySplines: KEY_SPLINES_PRESETS.STANDARD_OUT },
                hold(0.4),
                { dur: 0.9, to: { x: 0, y: 0 }, keySplines: KEY_SPLINES_PRESETS.STANDARD_IN_OUT },
              ],
              repeatCount: 'indefinite',
            })}
          </rect>
          <text x={70} y={114} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>
            translate (by/hold/to)
          </text>
        </g>

        <line x1={142} y1={16} x2={142} y2={114} stroke="currentColor" strokeOpacity={0.14} />

        {/* 2. rotate with constant pivot */}
        <g>
          <rect x={188} y={32} width={44} height={44} rx={8} fill="#10b981">
            {transformRotate.segments({
              pivot: [210, 54],
              segments: [
                { dur: 1.1, by: 180, keySplines: KEY_SPLINES_PRESETS.CUBIC_IN_OUT },
                hold(0.3),
                { dur: 1.1, by: 180, keySplines: KEY_SPLINES_PRESETS.CUBIC_IN_OUT },
              ],
              repeatCount: 'indefinite',
            })}
          </rect>
          <circle cx={210} cy={54} r={3} fill="#fff" />
          <text x={210} y={114} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>
            rotate (pivot=[210,54])
          </text>
        </g>

        <line x1={278} y1={16} x2={278} y2={114} stroke="currentColor" strokeOpacity={0.14} />

        {/* 3. skewX inside PivotGroup */}
        <g>
          <PivotGroup
            pivot={[348, 76]}
            animation={transformSkewX.segments({
              segments: [
                { dur: 0.8, to: 18, keySplines: KEY_SPLINES_PRESETS.SINE_IN_OUT },
                { dur: 0.8, to: -18, keySplines: KEY_SPLINES_PRESETS.SINE_IN_OUT },
                { dur: 0.8, to: 0, keySplines: KEY_SPLINES_PRESETS.SINE_IN_OUT },
              ],
              repeatCount: 'indefinite',
            })}
          >
            <rect x={324} y={32} width={48} height={44} rx={6} fill="#f59e0b" />
          </PivotGroup>
          <circle cx={348} cy={76} r={3} fill="#ef4444" />
          <text x={348} y={114} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>
            PivotGroup + skewX
          </text>
        </g>
      </svg>
    </SmilPlaygroundCard>
  )
}

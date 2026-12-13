import { useState } from 'react'
import {
  compileKeyframes,
  compileSegments,
  hold,
  KEY_SPLINES_PRESETS,
  padSegments,
} from '@guohub8080/expub-tool/smil'
import { SmilPlaygroundCard } from '../SmilPlaygroundCard'

export function TimelineMathDemo() {
  const [totalDur, setTotalDur] = useState(4)

  const baseSegments = [
    { dur: 0.8, to: 100, keySplines: KEY_SPLINES_PRESETS.CUBIC_OUT },
    hold(0.6),
    { dur: 0.6, to: 0, keySplines: KEY_SPLINES_PRESETS.STANDARD_IN },
  ]
  const padded = padSegments({ segments: baseSegments, totalDur })
  const segResult = compileSegments({ from: 0, segments: padded })

  const kfResult = compileKeyframes({
    dur: totalDur,
    calcMode: 'discrete',
    keyframes: [
      { at: 0, value: -10000 },
      { at: 0.6, value: -10000 },
      { at: 0.6, value: 0 },
      { at: 1, value: 0 },
    ],
  })

  const controls = (
    <label className="inline-flex items-center gap-2 text-xs">
      <span>总周期 {totalDur}s</span>
      <input
        type="range"
        min={2}
        max={6}
        step={0.5}
        value={totalDur}
        onChange={(e) => setTotalDur(Number(e.target.value))}
        className="w-24"
      />
    </label>
  )

  return (
    <SmilPlaygroundCard
      title="纯数学编译器实时输出（padSegments + compileSegments / compileKeyframes）"
      subtitle="拖动总周期滑块，观察多轨补齐后的 keyTimes 与 values 自动重算"
      controls={controls}
      resetToken={totalDur}
    >
      <div className="grid w-full grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-lg border p-3" style={{ borderColor: 'var(--border, rgba(128,128,128,0.22))' }}>
          <div className="mb-1.5 text-xs font-semibold">compileSegments + padSegments({totalDur}s)</div>
          <pre className="m-0 overflow-x-auto font-mono text-xs leading-relaxed">
            {JSON.stringify(segResult, null, 2)}
          </pre>
        </div>
        <div className="rounded-lg border p-3" style={{ borderColor: 'var(--border, rgba(128,128,128,0.22))' }}>
          <div className="mb-1.5 text-xs font-semibold">compileKeyframes（相邻重复 at=0.6 瞬跳）</div>
          <pre className="m-0 overflow-x-auto font-mono text-xs leading-relaxed">
            {JSON.stringify(kfResult, null, 2)}
          </pre>
        </div>
      </div>
    </SmilPlaygroundCard>
  )
}

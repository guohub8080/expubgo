import {
  animateMotion,
  animatePathStroke,
  animatePoints,
  animateWidth,
  hold,
  KEY_SPLINES_PRESETS,
  setVisibility,
} from '@guohub8080/expub-tool/smil'
import { SmilPlaygroundCard } from '../SmilPlaygroundCard'

export function AnimateShortcutsDemo() {
  return (
    <SmilPlaygroundCard
      title="高频属性快捷函数（百分比宽度 / 多边形 points / 描边生长）"
      subtitle="animateWidth 支持 T_SmilLength ('100%')，新增 animatePoints，animatePathStroke 支持 pathLength"
    >
      <svg viewBox="0 0 420 116" className="w-full max-w-xl rounded-lg border border-black/10 bg-white dark:bg-zinc-900">
        {/* 1. animateWidth with percentage */}
        <rect x={16} y={20} width="26%" height={24} rx={4} fill="currentColor" fillOpacity={0.08} />
        <rect x={16} y={20} height={24} rx={4} fill="#f43f5e">
          {animateWidth.segments({
            from: '4%',
            segments: [
              { dur: 1.2, to: '26%', keySplines: KEY_SPLINES_PRESETS.EXPO_OUT },
              hold(0.4),
              { dur: 0.9, to: '4%', keySplines: KEY_SPLINES_PRESETS.STANDARD_IN },
            ],
            repeatCount: 'indefinite',
          })}
        </rect>
        <text x={70} y={96} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>
          animateWidth (%)
        </text>

        {/* 2. animatePoints */}
        <polygon fill="#a855f7" fillOpacity={0.85}>
          {animatePoints.segments({
            from: '165,24 235,24 200,76',
            segments: [
              { dur: 1.1, to: '155,58 245,18 220,78', keySplines: KEY_SPLINES_PRESETS.STANDARD_IN_OUT },
              { dur: 1.1, to: '165,24 235,24 200,76', keySplines: KEY_SPLINES_PRESETS.STANDARD_IN_OUT },
            ],
            repeatCount: 'indefinite',
          })}
        </polygon>
        <text x={200} y={96} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>
          animatePoints
        </text>

        {/* 3. animatePathStroke */}
        <path
          d="M280 56 Q315 10 345 56 T402 56"
          fill="none"
          stroke="#14b8a6"
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray={180}
        >
          {animatePathStroke.segments({
            pathLength: 180,
            segments: [
              { dur: 1.4, to: 0, keySplines: KEY_SPLINES_PRESETS.CUBIC_OUT },
              hold(0.6),
            ],
            repeatCount: 'indefinite',
          })}
        </path>
        <text x={342} y={96} textAnchor="middle" fontSize={11} fill="currentColor" fillOpacity={0.65}>
          animatePathStroke
        </text>
      </svg>
    </SmilPlaygroundCard>
  )
}

export function MotionAndSetDemo() {
  const track = 'M26 54 Q96 8 166 54 T306 54'

  return (
    <SmilPlaygroundCard
      title="animateMotion（segments 编译 keyPoints 路径进度）与 setVisibility（点击隐藏）"
      subtitle="左侧小球沿曲线往返并中途悬停；右侧色块点击后通过 <set> 瞬时隐藏（点重播恢复）"
    >
      <svg viewBox="0 0 420 108" className="w-full max-w-xl rounded-lg border border-black/10 bg-white dark:bg-zinc-900">
        <path d={track} fill="none" stroke="currentColor" strokeOpacity={0.22} strokeWidth={2} strokeDasharray="4 4" />
        <g>
          <polygon points="-8,-5 9,0 -8,5" fill="#f97316" />
          {animateMotion.segments({
            path: track,
            rotate: 'auto',
            segments: [
              { dur: 1.1, to: 0.5, keySplines: KEY_SPLINES_PRESETS.CUBIC_OUT },
              hold(0.4),
              { dur: 1.1, to: 1, keySplines: KEY_SPLINES_PRESETS.STANDARD_IN_OUT },
              { dur: 1.2, to: 0, keySplines: KEY_SPLINES_PRESETS.STANDARD_IN_OUT },
            ],
            repeatCount: 'indefinite',
          })}
        </g>

        <line x1={326} y1={16} x2={326} y2={92} stroke="currentColor" strokeOpacity={0.14} />

        <g style={{ cursor: 'pointer' }}>
          <rect x={342} y={24} width={62} height={46} rx={8} fill="#6366f1">
            {setVisibility({ to: 'hidden', begin: 'click', fill: 'freeze' })}
          </rect>
          <text x={373} y={51} textAnchor="middle" fontSize={11} fill="#fff" style={{ pointerEvents: 'none' }}>
            点我隐藏
            {setVisibility({ to: 'hidden', begin: 'click', fill: 'freeze' })}
          </text>
          <text x={373} y={92} textAnchor="middle" fontSize={10} fill="currentColor" fillOpacity={0.6}>
            &lt;set&gt; 瞬切
          </text>
        </g>
      </svg>
    </SmilPlaygroundCard>
  )
}

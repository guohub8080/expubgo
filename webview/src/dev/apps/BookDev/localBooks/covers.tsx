/** @jsxImportSource react */
/**
 * 8 套差异化精装书封设计（用于 ExPubBook开发 内置本地书展架）：
 * 深海钴蓝几何 / 暖白瑞士国际网格 / 森林墨绿烫金 / 朱红极简画册 / 天青蓝工程蓝图 / 黑曜石鎏金密匣 / 酒红火漆档案 / 石板青银分钥密笺。
 * 所有 SVG 渐变均通过 useId() 隔离命名，多本同屏零冲突；左侧预留 20px 避开 7px 窄书脊竖条。
 */
import { useId } from 'react'

export interface I_LocalBookCoverArtProps {
  title: string
  subtitle: string
  edition: string
  chapterCount: number
  articleCount: number
}

/** 1. 深海钴蓝几何精装 */
export function CobaltGeometryCover(props: I_LocalBookCoverArtProps) {
  const { title, edition, chapterCount, articleCount } = props
  const prefix = useId().replace(/:/g, '')
  return (
    <span className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#0F2544] text-white">
      <svg
        aria-hidden
        viewBox="0 0 156 206"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${prefix}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#173A6B" />
            <stop offset="55%" stopColor="#10284B" />
            <stop offset="100%" stopColor="#0A1A33" />
          </linearGradient>
          <linearGradient id={`${prefix}-orb`} x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="52%" stopColor="#2196F3" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
          <linearGradient id={`${prefix}-arc`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="100%" stopColor="#FB923C" />
          </linearGradient>
        </defs>
        <rect width="156" height="206" fill={`url(#${prefix}-bg)`} />
        <g stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="0.75">
          <line x1="42" y1="0" x2="42" y2="206" />
          <line x1="80" y1="0" x2="80" y2="206" />
          <line x1="118" y1="0" x2="118" y2="206" />
          <line x1="0" y1="52" x2="156" y2="52" />
          <line x1="0" y1="104" x2="156" y2="104" />
          <line x1="0" y1="156" x2="156" y2="156" />
        </g>
        <circle cx="118" cy="66" r="50" fill={`url(#${prefix}-orb)`} />
        <circle cx="58" cy="108" r="24" fill={`url(#${prefix}-arc)`} />
        <circle cx="58" cy="108" r="38" fill="none" stroke="#93C5FD" strokeOpacity="0.30" strokeWidth="1" />
        <line x1="94" y1="20" x2="138" y2="64" stroke="#E0F2FE" strokeOpacity="0.35" strokeWidth="1" />
      </svg>

      <span className="relative z-10 flex items-center justify-between pt-[16px] pr-[15px] pl-[20px]">
        <span className="code-font-family text-[9px] font-medium tracking-wider text-sky-200/80">
          {edition}
        </span>
        <span className="code-font-family text-[9px] text-sky-200/65">LOCAL</span>
      </span>

      <span className="relative z-10 mt-auto flex flex-col gap-2 pr-[15px] pb-[15px] pl-[20px]">
        <span className="line-clamp-2 text-[14.5px] leading-[1.3] font-semibold tracking-tight text-white">
          {title}
        </span>
        <span className="h-px w-full bg-white/18" aria-hidden />
        <span className="code-font-family flex items-center justify-between text-[10px] text-sky-100/75 tabular-nums">
          <span>
            {chapterCount}章 / {articleCount}篇
          </span>
          <span>ExPubBook</span>
        </span>
      </span>
    </span>
  )
}

/** 2. 暖白瑞士国际风格精装 */
export function SwissIvoryCover(props: I_LocalBookCoverArtProps) {
  const { title, subtitle, edition, chapterCount, articleCount } = props
  return (
    <span className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#F4EFE6] text-[#171614]">
      <svg
        aria-hidden
        viewBox="0 0 156 206"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <rect width="156" height="206" fill="#F4EFE6" />
        {/* 瑞士极细版面基线网格 */}
        <g stroke="#171614" strokeOpacity="0.08" strokeWidth="0.75">
          <line x1="20" y1="0" x2="20" y2="206" />
          <line x1="62" y1="0" x2="62" y2="206" />
          <line x1="104" y1="0" x2="104" y2="206" />
          <line x1="142" y1="0" x2="142" y2="206" />
          <line x1="0" y1="38" x2="156" y2="38" />
          <line x1="0" y1="126" x2="156" y2="126" />
        </g>
        {/* 朱红太阳圆与黑色结构色块 */}
        <circle cx="104" cy="82" r="34" fill="#D93829" />
        <rect x="20" y="96" width="60" height="20" fill="#171614" />
        <rect x="62" y="54" width="18" height="18" fill="#171614" />
        <line x1="20" y1="38" x2="142" y2="38" stroke="#171614" strokeOpacity="0.65" strokeWidth="1" />
      </svg>

      <span className="relative z-10 flex items-center justify-between pt-[15px] pr-[14px] pl-[20px]">
        <span className="code-font-family text-[9px] font-semibold tracking-widest text-[#171614]/80">
          {edition}
        </span>
        <span className="code-font-family text-[9px] font-medium text-[#D93829]">SWISS</span>
      </span>

      <span className="relative z-10 mt-auto flex flex-col gap-1.5 pr-[14px] pb-[15px] pl-[20px]">
        <span className="text-[10px] font-medium tracking-wide text-[#171614]/60 uppercase">
          {subtitle}
        </span>
        <span className="line-clamp-2 text-[15px] leading-[1.26] font-bold tracking-tight text-[#171614]">
          {title}
        </span>
        <span className="mt-0.5 h-px w-full bg-[#171614]/20" aria-hidden />
        <span className="code-font-family flex items-center justify-between text-[10px] text-[#171614]/65 tabular-nums">
          <span>
            {chapterCount}章 / {articleCount}篇
          </span>
          <span>LOCAL</span>
        </span>
      </span>
    </span>
  )
}

/** 3. 森林墨绿烫金精装 */
export function BotanicalEmeraldCover(props: I_LocalBookCoverArtProps) {
  const { title, subtitle, edition, chapterCount, articleCount } = props
  const prefix = useId().replace(/:/g, '')
  return (
    <span className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#122E24] text-[#F5EFE0]">
      <svg
        aria-hidden
        viewBox="0 0 156 206"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${prefix}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1A4234" />
            <stop offset="100%" stopColor="#0E241C" />
          </linearGradient>
        </defs>
        <rect width="156" height="206" fill={`url(#${prefix}-bg)`} />
        {/* 典雅双细线金框 */}
        <rect
          x="18"
          y="12"
          width="126"
          height="182"
          rx="2"
          fill="none"
          stroke="#D4B475"
          strokeOpacity="0.48"
          strokeWidth="0.9"
        />
        <rect
          x="21.5"
          y="15.5"
          width="119"
          height="175"
          rx="1"
          fill="none"
          stroke="#D4B475"
          strokeOpacity="0.22"
          strokeWidth="0.6"
        />
        {/* 植物叶脉几何徽章 */}
        <g stroke="#D4B475" fill="none" strokeWidth="0.9">
          <circle cx="81" cy="76" r="31" strokeOpacity="0.65" />
          <circle cx="81" cy="76" r="21" strokeOpacity="0.30" />
          <path d="M81 45 C96 58, 96 94, 81 107 C66 94, 66 58, 81 45 Z" strokeOpacity="0.72" />
          <path d="M56 76 C68 65, 94 65, 106 76 C94 87, 68 87, 56 76 Z" strokeOpacity="0.45" />
          <line x1="81" y1="45" x2="81" y2="107" strokeOpacity="0.45" />
        </g>
        <circle cx="81" cy="76" r="3" fill="#D4B475" />
      </svg>

      <span className="relative z-10 flex items-center justify-between pt-[20px] pr-[20px] pl-[26px]">
        <span className="code-font-family text-[8.5px] tracking-widest text-[#D4B475]/85">
          {edition}
        </span>
        <span className="code-font-family text-[8.5px] tracking-wider text-[#D4B475]/70">
          FOLIO
        </span>
      </span>

      <span className="relative z-10 mt-auto flex flex-col items-center gap-1.5 px-[24px] pb-[20px] text-center">
        <span className="text-[9.5px] tracking-widest text-[#D4B475]/80 uppercase">
          {subtitle}
        </span>
        <span className="line-clamp-2 text-[14px] leading-[1.32] font-semibold tracking-wide text-[#FAF5E8]">
          {title}
        </span>
        <span className="mt-0.5 h-px w-10 bg-[#D4B475]/55" aria-hidden />
        <span className="code-font-family text-[9.5px] text-[#E6DEC8]/70 tabular-nums">
          {chapterCount}章 · {articleCount}篇
        </span>
      </span>
    </span>
  )
}

/** 4. 朱红极简画册精装 */
export function VermilionPrintCover(props: I_LocalBookCoverArtProps) {
  const { title, subtitle, edition, chapterCount, articleCount } = props
  const prefix = useId().replace(/:/g, '')
  return (
    <span className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#B6342A] text-[#FFF9F5]">
      <svg
        aria-hidden
        viewBox="0 0 156 206"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${prefix}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C93E33" />
            <stop offset="100%" stopColor="#9B261E" />
          </linearGradient>
        </defs>
        <rect width="156" height="206" fill={`url(#${prefix}-bg)`} />
        {/* 现代主义拱门与垂直体量 */}
        <path
          d="M54 126 V72 A32 32 0 0 1 118 72 V126 Z"
          fill="#FFF4EA"
          fillOpacity="0.94"
        />
        <path
          d="M72 126 V84 A14 14 0 0 1 100 84 V126 Z"
          fill="#1B1918"
          fillOpacity="0.88"
        />
        <rect x="20" y="126" width="122" height="1.2" fill="#FFF4EA" fillOpacity="0.55" />
        <circle cx="38" cy="54" r="9" fill="none" stroke="#FFF4EA" strokeOpacity="0.6" strokeWidth="1.2" />
      </svg>

      <span className="relative z-10 flex items-center justify-between pt-[16px] pr-[15px] pl-[20px]">
        <span className="code-font-family text-[9px] font-medium tracking-wider text-orange-100/85">
          {edition}
        </span>
        <span className="code-font-family text-[9px] text-orange-100/70">ARCH</span>
      </span>

      <span className="relative z-10 mt-auto flex flex-col gap-1.5 pr-[15px] pb-[15px] pl-[20px]">
        <span className="text-[9.5px] font-medium tracking-wider text-orange-100/75 uppercase">
          {subtitle}
        </span>
        <span className="line-clamp-2 text-[14.5px] leading-[1.3] font-semibold tracking-tight text-white">
          {title}
        </span>
        <span className="code-font-family mt-0.5 flex items-center justify-between text-[10px] text-orange-100/75 tabular-nums">
          <span>
            {chapterCount}章 / {articleCount}篇
          </span>
          <span>LOCAL</span>
        </span>
      </span>
    </span>
  )
}

/** 5. 天青蓝工程蓝图精装（呼应 ExPubBook 品牌色盘） */
export function SkyBlueprintCover(props: I_LocalBookCoverArtProps) {
  const { title, subtitle, edition, chapterCount, articleCount } = props
  const prefix = useId().replace(/:/g, '')
  return (
    <span className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#E1F1FD] text-[#0F2E57]">
      <svg
        aria-hidden
        viewBox="0 0 156 206"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${prefix}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ECF6FF" />
            <stop offset="100%" stopColor="#CEE7FC" />
          </linearGradient>
        </defs>
        <rect width="156" height="206" fill={`url(#${prefix}-bg)`} />
        {/* 蓝图等轴测层级线框 */}
        <g stroke="#1565C0" strokeOpacity="0.12" strokeWidth="0.75">
          <line x1="20" y1="42" x2="144" y2="42" />
          <line x1="20" y1="84" x2="144" y2="84" />
          <line x1="20" y1="126" x2="144" y2="126" />
          <line x1="56" y1="0" x2="56" y2="206" />
          <line x1="104" y1="0" x2="104" y2="206" />
        </g>
        {/* 三层叠放等轴测卡片（呼应零 iframe 静态分层架构） */}
        <g transform="translate(82 78)">
          <polygon
            points="0,16 38,0 0,-16 -38,0"
            fill="#1565C0"
            fillOpacity="0.16"
            stroke="#1565C0"
            strokeOpacity="0.55"
            strokeWidth="1"
          />
          <polygon
            points="0,2 38,-14 0,-30 -38,-14"
            fill="#2196F3"
            fillOpacity="0.22"
            stroke="#1565C0"
            strokeOpacity="0.75"
            strokeWidth="1"
          />
          <polygon
            points="0,-12 38,-28 0,-44 -38,-28"
            fill="#FFFFFF"
            fillOpacity="0.88"
            stroke="#1565C0"
            strokeWidth="1.15"
          />
          <circle cx="0" cy="-28" r="3.5" fill="#E5484D" />
        </g>
      </svg>

      <span className="relative z-10 flex items-center justify-between pt-[16px] pr-[15px] pl-[20px]">
        <span className="code-font-family text-[9px] font-semibold tracking-wider text-[#1565C0]">
          {edition}
        </span>
        <span className="inline-block size-2 rounded-full bg-[#E5484D]" aria-hidden />
      </span>

      <span className="relative z-10 mt-auto flex flex-col gap-1.5 pr-[15px] pb-[15px] pl-[20px]">
        <span className="code-font-family text-[9.5px] font-medium text-[#1565C0]/80">
          {subtitle}
        </span>
        <span className="line-clamp-2 text-[14.5px] leading-[1.3] font-bold tracking-tight text-[#0F2E57]">
          {title}
        </span>
        <span className="mt-0.5 h-px w-full bg-[#1565C0]/20" aria-hidden />
        <span className="code-font-family flex items-center justify-between text-[10px] text-[#0F2E57]/68 tabular-nums">
          <span>
            {chapterCount}章 / {articleCount}篇
          </span>
          <span>LOCAL</span>
        </span>
      </span>
    </span>
  )
}

/** 6. 黑曜石鎏金密匣精装（用于本地 EPBK v1 静态加密预览样书） */
export function ObsidianVaultCover(props: I_LocalBookCoverArtProps) {
  const { title, subtitle, edition, chapterCount, articleCount } = props
  const prefix = useId().replace(/:/g, '')
  return (
    <span className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#141926] text-[#F5EFE4]">
      <svg
        aria-hidden
        viewBox="0 0 156 206"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${prefix}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1D2436" />
            <stop offset="55%" stopColor="#141926" />
            <stop offset="100%" stopColor="#0C101A" />
          </linearGradient>
          <radialGradient id={`${prefix}-glow`} cx="54%" cy="38%" r="44%">
            <stop offset="0%" stopColor="#E2B96F" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#E2B96F" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="156" height="206" fill={`url(#${prefix}-bg)`} />
        <rect width="156" height="206" fill={`url(#${prefix}-glow)`} />
        {/* 细密坐标暗网 */}
        <g stroke="#E2B96F" strokeOpacity="0.08" strokeWidth="0.7">
          <line x1="20" y1="40" x2="144" y2="40" />
          <line x1="20" y1="118" x2="144" y2="118" />
          <line x1="82" y1="14" x2="82" y2="132" />
        </g>
        {/* 精密同心密码盘与中央挂锁徽章 */}
        <g transform="translate(82 78)" fill="none" stroke="#E2B96F">
          <circle r="33" strokeOpacity="0.52" strokeWidth="0.95" />
          <circle r="25" strokeOpacity="0.28" strokeWidth="0.75" strokeDasharray="3 3" />
          <circle r="17" strokeOpacity="0.45" strokeWidth="0.85" />
          {/* 刻度短线 */}
          <line x1="0" y1="-37" x2="0" y2="-33" strokeOpacity="0.75" strokeWidth="1.1" />
          <line x1="0" y1="33" x2="0" y2="37" strokeOpacity="0.75" strokeWidth="1.1" />
          <line x1="-37" y1="0" x2="-33" y2="0" strokeOpacity="0.75" strokeWidth="1.1" />
          <line x1="33" y1="0" x2="37" y2="0" strokeOpacity="0.75" strokeWidth="1.1" />
          {/* 挂锁几何主体 */}
          <path
            d="M-5.5 -2 V-6.5 A5.5 5.5 0 0 1 5.5 -6.5 V-2"
            strokeOpacity="0.92"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <rect
            x="-8.5"
            y="-2"
            width="17"
            height="12.5"
            rx="2.4"
            fill="#E2B96F"
            fillOpacity="0.16"
            strokeOpacity="0.92"
            strokeWidth="1.4"
          />
          <circle cx="0" cy="4.2" r="1.6" fill="#E2B96F" stroke="none" />
        </g>
      </svg>

      <span className="relative z-10 flex items-center justify-between pt-[16px] pr-[15px] pl-[20px]">
        <span className="code-font-family text-[9px] font-semibold tracking-wider text-[#E2B96F]/90">
          {edition}
        </span>
        <span className="code-font-family rounded border border-[#E2B96F]/40 bg-[#E2B96F]/12 px-1.5 py-0.5 text-[8px] font-medium tracking-wider text-[#F2D59B]">
          EPBK
        </span>
      </span>

      <span className="relative z-10 mt-auto flex flex-col gap-1.5 pr-[15px] pb-[15px] pl-[20px]">
        <span className="code-font-family text-[9px] font-medium tracking-widest text-[#E2B96F]/78 uppercase">
          {subtitle}
        </span>
        <span className="line-clamp-2 text-[14.5px] leading-[1.3] font-semibold tracking-tight text-[#FAF6EE]">
          {title}
        </span>
        <span className="mt-0.5 h-px w-full bg-[#E2B96F]/25" aria-hidden />
        <span className="code-font-family flex items-center justify-between text-[10px] text-[#E6DCC8]/72 tabular-nums">
          <span>
            {chapterCount}章 / {articleCount}篇
          </span>
          <span>LOCKED</span>
        </span>
      </span>
    </span>
  )
}

/** 7. 酒红火漆档案精装（用于本地全书锁定 scope=book 加密预览样书） */
export function CrimsonSealCover(props: I_LocalBookCoverArtProps) {
  const { title, subtitle, edition, chapterCount, articleCount } = props
  const prefix = useId().replace(/:/g, '')
  return (
    <span className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#2B1218] text-[#FBF4EE]">
      <svg
        aria-hidden
        viewBox="0 0 156 206"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${prefix}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3B1821" />
            <stop offset="55%" stopColor="#2B1218" />
            <stop offset="100%" stopColor="#1B0A0E" />
          </linearGradient>
          <radialGradient id={`${prefix}-seal`} cx="45%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#E05263" />
            <stop offset="100%" stopColor="#991B2E" />
          </radialGradient>
        </defs>
        <rect width="156" height="206" fill={`url(#${prefix}-bg)`} />
        {/* 档案封签双线框 */}
        <rect
          x="19"
          y="12"
          width="124"
          height="182"
          rx="2"
          fill="none"
          stroke="#F3D8C7"
          strokeOpacity="0.28"
          strokeWidth="0.8"
        />
        {/* 横向封带 */}
        <rect x="19" y="69" width="124" height="18" fill="#17080C" fillOpacity="0.58" />
        <line x1="19" y1="69" x2="143" y2="69" stroke="#F3D8C7" strokeOpacity="0.35" strokeWidth="0.7" />
        <line x1="19" y1="87" x2="143" y2="87" stroke="#F3D8C7" strokeOpacity="0.35" strokeWidth="0.7" />
        {/* 中心火漆封章与锁芯 */}
        <g transform="translate(82 78)">
          <circle r="24" fill={`url(#${prefix}-seal)`} stroke="#F3D8C7" strokeOpacity="0.6" strokeWidth="1" />
          <circle r="19" fill="none" stroke="#F3D8C7" strokeOpacity="0.45" strokeWidth="0.7" strokeDasharray="2.5 2.5" />
          <path
            d="M-5 -1.5 V-5.5 A5 5 0 0 1 5 -5.5 V-1.5"
            fill="none"
            stroke="#FFF4EC"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <rect
            x="-7.5"
            y="-1.5"
            width="15"
            height="11"
            rx="2"
            fill="#FFF4EC"
            fillOpacity="0.18"
            stroke="#FFF4EC"
            strokeWidth="1.35"
          />
          <circle cx="0" cy="4" r="1.5" fill="#FFF4EC" />
        </g>
      </svg>

      <span className="relative z-10 flex items-center justify-between pt-[18px] pr-[18px] pl-[24px]">
        <span className="code-font-family text-[8.5px] font-semibold tracking-wider text-[#F3D8C7]/85">
          {edition}
        </span>
        <span className="code-font-family rounded border border-[#F3D8C7]/40 bg-[#E05263]/25 px-1.5 py-0.5 text-[7.5px] font-medium tracking-wider text-[#FFE4D9]">
          SEALED
        </span>
      </span>

      <span className="relative z-10 mt-auto flex flex-col gap-1.5 pr-[18px] pb-[18px] pl-[24px]">
        <span className="code-font-family text-[9px] font-medium tracking-widest text-[#F3D8C7]/75 uppercase">
          {subtitle}
        </span>
        <span className="line-clamp-2 text-[14px] leading-[1.3] font-semibold tracking-tight text-[#FFF8F3]">
          {title}
        </span>
        <span className="mt-0.5 h-px w-full bg-[#F3D8C7]/25" aria-hidden />
        <span className="code-font-family flex items-center justify-between text-[9.5px] text-[#F3D8C7]/72 tabular-nums">
          <span>
            {chapterCount > 0 ? `${chapterCount}章 / ${articleCount}篇` : '目录已加密'}
          </span>
          <span>ALL LOCK</span>
        </span>
      </span>
    </span>
  )
}

/** 8. 石板青银分钥密笺精装（用于本地单篇独立加密 scope=article 样书） */
export function SlateCipherCover(props: I_LocalBookCoverArtProps) {
  const { title, subtitle, edition, chapterCount, articleCount } = props
  const prefix = useId().replace(/:/g, '')
  return (
    <span className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#10212B] text-[#EBF6FA]">
      <svg
        aria-hidden
        viewBox="0 0 156 206"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id={`${prefix}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#16303F" />
            <stop offset="55%" stopColor="#10212B" />
            <stop offset="100%" stopColor="#09141B" />
          </linearGradient>
          <radialGradient id={`${prefix}-glow`} cx="55%" cy="38%" r="46%">
            <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#67E8F9" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="156" height="206" fill={`url(#${prefix}-bg)`} />
        <rect width="156" height="206" fill={`url(#${prefix}-glow)`} />
        {/* 三层错落密笺卡片几何结构（隐喻公开 / 仅锁正文 / 连标题隐身三态单篇） */}
        <g stroke="#7DD3FC" fill="none">
          <rect x="44" y="46" width="52" height="62" rx="3" strokeOpacity="0.22" strokeWidth="0.85" />
          <rect x="56" y="54" width="52" height="62" rx="3" fill="#0F2633" fillOpacity="0.72" strokeOpacity="0.48" strokeWidth="0.95" />
          <rect x="68" y="62" width="52" height="62" rx="3" fill="#133142" fillOpacity="0.88" stroke="#67E8F9" strokeOpacity="0.78" strokeWidth="1.05" />
          {/* 顶部密笺文本线 */}
          <line x1="77" y1="74" x2="110" y2="74" stroke="#A5F3FC" strokeOpacity="0.55" strokeWidth="1.1" />
          <line x1="77" y1="81" x2="101" y2="81" stroke="#A5F3FC" strokeOpacity="0.35" strokeWidth="0.95" />
          {/* 单篇独立钥匙徽章 */}
          <circle cx="94" cy="97" r="6" fill="#67E8F9" fillOpacity="0.16" stroke="#67E8F9" strokeWidth="1.35" />
          <circle cx="94" cy="97" r="1.8" fill="#67E8F9" stroke="none" />
          <path d="M94 103 V113 M94 109 H98.5 M94 112.5 H97.5" stroke="#67E8F9" strokeWidth="1.35" strokeLinecap="round" />
        </g>
      </svg>

      <span className="relative z-10 flex items-center justify-between pt-[16px] pr-[15px] pl-[20px]">
        <span className="code-font-family text-[9px] font-semibold tracking-wider text-cyan-200/90">
          {edition}
        </span>
        <span className="code-font-family rounded border border-cyan-300/40 bg-cyan-300/12 px-1.5 py-0.5 text-[7.5px] font-medium tracking-wider text-cyan-100">
          PER-KEY
        </span>
      </span>

      <span className="relative z-10 mt-auto flex flex-col gap-1.5 pr-[15px] pb-[15px] pl-[20px]">
        <span className="code-font-family text-[9px] font-medium tracking-widest text-cyan-200/75 uppercase">
          {subtitle}
        </span>
        <span className="line-clamp-2 text-[14.5px] leading-[1.3] font-semibold tracking-tight text-[#F0FAFD]">
          {title}
        </span>
        <span className="mt-0.5 h-px w-full bg-cyan-200/22" aria-hidden />
        <span className="code-font-family flex items-center justify-between text-[10px] text-cyan-100/72 tabular-nums">
          <span>
            {chapterCount}章 / {articleCount}篇
          </span>
          <span>KEY GROUP</span>
        </span>
      </span>
    </span>
  )
}

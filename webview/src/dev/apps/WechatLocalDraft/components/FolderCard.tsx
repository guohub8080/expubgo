/** @jsxImportSource react */
/**
 * 档案文件夹卡片（FolderCard）——本地草稿分组的专属视觉形态。
 *
 * 与首页远程微信公众号的竖版硬壳精装书（BookCard 125×155）刻意区隔：
 * - 横向档案夹比例（152×118），无硬壳书脊、无圆头像；
 * - 左上角凸出折耳标签（tab），夹内隐约露出两层错位白纸稿页（暗示装的是一叠静态 HTML 单条草稿）；
 * - 右上角微标「本地」，右下角等宽显示条目数。
 */
import { HardDrive } from 'lucide-react'
import { isNotNil } from 'es-toolkit/predicate'
import { cn } from '@shadcn/lib/utils'
import { resolveFolderInkColor, type I_LocalGroupTheme } from '../store/localGroupStore'

export interface I_FolderCardProps {
  name: string
  description?: string
  theme: I_LocalGroupTheme
  draftCount?: number
  isSelected?: boolean
  onClick?: () => void
  className?: string
}

export function FolderCard({
  name,
  description,
  theme,
  draftCount,
  isSelected = false,
  onClick,
  className,
}: I_FolderCardProps) {
  const ink = resolveFolderInkColor(theme.body[0])
  const isDarkInk = ink !== '#ffffff'
  const mutedInk = isDarkInk ? 'rgba(30, 41, 59, 0.62)' : 'rgba(255, 255, 255, 0.78)'
  const badgeBg = isDarkInk ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.18)'

  return (
    <div
      role={isNotNil(onClick) ? 'button' : void 0}
      tabIndex={isNotNil(onClick) ? 0 : void 0}
      onClick={onClick}
      onKeyDown={
        isNotNil(onClick)
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onClick()
              }
            }
          : void 0
      }
      className={cn(
        'group relative select-none transition-transform duration-200',
        isNotNil(onClick) && 'cursor-pointer hover:-translate-y-0.5',
        className,
      )}
      style={{ width: 156, height: 122 }}
    >
      {/* 1. 文件夹背板 + 左上折耳标签 */}
      <div
        className="absolute left-0 top-0 h-[26px] w-[66px] rounded-t-[8px] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
        style={{ backgroundColor: theme.tab }}
      />
      <div
        className="absolute inset-x-0 bottom-0 top-[14px] rounded-[10px] rounded-tl-none"
        style={{
          backgroundColor: theme.tab,
          boxShadow: isSelected
            ? `0 0 0 2.5px var(--color-primary, #2563eb), 0 8px 18px -6px rgba(15, 23, 42, 0.22)`
            : '0 6px 14px -6px rgba(15, 23, 42, 0.18)',
        }}
      />

      {/* 2. 夹内半露的两张白纸稿页（暗示单条静态 HTML 稿页） */}
      <div
        className="absolute left-[14px] right-[14px] top-[9px] h-[24px] rounded-t-[5px] border border-slate-200/90 bg-white/85 transition-transform duration-200 group-hover:-translate-y-[2px]"
        style={{ transform: 'rotate(-1.2deg)' }}
      />
      <div
        className="absolute left-[10px] right-[10px] top-[13px] h-[26px] rounded-t-[5px] border border-slate-200 bg-white px-2.5 pt-1.5 shadow-[0_-1px_3px_rgba(15,23,42,0.04)] transition-transform duration-200 group-hover:-translate-y-[3px]"
      >
        <div className="h-[2.5px] w-1/2 rounded-full bg-slate-200/90" />
        <div className="mt-1 h-[2px] w-3/4 rounded-full bg-slate-100" />
      </div>

      {/* 3. 文件夹前盖板（纸张折页质感） */}
      <div
        className="absolute inset-x-0 bottom-0 top-[26px] flex flex-col justify-between overflow-hidden rounded-[10px] p-3"
        style={{
          background: `linear-gradient(165deg, ${theme.body[0]} 0%, ${theme.body[1]} 100%)`,
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.55), inset 0 -1px 0 rgba(15, 23, 42, 0.08)',
        }}
      >
        {/* 顶行：色条点缀 + 右上「本地」微标 */}
        <div className="flex items-center justify-between gap-2">
          <span
            className="h-1.5 w-6 rounded-full opacity-75"
            style={{ backgroundColor: theme.accent }}
          />
          <span
            className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9.5px] font-medium leading-none"
            style={{ backgroundColor: badgeBg, color: mutedInk }}
          >
            <HardDrive className="size-2.5" />
            本地
          </span>
        </div>

        {/* 中下部：分组名称 + 描述 + 条目数 */}
        <div className="min-w-0">
          <p
            className="m-0 truncate text-[13.5px] font-semibold leading-snug"
            style={{ color: ink }}
            title={name}
          >
            {name}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span
              className="truncate text-[10.5px] leading-tight"
              style={{ color: mutedInk }}
              title={description}
            >
              {isNotNil(description) && description.trim() !== '' ? description : '本地微信草稿分组'}
            </span>
            {isNotNil(draftCount) && (
              <span
                className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium leading-none tabular-nums"
                style={{
                  backgroundColor: badgeBg,
                  color: ink,
                  fontFamily: 'var(--expub-code-font-family)',
                }}
              >
                {draftCount} 篇
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default FolderCard

/** @jsxImportSource react */
/**
 * 首页「未连接内容源」常态小卡片 —— 网络源连接失败的柔性提示
 *
 * 启动恢复/重连失败不再 toast 打扰，改为常驻悬停小卡片：悬停展开失败源清单
 * （地址 + 一句原因），点击胶囊引导到设置页「网页连接」分区（#network-sources
 * 锚点滚动）。仅本会话确实拉取失败（status === 'error'）的已存源计入；
 * 移动端无 hover，点按直接进设置。
 */
import React, { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { useAtomValue } from 'jotai'
import { motion } from 'motion/react'
import { ChevronRight, WifiOff } from 'lucide-react'
import { networkSourceStatusAtom, useNetworkSources } from '@dev/articles/networkSources'
import routerPaths from '@dev/router/paths'

const NetworkStatusCard: React.FC = () => {
  const sources = useNetworkSources()
  const statuses = useAtomValue(networkSourceStatusAtom)
  const navigate = useNavigate()

  const failures = useMemo(
    () => sources.filter((s) => statuses[s.url]?.state === 'error'),
    [sources, statuses],
  )
  if (failures.length === 0) return null

  return (
    <motion.div
      initial={{ y: 16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      className="group fixed z-50 right-[calc(env(safe-area-inset-right)+1rem)] bottom-[calc(env(safe-area-inset-bottom)+1rem)]"
    >
      {/* 悬停展开：失败源清单（桌面 hover / 键盘 focus-within） */}
      <div className="pointer-events-none absolute bottom-full right-0 mb-2 hidden w-72 rounded-xl border border-amber-500/25 bg-card/95 p-3 shadow-xl backdrop-blur group-hover:block group-focus-within:block">
        <p className="mb-2 text-xs font-medium text-amber-600 dark:text-amber-400">未连接的内容源</p>
        <ul className="space-y-2">
          {failures.map((f) => (
            <li key={f.url} className="min-w-0">
              <p
                className="truncate text-xs text-foreground"
                style={{ fontFamily: 'var(--expub-code-font-family)' }}
                title={f.url}
              >
                {f.url}
              </p>
              <p
                className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground"
                title={statuses[f.url]?.message}
              >
                {statuses[f.url]?.message}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-2 border-t border-border/70 pt-2 text-[11px] text-muted-foreground">点击卡片前往设置处理</p>
      </div>

      {/* 常态胶囊：未连接数 + 引导进设置 */}
      <button
        type="button"
        onClick={() => navigate(`/${routerPaths.settings}#network-sources`)}
        className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-700 shadow-lg backdrop-blur transition-colors hover:bg-amber-500/20 dark:text-amber-400"
        title="前往设置 · 网页连接"
      >
        <WifiOff className="size-3.5" />
        <span>{failures.length} 个内容源未连接</span>
        <ChevronRight className="size-3.5 opacity-60" />
      </button>
    </motion.div>
  )
}

export default NetworkStatusCard

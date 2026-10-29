/** @jsxImportSource react */
/**
 * 首页「未连接内容源」胶囊 —— 网络源连接失败的柔性提示
 *
 * 启动恢复/重连失败不再 toast 打扰，改为嵌在「推文发布者」标签旁的常态胶囊：
 * 悬停（title）可见失败源地址与原因，点击引导到设置页「网页连接」分区
 * （#network-sources 锚点滚动）。仅本会话确实拉取失败（status === 'error'）
 * 的已存源计入；失败源没有 manifest，不会出书本卡片，胶囊是唯一痕迹。
 */
import React, { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { useAtomValue } from 'jotai'
import { WifiOff } from 'lucide-react'
import { defaultTo } from 'es-toolkit/compat'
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

  const hoverDetail = failures
    .map((f) => `${f.url}\n${defaultTo(statuses[f.url]?.message, '')}`)
    .join('\n\n')

  return (
    <button
      type="button"
      onClick={() => navigate(`/${routerPaths.settings}#network-sources`)}
      className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-400 transition-colors hover:bg-amber-500/20 cursor-pointer"
      title={`${hoverDetail}\n\n点击前往设置处理`}
    >
      <WifiOff className="size-3.5" strokeWidth={2} />
      <span className="text-xs font-medium">{failures.length} 个内容源未连接</span>
    </button>
  )
}

export default NetworkStatusCard

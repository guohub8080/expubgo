/** @jsxImportSource react */
/**
 * 微信封面制作 —— 三 tab 骨架
 * 封面两档（2.35:1、1:1）/ 导出。当前各面板均为占位，功能逐步实装。
 * 两档不另起叫法：tab 上直接写比例。
 * 页面无独立 head：导航栏已有本页标识，规格提示在各占位面板内。
 */
import { useState } from 'react'
import { Image as ImageIcon, Square, Download } from 'lucide-react'
import { Tabs, TabsContent } from '@shadcn/components/ui/tabs'
import { CoverTabsBar } from './components/CoverTabsBar'
import MainCoverPanel from './components/MainCoverPanel'
import SecondaryCoverPanel from './components/SecondaryCoverPanel'
import ExportPanel from './components/ExportPanel'

const COVER_TABS = [
  { value: 'main', label: '2.35:1', icon: <ImageIcon className="w-4 h-4" /> },
  { value: 'secondary', label: '1:1', icon: <Square className="w-4 h-4" /> },
  { value: 'export', label: '导出', icon: <Download className="w-4 h-4" /> },
]

const WechatCoverMaker = () => {
  const [tab, setTab] = useState('main')

  return (
    <section className="w-full px-4 pb-4">
      <div className="w-full max-w-[900px] mx-auto flex flex-col gap-4">
        <Tabs value={tab} onValueChange={setTab}>
          <CoverTabsBar value={tab} onValueChange={setTab} tabs={COVER_TABS} />
          <TabsContent value="main">
            <MainCoverPanel />
          </TabsContent>
          <TabsContent value="secondary">
            <SecondaryCoverPanel />
          </TabsContent>
          <TabsContent value="export">
            <ExportPanel />
          </TabsContent>
        </Tabs>
      </div>
    </section>
  )
}

export default WechatCoverMaker

/** @jsxImportSource react */
/**
 * 微信封面制作 —— 三 tab 骨架
 * 主图（2.35:1）/ 次图（1:1）/ 导出。当前各面板均为占位，功能逐步实装。
 * 页面无独立 head：导航栏已有本页标识，规格提示在各占位面板内。
 */
import { Image as ImageIcon, Square, Download } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import MainCoverPanel from './components/MainCoverPanel'
import SecondaryCoverPanel from './components/SecondaryCoverPanel'
import ExportPanel from './components/ExportPanel'

const WechatCoverMaker = () => {
  return (
    <section className="w-full px-4 pb-4">
      <div className="w-full max-w-[900px] mx-auto flex flex-col gap-4">
        <Tabs defaultValue="main">
          <div className="flex justify-center">
            <TabsList variant="underline" className="gap-6">
              <TabsTrigger variant="underline" value="main" className="gap-1.5">
                <ImageIcon className="w-4 h-4" />
                主图
              </TabsTrigger>
              <TabsTrigger variant="underline" value="secondary" className="gap-1.5">
                <Square className="w-4 h-4" />
                次图
              </TabsTrigger>
              <TabsTrigger variant="underline" value="export" className="gap-1.5">
                <Download className="w-4 h-4" />
                导出
              </TabsTrigger>
            </TabsList>
          </div>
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

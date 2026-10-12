/** @jsxImportSource react */
/**
 * 微信封面制作 —— 三 tab 骨架
 * 主图（2.35:1）/ 次图（1:1）/ 导出。当前各面板均为占位，功能逐步实装。
 */
import { Image as ImageIcon, Square, Download } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs'
import WechatCoverIcon from './icon'
import MainCoverPanel from './components/MainCoverPanel'
import SecondaryCoverPanel from './components/SecondaryCoverPanel'
import ExportPanel from './components/ExportPanel'

const WechatCoverMaker = () => {
  return (
    <section className="w-full px-4 pb-4">
      <div className="w-full max-w-[1200px] mx-auto flex flex-col gap-4">
        <header className="flex items-center gap-3">
          <WechatCoverIcon className="w-8 h-8 shrink-0" />
          <div>
            <h1 className="text-lg font-bold text-foreground">微信封面制作</h1>
            <p className="text-xs text-muted-foreground">主图 2.35:1 · 次图 1:1 · 一键导出</p>
          </div>
        </header>

        <Tabs defaultValue="main">
          <TabsList className="grid w-full grid-cols-3 h-9 bg-muted">
            <TabsTrigger value="main" className="gap-1.5">
              <ImageIcon className="w-4 h-4" />
              主图
            </TabsTrigger>
            <TabsTrigger value="secondary" className="gap-1.5">
              <Square className="w-4 h-4" />
              次图
            </TabsTrigger>
            <TabsTrigger value="export" className="gap-1.5">
              <Download className="w-4 h-4" />
              导出
            </TabsTrigger>
          </TabsList>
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

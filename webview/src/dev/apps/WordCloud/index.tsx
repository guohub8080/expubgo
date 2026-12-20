import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@shadcn/components/ui/card'
import { WordCloudIcon } from './icon'

const PLANNED_FEATURES = [
  {
    title: '分词与词频权重',
    description: '支持正文粘贴自动分词、自定义词表导入、权重调节与停用词过滤',
  },
  {
    title: '形状轮廓蒙版',
    description: '内置常见几何/图标轮廓并支持上传自定义 PNG / SVG 蒙版排布',
  },
  {
    title: '字体与配色方案',
    description: '直接联动 guohub-fonts CDN 字体库与多套主题色盘、角度与密度控制',
  },
  {
    title: '高清矢量导出',
    description: '支持透明背景高分 PNG 与矢量 SVG 导出，适配公众号与 ExPubBook 配图',
  },
] as const

export default function WordCloud() {
  return (
    <div className="w-full px-4 pb-8 pt-2">
      <div className="w-full max-w-[960px] mx-auto space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <WordCloudIcon className="w-9 h-9" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CardTitle className="text-xl">词云工具</CardTitle>
                <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                  筹备中
                </span>
              </div>
              <CardDescription>
                可视化词云设计与生成工作台，支持形状蒙版、词频权重、CDN 字体与高清导出
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PLANNED_FEATURES.map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg border border-border/70 bg-muted/30 p-4 space-y-1"
                >
                  <div className="text-sm font-medium text-foreground">{item.title}</div>
                  <p className="text-xs text-muted-foreground leading-relaxed m-0">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Check, Copy, RotateCcw } from 'lucide-react'
import faviconSvg from '@assets/svgs/logoSvg/favicon.svg'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import {
  InspectorPanel,
  InspectorRow,
  InspectorSection,
} from '@shadcn/components/ui/inspector-panel.tsx'
import { PageContainer, PageHeader } from '@shadcn/components/ui/page-shell.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { defaultTransform, useRotate3DStore } from './store/useRotate3DStore'

function buildCSSTransform(t: typeof defaultTransform): string {
  const parts: string[] = []
  if (t.perspective !== 0) parts.push(`perspective(${t.perspective}px)`)
  if (t.translateX !== 0 || t.translateY !== 0 || t.translateZ !== 0) {
    parts.push(`translate3d(${t.translateX}px, ${t.translateY}px, ${t.translateZ}px)`)
  }
  if (t.rotateX !== 0) parts.push(`rotateX(${t.rotateX}deg)`)
  if (t.rotateY !== 0) parts.push(`rotateY(${t.rotateY}deg)`)
  if (t.rotateZ !== 0) parts.push(`rotateZ(${t.rotateZ}deg)`)
  if (t.scaleX !== 1 || t.scaleY !== 1 || t.scaleZ !== 1) {
    parts.push(`scale3d(${t.scaleX}, ${t.scaleY}, ${t.scaleZ})`)
  }
  if (t.skewX !== 0) parts.push(`skewX(${t.skewX}deg)`)
  if (t.skewY !== 0) parts.push(`skewY(${t.skewY}deg)`)
  return parts.length > 0 ? parts.join(' ') : 'none'
}

const presets = [
  { label: '等轴测视图', desc: 'rotateX -35° · rotateY -45°', values: { rotateX: -35, rotateY: -45, perspective: 800 } },
  { label: '翻转卡片', desc: 'rotateY 180° · perspective 1000', values: { rotateY: 180, perspective: 1000 } },
  { label: '倾斜展开', desc: 'rotateY -25° · translateX 10px', values: { rotateY: -25, perspective: 700, translateX: 10 } },
  { label: '俯视投影', desc: 'rotateX -60° · perspective 600', values: { rotateX: -60, perspective: 600 } },
  { label: '垂直侧翻', desc: 'rotateX 90° · perspective 800', values: { rotateX: 90, perspective: 800 } },
]

const origins = [
  ['0% 0%', '50% 0%', '100% 0%'],
  ['0% 50%', '50% 50%', '100% 50%'],
  ['0% 100%', '50% 100%', '100% 100%'],
]

export default function Rotate3D() {
  const { transform, update, reset } = useRotate3DStore()
  const [isCopied, setIsCopied] = useState(false)

  const cssTransform = buildCSSTransform(transform)
  const cssCode = `transform: ${cssTransform};${
    transform.transformOrigin !== '50% 50%' ? `\ntransform-origin: ${transform.transformOrigin};` : ''
  }`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cssCode)
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <PageContainer width="wide" className="max-w-[1240px] gap-4 pt-4 pb-8">
      <PageHeader
        title="CSS 3D 变换工作台"
        description="实时调节三维旋转、透视距离、空间位移、缩放倾斜与变换原点"
        actions={
          <Button variant="outline" size="sm" onClick={reset}>
            <RotateCcw className="size-3.5" />
            恢复默认
          </Button>
        }
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        {/* 左侧：空间预览与代码 */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>空间透视预览</CardTitle>
              <CardAction>
                <Badge variant="outline" className="font-mono">
                  {transform.perspective}px
                </Badge>
              </CardAction>
            </CardHeader>

            <CardContent className="space-y-3.5">
              <div
                className="flex h-[360px] items-center justify-center rounded-xl border border-border/80 bg-muted/35"
                style={{ perspective: `${transform.perspective}px` }}
              >
                <div
                  className="size-[132px] rounded-2xl border border-border bg-card p-3 shadow-lg/12"
                  style={{
                    transform: `rotateX(${transform.rotateX}deg) rotateY(${transform.rotateY}deg) rotateZ(${transform.rotateZ}deg) translate3d(${transform.translateX}px, ${transform.translateY}px, ${transform.translateZ}px) scale3d(${transform.scaleX}, ${transform.scaleY}, ${transform.scaleZ}) skewX(${transform.skewX}deg) skewY(${transform.skewY}deg)`,
                    transformOrigin: transform.transformOrigin,
                  }}
                >
                  <img src={faviconSvg} alt="" className="h-full w-full" />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">CSS 输出代码</span>
                  <Button size="xs" variant="outline" onClick={() => void handleCopy()}>
                    {isCopied ? (
                      <>
                        <Check className="size-3 text-success-foreground" />
                        已复制
                      </>
                    ) : (
                      <>
                        <Copy className="size-3" />
                        复制代码
                      </>
                    )}
                  </Button>
                </div>
                <pre className="whitespace-pre-wrap break-all rounded-lg border border-input bg-control px-3 py-2.5 font-mono text-xs leading-relaxed text-foreground">
                  {cssCode}
                </pre>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 中间：高密度变换参数检查器 */}
        <div className="lg:col-span-4">
          <InspectorPanel size="xs">
            <InspectorSection title="三维旋转与透视">
              <InspectorRow label="rotateX" valueText={`${transform.rotateX}°`}>
                <Slider
                  min={-180}
                  max={180}
                  step={1}
                  value={[transform.rotateX]}
                  onValueChange={([v]) => update({ rotateX: v })}
                />
              </InspectorRow>
              <InspectorRow label="rotateY" valueText={`${transform.rotateY}°`}>
                <Slider
                  min={-180}
                  max={180}
                  step={1}
                  value={[transform.rotateY]}
                  onValueChange={([v]) => update({ rotateY: v })}
                />
              </InspectorRow>
              <InspectorRow label="rotateZ" valueText={`${transform.rotateZ}°`}>
                <Slider
                  min={-180}
                  max={180}
                  step={1}
                  value={[transform.rotateZ]}
                  onValueChange={([v]) => update({ rotateZ: v })}
                />
              </InspectorRow>
              <InspectorRow label="perspective" valueText={`${transform.perspective}px`}>
                <Slider
                  min={100}
                  max={2000}
                  step={10}
                  value={[transform.perspective]}
                  onValueChange={([v]) => update({ perspective: v })}
                />
              </InspectorRow>
            </InspectorSection>

            <InspectorSection title="三维空间位移">
              <InspectorRow label="translateX" valueText={`${transform.translateX}px`}>
                <Slider
                  min={-200}
                  max={200}
                  step={1}
                  value={[transform.translateX]}
                  onValueChange={([v]) => update({ translateX: v })}
                />
              </InspectorRow>
              <InspectorRow label="translateY" valueText={`${transform.translateY}px`}>
                <Slider
                  min={-200}
                  max={200}
                  step={1}
                  value={[transform.translateY]}
                  onValueChange={([v]) => update({ translateY: v })}
                />
              </InspectorRow>
              <InspectorRow label="translateZ" valueText={`${transform.translateZ}px`}>
                <Slider
                  min={-200}
                  max={200}
                  step={1}
                  value={[transform.translateZ]}
                  onValueChange={([v]) => update({ translateZ: v })}
                />
              </InspectorRow>
            </InspectorSection>

            <InspectorSection title="缩放与平面倾斜">
              <InspectorRow label="scaleX" valueText={`${transform.scaleX.toFixed(1)}×`}>
                <Slider
                  min={0}
                  max={3}
                  step={0.1}
                  value={[transform.scaleX]}
                  onValueChange={([v]) => update({ scaleX: v })}
                />
              </InspectorRow>
              <InspectorRow label="scaleY" valueText={`${transform.scaleY.toFixed(1)}×`}>
                <Slider
                  min={0}
                  max={3}
                  step={0.1}
                  value={[transform.scaleY]}
                  onValueChange={([v]) => update({ scaleY: v })}
                />
              </InspectorRow>
              <InspectorRow label="skewX" valueText={`${transform.skewX}°`}>
                <Slider
                  min={-90}
                  max={90}
                  step={1}
                  value={[transform.skewX]}
                  onValueChange={([v]) => update({ skewX: v })}
                />
              </InspectorRow>
              <InspectorRow label="skewY" valueText={`${transform.skewY}°`}>
                <Slider
                  min={-90}
                  max={90}
                  step={1}
                  value={[transform.skewY]}
                  onValueChange={([v]) => update({ skewY: v })}
                />
              </InspectorRow>
            </InspectorSection>
          </InspectorPanel>
        </div>

        {/* 右侧：视角预设与九宫格变换原点 */}
        <div className="lg:col-span-3">
          <InspectorPanel size="xs">
            <InspectorSection title="常用视角预设">
              <div className="flex flex-col gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => update(p.values)}
                    className="flex w-full cursor-pointer flex-col gap-0.5 rounded-lg border border-input bg-control px-2.5 py-2 text-left transition-colors hover:border-ring/50 hover:bg-accent/60"
                  >
                    <span className="text-xs font-medium text-foreground">{p.label}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">{p.desc}</span>
                  </button>
                ))}
              </div>
            </InspectorSection>

            <InspectorSection
              title="变换原点 (Origin)"
              actions={
                <Badge variant="outline" size="sm" className="font-mono">
                  {transform.transformOrigin}
                </Badge>
              }
            >
              <div className="grid w-fit grid-cols-3 gap-1.5 rounded-lg border border-border bg-muted/40 p-2">
                {origins.flat().map((v) => {
                  const isActive = transform.transformOrigin === v
                  return (
                    <button
                      key={v}
                      type="button"
                      title={v}
                      aria-label={`变换原点 ${v}`}
                      aria-pressed={isActive}
                      onClick={() => update({ transformOrigin: v })}
                      className={cn(
                        'flex size-7 cursor-pointer items-center justify-center rounded-md border transition-colors',
                        isActive
                          ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                          : 'border-input bg-control hover:bg-accent',
                      )}
                    >
                      <span
                        className={cn(
                          'size-1.5 rounded-full',
                          isActive ? 'bg-primary-foreground' : 'bg-muted-foreground/60',
                        )}
                      />
                    </button>
                  )
                })}
              </div>
            </InspectorSection>
          </InspectorPanel>
        </div>
      </div>
    </PageContainer>
  )
}

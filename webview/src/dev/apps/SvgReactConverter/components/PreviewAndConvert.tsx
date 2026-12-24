import React, { useRef } from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { ArrowRight, Play, RefreshCw } from 'lucide-react'
import { Badge } from '@shadcn/components/ui/badge.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { InspectorPanel, InspectorSection } from '@shadcn/components/ui/inspector-panel.tsx'
import { useSvgConversion } from '../hooks/useSvgConversion'
import { convertingAtom, reactOutputAtom, svgInputAtom } from '../store/useConverterStore'

interface PreviewAndConvertProps {
  onConversionComplete?: () => void
}

const PreviewAndConvert: React.FC<PreviewAndConvertProps> = ({ onConversionComplete }) => {
  const svgInput = useAtomValue(svgInputAtom)
  const isConverting = useAtomValue(convertingAtom)
  const setReactOutput = useSetAtom(reactOutputAtom)
  const setConverting = useSetAtom(convertingAtom)

  const previewRef = useRef<HTMLDivElement>(null)
  const { convertSvgToReact } = useSvgConversion(svgInput)

  const handleManualConvert = async () => {
    if (!svgInput.trim()) return

    setConverting(true)
    try {
      const result = await convertSvgToReact()
      if (result) {
        setReactOutput(result)
      }
      if (onConversionComplete) {
        onConversionComplete()
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误'
      setReactOutput(`// 转换错误: ${errorMessage}`)
    } finally {
      setConverting(false)
    }
  }

  return (
    <InspectorPanel size="xs" className="shrink-0">
      <InspectorSection
        title="图形实时预览"
        actions={
          <div className="flex items-center gap-1">
            <Badge variant="outline" size="sm" className="font-mono">
              SVG
            </Badge>
            <ArrowRight className="size-3 text-muted-foreground" />
            <Badge variant="info" size="sm" className="font-mono">
              JSX
            </Badge>
          </div>
        }
      >
        <div className="flex h-[142px] w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-control p-2.5">
          {svgInput.trim() ? (
            <div
              ref={previewRef}
              className="flex h-full w-full items-center justify-center [&>svg]:h-auto [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:max-w-full"
              dangerouslySetInnerHTML={{ __html: svgInput }}
            />
          ) : (
            <span className="text-xs text-muted-foreground">输入 SVG 源码以预览图形</span>
          )}
        </div>

        <Button
          onClick={() => void handleManualConvert()}
          disabled={!svgInput.trim() || isConverting}
          size="xs"
          className="w-full"
        >
          {isConverting ? (
            <>
              <RefreshCw className="size-3.5 animate-spin" />
              正在转换…
            </>
          ) : (
            <>
              <Play className="size-3.5" />
              重新转换
            </>
          )}
        </Button>
      </InspectorSection>
    </InspectorPanel>
  )
}

export default PreviewAndConvert

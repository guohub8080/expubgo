import React from 'react'
import { PageContainer } from '@shadcn/components/ui/page-shell.tsx'
import { SegmentedControl, SegmentedControlItem } from '@shadcn/components/ui/segmented-control.tsx'
import { GoogleColor } from './components/GoogleColor.tsx'
import { IroLayoutExamples } from './components/IroLayoutExamples.tsx'
import { TailwindColor } from './components/TailwindColor.tsx'
import { useColorState } from './state/useColorState.ts'

const Color: React.FC = () => {
  const [activeTab, setActiveTab] = React.useState<'iro' | 'google' | 'tailwind'>('iro')
  const [isEnableAlpha, setIsEnableAlpha] = React.useState(false)
  const [alpha, setAlpha] = React.useState(1)
  const {
    hex,
    setHex,
    handlePickWithEyedropper,
    universalInput,
    setUniversalInput,
    recognizeUniversalInput,
  } = useColorState({
    externalAlpha: alpha,
    isEnableAlpha,
    onExternalAlphaChange: setAlpha,
    onEnableAlphaChange: setIsEnableAlpha,
  })

  return (
    <PageContainer width="wide" className="gap-4 pt-3 pb-8">
      <div className="flex justify-center">
        <SegmentedControl size="default" aria-label="色彩面板切换">
          <SegmentedControlItem
            active={activeTab === 'iro'}
            onClick={() => setActiveTab('iro')}
          >
            <span
              className="inline-block size-3 shrink-0 rounded-[3px] bg-gradient-to-br from-rose-500 to-blue-500"
              aria-hidden
            />
            <span>颜色信息</span>
          </SegmentedControlItem>
          <SegmentedControlItem
            active={activeTab === 'google'}
            onClick={() => setActiveTab('google')}
          >
            <span
              className="inline-block size-3 shrink-0 rounded-[3px] bg-gradient-to-br from-red-500 via-amber-400 to-emerald-500"
              aria-hidden
            />
            <span>Google 色板</span>
          </SegmentedControlItem>
          <SegmentedControlItem
            active={activeTab === 'tailwind'}
            onClick={() => setActiveTab('tailwind')}
          >
            <span
              className="inline-block size-3 shrink-0 rounded-[3px] bg-gradient-to-br from-sky-400 via-teal-500 to-emerald-600"
              aria-hidden
            />
            <span>Tailwind 色板</span>
          </SegmentedControlItem>
        </SegmentedControl>
      </div>

      {activeTab === 'google' && <GoogleColor onColorChange={setHex} />}

      {activeTab === 'tailwind' && <TailwindColor onColorChange={setHex} />}

      {activeTab === 'iro' && (
        <IroLayoutExamples
          hex={hex}
          onColorChange={setHex}
          isEnableAlpha={isEnableAlpha}
          onEnableAlphaChange={setIsEnableAlpha}
          alpha={alpha}
          onAlphaChange={setAlpha}
          handlePickWithEyedropper={handlePickWithEyedropper}
          recognizeUniversalInput={recognizeUniversalInput}
          universalInput={universalInput}
          setUniversalInput={setUniversalInput}
        />
      )}
    </PageContainer>
  )
}

export default Color

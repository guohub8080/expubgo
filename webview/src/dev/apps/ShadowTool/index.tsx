import React, { useState } from 'react'
import { PageContainer } from '@shadcn/components/ui/page-shell.tsx'
import ShadowControls from './components/ShadowControls'
import ShadowPresets from './components/ShadowPresets'
import ShadowPreview from './components/ShadowPreview'
import type { ColorFormat } from './utils/shadowUtils'

const ShadowTool: React.FC = () => {
  const [colorFormat, setColorFormat] = useState<ColorFormat>('hex')

  return (
    <PageContainer width="wide" className="max-w-[1240px] gap-4 pt-3 pb-8">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <ShadowPresets />
        </div>

        <div className="lg:col-span-5">
          <ShadowPreview colorFormat={colorFormat} />
        </div>

        <div className="lg:col-span-4">
          <ShadowControls colorFormat={colorFormat} onColorFormatChange={setColorFormat} />
        </div>
      </div>
    </PageContainer>
  )
}

export default ShadowTool

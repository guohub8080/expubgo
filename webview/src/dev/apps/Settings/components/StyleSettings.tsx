import React, { useState } from 'react'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shadcn/components/ui/select.tsx'
import { SettingRow, SettingSection } from '@shadcn/components/ui/setting-section.tsx'
import { Slider } from '@shadcn/components/ui/slider.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'

/**
 * 风格设置组件（使用统一 SettingSection + SettingRow 与 Base UI 原语控件）
 */
const StyleSettings: React.FC = () => {
  const [isDarkMode, setIsDarkMode] = useState(false)
  const [colorTheme, setColorTheme] = useState('default')
  const [borderRadius, setBorderRadius] = useState(8)
  const [spacing, setSpacing] = useState('normal')
  const [isEnableAnimations, setIsEnableAnimations] = useState(true)
  const [isReduceMotion, setIsReduceMotion] = useState(false)

  return (
    <SettingSection
      title="界面风格"
      description="配置主题模式、圆角与间距密度"
      onReset={() => {
        setIsDarkMode(false)
        setColorTheme('default')
        setBorderRadius(8)
        setSpacing('normal')
        setIsEnableAnimations(true)
        setIsReduceMotion(false)
      }}
    >
      <SettingRow label="深色模式" description="切换界面的明暗基础色板">
        <Switch checked={isDarkMode} onCheckedChange={setIsDarkMode} />
      </SettingRow>

      <SettingRow label="颜色主题" description="选择主强调色体系">
        <Select value={colorTheme} onValueChange={setColorTheme}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="选择颜色主题" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="default">默认主题</SelectItem>
            <SelectItem value="blue">蓝色主题</SelectItem>
            <SelectItem value="green">绿色主题</SelectItem>
            <SelectItem value="purple">紫色主题</SelectItem>
            <SelectItem value="orange">琥珀主题</SelectItem>
            <SelectItem value="gray">中性灰主题</SelectItem>
          </SelectContent>
        </Select>
      </SettingRow>

      <SettingRow label="圆角大小" description={`当前圆角 ${borderRadius}px`}>
        <div className="w-44">
          <Slider
            min={0}
            max={24}
            step={2}
            value={[borderRadius]}
            onValueChange={(vals) => setBorderRadius(vals[0])}
          />
        </div>
      </SettingRow>

      <SettingRow label="间距密度" description="控制控件与列表行的排布密度">
        <Select value={spacing} onValueChange={setSpacing}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="选择间距密度" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="compact">紧凑</SelectItem>
            <SelectItem value="normal">标准</SelectItem>
            <SelectItem value="relaxed">宽松</SelectItem>
          </SelectContent>
        </Select>
      </SettingRow>

      <SettingRow label="启用过渡动画" description="控制弹层与状态切换的微动效">
        <Switch checked={isEnableAnimations} onCheckedChange={setIsEnableAnimations} />
      </SettingRow>

      <SettingRow label="减少动态效果" description="遵循无障碍减弱动态偏好">
        <Switch checked={isReduceMotion} onCheckedChange={setIsReduceMotion} />
      </SettingRow>

      <SettingRow label="操作" layout="inline">
        <div className="flex items-center gap-2">
          <Button size="sm">应用设置</Button>
          <Button size="sm" variant="outline">
            导出配置
          </Button>
        </div>
      </SettingRow>
    </SettingSection>
  )
}

export default StyleSettings

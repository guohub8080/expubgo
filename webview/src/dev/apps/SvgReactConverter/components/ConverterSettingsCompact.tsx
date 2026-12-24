import React from 'react'
import { useAtomValue, useSetAtom } from 'jotai'
import { HelpCircle, X } from 'lucide-react'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@shadcn/components/ui/input-group.tsx'
import {
  InspectorPanel,
  InspectorRow,
  InspectorSection,
} from '@shadcn/components/ui/inspector-panel.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '@shadcn/components/ui/popover.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { Tabs, TabsList, TabsTrigger } from '@shadcn/components/ui/tabs.tsx'
import { settingsAtom, updateSettingsAtom } from '../store/useConverterStore'

interface ConverterSettingsCompactProps {
  isCompact?: boolean
}

const HelpTip: React.FC<{ content: React.ReactNode }> = ({ content }) => (
  <Popover>
    <PopoverTrigger asChild>
      <button
        type="button"
        aria-label="查看说明"
        className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <HelpCircle className="size-3.5" />
      </button>
    </PopoverTrigger>
    <PopoverContent className="max-w-xs text-xs" side="bottom" align="end" sideOffset={6}>
      {content}
    </PopoverContent>
  </Popover>
)

const ConverterSettingsCompact: React.FC<ConverterSettingsCompactProps> = () => {
  const settings = useAtomValue(settingsAtom)
  const updateSettings = useSetAtom(updateSettingsAtom)
  const isHasName = settings.componentName.trim().length > 0

  return (
    <InspectorPanel size="xs">
      <InspectorSection title="组件命名与输出语法">
        <InspectorRow
          label="组件名称"
          valueText={isHasName ? void 0 : '匿名导出'}
          layout="stack"
        >
          <InputGroup>
            <InputGroupInput
              id="componentName"
              type="text"
              value={settings.componentName}
              onChange={(e) => updateSettings({ componentName: e.target.value })}
              placeholder="SvgComponent"
              className="font-mono"
            />
            {isHasName && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label="清空组件名"
                  onClick={() => updateSettings({ componentName: '' })}
                >
                  <X className="size-3" />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </InspectorRow>

        <InspectorRow label="函数形式" layout="stack">
          <Tabs
            value={settings.functionType}
            onValueChange={(value) =>
              updateSettings({
                functionType: value as 'arrow-implicit' | 'arrow-explicit' | 'function',
              })
            }
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="arrow-implicit" className="font-mono">
                () =&gt;
              </TabsTrigger>
              <TabsTrigger value="arrow-explicit" className="font-mono">
                () =&gt; {'{'}return{'}'}
              </TabsTrigger>
              <TabsTrigger value="function" className="font-mono">
                function
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </InspectorRow>

        <InspectorRow
          label="导出方式"
          valueText={isHasName ? void 0 : '仅默认导出'}
          layout="stack"
        >
          <Tabs
            value={isHasName ? settings.exportType : 'default'}
            onValueChange={(value) =>
              updateSettings({ exportType: value as 'default' | 'named' | 'both' })
            }
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="default" disabled={!isHasName}>
                默认
              </TabsTrigger>
              <TabsTrigger value="named" disabled={!isHasName}>
                命名
              </TabsTrigger>
              <TabsTrigger value="both" disabled={!isHasName}>
                两者
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </InspectorRow>

        <InspectorRow
          label={
            <span className="inline-flex items-center gap-1.5">
              <span>尺寸处理</span>
              <HelpTip
                content={
                  <div className="space-y-2">
                    <div className="border-b border-border pb-1 font-semibold text-foreground">
                      不保留
                    </div>
                    <div className="space-y-0.5 text-muted-foreground">
                      <div>• 移除 width 和 height 属性</div>
                      <div>• 组件大小完全由外部 CSS 控制</div>
                    </div>
                    <div className="border-b border-border pt-1 pb-1 font-semibold text-foreground">
                      原始
                    </div>
                    <div className="space-y-0.5 text-muted-foreground">
                      <div>• 保留 SVG 原始 width 与 height 属性</div>
                    </div>
                    <div className="border-b border-border pt-1 pb-1 font-semibold text-foreground">
                      100%
                    </div>
                    <div className="space-y-0.5 text-muted-foreground">
                      <div>• 设置 width=&quot;100%&quot; height=&quot;100%&quot; 撑满容器</div>
                    </div>
                  </div>
                }
              />
            </span>
          }
          layout="stack"
        >
          <Tabs
            value={settings.widthHeightHandling}
            onValueChange={(value) =>
              updateSettings({
                widthHeightHandling: value as 'preserve' | 'remove' | '100percent',
              })
            }
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="remove">不保留</TabsTrigger>
              <TabsTrigger value="preserve">原始</TabsTrigger>
              <TabsTrigger value="100percent">100%</TabsTrigger>
            </TabsList>
          </Tabs>
        </InspectorRow>
      </InspectorSection>

      <InspectorSection title="节点与样式清洗">
        <div className="flex items-center justify-between gap-2 py-0.5">
          <Label htmlFor="removeIds" className="cursor-pointer text-xs font-normal text-foreground">
            去除节点 ID
          </Label>
          <Switch
            id="removeIds"
            size="sm"
            checked={settings.removeIds}
            onCheckedChange={(isChecked) => updateSettings({ removeIds: isChecked })}
          />
        </div>

        <div className="flex items-center justify-between gap-2 py-0.5">
          <div className="flex items-center gap-1.5">
            <Label
              htmlFor="flattenStyles"
              className="cursor-pointer text-xs font-normal text-foreground"
            >
              Class 样式展平
            </Label>
            <HelpTip
              content={
                <div className="space-y-1.5 text-muted-foreground">
                  <div className="font-semibold text-foreground">开启后：</div>
                  <div>• 将 &lt;style&gt; 标签内的规则内联至对应节点并移除 class</div>
                </div>
              }
            />
          </div>
          <Switch
            id="flattenStyles"
            size="sm"
            checked={settings.flattenStyles}
            onCheckedChange={(isChecked) => updateSettings({ flattenStyles: isChecked })}
          />
        </div>

        <div className="flex items-center justify-between gap-2 py-0.5">
          <div className="flex items-center gap-1.5">
            <Label
              htmlFor="convertStyleToObject"
              className="cursor-pointer text-xs font-normal text-foreground"
            >
              Style 转为 React 对象
            </Label>
            <HelpTip
              content={
                <div className="space-y-1.5 text-muted-foreground">
                  <div className="font-semibold text-foreground">开启后：</div>
                  <div>• 将行内 style 字符串转换为驼峰命名的 JSX 对象字面量</div>
                </div>
              }
            />
          </div>
          <Switch
            id="convertStyleToObject"
            size="sm"
            checked={settings.convertStyleToObject}
            onCheckedChange={(isChecked) => updateSettings({ convertStyleToObject: isChecked })}
          />
        </div>
      </InspectorSection>
    </InspectorPanel>
  )
}

export default ConverterSettingsCompact

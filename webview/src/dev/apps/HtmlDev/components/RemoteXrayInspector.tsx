/** @jsxImportSource react */
/**
 * html-dev 远端 XRay 数据通道检查器（V1：专注跨 iframe 数据传输）。
 *
 * - 接收来自预览 iframe 的 expub-article-xray-entries 条目快照；
 * - 按字段形态（number / { value, pivot? } / { x1..y2 } / string）自动生成编辑控件；
 * - 每次编辑通过 onPatch 发送 expub-article-xray-update，实时回流驱动 iframe 活组件重渲；
 * - 支持单项重置（reset）与复制全部活值 JSON 对账，V1 不强制源码落盘。
 */
import { useEffect, useMemo, useState } from 'react'
import { Copy, RotateCcw, SlidersHorizontal } from 'lucide-react'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil, isNumber, isPlainObject, isString } from 'es-toolkit/predicate'
import {
  KEY_SPLINES_PRESET_NAMES,
  PIVOT_ANCHORS,
  getKeySplinesPresetPoint,
  type I_XrayEntry,
  type T_KeySplinesPoint,
  type T_KeySplinesPresetName,
  type T_PivotAnchor,
  type T_PivotField,
} from '@guohub8080/expub-tool/xray'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Label } from '@shadcn/components/ui/label.tsx'
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
} from '@shadcn/components/ui/number-field.tsx'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@shadcn/components/ui/select.tsx'
import { cn } from '@shadcn/lib/utils'

interface I_RemoteXrayInspectorProps {
  entries: I_XrayEntry[]
  onPatch: (props: { key: string; patch: Record<string, unknown> }) => void
  onReset: (key: string) => void
}

interface I_ValuePivotShape {
  value: number
  pivot?: T_PivotField
}

function isKeySplinesShape(val: unknown): val is T_KeySplinesPoint {
  if (!isPlainObject(val)) return false
  const rec = val as Record<string, unknown>
  return ['x1', 'y1', 'x2', 'y2'].every((k) => isNumber(rec[k]))
}

function isValuePivotShape(val: unknown): val is I_ValuePivotShape {
  if (!isPlainObject(val)) return false
  return isNumber((val as Record<string, unknown>)['value'])
}

function groupEntries(entries: I_XrayEntry[]): Array<[string, I_XrayEntry[]]> {
  const map = new Map<string, I_XrayEntry[]>()
  entries.forEach((entry) => {
    const list = map.get(entry.group)
    if (isNotNil(list)) list.push(entry)
    else map.set(entry.group, [entry])
  })
  const ungrouped = map.get('未分组')
  if (isNotNil(ungrouped)) {
    map.delete('未分组')
    map.set('未分组', ungrouped)
  }
  return Array.from(map.entries())
}

const fieldStep = (val: number): number => (Number.isInteger(val) ? 1 : 0.05)

export default function RemoteXrayInspector({
  entries,
  onPatch,
  onReset,
}: I_RemoteXrayInspectorProps) {
  const [selectedKey, setSelectedKey] = useState<string>('')

  useEffect(() => {
    if (entries.length === 0) {
      setSelectedKey('')
      return
    }
    if (!entries.some((e) => e.key === selectedKey)) {
      setSelectedKey(entries[0].key)
    }
  }, [entries, selectedKey])

  const grouped = useMemo(() => groupEntries(entries), [entries])
  const activeEntry = useMemo(
    () => entries.find((item) => item.key === selectedKey),
    [entries, selectedKey],
  )

  const handleCopyAllJson = async () => {
    try {
      const payload = JSON.stringify(entries.map((item) => item.properties), null, 2)
      await navigator.clipboard.writeText(payload)
      toast.success(`已复制 ${entries.length} 组 XRay 活值 JSON`)
    } catch {
      toast.error('复制失败')
    }
  }

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 px-5 py-10 text-center">
        <SlidersHorizontal className="size-7 text-muted-foreground/35" />
        <p className="text-xs font-medium text-foreground/80">未检测到 XRay 通道数据</p>
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          在预览条目组件中调用 <code className="rounded bg-muted px-1 py-0.5 font-mono text-[10px]">useXRay(...)</code> 后，调参条目会自动跨 iframe 同步到这里。
        </p>
      </div>
    )
  }

  const isAllowlist = isNotNil(activeEntry?.fields)
  const visibleProps = isNotNil(activeEntry)
    ? Object.entries(activeEntry.properties).filter(([fieldName]) => {
        if (fieldName === 'key') return false
        return !isAllowlist || isNotNil(activeEntry.fields?.[fieldName])
      })
    : []

  return (
    <div className="space-y-3 px-5 pb-4">
      {/* 条目切换 + 重置/导出 */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs text-muted-foreground">调参条目（{entries.length}）</Label>
          <div className="flex items-center gap-1">
            {isNotNil(activeEntry) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6.5 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={() => onReset(activeEntry.key)}
                title="重置当前条目到初始值"
              >
                <RotateCcw className="size-3" />
                <span>重置</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6.5 gap-1 px-2 text-[11px] text-muted-foreground hover:text-foreground"
              onClick={() => void handleCopyAllJson()}
              title="复制全部活值 JSON"
            >
              <Copy className="size-3" />
              <span>JSON</span>
            </Button>
          </div>
        </div>

        <Select value={selectedKey} onValueChange={setSelectedKey}>
          <SelectTrigger className="h-8 w-full font-mono text-xs">
            <SelectValue placeholder="选择 XRay 条目" />
          </SelectTrigger>
          <SelectContent>
            {grouped.map(([groupName, groupList]) => (
              <SelectGroup key={groupName}>
                <SelectLabel className="text-[11px]">{groupName}</SelectLabel>
                {groupList.map((item) => (
                  <SelectItem key={item.key} value={item.key} className="font-mono text-xs">
                    {item.key}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* 按字段形态自动渲染控件 */}
      {isNotNil(activeEntry) && (
        <div className="space-y-3 border-t border-border pt-3">
          {visibleProps.map(([fieldName, fieldVal]) => {
            const fieldMeta = activeEntry.fields?.[fieldName]
            const displayLabel = isString(fieldMeta?.display) ? fieldMeta.display : fieldName

            // 1. 纯数字字段
            if (isNumber(fieldVal)) {
              const step = defaultTo(fieldMeta?.step, fieldStep(fieldVal))
              return (
                <div key={fieldName} className="flex items-center justify-between gap-2">
                  <Label className="truncate text-xs text-muted-foreground" title={fieldName}>
                    {displayLabel}
                  </Label>
                  <NumberField
                    value={fieldVal}
                    step={step}
                    min={fieldMeta?.min}
                    max={fieldMeta?.max}
                    onValueChange={(next) => {
                      if (isNotNil(next) && Number.isFinite(next)) {
                        onPatch({ key: activeEntry.key, patch: { [fieldName]: next } })
                      }
                    }}
                    className="w-32"
                  >
                    <NumberFieldGroup className="h-8">
                      <NumberFieldInput className="text-xs font-mono" />
                      <NumberFieldIncrement className="w-7" />
                      <NumberFieldDecrement className="w-7" />
                    </NumberFieldGroup>
                  </NumberField>
                </div>
              )
            }

            // 2. { value, pivot? } 形态（scale / rotation）
            if (isValuePivotShape(fieldVal)) {
              const step = defaultTo(fieldMeta?.step, fieldStep(fieldVal.value))
              const currentPreset =
                isPlainObject(fieldVal.pivot) && isString((fieldVal.pivot as { preset?: unknown }).preset)
                  ? ((fieldVal.pivot as { preset: T_PivotAnchor }).preset)
                  : void 0
              return (
                <div key={fieldName} className="space-y-2 rounded-lg border border-border/80 bg-muted/25 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-medium text-foreground/90">{displayLabel}</Label>
                    <NumberField
                      value={fieldVal.value}
                      step={step}
                      min={fieldMeta?.min}
                      max={fieldMeta?.max}
                      onValueChange={(next) => {
                        if (isNotNil(next) && Number.isFinite(next)) {
                          onPatch({ key: activeEntry.key, patch: { [`${fieldName}.value`]: next } })
                        }
                      }}
                      className="w-28"
                    >
                      <NumberFieldGroup className="h-7.5">
                        <NumberFieldInput className="text-xs font-mono" />
                        <NumberFieldIncrement className="w-6" />
                        <NumberFieldDecrement className="w-6" />
                      </NumberFieldGroup>
                    </NumberField>
                  </div>
                  {isNotNil(fieldVal.pivot) && (
                    <div className="space-y-1.5">
                      <span className="block text-[10px] text-muted-foreground">锚点（Pivot 九宫格）</span>
                      <div className="grid grid-cols-3 gap-1">
                        {PIVOT_ANCHORS.map((anchor) => (
                          <button
                            key={anchor}
                            type="button"
                            onClick={() =>
                              onPatch({
                                key: activeEntry.key,
                                patch: { [`${fieldName}.pivot`]: { preset: anchor } },
                              })
                            }
                            className={cn(
                              'cursor-pointer rounded border px-1 py-1 font-mono text-[10px] transition-colors',
                              currentPreset === anchor
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-background text-muted-foreground hover:text-foreground',
                            )}
                          >
                            {anchor}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            }

            // 3. { x1, y1, x2, y2 } 缓动曲线形态
            if (isKeySplinesShape(fieldVal)) {
              return (
                <div key={fieldName} className="space-y-2 rounded-lg border border-border/80 bg-muted/25 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-medium text-foreground/90">{displayLabel}</Label>
                    <Select
                      onValueChange={(presetName) => {
                        const point = getKeySplinesPresetPoint(presetName as T_KeySplinesPresetName)
                        if (isNotNil(point)) {
                          onPatch({ key: activeEntry.key, patch: { [fieldName]: { ...point } } })
                        }
                      }}
                    >
                      <SelectTrigger className="h-6.5 w-28 text-[11px]">
                        <SelectValue placeholder="套用预设" />
                      </SelectTrigger>
                      <SelectContent>
                        {KEY_SPLINES_PRESET_NAMES.map((pName) => (
                          <SelectItem key={pName} value={pName} className="text-xs">
                            {pName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['x1', 'y1', 'x2', 'y2'] as const).map((axis) => (
                      <div key={axis} className="flex items-center gap-1">
                        <span className="w-5 font-mono text-[10px] text-muted-foreground">{axis}</span>
                        <Input
                          type="number"
                          step={0.05}
                          value={fieldVal[axis]}
                          onChange={(e) => {
                            const num = Number(e.target.value)
                            if (Number.isFinite(num)) {
                              onPatch({
                                key: activeEntry.key,
                                patch: { [fieldName]: { ...fieldVal, [axis]: num } },
                              })
                            }
                          }}
                          className="h-7 px-2 font-mono text-[11px]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )
            }

            // 4. 字符串字段
            if (isString(fieldVal)) {
              return (
                <div key={fieldName} className="space-y-1">
                  <Label className="text-xs text-muted-foreground">{displayLabel}</Label>
                  <Input
                    value={fieldVal}
                    onChange={(e) => onPatch({ key: activeEntry.key, patch: { [fieldName]: e.target.value } })}
                    className="h-7.5 font-mono text-xs"
                  />
                </div>
              )
            }

            return null
          })}
        </div>
      )}
    </div>
  )
}

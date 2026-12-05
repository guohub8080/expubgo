import { atom } from "jotai"
import { atomWithStorage } from "jotai/utils"

/**
 * SVG 转换配置。
 *
 * 字段集 = 各消费方实际读取的字段：转换逻辑（useSvgConversion）与设置面板
 * （ConverterSettingsCompact / PropsSettings）。以前这里落后于代码，
 * preserveMode 与 Props 相关字段在运行时恒为 undefined。
 */
export interface SvgConverterSettings {
  componentName: string
  widthHeightHandling: 'preserve' | 'remove' | '100percent'
  importStatement: string
  flattenStyles: boolean
  convertStyleToObject: boolean
  removeIds: boolean
  prettier: boolean
  functionType: 'arrow-implicit' | 'arrow-explicit' | 'function'
  exportType: 'default' | 'named' | 'both'
  /**
   * 根元素上 class / id 的保留模式：
   * all 都保留；classes-only / ids-only 只留其一；none 都不留。
   * removeIds 开启时 id 一律移除，与此处的取值无关。
   */
  preserveMode: 'all' | 'classes-only' | 'ids-only' | 'none'
  /** 是否启用 Props 配置。 */
  needsProps: boolean
  /** 各 prop 的明细配置，键是 prop 名。 */
  propsDetailConfig: Record<string, PropDetailConfig>
  /** Props 的使用方式：destruct 解构后直接用；direct 只标注类型。 */
  propsAccessMode: 'destruct' | 'direct'
  /** 只标注类型时的类型定义写法。 */
  directPropsTypeDefinition: 'interface' | 'inline'
  /** 是否把剩余 props 展开传下去（...rest）。 */
  enableRestSpread: boolean
  /** rest 在参数列表里的位置。 */
  restSpreadOrder: 'last' | 'first'
}

// PropsSettings 用到的属性配置类型
export interface PropDetailConfig {
  type:
    | 'string'
    | 'number'
    | 'boolean'
    | 'ReactNode'
    | 'React.ReactNode'
    | 'function'
    | 'object'
    | 'array'
    | 'enum'
  required: boolean
  /** 这个 prop 的读取方式；不写跟随全局的 propsAccessMode。 */
  access?: SvgConverterSettings['propsAccessMode']
  /** 默认值的源码文本（如 'red'、24），生成代码时原样带入。 */
  defaultValue?: string
  enumValues?: string[]
  description?: string
}

export type PropsAccessType = 'public' | 'private' | 'protected'

// 默认配置
export const defaultSettings: SvgConverterSettings = {
  componentName: 'SvgComponent',
  widthHeightHandling: 'preserve',
  importStatement: "import React from 'react';",
  flattenStyles: false,
  convertStyleToObject: false,
  removeIds: false,
  prettier: true,
  functionType: 'arrow-implicit',
  exportType: 'default',
  preserveMode: 'all',
  needsProps: false,
  propsDetailConfig: {},
  propsAccessMode: 'destruct',
  directPropsTypeDefinition: 'interface',
  enableRestSpread: false,
  restSpreadOrder: 'last',
}

// ────── settings（整体持久化）──────
// 存的是 Partial：浏览器里可能还留着字段更少的老数据。
const storedSettingsAtom = atomWithStorage<Partial<SvgConverterSettings>>(
  'svg-converter.settings',
  defaultSettings,
)

/**
 * 读取时与默认值合并：老数据缺的字段自动补齐——
 * 否则新增字段的默认值对存量用户永不生效（preserveMode 就曾因此恒为 undefined）。
 */
export const settingsAtom = atom<SvgConverterSettings>((get) => ({
  ...defaultSettings,
  ...get(storedSettingsAtom),
}))

export const updateSettingsAtom = atom(
  null,
  (get, set, newSettings: Partial<SvgConverterSettings>) => {
    set(storedSettingsAtom, { ...get(storedSettingsAtom), ...newSettings })
  }
)

export const resetSettingsAtom = atom(null, (_get, set) => {
  set(storedSettingsAtom, defaultSettings)
})

// ────── state：svgInput / converting 纯内存 ──────
export const svgInputAtom = atom<string>('')

// ────── state：reactOutput / consoleLogs 持久化 ──────
export const reactOutputAtom = atomWithStorage<string>('svg-converter.reactOutput', '')
export const consoleLogsAtom = atomWithStorage<string[]>('svg-converter.consoleLogs', [])

export const addConsoleLogAtom = atom(
  null,
  (get, set, log: string) => {
    set(consoleLogsAtom, [...get(consoleLogsAtom), log])
  }
)

export const clearConsoleLogsAtom = atom(null, (get, set) => {
  set(consoleLogsAtom, [])
})

// converting 纯内存（旧 onRehydrateStorage 强制 false，atom 默认就是 false，天然复刻）
export const convertingAtom = atom<boolean>(false)

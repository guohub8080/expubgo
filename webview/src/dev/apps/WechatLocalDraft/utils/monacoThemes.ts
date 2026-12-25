/**
 * 本地草稿箱 Monaco 编辑器主题集合（零外部依赖，离线与桌面壳全可用）。
 *
 * - 内置 10 项：跟随站点 + 6 套经典暗色（VS Dark 暗色默认 / Xcode Dark / GitHub Dark / One Dark Pro / Tokyo Night / Dracula）+ 3 套亮色（VS Light / Xcode Light / GitHub Light）；
 * - 针对 Monaco HTML / CSS Monarch tokenizer 的 token 名称（tag / delimiter / attribute.name / attribute.value / comment / *.css）逐项配色，同步覆盖补全弹窗与行高亮色。
 */
import type * as Monaco from 'monaco-editor'
import { defaultTo } from 'es-toolkit/compat'
import { isString } from 'es-toolkit/predicate'

export type T_LocalEditorThemeId =
  | 'auto'
  | 'vs-dark'
  | 'xcode-dark'
  | 'github-dark'
  | 'one-dark-pro'
  | 'tokyo-night'
  | 'dracula'
  | 'vs'
  | 'xcode-light'
  | 'github-light'

export interface I_MonacoEditorThemeMeta {
  id: T_LocalEditorThemeId
  label: string
  shortLabel: string
  group: 'auto' | 'dark' | 'light'
  swatchBg: string
  swatchAccent: string
  swatchSecondary: string
}

export const MONACO_EDITOR_THEMES: readonly I_MonacoEditorThemeMeta[] = [
  {
    id: 'auto',
    label: '跟随站点主题',
    shortLabel: '跟随站点',
    group: 'auto',
    swatchBg: '#f8fafc',
    swatchAccent: '#1e1e1e',
    swatchSecondary: '#64748b',
  },
  {
    id: 'vs-dark',
    label: '暗色默认（VS Dark）',
    shortLabel: '暗色默认',
    group: 'dark',
    swatchBg: '#1e1e1e',
    swatchAccent: '#569cd6',
    swatchSecondary: '#ce9178',
  },
  {
    id: 'xcode-dark',
    label: 'Xcode Dark',
    shortLabel: 'Xcode Dark',
    group: 'dark',
    swatchBg: '#1f1f24',
    swatchAccent: '#fc5fa3',
    swatchSecondary: '#5dd8ff',
  },
  {
    id: 'github-dark',
    label: 'GitHub Dark',
    shortLabel: 'GitHub Dark',
    group: 'dark',
    swatchBg: '#0d1117',
    swatchAccent: '#7ee787',
    swatchSecondary: '#79c0ff',
  },
  {
    id: 'one-dark-pro',
    label: 'One Dark Pro',
    shortLabel: 'One Dark',
    group: 'dark',
    swatchBg: '#282c34',
    swatchAccent: '#e06c75',
    swatchSecondary: '#98c379',
  },
  {
    id: 'tokyo-night',
    label: 'Tokyo Night',
    shortLabel: 'Tokyo Night',
    group: 'dark',
    swatchBg: '#1a1b26',
    swatchAccent: '#f7768e',
    swatchSecondary: '#7aa2f7',
  },
  {
    id: 'dracula',
    label: 'Dracula',
    shortLabel: 'Dracula',
    group: 'dark',
    swatchBg: '#282a36',
    swatchAccent: '#ff79c6',
    swatchSecondary: '#8be9fd',
  },
  {
    id: 'vs',
    label: '亮色默认（VS Light）',
    shortLabel: '亮色默认',
    group: 'light',
    swatchBg: '#ffffff',
    swatchAccent: '#0000ff',
    swatchSecondary: '#a31515',
  },
  {
    id: 'xcode-light',
    label: 'Xcode Light',
    shortLabel: 'Xcode Light',
    group: 'light',
    swatchBg: '#ffffff',
    swatchAccent: '#9b2393',
    swatchSecondary: '#c41a16',
  },
  {
    id: 'github-light',
    label: 'GitHub Light',
    shortLabel: 'GitHub Light',
    group: 'light',
    swatchBg: '#ffffff',
    swatchAccent: '#116329',
    swatchSecondary: '#0550ae',
  },
] as const

export const DEFAULT_LOCAL_EDITOR_THEME_ID: T_LocalEditorThemeId = 'xcode-dark'

const VALID_THEME_IDS = new Set<string>(MONACO_EDITOR_THEMES.map((t) => t.id))

export function normalizeLocalEditorTheme(raw: unknown): T_LocalEditorThemeId {
  if (isString(raw) && VALID_THEME_IDS.has(raw)) {
    return raw as T_LocalEditorThemeId
  }
  return DEFAULT_LOCAL_EDITOR_THEME_ID
}

export function getMonacoEditorThemeMeta(themeId: T_LocalEditorThemeId): I_MonacoEditorThemeMeta {
  return defaultTo(
    MONACO_EDITOR_THEMES.find((item) => item.id === themeId),
    defaultTo(
      MONACO_EDITOR_THEMES.find((item) => item.id === DEFAULT_LOCAL_EDITOR_THEME_ID),
      MONACO_EDITOR_THEMES[0],
    ),
  )
}

export function resolveMonacoThemeName({
  themeId,
  isSiteDark,
}: {
  themeId: T_LocalEditorThemeId
  isSiteDark: boolean
}): string {
  if (themeId === 'auto') {
    return isSiteDark ? 'vs-dark' : 'vs'
  }
  return themeId
}

export interface I_MonacoHeaderChrome {
  isDark: boolean
  bg: string
  border: string
  title: string
  accent: string
}

const HEADER_CHROME_MAP: Readonly<Record<string, I_MonacoHeaderChrome>> = {
  'vs-dark': { isDark: true, bg: '#252526', border: '#333333', title: '#E4E4E7', accent: '#569CD6' },
  'xcode-dark': { isDark: true, bg: '#26262C', border: '#35363E', title: '#F5F5F7', accent: '#5DD8FF' },
  'github-dark': { isDark: true, bg: '#161B22', border: '#30363D', title: '#E6EDF3', accent: '#79C0FF' },
  'one-dark-pro': { isDark: true, bg: '#21252B', border: '#181A1F', title: '#D7DAE0', accent: '#61AFEF' },
  'tokyo-night': { isDark: true, bg: '#16161E', border: '#292E42', title: '#C0CAF5', accent: '#7AA2F7' },
  dracula: { isDark: true, bg: '#21222C', border: '#44475A', title: '#F8F8F2', accent: '#BD93F9' },
  vs: { isDark: false, bg: '#F8FAFC', border: '#E5E7EB', title: '#0F172A', accent: '#437ED1' },
  'xcode-light': { isDark: false, bg: '#F5F5F7', border: '#E5E5EA', title: '#1D1D1F', accent: '#437ED1' },
  'github-light': { isDark: false, bg: '#F6F8FA', border: '#D0D7DE', title: '#24292F', accent: '#0969DA' },
}

export function getMonacoHeaderChrome({
  themeId,
  isSiteDark,
}: {
  themeId: T_LocalEditorThemeId
  isSiteDark: boolean
}): I_MonacoHeaderChrome {
  const resolved = resolveMonacoThemeName({ themeId, isSiteDark })
  return defaultTo(HEADER_CHROME_MAP[resolved], HEADER_CHROME_MAP.vs)
}

const CUSTOM_THEME_DEFINITIONS: Readonly<Record<string, Monaco.editor.IStandaloneThemeData>> = {
  'xcode-dark': {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: 'FFFFFF', background: '1F1F24' },
      { token: 'comment', foreground: '6C7986', fontStyle: 'italic' },
      { token: 'comment.content', foreground: '6C7986', fontStyle: 'italic' },
      { token: 'tag', foreground: 'FC5FA3', fontStyle: 'bold' },
      { token: 'tag.html', foreground: 'FC5FA3', fontStyle: 'bold' },
      { token: 'metatag', foreground: 'FC5FA3' },
      { token: 'metatag.content', foreground: '9EF1DD' },
      { token: 'delimiter', foreground: '9CA7B4' },
      { token: 'delimiter.html', foreground: '9CA7B4' },
      { token: 'attribute.name', foreground: '5DD8FF' },
      { token: 'attribute.name.html', foreground: '5DD8FF' },
      { token: 'attribute.value', foreground: 'FC6A5D' },
      { token: 'attribute.value.html', foreground: 'FC6A5D' },
      { token: 'string', foreground: 'FC6A5D' },
      { token: 'attribute.name.css', foreground: '5DD8FF' },
      { token: 'attribute.value.css', foreground: 'D0A8FF' },
      { token: 'attribute.value.number.css', foreground: 'D0BF69' },
      { token: 'attribute.value.unit.css', foreground: 'D0BF69' },
      { token: 'attribute.value.hex.css', foreground: 'D0A8FF' },
      { token: 'tag.css', foreground: 'FC5FA3' },
      { token: 'keyword', foreground: 'FC5FA3', fontStyle: 'bold' },
      { token: 'number', foreground: 'D0BF69' },
      { token: 'type', foreground: '9EF1DD' },
      { token: 'variable', foreground: '67B7A4' },
    ],
    colors: {
      'editor.background': '#1F1F24',
      'editor.foreground': '#FFFFFF',
      'editor.lineHighlightBackground': '#292A30',
      'editor.selectionBackground': '#515B70',
      'editor.inactiveSelectionBackground': '#3B4252',
      'editorCursor.foreground': '#FFFFFF',
      'editorLineNumber.foreground': '#6C7986',
      'editorLineNumber.activeForeground': '#FFFFFF',
      'editorGutter.background': '#1F1F24',
      'editorIndentGuide.background1': '#31323A',
      'editorIndentGuide.activeBackground1': '#4B4D58',
      'editorSuggestWidget.background': '#292A30',
      'editorSuggestWidget.border': '#3E4049',
      'editorSuggestWidget.foreground': '#FFFFFF',
      'editorSuggestWidget.selectedBackground': '#345388',
      'editorSuggestWidget.highlightForeground': '#5DD8FF',
      'editorHoverWidget.background': '#292A30',
      'editorHoverWidget.border': '#3E4049',
    },
  },
  'github-dark': {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: 'E6EDF3', background: '0D1117' },
      { token: 'comment', foreground: '8B949E', fontStyle: 'italic' },
      { token: 'comment.content', foreground: '8B949E', fontStyle: 'italic' },
      { token: 'tag', foreground: '7EE787' },
      { token: 'tag.html', foreground: '7EE787' },
      { token: 'metatag', foreground: 'FF7B72' },
      { token: 'metatag.content', foreground: 'A5D6FF' },
      { token: 'delimiter', foreground: '8B949E' },
      { token: 'delimiter.html', foreground: '8B949E' },
      { token: 'attribute.name', foreground: '79C0FF' },
      { token: 'attribute.name.html', foreground: '79C0FF' },
      { token: 'attribute.value', foreground: 'A5D6FF' },
      { token: 'attribute.value.html', foreground: 'A5D6FF' },
      { token: 'string', foreground: 'A5D6FF' },
      { token: 'attribute.name.css', foreground: '79C0FF' },
      { token: 'attribute.value.css', foreground: 'A5D6FF' },
      { token: 'attribute.value.number.css', foreground: '79C0FF' },
      { token: 'attribute.value.unit.css', foreground: 'FF7B72' },
      { token: 'attribute.value.hex.css', foreground: '79C0FF' },
      { token: 'tag.css', foreground: '7EE787' },
      { token: 'keyword', foreground: 'FF7B72' },
      { token: 'number', foreground: '79C0FF' },
      { token: 'type', foreground: 'FFA657' },
    ],
    colors: {
      'editor.background': '#0D1117',
      'editor.foreground': '#E6EDF3',
      'editor.lineHighlightBackground': '#161B22',
      'editor.selectionBackground': '#264F78',
      'editor.inactiveSelectionBackground': '#1D334A',
      'editorCursor.foreground': '#58A6FF',
      'editorLineNumber.foreground': '#6E7681',
      'editorLineNumber.activeForeground': '#E6EDF3',
      'editorGutter.background': '#0D1117',
      'editorIndentGuide.background1': '#21262D',
      'editorIndentGuide.activeBackground1': '#30363D',
      'editorSuggestWidget.background': '#161B22',
      'editorSuggestWidget.border': '#30363D',
      'editorSuggestWidget.foreground': '#E6EDF3',
      'editorSuggestWidget.selectedBackground': '#1F6FEB44',
      'editorSuggestWidget.highlightForeground': '#58A6FF',
      'editorHoverWidget.background': '#161B22',
      'editorHoverWidget.border': '#30363D',
    },
  },
  'one-dark-pro': {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: 'ABB2BF', background: '282C34' },
      { token: 'comment', foreground: '5C6370', fontStyle: 'italic' },
      { token: 'comment.content', foreground: '5C6370', fontStyle: 'italic' },
      { token: 'tag', foreground: 'E06C75' },
      { token: 'tag.html', foreground: 'E06C75' },
      { token: 'metatag', foreground: 'C678DD' },
      { token: 'metatag.content', foreground: 'E5C07B' },
      { token: 'delimiter', foreground: 'ABB2BF' },
      { token: 'delimiter.html', foreground: 'ABB2BF' },
      { token: 'attribute.name', foreground: 'D19A66' },
      { token: 'attribute.name.html', foreground: 'D19A66' },
      { token: 'attribute.value', foreground: '98C379' },
      { token: 'attribute.value.html', foreground: '98C379' },
      { token: 'string', foreground: '98C379' },
      { token: 'attribute.name.css', foreground: '56B6C2' },
      { token: 'attribute.value.css', foreground: 'D19A66' },
      { token: 'attribute.value.number.css', foreground: 'D19A66' },
      { token: 'attribute.value.unit.css', foreground: 'E06C75' },
      { token: 'attribute.value.hex.css', foreground: '56B6C2' },
      { token: 'tag.css', foreground: 'E06C75' },
      { token: 'keyword', foreground: 'C678DD' },
      { token: 'number', foreground: 'D19A66' },
      { token: 'type', foreground: 'E5C07B' },
    ],
    colors: {
      'editor.background': '#282C34',
      'editor.foreground': '#ABB2BF',
      'editor.lineHighlightBackground': '#2C313C',
      'editor.selectionBackground': '#3E4451',
      'editor.inactiveSelectionBackground': '#333842',
      'editorCursor.foreground': '#528BFF',
      'editorLineNumber.foreground': '#495162',
      'editorLineNumber.activeForeground': '#ABB2BF',
      'editorGutter.background': '#282C34',
      'editorIndentGuide.background1': '#3B4048',
      'editorIndentGuide.activeBackground1': '#5C6370',
      'editorSuggestWidget.background': '#21252B',
      'editorSuggestWidget.border': '#181A1F',
      'editorSuggestWidget.foreground': '#ABB2BF',
      'editorSuggestWidget.selectedBackground': '#2C313A',
      'editorSuggestWidget.highlightForeground': '#61AFEF',
      'editorHoverWidget.background': '#21252B',
      'editorHoverWidget.border': '#181A1F',
    },
  },
  'tokyo-night': {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: 'C0CAF5', background: '1A1B26' },
      { token: 'comment', foreground: '565F89', fontStyle: 'italic' },
      { token: 'comment.content', foreground: '565F89', fontStyle: 'italic' },
      { token: 'tag', foreground: 'F7768E' },
      { token: 'tag.html', foreground: 'F7768E' },
      { token: 'metatag', foreground: 'BB9AF7' },
      { token: 'metatag.content', foreground: '7DCFFF' },
      { token: 'delimiter', foreground: '89DDFF' },
      { token: 'delimiter.html', foreground: '89DDFF' },
      { token: 'attribute.name', foreground: 'BB9AF7' },
      { token: 'attribute.name.html', foreground: 'BB9AF7' },
      { token: 'attribute.value', foreground: '9ECE6A' },
      { token: 'attribute.value.html', foreground: '9ECE6A' },
      { token: 'string', foreground: '9ECE6A' },
      { token: 'attribute.name.css', foreground: '7AA2F7' },
      { token: 'attribute.value.css', foreground: 'FF9E64' },
      { token: 'attribute.value.number.css', foreground: 'FF9E64' },
      { token: 'attribute.value.unit.css', foreground: '7DCFFF' },
      { token: 'attribute.value.hex.css', foreground: '7DCFFF' },
      { token: 'tag.css', foreground: 'F7768E' },
      { token: 'keyword', foreground: 'BB9AF7' },
      { token: 'number', foreground: 'FF9E64' },
      { token: 'type', foreground: '2AC3DE' },
    ],
    colors: {
      'editor.background': '#1A1B26',
      'editor.foreground': '#C0CAF5',
      'editor.lineHighlightBackground': '#24283B',
      'editor.selectionBackground': '#33467C',
      'editor.inactiveSelectionBackground': '#283457',
      'editorCursor.foreground': '#C0CAF5',
      'editorLineNumber.foreground': '#3B4261',
      'editorLineNumber.activeForeground': '#737AA2',
      'editorGutter.background': '#1A1B26',
      'editorIndentGuide.background1': '#292E42',
      'editorIndentGuide.activeBackground1': '#3B4261',
      'editorSuggestWidget.background': '#16161E',
      'editorSuggestWidget.border': '#292E42',
      'editorSuggestWidget.foreground': '#C0CAF5',
      'editorSuggestWidget.selectedBackground': '#283457',
      'editorSuggestWidget.highlightForeground': '#7AA2F7',
      'editorHoverWidget.background': '#16161E',
      'editorHoverWidget.border': '#292E42',
    },
  },
  dracula: {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: 'F8F8F2', background: '282A36' },
      { token: 'comment', foreground: '6272A4', fontStyle: 'italic' },
      { token: 'comment.content', foreground: '6272A4', fontStyle: 'italic' },
      { token: 'tag', foreground: 'FF79C6' },
      { token: 'tag.html', foreground: 'FF79C6' },
      { token: 'metatag', foreground: 'FF79C6' },
      { token: 'metatag.content', foreground: '8BE9FD' },
      { token: 'delimiter', foreground: 'F8F8F2' },
      { token: 'delimiter.html', foreground: 'F8F8F2' },
      { token: 'attribute.name', foreground: '50FA7B' },
      { token: 'attribute.name.html', foreground: '50FA7B' },
      { token: 'attribute.value', foreground: 'F1FA8C' },
      { token: 'attribute.value.html', foreground: 'F1FA8C' },
      { token: 'string', foreground: 'F1FA8C' },
      { token: 'attribute.name.css', foreground: '8BE9FD' },
      { token: 'attribute.value.css', foreground: 'BD93F9' },
      { token: 'attribute.value.number.css', foreground: 'BD93F9' },
      { token: 'attribute.value.unit.css', foreground: 'FF79C6' },
      { token: 'attribute.value.hex.css', foreground: 'BD93F9' },
      { token: 'tag.css', foreground: 'FF79C6' },
      { token: 'keyword', foreground: 'FF79C6' },
      { token: 'number', foreground: 'BD93F9' },
      { token: 'type', foreground: '8BE9FD' },
    ],
    colors: {
      'editor.background': '#282A36',
      'editor.foreground': '#F8F8F2',
      'editor.lineHighlightBackground': '#44475A75',
      'editor.selectionBackground': '#44475A',
      'editor.inactiveSelectionBackground': '#383A4A',
      'editorCursor.foreground': '#F8F8F2',
      'editorLineNumber.foreground': '#6272A4',
      'editorLineNumber.activeForeground': '#F8F8F2',
      'editorGutter.background': '#282A36',
      'editorIndentGuide.background1': '#44475A',
      'editorIndentGuide.activeBackground1': '#6272A4',
      'editorSuggestWidget.background': '#21222C',
      'editorSuggestWidget.border': '#44475A',
      'editorSuggestWidget.foreground': '#F8F8F2',
      'editorSuggestWidget.selectedBackground': '#44475A',
      'editorSuggestWidget.highlightForeground': '#8BE9FD',
      'editorHoverWidget.background': '#21222C',
      'editorHoverWidget.border': '#44475A',
    },
  },
  'xcode-light': {
    base: 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: '000000', background: 'FFFFFF' },
      { token: 'comment', foreground: '5D6C79', fontStyle: 'italic' },
      { token: 'comment.content', foreground: '5D6C79', fontStyle: 'italic' },
      { token: 'tag', foreground: '9B2393', fontStyle: 'bold' },
      { token: 'tag.html', foreground: '9B2393', fontStyle: 'bold' },
      { token: 'metatag', foreground: '9B2393' },
      { token: 'metatag.content', foreground: '0B4F79' },
      { token: 'delimiter', foreground: '5D6C79' },
      { token: 'delimiter.html', foreground: '5D6C79' },
      { token: 'attribute.name', foreground: '836C28' },
      { token: 'attribute.name.html', foreground: '836C28' },
      { token: 'attribute.value', foreground: 'C41A16' },
      { token: 'attribute.value.html', foreground: 'C41A16' },
      { token: 'string', foreground: 'C41A16' },
      { token: 'attribute.name.css', foreground: '0B4F79' },
      { token: 'attribute.value.css', foreground: '6C36A9' },
      { token: 'attribute.value.number.css', foreground: '1C00CF' },
      { token: 'attribute.value.unit.css', foreground: '1C00CF' },
      { token: 'attribute.value.hex.css', foreground: '6C36A9' },
      { token: 'tag.css', foreground: '9B2393' },
      { token: 'keyword', foreground: '9B2393', fontStyle: 'bold' },
      { token: 'number', foreground: '1C00CF' },
      { token: 'type', foreground: '0B4F79' },
    ],
    colors: {
      'editor.background': '#FFFFFF',
      'editor.foreground': '#000000',
      'editor.lineHighlightBackground': '#ECF5FF',
      'editor.selectionBackground': '#B4D8FD',
      'editor.inactiveSelectionBackground': '#DCEBFF',
      'editorCursor.foreground': '#000000',
      'editorLineNumber.foreground': '#A6A6A6',
      'editorLineNumber.activeForeground': '#262626',
      'editorGutter.background': '#FFFFFF',
      'editorIndentGuide.background1': '#ECECEC',
      'editorIndentGuide.activeBackground1': '#CFCFCF',
      'editorSuggestWidget.background': '#F6F6F6',
      'editorSuggestWidget.border': '#D4D4D4',
      'editorSuggestWidget.foreground': '#000000',
      'editorSuggestWidget.selectedBackground': '#D6EAFF',
      'editorSuggestWidget.highlightForeground': '#0B4F79',
      'editorHoverWidget.background': '#F6F6F6',
      'editorHoverWidget.border': '#D4D4D4',
    },
  },
  'github-light': {
    base: 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: '24292F', background: 'FFFFFF' },
      { token: 'comment', foreground: '6E7781', fontStyle: 'italic' },
      { token: 'comment.content', foreground: '6E7781', fontStyle: 'italic' },
      { token: 'tag', foreground: '116329' },
      { token: 'tag.html', foreground: '116329' },
      { token: 'metatag', foreground: 'CF222E' },
      { token: 'metatag.content', foreground: '0550AE' },
      { token: 'delimiter', foreground: '57606A' },
      { token: 'delimiter.html', foreground: '57606A' },
      { token: 'attribute.name', foreground: '0550AE' },
      { token: 'attribute.name.html', foreground: '0550AE' },
      { token: 'attribute.value', foreground: '0A3069' },
      { token: 'attribute.value.html', foreground: '0A3069' },
      { token: 'string', foreground: '0A3069' },
      { token: 'attribute.name.css', foreground: '0550AE' },
      { token: 'attribute.value.css', foreground: '0A3069' },
      { token: 'attribute.value.number.css', foreground: '0550AE' },
      { token: 'attribute.value.unit.css', foreground: 'CF222E' },
      { token: 'attribute.value.hex.css', foreground: '0550AE' },
      { token: 'tag.css', foreground: '116329' },
      { token: 'keyword', foreground: 'CF222E' },
      { token: 'number', foreground: '0550AE' },
      { token: 'type', foreground: '953800' },
    ],
    colors: {
      'editor.background': '#FFFFFF',
      'editor.foreground': '#24292F',
      'editor.lineHighlightBackground': '#F6F8FA',
      'editor.selectionBackground': '#B6E3FF',
      'editor.inactiveSelectionBackground': '#DCEEFF',
      'editorCursor.foreground': '#0969DA',
      'editorLineNumber.foreground': '#8C959F',
      'editorLineNumber.activeForeground': '#24292F',
      'editorGutter.background': '#FFFFFF',
      'editorIndentGuide.background1': '#EAECEF',
      'editorIndentGuide.activeBackground1': '#D0D7DE',
      'editorSuggestWidget.background': '#FFFFFF',
      'editorSuggestWidget.border': '#D0D7DE',
      'editorSuggestWidget.foreground': '#24292F',
      'editorSuggestWidget.selectedBackground': '#DDF4FF',
      'editorSuggestWidget.highlightForeground': '#0969DA',
      'editorHoverWidget.background': '#FFFFFF',
      'editorHoverWidget.border': '#D0D7DE',
    },
  },
}

/** 幂等注册全部自定义 Monaco 编辑器主题 */
export function registerMonacoEditorThemes(monaco: typeof Monaco): void {
  for (const [themeId, definition] of Object.entries(CUSTOM_THEME_DEFINITIONS)) {
    monaco.editor.defineTheme(themeId, definition)
  }
}

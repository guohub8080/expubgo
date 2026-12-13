/**
 * 本地草稿箱静态 JSON 节点树模型与双向 HTML 编译器。
 *
 * 设计要点：
 * - 单一真相源是纯 JSON 节点树（元素 + 文本），零服务器、零运行时 JS；
 * - 元素节点的 inline style 拆成结构化数组（prop / value / isImportant），
 *   可视化面板可直接勾选 display:flex、justify-content、align-items 以及类似 SectionEx 的 !important 标记；
 * - 导出最终静态 HTML 直接走 @guohub8080/expub-tool/static-html 的 serializeStaticHtml，
 *   确保产出的 HTML 纯净、标准、可直接粘贴或推送到微信公众号后台；
 * - 支持将任意静态 HTML 或 I_WechatArticle.jsx 无损解析回可拖拽编辑的节点树。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isFunction, isNil, isNotNil, isString } from 'es-toolkit/predicate'
import { serializeStaticHtml, type I_StaticHtmlNode, type T_StaticHtmlBody, type T_StaticHtmlChild } from '@guohub8080/expub-tool/static-html'

/** 结构化内联样式条目（支持 !important，等价于 SectionEx 的 important 声明） */
export interface I_DraftStyleEntry {
  /** CSS 属性名（kebab-case，如 display / justify-content / max-width） */
  prop: string
  /** CSS 属性值（如 flex / center / 330px） */
  value: string
  /** 是否输出 !important */
  isImportant?: boolean
}

/** 元素节点 */
export interface I_DraftElementNode {
  id: string
  kind: 'element'
  /** HTML / SVG 标签名（HTML 小写，SVG 驼峰保留） */
  tag: string
  /** 仅用于大纲辨识的可选备注名（不进最终 HTML 产物） */
  label?: string
  /** 结构化内联样式 */
  styles: I_DraftStyleEntry[]
  /** 除 style 外的 HTML/SVG 属性（如 src / alt / viewBox） */
  attrs: Record<string, string>
  /** 子节点 */
  children: T_DraftTreeNode[]
}

/** 纯文本节点 */
export interface I_DraftTextNode {
  id: string
  kind: 'text'
  text: string
}

export type T_DraftTreeNode = I_DraftElementNode | I_DraftTextNode

export type T_DropPosition = 'before' | 'inside' | 'after'

/** 微信公众号常用安全标签列表（用于可视化新建与标签切换） */
export interface I_WechatTagSpec {
  tag: string
  name: string
  isVoid?: boolean
  isContainer?: boolean
}

export const WECHAT_SAFE_TAGS: readonly I_WechatTagSpec[] = [
  { tag: 'section', name: '区块容器', isContainer: true },
  { tag: 'p', name: '段落', isContainer: true },
  { tag: 'span', name: '行内文字', isContainer: true },
  { tag: 'h1', name: '一级标题', isContainer: true },
  { tag: 'h2', name: '二级标题', isContainer: true },
  { tag: 'h3', name: '三级标题', isContainer: true },
  { tag: 'blockquote', name: '引用块', isContainer: true },
  { tag: 'ul', name: '无序列表', isContainer: true },
  { tag: 'ol', name: '有序列表', isContainer: true },
  { tag: 'li', name: '列表项', isContainer: true },
  { tag: 'strong', name: '加粗', isContainer: true },
  { tag: 'img', name: '图片', isVoid: true },
  { tag: 'hr', name: '分割线', isVoid: true },
  { tag: 'br', name: '换行', isVoid: true },
  { tag: 'svg', name: 'SVG 画布', isContainer: true },
] as const

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])
const FORBIDDEN_IMPORT_TAGS = new Set(['script', 'iframe', 'object', 'embed', 'style', 'link', 'meta'])

export function isVoidTag(tag: string): boolean {
  return VOID_TAGS.has(tag.toLowerCase())
}

export function createDraftNodeId(): string {
  if (isNotNil(globalThis.crypto) && isFunction(globalThis.crypto.randomUUID)) {
    return globalThis.crypto.randomUUID().slice(0, 12)
  }
  return `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

// ── 样式解析与序列化 ──

/** 把 CSS style 文本拆分为结构化条目（保留引号/括号内分号，识别 !important） */
export function parseStyleString(cssText: string): I_DraftStyleEntry[] {
  const entries: I_DraftStyleEntry[] = []
  const trimmed = cssText.trim()
  if (trimmed === '') return entries

  // 按顶层分号拆分（忽略引号与括号内的分号，如 data URI）
  const declarations: string[] = []
  let current = ''
  let quote: string | null = null
  let parenDepth = 0
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i]
    if (isNotNil(quote)) {
      current += ch
      if (ch === quote && trimmed[i - 1] !== '\\') quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      current += ch
      continue
    }
    if (ch === '(') {
      parenDepth += 1
      current += ch
      continue
    }
    if (ch === ')' && parenDepth > 0) {
      parenDepth -= 1
      current += ch
      continue
    }
    if (ch === ';' && parenDepth === 0) {
      declarations.push(current)
      current = ''
      continue
    }
    current += ch
  }
  if (current.trim() !== '') declarations.push(current)

  for (const decl of declarations) {
    const colonIndex = decl.indexOf(':')
    if (colonIndex <= 0) continue
    const prop = decl.slice(0, colonIndex).trim().toLowerCase()
    let value = decl.slice(colonIndex + 1).trim()
    if (prop === '' || value === '') continue
    let isImportant = false
    if (/\s*!important\s*$/i.test(value)) {
      isImportant = true
      value = value.replace(/\s*!important\s*$/i, '').trim()
    }
    if (value === '') continue
    // 同名属性后者覆盖前者（与浏览器 CSS 解析一致）
    const existingIndex = entries.findIndex((item) => item.prop === prop)
    const entry: I_DraftStyleEntry = isImportant ? { prop, value, isImportant: true } : { prop, value }
    if (existingIndex >= 0) entries[existingIndex] = entry
    else entries.push(entry)
  }

  return entries
}

/** 把结构化样式数组序列化为标准内联 style 文本（含 !important） */
export function serializeStyleEntries(styles: I_DraftStyleEntry[]): string {
  const parts: string[] = []
  for (const entry of styles) {
    const prop = entry.prop.trim()
    const value = entry.value.trim()
    if (prop === '' || value === '') continue
    parts.push(entry.isImportant === true ? `${prop}: ${value} !important;` : `${prop}: ${value};`)
  }
  return parts.join(' ')
}

export function getStyleEntry(styles: I_DraftStyleEntry[], prop: string): I_DraftStyleEntry | undefined {
  const key = prop.trim().toLowerCase()
  return styles.find((item) => item.prop.toLowerCase() === key)
}

export function setStyleEntry(
  styles: I_DraftStyleEntry[],
  prop: string,
  value: string,
  isImportant?: boolean,
): I_DraftStyleEntry[] {
  const key = prop.trim().toLowerCase()
  const trimmedVal = value.trim()
  if (key === '') return styles
  if (trimmedVal === '') {
    return styles.filter((item) => item.prop.toLowerCase() !== key)
  }
  const index = styles.findIndex((item) => item.prop.toLowerCase() === key)
  const prevImportant = index >= 0 ? styles[index].isImportant === true : false
  const nextImportant = isNotNil(isImportant) ? isImportant : prevImportant
  const nextEntry: I_DraftStyleEntry = nextImportant ? { prop: key, value: trimmedVal, isImportant: true } : { prop: key, value: trimmedVal }
  if (index >= 0) {
    const copy = [...styles]
    copy[index] = nextEntry
    return copy
  }
  return [...styles, nextEntry]
}

export function toggleStyleImportant(styles: I_DraftStyleEntry[], prop: string): I_DraftStyleEntry[] {
  const key = prop.trim().toLowerCase()
  return styles.map((item) => {
    if (item.prop.toLowerCase() !== key) return item
    return item.isImportant === true ? { prop: item.prop, value: item.value } : { prop: item.prop, value: item.value, isImportant: true }
  })
}

export function removeStyleEntry(styles: I_DraftStyleEntry[], prop: string): I_DraftStyleEntry[] {
  const key = prop.trim().toLowerCase()
  return styles.filter((item) => item.prop.toLowerCase() !== key)
}

// ── 节点树 ↔ staticHtml / HTML 双向转换 ──

function elementNodeToStaticHtml(node: I_DraftElementNode, isInjectEditorId: boolean): I_StaticHtmlNode {
  const attrs: Record<string, string> = {}
  for (const [key, val] of Object.entries(node.attrs)) {
    const cleanKey = key.trim()
    if (cleanKey === '' || cleanKey.toLowerCase() === 'style') continue
    attrs[cleanKey] = val
  }
  const styleText = serializeStyleEntries(node.styles)
  if (styleText !== '') {
    attrs['style'] = styleText
  }
  if (isInjectEditorId) {
    attrs['data-expub-node-id'] = node.id
  }

  const result: I_StaticHtmlNode = { tag: node.tag }
  if (Object.keys(attrs).length > 0) result.attrs = attrs
  if (!isVoidTag(node.tag) && node.children.length > 0) {
    result.children = node.children.map((child) =>
      child.kind === 'text' ? child.text : elementNodeToStaticHtml(child, isInjectEditorId),
    )
  }
  return result
}

/** 转为标准 expub-tool staticHtml 节点树（不含任何编辑器私有字段） */
export function draftNodesToStaticHtmlBody(nodes: T_DraftTreeNode[]): T_StaticHtmlBody {
  return nodes.map((node) => (node.kind === 'text' ? node.text : elementNodeToStaticHtml(node, false)))
}

/** 编译为纯净静态 HTML 成品（用于复制富文本、复制源码、导出发布） */
export function compileDraftNodesToHtml(nodes: T_DraftTreeNode[]): string {
  return serializeStaticHtml({ body: draftNodesToStaticHtmlBody(nodes) })
}

/** 编译为带节点定位标记的编辑画布 HTML（仅中栏画布点选高亮用，绝不进入复制/导出产物） */
export function compileDraftNodesToEditorHtml(nodes: T_DraftTreeNode[]): string {
  const body: T_StaticHtmlBody = nodes.map((node) =>
    node.kind === 'text' ? node.text : elementNodeToStaticHtml(node, true),
  )
  return serializeStaticHtml({ body })
}

/** 把标准 staticHtml 节点树导入为可编辑 JSON 节点树 */
export function staticHtmlBodyToDraftNodes(body: T_StaticHtmlBody): T_DraftTreeNode[] {
  const convert = (item: T_StaticHtmlChild): T_DraftTreeNode => {
    if (isString(item)) {
      return { id: createDraftNodeId(), kind: 'text', text: item }
    }
    const rawAttrs = defaultTo(item.attrs, {})
    const styles = isString(rawAttrs['style']) ? parseStyleString(rawAttrs['style']) : []
    const attrs: Record<string, string> = {}
    for (const [k, v] of Object.entries(rawAttrs)) {
      if (k.toLowerCase() === 'style' || k === 'data-expub-node-id') continue
      attrs[k] = v
    }
    return {
      id: createDraftNodeId(),
      kind: 'element',
      tag: item.tag,
      styles,
      attrs,
      children: defaultTo(item.children, []).map(convert),
    }
  }
  return body.map(convert)
}

/** 把任意静态 HTML 字符串解析为可拖拽编辑的 JSON 节点树（自动清洗危险标签与事件属性、保留 !important） */
export function htmlStringToDraftNodes(rawHtml: string): T_DraftTreeNode[] {
  const trimmed = rawHtml.trim()
  if (trimmed === '') return []
  if (!isFunction(globalThis.DOMParser)) return []

  const doc = new globalThis.DOMParser().parseFromString(trimmed, 'text/html')

  const walk = (domNode: ChildNode): T_DraftTreeNode | null => {
    if (domNode.nodeType === 3) {
      const text = defaultTo(domNode.textContent, '')
      // 丢弃纯换行缩进空白，保留有实际文字或空格的文本节点
      if (text.trim() === '' && /[\r\n]/.test(text)) return null
      if (text === '') return null
      return { id: createDraftNodeId(), kind: 'text', text }
    }
    if (domNode.nodeType !== 1) return null
    const el = domNode as Element
    const isSvg = el.namespaceURI === 'http://www.w3.org/2000/svg'
    const tag = isSvg ? el.tagName : el.tagName.toLowerCase()
    if (FORBIDDEN_IMPORT_TAGS.has(tag.toLowerCase())) return null

    let styles: I_DraftStyleEntry[] = []
    const attrs: Record<string, string> = {}
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name
      const lower = name.toLowerCase()
      if (lower.startsWith('on') || lower === 'data-expub-node-id') continue
      if (lower === 'style') {
        styles = parseStyleString(attr.value)
        continue
      }
      attrs[name] = attr.value
    }
    // 微信导出的 img[data-src] 自动补齐可见 src
    if (tag === 'img' && isNil(attrs['src']) && isNotNil(attrs['data-src'])) {
      attrs['src'] = attrs['data-src']
    }

    const children: T_DraftTreeNode[] = []
    if (!isVoidTag(tag)) {
      for (const child of Array.from(el.childNodes)) {
        const converted = walk(child)
        if (isNotNil(converted)) children.push(converted)
      }
    }

    return {
      id: createDraftNodeId(),
      kind: 'element',
      tag,
      styles,
      attrs,
      children,
    }
  }

  const result: T_DraftTreeNode[] = []
  for (const child of Array.from(doc.body.childNodes)) {
    const converted = walk(child)
    if (isNotNil(converted)) result.push(converted)
  }
  return result
}

// ── 树查找与不可变操作 ──

export function findNodeById(nodes: T_DraftTreeNode[], id: string): T_DraftTreeNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node
    if (node.kind === 'element') {
      const hit = findNodeById(node.children, id)
      if (isNotNil(hit)) return hit
    }
  }
  return void 0
}

export function isDescendantOf(nodes: T_DraftTreeNode[], ancestorId: string, candidateId: string): boolean {
  const ancestor = findNodeById(nodes, ancestorId)
  if (isNil(ancestor) || ancestor.kind !== 'element') return false
  return isNotNil(findNodeById(ancestor.children, candidateId))
}

export function updateNodeById(
  nodes: T_DraftTreeNode[],
  id: string,
  updater: (node: T_DraftTreeNode) => T_DraftTreeNode,
): T_DraftTreeNode[] {
  let isChanged = false
  const next = nodes.map((node) => {
    if (node.id === id) {
      isChanged = true
      return updater(node)
    }
    if (node.kind === 'element' && node.children.length > 0) {
      const nextChildren = updateNodeById(node.children, id, updater)
      if (nextChildren !== node.children) {
        isChanged = true
        return { ...node, children: nextChildren }
      }
    }
    return node
  })
  return isChanged ? next : nodes
}

export function cloneNodeWithNewIds(node: T_DraftTreeNode): T_DraftTreeNode {
  if (node.kind === 'text') {
    return { id: createDraftNodeId(), kind: 'text', text: node.text }
  }
  return {
    ...node,
    id: createDraftNodeId(),
    styles: node.styles.map((s) => ({ ...s })),
    attrs: { ...node.attrs },
    children: node.children.map(cloneNodeWithNewIds),
  }
}

export function removeNodeById(nodes: T_DraftTreeNode[], id: string): { next: T_DraftTreeNode[]; removed?: T_DraftTreeNode } {
  let removed: T_DraftTreeNode | undefined = void 0
  const walk = (list: T_DraftTreeNode[]): T_DraftTreeNode[] => {
    const out: T_DraftTreeNode[] = []
    for (const node of list) {
      if (node.id === id) {
        removed = node
        continue
      }
      if (node.kind === 'element') {
        const nextChildren = walk(node.children)
        out.push(nextChildren === node.children ? node : { ...node, children: nextChildren })
      } else {
        out.push(node)
      }
    }
    return out
  }
  const next = walk(nodes)
  return { next, removed }
}

export function insertNodeRelative(
  nodes: T_DraftTreeNode[],
  targetId: string,
  position: T_DropPosition,
  newNode: T_DraftTreeNode,
): T_DraftTreeNode[] {
  const walk = (list: T_DraftTreeNode[]): T_DraftTreeNode[] => {
    const out: T_DraftTreeNode[] = []
    for (const node of list) {
      if (node.id === targetId) {
        if (position === 'before') {
          out.push(newNode, node)
        } else if (position === 'after') {
          out.push(node, newNode)
        } else if (node.kind === 'element' && !isVoidTag(node.tag)) {
          out.push({ ...node, children: [...node.children, newNode] })
        } else {
          out.push(node, newNode)
        }
        continue
      }
      if (node.kind === 'element') {
        const nextChildren = walk(node.children)
        out.push(nextChildren === node.children ? node : { ...node, children: nextChildren })
      } else {
        out.push(node)
      }
    }
    return out
  }
  return walk(nodes)
}

export function appendChildNode(
  nodes: T_DraftTreeNode[],
  parentId: string | null,
  newNode: T_DraftTreeNode,
): T_DraftTreeNode[] {
  if (isNil(parentId)) return [...nodes, newNode]
  const target = findNodeById(nodes, parentId)
  if (isNil(target) || target.kind !== 'element' || isVoidTag(target.tag)) {
    return [...nodes, newNode]
  }
  return updateNodeById(nodes, parentId, (node) =>
    node.kind === 'element' ? { ...node, children: [...node.children, newNode] } : node,
  )
}

export function duplicateNodeById(nodes: T_DraftTreeNode[], id: string): { next: T_DraftTreeNode[]; clonedId?: string } {
  const original = findNodeById(nodes, id)
  if (isNil(original)) return { next: nodes }
  const cloned = cloneNodeWithNewIds(original)
  const next = insertNodeRelative(nodes, id, 'after', cloned)
  return { next, clonedId: cloned.id }
}

/** 拖拽移动节点（含防自嵌套校验） */
export function moveNode(
  nodes: T_DraftTreeNode[],
  sourceId: string,
  targetId: string,
  position: T_DropPosition,
): T_DraftTreeNode[] {
  if (sourceId === targetId) return nodes
  if (isDescendantOf(nodes, sourceId, targetId)) return nodes
  const { next: withoutSource, removed } = removeNodeById(nodes, sourceId)
  if (isNil(removed)) return nodes
  return insertNodeRelative(withoutSource, targetId, position, removed)
}

/** 同级上移 / 下移 */
export function nudgeNodeSibling(nodes: T_DraftTreeNode[], id: string, direction: -1 | 1): T_DraftTreeNode[] {
  const walk = (list: T_DraftTreeNode[]): T_DraftTreeNode[] => {
    const index = list.findIndex((item) => item.id === id)
    if (index >= 0) {
      const targetIndex = index + direction
      if (targetIndex < 0 || targetIndex >= list.length) return list
      const copy = [...list]
      const [item] = copy.splice(index, 1)
      copy.splice(targetIndex, 0, item)
      return copy
    }
    return list.map((node) => {
      if (node.kind !== 'element') return node
      const nextChildren = walk(node.children)
      return nextChildren === node.children ? node : { ...node, children: nextChildren }
    })
  }
  return walk(nodes)
}

// ── 节点预置模板 ──

export type T_PresetNodeKind =
  | 'section'
  | 'section-flex-center'
  | 'section-card'
  | 'p'
  | 'h2'
  | 'span'
  | 'img'
  | 'hr'
  | 'svg'

export interface I_NodePresetMeta {
  kind: T_PresetNodeKind
  label: string
  tag: string
  hint: string
}

export const NODE_PRESET_PALETTE: readonly I_NodePresetMeta[] = [
  { kind: 'section', label: 'section', tag: 'section', hint: '基础区块容器' },
  { kind: 'section-flex-center', label: 'Flex 居中', tag: 'section', hint: 'display:flex 水平垂直居中' },
  { kind: 'section-card', label: '圆角卡片', tag: 'section', hint: '带浅底、描边与内边距的卡片' },
  { kind: 'p', label: '段落 p', tag: 'p', hint: '正文段落文字' },
  { kind: 'h2', label: '标题 h2', tag: 'h2', hint: '章节小标题' },
  { kind: 'span', label: '行内 span', tag: 'span', hint: '行内高亮或标签文字' },
  { kind: 'img', label: '图片 img', tag: 'img', hint: '自适应宽度图片' },
  { kind: 'hr', label: '分割线 hr', tag: 'hr', hint: '细水平分割线' },
  { kind: 'svg', label: 'SVG 容器', tag: 'svg', hint: '空白 viewBox SVG 矢量画布' },
] as const

export function createPresetNode(kind: T_PresetNodeKind): I_DraftElementNode {
  switch (kind) {
    case 'section':
      return {
        id: createDraftNodeId(),
        kind: 'element',
        tag: 'section',
        label: '区块容器',
        styles: [
          { prop: 'box-sizing', value: 'border-box' },
          { prop: 'padding', value: '12px 16px' },
        ],
        attrs: {},
        children: [
          {
            id: createDraftNodeId(),
            kind: 'element',
            tag: 'p',
            styles: [
              { prop: 'margin', value: '0' },
              { prop: 'font-size', value: '15px' },
              { prop: 'line-height', value: '1.75' },
              { prop: 'color', value: '#334155' },
            ],
            attrs: {},
            children: [{ id: createDraftNodeId(), kind: 'text', text: '在这里填写区块正文内容…' }],
          },
        ],
      }
    case 'section-flex-center':
      return {
        id: createDraftNodeId(),
        kind: 'element',
        tag: 'section',
        label: 'Flex 居中容器',
        styles: [
          { prop: 'display', value: 'flex' },
          { prop: 'justify-content', value: 'center' },
          { prop: 'align-items', value: 'center' },
          { prop: 'gap', value: '10px' },
          { prop: 'padding', value: '16px' },
          { prop: 'border-radius', value: '10px' },
          { prop: 'background-color', value: '#f8fafc' },
          { prop: 'box-sizing', value: 'border-box' },
        ],
        attrs: {},
        children: [
          {
            id: createDraftNodeId(),
            kind: 'element',
            tag: 'span',
            styles: [
              { prop: 'font-size', value: '14px' },
              { prop: 'font-weight', value: '600' },
              { prop: 'color', value: '#0f172a' },
            ],
            attrs: {},
            children: [{ id: createDraftNodeId(), kind: 'text', text: 'Flex 居中元素' }],
          },
        ],
      }
    case 'section-card':
      return {
        id: createDraftNodeId(),
        kind: 'element',
        tag: 'section',
        label: '圆角卡片',
        styles: [
          { prop: 'padding', value: '18px 20px' },
          { prop: 'margin', value: '12px 0' },
          { prop: 'border', value: '1px solid #e2e8f0' },
          { prop: 'border-radius', value: '12px' },
          { prop: 'background-color', value: '#ffffff' },
          { prop: 'box-sizing', value: 'border-box' },
          { prop: 'max-width', value: '100%', isImportant: true },
        ],
        attrs: {},
        children: [
          {
            id: createDraftNodeId(),
            kind: 'element',
            tag: 'p',
            styles: [
              { prop: 'margin', value: '0 0 6px 0' },
              { prop: 'font-size', value: '16px' },
              { prop: 'font-weight', value: '600' },
              { prop: 'color', value: '#0f172a' },
            ],
            attrs: {},
            children: [{ id: createDraftNodeId(), kind: 'text', text: '卡片标题' }],
          },
          {
            id: createDraftNodeId(),
            kind: 'element',
            tag: 'p',
            styles: [
              { prop: 'margin', value: '0' },
              { prop: 'font-size', value: '14px' },
              { prop: 'line-height', value: '1.7' },
              { prop: 'color', value: '#475569' },
            ],
            attrs: {},
            children: [{ id: createDraftNodeId(), kind: 'text', text: '可在右侧节点面板修改边框、圆角、内边距与 !important 规则。' }],
          },
        ],
      }
    case 'p':
      return {
        id: createDraftNodeId(),
        kind: 'element',
        tag: 'p',
        styles: [
          { prop: 'margin', value: '10px 0' },
          { prop: 'font-size', value: '15px' },
          { prop: 'line-height', value: '1.8' },
          { prop: 'color', value: '#334155' },
        ],
        attrs: {},
        children: [{ id: createDraftNodeId(), kind: 'text', text: '新建段落文字，选中后可在右侧直接修改字号、行高与颜色。' }],
      }
    case 'h2':
      return {
        id: createDraftNodeId(),
        kind: 'element',
        tag: 'h2',
        styles: [
          { prop: 'margin', value: '18px 0 10px 0' },
          { prop: 'font-size', value: '19px' },
          { prop: 'font-weight', value: '700' },
          { prop: 'line-height', value: '1.4' },
          { prop: 'color', value: '#0f172a' },
        ],
        attrs: {},
        children: [{ id: createDraftNodeId(), kind: 'text', text: '章节小标题' }],
      }
    case 'span':
      return {
        id: createDraftNodeId(),
        kind: 'element',
        tag: 'span',
        styles: [
          { prop: 'display', value: 'inline-block' },
          { prop: 'padding', value: '2px 8px' },
          { prop: 'border-radius', value: '999px' },
          { prop: 'background-color', value: '#e0f2fe' },
          { prop: 'color', value: '#0369a1' },
          { prop: 'font-size', value: '12px' },
          { prop: 'font-weight', value: '600' },
        ],
        attrs: {},
        children: [{ id: createDraftNodeId(), kind: 'text', text: '行内标签' }],
      }
    case 'img':
      return {
        id: createDraftNodeId(),
        kind: 'element',
        tag: 'img',
        label: '图片',
        styles: [
          { prop: 'display', value: 'block' },
          { prop: 'width', value: '100%' },
          { prop: 'max-width', value: '100%', isImportant: true },
          { prop: 'height', value: 'auto' },
          { prop: 'border-radius', value: '8px' },
        ],
        attrs: {
          src: '',
          alt: '配图说明',
        },
        children: [],
      }
    case 'hr':
      return {
        id: createDraftNodeId(),
        kind: 'element',
        tag: 'hr',
        label: '分割线',
        styles: [
          { prop: 'border', value: 'none' },
          { prop: 'border-top', value: '1px solid #e2e8f0' },
          { prop: 'margin', value: '20px 0' },
        ],
        attrs: {},
        children: [],
      }
    case 'svg':
      return {
        id: createDraftNodeId(),
        kind: 'element',
        tag: 'svg',
        label: 'SVG 画布',
        styles: [
          { prop: 'display', value: 'block' },
          { prop: 'width', value: '100%' },
          { prop: 'max-width', value: '100%', isImportant: true },
        ],
        attrs: {
          viewBox: '0 0 600 120',
          xmlns: 'http://www.w3.org/2000/svg',
        },
        children: [
          {
            id: createDraftNodeId(),
            kind: 'element',
            tag: 'rect',
            label: '背景矩形',
            styles: [],
            attrs: {
              x: '0',
              y: '0',
              width: '600',
              height: '120',
              rx: '14',
              fill: '#f1f5f9',
            },
            children: [],
          },
        ],
      }
  }
}

/** 供快速体验用的示例排版节点树 */
export function createStarterSampleNodes(): T_DraftTreeNode[] {
  return [
    {
      id: createDraftNodeId(),
      kind: 'element',
      tag: 'section',
      label: '外层容器',
      styles: [
        { prop: 'padding', value: '8px 0' },
        { prop: 'box-sizing', value: 'border-box' },
        { prop: 'max-width', value: '100%', isImportant: true },
      ],
      attrs: {},
      children: [
        {
          id: createDraftNodeId(),
          kind: 'element',
          tag: 'section',
          label: '顶部居中胶囊',
          styles: [
            { prop: 'display', value: 'flex' },
            { prop: 'justify-content', value: 'center' },
            { prop: 'align-items', value: 'center' },
            { prop: 'gap', value: '8px' },
            { prop: 'padding', value: '10px 16px' },
            { prop: 'margin', value: '0 0 16px 0' },
            { prop: 'border-radius', value: '12px' },
            { prop: 'background-color', value: '#f0fdfa' },
            { prop: 'border', value: '1px solid #99f6e4' },
          ],
          attrs: {},
          children: [
            {
              id: createDraftNodeId(),
              kind: 'element',
              tag: 'span',
              label: '徽标文字',
              styles: [
                { prop: 'font-size', value: '13px' },
                { prop: 'font-weight', value: '600' },
                { prop: 'color', value: '#0f766e' },
                { prop: 'letter-spacing', value: '0.04em' },
              ],
              attrs: {},
              children: [{ id: createDraftNodeId(), kind: 'text', text: 'LOCAL DRAFT · FLEX 居中示例' }],
            },
          ],
        },
        createPresetNode('section-card'),
      ],
    },
  ]
}

/** 节点在大纲里的单行可读摘要 */
export function summarizeDraftNode(node: T_DraftTreeNode): string {
  if (node.kind === 'text') {
    const clean = node.text.trim()
    return clean === '' ? '(空白文本)' : clean.slice(0, 28)
  }
  if (isNotNil(node.label) && node.label.trim() !== '') return node.label.trim()
  const firstText = node.children.find((child): child is I_DraftTextNode => child.kind === 'text' && child.text.trim() !== '')
  if (isNotNil(firstText)) return firstText.text.trim().slice(0, 24)
  if (node.tag === 'img') return defaultTo(node.attrs['alt'], '图片')
  return node.tag
}

/** 统计整棵树里所有元素与带 !important 声明的数量 */
export function countTreeMetrics(nodes: T_DraftTreeNode[]): { elementCount: number; importantCount: number } {
  let elementCount = 0
  let importantCount = 0
  const walk = (list: T_DraftTreeNode[]) => {
    for (const node of list) {
      if (node.kind !== 'element') continue
      elementCount += 1
      for (const s of node.styles) {
        if (s.isImportant === true) importantCount += 1
      }
      walk(node.children)
    }
  }
  walk(nodes)
  return { elementCount, importantCount }
}

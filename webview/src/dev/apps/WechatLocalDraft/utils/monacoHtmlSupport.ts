/**
 * 为 Monaco HTML 编辑器补齐 VS Code 级智能提示与编辑体验：
 * 1. 标签名与 Emmet 缩写自动补全（section / p / img / section>p*2 / ul>li*3 / section.card）；
 * 2. 微信排版常用快捷代码段（section-flex / section-card / svg / animate / animateTransform）；
 * 3. 内联 style="..." 的实时 CSS 属性与属性值补全（display: flex / justify-content: center / !important 等）；
 * 4. 输入开始标签的闭合尖括号 `>` 时自动补全闭合标签（`<section>` → `<section>|</section>`）。
 */
import type * as Monaco from 'monaco-editor'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'

const VOID_HTML_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr',
])

const KNOWN_EMMET_TAGS = new Set([
  'section', 'div', 'p', 'span', 'a', 'img', 'br', 'hr',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'blockquote', 'strong', 'em', 'b', 'i', 'u', 'small', 'code', 'pre',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'figure', 'figcaption', 'header', 'footer', 'main', 'article', 'aside', 'nav',
  'svg', 'g', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path', 'text', 'tspan',
  'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'foreignObject',
  'animate', 'animateTransform', 'set',
])

interface I_StaticSnippet {
  label: string
  detail: string
  insertText: string
  documentation: string
  sortPrefix?: string
}

const HTML_SNIPPETS: readonly I_StaticSnippet[] = [
  {
    label: 'section',
    detail: 'Emmet · HTML 区块容器',
    insertText: '<section>$0</section>',
    documentation: '微信公众号最常用的块级容器标签',
    sortPrefix: '00',
  },
  {
    label: 'section-flex',
    detail: '微信排版 · Flex 居中容器',
    insertText: '<section style="display: flex; justify-content: ${1:center}; align-items: ${2:center}; gap: ${3:8px};">\n  $0\n</section>',
    documentation: 'display: flex 水平与垂直居中容器',
    sortPrefix: '01',
  },
  {
    label: 'section-card',
    detail: '微信排版 · 圆角卡片容器',
    insertText: '<section style="padding: ${1:16px 20px}; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; box-sizing: border-box; max-width: 100% !important;">\n  $0\n</section>',
    documentation: '带描边、圆角与 max-width !important 的卡片区块',
    sortPrefix: '01',
  },
  {
    label: 'p',
    detail: 'Emmet · 段落',
    insertText: '<p>$0</p>',
    documentation: '标准 HTML 段落标签',
    sortPrefix: '00',
  },
  {
    label: 'span',
    detail: 'Emmet · 行内文本',
    insertText: '<span>$0</span>',
    documentation: '行内文本容器标签',
    sortPrefix: '00',
  },
  {
    label: 'div',
    detail: 'Emmet · 块容器',
    insertText: '<div>$0</div>',
    documentation: '通用块级容器（微信内通常会被转为 section）',
    sortPrefix: '02',
  },
  {
    label: 'img',
    detail: 'Emmet · 自适应图片',
    insertText: '<img src="$1" alt="$2" style="display: block; width: 100%; max-width: 100% !important; height: auto;" />$0',
    documentation: '带微信宽度保护的图片标签',
    sortPrefix: '00',
  },
  {
    label: 'h1',
    detail: 'Emmet · 一级标题',
    insertText: '<h1>$0</h1>',
    documentation: '一级标题',
    sortPrefix: '02',
  },
  {
    label: 'h2',
    detail: 'Emmet · 二级标题',
    insertText: '<h2 style="margin: 18px 0 10px 0; font-size: 19px; font-weight: 700; color: #0f172a;">$0</h2>',
    documentation: '带常用公众号字号的二级标题',
    sortPrefix: '01',
  },
  {
    label: 'h3',
    detail: 'Emmet · 三级标题',
    insertText: '<h3>$0</h3>',
    documentation: '三级标题',
    sortPrefix: '02',
  },
  {
    label: 'ul',
    detail: 'Emmet · 无序列表',
    insertText: '<ul>\n  <li>$0</li>\n</ul>',
    documentation: '无序列表与首项',
    sortPrefix: '02',
  },
  {
    label: 'ol',
    detail: 'Emmet · 有序列表',
    insertText: '<ol>\n  <li>$0</li>\n</ol>',
    documentation: '有序列表与首项',
    sortPrefix: '02',
  },
  {
    label: 'li',
    detail: 'Emmet · 列表项',
    insertText: '<li>$0</li>',
    documentation: '列表项',
    sortPrefix: '02',
  },
  {
    label: 'blockquote',
    detail: 'Emmet · 引用块',
    insertText: '<blockquote style="margin: 12px 0; padding: 10px 14px; border-left: 3px solid #cbd5e1; background-color: #f8fafc; color: #475569;">\n  $0\n</blockquote>',
    documentation: '微信常用浅底竖线引用块',
    sortPrefix: '02',
  },
  {
    label: 'strong',
    detail: 'Emmet · 加粗文本',
    insertText: '<strong>$0</strong>',
    documentation: '强调加粗文本',
    sortPrefix: '02',
  },
  {
    label: 'hr',
    detail: 'Emmet · 细分割线',
    insertText: '<hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />$0',
    documentation: '干净的 1px 水平分割线',
    sortPrefix: '01',
  },
  {
    label: 'br',
    detail: 'Emmet · 换行',
    insertText: '<br />',
    documentation: '单行强制换行',
    sortPrefix: '02',
  },
  {
    label: 'svg',
    detail: 'Emmet · 微信 SVG 画布',
    insertText: '<svg viewBox="0 0 ${1:600} ${2:240}" xmlns="http://www.w3.org/2000/svg" style="display: block; width: 100%; max-width: 100% !important;">\n  $0\n</svg>',
    documentation: '带 viewBox 与宽度保护的 SVG 根节点',
    sortPrefix: '01',
  },
  {
    label: 'foreignObject',
    detail: 'SVG · foreignObject 嵌入层',
    insertText: '<foreignObject x="${1:0}" y="${2:0}" width="${3:600}" height="${4:240}">\n  $0\n</foreignObject>',
    documentation: '在 SVG 内部承载 HTML 内容',
    sortPrefix: '02',
  },
  {
    label: 'animate',
    detail: 'SMIL · animate 动画',
    insertText: '<animate attributeName="${1:opacity}" from="${2:0}" to="${3:1}" dur="${4:0.6s}" begin="${5:0s}" fill="freeze" />',
    documentation: 'W3C SMIL 属性动画标签',
    sortPrefix: '02',
  },
  {
    label: 'animateTransform',
    detail: 'SMIL · animateTransform 变换动画',
    insertText: '<animateTransform attributeName="transform" type="${1:translate}" from="${2:0 0}" to="${3:0 -40}" dur="${4:0.8s}" begin="${5:0s}" fill="freeze" />',
    documentation: 'W3C SMIL 变换动画标签（每个需包在独立 <g> 上）',
    sortPrefix: '02',
  },
  {
    label: '!',
    detail: 'Emmet · 微信基础单页骨架',
    insertText: '<section style="box-sizing: border-box; max-width: 100% !important; font-size: 15px; line-height: 1.75; color: #334155;">\n  $0\n</section>',
    documentation: '快速起手一个标准微信排版根容器',
    sortPrefix: '00',
  },
] as const

// ── 内联 style="..." 的 CSS 属性与值词典（补齐 Monaco html.worker 缺失的嵌入式 CSS 提示）──

interface I_CssPropDef {
  prop: string
  detail: string
  values?: readonly string[]
}

const INLINE_CSS_PROPS: readonly I_CssPropDef[] = [
  { prop: 'display', detail: '显示与布局模式', values: ['flex', 'inline-flex', 'block', 'inline-block', 'inline', 'grid', 'none'] },
  { prop: 'flex-direction', detail: 'Flex 主轴方向', values: ['row', 'column', 'row-reverse', 'column-reverse'] },
  { prop: 'justify-content', detail: 'Flex 主轴对齐', values: ['center', 'flex-start', 'flex-end', 'space-between', 'space-around', 'space-evenly'] },
  { prop: 'align-items', detail: 'Flex 交叉轴对齐', values: ['center', 'flex-start', 'flex-end', 'stretch', 'baseline'] },
  { prop: 'align-self', detail: '子项交叉轴对齐', values: ['auto', 'center', 'flex-start', 'flex-end', 'stretch'] },
  { prop: 'flex-wrap', detail: 'Flex 换行方式', values: ['nowrap', 'wrap', 'wrap-reverse'] },
  { prop: 'flex', detail: 'Flex 伸缩简写', values: ['1', 'none', '0 0 auto', '1 1 0%'] },
  { prop: 'flex-shrink', detail: 'Flex 缩小系数', values: ['0', '1'] },
  { prop: 'flex-grow', detail: 'Flex 放大系数', values: ['0', '1'] },
  { prop: 'gap', detail: 'Flex / Grid 间距', values: ['4px', '8px', '12px', '16px', '20px'] },
  { prop: 'width', detail: '元素宽度', values: ['100%', 'auto', 'fit-content'] },
  { prop: 'max-width', detail: '最大宽度', values: ['100%', '100% !important', 'none'] },
  { prop: 'min-width', detail: '最小宽度', values: ['0', '100%'] },
  { prop: 'height', detail: '元素高度', values: ['auto', '100%'] },
  { prop: 'max-height', detail: '最大高度', values: ['none', '100%'] },
  { prop: 'min-height', detail: '最小高度', values: ['0', '100%'] },
  { prop: 'padding', detail: '内边距', values: ['0', '8px 12px', '12px 16px', '16px 20px'] },
  { prop: 'padding-top', detail: '上内边距' },
  { prop: 'padding-right', detail: '右内边距' },
  { prop: 'padding-bottom', detail: '下内边距' },
  { prop: 'padding-left', detail: '左内边距' },
  { prop: 'margin', detail: '外边距', values: ['0', '0 auto', '12px 0', '16px 0'] },
  { prop: 'margin-top', detail: '上外边距' },
  { prop: 'margin-right', detail: '右外边距' },
  { prop: 'margin-bottom', detail: '下外边距' },
  { prop: 'margin-left', detail: '左外边距' },
  { prop: 'box-sizing', detail: '盒模型计算方式', values: ['border-box', 'content-box'] },
  { prop: 'position', detail: '定位方式', values: ['relative', 'absolute', 'static'] },
  { prop: 'top', detail: '顶偏移' },
  { prop: 'right', detail: '右偏移' },
  { prop: 'bottom', detail: '底偏移' },
  { prop: 'left', detail: '左偏移' },
  { prop: 'z-index', detail: '层叠顺序' },
  { prop: 'overflow', detail: '溢出处理', values: ['hidden', 'visible', 'auto', 'scroll'] },
  { prop: 'overflow-x', detail: '水平溢出处理', values: ['hidden', 'auto', 'scroll', 'visible'] },
  { prop: 'overflow-y', detail: '垂直溢出处理', values: ['hidden', 'auto', 'scroll', 'visible'] },
  { prop: 'color', detail: '文字颜色', values: ['#0f172a', '#334155', '#475569', '#64748b', '#ffffff', 'inherit'] },
  { prop: 'background', detail: '背景简写', values: ['transparent', '#ffffff', '#f8fafc', 'linear-gradient(135deg, #f8fafc, #e2e8f0)'] },
  { prop: 'background-color', detail: '背景颜色', values: ['transparent', '#ffffff', '#f8fafc', '#f1f5f9', '#0f172a'] },
  { prop: 'background-image', detail: '背景图片 / 渐变', values: ['url()', 'linear-gradient(to bottom, #ffffff, #f8fafc)'] },
  { prop: 'background-size', detail: '背景图尺寸', values: ['cover', 'contain', '100% 100%', '100% auto'] },
  { prop: 'background-position', detail: '背景图位置', values: ['center', 'top', 'bottom', 'left', 'right'] },
  { prop: 'background-repeat', detail: '背景图重复', values: ['no-repeat', 'repeat', 'repeat-x', 'repeat-y'] },
  { prop: 'font-size', detail: '字号', values: ['12px', '13px', '14px', '15px', '16px', '18px', '20px'] },
  { prop: 'font-weight', detail: '字重', values: ['400', '500', '600', '700', 'bold', 'normal'] },
  { prop: 'font-family', detail: '字体族' },
  { prop: 'line-height', detail: '行高', values: ['1.4', '1.6', '1.75', '1.8', '2'] },
  { prop: 'letter-spacing', detail: '字间距', values: ['0', '0.02em', '0.05em', '1px', '2px'] },
  { prop: 'text-align', detail: '文本对齐', values: ['left', 'center', 'right', 'justify'] },
  { prop: 'text-decoration', detail: '文本装饰', values: ['none', 'underline', 'line-through'] },
  { prop: 'text-indent', detail: '首行缩进', values: ['0', '2em'] },
  { prop: 'white-space', detail: '空白与换行', values: ['normal', 'nowrap', 'pre-wrap', 'pre-line'] },
  { prop: 'word-break', detail: '断词规则', values: ['break-all', 'break-word', 'keep-all', 'normal'] },
  { prop: 'overflow-wrap', detail: '长词换行', values: ['break-word', 'anywhere', 'normal'] },
  { prop: 'border', detail: '边框简写', values: ['none', '1px solid #e2e8f0', '1px dashed #cbd5e1'] },
  { prop: 'border-top', detail: '上边框', values: ['1px solid #e2e8f0', 'none'] },
  { prop: 'border-right', detail: '右边框', values: ['1px solid #e2e8f0', 'none'] },
  { prop: 'border-bottom', detail: '下边框', values: ['1px solid #e2e8f0', 'none'] },
  { prop: 'border-left', detail: '左边框', values: ['3px solid #cbd5e1', '1px solid #e2e8f0', 'none'] },
  { prop: 'border-radius', detail: '圆角半径', values: ['4px', '8px', '12px', '16px', '999px', '50%'] },
  { prop: 'border-style', detail: '边框线型', values: ['solid', 'dashed', 'dotted', 'none'] },
  { prop: 'box-shadow', detail: '盒阴影', values: ['none', '0 2px 8px rgba(0, 0, 0, 0.08)', '0 4px 16px rgba(15, 23, 42, 0.08)'] },
  { prop: 'opacity', detail: '不透明度', values: ['1', '0.8', '0.5', '0'] },
  { prop: 'transform', detail: 'CSS 变换', values: ['none', 'translateY(0)', 'scale(1)', 'rotate(0deg)'] },
  { prop: 'transform-origin', detail: '变换原点', values: ['center', 'top left', 'top center', 'bottom center'] },
  { prop: 'vertical-align', detail: '垂直对齐', values: ['middle', 'top', 'bottom', 'baseline'] },
  { prop: 'visibility', detail: '可见性', values: ['visible', 'hidden'] },
  { prop: 'pointer-events', detail: '指针事件响应', values: ['none', 'auto', 'painted', 'visiblePainted'] },
  { prop: 'user-select', detail: '文本选择控制', values: ['none', 'text', 'auto'] },
  { prop: 'aspect-ratio', detail: '宽高比', values: ['16 / 9', '4 / 3', '1 / 1', '2.35 / 1'] },
  { prop: 'object-fit', detail: '替换元素适应方式', values: ['cover', 'contain', 'fill', 'none'] },
] as const

const CSS_PROP_MAP = new Map<string, I_CssPropDef>(INLINE_CSS_PROPS.map((item) => [item.prop, item]))

interface I_ParsedAtom {
  tag: string
  id?: string
  classes: string[]
  text?: string
  count: number
}

function parseEmmetAtom(segment: string): I_ParsedAtom | null {
  const m = /^([a-zA-Z][a-zA-Z0-9]*)(?:#([a-zA-Z0-9_-]+))?((?:\.[a-zA-Z0-9_-]+)*)(?:\{([^{}]*)\})?(?:\*([1-9]\d?))?$/.exec(segment)
  if (isNil(m)) return null
  const tag = m[1]
  if (!KNOWN_EMMET_TAGS.has(tag) && !KNOWN_EMMET_TAGS.has(tag.toLowerCase())) return null
  const classes = m[3] !== '' ? m[3].split('.').filter((c) => c !== '') : []
  const count = isNotNil(m[5]) ? Math.min(20, parseInt(m[5], 10)) : 1
  return {
    tag,
    ...(isNotNil(m[2]) ? { id: m[2] } : {}),
    classes,
    ...(isNotNil(m[4]) ? { text: m[4] } : {}),
    count,
  }
}

function renderEmmetChain(atoms: I_ParsedAtom[], depth: number, tabStopCounter: { n: number }): string {
  const [head, ...rest] = atoms
  if (isNil(head)) return ''
  const indent = '  '.repeat(depth)
  const attrParts: string[] = []
  if (isNotNil(head.id)) attrParts.push(`id="${head.id}"`)
  if (head.classes.length > 0) attrParts.push(`class="${head.classes.join(' ')}"`)
  if (head.tag.toLowerCase() === 'img') attrParts.push(`src="$${tabStopCounter.n++}" alt="$${tabStopCounter.n++}"`)
  const attrsStr = attrParts.length > 0 ? ` ${attrParts.join(' ')}` : ''
  const isVoid = VOID_HTML_TAGS.has(head.tag.toLowerCase())

  const lines: string[] = []
  for (let i = 0; i < head.count; i += 1) {
    if (isVoid) {
      lines.push(`${indent}<${head.tag}${attrsStr} />`)
    } else if (rest.length > 0) {
      const inner = renderEmmetChain(rest, depth + 1, tabStopCounter)
      lines.push(`${indent}<${head.tag}${attrsStr}>\n${inner}\n${indent}</${head.tag}>`)
    } else if (isNotNil(head.text)) {
      lines.push(`${indent}<${head.tag}${attrsStr}>${head.text}</${head.tag}>`)
    } else {
      const stop = head.count === 1 && tabStopCounter.n === 1 ? '$0' : `$${tabStopCounter.n++}`
      lines.push(`${indent}<${head.tag}${attrsStr}>${stop}</${head.tag}>`)
    }
  }
  return lines.join('\n')
}

function expandEmmetAbbreviation(abbr: string): string | null {
  if (abbr === '' || abbr.length > 80) return null
  if (!/[>#.*{}]/.test(abbr)) return null
  const segments = abbr.split('>')
  if (segments.length === 0 || segments.length > 6) return null
  const atoms: I_ParsedAtom[] = []
  for (const seg of segments) {
    const atom = parseEmmetAtom(seg)
    if (isNil(atom)) return null
    atoms.push(atom)
  }
  return renderEmmetChain(atoms, 0, { n: 1 })
}

/** 若光标位于 `<tag ... style="...` 内部，返回从 `style="` 起始到光标之间的 CSS 片段；否则返回 null */
function extractInlineStyleContext(textBeforeCursor: string): string | null {
  const lastOpen = textBeforeCursor.lastIndexOf('<')
  const lastClose = textBeforeCursor.lastIndexOf('>')
  if (lastOpen <= lastClose) return null
  const insideTag = textBeforeCursor.slice(lastOpen)
  const doubleQuoteMatch = /\bstyle\s*=\s*"([^"]*)$/i.exec(insideTag)
  if (isNotNil(doubleQuoteMatch)) return doubleQuoteMatch[1]
  const singleQuoteMatch = /\bstyle\s*=\s*'([^']*)$/i.exec(insideTag)
  if (isNotNil(singleQuoteMatch)) return singleQuoteMatch[1]
  return null
}

function isInsideOpenTag(textBeforeCursor: string): boolean {
  const lastOpen = textBeforeCursor.lastIndexOf('<')
  const lastClose = textBeforeCursor.lastIndexOf('>')
  return lastOpen > lastClose
}

function provideInlineStyleCompletions(
  monaco: typeof Monaco,
  position: Monaco.Position,
  styleTextBeforeCursor: string,
): Monaco.languages.CompletionItem[] {
  const lastSemi = styleTextBeforeCursor.lastIndexOf(';')
  const currentDecl = styleTextBeforeCursor.slice(lastSemi + 1)
  const colonIdx = currentDecl.indexOf(':')

  // 正在输入 CSS 属性名（还没有冒号）
  if (colonIdx === -1) {
    const tokenMatch = /([a-zA-Z-]*)$/.exec(currentDecl)
    const typed = isNotNil(tokenMatch) ? tokenMatch[1] : ''
    const startCol = position.column - typed.length
    const range: Monaco.IRange = {
      startLineNumber: position.lineNumber,
      endLineNumber: position.lineNumber,
      startColumn: startCol,
      endColumn: position.column,
    }
    const lower = typed.toLowerCase()
    return INLINE_CSS_PROPS
      .filter((item) => lower === '' || item.prop.includes(lower))
      .map((item, idx) => ({
        label: item.prop,
        kind: monaco.languages.CompletionItemKind.Property,
        detail: item.detail,
        insertText: `${item.prop}: $0;`,
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        range,
        sortText: `${item.prop.startsWith(lower) ? '0' : '1'}${String(idx).padStart(3, '0')}`,
        ...(isNotNil(item.values) && item.values.length > 0
          ? { command: { id: 'editor.action.triggerSuggest', title: '触发 CSS 属性值建议' } }
          : {}),
      }))
  }

  // 正在输入 CSS 属性值（冒号之后）
  const propName = currentDecl.slice(0, colonIdx).trim().toLowerCase()
  const valuePrefix = currentDecl.slice(colonIdx + 1)
  const wordMatch = /([!a-zA-Z0-9#%_.-]*)$/.exec(valuePrefix)
  const typedVal = isNotNil(wordMatch) ? wordMatch[1] : ''
  const startCol = position.column - typedVal.length
  const range: Monaco.IRange = {
    startLineNumber: position.lineNumber,
    endLineNumber: position.lineNumber,
    startColumn: startCol,
    endColumn: position.column,
  }

  const items: Monaco.languages.CompletionItem[] = []
  const propDef = CSS_PROP_MAP.get(propName)
  if (isNotNil(propDef?.values)) {
    const lowerVal = typedVal.toLowerCase()
    propDef.values.forEach((val, idx) => {
      if (lowerVal === '' || val.toLowerCase().includes(lowerVal)) {
        items.push({
          label: val,
          kind: monaco.languages.CompletionItemKind.Value,
          detail: `${propName} 常用值`,
          insertText: val,
          range,
          sortText: `0${String(idx).padStart(2, '0')}`,
        })
      }
    })
  }

  // 任何属性值输入 `!` 时提示 `!important`
  if (typedVal.startsWith('!') || valuePrefix.trim() !== '') {
    items.push({
      label: '!important',
      kind: monaco.languages.CompletionItemKind.Keyword,
      detail: '强制高优先级（对应 SectionEx.important）',
      insertText: '!important',
      range,
      sortText: typedVal.startsWith('!') ? '000' : '999',
    })
  }

  return items
}

let isHtmlEnhancementRegistered = false

/** 幂等注册 Monaco 的 VS Code HTML / Emmet / Inline CSS 提示增强 */
export function registerMonacoHtmlEnhancements(monaco: typeof Monaco): void {
  if (isHtmlEnhancementRegistered) return
  isHtmlEnhancementRegistered = true

  const htmlLang = (monaco.languages as unknown as {
    html?: {
      htmlDefaults?: {
        setOptions: (opts: Record<string, unknown>) => void
      }
    }
  }).html
  if (isNotNil(htmlLang?.htmlDefaults)) {
    htmlLang.htmlDefaults.setOptions({
      suggest: { html5: true },
      format: {
        tabSize: 2,
        insertSpaces: true,
        wrapLineLength: 120,
        indentInnerHtml: true,
        preserveNewLines: true,
        endWithNewline: false,
      },
    })
  }

  monaco.languages.registerCompletionItemProvider('html', {
    triggerCharacters: [
      '>', '.', '#', '*', '}', ':', ';', '"', "'", ' ', '!', '-',
      '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
    ],
    provideCompletionItems(model, position) {
      const textUntilPosition = model.getValueInRange({
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      })

      // 1. 若在 style="..." 内，提供即时 CSS 属性与值补全
      const inlineStyleCtx = extractInlineStyleContext(textUntilPosition)
      if (isNotNil(inlineStyleCtx)) {
        return {
          suggestions: provideInlineStyleCompletions(monaco, position, inlineStyleCtx),
        }
      }

      // 2. 其他 `<tag ...>` 内部由 Monaco 原生 HTML worker 负责属性补全
      if (isInsideOpenTag(textUntilPosition)) {
        return { suggestions: [] }
      }

      // 3. 普通 HTML 正文区：Emmet 复合缩写与常用标签片段
      const linePrefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1)
      const abbrMatch = /([a-zA-Z!][a-zA-Z0-9>#.*{}_-]*)$/.exec(linePrefix)
      if (isNil(abbrMatch)) {
        return { suggestions: [] }
      }

      const rawToken = abbrMatch[1]
      const startCol = position.column - rawToken.length
      const range: Monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: startCol,
        endColumn: position.column,
      }

      const suggestions: Monaco.languages.CompletionItem[] = []

      const expanded = expandEmmetAbbreviation(rawToken)
      if (isNotNil(expanded)) {
        const preview = expanded.replace(/\$\d+/g, '')
        suggestions.push({
          label: rawToken,
          kind: monaco.languages.CompletionItemKind.Snippet,
          detail: 'Emmet 展开',
          documentation: { value: `\`\`\`html\n${preview}\n\`\`\`` },
          insertText: expanded,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          filterText: rawToken,
          range,
          sortText: '000',
        })
      }

      if (!/[>*{}]/.test(rawToken)) {
        const lower = rawToken.toLowerCase()
        for (const item of HTML_SNIPPETS) {
          if (item.label.toLowerCase().startsWith(lower) || item.label.toLowerCase().includes(lower)) {
            suggestions.push({
              label: item.label,
              kind: monaco.languages.CompletionItemKind.Snippet,
              detail: item.detail,
              documentation: item.documentation,
              insertText: item.insertText,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              range,
              sortText: `${defaultTo(item.sortPrefix, '05')}_${item.label}`,
            })
          }
        }
      }

      return { suggestions }
    },
  })
}

/**
 * 为编辑器挂载 VS Code 风格的 HTML 自动闭合标签：
 * 键入 `<section>` 的末尾 `>` 时自动插入 `</section>`，并将光标停在两标签中间。
 */
export function attachHtmlAutoCloseTag(
  editor: Monaco.editor.IStandaloneCodeEditor,
  monaco: typeof Monaco,
): Monaco.IDisposable {
  return editor.onDidChangeModelContent((event) => {
    if (event.isUndoing || event.isRedoing || event.changes.length !== 1) return
    const change = event.changes[0]
    if (change.text !== '>') return

    const model = editor.getModel()
    if (isNil(model) || model.getLanguageId() !== 'html') return

    const lineNumber = change.range.startLineNumber
    const afterCol = change.range.startColumn + 1
    const textBefore = model.getValueInRange({
      startLineNumber: Math.max(1, lineNumber - 4),
      startColumn: 1,
      endLineNumber: lineNumber,
      endColumn: afterCol,
    })

    if (textBefore.endsWith('/>') || textBefore.endsWith('-->')) return
    const openMatch = /<([a-zA-Z][a-zA-Z0-9:-]*)(?:\s[^<>]*)?>$/.exec(textBefore)
    if (isNil(openMatch)) return

    const tagName = openMatch[1]
    if (VOID_HTML_TAGS.has(tagName.toLowerCase())) return

    const lineRest = model.getLineContent(lineNumber).slice(afterCol - 1)
    if (lineRest.startsWith(`</${tagName}>`)) return

    const insertPos = new monaco.Position(lineNumber, afterCol)
    editor.executeEdits('html-auto-close-tag', [
      {
        range: new monaco.Range(lineNumber, afterCol, lineNumber, afterCol),
        text: `</${tagName}>`,
        forceMoveMarkers: false,
      },
    ])
    editor.setPosition(insertPos)
  })
}

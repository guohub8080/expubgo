/**
 * 为 Monaco HTML 编辑器补齐 VS Code 级智能提示与编辑体验：
 * 1. 标签名与 Emmet 缩写自动补全（section / p / img / section>p*2 / ul>li*3 / section.card）；
 * 2. 微信排版常用快捷代码段（section-flex / section-card / svg / animate / animateTransform）；
 * 3. 内联 style="..." 与 <style>...</style> 块内的实时 CSS 属性、值、!important 与 Emmet CSS 缩写（df / jcc / aic / mw100 等）；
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
  'figure', 'figcaption', 'header', 'footer', 'main', 'article', 'aside', 'nav', 'style',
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
    label: 'style',
    detail: 'Emmet · CSS 样式块',
    insertText: '<style>\n  $0\n</style>',
    documentation: '内嵌样式块（支持完整 CSS 补全）',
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

// ── CSS 属性、值与 Emmet CSS 缩写词典（同时服务内联 style="..." 与 <style>...</style>）──

interface I_CssPropDef {
  prop: string
  detail: string
  values?: readonly string[]
}

const CSS_PROPS: readonly I_CssPropDef[] = [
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
  { prop: 'grid-template-columns', detail: 'Grid 列轨道', values: ['repeat(2, 1fr)', 'repeat(3, 1fr)', '1fr 1fr'] },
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
  { prop: 'position', detail: '定位方式', values: ['relative', 'absolute', 'static', 'sticky'] },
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
  { prop: 'border-color', detail: '边框颜色' },
  { prop: 'border-width', detail: '边框宽度', values: ['1px', '2px', '0'] },
  { prop: 'border-style', detail: '边框线型', values: ['solid', 'dashed', 'dotted', 'none'] },
  { prop: 'border-radius', detail: '圆角半径', values: ['4px', '8px', '12px', '16px', '999px', '50%'] },
  { prop: 'border-collapse', detail: '表格边框合并', values: ['collapse', 'separate'] },
  { prop: 'box-shadow', detail: '盒阴影', values: ['none', '0 2px 8px rgba(0, 0, 0, 0.08)', '0 4px 16px rgba(15, 23, 42, 0.08)'] },
  { prop: 'opacity', detail: '不透明度', values: ['1', '0.8', '0.5', '0'] },
  { prop: 'transform', detail: 'CSS 变换', values: ['none', 'translateY(0)', 'scale(1)', 'rotate(0deg)'] },
  { prop: 'transform-origin', detail: '变换原点', values: ['center', 'top left', 'top center', 'bottom center'] },
  { prop: 'transition', detail: '过渡动画', values: ['all 0.2s ease', 'opacity 0.2s ease'] },
  { prop: 'animation', detail: '关键帧动画' },
  { prop: 'filter', detail: '滤镜', values: ['none', 'blur(4px)', 'drop-shadow(0 2px 4px rgba(0,0,0,0.12))'] },
  { prop: 'clip-path', detail: '裁切路径' },
  { prop: 'vertical-align', detail: '垂直对齐', values: ['middle', 'top', 'bottom', 'baseline'] },
  { prop: 'visibility', detail: '可见性', values: ['visible', 'hidden'] },
  { prop: 'pointer-events', detail: '指针事件响应', values: ['none', 'auto', 'painted', 'visiblePainted'] },
  { prop: 'user-select', detail: '文本选择控制', values: ['none', 'text', 'auto'] },
  { prop: 'cursor', detail: '鼠标样式', values: ['pointer', 'default', 'not-allowed'] },
  { prop: 'aspect-ratio', detail: '宽高比', values: ['16 / 9', '4 / 3', '1 / 1', '2.35 / 1'] },
  { prop: 'object-fit', detail: '替换元素适应方式', values: ['cover', 'contain', 'fill', 'none'] },
  { prop: 'list-style', detail: '列表标记样式', values: ['none', 'disc', 'decimal'] },
  { prop: 'fill', detail: 'SVG 填充色', values: ['none', 'currentColor', '#ffffff', '#0f172a'] },
  { prop: 'stroke', detail: 'SVG 描边色', values: ['none', 'currentColor', '#e2e8f0'] },
  { prop: 'stroke-width', detail: 'SVG 描边宽度', values: ['1', '1.5', '2'] },
  { prop: 'stroke-dasharray', detail: 'SVG 虚线样式', values: ['4 4', '8 4', 'none'] },
  { prop: 'stroke-linecap', detail: 'SVG 线帽样式', values: ['round', 'butt', 'square'] },
  { prop: 'stroke-linejoin', detail: 'SVG 拐角样式', values: ['round', 'miter', 'bevel'] },
] as const

const CSS_EMMET_SHORTHANDS: readonly { label: string; detail: string; insertText: string }[] = [
  { label: 'df', detail: 'Emmet CSS · display: flex;', insertText: 'display: flex;' },
  { label: 'jcc', detail: 'Emmet CSS · justify-content: center;', insertText: 'justify-content: center;' },
  { label: 'jcsb', detail: 'Emmet CSS · justify-content: space-between;', insertText: 'justify-content: space-between;' },
  { label: 'aic', detail: 'Emmet CSS · align-items: center;', insertText: 'align-items: center;' },
  { label: 'fdc', detail: 'Emmet CSS · flex-direction: column;', insertText: 'flex-direction: column;' },
  { label: 'tac', detail: 'Emmet CSS · text-align: center;', insertText: 'text-align: center;' },
  { label: 'm0', detail: 'Emmet CSS · margin: 0;', insertText: 'margin: 0;' },
  { label: 'p0', detail: 'Emmet CSS · padding: 0;', insertText: 'padding: 0;' },
  { label: 'w100', detail: 'Emmet CSS · width: 100%;', insertText: 'width: 100%;' },
  { label: 'h100', detail: 'Emmet CSS · height: 100%;', insertText: 'height: 100%;' },
  { label: 'mw100', detail: '微信保护 · max-width: 100% !important;', insertText: 'max-width: 100% !important;' },
  { label: 'bxb', detail: 'Emmet CSS · box-sizing: border-box;', insertText: 'box-sizing: border-box;' },
  { label: 'oh', detail: 'Emmet CSS · overflow: hidden;', insertText: 'overflow: hidden;' },
  { label: 'posr', detail: 'Emmet CSS · position: relative;', insertText: 'position: relative;' },
  { label: 'posa', detail: 'Emmet CSS · position: absolute;', insertText: 'position: absolute;' },
] as const

const CSS_SELECTOR_SUGGESTIONS: readonly { label: string; detail: string; insertText: string }[] = [
  { label: ':hover', detail: 'CSS 伪类 · 悬停态', insertText: ':hover' },
  { label: ':active', detail: 'CSS 伪类 · 按下态', insertText: ':active' },
  { label: ':first-child', detail: 'CSS 伪类 · 首个子元素', insertText: ':first-child' },
  { label: ':last-child', detail: 'CSS 伪类 · 末个子元素', insertText: ':last-child' },
  { label: ':nth-child()', detail: 'CSS 伪类 · 第 N 个子元素', insertText: ':nth-child(${1:2n})' },
  { label: '::before', detail: 'CSS 伪元素 · 前置内容', insertText: '::before' },
  { label: '::after', detail: 'CSS 伪元素 · 后置内容', insertText: '::after' },
  { label: '@media', detail: 'CSS 媒体查询', insertText: '@media (${1:max-width: 600px}) {\n  $0\n}' },
  { label: '@keyframes', detail: 'CSS 关键帧动画', insertText: '@keyframes ${1:fadeIn} {\n  from { $2 }\n  to { $0 }\n}' },
] as const

const CSS_PROP_MAP = new Map<string, I_CssPropDef>(CSS_PROPS.map((item) => [item.prop, item]))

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

/** 若光标位于 `<tag ... style="...` 内部，返回 style 值前缀 */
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

/** 若光标位于 `<style>...</style>` 标签体内，返回自 `<style...>` 结束至光标的 CSS 文本 */
function extractStyleTagContext(textBeforeCursor: string): string | null {
  const lower = textBeforeCursor.toLowerCase()
  const lastOpenStyle = lower.lastIndexOf('<style')
  if (lastOpenStyle === -1) return null
  const openTagEnd = lower.indexOf('>', lastOpenStyle)
  if (openTagEnd === -1) return null
  const lastCloseStyle = lower.lastIndexOf('</style>')
  if (lastCloseStyle > lastOpenStyle) return null
  return textBeforeCursor.slice(openTagEnd + 1)
}

function isInsideOpenTag(textBeforeCursor: string): boolean {
  const lastOpen = textBeforeCursor.lastIndexOf('<')
  const lastClose = textBeforeCursor.lastIndexOf('>')
  return lastOpen > lastClose
}

/** 为内联 style="..." 或 <style> 的 `{ ... }` 声明块提供 CSS 属性、值与 Emmet CSS 缩写补全 */
function provideCssDeclarationCompletions(
  monaco: typeof Monaco,
  position: Monaco.Position,
  declarationBlockText: string,
): Monaco.languages.CompletionItem[] {
  const lastSemi = declarationBlockText.lastIndexOf(';')
  const currentDecl = declarationBlockText.slice(lastSemi + 1)
  const colonIdx = currentDecl.indexOf(':')

  if (colonIdx === -1) {
    const tokenMatch = /([a-zA-Z0-9-]*)$/.exec(currentDecl)
    const typed = isNotNil(tokenMatch) ? tokenMatch[1] : ''
    const startCol = position.column - typed.length
    const range: Monaco.IRange = {
      startLineNumber: position.lineNumber,
      endLineNumber: position.lineNumber,
      startColumn: startCol,
      endColumn: position.column,
    }
    const lower = typed.toLowerCase()
    const items: Monaco.languages.CompletionItem[] = []

    // Emmet CSS 快捷缩写（如 df / jcc / aic / mw100）
    if (lower !== '') {
      CSS_EMMET_SHORTHANDS.forEach((short, idx) => {
        if (short.label.startsWith(lower)) {
          items.push({
            label: short.label,
            kind: monaco.languages.CompletionItemKind.Snippet,
            detail: short.detail,
            insertText: short.insertText,
            range,
            sortText: `00${String(idx).padStart(2, '0')}`,
          })
        }
      })
    }

    // 标准 CSS 属性列表
    CSS_PROPS.forEach((item, idx) => {
      if (lower === '' || item.prop.includes(lower)) {
        items.push({
          label: item.prop,
          kind: monaco.languages.CompletionItemKind.Property,
          detail: item.detail,
          insertText: `${item.prop}: $0;`,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
          sortText: `${item.prop.startsWith(lower) ? '01' : '02'}${String(idx).padStart(3, '0')}`,
          ...(isNotNil(item.values) && item.values.length > 0
            ? { command: { id: 'editor.action.triggerSuggest', title: '触发 CSS 属性值建议' } }
            : {}),
        })
      }
    })
    return items
  }

  // 冒号后：属性值与 !important 补全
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

  if (typedVal.startsWith('!') || valuePrefix.trim() !== '') {
    items.push({
      label: '!important',
      kind: monaco.languages.CompletionItemKind.Keyword,
      detail: '强制高优先级',
      insertText: '!important',
      range,
      sortText: typedVal.startsWith('!') ? '000' : '999',
    })
  }

  return items
}

/** 为 `<style>...</style>` 内部提供声明块与选择器 / @ 规则补全 */
function provideStyleTagCompletions(
  monaco: typeof Monaco,
  position: Monaco.Position,
  cssTextBeforeCursor: string,
): Monaco.languages.CompletionItem[] {
  const lastBraceOpen = cssTextBeforeCursor.lastIndexOf('{')
  const lastBraceClose = cssTextBeforeCursor.lastIndexOf('}')

  // 位于 `{ ... }` 声明块内
  if (lastBraceOpen > lastBraceClose) {
    return provideCssDeclarationCompletions(monaco, position, cssTextBeforeCursor.slice(lastBraceOpen + 1))
  }

  // 位于选择器 / 顶层规则区：补全伪类、伪元素与 @media / @keyframes
  const tokenMatch = /([:@][a-zA-Z0-9_-]*)$/.exec(cssTextBeforeCursor)
  if (isNil(tokenMatch)) return []
  const typed = tokenMatch[1]
  const startCol = position.column - typed.length
  const range: Monaco.IRange = {
    startLineNumber: position.lineNumber,
    endLineNumber: position.lineNumber,
    startColumn: startCol,
    endColumn: position.column,
  }
  const lower = typed.toLowerCase()
  return CSS_SELECTOR_SUGGESTIONS
    .filter((item) => item.label.toLowerCase().startsWith(lower))
    .map((item, idx) => ({
      label: item.label,
      kind: monaco.languages.CompletionItemKind.Keyword,
      detail: item.detail,
      insertText: item.insertText,
      insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
      range,
      sortText: `0${String(idx).padStart(2, '0')}`,
    }))
}

const PROVIDER_DISPOSABLE_KEY = '__expub_monaco_html_provider__'

/** 幂等注册 Monaco 的 VS Code HTML / Emmet / CSS 提示增强（HMR 热更新时先释放旧 provider 防重复） */
export function registerMonacoHtmlEnhancements(monaco: typeof Monaco): void {
  const host = globalThis as Record<string, unknown>
  const prevDisposable = host[PROVIDER_DISPOSABLE_KEY] as Monaco.IDisposable | undefined
  if (isNotNil(prevDisposable)) {
    prevDisposable.dispose()
  }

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

  host[PROVIDER_DISPOSABLE_KEY] = monaco.languages.registerCompletionItemProvider('html', {
    triggerCharacters: [
      '>', '.', '#', '*', '}', '{', ':', ';', '"', "'", ' ', '!', '-', '@',
      '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
    ],
    provideCompletionItems(model, position) {
      const textUntilPosition = model.getValueInRange({
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      })

      // 1. `<style>...</style>` 样式块内：完整 CSS 声明与伪类 / @ 规则提示
      const styleTagCtx = extractStyleTagContext(textUntilPosition)
      if (isNotNil(styleTagCtx)) {
        return {
          suggestions: provideStyleTagCompletions(monaco, position, styleTagCtx),
        }
      }

      // 2. 内联 `style="..."` 属性内：实时 CSS 属性与值补全
      const inlineStyleCtx = extractInlineStyleContext(textUntilPosition)
      if (isNotNil(inlineStyleCtx)) {
        return {
          suggestions: provideCssDeclarationCompletions(monaco, position, inlineStyleCtx),
        }
      }

      // 3. 其他 `<tag ...>` 内部由 Monaco 原生 HTML worker 提供标准属性补全
      if (isInsideOpenTag(textUntilPosition)) {
        return { suggestions: [] }
      }

      // 4. 普通 HTML 正文区：Emmet 复合缩写与常用标签片段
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

// ── 行内色块装饰 + shadcn 带透明度取色器接管（替代 Monaco 内置旧式取色弹窗）──

export interface I_MonacoColorMatch {
  /** 归一化 8 位大写 hex（含 alpha 通道），如 #0F766EFF */
  hex8: string
  /** 原始代码文本（用于保留大小写或 rgb/rgba 表达） */
  rawText: string
  range: {
    startLineNumber: number
    startColumn: number
    endLineNumber: number
    endColumn: number
  }
}

export interface I_MonacoColorPickTrigger {
  match: I_MonacoColorMatch
  rect: { left: number; top: number; width: number; height: number }
}

export interface I_Hex8CssInfo {
  r: number
  g: number
  b: number
  /** 0..1 */
  alpha: number
  /** 0..100 整数百分比 */
  alphaPercent: number
  /** #RRGGBB */
  hex6: string
  /** 不透明时返回 #RRGGBB，半透明时返回 rgba(r, g, b, a) */
  cssRgba: string
}

const SWATCH_BASE_STYLE_ID = 'expub-monaco-swatch-base'
const SWATCH_COLOR_STYLE_ID = 'expub-monaco-swatch-colors'
const registeredSwatchColors = new Set<string>()
let isBaseStyleSynced = false

const SWATCH_BASE_CSS = `
  .monaco-editor .expub-mc-swatch {
    box-sizing: border-box !important;
    display: inline-block !important;
    width: 0.92em !important;
    height: 0.92em !important;
    line-height: 0.92em !important;
    margin: 0 0.28em 0 0.1em !important;
    vertical-align: middle !important;
    position: relative !important;
    top: -0.06em !important;
    border-radius: 3px !important;
    border: 1px solid rgba(15, 23, 42, 0.28) !important;
    cursor: pointer !important;
  }
  .dark .monaco-editor .expub-mc-swatch,
  .monaco-editor.vs-dark .expub-mc-swatch,
  .monaco-editor.hc-black .expub-mc-swatch {
    border-color: rgba(255, 255, 255, 0.42) !important;
  }
  .expub-color-picker .react-colorful {
    gap: 10px;
  }
  .expub-color-picker .react-colorful__saturation {
    border-radius: 8px;
    border-bottom: none;
  }
  .expub-color-picker .react-colorful__hue,
  .expub-color-picker .react-colorful__alpha {
    height: 14px;
    border-radius: 9999px;
    flex: none;
  }
  .expub-color-picker .react-colorful__pointer {
    width: 18px;
    height: 18px;
    border-width: 2px;
    box-shadow: 0 1px 4px rgba(15, 23, 42, 0.32);
  }
`

function ensureSwatchStyleElements(): HTMLStyleElement | null {
  if (isNil(globalThis.document)) return null
  let base = document.getElementById(SWATCH_BASE_STYLE_ID) as HTMLStyleElement | null
  if (isNil(base)) {
    base = document.createElement('style')
    base.id = SWATCH_BASE_STYLE_ID
    document.head.appendChild(base)
  }
  if (!isBaseStyleSynced || base.textContent !== SWATCH_BASE_CSS) {
    base.textContent = SWATCH_BASE_CSS
    isBaseStyleSynced = true
  }
  let colorSheet = document.getElementById(SWATCH_COLOR_STYLE_ID) as HTMLStyleElement | null
  if (isNil(colorSheet)) {
    colorSheet = document.createElement('style')
    colorSheet.id = SWATCH_COLOR_STYLE_ID
    document.head.appendChild(colorSheet)
    registeredSwatchColors.clear()
  }
  return colorSheet
}

function channelToHex(n: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(n)))
  return clamped.toString(16).padStart(2, '0').toUpperCase()
}

function parseAlphaToken(raw: string | undefined): number {
  if (isNil(raw)) return 1
  const trimmed = raw.trim()
  if (trimmed === '') return 1
  if (trimmed.endsWith('%')) {
    const pct = Number.parseFloat(trimmed.slice(0, -1))
    return Number.isFinite(pct) ? Math.max(0, Math.min(1, pct / 100)) : 1
  }
  const num = Number.parseFloat(trimmed)
  return Number.isFinite(num) ? Math.max(0, Math.min(1, num)) : 1
}

/** 解析 #RGB / #RGBA / #RRGGBB / #RRGGBBAA / rgb() / rgba() 为统一 8 位大写 #RRGGBBAA */
export function parseColorToHex8(raw: string): string | null {
  const trimmed = raw.trim()
  if (trimmed === '') return null

  const hex8 = /^#([0-9a-fA-F]{8})$/.exec(trimmed)
  if (isNotNil(hex8)) {
    return `#${hex8[1].toUpperCase()}`
  }

  const hex6 = /^#([0-9a-fA-F]{6})$/.exec(trimmed)
  if (isNotNil(hex6)) {
    return `#${hex6[1].toUpperCase()}FF`
  }

  const hex4 = /^#([0-9a-fA-F]{4})$/.exec(trimmed)
  if (isNotNil(hex4)) {
    const [r, g, b, a] = hex4[1].split('')
    return `#${r}${r}${g}${g}${b}${b}${a}${a}`.toUpperCase()
  }

  const hex3 = /^#([0-9a-fA-F]{3})$/.exec(trimmed)
  if (isNotNil(hex3)) {
    const [r, g, b] = hex3[1].split('')
    return `#${r}${r}${g}${g}${b}${b}FF`.toUpperCase()
  }

  const rgbComma =
    /^rgba?\(\s*(\d{1,3}(?:\.\d+)?)\s*,\s*(\d{1,3}(?:\.\d+)?)\s*,\s*(\d{1,3}(?:\.\d+)?)(?:\s*,\s*([0-9.]+%?))?\s*\)$/i.exec(
      trimmed,
    )
  if (isNotNil(rgbComma)) {
    const alpha = parseAlphaToken(rgbComma[4])
    return `#${channelToHex(Number(rgbComma[1]))}${channelToHex(Number(rgbComma[2]))}${channelToHex(Number(rgbComma[3]))}${channelToHex(alpha * 255)}`
  }

  const rgbSpace =
    /^rgba?\(\s*(\d{1,3}(?:\.\d+)?)\s+(\d{1,3}(?:\.\d+)?)\s+(\d{1,3}(?:\.\d+)?)(?:\s*\/\s*([0-9.]+%?))?\s*\)$/i.exec(
      trimmed,
    )
  if (isNotNil(rgbSpace)) {
    const alpha = parseAlphaToken(rgbSpace[4])
    return `#${channelToHex(Number(rgbSpace[1]))}${channelToHex(Number(rgbSpace[2]))}${channelToHex(Number(rgbSpace[3]))}${channelToHex(alpha * 255)}`
  }

  return null
}

function formatAlphaNumber(alpha: number): string {
  const rounded = Math.round(alpha * 100) / 100
  return String(rounded)
}

/** 将 #RRGGBBAA 解析为 RGBA 数值、百分比透明度与可直接写入 CSS 的字符串 */
export function hex8ToCssInfo(hex8: string): I_Hex8CssInfo {
  const normalized = defaultTo(parseColorToHex8(hex8), '#0F766EFF')
  const r = Number.parseInt(normalized.slice(1, 3), 16)
  const g = Number.parseInt(normalized.slice(3, 5), 16)
  const b = Number.parseInt(normalized.slice(5, 7), 16)
  const aByte = Number.parseInt(normalized.slice(7, 9), 16)
  const alpha = Math.round((aByte / 255) * 100) / 100
  const alphaPercent = Math.round((aByte / 255) * 100)
  const hex6 = normalized.slice(0, 7)
  const cssRgba = aByte >= 255 ? hex6 : `rgba(${r}, ${g}, ${b}, ${formatAlphaNumber(alpha)})`
  return { r, g, b, alpha, alphaPercent, hex6, cssRgba }
}

function registerSwatchColorClass(hex8: string): string {
  const normalized = defaultTo(parseColorToHex8(hex8), '#0F766EFF')
  const key = normalized.slice(1).toLowerCase()
  const className = `expub-mc-c-${key}`
  if (!registeredSwatchColors.has(key)) {
    const sheet = ensureSwatchStyleElements()
    if (isNotNil(sheet)) {
      const info = hex8ToCssInfo(normalized)
      const rule =
        info.alphaPercent >= 100
          ? `.monaco-editor .${className} { background-color: ${info.hex6} !important; }\n`
          : `.monaco-editor .${className} { background-color: #ffffff !important; background-image: linear-gradient(${info.cssRgba}, ${info.cssRgba}), linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%) !important; background-size: 100% 100%, 6px 6px, 6px 6px, 6px 6px, 6px 6px !important; background-position: 0 0, 0 0, 0 3px, 3px -3px, -3px 0px !important; }\n`
      sheet.appendChild(document.createTextNode(rule))
      registeredSwatchColors.add(key)
    }
  }
  return className
}

/**
 * 将选中的 8 位 hex 回写为微信编辑器兼容的 CSS 色值：
 * - 半透明（alpha < 100%）：统一输出 `rgba(r, g, b, a)`；
 * - 100% 不透明：原文本为 `rgb(...)` 则保留 `rgb(...)`，否则输出 `#RRGGBB`（沿用原大小写）。
 */
export function formatReplacementColor(nextHex8: string, originalRawText?: string): string {
  const info = hex8ToCssInfo(nextHex8)
  if (info.alphaPercent < 100) {
    return info.cssRgba
  }
  const orig = defaultTo(originalRawText, '')
  if (/^rgb\(/i.test(orig)) {
    return `rgb(${info.r}, ${info.g}, ${info.b})`
  }
  const isOriginalLower = orig !== '' && orig === orig.toLowerCase() && /[a-f]/.test(orig)
  return isOriginalLower ? info.hex6.toLowerCase() : info.hex6
}

/** 扫描模型内的 CSS/SVG 颜色（支持 #rgb / #rgba / #rrggbb / #rrggbbaa / rgb() / rgba()） */
export function findColorMatchesInModel(model: Monaco.editor.ITextModel): I_MonacoColorMatch[] {
  const text = model.getValue()
  if (text === '') return []
  const matches: I_MonacoColorMatch[] = []
  const colorRegex =
    /(?:^|[\s:("',=])((?:#[0-9a-fA-F]{8}|#[0-9a-fA-F]{6}|#[0-9a-fA-F]{4}|#[0-9a-fA-F]{3})(?![0-9a-fA-F_-])|rgba?\(\s*\d{1,3}(?:\.\d+)?\s*,\s*\d{1,3}(?:\.\d+)?\s*,\s*\d{1,3}(?:\.\d+)?(?:\s*,\s*[0-9.]+%?)?\s*\))/gi

  let m: RegExpExecArray | null = colorRegex.exec(text)
  while (isNotNil(m)) {
    const rawText = m[1]
    const tokenOffset = m.index + (m[0].length - rawText.length)
    // 跳过 href="#abc" 等链接锚点，只保留真正的颜色上下文
    const prefixSnippet = text.slice(Math.max(0, tokenOffset - 16), tokenOffset)
    if (!/\b(?:href|id|xlink:href)\s*=\s*["']?$/i.test(prefixSnippet)) {
      const hex8 = parseColorToHex8(rawText)
      if (isNotNil(hex8)) {
        const start = model.getPositionAt(tokenOffset)
        const end = model.getPositionAt(tokenOffset + rawText.length)
        matches.push({
          hex8,
          rawText,
          range: {
            startLineNumber: start.lineNumber,
            startColumn: start.column,
            endLineNumber: end.lineNumber,
            endColumn: end.column,
          },
        })
      }
    }
    m = colorRegex.exec(text)
  }
  return matches
}

/**
 * 挂接自定义行内色块装饰：点击色块时通知 React 打开 shadcn Popover 取色器。
 * - 在 mousedown 阶段拦截避免 Monaco 抢焦点或框选；
 * - 在 mouseup 阶段打开弹窗，避免同一次点击的指针生命周期误触发 Radix 外部关闭。
 */
export function attachShadcnColorSwatches(
  editor: Monaco.editor.IStandaloneCodeEditor,
  monaco: typeof Monaco,
  onPickColor: (trigger: I_MonacoColorPickTrigger) => void,
): Monaco.IDisposable {
  const decorations = editor.createDecorationsCollection()
  let latestMatches: I_MonacoColorMatch[] = []
  let pendingHit: { match: I_MonacoColorMatch; el: Element } | null = null

  const refreshSwatches = () => {
    const model = editor.getModel()
    if (isNil(model)) {
      latestMatches = []
      decorations.clear()
      return
    }
    latestMatches = findColorMatchesInModel(model)
    decorations.set(
      latestMatches.map((item) => {
        const colorClass = registerSwatchColorClass(item.hex8)
        return {
          range: new monaco.Range(
            item.range.startLineNumber,
            item.range.startColumn,
            item.range.endLineNumber,
            item.range.endColumn,
          ),
          options: {
            before: {
              content: '\u00A0',
              inlineClassName: `expub-mc-swatch ${colorClass}`,
              inlineClassNameAffectsLetterSpacing: true,
            },
          },
        }
      }),
    )
  }

  const resolveSwatchHit = (event: Monaco.editor.IEditorMouseEvent): { match: I_MonacoColorMatch; el: Element } | null => {
    const el = event.target.element
    const swatchEl = isNotNil(el) ? el.closest('.expub-mc-swatch') : null
    if (isNil(swatchEl)) return null
    const pos = event.target.position
    if (isNil(pos)) return null
    const hit = latestMatches.find(
      (item) =>
        item.range.startLineNumber === pos.lineNumber &&
        pos.column >= item.range.startColumn - 1 &&
        pos.column <= item.range.endColumn + 1,
    )
    if (isNil(hit)) return null
    return { match: hit, el: swatchEl }
  }

  refreshSwatches()
  const contentDisp = editor.onDidChangeModelContent(() => refreshSwatches())
  const modelDisp = editor.onDidChangeModel(() => refreshSwatches())

  const mouseDownDisp = editor.onMouseDown((event) => {
    const resolved = resolveSwatchHit(event)
    if (isNil(resolved)) {
      pendingHit = null
      return
    }
    pendingHit = resolved
    event.event.preventDefault()
    event.event.stopPropagation()
  })

  const mouseUpDisp = editor.onMouseUp((event) => {
    const hit = pendingHit
    pendingHit = null
    if (isNil(hit)) return
    event.event.preventDefault()
    event.event.stopPropagation()
    const domRect = hit.el.getBoundingClientRect()
    onPickColor({
      match: hit.match,
      rect: {
        left: domRect.left,
        top: domRect.top,
        width: domRect.width,
        height: domRect.height,
      },
    })
  })

  return {
    dispose() {
      contentDisp.dispose()
      modelDisp.dispose()
      mouseDownDisp.dispose()
      mouseUpDisp.dispose()
      decorations.clear()
    },
  }
}

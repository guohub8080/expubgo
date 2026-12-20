/**
 * 词云工作台预设数据：默认词表、随机主题词库、精选调色板、guohub-fonts 字体目录、
 * 17 款数学公式形状生成器及浏览器原生 Intl.Segmenter 离线中文分词器。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isFunction, isNotNil } from 'es-toolkit/predicate'
import { makeMask, type MaskBitmap } from './engine/mask'
import type { PalettePreset, ShapeKind, WordCloudFontOption, WordRow } from './types'

export const MASK_SIDE = 260

export const SHAPE_ITEMS: ReadonlyArray<{
  kind: ShapeKind
  label: string
  thumbPath: string
}> = [
  { kind: 'rect16x9', label: '16:9 横幅', thumbPath: 'M3 8h26v16H3Z' },
  { kind: 'rect4x3', label: '4:3 海报', thumbPath: 'M5 6h22v20H5Z' },
  { kind: 'square', label: '正方形', thumbPath: 'M6 6h20v20H6Z' },
  { kind: 'circle', label: '圆形', thumbPath: 'M16 5a11 11 0 1 0 0 22 11 11 0 0 0 0-22Z' },
  {
    kind: 'heart',
    label: '心形',
    thumbPath: 'M16 27C6 19 4 13 8 9.5c3-2.6 6.5-1 8 2 1.5-3 5-5.6 8-2 4 3.5 2 9.5-8 17.5Z',
  },
  {
    kind: 'star',
    label: '五角星',
    thumbPath: 'M16 4l3.5 8 8.5.6-6.5 5.6 2.1 8.3L16 22l-7.6 4.5 2.1-8.3L4 12.6l8.5-.6Z',
  },
  { kind: 'diamond', label: '菱形', thumbPath: 'M16 4 28 16 16 28 4 16Z' },
  { kind: 'triangle', label: '三角形', thumbPath: 'M16 5 28 27H4Z' },
  { kind: 'hexagon', label: '六边形', thumbPath: 'M16 4l10 6v12l-10 6-10-6V10Z' },
  { kind: 'octagon', label: '八边形', thumbPath: 'M11 4h10l7 7v10l-7 7H11l-7-7V11Z' },
  { kind: 'ellipse', label: '椭圆', thumbPath: 'M16 8c7 0 12 3.6 12 8s-5 8-12 8S4 20.4 4 16s5-8 12-8Z' },
  {
    kind: 'ring',
    label: '圆环',
    thumbPath: 'M16 5a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm0 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z',
  },
  { kind: 'moon', label: '月牙', thumbPath: 'M20 4a12 12 0 1 0 8 20A10 10 0 0 1 20 4Z' },
  { kind: 'drop', label: '水滴', thumbPath: 'M16 4c5 8 9 12 9 17a9 9 0 1 1-18 0c0-5 4-9 9-17Z' },
  {
    kind: 'flower',
    label: '花朵',
    thumbPath:
      'M16 10a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm8-5a4 4 0 1 1-5 6 4 4 0 0 1 5-6Zm-16 0a4 4 0 1 0 5 6 4 4 0 0 0-5-6Zm16 16a4 4 0 1 1-5-6 4 4 0 0 1 5 6Zm-16 0a4 4 0 1 0 5-6 4 4 0 0 0-5 6Z',
  },
  { kind: 'arrow', label: '箭头', thumbPath: 'M4 13h14V7l10 9-10 9v-6H4Z' },
  { kind: 'cross', label: '十字', thumbPath: 'M13 5h6v8h8v6h-8v8h-6v-8H5v-6h8Z' },
]

export function buildShapeMask(kind: ShapeKind): MaskBitmap {
  const w = kind === 'rect16x9' ? 320 : kind === 'rect4x3' ? 300 : MASK_SIDE
  const h = kind === 'rect16x9' ? 180 : kind === 'rect4x3' ? 225 : MASK_SIDE
  const m = makeMask(w, h)
  const cx = w / 2
  const cy = h / 2
  const rx = w / 2 - 6
  const ry = h / 2 - 6

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const nx = (x - cx) / rx
      const ny = (y - cy) / ry
      let isInside = false
      switch (kind) {
        case 'rect16x9':
        case 'rect4x3':
        case 'square':
          isInside = Math.abs(nx) < 0.96 && Math.abs(ny) < 0.96
          break
        case 'circle':
          isInside = nx * nx + ny * ny < 0.94
          break
        case 'triangle':
          isInside = -ny < 0.72 && -ny > -0.95 && Math.abs(nx) < (0.72 + ny) * 0.86
          break
        case 'diamond':
          isInside = Math.abs(nx) + Math.abs(ny) < 0.98
          break
        case 'star': {
          const a = Math.atan2(-ny, nx)
          const d = Math.hypot(nx, ny)
          isInside = d < 0.36 + 0.6 * Math.pow(Math.abs(Math.cos(2.5 * a)), 0.6)
          break
        }
        case 'heart': {
          const hy = -ny * 1.05 + 0.12
          const hx = nx * 1.08
          const t = hx * hx + hy * hy - 1
          isInside = t * t * t - hx * hx * hy * hy * hy <= 0
          break
        }
        case 'hexagon': {
          const a = Math.abs(Math.atan2(ny, nx))
          const kk = Math.PI / 3
          isInside = Math.hypot(nx, ny) * Math.cos((((a % kk) + kk) % kk) - kk / 2) < 0.92
          break
        }
        case 'cross':
          isInside = Math.abs(nx) < 0.3 || Math.abs(ny) < 0.3
          break
        case 'moon':
          isInside = Math.hypot(nx, ny) < 0.95 && Math.hypot(nx - 0.42, ny) > 0.72
          break
        case 'drop': {
          const t2 = nx * nx + (ny - 0.32) * (ny - 0.32)
          isInside =
            t2 < 0.52 * 0.52 ||
            (ny < 0.32 && ny > -0.92 && Math.abs(nx) < 0.52 * ((ny + 0.92) / 1.24))
          break
        }
        case 'ellipse':
          isInside = (nx * nx) / 0.92 + (ny * ny) / 0.42 < 1
          break
        case 'ring': {
          const d = Math.hypot(nx, ny)
          isInside = d < 0.95 && d > 0.52
          break
        }
        case 'arrow':
          isInside =
            (Math.abs(ny) < 0.24 && nx > -0.92 && nx < 0.15) ||
            (nx >= 0.08 && nx < 0.94 && Math.abs(ny) < (0.94 - nx) * 0.95)
          break
        case 'octagon': {
          const a = Math.abs(Math.atan2(ny, nx))
          const kk = Math.PI / 8
          isInside = Math.hypot(nx, ny) * Math.cos((((a % (2 * kk)) + 2 * kk) % (2 * kk)) - kk) < 0.95
          break
        }
        case 'flower': {
          const a = Math.atan2(ny, nx)
          const d = Math.hypot(nx, ny)
          isInside = d < 0.42 + 0.45 * Math.abs(Math.cos(2.5 * a))
          break
        }
      }
      if (isInside) {
        const i = (y * w + x) * 4
        m.data[i] = 0x26
        m.data[i + 1] = 0x46
        m.data[i + 2] = 0x53
        m.data[i + 3] = 0xff
      }
    }
  }
  return m
}

export const PALETTE_PRESETS: readonly PalettePreset[] = [
  {
    id: 'editorial',
    name: '杂志经典',
    colors: ['#1d3557', '#457b9d', '#2a9d8f', '#8e6cbf', '#e07a5f', '#e9c46a'],
  },
  {
    id: 'vibrant',
    name: '活力海报',
    colors: ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#264653', '#3b82f6'],
  },
  {
    id: 'ocean',
    name: '深海蓝青',
    colors: ['#0f4c81', '#1d6fa5', '#2b9eb3', '#0ea5e9', '#6366f1', '#14b8a6'],
  },
  {
    id: 'morandi',
    name: '莫兰迪柔色',
    colors: ['#6b705c', '#a5a58d', '#b7b7a4', '#cb997e', '#ddbea9', '#6d597a'],
  },
  {
    id: 'warm',
    name: '暖阳珊瑚',
    colors: ['#b91c1c', '#dc2626', '#ea580c', '#d97706', '#f59e0b', '#fb7185'],
  },
  {
    id: 'forest',
    name: '山林青绿',
    colors: ['#1b4332', '#2d6a4f', '#40916c', '#52b788', '#74c69d', '#d97706'],
  },
  {
    id: 'cyber',
    name: '电光霓虹',
    colors: ['#2563eb', '#7c3aed', '#db2777', '#0891b2', '#059669', '#f59e0b'],
  },
  {
    id: 'mono',
    name: '极简石墨',
    colors: ['#0f172a', '#1e293b', '#334155', '#475569', '#64748b', '#94a3b8'],
  },
]

export const QUICK_BG_COLORS = [
  '#ffffff',
  '#f8fafc',
  '#fefce8',
  '#ecfdf5',
  '#eff6ff',
  '#111827',
  '#0f172a',
] as const

export const GUOHUB_WORDCLOUD_FONTS: readonly WordCloudFontOption[] = [
  {
    key: 'minsans-v',
    label: 'MiSans',
    group: 'cjk',
    description: '现代中英无衬线 · 可变字重',
    isVariable: true,
  },
  {
    key: 'syht-cn-v',
    label: '思源黑体',
    group: 'cjk',
    description: '经典黑体 · 可变字重',
    isVariable: true,
  },
  {
    key: 'syst-cn-v',
    label: '思源宋体',
    group: 'cjk',
    description: '书刊衬线 · 可变字重',
    isVariable: true,
  },
  {
    key: 'smiley-sans',
    label: '得意黑',
    group: 'cjk',
    description: '斜体潮酷标题字 · 单文件秒载',
    isVariable: false,
  },
  {
    key: 'inter-v',
    label: 'Inter',
    group: 'latin',
    description: '现代 UI 拉丁无衬线',
    isVariable: true,
  },
  {
    key: 'playfair-display-v',
    label: 'Playfair Display',
    group: 'latin',
    description: '高对比杂志衬线标题',
    isVariable: true,
  },
  {
    key: 'space-grotesk-v',
    label: 'Space Grotesk',
    group: 'latin',
    description: '几何科技感拉丁字',
    isVariable: true,
  },
  {
    key: 'caveat-v',
    label: 'Caveat',
    group: 'latin',
    description: '自然英文手写体',
    isVariable: true,
  },
  {
    key: 'jb-mono',
    label: 'JetBrains Mono',
    group: 'mono',
    description: '代码等宽 · 可变字重',
    isVariable: true,
  },
]

const makeWord = (
  id: number,
  text: string,
  weight: number,
  extra: Partial<WordRow> = {},
): WordRow => ({
  id,
  text,
  weight,
  color: 'auto',
  bgBox: { kind: 'none' },
  angle: 'auto',
  isVertical: false,
  isRepeat: true,
  isLocked: false,
  fontWeight: 700,
  ...extra,
})

export const DEFAULT_WORDS: WordRow[] = [
  makeWord(1, '词云设计', 100, {
    color: '#1d3557',
    isLocked: true,
    isRepeat: false,
    bgBox: { kind: 'grid', bgColor: '#eef8f6', borderColor: '#334155', gridStyle: 'tian' },
  }),
  makeWord(2, '单词背景框', 32, {
    color: '#d9483b',
    isLocked: true,
    isRepeat: false,
    bgBox: { kind: 'solid', bgColor: '#ffd43b', radiusRatio: 0.14 },
  }),
  makeWord(3, '竖排文字', 30, {
    color: '#ffffff',
    isLocked: true,
    isVertical: true,
    isRepeat: false,
    bgBox: { kind: 'solid', bgColor: '#e05a47', radiusRatio: 0.14 },
  }),
  makeWord(4, '创意词云', 28, {
    color: '#2563eb',
    isLocked: true,
    isVertical: true,
    isRepeat: false,
  }),
  makeWord(5, '矢量导出', 28, {
    color: '#ffffff',
    isLocked: true,
    isRepeat: false,
    bgBox: { kind: 'solid', bgColor: '#5b8ff9', radiusRatio: 0.14 },
  }),
  makeWord(6, '文字艺术', 24, { fontWeight: 700 }),
  makeWord(7, '词频统计', 24, { fontWeight: 700 }),
  makeWord(8, '画板编辑', 22, { fontWeight: 700 }),
  makeWord(9, '智能分词', 20),
  makeWord(10, '色彩搭配', 20),
  makeWord(11, '视觉设计', 18),
  makeWord(12, '形状蒙版', 18),
  makeWord(13, '自由布局', 16),
  makeWord(14, '自定义字体', 16, { isVertical: true }),
  makeWord(15, '透明背景', 15),
  makeWord(16, '高清导出', 15),
  makeWord(17, '词语权重', 14),
  makeWord(18, '中文分析', 14),
  makeWord(19, '字体设计', 14),
  makeWord(20, '个性排版', 13, { isVertical: true }),
  makeWord(21, '数据可视化', 13, { isVertical: true }),
  makeWord(22, '文字之美', 12),
  makeWord(23, '灵感创作', 12),
  makeWord(24, '关键词提取', 12, { isVertical: true }),
  makeWord(25, '镂空防钻词', 11),
  makeWord(26, '渐变配色', 11),
  makeWord(27, '零水印', 10),
  makeWord(28, 'ExPubGo', 10),
  makeWord(29, 'WordCloud', 10),
  makeWord(30, 'SVG', 9),
]

export const PRESET_WORD_SETS: ReadonlyArray<{
  name: string
  words: ReadonlyArray<readonly [string, number]>
}> = [
  {
    name: '科技',
    words: [
      ['人工智能', 100],
      ['大模型', 52],
      ['算法', 48],
      ['机器学习', 42],
      ['神经网络', 38],
      ['智能体', 35],
      ['云计算', 32],
      ['芯片', 30],
      ['量子计算', 28],
      ['数据挖掘', 25],
      ['自动化', 22],
      ['算力', 20],
      ['向量检索', 18],
      ['开源生态', 16],
      ['AGI', 16],
    ],
  },
  {
    name: '美食',
    words: [
      ['火锅', 100],
      ['烧烤', 55],
      ['重庆小面', 46],
      ['川菜', 42],
      ['奶茶', 38],
      ['饺子', 34],
      ['蛋糕', 30],
      ['卤味', 28],
      ['夜宵', 26],
      ['糖油果子', 22],
      ['担担面', 20],
      ['回锅肉', 18],
      ['串串香', 16],
      ['早茶', 15],
      ['冰粉', 14],
    ],
  },
  {
    name: '旅行',
    words: [
      ['远行', 100],
      ['山川湖海', 56],
      ['自驾游', 48],
      ['露营', 42],
      ['古镇', 38],
      ['日出云海', 34],
      ['星空', 32],
      ['徒步', 28],
      ['民宿', 26],
      ['温泉', 24],
      ['雪山', 22],
      ['海岸线', 20],
      ['慢生活', 18],
      ['背包客', 16],
      ['摄影', 15],
    ],
  },
  {
    name: '诗词',
    words: [
      ['明月清风', 100],
      ['江南烟雨', 58],
      ['青山流水', 48],
      ['孤舟', 42],
      ['故人', 38],
      ['长亭', 34],
      ['落花', 32],
      ['归雁', 28],
      ['残阳', 24],
      ['相思', 22],
      ['天涯', 20],
      ['扁舟', 18],
      ['松风', 16],
      ['竹影', 15],
      ['旧梦', 14],
    ],
  },
  {
    name: '设计',
    words: [
      ['设计系统', 100],
      ['版式网格', 55],
      ['色彩层次', 48],
      ['字体排印', 44],
      ['微交互', 38],
      ['留白美学', 34],
      ['矢量图形', 30],
      ['动态视觉', 28],
      ['品牌识别', 24],
      ['可访问性', 22],
      ['响应式', 20],
      ['质感细节', 18],
      ['暗黑模式', 16],
      ['情感化', 15],
      ['像素级', 14],
    ],
  },
]

export function createRandomPresetWords(seedIndex?: number): { name: string; rows: WordRow[] } {
  const idx = isNotNil(seedIndex)
    ? seedIndex % PRESET_WORD_SETS.length
    : Math.floor(Math.random() * PRESET_WORD_SETS.length)
  const set = PRESET_WORD_SETS[idx]
  const rows = set.words.map(([text, weight], i) =>
    makeWord(i + 1, text, weight, {
      isRepeat: i >= 3,
      isVertical: i === 2 || i === 5,
      bgBox:
        i === 0
          ? { kind: 'grid', bgColor: '#eef8f6', borderColor: '#334155', gridStyle: 'tian' }
          : i === 1
            ? { kind: 'solid', radiusRatio: 0.14 }
            : { kind: 'none' },
    }),
  )
  return { name: set.name, rows }
}

const ZH_STOPWORDS = new Set([
  '的', '了', '和', '是', '就', '都', '而', '及', '与', '着', '或', '一个', '没有', '我们',
  '你们', '他们', '她们', '它们', '是否', '可以', '已经', '因为', '所以', '如果', '但是',
  '虽然', '然后', '并且', '而且', '以及', '对于', '关于', '通过', '进行', '使用', '需要',
  '这个', '那个', '这些', '那些', '什么', '怎么', '如何', '为什么', '这里', '那里', '自己',
  '就是', '还是', '不是', '不会', '不能', '应该', '可能', '比较', '非常', '十分', '更加',
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'are', 'was', 'were', 'not',
  'you', 'your', 'can', 'will', 'all', 'but', 'has', 'had', 'its', 'our', 'into', 'than',
])

export interface OfflineSegmentOptions {
  mode: 'simple' | 'segment'
  isMergeDuplicates: boolean
  isStripDigits: boolean
  isStripChinese: boolean
  isStripEnglish: boolean
  isStripSpaces: boolean
  isFilterStopwords: boolean
  isLimitLength: boolean
  minLength: number
  maxLength: number
}

interface IntlSegmenterLike {
  segment: (input: string) => Iterable<{ segment: string; isWordLike?: boolean }>
}

/** 浏览器原生 Intl.Segmenter 离线智能分词与简单导入解析 */
export function parseImportedWords(
  rawText: string,
  opts: OfflineSegmentOptions,
): Array<{ text: string; weight: number }> {
  const cleanToken = (token: string): string => {
    let s = token.trim()
    if (opts.isStripSpaces) s = s.replace(/\s+/g, '')
    if (opts.isStripDigits) s = s.replace(/[0-9]+/g, '')
    if (opts.isStripChinese) s = s.replace(/[\u4e00-\u9fff]+/g, '')
    if (opts.isStripEnglish) s = s.replace(/[a-zA-Z]+/g, '')
    return s.trim()
  }

  const shouldKeep = (word: string): boolean => {
    if (word.length === 0) return false
    if (opts.isFilterStopwords && ZH_STOPWORDS.has(word.toLowerCase())) return false
    const chars = Array.from(word).length
    if (opts.isLimitLength && (chars < opts.minLength || chars > opts.maxLength)) return false
    return true
  }

  const rawItems: Array<{ text: string; weight: number }> = []

  if (opts.mode === 'simple') {
    for (const line of rawText.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (trimmed.length === 0) continue
      // 支持 "词 权重" 或 "词,权重" 或 "词\t权重"
      const pairMatch = trimmed.match(/^(.+?)[\s,\t]+(\d+)$/)
      if (isNotNil(pairMatch) && !/[,，、;；]/.test(pairMatch[1])) {
        const w = cleanToken(pairMatch[1])
        const n = Number.parseInt(pairMatch[2], 10)
        if (shouldKeep(w)) rawItems.push({ text: w, weight: Math.max(1, Math.min(500, n)) })
        continue
      }
      for (const piece of trimmed.split(/[,，、;；。！？!?\t]+/)) {
        const w = cleanToken(piece)
        if (shouldKeep(w)) rawItems.push({ text: w, weight: 1 })
      }
    }
  } else {
    const SegmenterCtor = (
      Intl as unknown as {
        Segmenter?: new (
          locale: string,
          options: { granularity: 'word' },
        ) => IntlSegmenterLike
      }
    ).Segmenter
    if (isFunction(SegmenterCtor)) {
      const seg = new SegmenterCtor('zh-CN', { granularity: 'word' })
      for (const item of seg.segment(rawText)) {
        if (item.isWordLike === false) continue
        const w = cleanToken(item.segment)
        if (shouldKeep(w)) rawItems.push({ text: w, weight: 1 })
      }
    } else {
      for (const piece of rawText.split(/[\s,，、;；。！？!?]+/)) {
        const w = cleanToken(piece)
        if (shouldKeep(w)) rawItems.push({ text: w, weight: 1 })
      }
    }
  }

  if (!opts.isMergeDuplicates) {
    return rawItems
  }

  const freq = new Map<string, number>()
  for (const item of rawItems) {
    freq.set(item.text, defaultTo(freq.get(item.text), 0) + item.weight)
  }
  return [...freq.entries()]
    .map(([text, weight]) => ({ text, weight }))
    .sort((a, b) => b.weight - a.weight)
}

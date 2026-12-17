/**
 * ExPubBook开发（BookDev）内置本地书注册表（全部通过 createLocalExPubBookSource 构造）。
 * 无需外部服务器即可直接在展架上预览多套精装封面与 3D 翻页效果，点击即进入 <ExPubBookReader> 阅读与交互。
 */
import type { ComponentType } from 'react'
import {
  BookOpen,
  Compass,
  Grid,
  Layers,
  Palette,
  Sliders,
  Sparkles,
  Terminal,
} from 'lucide-react'
import {
  EXPUB_BOOK_PROTOCOL,
  EXPUB_BOOK_PROTOCOL_VERSION,
  createLocalExPubBookSource,
  defineExPubBookArticle,
  type ExPubBookManifest,
  type ExPubBookSource,
} from '@guohub8080/expub-suitekit/book'
import {
  BotanicalPlateArticle,
  CompositionAxisArticle,
  InteractiveSpecimenLabArticle,
  MotionPhysicsArticle,
  PaperInkLayerArticle,
  SpaceProportionArticle,
  StaticDeployArticle,
  TokenSemanticsArticle,
  TypographyRhythmArticle,
  ZeroIframeArchArticle,
} from './articles'
import {
  BotanicalEmeraldCover,
  CobaltGeometryCover,
  SkyBlueprintCover,
  SwissIvoryCover,
  VermilionPrintCover,
  type I_LocalBookCoverArtProps,
} from './covers'

export interface I_LocalBookDevEntry {
  id: string
  slug: string
  title: string
  subtitle: string
  edition: string
  description: string
  chapterCount: number
  articleCount: number
  coverBg: string
  backBg: string
  isLightCover: boolean
  CoverComponent: ComponentType<I_LocalBookCoverArtProps>
  source: ExPubBookSource
}

function countArticles(manifest: ExPubBookManifest): number {
  let total = 0
  for (const ch of manifest.chapters) {
    total += ch.articles.length
  }
  return total
}

function buildLocalBookEntry(options: {
  slug: string
  title: string
  subtitle: string
  edition: string
  description: string
  author: string
  coverBg: string
  backBg: string
  isLightCover: boolean
  CoverComponent: ComponentType<I_LocalBookCoverArtProps>
  chapters: ExPubBookManifest['chapters']
  loaders: Readonly<Record<string, () => Promise<unknown>>>
  chapterIcons?: Readonly<Record<string, ComponentType<{ className?: string }>>>
}): I_LocalBookDevEntry {
  const manifest: ExPubBookManifest = {
    protocol: EXPUB_BOOK_PROTOCOL,
    protocolVersion: EXPUB_BOOK_PROTOCOL_VERSION,
    slug: options.slug,
    title: options.title,
    description: options.description,
    author: options.author,
    updatedAt: '2026-12-17',
    chapters: options.chapters,
  }

  const source = createLocalExPubBookSource({
    manifest,
    loaders: options.loaders,
    chapterIcons: options.chapterIcons,
  })

  return {
    id: options.slug,
    slug: options.slug,
    title: options.title,
    subtitle: options.subtitle,
    edition: options.edition,
    description: options.description,
    chapterCount: manifest.chapters.length,
    articleCount: countArticles(manifest),
    coverBg: options.coverBg,
    backBg: options.backBg,
    isLightCover: options.isLightCover,
    CoverComponent: options.CoverComponent,
    source,
  }
}

export const LOCAL_BOOK_DEV_ENTRIES: readonly I_LocalBookDevEntry[] = [
  buildLocalBookEntry({
    slug: 'local-typography-guide',
    title: '版式与纸墨设计手册',
    subtitle: 'TYPOGRAPHY',
    edition: 'VOL. 01',
    description: 'ExPubBook 网格节奏、正文皮肤与纸墨暗色层次参考书。',
    author: 'ExPub Editorial',
    coverBg: '#0F2544',
    backBg: '#081529',
    isLightCover: false,
    CoverComponent: CobaltGeometryCover,
    chapterIcons: {
      'grid-rhythm': Grid,
      'paper-ink': BookOpen,
    },
    chapters: [
      {
        slug: 'grid-rhythm',
        title: '网格与阅读节奏',
        order: 1,
        articles: [
          {
            slug: 'vertical-cadence',
            title: '版面网格与阅读节奏',
            order: 1,
            mode: 'module',
            entry: 'local://grid-rhythm/vertical-cadence',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
      {
        slug: 'paper-ink',
        title: '纸墨与暗色层次',
        order: 2,
        articles: [
          {
            slug: 'contrast-and-dark',
            title: '纸墨对比与暗色阅读',
            order: 1,
            mode: 'module',
            entry: 'local://paper-ink/contrast-and-dark',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
    ],
    loaders: {
      'grid-rhythm/vertical-cadence': async () => ({
        default: defineExPubBookArticle({
          title: '版面网格与阅读节奏',
          isMdxTypography: true,
          jsx: TypographyRhythmArticle,
        }),
      }),
      'paper-ink/contrast-and-dark': async () => ({
        default: defineExPubBookArticle({
          title: '纸墨对比与暗色阅读',
          isMdxTypography: true,
          jsx: PaperInkLayerArticle,
        }),
      }),
    },
  }),

  buildLocalBookEntry({
    slug: 'local-design-tokens',
    title: '微光设计令牌指南',
    subtitle: 'DESIGN SYSTEM',
    edition: 'VOL. 02',
    description: '语义令牌分层、主题无闪烁同步与克制动效物理规范。',
    author: 'ExPub Design',
    coverBg: '#F4EFE6',
    backBg: '#C4B8A3',
    isLightCover: true,
    CoverComponent: SwissIvoryCover,
    chapterIcons: {
      tokens: Palette,
      motion: Sparkles,
    },
    chapters: [
      {
        slug: 'tokens',
        title: '语义色彩原语',
        order: 1,
        articles: [
          {
            slug: 'semantic-tiers',
            title: '语义色彩令牌体系',
            order: 1,
            mode: 'module',
            entry: 'local://tokens/semantic-tiers',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
      {
        slug: 'motion',
        title: '微交互与动效物理',
        order: 2,
        articles: [
          {
            slug: 'motion-physics',
            title: '微交互物理与克制动效',
            order: 1,
            mode: 'module',
            entry: 'local://motion/motion-physics',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
    ],
    loaders: {
      'tokens/semantic-tiers': async () => ({
        default: defineExPubBookArticle({
          title: '语义色彩令牌体系',
          isMdxTypography: true,
          jsx: TokenSemanticsArticle,
        }),
      }),
      'motion/motion-physics': async () => ({
        default: defineExPubBookArticle({
          title: '微交互物理与克制动效',
          isMdxTypography: true,
          jsx: MotionPhysicsArticle,
        }),
      }),
    },
  }),

  buildLocalBookEntry({
    slug: 'local-botanical-atlas',
    title: '墨绿交互标本图录',
    subtitle: 'SPECIMEN LAB',
    edition: 'VOL. 03',
    description: '古典烫金版式美学与原生 TSX 交互实验页（含实时参数滑块）。',
    author: 'ExPub Press',
    coverBg: '#122E24',
    backBg: '#091A14',
    isLightCover: false,
    CoverComponent: BotanicalEmeraldCover,
    chapterIcons: {
      'interactive-lab': Sliders,
      plates: BookOpen,
    },
    chapters: [
      {
        slug: 'interactive-lab',
        title: '互动标本实验台',
        order: 1,
        articles: [
          {
            slug: 'live-layout-lab',
            title: '互动标本：版面参数实时推演',
            order: 1,
            mode: 'module',
            entry: 'local://interactive-lab/live-layout-lab',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
      {
        slug: 'plates',
        title: '古典图录与注记',
        order: 2,
        articles: [
          {
            slug: 'botanical-plates',
            title: '标本图录与双栏注释',
            order: 1,
            mode: 'module',
            entry: 'local://plates/botanical-plates',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
    ],
    loaders: {
      'interactive-lab/live-layout-lab': async () => ({
        default: defineExPubBookArticle({
          title: '互动标本：版面参数实时推演',
          isMdxTypography: true,
          jsx: InteractiveSpecimenLabArticle,
        }),
      }),
      'plates/botanical-plates': async () => ({
        default: defineExPubBookArticle({
          title: '标本图录与双栏注释',
          isMdxTypography: true,
          jsx: BotanicalPlateArticle,
        }),
      }),
    },
  }),

  buildLocalBookEntry({
    slug: 'local-brutalist-notes',
    title: '空间与比例建筑笔记',
    subtitle: 'ARCHITECTURE',
    edition: 'VOL. 04',
    description: '现代主义画册构图、体量光影与视觉重心参考。',
    author: 'ExPub Studio',
    coverBg: '#B6342A',
    backBg: '#7A1F18',
    isLightCover: false,
    CoverComponent: VermilionPrintCover,
    chapterIcons: {
      space: Compass,
      composition: Layers,
    },
    chapters: [
      {
        slug: 'space',
        title: '空间与光影切片',
        order: 1,
        articles: [
          {
            slug: 'proportion-light',
            title: '空间比例与光影切片',
            order: 1,
            mode: 'module',
            entry: 'local://space/proportion-light',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
      {
        slug: 'composition',
        title: '构图轴线法则',
        order: 2,
        articles: [
          {
            slug: 'visual-axis',
            title: '构图轴线与视觉重心',
            order: 1,
            mode: 'module',
            entry: 'local://composition/visual-axis',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
    ],
    loaders: {
      'space/proportion-light': async () => ({
        default: defineExPubBookArticle({
          title: '空间比例与光影切片',
          isMdxTypography: true,
          jsx: SpaceProportionArticle,
        }),
      }),
      'composition/visual-axis': async () => ({
        default: defineExPubBookArticle({
          title: '构图轴线与视觉重心',
          isMdxTypography: true,
          jsx: CompositionAxisArticle,
        }),
      }),
    },
  }),

  buildLocalBookEntry({
    slug: 'local-cloud-handbook',
    title: '零 iframe 静态书手记',
    subtitle: 'EXPUB-BOOK V1',
    edition: 'VOL. 05',
    description: 'ExPubBook 本地直包与独立静态站部署架构全解。',
    author: 'ExPub Engineering',
    coverBg: '#E1F1FD',
    backBg: '#92BFE3',
    isLightCover: true,
    CoverComponent: SkyBlueprintCover,
    chapterIcons: {
      architecture: Layers,
      deployment: Terminal,
    },
    chapters: [
      {
        slug: 'architecture',
        title: '零 iframe 架构',
        order: 1,
        articles: [
          {
            slug: 'zero-iframe',
            title: '零 iframe 静态书包架构',
            order: 1,
            mode: 'module',
            entry: 'local://architecture/zero-iframe',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
      {
        slug: 'deployment',
        title: '静态分发与缓存',
        order: 2,
        articles: [
          {
            slug: 'static-deploy',
            title: '静态托管与缓存策略',
            order: 1,
            mode: 'module',
            entry: 'local://deployment/static-deploy',
            isMdxTypography: true,
            isSelfTitled: true,
          },
        ],
      },
    ],
    loaders: {
      'architecture/zero-iframe': async () => ({
        default: defineExPubBookArticle({
          title: '零 iframe 静态书包架构',
          isMdxTypography: true,
          jsx: ZeroIframeArchArticle,
        }),
      }),
      'deployment/static-deploy': async () => ({
        default: defineExPubBookArticle({
          title: '静态托管与缓存策略',
          isMdxTypography: true,
          jsx: StaticDeployArticle,
        }),
      }),
    },
  }),
]

export function findLocalBookDevEntry(sourceId: string): I_LocalBookDevEntry | undefined {
  return LOCAL_BOOK_DEV_ENTRIES.find((entry) => entry.id === sourceId)
}

/**
 * ExPubBook开发（BookDev）内置本地书注册表（全部通过 createLocalExPubBookSource 构造）。
 * 无需外部服务器即可直接在展架上预览多套精装封面与 3D 翻页效果，点击即进入 <ExPubBookReader> 阅读与交互。
 */
import type { ComponentType } from 'react'
import { isNotNil } from 'es-toolkit/predicate'
import {
  BookOpen,
  Compass,
  Grid,
  KeyRound,
  Layers,
  Lock,
  Palette,
  ShieldAlert,
  Sliders,
  Sparkles,
  Terminal,
} from 'lucide-react'
import {
  EXPUB_BOOK_PROTOCOL,
  EXPUB_BOOK_PROTOCOL_VERSION,
  createLocalExPubBookSource,
  createRemoteExPubBookSource,
  defineExPubBookArticle,
  type ExPubBookFetchResponseLike,
  type ExPubBookManifest,
  type ExPubBookSearchIndex,
  type ExPubBookSearchItem,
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
  CrimsonSealCover,
  ObsidianVaultCover,
  SkyBlueprintCover,
  SlateCipherCover,
  SwissIvoryCover,
  VermilionPrintCover,
  type I_LocalBookCoverArtProps,
} from './covers'
import {
  ARTICLE_CIPHER_BASE_URL,
  ARTICLE_CIPHER_ENC_BASE64_FILES,
  ARTICLE_CIPHER_JSON_FILES,
  ARTICLE_CIPHER_MANIFEST,
} from './encryptedArticleData'
import {
  FULL_LOCKED_BOOK_BASE_URL,
  FULL_LOCKED_BOOK_ENC_BASE64_FILES,
  FULL_LOCKED_BOOK_MANIFEST,
} from './encryptedFullBookData'
import {
  ENCRYPTED_VAULT_BASE_URL,
  ENCRYPTED_VAULT_ENC_BASE64_FILES,
  ENCRYPTED_VAULT_JSON_FILES,
  ENCRYPTED_VAULT_MANIFEST,
} from './encryptedVaultData'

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
  isEncrypted?: boolean
  encryptionScope?: 'book' | 'chapter' | 'article'
  CoverComponent: ComponentType<I_LocalBookCoverArtProps>
  source: ExPubBookSource
}

function decodeBase64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = globalThis.atob(b64)
  const buf = new ArrayBuffer(binary.length)
  const view = new Uint8Array(buf)
  for (let idx = 0; idx < binary.length; idx += 1) {
    view[idx] = binary.charCodeAt(idx)
  }
  return buf
}

function buildLocalEncryptedVaultEntry(): I_LocalBookDevEntry {
  const fetchImpl = async (url: string): Promise<ExPubBookFetchResponseLike> => {
    const cleanUrl = url.split('?')[0]
    const relPath = cleanUrl.startsWith(ENCRYPTED_VAULT_BASE_URL)
      ? cleanUrl.slice(ENCRYPTED_VAULT_BASE_URL.length)
      : cleanUrl

    if (Object.prototype.hasOwnProperty.call(ENCRYPTED_VAULT_JSON_FILES, relPath)) {
      const payload = ENCRYPTED_VAULT_JSON_FILES[relPath]
      return {
        ok: true,
        status: 200,
        json: async () => payload,
      }
    }

    if (Object.prototype.hasOwnProperty.call(ENCRYPTED_VAULT_ENC_BASE64_FILES, relPath)) {
      const b64 = ENCRYPTED_VAULT_ENC_BASE64_FILES[relPath]
      return {
        ok: true,
        status: 200,
        json: async () => ({}),
        arrayBuffer: async () => decodeBase64ToArrayBuffer(b64),
      }
    }

    return {
      ok: false,
      status: 404,
      json: async () => ({}),
      arrayBuffer: async () => new ArrayBuffer(0),
    }
  }

  const source = createRemoteExPubBookSource({
    id: ENCRYPTED_VAULT_MANIFEST.slug,
    baseUrl: ENCRYPTED_VAULT_BASE_URL,
    manifest: ENCRYPTED_VAULT_MANIFEST,
    fetchImpl,
    chapterIcons: {
      trial: BookOpen,
      vault: Lock,
    },
  })

  return {
    id: ENCRYPTED_VAULT_MANIFEST.slug,
    slug: ENCRYPTED_VAULT_MANIFEST.slug,
    title: ENCRYPTED_VAULT_MANIFEST.title,
    subtitle: 'EPBK V1 VAULT',
    edition: 'VOL. 06',
    description: isNotNil(ENCRYPTED_VAULT_MANIFEST.description)
      ? ENCRYPTED_VAULT_MANIFEST.description
      : ENCRYPTED_VAULT_MANIFEST.title,
    chapterCount: ENCRYPTED_VAULT_MANIFEST.chapters.length,
    articleCount: countArticles(ENCRYPTED_VAULT_MANIFEST),
    coverBg: '#141926',
    backBg: '#0A0D14',
    isLightCover: false,
    isEncrypted: true,
    encryptionScope: 'chapter',
    CoverComponent: ObsidianVaultCover,
    source,
  }
}

function buildLocalFullLockedBookEntry(): I_LocalBookDevEntry {
  const fetchImpl = async (url: string): Promise<ExPubBookFetchResponseLike> => {
    const cleanUrl = url.split('?')[0]
    const relPath = cleanUrl.startsWith(FULL_LOCKED_BOOK_BASE_URL)
      ? cleanUrl.slice(FULL_LOCKED_BOOK_BASE_URL.length)
      : cleanUrl

    if (relPath === 'manifest.json') {
      return {
        ok: true,
        status: 200,
        json: async () => FULL_LOCKED_BOOK_MANIFEST,
      }
    }

    if (Object.prototype.hasOwnProperty.call(FULL_LOCKED_BOOK_ENC_BASE64_FILES, relPath)) {
      const b64 = FULL_LOCKED_BOOK_ENC_BASE64_FILES[relPath]
      return {
        ok: true,
        status: 200,
        json: async () => ({}),
        arrayBuffer: async () => decodeBase64ToArrayBuffer(b64),
      }
    }

    return {
      ok: false,
      status: 404,
      json: async () => ({}),
      arrayBuffer: async () => new ArrayBuffer(0),
    }
  }

  const source = createRemoteExPubBookSource({
    id: FULL_LOCKED_BOOK_MANIFEST.slug,
    baseUrl: FULL_LOCKED_BOOK_BASE_URL,
    manifest: FULL_LOCKED_BOOK_MANIFEST,
    fetchImpl,
    chapterIcons: {
      briefing: ShieldAlert,
      rotation: KeyRound,
    },
  })

  return {
    id: FULL_LOCKED_BOOK_MANIFEST.slug,
    slug: FULL_LOCKED_BOOK_MANIFEST.slug,
    title: FULL_LOCKED_BOOK_MANIFEST.title,
    subtitle: 'FULL LOCKED',
    edition: 'VOL. 07',
    description: isNotNil(FULL_LOCKED_BOOK_MANIFEST.description)
      ? FULL_LOCKED_BOOK_MANIFEST.description
      : FULL_LOCKED_BOOK_MANIFEST.title,
    chapterCount: FULL_LOCKED_BOOK_MANIFEST.chapters.length,
    articleCount: countArticles(FULL_LOCKED_BOOK_MANIFEST),
    coverBg: '#2B1218',
    backBg: '#17090C',
    isLightCover: false,
    isEncrypted: true,
    encryptionScope: 'book',
    CoverComponent: CrimsonSealCover,
    source,
  }
}

function buildLocalArticleCipherEntry(): I_LocalBookDevEntry {
  const fetchImpl = async (url: string): Promise<ExPubBookFetchResponseLike> => {
    const cleanUrl = url.split('?')[0]
    const relPath = cleanUrl.startsWith(ARTICLE_CIPHER_BASE_URL)
      ? cleanUrl.slice(ARTICLE_CIPHER_BASE_URL.length)
      : cleanUrl

    if (Object.prototype.hasOwnProperty.call(ARTICLE_CIPHER_JSON_FILES, relPath)) {
      const payload = ARTICLE_CIPHER_JSON_FILES[relPath]
      return {
        ok: true,
        status: 200,
        json: async () => payload,
      }
    }

    if (Object.prototype.hasOwnProperty.call(ARTICLE_CIPHER_ENC_BASE64_FILES, relPath)) {
      const b64 = ARTICLE_CIPHER_ENC_BASE64_FILES[relPath]
      return {
        ok: true,
        status: 200,
        json: async () => ({}),
        arrayBuffer: async () => decodeBase64ToArrayBuffer(b64),
      }
    }

    return {
      ok: false,
      status: 404,
      json: async () => ({}),
      arrayBuffer: async () => new ArrayBuffer(0),
    }
  }

  const source = createRemoteExPubBookSource({
    id: ARTICLE_CIPHER_MANIFEST.slug,
    baseUrl: ARTICLE_CIPHER_BASE_URL,
    manifest: ARTICLE_CIPHER_MANIFEST,
    fetchImpl,
    chapterIcons: {
      'mixed-notes': KeyRound,
    },
  })

  return {
    id: ARTICLE_CIPHER_MANIFEST.slug,
    slug: ARTICLE_CIPHER_MANIFEST.slug,
    title: ARTICLE_CIPHER_MANIFEST.title,
    subtitle: 'ARTICLE KEYS',
    edition: 'VOL. 08',
    description: isNotNil(ARTICLE_CIPHER_MANIFEST.description)
      ? ARTICLE_CIPHER_MANIFEST.description
      : ARTICLE_CIPHER_MANIFEST.title,
    chapterCount: ARTICLE_CIPHER_MANIFEST.chapters.length,
    articleCount: countArticles(ARTICLE_CIPHER_MANIFEST),
    coverBg: '#10212B',
    backBg: '#081218',
    isLightCover: false,
    isEncrypted: true,
    encryptionScope: 'article',
    CoverComponent: SlateCipherCover,
    source,
  }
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
  searchArticles?: readonly ExPubBookSearchItem[]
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

  const searchIndex: ExPubBookSearchIndex | undefined =
    options.searchArticles && options.searchArticles.length > 0
      ? {
          protocol: EXPUB_BOOK_PROTOCOL,
          protocolVersion: EXPUB_BOOK_PROTOCOL_VERSION,
          bookSlug: options.slug,
          articles: options.searchArticles,
        }
      : void 0

  const source = createLocalExPubBookSource({
    manifest,
    loaders: options.loaders,
    searchIndex,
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
    searchArticles: [
      {
        chapterSlug: 'grid-rhythm',
        chapterTitle: '网格与阅读节奏',
        articleSlug: 'vertical-cadence',
        title: '版面网格与阅读节奏',
        headings: ['垂直节拍与行宽控制', '标题层级与留白秩序'],
        text: '优秀的电子书让字号、行距、段间距与留白形成稳定的垂直节拍。中文正文在 650px–735px 的阅读幅面内配合 1.75 倍行高回扫负担最低。',
        sections: [
          {
            headingId: 'vertical-cadence',
            headingText: '垂直节拍与行宽控制',
            text: '中文正文在 650px–735px 的阅读幅面内、配合 1.75 倍行高与适度段间距，眼睛换行时的回扫负担最低。',
            code: '--expub-book-content-max-width: 720px; --expub-prose-line-height: 1.8;',
          },
          {
            headingId: 'visual-hierarchy',
            headingText: '标题层级与留白秩序',
            text: '二级标题承担章节切片职责，三级标题负责要点收束，段前留白大于段后留白自然绑定视觉群组。',
          },
        ],
      },
      {
        chapterSlug: 'paper-ink',
        chapterTitle: '纸墨与暗色层次',
        articleSlug: 'contrast-and-dark',
        title: '纸墨对比与暗色阅读',
        headings: ['柔和对比度预算', '代码块与正文协调'],
        text: '屏幕自发光与纸张反射光的物理差异决定了暗色模式绝不能简单反色。正文墨色对比度控制在 7:1 至 11:1，代码块采用 JetBrains Mono 等宽字族。',
        sections: [
          {
            headingId: 'contrast-budget',
            headingText: '柔和对比度预算',
            text: '正文墨色保持在背景对比度 7:1 至 11:1 之间，降低纯白眩光、保留柔和暖灰层级。',
          },
          {
            headingId: 'code-harmony',
            headingText: '代码块与正文协调',
            text: '代码区块采用独立高亮配色线与 JetBrains Mono 等宽字族，使技术片段与中文散文并排时不显突兀。',
          },
        ],
      },
    ],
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
    searchArticles: [
      {
        chapterSlug: 'tokens',
        chapterTitle: '语义色彩原语',
        articleSlug: 'semantic-tiers',
        title: '语义色彩令牌体系',
        headings: ['三层令牌分工', '零闪烁主题同步'],
        text: '颜色命名描述用途而非色相，消费 --background、--foreground 与 --primary 即可无缝切换 8 套主题；首屏内联防闪烁脚本消除白屏闪动。',
        sections: [
          {
            headingId: 'three-tiers',
            headingText: '三层令牌分工',
            text: '基础色阶 Palette、语义层 Semantic 与组件层 Component 三层分工清晰解耦。',
          },
          {
            headingId: 'theme-sync',
            headingText: '零闪烁主题同步',
            text: '通过首屏内联防闪烁脚本在 DOM 绘制前写入主题标记，静态预渲染与桌面端零闪烁。',
          },
        ],
      },
      {
        chapterSlug: 'motion',
        chapterTitle: '微交互与动效物理',
        articleSlug: 'motion-physics',
        title: '微交互物理与克制动效',
        headings: ['合成层安全边界', '跨页面共享元素过渡'],
        text: '优先只驱动 transform 与 opacity，避免在 3D 透视上下文内叠加动态 filter blur 或外投阴影动画；通过单实例桥接 layoutId 实现共享元素过渡。',
        sections: [
          {
            headingId: 'compositor-safety',
            headingText: '合成层安全边界',
            text: '避免在 3D 透视上下文内叠加动态 filter blur 或外投阴影动画，以防 WebKit 结束退层时出现画面跳变。',
          },
          {
            headingId: 'shared-elements',
            headingText: '跨页面共享元素过渡',
            text: '通过单实例桥接的共享 layoutId 容器，书架立体封面可平滑过渡为阅读页头图，兼容 SSR 水合。',
          },
        ],
      },
    ],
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
    searchArticles: [
      {
        chapterSlug: 'interactive-lab',
        chapterTitle: '互动标本实验台',
        articleSlug: 'live-layout-lab',
        title: '互动标本：版面参数实时推演',
        headings: ['实时排布实验台', 'Donut 隔离原则'],
        text: '直接运行在 ExPubBookReader 内的本地 TSX 交互文章，通过 ExPubProseIgnore Donut 保护罩隔离交互控件与正文排版皮肤。',
        sections: [
          {
            headingId: 'live-playground',
            headingText: '实时排布实验台',
            text: '支持实时调节栏数（1/2/3 列）与行高滑块，演示原生 TSX 交互与 ExPubProseIgnore 样式隔离。',
          },
          {
            headingId: 'isolation-principle',
            headingText: 'Donut 隔离原则',
            text: '正文继续享受统一字体、行高与标题编号，嵌入交互组件通过 Donut 保护罩跳过正文选择器。',
          },
        ],
      },
      {
        chapterSlug: 'plates',
        chapterTitle: '古典图录与注记',
        articleSlug: 'botanical-plates',
        title: '标本图录与双栏注释',
        headings: ['图注的秩序感', '布面精装的色彩情绪'],
        text: '古典植物志将高精度线稿置左、拉丁学名与采集笔记置右，深墨绿配香槟金在亮暗模式下均沉静温润。',
        sections: [
          {
            headingId: 'caption-craft',
            headingText: '图注的秩序感',
            text: '图注字号比正文小一阶，采用等宽或小型大写字母标明编号与比例尺。',
          },
          {
            headingId: 'cloth-binding',
            headingText: '布面精装的色彩情绪',
            text: '深墨绿配香槟金是出版史上的经典组合，亮暗展架均保持温润质感。',
          },
        ],
      },
    ],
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
    searchArticles: [
      {
        chapterSlug: 'space',
        chapterTitle: '空间与光影切片',
        articleSlug: 'proportion-light',
        title: '空间比例与光影切片',
        headings: ['光影即材质', '留白承载重量'],
        text: '建筑画册封面保留一道拱门、一块体量与索引编号，克制的 1px 顶部高光与 7px 窄书脊折缝更接近真实纸张触感。',
        sections: [
          {
            headingId: 'light-as-material',
            headingText: '光影即材质',
            text: '克制的 1px 顶部高光与 7px 窄书脊折缝，比厚重渐变高光更接近真实纸张与硬壳触感。',
          },
          {
            headingId: 'negative-space',
            headingText: '留白承载重量',
            text: '留出宽裕四周边界，高饱和度朱红反而显得沉稳克制。',
          },
        ],
      },
      {
        chapterSlug: 'composition',
        chapterTitle: '构图轴线法则',
        articleSlug: 'visual-axis',
        title: '构图轴线与视觉重心',
        headings: ['底部锚定信息栏'],
        text: '左侧书脊是天然垂直锚点，主体元素与左折缝拉开 20px 呼吸距，书名与统计统一沉底对齐。',
        sections: [
          {
            headingId: 'golden-anchor',
            headingText: '底部锚定信息栏',
            text: '书名、细分隔线与章节计数统一沉底对齐，使书架上不同画风精装书横向并列秩序井然。',
          },
        ],
      },
    ],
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
    searchArticles: [
      {
        chapterSlug: 'architecture',
        chapterTitle: '零 iframe 架构',
        articleSlug: 'zero-iframe',
        title: '零 iframe 静态书包架构',
        headings: ['本地直包与远端挂载同构', '书内共享依赖剪枝'],
        text: '把一本书独立构建成纯静态 dist-book 目录：纯文本 MDX 编译为静态 JSON，交互 TSX 编译为工厂 ESM 模块，由宿主注入 React 运行，并自动剪枝未引用共享模块。',
        sections: [
          {
            headingId: 'local-and-remote',
            headingText: '本地直包与远端挂载同构',
            text: 'createLocalExPubBookSource 与 createRemoteExPubBookSource 共享同一套 ExPubBookSource 协议与 ExPubBookReader。',
            code: 'createLocalExPubBookSource({ manifest, loaders })',
          },
          {
            headingId: 'shared-pruning',
            headingText: '书内共享依赖剪枝',
            text: 'shared/ 目录天然共享，three.js 等重依赖按声明提升至全书共享池，未引用模块构建期自动剪枝。',
          },
        ],
      },
      {
        chapterSlug: 'deployment',
        chapterTitle: '静态分发与缓存',
        articleSlug: 'static-deploy',
        title: '静态托管与缓存策略',
        headings: ['内容哈希防旧缓存', '跨域头配置'],
        text: 'dist-book 产物可直接部署到 GitHub Pages、Cloudflare Pages 或 R2，通过 ?v=hash 缓存防过期并配置 Access-Control-Allow-Origin: * 实现零 iframe 跨域读取。',
        sections: [
          {
            headingId: 'content-hash',
            headingText: '内容哈希防旧缓存',
            text: 'manifest.json 用短缓存或 no-store，文章正文与共享模块通过 ?v=hash 长效缓存。',
          },
          {
            headingId: 'cors-ready',
            headingText: '跨域头配置',
            text: '开启 Access-Control-Allow-Origin: * 即可在任意宿主站与本地 ExPubGo 桌面端零 iframe 读取。',
          },
        ],
      },
    ],
  }),

  buildLocalEncryptedVaultEntry(),
  buildLocalFullLockedBookEntry(),
  buildLocalArticleCipherEntry(),
]

export function findLocalBookDevEntry(sourceId: string): I_LocalBookDevEntry | undefined {
  return LOCAL_BOOK_DEV_ENTRIES.find((entry) => entry.id === sourceId)
}

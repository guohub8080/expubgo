/**
 * 微信公众号专区内置「虚拟模拟样例」的数据与离线封面（纯前端内存数据，绝不调用微信官方接口）。
 * 封面图与富文本正文均融入 ExPubGo 原生蓝青六边形 favicon 元素，保持全套品牌统一识别。
 */
import { has } from 'es-toolkit/compat'
import type { I_DraftArticle, I_DraftDetail, I_DraftSummary } from '@dev/wechatApi'

function encodeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** 原生 ExPubGo favicon 蓝青六边形主体路径（原始中心约 297.6 × 304.35） */
const EXPUB_FAVICON_SHAPES = `
  <path fill="#FFFFFF" d="M297.6,20.3L51.6,162.3v284.1l246,142,246-142V162.3L297.6,20.3Z"/>
  <path fill="#1976D2" d="M106.3,225.4v189.4l164,94.7v-189.4l-164-94.7ZM243,51.8l54.7-31.6,246,142v31.6l-218.7,126.3v189.4s164-94.7,164-94.7v-63.1l-109.3,63.1v-63.1l164-94.7v189.4s-246,142-246,142L51.6,446.4V162.3l27.3-15.8,218.7,126.3,164-94.7L243,51.8Z"/>
  <polygon fill="#4DD0E1" points="79 146.5 297.6 20.3 297.6 272.8 79 146.5"/>
`

/** 单色线框水印版 ExPubGo 六边形轮廓 */
const EXPUB_FAVICON_OUTLINE =
  '<path d="M297.6,20.3L51.6,162.3v284.1l246,142,246-142V162.3L297.6,20.3Z"/>'

/** 嵌入式小徽标 SVG（用于模拟文章正文页眉与落款） */
function inlineFaviconBadge(size: number): string {
  return `<svg width="${size}" height="${size}" viewBox="20 0 560 610" xmlns="http://www.w3.org/2000/svg" style="display:inline-block;vertical-align:middle;flex-shrink:0;">${EXPUB_FAVICON_SHAPES}</svg>`
}

const COVER_WELCOME_SVG = encodeSvgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 383">
    <defs>
      <linearGradient id="cov-w-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0D274D"/>
        <stop offset="55%" stop-color="#14448A"/>
        <stop offset="100%" stop-color="#0B1E3D"/>
      </linearGradient>
    </defs>
    <rect width="900" height="383" fill="url(#cov-w-bg)"/>
    <g stroke="#FFFFFF" stroke-opacity="0.07" stroke-width="1">
      <line x1="0" y1="96" x2="900" y2="96"/>
      <line x1="0" y1="192" x2="900" y2="192"/>
      <line x1="0" y1="288" x2="900" y2="288"/>
      <line x1="225" y1="0" x2="225" y2="383"/>
      <line x1="450" y1="0" x2="450" y2="383"/>
      <line x1="675" y1="0" x2="675" y2="383"/>
    </g>
    <!-- 背景巨幅 ExPubGo 六边形水印 -->
    <g transform="translate(520 -55) scale(0.76)" fill="none" stroke="#4DD0E1" stroke-opacity="0.16" stroke-width="6">
      ${EXPUB_FAVICON_OUTLINE}
    </g>
    <g transform="translate(572 -10) scale(0.60)" fill="#4DD0E1" fill-opacity="0.08">
      ${EXPUB_FAVICON_OUTLINE}
    </g>
    <!-- 右侧发光 ExPubGo 原生 favicon 主视觉 -->
    <g transform="translate(626 78) scale(0.38)" opacity="0.28" fill="#041024">
      ${EXPUB_FAVICON_OUTLINE}
    </g>
    <g transform="translate(626 70) scale(0.38)">
      ${EXPUB_FAVICON_SHAPES}
    </g>
    <!-- 左上小型 favicon 标识 + 排版 -->
    <g transform="translate(58 92) scale(0.068)">
      ${EXPUB_FAVICON_SHAPES}
    </g>
    <text x="106" y="119" fill="#7DD3FC" font-family="sans-serif" font-size="20" font-weight="600" letter-spacing="3">EXPUBGO · DEMO</text>
    <text x="60" y="206" fill="#FFFFFF" font-family="sans-serif" font-size="48" font-weight="700">公众号创作与预览工作台</text>
    <text x="60" y="264" fill="#BAE6FD" font-family="sans-serif" font-size="22">虚拟模拟样例 · 多篇推送、原图裁剪与实时预览</text>
  </svg>`,
)

const COVER_SVG_INTERACT = encodeSvgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="cov-i-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#EBF5FF"/>
        <stop offset="100%" stop-color="#CBE4FF"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#cov-i-bg)"/>
    <g stroke="#1976D2" stroke-opacity="0.10" stroke-width="1.5" fill="none">
      <rect x="34" y="34" width="332" height="332" rx="28"/>
      <circle cx="200" cy="200" r="136"/>
    </g>
    <g transform="translate(76 78) scale(0.42)" opacity="0.14" fill="#0B2E66">
      ${EXPUB_FAVICON_OUTLINE}
    </g>
    <g transform="translate(76 70) scale(0.42)">
      ${EXPUB_FAVICON_SHAPES}
    </g>
  </svg>`,
)

const COVER_CROP_GUIDE = encodeSvgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 383">
    <defs>
      <linearGradient id="cov-c-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#102A54"/>
        <stop offset="100%" stop-color="#1E3A6E"/>
      </linearGradient>
    </defs>
    <rect width="900" height="383" fill="url(#cov-c-bg)"/>
    <!-- 2.35:1 与 1:1 裁剪框示意图，两档安全区中央均锚定 ExPubGo favicon -->
    <rect x="548" y="48" width="286" height="122" rx="14" fill="#1976D2" fill-opacity="0.22" stroke="#7DD3FC" stroke-width="2"/>
    <g transform="translate(651 64) scale(0.145)">
      ${EXPUB_FAVICON_SHAPES}
    </g>
    <text x="566" y="76" fill="#BAE6FD" font-family="monospace" font-size="15">2.35:1</text>

    <rect x="626" y="196" width="130" height="130" rx="14" fill="#4DD0E1" fill-opacity="0.16" stroke="#4DD0E1" stroke-width="2"/>
    <g transform="translate(651 217) scale(0.145)">
      ${EXPUB_FAVICON_SHAPES}
    </g>
    <text x="640" y="220" fill="#A5F3FC" font-family="monospace" font-size="14">1:1</text>

    <g transform="translate(58 92) scale(0.068)">
      ${EXPUB_FAVICON_SHAPES}
    </g>
    <text x="106" y="119" fill="#93C5FD" font-family="sans-serif" font-size="20" font-weight="600" letter-spacing="3">EXPUBGO · COVER SPEC</text>
    <text x="60" y="206" fill="#FFFFFF" font-family="sans-serif" font-size="46" font-weight="700">2.35:1 与 1:1 双档封面</text>
    <text x="60" y="264" fill="#CBD5E1" font-family="sans-serif" font-size="22">头条横幅与分享卡片各自独立构图，原图裁剪不糊边</text>
  </svg>`,
)

const COVER_SYNC_GUIDE = encodeSvgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 383">
    <defs>
      <linearGradient id="cov-s-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#EEF6FF"/>
        <stop offset="100%" stop-color="#D4E8FF"/>
      </linearGradient>
    </defs>
    <rect width="900" height="383" fill="url(#cov-s-bg)"/>
    <g stroke="#1976D2" stroke-opacity="0.09" stroke-width="1">
      <line x1="0" y1="96" x2="900" y2="96"/>
      <line x1="0" y1="192" x2="900" y2="192"/>
      <line x1="0" y1="288" x2="900" y2="288"/>
      <line x1="560" y1="0" x2="560" y2="383"/>
      <line x1="730" y1="0" x2="730" y2="383"/>
    </g>
    <g transform="translate(612 72) scale(0.40)" opacity="0.14" fill="#0B2E66">
      ${EXPUB_FAVICON_OUTLINE}
    </g>
    <g transform="translate(612 64) scale(0.40)">
      ${EXPUB_FAVICON_SHAPES}
    </g>
    <g transform="translate(58 92) scale(0.068)">
      ${EXPUB_FAVICON_SHAPES}
    </g>
    <text x="106" y="119" fill="#1565C0" font-family="sans-serif" font-size="20" font-weight="700" letter-spacing="3">EXPUBGO · DESKTOP</text>
    <text x="60" y="206" fill="#0F2952" font-family="sans-serif" font-size="46" font-weight="700">绑定真实公众号指南</text>
    <text x="60" y="264" fill="#33537D" font-family="sans-serif" font-size="22">凭据仅存本机，桌面端直连官方草稿箱与素材库</text>
  </svg>`,
)

function buildArticleColophon(): string {
  return `
    <section style="margin-top: 24px; padding-top: 14px; border-top: 1px dashed #cbd5e1; display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: #64748b;">
      <span style="display: inline-flex; align-items: center; gap: 6px;">
        ${inlineFaviconBadge(18)}
        <strong style="color: #1976d2; font-weight: 600;">ExPubGo</strong>
        <span>示例公众号 · 本地虚拟样例</span>
      </span>
      <span style="font-family: ui-monospace, monospace; font-size: 11px; color: #94a3b8;">DEMO</span>
    </section>
  `
}

function buildMockArticle(options: {
  title: string
  author: string
  digest: string
  thumbUrl: string
  content: string
}): I_DraftArticle {
  return {
    articleType: 'news',
    title: options.title,
    author: options.author,
    digest: options.digest,
    content: options.content,
    contentSourceUrl: '',
    thumbMediaId: '',
    thumbUrl: options.thumbUrl,
    isShowCoverPic: false,
    needOpenComment: false,
    onlyFansCanComment: false,
    tempUrl: '',
    imageMediaIds: [],
    crops: [],
    raw: {},
  }
}

const DEMO_PUSH_1_ARTICLES: I_DraftArticle[] = [
  buildMockArticle({
    title: '欢迎体验 ExPubGo 公众号工作台',
    author: 'ExPubGo 示例号',
    digest: '本地内置虚拟模拟样例，融入 ExPubGo 品牌视觉，演示多篇推送、实时预览与版面调宽。',
    thumbUrl: COVER_WELCOME_SVG,
    content: `
      <section style="font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; color: #1f2937; line-height: 1.85; font-size: 15px;">
        <section style="border-radius: 12px; background: linear-gradient(135deg, #0f2952 0%, #1565c0 100%); padding: 22px 20px; color: #ffffff; margin-bottom: 20px;">
          <section style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
            ${inlineFaviconBadge(24)}
            <span style="font-size: 11px; letter-spacing: 2px; color: #93c5fd; font-weight: 600;">EXPUBGO · 虚拟模拟样例</span>
          </section>
          <h2 style="margin: 0; font-size: 20px; line-height: 1.4; font-weight: 700;">欢迎体验 ExPubGo 公众号工作台</h2>
          <p style="margin: 10px 0 0; font-size: 13px; color: #dbeafe; line-height: 1.65;">
            当前展示的是本地内置的虚拟演示账号与模拟草稿，不发起任何真实微信接口请求。
          </p>
        </section>

        <p style="margin: 0 0 14px;">
          在左侧列表中，你可以看到与微信公众平台一致的<strong>「一次推送一张大卡」</strong>版式：头条采用 2.35:1 通栏大图，次条采用 1:1 左侧方图横排。
        </p>

        <section style="border-left: 3px solid #1976d2; background: #eff6ff; padding: 12px 14px; border-radius: 0 8px 8px 0; margin: 18px 0;">
          <p style="margin: 0; font-size: 13.5px; color: #1e3a8a;">
            <strong>如何隐藏此模拟样例？</strong><br/>
            当你添加了至少 1 个真实微信公众号账号后（首页专区数量 &gt; 1），可直接点击本页左侧顶部或右侧面板中的「隐藏样例」按钮将其隐藏，随时可在「微信公众号配置」中恢复。
          </p>
        </section>

        <h3 style="margin: 22px 0 10px; font-size: 16px; color: #0f172a;">你可以在这里体验什么？</h3>
        <ul style="margin: 0 0 16px; padding-left: 20px; color: #334155;">
          <li style="margin-bottom: 6px;">在左侧点击切换头条、次条以及另外两条模拟草稿推送；</li>
          <li style="margin-bottom: 6px;">在右侧拖动「内容宽度」滑杆，实时验证不同手机屏宽下的阅读折行；</li>
          <li>通过顶部导航进入「微信公众号配置」绑定真实 AppID / AppSecret，开启云端草稿同步与素材库管理。</li>
        </ul>
        ${buildArticleColophon()}
      </section>
    `,
  }),
  buildMockArticle({
    title: 'SVG 交互与静态文章同步指南',
    author: 'ExPubGo 示例号',
    digest: '展示双篇合辑推送中的次条排版，说明如何将静态文章与 SMIL 动效安全导入公众号。',
    thumbUrl: COVER_SVG_INTERACT,
    content: `
      <section style="font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; color: #1f2937; line-height: 1.85; font-size: 15px;">
        <section style="display: flex; align-items: center; gap: 10px; margin-bottom: 14px;">
          ${inlineFaviconBadge(26)}
          <h2 style="margin: 0; font-size: 19px; color: #0f172a;">SVG 交互与静态文章同步指南</h2>
        </section>
        <p style="margin: 0 0 14px;">
          这一篇是本次模拟推送里的<strong>次条</strong>，用于演示多篇推送在同一张大卡内上下排布并一键切换预览的效果。
        </p>
        <section style="border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px 16px; background: #f0f7ff; margin: 16px 0;">
          <p style="margin: 0 0 6px; font-size: 13px; font-weight: 600; color: #1e3a8a;">静态化拍平要点</p>
          <p style="margin: 0; font-size: 13.5px; color: #334155; line-height: 1.7;">
            微信公众号正文不支持运行外部 JavaScript。通过 ExPubGo 的静态化管线与 SMIL 事件热区，可以把复杂图文交互安全拍平为公众号编辑器可保留的纯静态节点树。
          </p>
        </section>
        <p style="margin: 0; color: #64748b; font-size: 13.5px;">
          提示：在桌面端绑定真实公众号后，可将本地草稿或高级开发服务生成的文章直接并入推送并同步到微信后台。
        </p>
        ${buildArticleColophon()}
      </section>
    `,
  }),
]

const DEMO_PUSH_2_ARTICLES: I_DraftArticle[] = [
  buildMockArticle({
    title: '双档封面裁剪（2.35:1 与 1:1）实用要点',
    author: 'ExPubGo 设计规范',
    digest: '同一张封面原图同时适配 900×383 文章封面与 383×383 分享卡片的构图策略。',
    thumbUrl: COVER_CROP_GUIDE,
    content: `
      <section style="font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; color: #1f2937; line-height: 1.85; font-size: 15px;">
        <section style="display: flex; align-items: center; gap: 10px; margin-bottom: 14px;">
          ${inlineFaviconBadge(26)}
          <h2 style="margin: 0; font-size: 19px; color: #0f172a;">双档封面裁剪（2.35:1 与 1:1）实用要点</h2>
        </section>
        <p style="margin: 0 0 14px;">
          公众号推送的封面图同时承担两个展示位：头条横幅与消息列表采用 <strong>2.35:1（900×383）</strong>，次条与转发分享卡片采用 <strong>1:1（383×383）</strong>。
        </p>
        <section style="display: flex; gap: 10px; margin: 16px 0;">
          <section style="flex: 1; border-radius: 8px; background: #eff6ff; padding: 12px; border: 1px solid #bfdbfe;">
            <p style="margin: 0 0 4px; font-size: 12px; font-weight: 600; color: #1d4ed8;">2.35:1 文章封面</p>
            <p style="margin: 0; font-size: 12.5px; color: #334155;">900 × 383，主体偏中偏左留出安全边</p>
          </section>
          <section style="flex: 1; border-radius: 8px; background: #ecfeff; padding: 12px; border: 1px solid #a5f3fc;">
            <p style="margin: 0 0 4px; font-size: 12px; font-weight: 600; color: #0e7490;">1:1 分享卡片</p>
            <p style="margin: 0; font-size: 12.5px; color: #334155;">383 × 383，核心视觉落在中央方框内</p>
          </section>
        </section>
        <p style="margin: 0;">
          在首页点击「微信封面制作」可以直接拖拽调节两档裁剪框，导出精准坐标给草稿箱复用。
        </p>
        ${buildArticleColophon()}
      </section>
    `,
  }),
]

const DEMO_PUSH_3_ARTICLES: I_DraftArticle[] = [
  buildMockArticle({
    title: '添加真实公众号后的完整能力说明',
    author: 'ExPubGo',
    digest: '了解 AppID、AppSecret 与本机 IP 白名单配置方式，解锁云端草稿同步与素材库。',
    thumbUrl: COVER_SYNC_GUIDE,
    content: `
      <section style="font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; color: #1f2937; line-height: 1.85; font-size: 15px;">
        <section style="display: flex; align-items: center; gap: 10px; margin-bottom: 14px;">
          ${inlineFaviconBadge(26)}
          <h2 style="margin: 0; font-size: 19px; color: #0f172a;">添加真实公众号后的完整能力说明</h2>
        </section>
        <p style="margin: 0 0 14px;">
          前往「微信公众号配置」录入真实账号的 <code>AppID</code> 与 <code>AppSecret</code> 并通过稳定版凭据验证后，凭据仅保存在本机，不经过任何第三方服务器。
        </p>
        <ol style="margin: 0 0 16px; padding-left: 20px; color: #334155;">
          <li style="margin-bottom: 6px;">实时拉取云端草稿箱列表、多篇推送合辑与封面原图；</li>
          <li style="margin-bottom: 6px;">自由调序、并入或拆出篇目，一键同步到微信后台并自动保留写前快照；</li>
          <li>在云端素材库管理图片、图文封面与多媒体资源。</li>
        </ol>
        <p style="margin: 0; color: #64748b; font-size: 13.5px;">
          配置好真实账号后，首页微信公众号专区的书本数量超过 1 个，即可随时在此将本模拟样例隐藏。
        </p>
        ${buildArticleColophon()}
      </section>
    `,
  }),
]

/** 模拟推送列表（3 条推送，共 4 篇示例图文） */
export const VIRTUAL_DEMO_DRAFT_ITEMS: I_DraftSummary[] = [
  {
    mediaId: '__demo_push_1__',
    updateTime: 1797400000,
    articles: DEMO_PUSH_1_ARTICLES,
  },
  {
    mediaId: '__demo_push_2__',
    updateTime: 1797310000,
    articles: DEMO_PUSH_2_ARTICLES,
  },
  {
    mediaId: '__demo_push_3__',
    updateTime: 1797220000,
    articles: DEMO_PUSH_3_ARTICLES,
  },
]

export const VIRTUAL_DEMO_DRAFT_COUNT = VIRTUAL_DEMO_DRAFT_ITEMS.length

const DEMO_DETAIL_MAP: Readonly<Record<string, I_DraftDetail>> = {
  __demo_push_1__: { articles: DEMO_PUSH_1_ARTICLES },
  __demo_push_2__: { articles: DEMO_PUSH_2_ARTICLES },
  __demo_push_3__: { articles: DEMO_PUSH_3_ARTICLES },
}

export function getVirtualDemoDraftDetail(mediaId: string): I_DraftDetail | null {
  return has(DEMO_DETAIL_MAP, mediaId) ? DEMO_DETAIL_MAP[mediaId] : null
}

/**
 * 微信公众号专区内置「虚拟模拟样例」的数据与离线封面（纯前端内存数据，绝不调用微信官方接口）。
 * 供首页书本卡片首位陈列，以及点进草稿箱后的三栏预览体验与隐藏入口。
 */
import { has } from 'es-toolkit/compat'
import type { I_DraftArticle, I_DraftDetail, I_DraftSummary } from '@dev/wechatApi'

function encodeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const COVER_WELCOME_SVG = encodeSvgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 383">
    <defs>
      <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0F766E"/>
        <stop offset="55%" stop-color="#115E59"/>
        <stop offset="100%" stop-color="#134E4A"/>
      </linearGradient>
    </defs>
    <rect width="900" height="383" fill="url(#g1)"/>
    <circle cx="760" cy="96" r="165" fill="#2DD4BF" fill-opacity="0.22"/>
    <circle cx="670" cy="310" r="120" fill="#5EEAD4" fill-opacity="0.16"/>
    <g stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="1">
      <line x1="0" y1="96" x2="900" y2="96"/>
      <line x1="0" y1="192" x2="900" y2="192"/>
      <line x1="0" y1="288" x2="900" y2="288"/>
      <line x1="225" y1="0" x2="225" y2="383"/>
      <line x1="450" y1="0" x2="450" y2="383"/>
      <line x1="675" y1="0" x2="675" y2="383"/>
    </g>
    <text x="64" y="138" fill="#99F6E4" font-family="sans-serif" font-size="22" letter-spacing="4">EXPUBGO · DEMO SAMPLE</text>
    <text x="64" y="216" fill="#FFFFFF" font-family="sans-serif" font-size="52" font-weight="700">公众号创作与预览工作台</text>
    <text x="64" y="272" fill="#CCFBF1" font-family="sans-serif" font-size="24">虚拟模拟样例 · 支持多篇推送、原图裁剪与实时预览</text>
  </svg>`,
)

const COVER_SVG_INTERACT = encodeSvgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1D4ED8"/>
        <stop offset="100%" stop-color="#0F172A"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#g2)"/>
    <circle cx="290" cy="120" r="95" fill="#38BDF8" fill-opacity="0.32"/>
    <circle cx="145" cy="260" r="64" fill="#FB7185" fill-opacity="0.72"/>
    <rect x="64" y="64" width="272" height="272" rx="24" fill="none" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2"/>
  </svg>`,
)

const COVER_CROP_GUIDE = encodeSvgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 383">
    <defs>
      <linearGradient id="g3" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1E3A8A"/>
        <stop offset="100%" stop-color="#1E293B"/>
      </linearGradient>
    </defs>
    <rect width="900" height="383" fill="url(#g3)"/>
    <rect x="560" y="64" width="260" height="110" rx="14" fill="#60A5FA" fill-opacity="0.24" stroke="#93C5FD" stroke-width="2"/>
    <rect x="635" y="202" width="110" height="110" rx="14" fill="#34D399" fill-opacity="0.26" stroke="#6EE7B7" stroke-width="2"/>
    <text x="64" y="148" fill="#93C5FD" font-family="sans-serif" font-size="22" letter-spacing="3">COVER RATIO SPEC</text>
    <text x="64" y="218" fill="#FFFFFF" font-family="sans-serif" font-size="48" font-weight="700">2.35:1 与 1:1 双档封面</text>
    <text x="64" y="272" fill="#CBD5E1" font-family="sans-serif" font-size="23">头条横幅与分享卡片各自独立构图，原图裁剪不糊边</text>
  </svg>`,
)

const COVER_SYNC_GUIDE = encodeSvgDataUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 383">
    <defs>
      <linearGradient id="g4" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#9A3412"/>
        <stop offset="100%" stop-color="#431407"/>
      </linearGradient>
    </defs>
    <rect width="900" height="383" fill="url(#g4)"/>
    <circle cx="740" cy="192" r="130" fill="#FB923C" fill-opacity="0.22"/>
    <text x="64" y="148" fill="#FDBA74" font-family="sans-serif" font-size="22" letter-spacing="3">DESKTOP WORKFLOW</text>
    <text x="64" y="218" fill="#FFFFFF" font-family="sans-serif" font-size="48" font-weight="700">绑定真实公众号指南</text>
    <text x="64" y="272" fill="#FED7AA" font-family="sans-serif" font-size="23">本地保存凭据，桌面端直连官方草稿箱与素材库</text>
  </svg>`,
)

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
    author: '示例编辑部',
    digest: '这是一个本地虚拟模拟样例，用来演示多篇推送、实时预览与版面调宽。',
    thumbUrl: COVER_WELCOME_SVG,
    content: `
      <section style="font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; color: #1f2937; line-height: 1.85; font-size: 15px;">
        <section style="border-radius: 12px; background: linear-gradient(135deg, #0f766e 0%, #115e59 100%); padding: 24px 20px; color: #ffffff; margin-bottom: 20px;">
          <p style="margin: 0 0 6px; font-size: 11px; letter-spacing: 2px; color: #99f6e4;">EXPUBGO · 虚拟模拟样例</p>
          <h2 style="margin: 0; font-size: 20px; line-height: 1.4; font-weight: 700;">欢迎体验 ExPubGo 公众号工作台</h2>
          <p style="margin: 10px 0 0; font-size: 13px; color: #ccfbf1; line-height: 1.65;">
            当前展示的是本地内置的虚拟演示账号与模拟草稿，不发起任何真实微信接口请求。
          </p>
        </section>

        <p style="margin: 0 0 14px;">
          在左侧列表中，你可以看到与微信公众平台一致的<strong>「一次推送一张大卡」</strong>版式：头条采用 2.35:1 通栏大图，次条采用 1:1 左侧方图横排。
        </p>

        <section style="border-left: 3px solid #0f766e; background: #f0fdfa; padding: 12px 14px; border-radius: 0 8px 8px 0; margin: 18px 0;">
          <p style="margin: 0; font-size: 13.5px; color: #134e4a;">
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
      </section>
    `,
  }),
  buildMockArticle({
    title: 'SVG 交互与静态文章同步指南',
    author: '示例编辑部',
    digest: '展示双篇合辑推送中的次条排版，说明如何将静态文章与 SMIL 动效安全导入公众号。',
    thumbUrl: COVER_SVG_INTERACT,
    content: `
      <section style="font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; color: #1f2937; line-height: 1.85; font-size: 15px;">
        <h2 style="margin: 0 0 14px; font-size: 19px; color: #0f172a;">SVG 交互与静态文章同步指南</h2>
        <p style="margin: 0 0 14px;">
          这一篇是本次模拟推送里的<strong>次条</strong>，用于演示多篇推送在同一张大卡内上下排布并一键切换预览的效果。
        </p>
        <section style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; background: #f8fafc; margin: 16px 0;">
          <p style="margin: 0 0 6px; font-size: 13px; font-weight: 600; color: #1e293b;">静态化拍平要点</p>
          <p style="margin: 0; font-size: 13.5px; color: #475569; line-height: 1.7;">
            微信公众号正文不支持运行外部 JavaScript。通过 ExPubGo 的静态化管线与 SMIL 事件热区，可以把复杂图文交互安全拍平为公众号编辑器可保留的纯静态节点树。
          </p>
        </section>
        <p style="margin: 0; color: #64748b; font-size: 13.5px;">
          提示：在桌面端绑定真实公众号后，可将本地草稿或高级开发服务生成的文章直接并入推送并同步到微信后台。
        </p>
      </section>
    `,
  }),
]

const DEMO_PUSH_2_ARTICLES: I_DraftArticle[] = [
  buildMockArticle({
    title: '双档封面裁剪（2.35:1 与 1:1）实用要点',
    author: '设计规范组',
    digest: '同一张封面原图同时适配 900×383 文章封面与 383×383 分享卡片的构图策略。',
    thumbUrl: COVER_CROP_GUIDE,
    content: `
      <section style="font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; color: #1f2937; line-height: 1.85; font-size: 15px;">
        <h2 style="margin: 0 0 14px; font-size: 19px; color: #0f172a;">双档封面裁剪（2.35:1 与 1:1）实用要点</h2>
        <p style="margin: 0 0 14px;">
          公众号推送的封面图同时承担两个展示位：头条横幅与消息列表采用 <strong>2.35:1（900×383）</strong>，次条与转发分享卡片采用 <strong>1:1（383×383）</strong>。
        </p>
        <section style="display: flex; gap: 10px; margin: 16px 0;">
          <section style="flex: 1; border-radius: 8px; background: #eff6ff; padding: 12px; border: 1px solid #bfdbfe;">
            <p style="margin: 0 0 4px; font-size: 12px; font-weight: 600; color: #1d4ed8;">2.35:1 文章封面</p>
            <p style="margin: 0; font-size: 12.5px; color: #334155;">900 × 383，主体偏中偏左留出安全边</p>
          </section>
          <section style="flex: 1; border-radius: 8px; background: #ecfdf5; padding: 12px; border: 1px solid #a7f3d0;">
            <p style="margin: 0 0 4px; font-size: 12px; font-weight: 600; color: #047857;">1:1 分享卡片</p>
            <p style="margin: 0; font-size: 12.5px; color: #334155;">383 × 383，核心视觉落在中央方框内</p>
          </section>
        </section>
        <p style="margin: 0;">
          在首页点击「微信封面制作」可以直接拖拽调节两档裁剪框，导出精准坐标给草稿箱复用。
        </p>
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
        <h2 style="margin: 0 0 14px; font-size: 19px; color: #0f172a;">添加真实公众号后的完整能力说明</h2>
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

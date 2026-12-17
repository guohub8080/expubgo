/** @jsxImportSource react */
/**
 * ExPubBook开发（BookDev）内置本地书的正文组件集合（独立拆分以配合 Vite Fast Refresh）。
 * 包含静态排版文章与使用 ExPubProseIgnore 的原生 TSX 交互实验页。
 */
import { useState } from 'react'
import { ExPubProseIgnore } from '@guohub8080/expub-suitekit/book'

export function TypographyRhythmArticle() {
  return (
    <div>
      <h1>版面网格与阅读节奏</h1>
      <p>
        优秀的电子书不是把网页塞进窄栏，而是让字号、行距、段间距与留白形成稳定的垂直节拍。
        在 ExPubBook 体系中，这套节拍由 <code>expub-suitekit</code> 的正文排版皮肤统一承载。
      </p>
      <h2 id="vertical-cadence">垂直节拍与行宽控制</h2>
      <p>
        中文正文在 650px–735px 的阅读幅面内、配合 1.75 倍行高与适度段间距，眼睛换行时的回扫负担最低。
        你可以随时在右上角设置面板切换不同主题与正文皮肤，观察同一篇内容如何即时响应。
      </p>
      <pre>
        <code>{`:root {
  --expub-book-content-max-width: 720px;
  --expub-prose-line-height: 1.8;
}`}</code>
      </pre>
      <h2 id="visual-hierarchy">标题层级与留白秩序</h2>
      <p>
        二级标题承担章节切片职责，三级标题负责要点收束。保持段前留白大于段后留白，
        能够自然把标题与它所统领的正文绑定为同一视觉群组。
      </p>
    </div>
  )
}

export function PaperInkLayerArticle() {
  return (
    <div>
      <h1>纸墨对比与暗色阅读</h1>
      <p>
        屏幕自发光与纸张反射光的物理差异，决定了暗色模式绝不能简单反色。降低纯白眩光、
        保留柔和暖灰层级，是长时间深度阅读舒适度的关键。
      </p>
      <h2 id="contrast-budget">柔和对比度预算</h2>
      <p>
        正文墨色保持在背景对比度 7:1 至 11:1 之间，既清晰锐利又避免高反差光晕；辅助注脚与元信息
        控制在 4.5:1 左右，让视线始终聚焦在主干叙述。
      </p>
      <h2 id="code-harmony">代码块与正文协调</h2>
      <p>
        代码区块采用独立的高亮配色线与 JetBrains Mono 等宽字族，使技术片段与中文散文并排时不显突兀。
      </p>
    </div>
  )
}

export function TokenSemanticsArticle() {
  return (
    <div>
      <h1>语义色彩令牌体系</h1>
      <p>
        颜色命名应当描述「用途」而非「色相」。当组件消费 <code>--background</code>、
        <code>--foreground</code> 与 <code>--primary</code> 时，8 套主题可以在零改代码的前提下无缝切换。
      </p>
      <h2 id="three-tiers">三层令牌分工</h2>
      <ul>
        <li>
          <strong>基础色阶（Palette）</strong>：记录原始色值与透明度梯度，不直接暴露给业务页面。
        </li>
        <li>
          <strong>语义层（Semantic）</strong>：绑定前景、底板、分隔线与强调态。
        </li>
        <li>
          <strong>组件层（Component）</strong>：为书页侧栏、代码块与悬浮胶囊提供细粒度覆盖口。
        </li>
      </ul>
      <h2 id="theme-sync">零闪烁主题同步</h2>
      <p>
        通过首屏内联防闪烁脚本在 DOM 绘制前写入主题标记，确保静态预渲染与桌面端启动瞬间都不会出现白屏闪动。
      </p>
    </div>
  )
}

export function MotionPhysicsArticle() {
  return (
    <div>
      <h1>微交互物理与克制动效</h1>
      <p>
        好动效像精装书翻开的阻尼——手指离开后自然落定，既交代空间关系，又不拖慢操作效率。
      </p>
      <h2 id="compositor-safety">合成层安全边界</h2>
      <p>
        优先只驱动 <code>transform</code> 与 <code>opacity</code>，避免在 3D 透视上下文内叠加动态{' '}
        <code>filter: blur()</code> 或外投阴影动画，以防 WebKit 结束退层时出现画面跳变。
      </p>
      <h2 id="shared-elements">跨页面共享元素过渡</h2>
      <p>
        通过单实例桥接的共享 <code>layoutId</code> 容器，书架上的立体封面可以直接平滑过渡为阅读页的头图，
        在不依赖浏览器原生实验性 API 的前提下兼顾跨框架与 SSR 水合。
      </p>
    </div>
  )
}

/** 交互式 TSX 文章示例：实时调节纸张边距与网格节奏 */
export function InteractiveSpecimenLabArticle() {
  const [columns, setColumns] = useState(2)
  const [lineHeight, setLineHeight] = useState(1.75)

  return (
    <div>
      <h1>互动标本：版面参数实时推演</h1>
      <p>
        这是一篇直接运行在 <code>&lt;ExPubBookReader&gt;</code> 内的本地 TSX 交互文章。
        下方滑块包裹在 <code>&lt;ExPubProseIgnore&gt;</code> 中，控件样式不受正文排版皮肤干扰。
      </p>

      <h2 id="live-playground">实时排布实验台</h2>
      <ExPubProseIgnore className="my-5 rounded-xl border border-border bg-card/80 p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-3">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <span>栏数</span>
            {[1, 2, 3].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setColumns(count)}
                className={`code-font-family cursor-pointer rounded-md px-2.5 py-1 text-xs transition-colors ${
                  columns === count
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
              >
                {count} 列
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2.5 text-xs text-muted-foreground">
            <span>行高</span>
            <input
              type="range"
              min={1.4}
              max={2.2}
              step={0.05}
              value={lineHeight}
              onChange={(e) => setLineHeight(Number(e.target.value))}
              className="w-28 accent-primary"
            />
            <span className="code-font-family w-9 text-right text-foreground tabular-nums">
              {lineHeight.toFixed(2)}
            </span>
          </label>
        </div>

        <div
          className="mt-4 grid gap-3"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {[
            '植物标本插画与注记在双栏结构下拥有清晰的视线锚点。',
            '适当的留白边界让图版与文字在窄屏与宽屏间自然呼吸。',
            'ExPubBook 将正文皮肤与交互画布严格分离，兼得秩序与自由。',
          ].map((copy, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-border/60 bg-background/80 p-3 text-xs text-foreground/90"
              style={{ lineHeight }}
            >
              <div className="code-font-family mb-1 text-[10px] text-primary">
                SPECIMEN 0{idx + 1}
              </div>
              <p className="m-0">{copy}</p>
            </div>
          ))}
        </div>
      </ExPubProseIgnore>

      <h2 id="isolation-principle">Donut 隔离原则</h2>
      <p>
        正文继续享受统一字体、行高与标题编号，而嵌入的交互组件通过 Donut 保护罩跳过正文选择器，
        写自定义 Tailwind 或独立样式都游刃有余。
      </p>
    </div>
  )
}

export function BotanicalPlateArticle() {
  return (
    <div>
      <h1>标本图录与双栏注释</h1>
      <p>
        古典植物志常将高精度线稿置左、拉丁学名与采集笔记置右，以克制的烫金细框界定图版空间。
      </p>
      <h2 id="caption-craft">图注的秩序感</h2>
      <p>
        图注字号应比正文小一阶，采用等宽或小型大写字母标明编号与比例尺，形成一眼可辨的学术索引感。
      </p>
      <h2 id="cloth-binding">布面精装的色彩情绪</h2>
      <p>
        深墨绿配香槟金是出版史上的经典组合：在明亮展架上沉静压场，在暗色模式下依然保持温润质感。
      </p>
    </div>
  )
}

export function SpaceProportionArticle() {
  return (
    <div>
      <h1>空间比例与光影切片</h1>
      <p>
        建筑画册的封面常常只保留一道拱门、一块体量与一行索引编号——去掉多余装饰，比例本身就会发声。
      </p>
      <h2 id="light-as-material">光影即材质</h2>
      <p>
        在数字界面中，克制的 1px 顶部高光与 7px 窄书脊折缝，往往比厚重的渐变高光更接近真实纸张与硬壳的触感。
      </p>
      <h2 id="negative-space">留白承载重量</h2>
      <p>
        留出足够宽裕的四周边界，高饱和度的朱红反而显得沉稳克制，不会给展架造成视觉压迫。
      </p>
    </div>
  )
}

export function CompositionAxisArticle() {
  return (
    <div>
      <h1>构图轴线与视觉重心</h1>
      <p>
        左侧书脊是天然的垂直锚点。封面主体元素略微右移或与左侧装订折缝拉开 20px 呼吸距，
        可以避免排版被书脊压痕吞没。
      </p>
      <h2 id="golden-anchor">底部锚定信息栏</h2>
      <p>
        书名、细分隔线与章节计数统一沉底对齐，使书架上不同画风的精装书在横向并列时依然秩序井然。
      </p>
    </div>
  )
}

export function ZeroIframeArchArticle() {
  return (
    <div>
      <h1>零 iframe 静态书包架构</h1>
      <p>
        ExPubBook 的核心思路是把一本书独立构建成纯静态目录 <code>dist-book/</code>：
        纯文本 MDX 编译为轻量 JSON，交互式 TSX 编译为工厂式 ESM 模块，由宿主直接注入 React 实例运行。
      </p>
      <h2 id="local-and-remote">本地直包与远端挂载同构</h2>
      <p>
        无论是通过 <code>createLocalExPubBookSource</code> 随站打包的本地书，还是通过{' '}
        <code>createRemoteExPubBookSource</code> 跨域挂载的独立书仓，都共享同一套{' '}
        <code>ExPubBookSource</code> 协议与 <code>&lt;ExPubBookReader&gt;</code> 阅读器。
      </p>
      <pre>
        <code>{`const source = createLocalExPubBookSource({
  manifest,
  loaders: {
    'architecture/zero-iframe': () => import('./zero-iframe.tsx'),
  },
})`}</code>
      </pre>
      <h2 id="shared-pruning">书内共享依赖剪枝</h2>
      <p>
        书内 <code>shared/</code> 目录天然共享，重型三方库（如 <code>three</code>）按声明提升到全书共享池；
        未被引用的共享模块在构建期自动剪枝，保证每一篇静态页都轻快如飞。
      </p>
    </div>
  )
}

export function StaticDeployArticle() {
  return (
    <div>
      <h1>静态托管与缓存策略</h1>
      <p>
        <code>dist-book/</code> 产物不依赖任何后端运行时，可直接部署到 GitHub Pages、Cloudflare Pages、
        R2 或任意对象存储。
      </p>
      <h2 id="content-hash">内容哈希防旧缓存</h2>
      <p>
        <code>manifest.json</code> 使用短缓存或 <code>no-store</code>，文章正文与共享模块通过{' '}
        <code>?v=&lt;hash&gt;</code> 长效缓存，发布新版书籍后读者端可瞬间拉到最新内容。
      </p>
      <h2 id="cors-ready">跨域头配置</h2>
      <p>
        只需为静态产物目录开启 <code>Access-Control-Allow-Origin: *</code>，任意宿主站（包括本地 ExPubGo 桌面端）
        即可直接以零 iframe 方式加载阅读。
      </p>
    </div>
  )
}

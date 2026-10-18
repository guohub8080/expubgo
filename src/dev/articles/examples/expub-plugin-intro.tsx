import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import React from 'react'

const articleMeta = {
  title: 'ExPub Plugin 浏览器插件',
  subtitle: '把文章直接送进微信公众号编辑器',
  stamp: getDayjs('2026-10-01 00:00:00'),
  author: 'guohub8080',
  tag: ['文档', 'expub-plugin', '浏览器扩展'],
  category: '默认分类',
}

const PAPER = '#f4f1ea'
const INK = '#171717'
const MUTED = '#6b6b6b'
const LINE = '#ddd6ca'
const GREEN = '#0f766e'
const SOFT_GREEN = '#ecfdf5'

const Rule: React.FC<{ space?: number }> = ({ space = 26 }) => (
  <section style={{ height: 1, backgroundColor: LINE, margin: `${space}px 0` }} />
)

const SectionHead: React.FC<{ index: string; title: string }> = ({ index, title }) => (
  <>
    <section style={{ fontSize: 10, letterSpacing: 3, color: GREEN, marginBottom: 6 }}>{index}</section>
    <section style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.4, color: INK, marginBottom: 14 }}>{title}</section>
  </>
)

const Item: React.FC<{ title: string; desc: string }> = ({ title, desc }) => (
  <section style={{ padding: '10px 0' }}>
    <section style={{ fontSize: 15, fontWeight: 700, color: INK, marginBottom: 3 }}>{title}</section>
    <section style={{ fontSize: 13.5, lineHeight: 1.8, color: MUTED }}>{desc}</section>
  </section>
)

const InlineCode: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code style={{ fontSize: 12.5, color: GREEN, backgroundColor: SOFT_GREEN, padding: '1px 5px', borderRadius: 3 }}>
    {children}
  </code>
)

const Flow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <pre style={{
    backgroundColor: SOFT_GREEN,
    padding: '12px 14px',
    borderRadius: 8,
    margin: '12px 0 0',
    fontSize: 12.5,
    lineHeight: 1.8,
    color: INK,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  }}>
    {children}
  </pre>
)

const Article = () => (
  <section style={{ backgroundColor: PAPER, color: INK, borderRadius: 14, overflow: 'hidden' }}>
    <section style={{ backgroundColor: SOFT_GREEN, padding: '40px 24px 30px' }}>
      <section style={{ fontSize: 10, letterSpacing: 3, color: GREEN, marginBottom: 10 }}>
        EXPUB / BROWSER EXTENSION
      </section>
      <section style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15, color: GREEN, letterSpacing: 0.5 }}>
        ExPub Plugin
      </section>
      <section style={{ fontSize: 18, lineHeight: 1.6, color: INK, marginTop: 10 }}>
        把文章直接送进微信公众号编辑器
      </section>
      <section style={{ fontSize: 14, lineHeight: 1.9, color: MUTED, marginTop: 14 }}>
        Chrome / Edge 扩展（Manifest V3）。既能独立粘贴 HTML 导入正文，也能接住 ExPubGo 发来的文章，
        把标题、摘要、正文和封面一次填好。
      </section>
    </section>

    <section style={{ padding: '26px 18px 30px' }}>
      <section style={{ fontSize: 15.5, lineHeight: 2, color: '#333' }}>
        它不是内容编辑器，而是发布链路的最后一公里：文章已经在 ExPubGo 里排好、复制好，
        插件负责把它送进微信公众号编辑器，并把导入与保存过程中的改写如实报告出来。
      </section>

      <Rule />

      <SectionHead index="01" title="它是什么" />
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        一个运行在浏览器里的微信公众号编辑器增强扩展。独立使用时，可以在编辑器侧栏粘贴任意 HTML 源码导入；
        配合 ExPubGo 时，文章页点「发送至插件」，编辑器侧栏点「一键导入」即可完成整套流程。
      </section>

      <Rule />

      <SectionHead index="02" title="链路" />
      <Flow>
        {`ExPubGo 页面
  → expubgo.content.ts
  → chrome.storage.local.pendingInject
  → 微信公众号编辑器 · ExPubPlugin 侧栏
  → 一键导入（标题 / 摘要 / 正文 / 封面）`}
      </Flow>
      <section style={{ fontSize: 13.5, lineHeight: 1.85, color: MUTED, marginTop: 10 }}>
        探测与数据通道分开：页面用 hello 探测扩展，回执携带协议版本与扩展版本；文章数据走 inject。
        文章只在本机存储中转，不上传、不同步。
      </section>

      <Rule />

      <SectionHead index="03" title="能力" />
      <Item title="手动导入并保存" desc="侧栏粘贴任意 HTML，整份文件自动取 body；「导入并保存」完成写入、保存与两阶段改写报告，报告可复制。"
      />
      <Rule space={0} />
      <Item title="ExPubGo 一键导入" desc="接住文章页发来的标题、摘要、正文与封面，在微信编辑器侧栏一次填好；支持重复导入与取消暂存。" />
      <Rule space={0} />
      <Item title="图片预览修复" desc="为 mmbiz.qpic.cn / mmbiz.qlogo.cn 的图片请求补上编辑器自身 Referer，导入后预览即可见。" />
      <Rule space={0} />
      <Item title="编辑器界面优化" desc="精简顶栏、隐藏浮动面板、编辑器宽度滑条；写入优先走编辑器 JSAPI，失败回退 DOM 并校验。" />
      <Rule space={0} />
      <Item title="DevTools CSS 烘焙" desc="把任意网页元素的计算样式定格为可移植的行内 HTML 或规则 CSS，另存后即贴即用。" />

      <Rule />

      <SectionHead index="04" title="分发" />
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        扩展发布在 Edge 商店，也在 GitHub Releases 提供 ZIP；仓库 <InlineCode>expub-plugin</InlineCode> 的 Release 只挂 ZIP，
        解压后在扩展页「加载已解压」即可。它不是 npm 包，也不走 npm 分发。
      </section>

      <Rule />

      <SectionHead index="05" title="边界" />
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        插件只负责“送进编辑器”这一段：内容与标准件在 expub-tool，组件配方在 expub-svg，壳子与文章生产在 expubgo。
        扩展完全本地运行，不收集用户数据；它与微信 / 腾讯官方无关。
      </section>
    </section>
  </section>
)

export default {
  jsx: Article,
  id: '2DC7E39FE4D04569A09C9016EE556D5C',
  ...articleMeta,
}

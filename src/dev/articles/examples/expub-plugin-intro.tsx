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

const CREAM = '#faf6ef'
const WHITE = '#ffffff'
const INK = '#241f1a'
const MUTED = '#6f665c'
const LINE = '#e7dfd2'
const TEAL = '#0f766e'
const SOFT_TEAL = '#e6f4f1'

const Rule: React.FC<{ space?: number }> = ({ space = 26 }) => (
  <section style={{ height: 1, backgroundColor: LINE, margin: `${space}px 0` }} />
)

const SectionHead: React.FC<{ index: string; title: string }> = ({ index, title }) => (
  <>
    <section style={{ fontSize: 10, letterSpacing: 3, color: TEAL, marginBottom: 6 }}>{index}</section>
    <section style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.4, color: INK, marginBottom: 14 }}>{title}</section>
  </>
)

const Dot: React.FC<{ color: string }> = ({ color }) => (
  <span style={{
    display: 'inline-block',
    width: 12,
    height: 12,
    borderRadius: 999,
    backgroundColor: color,
    marginRight: 7,
    verticalAlign: 'middle',
  }} />
)

const StepNo: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{
    display: 'inline-block',
    width: 20,
    height: 20,
    borderRadius: 999,
    backgroundColor: TEAL,
    color: WHITE,
    textAlign: 'center',
    lineHeight: '20px',
    fontSize: 11,
    fontWeight: 700,
  }}>
    {children}
  </span>
)

const Step: React.FC<{ no: string; title: string; desc: string }> = ({ no, title, desc }) => (
  <tr>
    <td style={{ width: 30, padding: '6px 0 12px', verticalAlign: 'top' }}>
      <StepNo>{no}</StepNo>
    </td>
    <td style={{ padding: '4px 0 12px 10px', verticalAlign: 'top' }}>
      <section style={{ fontSize: 14, fontWeight: 700, color: INK, marginBottom: 2 }}>{title}</section>
      <section style={{ fontSize: 12.5, lineHeight: 1.7, color: MUTED }}>{desc}</section>
    </td>
  </tr>
)

const Item: React.FC<{ title: string; desc: string }> = ({ title, desc }) => (
  <section style={{ padding: '10px 0' }}>
    <section style={{ fontSize: 15, fontWeight: 700, color: INK, marginBottom: 3 }}>{title}</section>
    <section style={{ fontSize: 13.5, lineHeight: 1.8, color: MUTED }}>{desc}</section>
  </section>
)

const InlineCode: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code style={{ fontSize: 12.5, color: TEAL, backgroundColor: SOFT_TEAL, padding: '1px 5px', borderRadius: 3 }}>
    {children}
  </code>
)

const Article = () => (
  <section style={{ backgroundColor: CREAM, color: INK, borderRadius: 14, overflow: 'hidden' }}>
    {/* Browser window */}
    <section style={{
      margin: '18px 18px 0',
      backgroundColor: WHITE,
      border: `1px solid ${LINE}`,
      borderRadius: 12,
      overflow: 'hidden',
    }}>
      <section style={{ backgroundColor: '#f1ece2', padding: '9px 12px' }}>
        <Dot color="#ff5f57" />
        <Dot color="#febc2e" />
        <Dot color="#28c840" />
        <span style={{ fontSize: 11, color: '#8a8175', marginLeft: 10, verticalAlign: 'middle' }}>
          ExPub Plugin
        </span>
      </section>
      <section style={{ padding: '24px 20px 22px' }}>
        <section style={{ fontSize: 10, letterSpacing: 3, color: TEAL, marginBottom: 8 }}>
          BROWSER EXTENSION
        </section>
        <section style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.15, color: TEAL, letterSpacing: 0.5 }}>
          ExPub Plugin
        </section>
        <section style={{ fontSize: 17, lineHeight: 1.6, color: INK, marginTop: 8 }}>
          把文章直接送进微信公众号编辑器
        </section>
        <section style={{ fontSize: 13.5, lineHeight: 1.9, color: MUTED, marginTop: 12 }}>
          Chrome / Edge 扩展（Manifest V3）。既能独立粘贴 HTML 导入正文，也能接住 ExPubGo 发来的文章，
          把标题、摘要、正文和封面一次填好。
        </section>
      </section>
    </section>

    <section style={{ padding: '22px 18px 30px' }}>
      <section style={{ fontSize: 15, lineHeight: 2, color: '#3d362f' }}>
        它不是内容编辑器，而是发布链路的最后一公里：文章已经在 ExPubGo 里排好，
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
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          <Step no="1" title="ExPubGo 文章页" desc="点击「发送至插件」，文章进入待导入状态。" />
          <Step no="2" title="页面 content script" desc="接收文章数据，写入本机 chrome.storage.local。" />
          <Step no="3" title="微信编辑器侧栏" desc="ExPubPlugin 面板读取暂存文章，显示草稿箱。" />
          <Step no="4" title="一键导入" desc="标题、摘要、正文与封面一次写入编辑器。" />
          <Step no="5" title="保存与报告" desc="自动保存，并产出导入期 / 保存期两阶段改写报告。" />
        </tbody>
      </table>

      <Rule />

      <SectionHead index="03" title="能力" />
      <Item title="手动导入并保存" desc="侧栏粘贴任意 HTML，整份文件自动取 body；「导入并保存」完成写入、保存与两阶段改写报告。" />
      <Rule space={0} />
      <Item title="图片预览修复" desc="为 mmbiz.qpic.cn / mmbiz.qlogo.cn 的图片请求补上编辑器自身 Referer，导入后预览即可见。" />
      <Rule space={0} />
      <Item title="编辑器界面优化" desc="精简顶栏、隐藏浮动面板、编辑器宽度滑条；写入优先走编辑器 JSAPI，失败回退 DOM 并校验。" />
      <Rule space={0} />
      <Item title="DevTools CSS 烘焙" desc="把任意网页元素的计算样式定格为可移植的行内 HTML 或规则 CSS。" />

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

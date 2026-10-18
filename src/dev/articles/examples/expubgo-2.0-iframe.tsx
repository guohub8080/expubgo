import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import React from 'react'

const articleMeta = {
  title: 'ExPubGo 2.0 升级说明',
  subtitle: '新增 iframe 网络文章模式',
  stamp: getDayjs('2026-10-11 15:11:20'),
  author: 'guohub8080',
  tag: ['文档', '2.0', 'iframe'],
  category: '默认分类',
}

const PAPER = '#f4f1ea'
const CARD = '#fffdf8'
const INK = '#171717'
const MUTED = '#6b6b6b'
const LINE = '#ddd6ca'
const ACCENT = '#d94a2b'

const Kicker: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <section style={{ fontSize: 10, letterSpacing: 4, color: ACCENT, marginBottom: 10 }}>
    {children}
  </section>
)

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <section style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.4, color: INK, marginBottom: 14 }}>
    {children}
  </section>
)

const AccentBar: React.FC = () => (
  <section style={{ width: 28, height: 3, backgroundColor: ACCENT, marginBottom: 12 }} />
)

const ThinRule: React.FC = () => (
  <section style={{ height: 1, backgroundColor: LINE, margin: '16px 0' }} />
)

const Panel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <section style={{
    backgroundColor: CARD,
    border: `1px solid ${LINE}`,
    borderRadius: 12,
    padding: '20px 16px',
    marginBottom: 14,
  }}>
    {children}
  </section>
)

const ChangeRow: React.FC<{ index: string; title: string; desc: string }> = ({ index, title, desc }) => (
  <section style={{ padding: '12px 0' }}>
    <section style={{ fontSize: 11, letterSpacing: 2, color: ACCENT, marginBottom: 5 }}>{index}</section>
    <section style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.5, color: INK, marginBottom: 5 }}>{title}</section>
    <section style={{ fontSize: 13.5, lineHeight: 1.85, color: MUTED }}>{desc}</section>
  </section>
)

const FlowStep: React.FC<{ name: string; title: string; desc: string }> = ({ name, title, desc }) => (
  <section style={{ padding: '10px 0' }}>
    <section style={{ fontSize: 10, letterSpacing: 2, color: ACCENT, marginBottom: 4 }}>{name}</section>
    <section style={{ fontSize: 17, fontWeight: 700, color: INK, marginBottom: 4 }}>{title}</section>
    <section style={{ fontSize: 13, lineHeight: 1.75, color: MUTED }}>{desc}</section>
  </section>
)

const FlowArrow: React.FC = () => (
  <section style={{ textAlign: 'center', fontSize: 18, color: ACCENT, padding: '2px 0' }}>↓</section>
)

const ModeBlock: React.FC<{ label: string; title: string; lines: string[]; accent: string }> = ({ label, title, lines, accent }) => (
  <section style={{
    backgroundColor: '#faf7f1',
    border: `1px solid ${LINE}`,
    borderRadius: 10,
    padding: '14px 14px 12px',
    marginBottom: 10,
  }}>
    <section style={{ width: 30, height: 3, backgroundColor: accent, marginBottom: 10 }} />
    <section style={{ fontSize: 10, letterSpacing: 2, color: accent, marginBottom: 5 }}>{label}</section>
    <section style={{ fontSize: 19, fontWeight: 700, color: INK, marginBottom: 8 }}>{title}</section>
    {lines.map((line) => (
      <section key={line} style={{ fontSize: 13.5, lineHeight: 1.8, color: MUTED, marginBottom: 2 }}>
        · {line}
      </section>
    ))}
  </section>
)

const Chip: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{
    display: 'inline-block',
    margin: '0 6px 7px 0',
    padding: '3px 8px',
    fontSize: 10.5,
    color: INK,
    border: `1px solid ${LINE}`,
    borderRadius: 3,
  }}>
    {children}
  </span>
)

const Article = () => (
  <section style={{
    backgroundColor: PAPER,
    color: INK,
    borderRadius: 18,
    overflow: 'hidden',
  }}>
    {/* Hero */}
    <section style={{ backgroundColor: '#101418', color: '#f4f1ea', padding: '44px 24px 34px' }}>
      <Kicker>ExPubGo / Release 2.0</Kicker>
      <section style={{ fontSize: 42, fontWeight: 700, lineHeight: 1.15, letterSpacing: 1, marginBottom: 14 }}>
        ExPubGo 2.0
      </section>
      <section style={{ fontSize: 19, lineHeight: 1.65, color: '#d8d2c7', marginBottom: 20 }}>
        让文章从远程源，
        <br />
        以自己的方式抵达。
      </section>
      <section style={{ fontSize: 14, lineHeight: 1.9, color: '#a8a29a' }}>
        2.0 新增 iframe 网络文章模式。本地 Publisher 保持不变，远程内容源以编译好的 HTML 在 iframe 中运行。
      </section>
      <section style={{ marginTop: 24, fontSize: 10.5, letterSpacing: 1.5, color: '#8b857c' }}>
        2026.10.11 · guohub8080
      </section>
    </section>

    {/* Body */}
    <section style={{ padding: '24px 16px 28px' }}>
      <section style={{ fontSize: 16, lineHeight: 2, color: '#333', padding: '0 4px', marginBottom: 18 }}>
        这次升级只解决一件事：<span style={{ color: ACCENT, fontWeight: 600 }}>内容源与渲染方式解耦</span>。
        文章可以在远程站点编译，由壳子通过 manifest 发现，再以 iframe 方式呈现；它和本地文章一样，进入同一个列表、同一个预览器、同一个操作面板。
      </section>

      <Panel>
        <AccentBar />
        <Kicker>01 / 核心变化</Kicker>
        <Heading>从“搬源码”到“接内容”</Heading>
        <ChangeRow index="01" title="manifest 发现" desc="源站提供 manifest.json 和每篇文章的独立 HTML；壳子只负责发现、校验与路由，不再搬运源码。" />
        <ThinRule />
        <ChangeRow index="02" title="iframe 渲染" desc="每篇文章在自己的 iframe 中运行，样式与脚本完全隔离，不会污染壳子页面，也不受壳子样式影响。" />
        <ThinRule />
        <ChangeRow index="03" title="协议回路" desc="高度、元数据、图片点击、XRay、平台、时钟与触摸桥通过 postMessage 在壳子和源页之间往返。" />
        <ThinRule />
        <ChangeRow index="04" title="统一工作台" desc="网络文章与本地文章共用列表、预览、封面、复制和发送插件能力，操作习惯不需要分叉。" />
      </Panel>

      <section style={{
        backgroundColor: 'rgba(217, 74, 43, 0.06)',
        border: '1px solid rgba(217, 74, 43, 0.28)',
        borderRadius: 10,
        padding: '18px 16px',
        marginBottom: 14,
        fontSize: 19,
        lineHeight: 1.75,
        color: INK,
      }}>
        2.0 不是替换 Publisher，而是把“文章从哪来”和“文章怎么渲染”拆开。
      </section>

      <Panel>
        <AccentBar />
        <Kicker>02 / 结构</Kicker>
        <Heading>一条从源站到 iframe 的链路</Heading>
        <FlowStep name="SOURCE" title="源站" desc="manifest.json 与编译后的文章 HTML" />
        <FlowArrow />
        <FlowStep name="SHELL" title="壳子" desc="拉取 manifest，注册 publisher 与文章" />
        <FlowArrow />
        <FlowStep name="FRAME" title="iframe" desc="加载源页，挂载协议 runtime" />
      </Panel>

      <Panel>
        <AccentBar />
        <Kicker>03 / 协议</Kicker>
        <Heading>壳子与源页的对话</Heading>
        <section style={{ marginBottom: 10 }}>
          {['height', 'meta', 'img-click', 'xray', 'platform', 'svg-clock', 'touch-bridge', 'get-html', 'inject'].map((name) => (
            <Chip key={name}>{name}</Chip>
          ))}
        </section>
        <section style={{ fontSize: 13.5, lineHeight: 1.85, color: MUTED }}>
          源页上报自身状态，壳子下发控制命令；两边都不需要知道对方的技术栈。
        </section>
      </Panel>

      <Panel>
        <AccentBar />
        <Kicker>04 / 两种模式</Kicker>
        <Heading>Publisher 与 Network 并存</Heading>
        <ModeBlock
          label="PUBLISHER"
          title="本地内容源"
          accent="#b7791f"
          lines={[
            '文章与组件位于 publishers/ 目录',
            '构建期打包，源码与产物同仓',
            '适合私有内容与本地组件复用',
          ]}
        />
        <ModeBlock
          label="NETWORK"
          title="远程内容源"
          accent={ACCENT}
          lines={[
            '文章在源端编译，运行时发现',
            'iframe 渲染，样式强隔离',
            '源端只需保证 manifest 可跨域读取',
          ]}
        />
      </Panel>

      <section style={{ textAlign: 'center', fontSize: 10.5, letterSpacing: 1.5, color: '#9b948a', paddingTop: 6 }}>
        ExPubGo 2.0 · iframe mode
      </section>
    </section>
  </section>
)

export default {
  jsx: Article,
  id: '1AD3C2CC99A1482E9D4844DE66AF935B',
  ...articleMeta,
}

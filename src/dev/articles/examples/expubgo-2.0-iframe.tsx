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

const ACCENT = '#22d3ee'
const ACCENT_SOFT = '#38bdf8'
const TEXT = '#e2e8f0'
const MUTED = '#94a3b8'
const DIM = '#64748b'
const PANEL = 'rgba(15, 26, 46, 0.94)'
const BORDER = '#1e3a5f'
const MONO = '"SFMono-Regular", Consolas, "Liberation Mono", monospace'

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <section style={{ fontFamily: MONO, fontSize: 11, letterSpacing: 3, color: ACCENT, marginBottom: 10 }}>
    {children}
  </section>
)

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <section style={{ fontSize: 21, fontWeight: 700, color: '#f8fafc', lineHeight: 1.35, marginBottom: 14 }}>
    {children}
  </section>
)

const Divider = () => (
  <section style={{
    height: 1, margin: '26px 0',
    backgroundImage: `linear-gradient(90deg, ${BORDER} 0%, transparent 100%)`,
  }} />
)

const ChangeItem: React.FC<{ index: string; title: string; desc: string }> = ({ index, title, desc }) => (
  <section style={{
    flex: '1 1 220px', minWidth: 0, padding: '16px 16px 15px',
    backgroundColor: 'rgba(10, 20, 36, 0.9)',
    border: `1px solid ${BORDER}`, borderRadius: 10,
  }}>
    <section style={{ fontFamily: MONO, fontSize: 12, color: ACCENT, marginBottom: 8 }}>{index}</section>
    <section style={{ fontSize: 15, fontWeight: 700, color: '#f1f5f9', marginBottom: 6 }}>{title}</section>
    <section style={{ fontSize: 13, lineHeight: 1.75, color: MUTED }}>{desc}</section>
  </section>
)

const ChainBox: React.FC<{ tag: string; title: string; desc: string }> = ({ tag, title, desc }) => (
  <section style={{
    flex: '1 1 150px', minWidth: 0, padding: '14px 14px 13px',
    backgroundColor: 'rgba(8, 17, 31, 0.95)',
    border: `1px dashed ${BORDER}`, borderRadius: 10,
  }}>
    <section style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 2, color: ACCENT_SOFT, marginBottom: 6 }}>{tag}</section>
    <section style={{ fontSize: 14, fontWeight: 700, color: TEXT, marginBottom: 4 }}>{title}</section>
    <section style={{ fontSize: 12, lineHeight: 1.65, color: DIM }}>{desc}</section>
  </section>
)

const Arrow = () => (
  <section style={{
    flex: '0 0 auto', alignSelf: 'center', padding: '0 2px',
    fontFamily: MONO, fontSize: 18, color: ACCENT,
  }}>
    →
  </section>
)

const ProtocolChip: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{
    display: 'inline-block', margin: '0 6px 6px 0', padding: '4px 9px',
    fontFamily: MONO, fontSize: 11, color: ACCENT_SOFT,
    border: `1px solid rgba(34, 211, 238, 0.35)`, borderRadius: 4,
    backgroundColor: 'rgba(34, 211, 238, 0.06)',
  }}>
    {children}
  </span>
)

const ModeCard: React.FC<{ badge: string; title: string; lines: string[]; accent: string }> = ({ badge, title, lines, accent }) => (
  <section style={{
    flex: '1 1 230px', minWidth: 0, padding: '16px 16px 14px',
    backgroundColor: 'rgba(10, 20, 36, 0.9)',
    border: `1px solid ${BORDER}`, borderRadius: 10,
  }}>
    <section style={{
      display: 'inline-block', marginBottom: 10, padding: '2px 8px',
      fontFamily: MONO, fontSize: 10, letterSpacing: 1,
      color: accent, border: `1px solid ${accent}`, borderRadius: 999,
    }}>
      {badge}
    </section>
    <section style={{ fontSize: 15, fontWeight: 700, color: '#f1f5f9', marginBottom: 8 }}>{title}</section>
    {lines.map((line) => (
      <section key={line} style={{ display: 'flex', gap: 7, fontSize: 13, lineHeight: 1.7, color: MUTED, marginBottom: 3 }}>
        <span style={{ color: accent, flexShrink: 0 }}>·</span>
        <span>{line}</span>
      </section>
    ))}
  </section>
)

const Article = () => (
  <section style={{
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: TEXT,
    padding: '34px 16px 30px',
    borderRadius: 20,
    backgroundColor: '#070d18',
    backgroundImage: `linear-gradient(rgba(34, 211, 238, 0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(34, 211, 238, 0.055) 1px, transparent 1px)`,
    backgroundSize: '28px 28px',
  }}>
    {/* Header */}
    <section style={{ maxWidth: 620, margin: '0 auto 22px' }}>
      <section style={{
        display: 'inline-block', marginBottom: 14, padding: '4px 10px',
        fontFamily: MONO, fontSize: 10, letterSpacing: 3, color: ACCENT,
        border: `1px solid rgba(34, 211, 238, 0.45)`, borderRadius: 4,
        backgroundColor: 'rgba(34, 211, 238, 0.07)',
      }}>
        RELEASE NOTES / 2.0
      </section>
      <section style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.12, letterSpacing: -0.5, color: '#f8fafc' }}>
        ExPubGo 2.0
      </section>
      <section style={{ marginTop: 10, fontSize: 16, color: ACCENT_SOFT, letterSpacing: 1 }}>
        iframe 网络文章模式
      </section>
      <section style={{ marginTop: 12, fontFamily: MONO, fontSize: 12, color: DIM }}>
        2026 · 10 · 11 &nbsp;|&nbsp; guohub8080
      </section>
    </section>

    {/* Body */}
    <section style={{
      maxWidth: 620, margin: '0 auto', padding: '24px 20px',
      backgroundColor: PANEL, border: `1px solid ${BORDER}`, borderRadius: 14,
    }}>
      <section style={{ fontSize: 15, lineHeight: 1.9, color: '#cbd5e1' }}>
        2.0 的核心变化只有一件事：<span style={{ color: ACCENT }}>文章可以从远程源以 iframe 方式接入</span>。
        本地 Publisher 模式原样保留，两种模式并存于同一个文章列表、同一个预览器与操作面板。
      </section>

      <Divider />

      <Label>01 / 核心变化</Label>
      <SectionTitle>内容源与渲染方式解耦</SectionTitle>
      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <ChangeItem index="01" title="manifest 发现" desc="源站提供 manifest.json 与编译后的文章 HTML；壳子只负责发现、校验和路由。" />
        <ChangeItem index="02" title="iframe 渲染" desc="每篇文章在自己的 iframe 中运行，样式与脚本完全隔离，不污染壳子页面。" />
        <ChangeItem index="03" title="协议回路" desc="高度、元数据、图片点击、XRay、平台、时钟与触摸桥通过 postMessage 往返。" />
        <ChangeItem index="04" title="统一工作台" desc="网络文章与本地文章共用列表、预览、封面、复制与发送插件能力。" />
      </section>

      <Divider />

      <Label>02 / 结构</Label>
      <SectionTitle>一条从源站到 iframe 的链路</SectionTitle>
      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <ChainBox tag="SOURCE" title="源站" desc="manifest.json + 每篇文章的独立 HTML" />
        <Arrow />
        <ChainBox tag="SHELL" title="壳子" desc="fetch manifest，注册 publisher 与文章" />
        <Arrow />
        <ChainBox tag="FRAME" title="iframe" desc="加载源页，挂载协议 runtime" />
      </section>

      <Divider />

      <Label>03 / 协议</Label>
      <SectionTitle>壳子与源页的对话</SectionTitle>
      <section style={{ marginBottom: 2 }}>
        {['height', 'meta', 'img-click', 'xray', 'platform', 'svg-clock', 'touch-bridge', 'get-html', 'inject'].map((name) => (
          <ProtocolChip key={name}>{name}</ProtocolChip>
        ))}
      </section>
      <section style={{ fontSize: 13, lineHeight: 1.8, color: DIM }}>
        源页上报自身状态，壳子下发控制命令；两边都不需要知道对方的技术栈。
      </section>

      <Divider />

      <Label>04 / 两种模式</Label>
      <SectionTitle>Publisher 与 Network 并存</SectionTitle>
      <section style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <ModeCard
          badge="PUBLISHER"
          title="本地内容源"
          accent="#f59e0b"
          lines={[
            '文章与组件在 publishers/ 目录内',
            '构建期打包，源码与产物同仓',
            '适合私有内容与本地组件复用',
          ]}
        />
        <ModeCard
          badge="NETWORK"
          title="远程内容源"
          accent={ACCENT}
          lines={[
            '文章在源端编译，运行时发现',
            'iframe 渲染，样式强隔离',
            '源端保证 manifest 可跨域读取',
          ]}
        />
      </section>

      <section style={{
        marginTop: 16, padding: '14px 16px',
        borderLeft: `3px solid ${ACCENT}`,
        backgroundColor: 'rgba(34, 211, 238, 0.06)',
        fontSize: 13, lineHeight: 1.85, color: '#bae6fd',
      }}>
        2.0 不是替换 Publisher，而是把“文章从哪来”和“文章怎么渲染”拆开：
        本地内容继续走 Publisher，远程内容走 manifest + iframe，两者共用同一套预览与协议能力。
      </section>
    </section>

    {/* Footer */}
    <section style={{
      maxWidth: 620, margin: '18px auto 0', display: 'flex',
      alignItems: 'center', justifyContent: 'space-between', gap: 12,
      fontFamily: MONO, fontSize: 11, color: DIM,
    }}>
      <span>ExPubGo 2.0</span>
      <span style={{ color: ACCENT }}>iframe mode</span>
    </section>
  </section>
)

export default {
  jsx: Article,
  id: '1AD3C2CC99A1482E9D4844DE66AF935B',
  ...articleMeta,
}

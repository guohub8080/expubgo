import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import React from 'react'

const articleMeta = {
  title: 'ExPub Tool 标准层工具库',
  subtitle: 'SMIL、HTML、CSS、协议与调参通道',
  stamp: getDayjs('2026-03-10 00:00:00'),
  author: 'guohub8080',
  tag: ['文档', 'expub-tool', '工具库'],
  category: '默认分类',
}

const BG = '#0d1117'
const PANEL = '#161b22'
const DEEPER = '#010409'
const BORDER = '#30363d'
const TEXT = '#e6edf3'
const BODY = '#c9d1d9'
const MUTED = '#8b949e'
const CYAN = '#22d3ee'
const GREEN = '#7ee787'

const Rule: React.FC<{ space?: number }> = ({ space = 24 }) => (
  <section style={{ height: 1, backgroundColor: BORDER, margin: `${space}px 0` }} />
)

const SectionHead: React.FC<{ index: string; title: string }> = ({ index, title }) => (
  <>
    <section style={{ fontSize: 10, letterSpacing: 2.5, color: GREEN, marginBottom: 6 }}>{index}</section>
    <section style={{ fontSize: 23, fontWeight: 700, lineHeight: 1.4, color: TEXT, marginBottom: 12 }}>{title}</section>
  </>
)

const PathCell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <td style={{
    width: 104,
    padding: '8px 10px',
    border: `1px solid ${BORDER}`,
    verticalAlign: 'top',
    whiteSpace: 'nowrap',
    backgroundColor: BG,
  }}>
    <code style={{ fontSize: 12.5, color: GREEN }}>{children}</code>
  </td>
)

const DescCell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <td style={{
    padding: '8px 10px',
    border: `1px solid ${BORDER}`,
    verticalAlign: 'top',
    fontSize: 13,
    lineHeight: 1.75,
    color: BODY,
    backgroundColor: BG,
  }}>
    {children}
  </td>
)

const CodeBlock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <pre style={{
    backgroundColor: DEEPER,
    border: `1px solid ${BORDER}`,
    borderRadius: 8,
    padding: '13px 14px',
    margin: '12px 0 0',
    fontSize: 12,
    lineHeight: 1.8,
    color: BODY,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  }}>
    {children}
  </pre>
)

const Article = () => (
  <section style={{ backgroundColor: BG, color: TEXT, borderRadius: 14, overflow: 'hidden' }}>
    <section style={{ padding: '36px 24px 28px' }}>
      <section style={{ fontSize: 10, letterSpacing: 2.5, color: MUTED, marginBottom: 8 }}>
        PACKAGE / STANDARD LAYER
      </section>
      <section style={{ fontSize: 12, color: GREEN, marginBottom: 14 }}>
        @guohub8080/expub-tool
      </section>
      <section style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15, letterSpacing: 0.5, color: TEXT }}>
        ExPub Tool
      </section>
      <section style={{ fontSize: 16, lineHeight: 1.7, color: BODY, marginTop: 10 }}>
        ExPub 生态的标准层工具库
      </section>
      <section style={{ fontSize: 13.5, lineHeight: 1.9, color: MUTED, marginTop: 14 }}>
        SMIL 按规范生成，协议只定义对话，组件只做基础封装。微信私有配方与实测规则留在配方层，不向上污染标准层。
      </section>
    </section>

    <section style={{ height: 1, backgroundColor: BORDER }} />

    <section style={{ padding: '24px 18px 30px' }}>
      <SectionHead index="01 / OVERVIEW" title="只做标准实现" />
      <section style={{ fontSize: 14, lineHeight: 1.95, color: BODY }}>
        包提供 ESM / CJS 与类型声明，按子路径 tree-shaking。React 为 peer dependency，
        纯协议入口保持零 React；需要 React 的绑定单独放在 /protocol-hook 与 /xray。
        CSS 侧内置 googleColors 与 tailwindColors 两套调色板。
      </section>

      <Rule />

      <SectionHead index="02 / ENTRIES" title="模块清单" />
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <td style={{ padding: '7px 10px', border: `1px solid ${BORDER}`, backgroundColor: PANEL, fontSize: 10, letterSpacing: 2, color: MUTED }}>ENTRY</td>
            <td style={{ padding: '7px 10px', border: `1px solid ${BORDER}`, backgroundColor: PANEL, fontSize: 10, letterSpacing: 2, color: MUTED }}>CAPABILITY</td>
          </tr>
          <tr>
            <PathCell>/smil</PathCell>
            <DescCell>timeline 编译、animate / animateTransform / set、bezier 缓动与 keySplines 预设。</DescCell>
          </tr>
          <tr>
            <PathCell>/html</PathCell>
            <DescCell>SectionEx / SpanEx / ImgEx / SvgEx——important 样式注入与编辑器基础封装。</DescCell>
          </tr>
          <tr>
            <PathCell>/css</PathCell>
            <DescCell>googleColors / tailwindColors 调色板，spacing / border 函数与 layout / size 预设。</DescCell>
          </tr>
          <tr>
            <PathCell>/utils</PathCell>
            <DescCell>通用函数、DOM 辅助与 React hooks。</DescCell>
          </tr>
          <tr>
            <PathCell>/protocol</PathCell>
            <DescCell>词汇、请求应答 runtime、manifest、平台、时钟与源页 / 宿主接入器；零 React。</DescCell>
          </tr>
          <tr>
            <PathCell>/protocol-hook</PathCell>
            <DescCell>平台、高度、元数据、图片点击、XRay、事件与 SVG 时钟 hooks。</DescCell>
          </tr>
          <tr>
            <PathCell>/xray</PathCell>
            <DescCell>useXRay、xrayStore 与解值函数，把布局数据接到宿主检查器。</DescCell>
          </tr>
          <tr>
            <PathCell>.</PathCell>
            <DescCell>主入口：布局间距工具与 Provider 兼容导出。</DescCell>
          </tr>
        </tbody>
      </table>

      <Rule />

      <SectionHead index="03 / BOUNDARY" title="分层边界" />
      <section style={{ backgroundColor: PANEL, border: `1px solid ${BORDER}`, borderRadius: 8, padding: '14px 14px', fontSize: 13.5, lineHeight: 1.9, color: BODY }}>
        tool 只放标准实现；微信兼容的组件配方在 expub-svg；宿主（ExPubGo）与文章生产工具在 expubgo；内容源在 fkg。
        标准层不写平台私有适配，配方层不重复标准数学。
      </section>

      <Rule />

      <SectionHead index="04 / INSTALL" title="安装" />
      <section style={{ fontSize: 14, lineHeight: 1.95, color: BODY }}>
        包发布在 GitHub Packages（不是 npmjs）。安装前在 .npmrc 配置 scope 与 read:packages PAT，然后：
      </section>
      <CodeBlock>
        {`pnpm add @guohub8080/expub-tool

import { KEY_SPLINES_PRESETS, transformTranslate } from '@guohub8080/expub-tool/smil'
import { SectionEx } from '@guohub8080/expub-tool/html'
import { fetchExPubManifest } from '@guohub8080/expub-tool/protocol'
import { useExPubPlatformView } from '@guohub8080/expub-tool/protocol-hook'
import { useXRay } from '@guohub8080/expub-tool/xray'`}
      </CodeBlock>

      <Rule />

      <SectionHead index="05 / STATUS" title="状态" />
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        当前主线 0.3.0。标准层、配方层与宿主已经分仓；协议与调参通道随 iframe 网络文章模式一起工作。
        版本变更走 Conventional Commits，发布由 tag 触发 GitHub Actions。
      </section>
    </section>
  </section>
)

export default {
  jsx: Article,
  id: '87CF5E9780C44E0CB95B796236FEFD15',
  ...articleMeta,
}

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

const WHITE = '#ffffff'
const INK = '#0f172a'
const MUTED = '#475569'
const LINE = '#e2e8f0'
const BLUE = '#2563eb'
const SOFT = '#f8fafc'
const SOFT_BLUE = '#eff6ff'

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <>
    <tr>
      <td style={{ width: 104, padding: '18px 12px', verticalAlign: 'top', backgroundColor: SOFT }}>
        <section style={{ fontSize: 10, letterSpacing: 2, color: BLUE }}>{label}</section>
      </td>
      <td style={{ padding: '18px 14px', verticalAlign: 'top', backgroundColor: WHITE }}>
        {children}
      </td>
    </tr>
    <tr>
      <td colSpan={2} style={{ padding: 0 }}>
        <section style={{ height: 1, backgroundColor: LINE }} />
      </td>
    </tr>
  </>
)

const Entry: React.FC<{ path: string; title: string; desc: string }> = ({ path, title, desc }) => (
  <section style={{ marginBottom: 12 }}>
    <code style={{ fontSize: 12.5, color: BLUE }}>{path}</code>
    <section style={{ fontSize: 15, fontWeight: 700, color: INK, marginTop: 3, marginBottom: 2 }}>{title}</section>
    <section style={{ fontSize: 13.5, lineHeight: 1.8, color: MUTED }}>{desc}</section>
  </section>
)

const CodeBlock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <pre style={{
    backgroundColor: SOFT_BLUE,
    borderRadius: 8,
    padding: '12px 14px',
    margin: '12px 0 0',
    fontSize: 12,
    lineHeight: 1.8,
    color: INK,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  }}>
    {children}
  </pre>
)

const Article = () => (
  <section style={{ backgroundColor: WHITE, color: INK, borderRadius: 14, overflow: 'hidden' }}>
    <section style={{ height: 6, backgroundColor: BLUE }} />

    <section style={{ padding: '38px 24px 28px' }}>
      <section style={{ fontSize: 10, letterSpacing: 3, color: BLUE, marginBottom: 10 }}>
        DOCUMENTATION / STANDARD LAYER
      </section>
      <section style={{ fontSize: 42, fontWeight: 800, lineHeight: 1.1, letterSpacing: -0.5, color: INK }}>
        ExPub Tool
      </section>
      <section style={{ marginTop: 10 }}>
        <code style={{ fontSize: 13, color: BLUE, backgroundColor: SOFT_BLUE, padding: '2px 6px', borderRadius: 4 }}>
          @guohub8080/expub-tool
        </code>
      </section>
      <section style={{ fontSize: 16, lineHeight: 1.6, color: INK, marginTop: 12 }}>
        ExPub 生态的标准层工具库
      </section>
      <section style={{ fontSize: 14, lineHeight: 1.9, color: MUTED, marginTop: 12 }}>
        SMIL 按规范生成，协议只定义对话，组件只做基础封装。
        微信私有配方与实测规则留在配方层，不向上污染标准层。
      </section>
    </section>

    <section style={{ height: 1, backgroundColor: LINE }} />

    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <tbody>
        <Row label="OVERVIEW">
          <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
            包提供 ESM / CJS 与类型声明，按子路径 tree-shaking。React 为 peer dependency，
            纯协议入口保持零 React；需要 React 的绑定单独放在 /protocol-hook 与 /xray。
            CSS 侧内置 googleColors 与 tailwindColors 两套调色板。
          </section>
        </Row>

        <Row label="ENTRIES">
          <Entry path="/smil" title="SMIL 动画生成" desc="timeline 编译、animate / animateTransform / set、bezier 缓动与 keySplines 预设。" />
          <Entry path="/html" title="HTML 基础组件" desc="SectionEx / SpanEx / ImgEx / SvgEx——important 样式注入与编辑器基础封装。" />
          <Entry path="/css" title="CSS 工具" desc="googleColors / tailwindColors 调色板，spacing / border 函数与 layout / size 预设。" />
          <Entry path="/utils" title="工具与 hooks" desc="通用函数、DOM 辅助与 React hooks。" />
          <Entry path="/protocol" title="文章交换协议" desc="词汇、请求应答 runtime、manifest、平台、时钟与源页 / 宿主接入器；零 React。" />
          <Entry path="/protocol-hook" title="协议 React 绑定" desc="平台、高度、元数据、图片点击、XRay、事件与 SVG 时钟 hooks。" />
          <Entry path="/xray" title="布局调参通道" desc="useXRay、xrayStore 与解值函数，把布局数据接到宿主检查器。" />
          <Entry path="." title="主入口" desc="布局间距工具与 Provider 兼容导出。" />
        </Row>

        <Row label="BOUNDARY">
          <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
            tool 只放标准实现；微信兼容的组件配方在 expub-svg；宿主（ExPubGo）与文章生产工具在 expubgo；内容源在 fkg。
            标准层不写平台私有适配，配方层不重复标准数学。
          </section>
        </Row>

        <Row label="INSTALL">
          <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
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
        </Row>

        <Row label="STATUS">
          <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
            当前主线 0.3.0。标准层、配方层与宿主已经分仓；协议与调参通道随 iframe 网络文章模式一起工作。
            版本变更走 Conventional Commits，发布由 tag 触发 GitHub Actions。
          </section>
        </Row>
      </tbody>
    </table>
  </section>
)

export default {
  jsx: Article,
  id: '87CF5E9780C44E0CB95B796236FEFD15',
  ...articleMeta,
}

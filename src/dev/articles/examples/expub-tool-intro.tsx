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

const PAPER = '#f4f1ea'
const INK = '#171717'
const MUTED = '#6b6b6b'
const LINE = '#ddd6ca'
const BLUE = '#1d4ed8'
const SOFT_BLUE = '#eef2ff'

const Rule: React.FC<{ space?: number }> = ({ space = 26 }) => (
  <section style={{ height: 1, backgroundColor: LINE, margin: `${space}px 0` }} />
)

const SectionHead: React.FC<{ index: string; title: string }> = ({ index, title }) => (
  <>
    <section style={{ fontSize: 10, letterSpacing: 3, color: BLUE, marginBottom: 6 }}>{index}</section>
    <section style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.4, color: INK, marginBottom: 14 }}>{title}</section>
  </>
)

const Entry: React.FC<{ path: string; title: string; desc: string }> = ({ path, title, desc }) => (
  <section style={{ padding: '10px 0' }}>
    <code style={{ fontSize: 12.5, color: BLUE, backgroundColor: SOFT_BLUE, padding: '2px 6px', borderRadius: 4 }}>
      {path}
    </code>
    <section style={{ fontSize: 15, fontWeight: 700, color: INK, marginTop: 6, marginBottom: 3 }}>{title}</section>
    <section style={{ fontSize: 13.5, lineHeight: 1.8, color: MUTED }}>{desc}</section>
  </section>
)

const CodeBlock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <pre style={{
    backgroundColor: SOFT_BLUE,
    padding: '12px 14px',
    borderRadius: 8,
    margin: '12px 0 0',
    fontSize: 12.5,
    lineHeight: 1.75,
    color: INK,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
  }}>
    {children}
  </pre>
)

const Article = () => (
  <section style={{ backgroundColor: PAPER, color: INK, borderRadius: 14, overflow: 'hidden' }}>
    <section style={{ backgroundColor: '#fffdf8', padding: '40px 24px 30px' }}>
      <section style={{ fontSize: 10, letterSpacing: 3, color: BLUE, marginBottom: 10 }}>
        EXPUB / STANDARD LAYER
      </section>
      <section style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15, color: BLUE, letterSpacing: 0.5 }}>
        ExPub Tool
      </section>
      <section style={{ fontSize: 18, lineHeight: 1.6, color: INK, marginTop: 10 }}>
        ExPub 生态的标准层工具库
      </section>
      <section style={{ fontSize: 14, lineHeight: 1.9, color: MUTED, marginTop: 14 }}>
        SMIL 动画生成、HTML 基础组件、CSS 工具、文章交换协议与布局调参通道，统一发布为
        <code style={{ fontSize: 12.5, color: BLUE, backgroundColor: SOFT_BLUE, padding: '1px 5px', borderRadius: 3, margin: '0 3px' }}>
          @guohub8080/expub-tool
        </code>
        。
      </section>
    </section>

    <section style={{ padding: '26px 18px 30px' }}>
      <section style={{ fontSize: 15.5, lineHeight: 2, color: '#333' }}>
        它只做标准实现：SMIL 按规范生成，协议只定义对话，组件只做基础封装。
        微信相关的私有配方与实测规则留在配方层，不向上污染标准层。
      </section>

      <Rule />

      <SectionHead index="01" title="它是什么" />
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        一个 TypeScript 工具库，提供 ESM / CJS 与类型声明，按子路径 tree-shaking。
        React 是 peer dependency，只有协议绑定与调参通道需要 React；纯协议入口保持零 React。
      </section>

      <Rule />

      <SectionHead index="02" title="入口" />
      <Entry path="/smil" title="SMIL 动画生成" desc="timeline 编译、animate / animateTransform / set 系列、bezier 缓动与 keySplines 预设。" />
      <Rule space={0} />
      <Entry path="/html" title="HTML 基础组件" desc="SectionEx / SpanEx / ImgEx / SvgEx——important 样式注入与微信编辑器的基础封装。" />
      <Rule space={0} />
      <Entry path="/css" title="CSS 工具" desc="颜色表、CSS 函数与预设，覆盖公众号排版常用值。" />
      <Rule space={0} />
      <Entry path="/utils" title="工具与 hooks" desc="通用函数、DOM 辅助与 React hooks。" />
      <Rule space={0} />
      <Entry path="/protocol" title="文章交换协议" desc="词汇、请求应答 runtime、manifest、平台、时钟与源页/壳子接入器；零 React。" />
      <Rule space={0} />
      <Entry path="/protocol-hook" title="协议 React 绑定" desc="平台、高度、元数据、图片点击、XRay、事件与 SVG 时钟 hooks。" />
      <Rule space={0} />
      <Entry path="/xray" title="布局调参通道" desc="useXRay、xrayStore 与解值函数，把文章布局数据接到壳子检查器。" />
      <Rule space={0} />
      <Entry path="." title="主入口" desc="布局间距工具与 Provider 兼容导出。" />

      <Rule />

      <SectionHead index="03" title="边界" />
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        <span style={{ color: INK, fontWeight: 700 }}>tool</span>
        {' '}只放标准实现；微信兼容的组件配方在 expub-svg；壳子与文章生产工具在 expubgo；内容源在 fkg。
        这条分层是硬约束：标准层不写平台私有适配，配方层不重复标准数学。
      </section>

      <Rule />

      <SectionHead index="04" title="使用" />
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

      <Rule />

      <SectionHead index="05" title="状态" />
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        当前主线 0.3.0。标准层、配方层与壳子已经分仓；协议与调参通道随 iframe 网络文章模式一起工作。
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

import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import React from 'react'

const articleMeta = {
  title: 'ExPubGo 2.0 升级说明',
  subtitle: '新增 iframe 网络文章模式',
  stamp: getDayjs('2026-01-01 00:00:00'),
  author: 'guohub8080',
  tag: ['文档', '2.0', 'iframe'],
  category: '默认分类',
}

const PAPER = '#f4f1ea'
const INK = '#171717'
const MUTED = '#6b6b6b'
const LINE = '#ddd6ca'
const ACCENT = '#d94a2b'

const Rule: React.FC<{ space?: number }> = ({ space = 28 }) => (
  <section style={{ height: 1, backgroundColor: LINE, margin: `${space}px 0` }} />
)

const SectionHead: React.FC<{ index: string; title: string }> = ({ index, title }) => (
  <>
    <section style={{ fontSize: 10, letterSpacing: 3, color: ACCENT, marginBottom: 6 }}>{index}</section>
    <section style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.4, color: INK, marginBottom: 14 }}>{title}</section>
  </>
)

const Change: React.FC<{ title: string; desc: string }> = ({ title, desc }) => (
  <section style={{ padding: '10px 0' }}>
    <section style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.5, color: INK, marginBottom: 4 }}>{title}</section>
    <section style={{ fontSize: 13.5, lineHeight: 1.85, color: MUTED }}>{desc}</section>
  </section>
)

const Mode: React.FC<{ title: string; lines: string[] }> = ({ title, lines }) => (
  <section style={{ padding: '10px 0' }}>
    <section style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.5, color: INK, marginBottom: 6 }}>{title}</section>
    {lines.map((line) => (
      <section key={line} style={{ fontSize: 13.5, lineHeight: 1.85, color: MUTED, marginBottom: 2 }}>
        · {line}
      </section>
    ))}
  </section>
)

const Article = () => (
  <section style={{
    backgroundColor: PAPER,
    color: INK,
    borderRadius: 14,
    overflow: 'hidden',
  }}>
    <section style={{ backgroundColor: '#fffdf8', padding: '44px 24px 32px' }}>
      <section style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1, color: INK }}>
        ExPubGo
      </section>
      <section style={{ fontSize: 62, fontWeight: 800, lineHeight: 0.95, letterSpacing: -1, color: ACCENT }}>
        2.0
      </section>
      <section style={{ fontSize: 18, lineHeight: 1.6, color: INK, marginTop: 14 }}>
        支持 iframe 网络文章
      </section>
      <section style={{ fontSize: 14, lineHeight: 1.9, color: MUTED, marginTop: 12 }}>
        本地 Publisher 保持不变，远程内容源以编译好的 HTML 在 iframe 中运行。
      </section>
    </section>
    <section style={{ height: 1, backgroundColor: LINE }} />

    <section style={{ padding: '28px 18px 30px' }}>
      <section style={{ fontSize: 15.5, lineHeight: 2, color: '#333' }}>
        这次升级只解决一件事：<span style={{ color: ACCENT, fontWeight: 600 }}>内容源与渲染方式解耦</span>。
        文章可以在远程站点编译，由宿主（ExPubGo）通过 manifest 发现，再以 iframe 方式呈现；它和本地文章一样，进入同一个列表、同一个预览器、同一个操作面板。
      </section>

      <Rule />

      <SectionHead index="01" title="核心变化" />
      <Change title="manifest 发现" desc="源站提供 manifest.json 和每篇文章的独立 HTML；宿主只负责发现、校验与路由，不再搬运源码。" />
      <Rule space={0} />
      <Change title="iframe 渲染" desc="每篇文章在自己的 iframe 中运行，样式与脚本完全隔离，不会污染宿主页面，也不受宿主样式影响。" />
      <Rule space={0} />
      <Change title="协议回路" desc="高度、元数据、图片点击、XRay、平台、时钟与触摸桥通过 postMessage 在宿主和源页之间往返。" />
      <Rule space={0} />
      <Change title="统一工作台" desc="网络文章与本地文章共用列表、预览、封面、复制和发送插件能力，操作习惯不需要分叉。" />

      <Rule />

      <section style={{ fontSize: 20, lineHeight: 1.75, color: INK }}>
        2.0 不是替换 Publisher，而是把“文章从哪来”和“文章怎么渲染”拆开。
      </section>

      <Rule />

      <SectionHead index="02" title="结构" />
      <section style={{ fontSize: 14, lineHeight: 2, color: MUTED }}>
        <span style={{ color: INK, fontWeight: 700 }}>源站</span>
        {' → '}manifest.json 与编译后的文章 HTML
        <br />
        <span style={{ color: INK, fontWeight: 700 }}>宿主</span>
        {' → '}拉取 manifest，注册 publisher 与文章
        <br />
        <span style={{ color: INK, fontWeight: 700 }}>iframe</span>
        {' → '}加载源页，挂载协议 runtime
      </section>

      <Rule />

      <SectionHead index="03" title="协议" />
      <section style={{ fontSize: 13.5, lineHeight: 1.95, color: MUTED }}>
        height / meta / img-click / xray / platform / svg-clock / touch-bridge / get-html / inject
        <br />
        源页上报自身状态，宿主下发控制命令；两边都不需要知道对方的技术栈。
      </section>

      <Rule />

      <SectionHead index="04" title="两种模式" />
      <Mode
        title="Publisher 本地内容源"
        lines={[
          '文章与组件位于 publishers/ 目录',
          '构建期打包，源码与产物同仓',
          '适合私有内容与本地组件复用',
        ]}
      />
      <Rule space={12} />
      <Mode
        title="Network 远程内容源"
        lines={[
          '文章在源端编译，运行时发现',
          'iframe 渲染，样式强隔离',
          '源端只需保证 manifest 可跨域读取',
        ]}
      />
    </section>
  </section>
)

export default {
  jsx: Article,
  id: '1AD3C2CC99A1482E9D4844DE66AF935B',
  ...articleMeta,
}

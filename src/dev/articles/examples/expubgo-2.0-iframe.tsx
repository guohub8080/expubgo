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

const BLUE = '#2563eb'
const DARK = '#1e293b'
const MUTED = '#64748b'

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <section style={{ margin: '0 0 18px', fontSize: 20, fontWeight: 700, color: DARK, letterSpacing: 1 }}>
    {children}
  </section>
)

const Tag: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span style={{
    display: 'inline-block', padding: '3px 10px', margin: '0 6px 6px 0',
    borderRadius: 999, border: `1px solid ${BLUE}`, color: BLUE,
    fontSize: 12, fontWeight: 600, background: '#fff',
  }}>
    {children}
  </span>
)

const Card: React.FC<{ title: string; desc: string }> = ({ title, desc }) => (
  <section style={{
    padding: '16px 18px', marginBottom: 10, borderRadius: 12,
    background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
    border: '1px solid rgba(59, 130, 246, 0.16)',
  }}>
    <section style={{ fontSize: 15, fontWeight: 700, color: '#1e40af', marginBottom: 6 }}>{title}</section>
    <section style={{ fontSize: 14, lineHeight: 1.75, color: '#475569' }}>{desc}</section>
  </section>
)

const Step: React.FC<{ num: number; title: string; desc: string }> = ({ num, title, desc }) => (
  <section style={{
    display: 'flex', gap: 12, padding: '14px 16px', marginBottom: 8,
    borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0',
  }}>
    <section style={{
      width: 26, height: 26, flexShrink: 0, borderRadius: 8,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: BLUE, color: '#fff', fontSize: 13, fontWeight: 700,
    }}>
      {num}
    </section>
    <section style={{ minWidth: 0 }}>
      <section style={{ fontSize: 14, fontWeight: 700, color: DARK, marginBottom: 3 }}>{title}</section>
      <section style={{ fontSize: 13, lineHeight: 1.7, color: MUTED }}>{desc}</section>
    </section>
  </section>
)

const Article = () => (
  <section style={{
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    background: BLUE, padding: '36px 16px', borderRadius: 20, color: '#fff',
  }}>
    <section style={{ textAlign: 'center', marginBottom: 24 }}>
      <section style={{
        display: 'inline-block', padding: '5px 16px', marginBottom: 14,
        borderRadius: 999, background: 'rgba(255,255,255,0.2)',
        fontSize: 12, fontWeight: 600, letterSpacing: 2,
      }}>
        ExPubGo 2.0
      </section>
      <section style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.25 }}>支持 iframe 网络文章</section>
      <section style={{ marginTop: 10, fontSize: 14, color: 'rgba(255,255,255,0.82)' }}>
        本地 Publisher 模式保留，远程内容源以 iframe 方式接入
      </section>
    </section>

    <section style={{
      background: '#fff', borderRadius: 16, padding: '28px 20px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.12)', color: '#334155',
    }}>
      <section style={{ marginBottom: 32 }}>
        <SectionTitle>2.0 做了什么</SectionTitle>
        <section style={{ fontSize: 15, lineHeight: 1.9, color: '#475569', marginBottom: 14 }}>
          2.0 的核心升级，是把文章接入方式从“本地 Publisher 目录”扩展到“远程内容源 + iframe 渲染”。
          本地 Publisher 模式继续保留；远程源通过 manifest 被发现，文章以编译好的 HTML 在 iframe 中呈现。
        </section>
        <Card title="远程内容源" desc="源站提供 manifest.json 与编译后的文章 HTML；壳子只负责发现、路由、预览与操作，不搬源码。" />
        <Card title="iframe 渲染" desc="每篇文章在自己的 iframe 中运行，CSS 与脚本完全隔离；微信侧样式不会被壳子页面污染。" />
        <Card title="postMessage 协议回路" desc="源页通过协议上报高度、元数据、图片点击、XRay 条目与平台信息；壳子下发平台切换、时钟、触摸桥与调参写入。" />
        <Card title="同一套预览与操作" desc="本地文章和网络文章进入同一个文章列表、同一个预览器与操作面板：复制、封面、发送插件、平台切换都不分叉。" />
      </section>

      <section style={{ marginBottom: 32 }}>
        <SectionTitle>工作链路</SectionTitle>
        <Step num={1} title="源站生成产物" desc="生成 manifest.json（作者与文章列表）以及每篇文章可独立打开的 HTML。" />
        <Step num={2} title="壳子添加网络源" desc="在设置中添加源地址；壳子 fetch manifest，校验后把作者注册为独立 publisher。" />
        <Step num={3} title="文章进入统一列表" desc="网络文章与本地文章一起进入 articleMap，路由统一为 /view/&lt;publisher&gt;/&lt;id&gt;。" />
        <Step num={4} title="iframe 加载源页" desc="预览区用 iframe 指向源端 HTML；源页挂载协议 runtime 后开始上报高度与元数据。" />
        <Step num={5} title="协议闭环" desc="平台切换、SVG 时钟、触摸桥、XRay 调参都通过同一套协议在壳子与源页之间往返。" />
      </section>

      <section style={{ marginBottom: 28 }}>
        <SectionTitle>两种模式并存</SectionTitle>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <section style={{ padding: '14px 16px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <section style={{ fontSize: 14, fontWeight: 700, color: DARK, marginBottom: 4 }}>Publisher 本地模式</section>
            <section style={{ fontSize: 13, lineHeight: 1.7, color: MUTED }}>
              文章与组件在 publishers/ 目录内，构建期打包；适合私有内容、需要复用本地组件的场景。
            </section>
          </section>
          <section style={{ padding: '14px 16px', borderRadius: 10, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <section style={{ fontSize: 14, fontWeight: 700, color: DARK, marginBottom: 4 }}>Network iframe 模式</section>
            <section style={{ fontSize: 13, lineHeight: 1.7, color: MUTED }}>
              文章在远程源端编译，运行时通过 manifest 发现；适合独立站点、独立技术栈与样式强隔离的场景。
              源端只需保证 manifest 可跨域读取。
            </section>
          </section>
        </section>
      </section>

      <section style={{ padding: '14px 16px', borderRadius: 10, background: '#eff6ff', border: '1px solid rgba(59,130,246,0.18)' }}>
        <section style={{ fontSize: 13, lineHeight: 1.8, color: '#1e40af' }}>
          一句话：2.0 不是替换 Publisher，而是把“文章从哪来”与“文章怎么渲染”解耦——
          本地内容继续走 Publisher，远程内容走 manifest + iframe，两者共用同一套预览、复制与协议能力。
        </section>
      </section>

      <section style={{ marginTop: 22 }}>
        <Tag>2.0</Tag>
        <Tag>iframe</Tag>
        <Tag>manifest</Tag>
        <Tag>postMessage</Tag>
      </section>
    </section>

    <section style={{ textAlign: 'center', marginTop: 20, fontSize: 12, color: 'rgba(255,255,255,0.8)' }}>
      ExPubGo 2.0 · 2026-10-11
    </section>
  </section>
)

export default {
  jsx: Article,
  id: '1AD3C2CC99A1482E9D4844DE66AF935B',
  ...articleMeta,
}

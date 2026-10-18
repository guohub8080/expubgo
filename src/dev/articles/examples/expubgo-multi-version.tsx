import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import React from 'react'

const articleMeta = {
  title: 'ExPubGo 多版本支持',
  subtitle: '一个文章，多个平台版本',
  stamp: getDayjs('2026-06-12 00:00:00'),
  author: 'guohub8080',
  tag: ['文档', '多版本', '平台'],
  category: '默认分类',
}

const LAVENDER = '#f5f3ff'
const WHITE = '#ffffff'
const INK = '#1e1b4b'
const MUTED = '#5b5b7a'
const LINE = '#ddd6fe'
const INDIGO = '#4338ca'
const SOFT = '#eef2ff'

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <section style={{ fontSize: 23, fontWeight: 700, lineHeight: 1.4, color: INK, marginTop: 32, marginBottom: 12 }}>
    {children}
  </section>
)

const Cell: React.FC<{ children: React.ReactNode; header?: boolean; width?: number; accent?: boolean }> = ({ children, header = false, width, accent = false }) => (
  <td style={{
    width,
    padding: '8px 10px',
    border: `1px solid ${LINE}`,
    verticalAlign: 'top',
    backgroundColor: header ? SOFT : WHITE,
    fontSize: header ? 10 : 13,
    letterSpacing: header ? 2 : 0,
    fontWeight: header || accent ? 700 : 400,
    lineHeight: 1.75,
    color: accent ? INDIGO : header ? INDIGO : MUTED,
  }}>
    {children}
  </td>
)

const CodeBlock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <pre style={{
    backgroundColor: LAVENDER,
    border: `1px solid ${LINE}`,
    borderRadius: 8,
    padding: '12px 14px',
    margin: '12px 0 0',
    fontSize: 12,
    lineHeight: 1.8,
    color: '#312e81',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  }}>
    {children}
  </pre>
)

const Article = () => (
  <section style={{ backgroundColor: WHITE, color: INK, borderRadius: 14, overflow: 'hidden' }}>
    <section style={{ backgroundColor: LAVENDER, padding: '38px 24px 30px' }}>
      <section style={{ fontSize: 10, letterSpacing: 3, color: INDIGO, marginBottom: 10 }}>
        MULTI-VERSION / PLATFORM EDITIONS
      </section>
      <section style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.15, color: '#312e81', letterSpacing: 0.5 }}>
        ExPubGo 多版本支持
      </section>
      <section style={{ fontSize: 17, lineHeight: 1.6, color: INK, marginTop: 10 }}>
        一个文章，多个平台版本
      </section>
      <section style={{ fontSize: 13.5, lineHeight: 1.9, color: MUTED, marginTop: 12 }}>
        同一篇文章可以声明多个平台版本，在宿主（ExPubGo）里原地切换；不用复制源码，也不用为每个平台另开一篇。
      </section>

      {/* 版本切换器示意 */}
      <section style={{
        backgroundColor: WHITE,
        border: `1px solid ${LINE}`,
        borderRadius: 999,
        padding: '6px 8px',
        marginTop: 18,
      }}>
        <span style={{
          display: 'inline-block',
          padding: '5px 12px',
          borderRadius: 999,
          backgroundColor: INDIGO,
          color: WHITE,
          fontSize: 12,
          marginRight: 6,
        }}>
          微信公众号
        </span>
        <span style={{
          display: 'inline-block',
          padding: '5px 12px',
          borderRadius: 999,
          backgroundColor: SOFT,
          color: INDIGO,
          fontSize: 12,
          marginRight: 6,
        }}>
          微博
        </span>
        <span style={{
          display: 'inline-block',
          padding: '5px 12px',
          borderRadius: 999,
          backgroundColor: SOFT,
          color: INDIGO,
          fontSize: 12,
        }}>
          网页
        </span>
      </section>
    </section>

    <section style={{ padding: '24px 18px 30px' }}>
      <section style={{ fontSize: 15, lineHeight: 2, color: '#3d3d5c' }}>
        多版本不是复制多篇文章，而是让同一篇文章在不同平台下取不同的值：
        文案、图片、颜色、布局参数都可以各自声明，结构仍然只有一份。
      </section>

      <Heading>版本矩阵</Heading>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <Cell header width={86}>VERSION</Cell>
            <Cell header>CONTENT</Cell>
            <Cell header>SWITCH</Cell>
          </tr>
          <tr>
            <Cell accent>微信公众号</Cell>
            <Cell>platformConfig 里该版本的文案 / 图片 / 颜色</Cell>
            <Cell>运行时切换，不重载</Cell>
          </tr>
          <tr>
            <Cell accent>微博</Cell>
            <Cell>同一篇文章的另一组值</Cell>
            <Cell>运行时切换，不重载</Cell>
          </tr>
          <tr>
            <Cell accent>网页</Cell>
            <Cell>同一篇文章的另一组值</Cell>
            <Cell>运行时切换，不重载</Cell>
          </tr>
        </tbody>
      </table>
      <section style={{ fontSize: 12.5, lineHeight: 1.8, color: MUTED, marginTop: 8 }}>
        列表第一项是默认版；顺序就是切换器的显示顺序。
      </section>

      <Heading>怎么声明</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        文章用 <code style={{ fontSize: 12.5, color: INDIGO, backgroundColor: SOFT, padding: '1px 5px', borderRadius: 3 }}>platforms</code> 声明有哪些版本；
        <code style={{ fontSize: 12.5, color: INDIGO, backgroundColor: SOFT, padding: '1px 5px', borderRadius: 3, marginLeft: 4 }}>platformConfig</code>
        {' '}提供每个版本的值。字段级变体可以用 buildExPubVariant，显式查表用 resolveExPubPlatformValue。
      </section>
      <CodeBlock>
        {`platforms: [wechat, weibo, web]

const PLATFORM_CONFIG = [
  { key: 'wechat', name: '微信公众号', title: '...' },
  { key: 'weibo',  name: '微博',     title: '...' },
  { key: 'web',    name: '网页',     title: '...' },
]

const TITLE = buildExPubVariant({
  default: '默认标题',
  wechat: '微信公众号标题',
  weibo: '微博标题',
})`}
      </CodeBlock>

      <Heading>怎么切换</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        在宿主的平台选择器里切换版本：文章原地换值，不重载页面。
        本地 Publisher 文章与网络 iframe 文章共用这套平台协议；选择器只显示文章自己声明的版本，宿主不写死平台清单。
      </section>

      <Heading>适用场景</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        同一篇内容要发到微信公众号、微博和网页：渠道文案可以不同，图片和配色可以不同，
        但结构、组件和交互只维护一份。切到未知平台时回落第一项，默认版永远有值。
      </section>

      <Heading>边界</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        文章不声明 platforms 就没有多版本选择器；平台键是开放的字符串，不在宿主里写死。
        版本只解决“同一篇文章的多平台取值”，不替代文章本身的版本管理。
      </section>
    </section>
  </section>
)

export default {
  jsx: Article,
  id: '86CF9D8CC22448E4A02B33318A06795A',
  ...articleMeta,
}

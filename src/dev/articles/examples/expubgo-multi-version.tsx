import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import React from 'react'
import { useExPubPlatformView } from '@guohub8080/expub-tool/protocol-hook'
import type { T_PlatformConfig } from '@guohub8080/expub-tool/protocol'

type T_PlatformValues = {
  badge: string
  title: string
  desc: string
  accent: string
}

const PLATFORM_CONFIG: T_PlatformConfig<T_PlatformValues> = [
  {
    key: 'wechat',
    name: '微信公众号',
    badge: 'WECHAT',
    title: '微信公众号版',
    desc: '按公众号阅读节奏排版：文案、图片与强调色都取自本版本。',
    accent: '#4338ca',
  },
  {
    key: 'weibo',
    name: '微博',
    badge: 'WEIBO',
    title: '微博版',
    desc: '更短的开头与更适合信息流的图片比例，强调色换成玫红。',
    accent: '#db2777',
  },
  {
    key: 'web',
    name: '网页',
    badge: 'WEB',
    title: '网页版',
    desc: '完整说明、更宽松的段落，适合独立页面阅读。',
    accent: '#0f766e',
  },
]

const articleMeta = {
  title: '多平台版本支持',
  subtitle: '一个文章，多个平台版本',
  stamp: getDayjs('2026-06-12 00:00:00'),
  author: 'guohub8080',
  tag: ['文档', '多版本', '平台'],
  category: '默认分类',
  platforms: [
    { key: 'wechat', name: '微信公众号' },
    { key: 'weibo', name: '微博' },
    { key: 'web', name: '网页' },
  ],
}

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
    backgroundColor: '#f5f3ff',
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

const Article = () => {
  const current = useExPubPlatformView(PLATFORM_CONFIG)
  const activeEntry = PLATFORM_CONFIG.find((entry) => entry.key === current.name) ?? PLATFORM_CONFIG[0]
  const accent = current.config.accent

  return (
    <section style={{ backgroundColor: WHITE, color: INK, borderRadius: 14, overflow: 'hidden' }}>
      <section style={{ backgroundColor: '#f5f3ff', padding: '38px 24px 30px' }}>
        <section style={{ fontSize: 10, letterSpacing: 3, color: accent, marginBottom: 10 }}>
          MULTI-VERSION / PLATFORM EDITIONS
        </section>
        <section style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.15, color: '#312e81', letterSpacing: 0.5 }}>
          多平台版本支持
        </section>
        <section style={{ fontSize: 17, lineHeight: 1.6, color: INK, marginTop: 10 }}>
          一个文章，多个平台版本
        </section>
        <section style={{ fontSize: 13.5, lineHeight: 1.9, color: MUTED, marginTop: 12 }}>
          这篇文章自己就声明了三个平台版本。下面的切换器、强调色和版本卡片会跟着宿主的平台选择实时变化。
        </section>

        {/* 版本切换器示意：高亮由当前平台决定，实际切换在宿主右侧面板 */}
        <section style={{
          backgroundColor: WHITE,
          border: `1px solid ${LINE}`,
          borderRadius: 999,
          padding: '6px 8px',
          marginTop: 18,
        }}>
          {PLATFORM_CONFIG.map((entry) => {
            const active = entry.key === activeEntry.key
            return (
              <span
                key={entry.key}
                style={{
                  display: 'inline-block',
                  padding: '5px 12px',
                  borderRadius: 999,
                  backgroundColor: active ? entry.accent : SOFT,
                  color: active ? WHITE : INDIGO,
                  fontSize: 12,
                  marginRight: 6,
                }}
              >
                {entry.name ?? entry.key}
              </span>
            )
          })}
        </section>

        <section style={{
          backgroundColor: WHITE,
          border: `1px solid ${LINE}`,
          borderRadius: 10,
          padding: '14px 14px',
          marginTop: 12,
        }}>
          <section style={{ fontSize: 10, letterSpacing: 2, color: accent, marginBottom: 6 }}>
            CURRENT / {current.config.badge}
          </section>
          <section style={{ fontSize: 20, fontWeight: 700, color: INK, marginBottom: 4 }}>
            {current.config.title}
          </section>
          <section style={{ fontSize: 13.5, lineHeight: 1.85, color: MUTED }}>
            {current.config.desc}
          </section>
        </section>

        <section style={{ fontSize: 12.5, lineHeight: 1.8, color: MUTED, marginTop: 10 }}>
          在宿主右侧「文章配置 → 平台版本」切换；上面的高亮和这张卡片会跟着变。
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
              <Cell header>ROLE</Cell>
            </tr>
            {PLATFORM_CONFIG.map((entry, index) => (
              <tr key={entry.key}>
                <Cell accent>{entry.name ?? entry.key}</Cell>
                <Cell>{entry.title}：{entry.desc}</Cell>
                <Cell>{index === 0 ? '默认版' : '平台版'}</Cell>
              </tr>
            ))}
          </tbody>
        </table>
        <section style={{ fontSize: 12.5, lineHeight: 1.8, color: MUTED, marginTop: 8 }}>
          列表第一项是默认版；顺序就是切换器的显示顺序。
        </section>

        <Heading>怎么声明</Heading>
        <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
          文章用 platforms 声明有哪些版本：每个条目是 {'{ key, name? }'}，网络源的静态变体还可以带 html。
          platformConfig 提供每个版本的值，第一条是默认版，也是未命中平台时的回落目标。
          文章组件用 useExPubPlatformView(PLATFORM_CONFIG) 读取当前平台；current.config 是当前版本的配置，current.is(key) 可判断是否命中某个平台。
        </section>
        <CodeBlock>
          {`platforms: [
  { key: 'wechat', name: '微信公众号' },
  { key: 'weibo',  name: '微博' },
  { key: 'web',    name: '网页' },
]

const PLATFORM_CONFIG = [
  { key: 'wechat', name: '微信公众号', title: '...', desc: '...', accent: '#4338ca' },
  { key: 'weibo',  name: '微博',     title: '...', desc: '...', accent: '#db2777' },
  { key: 'web',    name: '网页',     title: '...', desc: '...', accent: '#0f766e' },
]

const current = useExPubPlatformView(PLATFORM_CONFIG)
current.config.title  // 当前平台的值
current.is('wechat')  // 是否当前平台`}
        </CodeBlock>

        <Heading>怎么切换</Heading>
        <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
          切换由宿主的平台选择器发起：选择器只列出文章自己声明的 platforms，宿主不写死平台清单。
          切换时文章原地重渲，不重载页面；本地 Publisher 文章直接同步 protocol 平台 store，网络 iframe 文章通过平台命令下发。
          切到未声明或未知平台时，回落第一项。
        </section>

        <Heading>适用场景</Heading>
        <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
          同一篇内容要发到微信公众号、微博和网页：渠道文案可以不同，图片和配色可以不同，
          但结构、组件和交互只维护一份。第一项是默认版，任何平台都有可用的回落值。
        </section>

        <Heading>边界</Heading>
        <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
          文章不声明 platforms 就没有多版本选择器；平台键是开放的字符串，不在宿主里写死。
          版本只解决“同一篇文章的多平台取值”，不替代文章本身的版本管理。
        </section>
      </section>
    </section>
  )
}

export default {
  jsx: Article,
  id: '86CF9D8CC22448E4A02B33318A06795A',
  ...articleMeta,
}

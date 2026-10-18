import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import React from 'react'
import { useExPubPlatformView } from '@guohub8080/expub-tool/protocol-hook'
import type { T_PlatformConfig } from '@guohub8080/expub-tool/protocol'

type T_PlatformValues = {
  badge: string
  title: string
  desc: string
  detail: string
  accent: string
}

const PLATFORM_CONFIG: T_PlatformConfig<T_PlatformValues> = [
  {
    key: 'wechat',
    name: '微信公众号',
    badge: 'WECHAT',
    title: '微信公众号版',
    desc: '按公众号阅读节奏排版，标题、图片与 CTA 都取自本版本。',
    detail: '公众号版本适合长文阅读：段落更紧凑，强调色更克制，结尾留出固定的关注引导。',
    accent: '#a3b899',
  },
  {
    key: 'weibo',
    name: '微博',
    badge: 'WEIBO',
    title: '微博版',
    desc: '更短的开头、更直接的信息流文案，强调色换成微博红。',
    detail: '微博版本把开头压到最短，图片比例更适合信息流；同一套结构，只替换文案与强调色。',
    accent: '#d8aaa8',
  },
  {
    key: 'web',
    name: '网页',
    badge: 'WEB',
    title: '网页版',
    desc: '完整说明、更宽松的段落，适合独立页面阅读。',
    detail: '网页版本保留完整上下文，段落更宽松，适合从搜索引擎或独立站点直接打开。',
    accent: '#aebbd0',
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

const OFFWHITE = '#fcfbf6'
const WHITE = '#ffffff'
const INK = '#332f27'
const MUTED = '#6f695f'
const LINE = '#e5ddcc'
const ACCENT = '#d9a514'
const HEADER = '#f5d76e'
const ACTIVE_BG = '#fdf4cf'
const ACTIVE_BORDER = '#e3c45a'
const ACTIVE_ACCENT = '#d9a514'
const SOFT = '#fbf6e8'

const Rule: React.FC<{ space?: number }> = ({ space = 20 }) => (
  <section style={{ height: 1, backgroundColor: LINE, margin: `${space}px 0` }} />
)

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <>
    <section style={{ width: 28, height: 4, backgroundColor: ACCENT, marginTop: 34, marginBottom: 10 }} />
    <section style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.35, color: INK, marginBottom: 12 }}>
      {children}
    </section>
  </>
)

const Edition: React.FC<{ index: string; name: string; desc: string; accent: string; active: boolean }> = ({ index, name, desc, accent, active }) => (
  <section style={{
    backgroundColor: active ? ACTIVE_BG : WHITE,
    border: `1px solid ${active ? ACTIVE_BORDER : LINE}`,
    borderRadius: 12,
    padding: '16px 16px 15px',
    marginBottom: 10,
  }}>
    <section style={{ width: 28, height: 3, backgroundColor: active ? ACTIVE_ACCENT : accent, marginBottom: 10 }} />
    <section style={{ fontSize: 10, letterSpacing: 2, color: active ? '#8a6d12' : MUTED, marginBottom: 5 }}>
      EDITION {index}{active ? ' / CURRENT' : ''}
    </section>
    <section style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.3, color: INK, marginBottom: 5 }}>
      {name}
    </section>
    <section style={{ fontSize: 13.5, lineHeight: 1.85, color: MUTED }}>
      {desc}
    </section>
  </section>
)

const Api: React.FC<{ name: string; desc: string }> = ({ name, desc }) => (
  <section style={{ padding: '9px 0' }}>
    <code style={{ fontSize: 12.5, color: INK, backgroundColor: SOFT, padding: '2px 6px', borderRadius: 4 }}>
      {name}
    </code>
    <section style={{ fontSize: 13.5, lineHeight: 1.8, color: MUTED, marginTop: 4 }}>{desc}</section>
  </section>
)

const CodeBlock: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <pre style={{
    backgroundColor: SOFT,
    border: `1px solid ${LINE}`,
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

const Article = () => {
  const current = useExPubPlatformView(PLATFORM_CONFIG)
  const activeEntry = PLATFORM_CONFIG.find((entry) => entry.key === current.name) ?? PLATFORM_CONFIG[0]

  return (
    <section style={{ backgroundColor: OFFWHITE, color: INK, borderRadius: 14, overflow: 'hidden' }}>
      {/* 黄色版次头 */}
      <section style={{ backgroundColor: HEADER, padding: '38px 24px 30px', color: INK }}>
        <section style={{ fontSize: 10, letterSpacing: 3, marginBottom: 10 }}>
          MULTI-EDITION / PLATFORM VERSIONS
        </section>
        <section style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.1, letterSpacing: -0.5 }}>
          多平台版本支持
        </section>
        <section style={{ fontSize: 17, lineHeight: 1.6, marginTop: 10 }}>
          一份内容，三个版本
        </section>
        <section style={{ fontSize: 13.5, lineHeight: 1.9, marginTop: 12 }}>
          同一篇文章，在微信公众号、微博和网页里可以长得不一样；源码只有一份。
        </section>

        <section style={{
          backgroundColor: SOFT,
          color: INK,
          border: `1px solid ${LINE}`,
          borderRadius: 8,
          padding: '10px 12px',
          marginTop: 16,
        }}>
          <section style={{ fontSize: 9, letterSpacing: 2, color: ACCENT }}>CURRENT EDITION</section>
          <section style={{ fontSize: 15, fontWeight: 700, marginTop: 3 }}>
            {current.config.title}
          </section>
        </section>
      </section>

      <section style={{ padding: '24px 18px 30px' }}>
        <section style={{ fontSize: 15, lineHeight: 2, color: '#3d3d3d' }}>
          这篇文章自己就声明了三个平台版本。在宿主右侧「文章配置 → 平台版本」切换，
          下面的版本目录和顶部的 CURRENT EDITION 会原地变化，不重载页面。
        </section>

        <section style={{ marginTop: 16 }}>
          {PLATFORM_CONFIG.map((entry, index) => (
            <Edition
              key={entry.key}
              index={`0${index + 1}`}
              name={entry.name ?? entry.key}
              desc={entry.detail}
              accent={entry.accent}
              active={entry.key === activeEntry.key}
            />
          ))}
        </section>

        <Heading>为什么不是复制三篇</Heading>
        <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
          公众号、微博和网页的阅读节奏不同：公众号要长文与关注引导，微博要短开头与信息流图片，网页要完整上下文与宽松段落。
          如果每个渠道复制一份源码，结构、组件和交互会各改各的，最后很难对齐。多版本让这些差异只发生在“值”上，
          结构仍然只有一份。
        </section>

        <Heading>怎么声明</Heading>
        <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
          文章用 platforms 声明有哪些版本：每个条目是 {'{ key, name }'}，name 是选择器显示名，
          网络源的静态变体还可以带 html。第一项是默认版，顺序就是切换器的显示顺序。
        </section>
        <CodeBlock>
          {`platforms: [
  { key: 'wechat', name: '微信公众号' },
  { key: 'weibo',  name: '微博' },
  { key: 'web',    name: '网页' },
]`}
        </CodeBlock>
        <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED, marginTop: 12 }}>
          platformConfig 提供每个版本的值，第一条是默认版，也是未命中平台时的回落目标。
          两边的 key 必须对齐；platformConfig 的条目可以有 name，但选择器显示名以 platforms 条目为准。
        </section>
        <CodeBlock>
          {`const PLATFORM_CONFIG: T_PlatformConfig<T_Values> = [
  { key: 'wechat', name: '微信公众号', title: '...', detail: '...', accent: '#a3b899' },
  { key: 'weibo',  name: '微博',     title: '...', detail: '...', accent: '#d8aaa8' },
  { key: 'web',    name: '网页',     title: '...', detail: '...', accent: '#aebbd0' },
]`}
        </CodeBlock>

        <Heading>怎么切换</Heading>
        <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
          切换由宿主的平台选择器发起：选项只来自文章声明的 platforms，宿主不写死平台清单。
          切换只更新当前平台并重渲文章，不重新加载页面。本地 Publisher 文章直接同步 protocol 平台 store；
          网络 iframe 文章通过平台命令下发给源页。切到未声明或未知平台时，回落第一项。
        </section>

        <Heading>三种读取方式</Heading>
        <Api name="useExPubPlatformView(config)" desc="React 组件里读取当前平台：返回 { name, is, config }，平台变化时自动重渲。" />
        <Rule space={0} />
        <Api name="buildExPubVariant({ default, wechat, weibo })" desc="字段级变体：一个值按平台配不同形态，读取 .value 时按当前平台解值。" />
        <Rule space={0} />
        <Api name="resolveExPubPlatformValue(config, key)" desc="显式查表：指定平台取该版本的整组值，常用于预览或对账。" />
        <Rule space={0} />
        <Api name="setExPubPlatform(key)" desc="运行时切换当前平台（宿主调用）；文章侧只订阅，不自己改全局平台。" />

        <Heading>本地与网络</Heading>
        <section style={{
          backgroundColor: WHITE,
          border: `1px solid ${LINE}`,
          borderRadius: 10,
          padding: '14px 14px',
          marginBottom: 10,
        }}>
          <section style={{ width: 24, height: 3, backgroundColor: ACCENT, marginBottom: 9 }} />
          <section style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>本地 Publisher 文章</section>
          <section style={{ fontSize: 13.5, lineHeight: 1.85, color: MUTED }}>
            platforms 写在 ArticleMeta 里，由 expubgo 加载器校验并生成选择器；平台切换直接同步宿主内的 protocol store。
          </section>
        </section>
        <section style={{
          backgroundColor: WHITE,
          border: `1px solid ${LINE}`,
          borderRadius: 10,
          padding: '14px 14px',
        }}>
          <section style={{ width: 24, height: 3, backgroundColor: ACTIVE_ACCENT, marginBottom: 9 }} />
          <section style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>网络 iframe 文章</section>
          <section style={{ fontSize: 13.5, lineHeight: 1.85, color: MUTED }}>
            platforms 写在 manifest 里，形状与本地文章一致；宿主切换时向 iframe 发平台命令，源页重渲，不重载整页。
            静态变体可以在条目里带 html，运行时渲染的源不需要。
          </section>
        </section>

        <Heading>常见坑</Heading>
        <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
          · 字符串数组已经不再接受，platforms 必须是 {'{ key, name, html? }'} 对象数组。
          <br />
          · name 必填；key 非空、不能含空格，default 是保留键，不要拿来当平台名。
          <br />
          · 第一项是默认版，顺序就是选择器顺序；未命中平台回落第一项。
          <br />
          · 不声明 platforms 就是单版本文章，不会出现平台选择器。
          <br />
          · platformConfig 的 key 必须和 platforms 对齐；只有 platforms、没有 platformConfig 是允许的。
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

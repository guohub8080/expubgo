import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import React from 'react'

const articleMeta = {
  title: '封面图支持',
  subtitle: '一张原图，两种裁剪比例',
  stamp: getDayjs('2026-08-19 00:00:00'),
  author: 'guohub8080',
  tag: ['文档', '封面', '微信'],
  category: '默认分类',
}

const BG = '#f4f6f8'
const WHITE = '#ffffff'
const INK = '#1b1f24'
const MUTED = '#66707a'
const LINE = '#dfe4e9'
const CORAL = '#e76f51'
const SOFT = '#eef1f4'

const Rule: React.FC<{ space?: number }> = ({ space = 24 }) => (
  <section style={{ height: 1, backgroundColor: LINE, margin: `${space}px 0` }} />
)

const Heading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <>
    <section style={{ fontSize: 10, letterSpacing: 3, color: CORAL, marginBottom: 6 }}>COVER / SPEC</section>
    <section style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.4, color: INK, marginBottom: 12 }}>{children}</section>
  </>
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

const RatioCard: React.FC<{ title: string; keyName: string; desc: string }> = ({ title, keyName, desc }) => (
  <section style={{
    backgroundColor: WHITE,
    border: `1px solid ${LINE}`,
    borderRadius: 10,
    padding: '14px 14px',
    marginBottom: 10,
  }}>
    <section style={{ width: 26, height: 3, backgroundColor: CORAL, marginBottom: 9 }} />
    <section style={{ fontSize: 17, fontWeight: 700, color: INK, marginBottom: 3 }}>{title}</section>
    <code style={{ fontSize: 12.5, color: CORAL, backgroundColor: '#fdf0ec', padding: '1px 5px', borderRadius: 3 }}>
      {keyName}
    </code>
    <section style={{ fontSize: 13.5, lineHeight: 1.8, color: MUTED, marginTop: 6 }}>{desc}</section>
  </section>
)

const Article = () => (
  <section style={{ backgroundColor: BG, color: INK, borderRadius: 14, overflow: 'hidden' }}>
    {/* 封面框 */}
    <section style={{ backgroundColor: WHITE, padding: '30px 24px 26px' }}>
      <section style={{
        border: '2px dashed #c4ccd4',
        borderRadius: 12,
        backgroundColor: SOFT,
        padding: '30px 16px',
        textAlign: 'center',
      }}>
        <section style={{ fontSize: 10, letterSpacing: 3, color: CORAL }}>COVER FRAME / 2.35 : 1</section>
        <section style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.1, color: INK, marginTop: 8 }}>2.35 : 1</section>
        <section style={{ fontSize: 12, color: MUTED, marginTop: 6 }}>横版封面安全区</section>
      </section>

      <section style={{
        width: 96,
        height: 96,
        margin: '14px auto 0',
        border: '2px dashed #c4ccd4',
        borderRadius: 8,
        backgroundColor: SOFT,
        textAlign: 'center',
        paddingTop: 30,
        boxSizing: 'border-box',
      }}>
        <section style={{ fontSize: 10, letterSpacing: 2, color: CORAL }}>1 : 1</section>
        <section style={{ fontSize: 12, color: MUTED, marginTop: 4 }}>分享方图</section>
      </section>

      <section style={{ fontSize: 10, letterSpacing: 3, color: CORAL, marginTop: 22 }}>ARTICLE COVER / METADATA</section>
      <section style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.15, color: INK, marginTop: 8 }}>封面图支持</section>
      <section style={{ fontSize: 17, lineHeight: 1.6, color: INK, marginTop: 8 }}>一张原图，两种裁剪比例</section>
      <section style={{ fontSize: 13.5, lineHeight: 1.9, color: MUTED, marginTop: 10 }}>
        封面是文章元数据，不写进正文 HTML；宿主（ExPubGo）用它做预览、裁剪和发送插件。
      </section>
    </section>

    <section style={{ padding: '24px 18px 30px' }}>
      <section style={{ fontSize: 15, lineHeight: 2, color: '#3f464d' }}>
        封面只描述两件事：原图地址，以及原图上的两个裁剪框。正文怎么排版与封面无关；
        删除封面也不会改变文章内容。
      </section>

      <Rule />

      <Heading>封面对象的形状</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        cover 是文章级元数据：url 必填，crops 可选。若提供 crops，两个裁剪框要一起给或一起省略；
        只给一个不符合封面契约。每个裁剪框是归一化坐标 [x1, y1, x2, y2]，0–1 相对原图，
        左上角到右下角；两个都不给时按微信官方规则居中裁剪。
      </section>
      <CodeBlock>
        {`cover: {
  url: 'https://mmbiz.qpic.cn/...',
  crops: {
    picCrop_235_1: [0.08, 0, 0.92, 1],
    picCrop_1_1: [0.2, 0, 0.8, 1],
  },
}`}
      </CodeBlock>

      <Rule />

      <Heading>两种比例</Heading>
      <RatioCard
        title="2.35 : 1 横版"
        keyName="picCrop_235_1"
        desc="横版封面卡使用。裁剪框决定原图哪一块进入横版安全区。"
      />
      <RatioCard
        title="1 : 1 方图"
        keyName="picCrop_1_1"
        desc="方图分享卡使用。横版与方图通常一起给或一起省略；只给一个不符合契约。"
      />
      <section style={{ fontSize: 13.5, lineHeight: 1.8, color: MUTED, marginTop: 4 }}>
        crops 整体可以省略；省略后两个比例都按官方规则居中裁剪。
      </section>

      <Rule />

      <Heading>图片地址</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        封面原图必须是微信图床地址（mmbiz.qpic.cn 等）。宿主按微信图床校验 URL；
        外链图和 data:URI 不能直接作为封面写入微信编辑器。封面不会被插件上传，它只负责把原图地址和裁剪框交给编辑器。
      </section>

      <Rule />

      <Heading>发送到插件</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        发送插件时，cover 映射为编辑器封面接口的字段：url → oriImgUrl，两个裁剪键原样透传为
        picCrop_235_1 / picCrop_1_1。没有声明封面就不带封面；有封面但没有裁剪框时，编辑器按官方规则居中裁剪。
      </section>
      <CodeBlock>
        {`Host cover
  { url, crops: { picCrop_235_1, picCrop_1_1 } }

Plugin InjectCover
  { oriImgUrl: url, picCrop_235_1, picCrop_1_1 }`}
      </CodeBlock>

      <Rule />

      <Heading>在宿主里调整</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        操作面板里的封面区可以改原图地址、拖动两个比例的裁剪框，并实时预览。
        调整只属于当前会话；点「发送至插件」时带上最终 URL 与裁剪值。文章没有封面时，封面区为空，发送也不带封面。
      </section>

      <Rule />

      <Heading>从哪里来</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        本地 Publisher 文章把 cover 写在 ArticleMeta；网络文章把 cover 写在 manifest 文章条目里，
        也可以由源页的 meta 上报补进 articleMap。三处形状一致，都是 {'{ url, crops? }'}。
        封面是文章级元数据，不属于正文，也不属于某个平台版本。
      </section>

      <Rule />

      <Heading>边界</Heading>
      <section style={{ fontSize: 14, lineHeight: 1.95, color: MUTED }}>
        · 封面不影响正文渲染，只影响分享卡与发送插件。
        <br />
        · 两个裁剪框一起给或一起省略；只给一个不符合契约。
        <br />
        · 原图必须在微信图床；外链和 data:URI 不作为封面直接写入。
        <br />
        · 没有封面 = 发送时不带封面，不会自动从正文里找图。
      </section>
    </section>
  </section>
)

export default {
  jsx: Article,
  id: '52614CEBEA534303AEA62F8BEEDA3CA1',
  ...articleMeta,
}

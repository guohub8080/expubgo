import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildEmailQrText,
  buildQrPayloadText,
  buildSmsQrText,
  buildVCardQrText,
  buildWifiQrText,
  contentStateFromDecodedText,
  parseBatchQrLines,
  parseQrContent,
} from '../src/dev/apps/QrCode/utils/payload.ts'
import { renderStyledQrSvg } from '../src/dev/apps/QrCode/utils/qrSvgRenderer.ts'
import { buildA4PrintSheetSvg } from '../src/dev/apps/QrCode/utils/a4PrintLayout.ts'
import { BUILTIN_LOGO_GALLERY } from '../src/dev/apps/QrCode/utils/logoLibrary.ts'
import { DEFAULT_QR_CONTENT, DEFAULT_QR_STYLE } from '../src/dev/apps/QrCode/types.ts'

describe('二维码内容编码与结构化解析 (QrCode/utils/payload.ts)', () => {
  it('正确编码与反向解析带特殊字符的 Wi-Fi 字符串', () => {
    const encoded = buildWifiQrText({
      ssid: 'Studio;5G:Lab',
      password: 'p@ss;word\\1',
      encryption: 'WPA',
      isHidden: true,
    })
    assert.equal(encoded, 'WIFI:T:WPA;S:Studio\\;5G\\:Lab;P:p@ss\\;word\\\\1;H:true;;')

    const parsed = parseQrContent(encoded)
    assert.equal(parsed.kind, 'wifi')
    assert.equal(parsed.fields.find((f) => f.label === '网络名称 (SSID)')?.value, 'Studio;5G:Lab')
    assert.equal(parsed.fields.find((f) => f.label === 'Wi-Fi 密码')?.value, 'p@ss;word\\1')
    assert.equal(parsed.fields.find((f) => f.label === '隐藏网络')?.value, '是')

    const back = contentStateFromDecodedText(encoded, DEFAULT_QR_CONTENT)
    assert.equal(back.type, 'wifi')
    assert.equal(back.wifi.ssid, 'Studio;5G:Lab')
    assert.equal(back.wifi.password, 'p@ss;word\\1')
    assert.equal(back.wifi.isHidden, true)
  })

  it('正确生成与解析 vCard 电子名片、邮件与电话短信', () => {
    const vcard = buildVCardQrText({
      fullName: '郭工',
      org: 'ExPub Studio',
      title: '工程师',
      phone: '13800138000',
      email: 'hi@example.com',
      url: 'https://expubgo.pages.dev',
      address: '上海市徐汇区',
    })
    assert.ok(vcard.startsWith('BEGIN:VCARD'))
    assert.ok(vcard.includes('FN:郭工'))
    const parsedCard = parseQrContent(vcard)
    assert.equal(parsedCard.kind, 'vcard')
    assert.equal(parsedCard.summary, '名片：郭工')

    const mail = buildEmailQrText({ to: 'a@b.com', subject: '测试', body: '你好' })
    assert.ok(mail.startsWith('mailto:a@b.com?'))
    assert.equal(parseQrContent(mail).kind, 'email')

    const tel = buildSmsQrText({ phone: '13800138000', message: '' })
    assert.equal(tel, 'tel:13800138000')
    assert.equal(parseQrContent(tel).kind, 'phone')

    const sms = buildSmsQrText({ phone: '13800138000', message: '验证码' })
    assert.equal(sms, 'SMSTO:13800138000:验证码')
    assert.equal(parseQrContent(sms).kind, 'sms')
  })

  it('buildQrPayloadText 与多行批量解析保持一致', () => {
    const urlText = buildQrPayloadText({ ...DEFAULT_QR_CONTENT, type: 'text', text: '  https://expubgo.pages.dev/  ' })
    const parsed = parseQrContent(urlText)
    assert.equal(parsed.kind, 'url')
    assert.equal(parsed.actionUrl, 'https://expubgo.pages.dev/')

    const lines = parseBatchQrLines('  a \n\n b \r\n  c  ')
    assert.deepEqual(lines, ['a', 'b', 'c'])
    assert.equal(
      buildQrPayloadText({ ...DEFAULT_QR_CONTENT, type: 'batch', batchLines: '\nfoo\nbar' }),
      'foo',
    )
  })
})

describe('草料风二维码矢量矩阵渲染器与 A4 拼版 (qrSvgRenderer / a4PrintLayout)', () => {
  it('全部 12 种码点与 10 种码眼组合均可产出合法矢量 SVG，支持径向渐变与内置 Logo 图库', () => {
    const dots = [
      'square',
      'rounded',
      'liquid',
      'dots',
      'small-dots',
      'small-square',
      'h-bars',
      'v-bars',
      'tiles',
      'diamond',
      'star',
      'grid',
    ]
    const eyes = [
      'square',
      'rounded',
      'circle',
      'thin-circle',
      'leaf',
      'single-corner',
      'bubble',
      'diamond',
      'star',
      'dot-matrix',
    ]
    for (const dotStyle of dots) {
      const out = renderStyledQrSvg({
        text: 'https://expubgo.pages.dev/qr-code',
        style: {
          ...DEFAULT_QR_STYLE,
          dotStyle,
          eyeStyle: eyes[dots.indexOf(dotStyle) % eyes.length],
          fgMode: 'gradient',
          gradientDirection: 'radial',
          logoType: 'wechat',
        },
      })
      assert.ok(out.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'))
      assert.ok(out.svg.includes('<radialGradient id="qr-fg-grad-'))
      assert.ok(out.svg.includes('gradientUnits="userSpaceOnUse"'))
      assert.ok(out.moduleCount >= 21)
    }

    for (const eyeStyle of eyes) {
      const out = renderStyledQrSvg({
        text: 'https://expubgo.pages.dev/',
        style: { ...DEFAULT_QR_STYLE, eyeStyle },
      })
      assert.ok(out.svg.endsWith('</svg>'))
    }

    for (const logo of BUILTIN_LOGO_GALLERY) {
      const out = renderStyledQrSvg({
        text: 'https://expubgo.pages.dev/',
        style: { ...DEFAULT_QR_STYLE, logoType: logo.value, logoShape: 'circle' },
      })
      assert.ok(out.svg.includes(logo.bg))
    }
  })

  it('支持前景图蒙版、背景图、手动锁定码版本与超容优雅回落', () => {
    const fgImgOut = renderStyledQrSvg({
      text: 'ExPubGo',
      style: {
        ...DEFAULT_QR_STYLE,
        fgMode: 'image',
        fgImageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        bgImageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        bgImageOpacity: 0.25,
      },
    })
    assert.ok(fgImgOut.svg.includes('<mask id="qr-fg-img-mask-'))
    assert.ok(fgImgOut.svg.includes('clip-path="url(#qr-bg-img-clip-'))

    // 手动锁定 V5（37×37）
    const locked = renderStyledQrSvg({
      text: 'ExPubGo',
      style: { ...DEFAULT_QR_STYLE, qrVersion: 5 },
    })
    assert.equal(locked.version, 5)
    assert.equal(locked.moduleCount, 37)
    assert.equal(locked.isVersionFallback, false)

    // 长文本强制锁 V1 应优雅回落而不是抛错
    const fallback = renderStyledQrSvg({
      text: 'https://expubgo.pages.dev/articles/long-slug-exceeding-version-1-capacity-1234567890',
      style: { ...DEFAULT_QR_STYLE, qrVersion: 1 },
    })
    assert.equal(fallback.isVersionFallback, true)
    assert.ok(fallback.version > 1)
  })

  it('全部 8 款标签外框模板与 A4 拼版 SVG 均合法无 id 冲突', () => {
    const frames = [
      'none',
      'scan-box',
      'bottom-label',
      'card',
      'top-bottom',
      'horizontal-info',
      'wechat-banner',
      'poster',
    ]
    for (const frameStyle of frames) {
      const out = renderStyledQrSvg({
        text: 'https://expubgo.pages.dev/',
        style: {
          ...DEFAULT_QR_STYLE,
          frameStyle,
          frameTitle: '微信扫一扫',
          frameSubtitle: '长按识别',
          frameExtraLines: '编号：EP-01\n状态：正常',
        },
      })
      assert.ok(out.svg.startsWith('<svg '))
      if (frameStyle === 'horizontal-info' || frameStyle === 'wechat-banner') {
        assert.ok(out.width > out.height, `${frameStyle} 应为横版画布`)
      }
    }

    const a4 = buildA4PrintSheetSvg({
      entries: [
        { text: 'https://expubgo.pages.dev/1', caption: '码 1' },
        { text: 'https://expubgo.pages.dev/2', caption: '码 2' },
      ],
      style: {
        ...DEFAULT_QR_STYLE,
        fgMode: 'gradient',
        gradientDirection: 'diagonal',
      },
      config: {
        cols: 2,
        rows: 3,
        isShowCutLines: true,
        isShowCaption: true,
        pageTitle: '测试 A4 拼版',
      },
    })
    assert.equal(a4.cellCount, 2)
    assert.ok(a4.svg.includes('a4-c0-qr-fg-grad'))
    assert.ok(a4.svg.includes('a4-c1-qr-fg-grad'))
    assert.ok(a4.svg.includes('测试 A4 拼版'))
  })
})

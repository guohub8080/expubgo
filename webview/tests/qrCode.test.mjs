import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildEmailQrText,
  buildQrPayloadText,
  buildSmsQrText,
  buildVCardQrText,
  buildWifiQrText,
  contentStateFromDecodedText,
  parseQrContent,
} from '../src/dev/apps/QrCode/utils/payload.ts'
import { renderStyledQrSvg } from '../src/dev/apps/QrCode/utils/qrSvgRenderer.ts'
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

  it('buildQrPayloadText 与网址识别保持一致', () => {
    const urlText = buildQrPayloadText({ ...DEFAULT_QR_CONTENT, type: 'url', url: 'https://expubgo.pages.dev/' })
    const parsed = parseQrContent(urlText)
    assert.equal(parsed.kind, 'url')
    assert.equal(parsed.actionUrl, 'https://expubgo.pages.dev/')
  })
})

describe('草料风二维码矢量矩阵渲染器 (QrCode/utils/qrSvgRenderer.ts)', () => {
  it('全部码点与码眼组合均可产出合法矢量 SVG，且支持渐变、外框与 Logo', () => {
    for (const dotStyle of ['square', 'rounded', 'dots', 'liquid', 'diamond']) {
      for (const eyeStyle of ['square', 'rounded', 'circle', 'leaf']) {
        const out = renderStyledQrSvg({
          text: 'https://expubgo.pages.dev/qr-code',
          style: {
            ...DEFAULT_QR_STYLE,
            dotStyle,
            eyeStyle,
            gradientDirection: 'diagonal',
            frameStyle: 'top-bottom',
            frameTitle: 'ExPubGo',
            frameSubtitle: '微信扫一扫',
            logoType: 'wechat',
          },
        })
        assert.ok(out.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'))
        assert.ok(out.svg.endsWith('</svg>'))
        assert.ok(out.svg.includes('<linearGradient id="qr-fg-grad"'))
        assert.ok(out.svg.includes('微信扫一扫'))
        assert.ok(out.moduleCount >= 21)
        assert.ok(out.width > 400 && out.height > 400)
      }
    }
  })
})

import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { createViteTestRuntime } from './helpers/viteTestRuntime.mjs'

let runtime = null
let colorMod = null

before(async () => {
  runtime = await createViteTestRuntime()
  colorMod = await runtime.load('/src/dev/apps/Color/utils/color.ts')
})

after(async () => {
  if (isNotNil(runtime)) {
    await runtime.close()
    runtime = null
  }
})

function assertRgbaClose(actual, expected, tolerance = 1) {
  assert.ok(isNotNil(actual), 'RGBA 不应为空')
  assert.ok(Math.abs(actual.r - expected.r) <= tolerance, `r=${actual.r} 偏离期望 ${expected.r}`)
  assert.ok(Math.abs(actual.g - expected.g) <= tolerance, `g=${actual.g} 偏离期望 ${expected.g}`)
  assert.ok(Math.abs(actual.b - expected.b) <= tolerance, `b=${actual.b} 偏离期望 ${expected.b}`)
  assert.ok(Math.abs(actual.a - expected.a) <= tolerance, `a=${actual.a} 偏离期望 ${expected.a}`)
}

describe('Color 工具纯函数单测 (color.ts)', () => {
  it('parseHexColor 支持 3/4/6/8 位十六进制并拒绝非法输入', () => {
    assert.deepEqual(colorMod.parseHexColor('#f0a'), { r: 255, g: 0, b: 170, a: 255 })
    assert.deepEqual(colorMod.parseHexColor('0f8c'), { r: 0, g: 255, b: 136, a: 204 })
    assert.deepEqual(colorMod.parseHexColor('  #1A2b3C  '), { r: 26, g: 43, b: 60, a: 255 })
    assert.deepEqual(colorMod.parseHexColor('#11223380'), { r: 17, g: 34, b: 51, a: 128 })

    for (const invalid of ['', '#', '#12', '#12345', '#1234567', '#123456789', '#zzzzzz']) {
      assert.equal(isNil(colorMod.parseHexColor(invalid)), true, `非法值 ${invalid} 应返回 null`)
    }
  })

  it('toHex 与 rgbaToCss 输出补零格式与透明度精度正确', () => {
    const sample = { r: 5, g: 15, b: 255, a: 128 }
    assert.equal(colorMod.toHex(sample, true), '#050fff80')
    assert.equal(colorMod.toHex(sample, false), '#050fff')
    assert.equal(colorMod.rgbaToCss(sample), 'rgba(5, 15, 255, 0.5)')
  })

  it('rgbaToHsla / hslaToRgba 在六个色相扇区与灰阶上可逆', () => {
    const cases = [
      { r: 255, g: 0, b: 0, a: 255 },
      { r: 255, g: 255, b: 0, a: 255 },
      { r: 0, g: 255, b: 0, a: 255 },
      { r: 0, g: 255, b: 255, a: 255 },
      { r: 0, g: 0, b: 255, a: 255 },
      { r: 255, g: 0, b: 255, a: 255 },
      { r: 128, g: 128, b: 128, a: 128 },
      { r: 42, g: 138, b: 210, a: 204 },
    ]
    for (const rgba of cases) {
      const hsla = colorMod.rgbaToHsla(rgba)
      const back = colorMod.hslaToRgba(hsla)
      assertRgbaClose(back, rgba, 2)
    }

    // 越界参数夹紧
    assert.deepEqual(colorMod.hslaToRgba({ h: 120, s: 150, l: -20, a: 2 }), { r: 0, g: 0, b: 0, a: 255 })
  })

  it('OKLCH 与 LAB 转换往返准确，且 formatOklch 正确处理无彩色色相与透明度', () => {
    const vivid = { r: 59, g: 130, b: 246, a: 255 }
    const ok = colorMod.rgbaToOklch(vivid)
    assertRgbaClose(colorMod.oklchToRgba(ok), vivid, 1)

    const lab = colorMod.rgbaToLab(vivid)
    assertRgbaClose(colorMod.labToRgba(lab), vivid, 1)
    assert.match(colorMod.formatLab(lab), /^lab\(/)

    // 无彩色（白色）的 OKLCH hue 可能为 NaN/缺失，格式化必须落回 0 且不出现 NaN
    const grayOk = colorMod.rgbaToOklch({ r: 255, g: 255, b: 255, a: 255 })
    const formattedOpaque = colorMod.formatOklch(grayOk)
    assert.equal(formattedOpaque.includes('NaN'), false)
    assert.equal(formattedOpaque.includes('/'), false)

    const formattedAlpha = colorMod.formatOklch({ mode: 'oklch', l: 0.65, c: 0.12, h: Number.NaN, alpha: 0.5 })
    assert.equal(formattedAlpha, 'oklch(0.65 0.12 0 / 0.5)')
  })

  it('detectAndParseColor 准确识别 HEX/RGB/中文逗号/百分比/HSL/OKLCH/LAB，并拦截误判', () => {
    const hexRes = colorMod.detectAndParseColor('#336699')
    assert.equal(hexRes.kind, 'hex')
    assert.deepEqual(hexRes.rgba, { r: 51, g: 102, b: 153, a: 255 })

    const hexaRes = colorMod.detectAndParseColor('33669980')
    assert.equal(hexaRes.kind, 'rgba')
    assert.deepEqual(hexaRes.rgba, { r: 51, g: 102, b: 153, a: 128 })

    // 中文逗号 + 无括号 + 百分比 + 越界 alpha 夹紧到 [0, 1]
    const cnRgb = colorMod.detectAndParseColor('255，128，0')
    assert.equal(cnRgb.kind, 'rgb')
    assert.deepEqual(cnRgb.rgba, { r: 255, g: 128, b: 0, a: 255 })

    const pctRgba = colorMod.detectAndParseColor('rgba(100%, 50%, 0%, 50%)')
    assert.equal(pctRgba.kind, 'rgba')
    assert.deepEqual(pctRgba.rgba, { r: 255, g: 128, b: 0, a: 128 })

    const clampedAlpha = colorMod.detectAndParseColor('rgba(10, 20, 30, 5)')
    assert.equal(clampedAlpha.kind, 'rgb')
    assert.deepEqual(clampedAlpha.rgba, { r: 10, g: 20, b: 30, a: 255 })

    // 回归防线：带单位 deg 的写法不得被 parseRgbLike 误判成 RGB
    const degLike = colorMod.detectAndParseColor('120deg, 50%, 50%')
    assert.equal(degLike.kind, 'unknown')
    assert.equal(isNil(degLike.rgba), true)

    // HSL / OKLCH / LAB / CSS 命名色
    const hslRes = colorMod.detectAndParseColor('hsl(120, 100%, 50%)')
    assert.equal(hslRes.kind, 'hsla')
    assertRgbaClose(hslRes.rgba, { r: 0, g: 255, b: 0, a: 255 }, 1)

    const okRes = colorMod.detectAndParseColor('oklch(0.6279 0.2577 29.23)')
    assert.equal(okRes.kind, 'oklch')
    assertRgbaClose(okRes.rgba, { r: 255, g: 0, b: 0, a: 255 }, 2)

    const labRes = colorMod.detectAndParseColor('lab(54.29 80.81 69.89)')
    assert.equal(labRes.kind, 'lab')
    assertRgbaClose(labRes.rgba, { r: 255, g: 0, b: 0, a: 255 }, 2)

    const cssNamed = colorMod.detectAndParseColor('rebeccapurple')
    assert.equal(cssNamed.kind, 'css')
    assert.deepEqual(cssNamed.rgba, { r: 102, g: 51, b: 153, a: 255 })

    const empty = colorMod.detectAndParseColor('   ')
    assert.equal(empty.kind, 'unknown')
    assert.equal(isNil(empty.rgba), true)
  })
})

import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { createViteTestRuntime } from './helpers/viteTestRuntime.mjs'

const SAMPLE_ACCOUNT = {
  id: 'acc_test_1',
  name: '测试公众号',
  appId: 'wx_test_appid',
  appSecret: 'wx_test_secret',
}

let runtime = null
let errorsMod = null
let clientMod = null
let draftsMod = null

before(async () => {
  runtime = await createViteTestRuntime({ isDesktop: true, isMockDesktop: true })
  errorsMod = await runtime.load('/src/dev/wechatApi/errors.ts')
  clientMod = await runtime.load('/src/dev/wechatApi/client.ts')
  draftsMod = await runtime.load('/src/dev/wechatApi/drafts.ts')
})

beforeEach(() => {
  runtime.desktopStub.reset()
  clientMod.invalidateAccessToken()
})

after(async () => {
  if (isNotNil(runtime)) {
    await runtime.close()
    runtime = null
  }
})

describe('微信接口错误解析 (wechatApi/errors.ts)', () => {
  it('提取 40164 报错中的 IPv4 与 IPv6，且兜底不重复收录 ::ffff: 里的 IPv4', () => {
    const standard = errorsMod.extractIpsFromWechatError(
      'invalid ip 114.242.1.2 ipv6 ::ffff:114.242.1.2, not in whitelist rid: 67890',
    )
    assert.deepEqual(standard, ['114.242.1.2', '::ffff:114.242.1.2'])

    const mappedOnly = errorsMod.extractIpsFromWechatError('blocked from ::ffff:10.0.0.8 and 192.168.1.9')
    assert.deepEqual(mappedOnly, ['::ffff:10.0.0.8', '192.168.1.9'])
  })

  it('parseWechatApiError 映射已知错误码并对未知码给出兜底提示', () => {
    const known = errorsMod.parseWechatApiError({ code: 40125, message: 'invalid appsecret' })
    assert.equal(known.code, 40125)
    assert.match(known.hint, /AppSecret/)

    const unknown = errorsMod.parseWechatApiError({ code: 99999, message: 'something unexpected' })
    assert.equal(unknown.hint, '微信接口返回错误码 99999')
    assert.deepEqual(unknown.ips, [])
  })
})

describe('微信接口调用通道与凭据缓存 (wechatApi/client.ts)', () => {
  it('非桌面通道（返回 null）、网络异常、非法 JSON 均收成结构化错误', async () => {
    runtime.desktopStub.setTextHandler(async () => null)
    const nonDesktop = await clientMod.getAccessToken(SAMPLE_ACCOUNT)
    assert.ok('error' in nonDesktop)
    assert.match(nonDesktop.error.hint, /桌面版/)

    runtime.desktopStub.setTextHandler(async () => {
      throw new Error('ECONNREFUSED')
    })
    const networkErr = await clientMod.getAccessToken(SAMPLE_ACCOUNT)
    assert.ok('error' in networkErr)
    assert.equal(networkErr.error.raw, 'ECONNREFUSED')

    runtime.desktopStub.setTextHandler(async () => '<html>502 Bad Gateway</html>')
    const badJson = await clientMod.getAccessToken(SAMPLE_ACCOUNT)
    assert.ok('error' in badJson)
    assert.match(badJson.error.hint, /无法解析/)
  })

  it('同账号并发 getAccessToken 复用单次在途请求，并在有效期内命中缓存', async () => {
    let tokenFetchCount = 0
    runtime.desktopStub.setTextHandler(async () => {
      tokenFetchCount += 1
      await new Promise((resolve) => setTimeout(resolve, 15))
      return JSON.stringify({ access_token: 'tok_concurrent', expires_in: 7200 })
    })

    const results = await Promise.all([
      clientMod.getAccessToken(SAMPLE_ACCOUNT),
      clientMod.getAccessToken(SAMPLE_ACCOUNT),
      clientMod.getAccessToken(SAMPLE_ACCOUNT),
    ])
    for (const item of results) {
      assert.deepEqual(item, { value: 'tok_concurrent' })
    }
    assert.equal(tokenFetchCount, 1)

    const cached = await clientMod.getAccessToken(SAMPLE_ACCOUNT)
    assert.deepEqual(cached, { value: 'tok_concurrent' })
    assert.equal(tokenFetchCount, 1)
  })

  it('调用中途遇到 40001/42001 凭据失效时作废缓存、换新凭据并重试一次恢复', async () => {
    let tokenSeq = 0
    let apiAttempt = 0
    runtime.desktopStub.setTextHandler(async (url) => {
      if (url.includes('/cgi-bin/stable_token')) {
        tokenSeq += 1
        return JSON.stringify({ access_token: `tok_v${tokenSeq}`, expires_in: 7200 })
      }
      apiAttempt += 1
      if (apiAttempt === 1) {
        assert.match(url, /access_token=tok_v1/)
        return JSON.stringify({ errcode: 40001, errmsg: 'invalid credential' })
      }
      assert.match(url, /access_token=tok_v2/)
      return JSON.stringify({ total_count: 12 })
    })

    // 先预热缓存，确保第一次调用命中未过期的旧缓存
    const warm = await clientMod.getAccessToken(SAMPLE_ACCOUNT)
    assert.deepEqual(warm, { value: 'tok_v1' })

    const res = await draftsMod.fetchDraftCount({ account: SAMPLE_ACCOUNT })
    assert.deepEqual(res, { value: 12 })
    assert.equal(tokenSeq, 2, '凭据失效后必须作废旧缓存并重新申请新凭据')
    assert.equal(apiAttempt, 2)
  })

  it('按 path 是否已带查询串拼接 access_token，且 deleteDraft 将 40007 视为已删除成功', async () => {
    runtime.desktopStub.setTextHandler(async (url) => {
      if (url.includes('/cgi-bin/stable_token')) {
        return JSON.stringify({ access_token: 'tok_ok', expires_in: 7200 })
      }
      if (url.includes('/cgi-bin/draft/delete')) {
        return JSON.stringify({ errcode: 40007, errmsg: 'invalid media_id' })
      }
      return JSON.stringify({ ok: 1 })
    })

    await clientMod.callWechatApi({
      account: SAMPLE_ACCOUNT,
      path: '/cgi-bin/material/add_material?type=image',
      body: {},
      method: 'GET',
      normalize: () => true,
    })
    const queryCall = runtime.desktopStub.textCalls.find((call) => call.url.includes('add_material'))
    assert.ok(isNotNil(queryCall))
    assert.equal(queryCall.init.method, 'GET')
    assert.match(queryCall.url, /\?type=image&access_token=tok_ok$/)

    const delRes = await draftsMod.deleteDraft({ account: SAMPLE_ACCOUNT, mediaId: 'gone_id' })
    assert.deepEqual(delRes, { value: true })
  })
})

describe('草稿箱协议归一化与写入载荷构造 (wechatApi/drafts.ts)', () => {
  it('fetchDraftList 归一化蛇形字段并丢弃缺 media_id 的脏条目', async () => {
    runtime.desktopStub.setTextHandler(async (url) => {
      if (url.includes('/cgi-bin/stable_token')) {
        return JSON.stringify({ access_token: 'tok_draft', expires_in: 7200 })
      }
      return JSON.stringify({
        total_count: 5,
        item: [
          { media_id: '', update_time: 100, content: { news_item: [] } },
          {
            media_id: 'draft_01',
            update_time: 1700000000,
            content: {
              news_item: [
                {
                  title: '头条标题',
                  author: '方块郭',
                  digest: '摘要',
                  thumb_media_id: 'thumb_1',
                  thumb_url: 'https://mmbiz.qpic.cn/demo',
                  show_cover_pic: 1,
                  need_open_comment: 1,
                  only_fans_can_comment: 0,
                  url: 'https://mp.weixin.qq.com/temp',
                  cover_info: {
                    crop_percent_list: [
                      { ratio: '2.35_1', x1: '0', y1: '0.1', x2: '1', y2: '0.9' },
                    ],
                  },
                },
              ],
            },
          },
        ],
      })
    })

    const res = await draftsMod.fetchDraftList({ account: SAMPLE_ACCOUNT, offset: 0 })
    assert.ok('value' in res)
    assert.equal(res.value.totalCount, 5)
    assert.equal(res.value.itemCount, 1)
    assert.equal(res.value.items[0].mediaId, 'draft_01')
    const head = res.value.items[0].articles[0]
    assert.equal(head.articleType, 'news')
    assert.equal(head.isShowCoverPic, true)
    assert.equal(head.needOpenComment, true)
    assert.equal(head.onlyFansCanComment, false)
    assert.equal(head.crops.length, 1)
    assert.equal(head.crops[0].ratio, '2.35_1')
  })

  it('toDraftArticlePayload 剥离只读字段、保留未编辑扩展字段，并在换封面无裁剪时清掉旧坐标', () => {
    const baseArticle = {
      articleType: 'news',
      title: '旧标题',
      author: '旧作者',
      digest: '旧摘要',
      content: '<p>old</p>',
      contentSourceUrl: '',
      thumbMediaId: 'old_thumb',
      thumbUrl: 'https://mmbiz.qpic.cn/readonly',
      isShowCoverPic: true,
      needOpenComment: false,
      onlyFansCanComment: false,
      tempUrl: 'https://mp.weixin.qq.com/readonly',
      imageMediaIds: [],
      crops: [{ ratio: '2.35_1', x1: '0', y1: '0', x2: '1', y2: '1' }],
      raw: {
        article_type: 'news',
        title: '旧标题',
        thumb_media_id: 'old_thumb',
        thumb_url: 'https://mmbiz.qpic.cn/readonly',
        show_cover_pic: 1,
        url: 'https://mp.weixin.qq.com/readonly',
        cover_info: { crop_percent_list: [{ ratio: '2.35_1', x1: '0', y1: '0', x2: '1', y2: '1' }] },
        product_info: { footer_product_info: { product_key: 'keep_me' } },
      },
    }

    const switchedNoCrop = draftsMod.toDraftArticlePayload({
      article: baseArticle,
      fields: { title: '新标题', needOpenComment: true, onlyFansCanComment: false },
      content: '<section>new</section>',
      cover: { thumbMediaId: 'new_thumb', crops: [] },
    })

    assert.equal(switchedNoCrop.title, '新标题')
    assert.equal(switchedNoCrop.content, '<section>new</section>')
    assert.equal(switchedNoCrop.need_open_comment, 1)
    assert.equal(switchedNoCrop.only_fans_can_comment, 0)
    assert.equal(switchedNoCrop.thumb_media_id, 'new_thumb')
    assert.deepEqual(switchedNoCrop.product_info, { footer_product_info: { product_key: 'keep_me' } })
    assert.equal(isNil(switchedNoCrop.cover_info), true, '新封面未传裁剪时必须清掉旧封面的 cover_info')
    assert.equal(isNil(switchedNoCrop.thumb_url), true, '只读字段 thumb_url 不应回传')
    assert.equal(isNil(switchedNoCrop.show_cover_pic), true, '只读字段 show_cover_pic 不应回传')
    assert.equal(isNil(switchedNoCrop.url), true, '只读字段 url 不应回传')

    const withCrops = draftsMod.toDraftArticlePayload({
      article: baseArticle,
      cover: {
        thumbMediaId: 'new_thumb_2',
        crops: [
          { ratio: '2.35_1', x1: '0', y1: '0.1', x2: '1', y2: '0.8' },
          { ratio: '1_1', x1: '0.2', y1: '0', x2: '0.8', y2: '1' },
        ],
      },
    })
    assert.deepEqual(withCrops.cover_info, {
      crop_percent_list: [
        { ratio: '2.35_1', x1: '0', y1: '0.1', x2: '1', y2: '0.8' },
        { ratio: '1_1', x1: '0.2', y1: '0', x2: '0.8', y2: '1' },
      ],
    })
  })
})

describe('桌面接缝降级行为 (desktop/index.ts)', () => {
  it('纯 Web 构建（__DESKTOP__=false）下全部桌面能力安全返回 null', async () => {
    const webRuntime = await createViteTestRuntime({ isDesktop: false, isMockDesktop: false })
    try {
      const desktopMod = await webRuntime.load('/src/dev/desktop/index.ts')
      assert.equal(desktopMod.IS_DESKTOP, false)
      assert.equal(desktopMod.isDesktopRuntime(), false)
      assert.equal(isNil(await desktopMod.loadDesktopRuntime()), true)
      assert.equal(isNil(await desktopMod.fetchHttpTextDesktop('https://api.weixin.qq.com/')), true)
      assert.equal(isNil(await desktopMod.saveFileDesktop({ fileName: 'a.png', data: new Uint8Array([1]) })), true)
      assert.equal(isNil(await desktopMod.copyImageDesktop({ data: new Uint8Array([1]) })), true)
      assert.doesNotThrow(() => desktopMod.minimizeWindowDesktop())
      assert.doesNotThrow(() => desktopMod.toggleMaximizeWindowDesktop())
      assert.doesNotThrow(() => desktopMod.closeWindowDesktop())
    } finally {
      await webRuntime.close()
    }
  })

  it('桌面构建但在普通浏览器中打开（无 __TAURI_INTERNALS__）时同样安全降级返回 null', async () => {
    const prevWindow = globalThis.window
    globalThis.window = {}
    const desktopDevRuntime = await createViteTestRuntime({ isDesktop: true, isMockDesktop: false })
    try {
      const desktopMod = await desktopDevRuntime.load('/src/dev/desktop/index.ts')
      assert.equal(desktopMod.IS_DESKTOP, true)
      assert.equal(desktopMod.isDesktopRuntime(), false)
      assert.equal(isNil(await desktopMod.fetchHttpTextDesktop('https://api.weixin.qq.com/')), true)
      assert.equal(isNil(await desktopMod.saveFileDesktop({ fileName: 'a.png', data: new Uint8Array([1]) })), true)
      assert.equal(isNil(await desktopMod.copyImageDesktop({ data: new Uint8Array([1]) })), true)
      assert.doesNotThrow(() => desktopMod.minimizeWindowDesktop())
      assert.doesNotThrow(() => desktopMod.toggleMaximizeWindowDesktop())
      assert.doesNotThrow(() => desktopMod.closeWindowDesktop())
    } finally {
      await desktopDevRuntime.close()
      if (isNil(prevWindow)) {
        delete globalThis.window
      } else {
        globalThis.window = prevWindow
      }
    }
  })
})

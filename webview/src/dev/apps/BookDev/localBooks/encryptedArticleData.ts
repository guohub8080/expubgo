/**
 * ExPubBook开发（BookDev）内置本地单篇独立加密与限时自动上锁样书（VOL. 08）真实 EPBK v1 密文数据。
 * scope: "article" + keyGroups（32B 长盐 / 800k PBKDF2 / policy-*.enc AAD 绑定：alpha2026 20s，beta2026 12s 隐身）。
 */
import type { ExPubBookManifest, ExPubBookSearchIndex, ExPubBookStaticArticle } from '@guohub8080/expub-suitekit/book'

export const ARTICLE_CIPHER_BASE_URL = "https://local.expub-book.invalid/local-article-cipher/"

export const ARTICLE_CIPHER_MANIFEST: ExPubBookManifest = {
  "protocol": "expub-book",
  "protocolVersion": 1,
  "slug": "local-article-cipher",
  "title": "零散密笺：单篇独立加密样书",
  "description": "同一公开章内混排公开篇、仅正文加密篇（alpha2026，20s 自动上锁）与连标题隐身篇（beta2026，12s 自动上锁）。",
  "author": "ExPub Security",
  "updatedAt": "2026-12-18",
  "searchIndex": "search.json",
  "searchHash": "79292496643b",
  "encryption": {
    "version": 1,
    "alg": "AES-256-GCM",
    "kdf": "PBKDF2-SHA256",
    "iterations": 800000,
    "scope": "article",
    "keySlots": [],
    "keyGroups": {
      "alpha": {
        "id": "alpha",
        "hint": "单篇独立口令测试：alpha2026（20 秒后自动重锁）",
        "encryptedSearchIndex": "search-alpha.enc",
        "encryptedSearchHash": "b6dd124aba3d",
        "encryptedPolicy": "policy-alpha.enc",
        "encryptedPolicyHash": "62aefcbd6798dbed3e8faa5b41e6e255e5a714a235c753a5e68323061f85f7a3",
        "keySlots": [
          {
            "id": "default",
            "salt": "hOVBFoDr3YZZDMcfwPuvCIjtKQnII1iWpp70JHBXP4c=",
            "iv": "C/c/iFLJ1g00XP15",
            "wrappedKey": "WDxmpfrRfskYUKSnLWiCJfPSOHEydmRDdx6ouuLt8ZYeeQSDB3PWQ2Z/gsCXWVdn"
          }
        ]
      },
      "beta": {
        "id": "beta",
        "hint": "隐身篇独立口令测试：beta2026（12 秒后自动重锁并隐身）",
        "encryptedCatalog": "catalog-beta.enc",
        "encryptedCatalogHash": "f4989951263e",
        "encryptedSearchIndex": "search-beta.enc",
        "encryptedSearchHash": "fb1c8549ae24",
        "encryptedPolicy": "policy-beta.enc",
        "encryptedPolicyHash": "e9ecee8edf1910842ea632f39bce273a01625950129f6ba8b41c1c2bed66ddd4",
        "keySlots": [
          {
            "id": "default",
            "salt": "8NwImnS/l3MP6XCHtXpaMPE+yXt3YgdI7LgsiYvcIAM=",
            "iv": "VTbKyzR9+AWuYU7e",
            "wrappedKey": "BqBY5chgQ60ZGiflyxXmGFfwyEmcPCfl12L6uw1uF3bLGPUtnatIGjz5YCmY4ubp"
          }
        ]
      }
    }
  },
  "chapters": [
    {
      "slug": "mixed-notes",
      "title": "加密实验卷",
      "order": 1,
      "articles": [
        {
          "slug": "overview",
          "title": "单篇独立加密与限时自动上锁说明",
          "description": "演示 ExPubBook v0.3.8 单篇独立密钥域、按秒自动重新上锁与本地防篡改强化。",
          "order": 1,
          "mode": "static",
          "entry": "articles/mixed-notes/overview.json",
          "isMdxTypography": true,
          "isSelfTitled": true,
          "hash": "4c1c3e42d1f9"
        },
        {
          "slug": "alpha-memo",
          "title": "核心参数备忘（仅锁正文）",
          "description": "侧栏保留明文标题与锁图标，正文使用独立密钥域 alpha 加密，20 秒后自动重新上锁。",
          "order": 2,
          "mode": "static",
          "entry": "articles/mixed-notes/alpha-memo.json.enc",
          "isMdxTypography": true,
          "isSelfTitled": true,
          "hash": "c4a88f461ccd",
          "isEncrypted": true,
          "encryptionKey": "alpha"
        }
      ]
    }
  ]
}

export const ARTICLE_CIPHER_JSON_FILES: Readonly<Record<string, ExPubBookManifest | ExPubBookStaticArticle | ExPubBookSearchIndex>> = {
  "manifest.json": ARTICLE_CIPHER_MANIFEST,
  "articles/mixed-notes/overview.json": {
  "protocol": "expub-book",
  "protocolVersion": 1,
  "slug": "overview",
  "title": "单篇独立加密与限时自动上锁说明",
  "description": "演示 ExPubBook v0.3.8 单篇独立密钥域、按秒自动重新上锁与本地防篡改强化。",
  "html": "<h1>单篇独立加密与限时自动上锁说明</h1>\n<p>本样书演示 <strong>ExPubBook v0.3.8 文章级独立密钥域（<code>keyGroups</code>）+ 作者可配按秒自动上锁（<code>unlockTtlSeconds</code>）+ 本地防逆向强化</strong>：</p>\n<ol>\n<li><strong>本篇（公开明文）</strong>：纯文本 <code>.json</code> 与 <code>search.json</code> 直出，零口令秒开。</li>\n<li><strong>第二篇《核心参数备忘（仅锁正文）》</strong>：独立密钥域 <code>alpha</code>（口令 <strong><code>alpha2026</code></strong>），作者设定 <strong><code>unlockTtlSeconds: 20</code>（20 秒自动重锁）</strong>，侧栏会实时显示倒计时并在到期后自动上锁清空缓存。</li>\n<li><strong>第三篇（连标题隐身篇）</strong>：独立密钥域 <code>beta</code>（点击侧栏「口令解锁」输入 <strong><code>beta2026</code></strong>），作者设定 <strong><code>isEncryptToc: true</code> + <code>unlockTtlSeconds: 12</code>（12 秒自动重锁）+ <code>isAllowRemember: false</code></strong>，到期后不仅立刻清除解密内容，还会自动从侧栏与搜索索引重新隐身。</li>\n</ol>\n<h2 id=\"本地防篡改与加长加密强化\">本地防篡改与加长加密强化</h2>\n<ul>\n<li><strong>32B（256-bit）高熵长盐 + 800,000 次 PBKDF2-HMAC-SHA256 + AES-256-GCM</strong>：显著抬高离线字典破解门槛。</li>\n<li><strong>策略零明文 + AAD 密码学绑定</strong>：自动上锁秒数绝不写入明文 <code>manifest.json</code>，而是经 512–850B 随机填充加密为 <code>policy-*.enc</code>，其完整 64 位 SHA-256 摘要作为 AAD 绑定进每个 <code>keySlot</code> 的 <code>wrappedKey</code> 认证标签——删改 <code>manifest.json</code> 或篡改 <code>policy-*.enc</code> 会导致无法解出 <code>DEK</code>。</li>\n<li><strong>双时钟防回调 + 不可导出 HMAC 租约</strong>：内存锚定 <code>performance.now()</code> 与 <code>Date.now()</code> 双时钟检测时间回拨；勾选记住时在 Web Crypto 内核生成 256-bit <code>extractable: false</code> 的 <code>HMAC-SHA256</code> 密钥签名 <code>expiresAt</code>，杜绝 DevTools 直接改写 IndexedDB 到期时间。</li>\n</ul>",
  "headings": [
    {
      "depth": 2,
      "text": "本地防篡改与加长加密强化",
      "id": "本地防篡改与加长加密强化"
    }
  ],
  "isMdxTypography": true
},
  "search.json": {
  "protocol": "expub-book",
  "protocolVersion": 1,
  "bookSlug": "local-article-cipher",
  "articles": [
    {
      "chapterSlug": "mixed-notes",
      "chapterTitle": "加密实验卷",
      "articleSlug": "overview",
      "title": "单篇独立加密与限时自动上锁说明",
      "description": "演示 ExPubBook v0.3.8 单篇独立密钥域、按秒自动重新上锁与本地防篡改强化。",
      "headings": [
        "本地防篡改与加长加密强化"
      ],
      "text": "单篇独立加密与限时自动上锁说明 本样书演示 ExPubBook v0.3.8 文章级独立密钥域（keyGroups）+ 作者可配按秒自动上锁（unlockTtlSeconds）+ 本地防逆向强化： 本篇（公开明文）：纯文本 .json 与 search.json 直出，零口令秒开。 第二篇《核心参数备忘（仅锁正文）》：独立密钥域 alpha（口令 alpha2026），作者设定 unlockTtlSeconds: 20（20 秒自动重锁），侧栏会实时显示倒计时并在到期后自动上锁清空缓存。 第三篇（连标题隐身篇）：独立密钥域 beta（点击侧栏「口令解锁」输入 beta2026），作者设定 isEncryptToc: true + unlockTtlSeconds: 12（12 秒自动重锁）+ isAllowRemember: false，到期后不仅立刻清除解密内容，还会自动从侧栏与搜索索引重新隐身。 32B（256-bit）高熵长盐 + 800,000 次 PBKDF2-HMAC-SHA256 + AES-256-GCM：显著抬高离线字典破解门槛。 策略零明文 + AAD 密码学绑定：自动上锁秒数绝不写入明文 manifest.json，而是经 512–850B 随机填充加密为 policy-*.enc，其完整 64 位 SHA-256 摘要作为 AAD 绑定进每个 keySlot 的 wrappedKey 认证标签——删改 manifest.json 或篡改 policy-*.enc 会导致无法解出 DEK。 双时钟防回调 + 不可导出 HMAC 租约：内存锚定 performance.now() 与 Date.now() 双时钟检测时间回拨；勾选记住时在 Web Crypto 内核生成 256-bit extractable: false 的 HMAC-SHA256 密钥签名 expiresAt，杜绝 DevTools 直接改写 IndexedDB 到期时间。",
      "sections": [
        {
          "text": "单篇独立加密与限时自动上锁说明 本样书演示 ExPubBook v0.3.8 文章级独立密钥域（keyGroups）+ 作者可配按秒自动上锁（unlockTtlSeconds）+ 本地防逆向强化： 本篇（公开明文）：纯文本 .json 与 search.json 直出，零口令秒开。 第二篇《核心参数备忘（仅锁正文）》：独立密钥域 alpha（口令 alpha2026），作者设定 unlockTtlSeconds: 20（20 秒自动重锁），侧栏会实时显示倒计时并在到期后自动上锁清空缓存。 第三篇（连标题隐身篇）：独立密钥域 beta（点击侧栏「口令解锁」输入 beta2026），作者设定 isEncryptToc: true + unlockTtlSeconds: 12（12 秒自动重锁）+ isAllowRemember: false，到期后不仅立刻清除解密内容，还会自动从侧栏与搜索索引重新隐身。"
        },
        {
          "headingId": "本地防篡改与加长加密强化",
          "headingText": "本地防篡改与加长加密强化",
          "text": "32B（256-bit）高熵长盐 + 800,000 次 PBKDF2-HMAC-SHA256 + AES-256-GCM：显著抬高离线字典破解门槛。 策略零明文 + AAD 密码学绑定：自动上锁秒数绝不写入明文 manifest.json，而是经 512–850B 随机填充加密为 policy-*.enc，其完整 64 位 SHA-256 摘要作为 AAD 绑定进每个 keySlot 的 wrappedKey 认证标签——删改 manifest.json 或篡改 policy-*.enc 会导致无法解出 DEK。 双时钟防回调 + 不可导出 HMAC 租约：内存锚定 performance.now() 与 Date.now() 双时钟检测时间回拨；勾选记住时在 Web Crypto 内核生成 256-bit extractable: false 的 HMAC-SHA256 密钥签名 expiresAt，杜绝 DevTools 直接改写 IndexedDB 到期时间。"
        }
      ]
    }
  ]
},
}

export const ARTICLE_CIPHER_ENC_BASE64_FILES: Readonly<Record<string, string>> = {
  "articles/mixed-notes/alpha-memo.json.enc": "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",
  "articles/mixed-notes/beta-stealth.json.enc": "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",
  "catalog-beta.enc": "RVBCSwEn9APKEfCmtBa9Vilw6gSUDOsHbycxXmQrolg3qgaaE8Y0VvxJbABkE0RfzkFNU4rNZn3B66Hz3IcHy1WGbTjSiilZxTY5THIzCFFygVPCEdR6OBS8X6sI8H7Cg7ncGp9NPr6sPVT3STfLpVyzhiAlTSWwClgOnfOD8emhV7qDJKFxp1RwRs79CPld2N16xMZ7c/Dd1jHOnPfQda/juTQmlNcM1LBcVtcSSvbtQxogw9PlHLFvwOL92wlv//kHjQ8FFfHwV9cjsmkDBkIMee7WOW6kPJ39UWZnYVxYaEjJsLEiy2VhLHCKyFTRcIYDNt4JRIufshArYSvWPbQhsKHdirqkCEVW325ML0i7RPZEgggKI8+J0aUzDFme2VlVTAQKTQeKQVpNryapR6tFkn0F+YrBUpw4y1CwNW4hCGrJvbv/A/6YfLNPeGW5/7CMp1AOvazXdeEGDF3Pt95dFX7pCj3D1xAjw4mCjVF3twe4wK4WNJ6BZK03POjxNHw1eddzPQqwK71x9Ea9iwC58/0A87XShnSOHRH49uYh54r4ueMZv1W4/vDnNF1SOpCOAS96sg/2QaIvdZoSaCckzzTdm/mI3o0zmx58aYx5+ZC2Z78+ppEIHDwP324rDShD822sdTCfHpl3W8mymBdJxPAT4pJlUm+/yagMFDf3wfs9FbrITc211gj1O1SLI2B8L5v9G63tbmN/34H2Ml8Wtr9CK0T1T6AhNFLcVECsN5FymgPtpmZHFSXukIVaSqi5BuRfBBaq5QJd7KBL/vUfc+a3vwijIU5Aw3KAPbnxsNbTmUSG8jjvHJN0pdcVMTqzAipWXV5GJJguEee0tlh4ssVQGoaBs7GRgmSW6ey/nheD3ig8UBDdWEuRSEBf58PAwpUkQCVm3JXh2y8xqOZU9l5owIm8E/DcrYu/s5xMWhZj1jgNZNVQce9bcT2JmdFCQFj/iW77lzdRJEdHT+T0xqfGBdhZ8MHaLWzetqecZrQVzT714w6yyh8JjuqDvsXHnT2W7oiKYMzdEvvLvJlq",
  "policy-alpha.enc": "RVBCSwF+kXOBFmFba74yqWiLiRt3h7Bp2GanaSaLNYcQnckwMpO+EzEulIv4lVNQVkAtEAvYArRCYkXgRc7/mQON/TDHHjHStbFDQEmEQb2bBOCgi7GVe8PKIlZ8RNbFQIJZcQBkojaRZZGd1Wd4S43pZkav/duYALfbdOpZntGvgnlaxy7lPfIJr7FMI8UArEyunzDoVxMHFFgcIKZhBPwGZH9qaCTM1dq276KRpwfjEN64ddz+ZFfe9ghvm2iLm9HwTq3NThcj9Ima7YVUPGhjxEmjFYBYb/4u1ipvMnvxynfU65dAI007hGohC8sZdzktqSn2UVsi9HKJQUjrqTvHs1Z4wZmkAjFrcpvNenFupAJ9CSbuDaYqmLatU+0qGqeamgVLS5zcteQiJ1Ih5tnVblhHilc30K/5PDKs5pGUSq2RUwjpEElz23iS3JzoRSzvVeR6+6eh/5a0iaCWZjEWCLmmSe3etZwR7/byiRiBrIVLsIZbfz6UzP1k4EPV8k3FliLmR0sNG+t1bLEgFD3rFnoL85l45Ld4sGeXn52l5kNKU04dztZxtglPtohd2wj7tzAT/6DI5gp2mgsgW5LPfgvnxRrcfzhZm9/bPIyZyXhEVdvXTVQzcwB6fuRNHTffn2nQHHcoYZAOpSMChFnISvT6NdfJ3YEpl7kHXwFXqZKg+r9bR/eqK5cYirrNpqUr83ips0Mskt9XeAcTWiic448nxgY+V0ZddF+jPpR/zY2XEZ0FZfJL4sqci+nKHAQzYIMNuoForJVpVfL+vNgCnGf/uQC8WQq4PO+6adLgmlpCso5VE4bndRQCkP6XvMsshp/6IJjKpHQr0UY4oUsshctWni9yj4I4cfop46VdEDPmvABa7sTjh4817EEdeiBknHRkrxvwGgFGXTVpjkJ4b3xdgtZSfPJAysfNEWy8pzxH53d10WYDnhVJA8qO1g38I6jRIW5sWS7PtbETZIiYeq3M71JG+i2FYtfRyAuIcCoZwW9qfTS0eAvIHwF1cgmmraEFvpCptPwr5eWtoThqtNvZ+z4Rekt0gfp9QVAjMXaQU48HMG7aPXX7nnbXeD7tS8THN4UsVfepMoMB+LgnsVJP+zk0GGkP/Ki77d9J9BhqCy4X3e0g1zT1An1l3irh",
  "policy-beta.enc": "RVBCSwHKizL/n7EE5iEFD1rpzwVEjIJ9fozV4LRO3nvDFVLMo/9aAg5tsNxK7zS0H4+NX/ZwWwrmA26I9iNGf1E0M6RG3H7Y0WirXbkPg3HBxsS1AVsTm0mZoCOi1t9+SZgbQGQUXbqK+9I+fNbfgTBrk5OGCQMWBaIYpq171yeBencXYEew0dUZbhaHLDgOUAhRTVKnZijlVga5qfzCi7y/o+ImXC/clB93Znds6hFLgGULcsRsKzrzdUQlkJuVgl8O8+Y+HCg5IE0zvsw1aIvuJIFKQb4blW40GTT/9VkfSc9epMNKroccASfsHDdy4qfn5gEl/KwjrEIRrF9kK6RJHw7txUgAMzJ7fH9ALA3ztJbFut9jq1oUYhdZY1676hNS5Gy+S1eaUZpvrlgghwVKhpcNvTLHp/t2RE4yKEBpzZ4ybWtlpodXL6QCHZ79EWd7sxTgmkzBgBF5FnVTOlVk4C+kSn50Zw3d+t548gbQoq7Ec9O7vUws14NyVXiLXBVBArEQ///9+cMzd0btMtjp9vq7GbxATqZtqUtE+1siB3vRGRHRyF6m+D7yTpQjNxi5ppYpzyybuIFzrSm3/Fiz4VBdHss0W+PdKwjuYvjBOr2Lgwvv55O2NchGeiPlGRN6AkF9KaSYnzmyPdKSx9C3aqtdPKURzE2WYhf3skhw+nTYI6mYR19EkdTtKdkJv1/pTHMIJNiyOFkM4tueYfIBuEN8MejunUNjQLgYa2T1HsneNbeIGwfi9NdJ7OslCDaljEWCMm7oIXxxz7c6kepv/LZ5u3AzTrIyCZJBhQAqfYhofanS6xnMr2XA4JgIgpsb/oswt2mr+oB56XCHfN3OPQrXRiWZnJ9MdDZ3M/hF19CbzYZ/E9Z+kg3yqlVy0Tq3bw6iBVVCiOyaUbhVCpRDIYQN0Y3k+LvFiqcU4t4fA5rh6yFsjr2qCRwO1a1Z/yr2WYSMgbusfF7BmqioI+IQO0ejEA==",
  "search-alpha.enc": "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",
  "search-beta.enc": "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"
}

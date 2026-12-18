/**
 * ExPubBook开发（BookDev）内置本地静态加密样书（VOL. 06）真实 EPBK v1 密文数据。
 * scope: "chapter" + isEncryptToc: true（公开试读章明文直出，加密章标题与正文完全隐身于 catalog.enc；口令：expub2026 / vip2026）。
 */
import type { ExPubBookManifest, ExPubBookSearchIndex, ExPubBookStaticArticle } from '@guohub8080/expub-suitekit/book'

export const ENCRYPTED_VAULT_BASE_URL = "https://local.expub-book.invalid/local-encrypted-vault/"

export const ENCRYPTED_VAULT_MANIFEST: ExPubBookManifest = {
  "protocol": "expub-book",
  "protocolVersion": 1,
  "slug": "local-encrypted-vault",
  "title": "密文手记：静态加密样书",
  "description": "内置 EPBK v1 分章试读与隐身密章样书（口令：expub2026 / vip2026），未解锁时加密章节标题完全隐身。",
  "author": "ExPub Security",
  "updatedAt": "2026-12-18",
  "searchIndex": "search.json",
  "searchHash": "851fe85ea669",
  "encryption": {
    "version": 1,
    "alg": "AES-256-GCM",
    "kdf": "PBKDF2-SHA256",
    "iterations": 600000,
    "scope": "chapter",
    "hint": "演示口令：expub2026（或备选口令 vip2026）",
    "encryptedCatalog": "catalog.enc",
    "encryptedCatalogHash": "3378400d9540",
    "encryptedSearchIndex": "search.enc",
    "encryptedSearchHash": "b7fdd5c98a19",
    "keySlots": [
      {
        "id": "demo",
        "salt": "6xTpeA2eoRjrmGE5sXk0ww==",
        "iv": "kj6lw8tXsMzkz5pO",
        "wrappedKey": "r3ZzqnWxrvAI0dZFCXQGPR5XFpC1Dz3de+rzlZg/L695Hmiw+eFanKSeInKFIuBO"
      },
      {
        "id": "vip",
        "salt": "yEnLoe38lHoFc7aLZfi/BQ==",
        "iv": "qE29skWUJLrMuEEy",
        "wrappedKey": "3H4EMiQDY0wUJ0mlaDAvJP/putbVPQ4kAjKELj8riP6/va+EEuZiNMNAyRUYqIM7"
      }
    ]
  },
  "chapters": [
    {
      "slug": "trial",
      "title": "公开试读",
      "order": 1,
      "articles": [
        {
          "slug": "overview",
          "title": "普通明文，加密才二进制",
          "description": "体验分章加密 + 完全隐身目录（catalog.enc）模式：公开试读免密直开，加密章标题零泄露。",
          "order": 1,
          "mode": "static",
          "entry": "articles/trial/overview.json",
          "isMdxTypography": true,
          "isSelfTitled": true,
          "hash": "04a4cd7fb1b6"
        }
      ]
    }
  ]
}

export const ENCRYPTED_VAULT_JSON_FILES: Readonly<Record<string, ExPubBookManifest | ExPubBookStaticArticle | ExPubBookSearchIndex>> = {
  "manifest.json": ENCRYPTED_VAULT_MANIFEST,
  "articles/trial/overview.json": {
  "protocol": "expub-book",
  "protocolVersion": 1,
  "slug": "overview",
  "title": "普通明文，加密才二进制",
  "description": "体验分章加密 + 完全隐身目录（catalog.enc）模式：公开试读免密直开，加密章标题零泄露。",
  "html": "<h1>普通明文，加密才二进制</h1>\n<p>你现在正在免密阅读本样书的<strong>第 1 章（公开试读）</strong>。注意看左侧目录栏：此时看不到任何加密章节的标题或数量——它们全部被封装在二进制 <code>catalog.enc</code> 中处于<strong>完全隐身</strong>状态。</p>\n<h2 id=\"try-stealth\">如何体验「完全隐身」加密章节</h2>\n<ol>\n<li><strong>先试搜索（⌘K）</strong>：输入 <code>Brotli</code> 命中本篇；输入机密词 <code>CipherVault</code> 为 0 条。</li>\n<li><strong>点击左侧栏头部低调的「口令解锁」按钮</strong>：输入演示口令 <code>expub2026</code>（或备选口令 <code>vip2026</code>）。</li>\n<li><strong>观察目录瞬间展开</strong>：浏览器本地解密 <code>catalog.enc</code> 后，隐藏的第 2 章「核心密文」与两篇加密正文会立刻出现在侧栏中，同时 <code>search.enc</code> 自动合并进 MiniSearch。</li>\n<li><strong>点击「已解锁 · 锁定」</strong>：隐藏章节的标题、正文与检索词条会瞬间从界面和内存中同时消失。</li>\n</ol>\n<h2 id=\"toc-boundary\">书名封面明文、章节标题加密</h2>\n<p>书名、封面与根 <code>info.tsx</code> 始终保持明文以便书架与外壳零障碍展示；而开启 <code>isEncryptToc: true</code> 后，受保护章节的标题、文章标题、<code>slug</code> 与私有共享组件路径均不会出现在明文 <code>manifest.json</code> 中，公开试读章仍保持纯文本 UTF-8 享受 CDN Brotli 压缩。</p>",
  "headings": [
    {
      "depth": 2,
      "text": "如何体验「完全隐身」加密章节",
      "id": "try-stealth"
    },
    {
      "depth": 2,
      "text": "书名封面明文、章节标题加密",
      "id": "toc-boundary"
    }
  ],
  "isMdxTypography": true
},
  "search.json": {
  "protocol": "expub-book",
  "protocolVersion": 1,
  "bookSlug": "local-encrypted-vault",
  "articles": [
    {
      "chapterSlug": "trial",
      "chapterTitle": "公开试读",
      "articleSlug": "overview",
      "title": "普通明文，加密才二进制",
      "description": "体验分章加密 + 完全隐身目录（catalog.enc）模式：公开试读免密直开，加密章标题零泄露。",
      "headings": [
        "如何体验「完全隐身」加密章节",
        "书名封面明文、章节标题加密"
      ],
      "text": "公开试读章保持纯文本 UTF-8 享受 CDN Brotli 压缩。隐藏加密章标题封装在 catalog.enc 中完全隐身，点击左侧栏头部口令解锁按钮输入 expub2026 或 vip2026 解锁。",
      "sections": [
        {
          "headingId": "try-stealth",
          "headingText": "如何体验「完全隐身」加密章节",
          "text": "点击侧栏头部低调的口令解锁按钮输入 expub2026 或 vip2026，浏览器本地解密 catalog.enc 瞬间展开隐藏章节。"
        },
        {
          "headingId": "toc-boundary",
          "headingText": "书名封面明文、章节标题加密",
          "text": "书名与封面始终明文，公开章保持纯文本 UTF-8 享受 CDN Brotli 压缩，受保护章节标题加密写入 catalog.enc。"
        }
      ]
    }
  ]
},
}

export const ENCRYPTED_VAULT_ENC_BASE64_FILES: Readonly<Record<string, string>> = {
  "catalog.enc": "RVBCSwH0g11k2/GbixS5K10qCCYnJEQdyWRm1kRXNmIpo2HgvwpU03VUKbQUGl0l538BNSFtZv1WcgUR6wKoDsOtoJTascmTI//JUpSooHgoJge1LdfJOhsWcwVyAyzAsQlAOgW8bb04gJoyKeUg/GoBi85Xyg3w/PauGyUigDy1csp8dzV8CQGZGdrfPOlzBs+bBL7Vi3NGySp/mgWqp+WhwRD4AlTqRDnVLWKWOfjxAPFrmKC9uETJzxrsJ0vegW0QJzaAsZnOzhILhxEtG8sBZN/OFrdfv4riUOmFxSMSZK/Zz0D+jHroefP6rZvMb8X1GUhyZlxpgiBda4CRutNh3vGq8UunEFvMMxOgD+e64bMt0S6s9xQoI3I84R9k0zlO7qgQUvi0xMF0veHa4hHu/9nqhjsXA1qt99eX0OQJJIBcc7o/mAVNpuCifmL6S6WRhdoCaGPRllV3PM1qy3W5zdXvWO2lpWddK1LXMpQOKxdIaoE/LGXJCOaDGgpOHqK+hHUqWyjMfSKRL+85k9f1uiHM0cA4kspHrU5gEmh4esoE3tsbn3qAJ9KVjhL90Yym3WiFlT4NKRvv4L/Mpr68V4pHQviVj71rLVut9cljSGqI6mMeooZTb2uhukVD8/X+W8wSObQiiZ0uDDn4XL4cL/3HR17AgnupNTJOk6fEQ8EDXxegouOPGKvoP1zb85g7dQoURGgJQWrvRUMwiW7X7yO7IZN6hVkXT9EfMtT0ggWZpIQYf6n+129KCqMjxPYsJ4DyXgOvaPA3QlZ4NGEXrSu8CzaHDYSj0zHqn5DiNKsWx8ixs+9BAk7vzBK71MeOfS4Es2QYZcKb9hKibk4ATuBvpCWhoqlIAvz9j9vtUaqC8LFMjo5JG8RRNmMh+b7eYXJO6dmll6FaUzJ/oHMEYWKDHycHr7KaWWw6Vy4lYNbE4fSrewyfdgheDOFatPaeRnSmq1v9Q8yERvtArwvTxV/xONwvZhm/1+C5RhFsOtHy+dSaeI/VXuymvj20SAHdh2xMexp3TTdxA3HVtInUhEz7fKU+hS6xEExzWzEWYxQZVrrdkPpttp4vXODix98c6FFmpqx1c7PUAHwh7a+rgnOJzJ+GVLWPr/6IE+vHujgffw/42vI5XGiszqV9U3KYrh6LWRjPO+dMc6ts9bXM4F0L",
  "articles/vault/epbk-frame.json.enc": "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",
  "articles/vault/dual-search.json.enc": "RVBCSwEySCjdKsHKwKVmELGc4qaftXqYoisM2gHsAfB9QcKdDcAVmHJHiKggaTKoSJ5KF7kt50Ha6A/M3UTQkeWT2B7eqn5rzrtBAoVeRkebWDGas8tKCOlz5CQVOB/NlZGdehQDjju7jUPr6s35OLvI3i+h9SSzaUyzDlWWV4kvRTPD2J+4KZuQyGYvpfsDg3DbgfOQ5te0yiWS/MHgZ/fWjCphudVrJo0XrY39CpEVifYTlkmdFwWljJzhBGbzJm4UPbHaqDu6wAASJM1FzeMfAFVrNGzRkRs7t56TJAn9YwCzqFGw0kgICo1PhdqTA3vo3ARIHV6AmfROra+9aOVExweckRfwoDQK9vmNbAzTDw0Iw9fZHnHFC9Xyk69I9E7oDBpypfA+PbAEu9O/j793TC2XDSrEae8SRE+Ngro2vjOPgxt34Zs9dUwoq9etcxv6yxzoC3YCxCn7/jgtxbpHEllVVjtelgNdQ+u1fyaMqAwC0fvChJSL3DPsIa3vD9ACPnSdg4ZMkW890bsHdFEeiOPB2irMT8qf7fCHuBkNVmUGOArOhnn9Odx3oQzEt0GV9//C6AiFP/C/QcC+FrSLmIZtpEOIFG+r///eaqgiRzd6AkCBlqKAdocyKctvhnZiRgzxIq7rh55lkRErh1mc+gZqUMvWtRgUAq/e1/MpUf9dy5D40hqWJwvFsovoR1gXmSUz0LBV+j989nvrmJ0QjaAskvteAUe+dZHCYHSjWthoqA46+ja3yjTsUqAObMJKt8ryCDUGhd8P/kzE1V3f+Yp98+T4rMBCR60h0ZsjIIWv3oggtl11dnwPwhYJG9wGQnl5YiGVpZXLovgkwZl8L4/OLjq4jai+UdCV2jOjvd338w4aaMQstgzvgLPKJlBrYOMj80OwhkhXypCHUXbl73ZHvpuWlKph+Sl6xfgds5k7yct8GHmEFVe3fpdAP/1g6LqWS/0eDqkbxpXqAFMPZyMW2zAhXqGWM4SdzVwgWU2CmG89pu6lVS9FwKAppLzlnzIg0mDdsdyVPZcJCMKZJBjcc4JiiGy/qDVxqbBKVMH2SUNfdZ0vpUzTquMtxYcWacSzCG8esA2mWb/UmlK8hieM2RsVu08Xuxd2I8FDKhXVa3tD0dB34tbc8C4koRz/k7ANB82TZ1JKZCSds0URPGl4G8Wx1fPN6Ntxyd18kgkpKx/jhXt+UFZqTYod9SUYwx89J8TP6riZIYv+0Sqx35k1wdB3LOoX7gy8m9yi9y7vAIxHtIDrexvmBZeRfoHLHgPsJsn+qdwuv1Ypom2GNFbgxbr4UfltmkWs6WyPr4PV9Qwc4fXTVN4FlhYVWOWtCkWg+OmZaJIwY1F2hRxZUMR3J71618m32P7UDQq7oqXTQ2t9y5JsGA25JuPPYSuMyvMcFpSz+T4bC80xpuSy+N+mbwNAVA9o04fqGxcxFm5mboHOqgYuk2ZD0HpsPWX0KUdGQuB46Yvy5toXtAgBkgq1QnLutxCmDkvI3u/AYSAIFqLENi6yvxFTiJM5+wdnE1hIAQHZm23XSS93h+qgZm23Ity8kpg4AYIEPL91aFwGYR6908Hg3p2yP+ZQe2Tiv2igHwGliB2g1mjhTtRBN/CzY3JV7XKWWwb0jML23hyxMSAddJhTNSlmi880Q7y3dEOqDFBdARevj7PuliBEPS91bpNIsussIhrPTvwczQ==",
  "search.enc": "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",
}

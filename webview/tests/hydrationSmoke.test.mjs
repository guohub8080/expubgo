import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { defaultTo } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url))
const WEBVIEW_ROOT = path.resolve(TESTS_DIR, '..')
const DIST_DIR = path.join(WEBVIEW_ROOT, defaultTo(process.env.BUILD_OUT_DIR, 'dist'))

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
}

function findFirstBookRoute(rootDir, bookDirName) {
  const bookRoot = path.join(rootDir, bookDirName)
  if (!fs.existsSync(bookRoot)) return null
  const stack = [bookRoot]
  while (stack.length > 0) {
    const current = stack.shift()
    const entries = fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name)
      if (entry.isDirectory()) {
        stack.push(fullPath)
      } else if (entry.name === 'index.html') {
        const relDir = path.relative(rootDir, path.dirname(fullPath)).split(path.sep).join('/')
        return `/${relDir}/`
      }
    }
  }
  return null
}

function startStaticDistServer(distDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = defaultTo(req.url, '/')
      const pathname = decodeURIComponent(rawUrl.split('?')[0])
      const safeRel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '')

      let target = path.join(distDir, safeRel)
      let statusCode = 200

      if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
        // 模拟 GitHub Pages / 静态宿主行为：目录页需要结尾斜杠
        if (!pathname.endsWith('/')) {
          res.writeHead(301, { Location: `${pathname}/` })
          res.end()
          return
        }
        target = path.join(target, 'index.html')
      }

      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        target = path.join(distDir, '404.html')
        statusCode = 404
      }

      const ext = path.extname(target).toLowerCase()
      const contentType = defaultTo(MIME_TYPES[ext], 'application/octet-stream')
      res.writeHead(statusCode, { 'Content-Type': contentType })
      fs.createReadStream(target).pipe(res)
    })

    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${address.port}`,
      })
    })
  })
}

async function launchChromium() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter((candidate) => isNotNil(candidate) && candidate !== '' && fs.existsSync(candidate))

  try {
    return await chromium.launch({ headless: true })
  } catch (err) {
    if (candidates.length === 0) throw err
    return chromium.launch({ headless: true, executablePath: candidates[0] })
  }
}

let serverHandle = null
let browser = null

before(async () => {
  assert.ok(
    fs.existsSync(path.join(DIST_DIR, 'index.html')),
    `缺少 ${DIST_DIR}/index.html，请先执行 pnpm build`,
  )
  serverHandle = await startStaticDistServer(DIST_DIR)
  browser = await launchChromium()
})

after(async () => {
  if (isNotNil(browser)) {
    await browser.close()
    browser = null
  }
  if (isNotNil(serverHandle)) {
    await new Promise((resolve) => serverHandle.server.close(resolve))
    serverHandle = null
  }
})

describe('预渲染水合与核心页面浏览器冒烟 (hydrationSmoke)', () => {
  it('关键预渲染路由零水合报错（#418），且首屏核心页保持原 DOM 节点就地水合', async () => {
    const bookRoute = findFirstBookRoute(DIST_DIR, 'user_doc')
    const targets = [
      { route: '/home/', isCheckDomIdentity: true },
      { route: '/settings/', isCheckDomIdentity: true },
      { route: '/color/', isCheckDomIdentity: false },
      { route: '/svg-react/', isCheckDomIdentity: false },
      { route: '/__nonexistent_hydration_check__/', isCheckDomIdentity: false, isExpect404: true },
    ]
    if (isNotNil(bookRoute)) {
      targets.push({ route: bookRoute, isCheckDomIdentity: false })
    }

    for (const target of targets) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await context.newPage()

      // 拦截外网字体/图床请求，避免离线或慢网拖慢水合冒烟
      await page.route('**/*', (route) => {
        const reqUrl = route.request().url()
        if (reqUrl.startsWith(serverHandle.baseUrl) || reqUrl.startsWith('data:') || reqUrl.startsWith('blob:')) {
          return route.continue()
        }
        return route.abort()
      })

      // 在水合前给预渲染出来的首个子树节点打标，验证 React 没有整树丢弃重渲
      await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          const root = document.getElementById('root')
          const first = root ? root.firstElementChild : null
          if (first) {
            first.__expubPrerenderMark = true
          }
        })
      })

      const pageErrors = []
      const consoleErrors = []
      page.on('pageerror', (err) => pageErrors.push(err.message))
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const text = msg.text()
          // 跳过被我们刻意 abort 的外部资源错误，只关注应用与水合错误
          if (text.includes('ERR_FAILED') || text.includes('Failed to load resource')) return
          consoleErrors.push(text)
        }
      })

      try {
        const response = await page.goto(`${serverHandle.baseUrl}${target.route}`, {
          waitUntil: 'domcontentloaded',
          timeout: 15_000,
        })
        assert.ok(isNotNil(response), `${target.route} 未收到响应`)
        if (target.isExpect404 === true) {
          assert.equal(response.status(), 404, `${target.route} 应返回 404 状态码`)
        } else {
          assert.equal(response.status(), 200, `${target.route} 应返回 200 状态码`)
        }

        // 等待模块加载与 React 水合稳定
        await page.waitForLoadState('load')
        await page.waitForTimeout(400)

        assert.deepEqual(pageErrors, [], `${target.route} 存在未捕获异常: ${pageErrors.join(' | ')}`)
        assert.deepEqual(consoleErrors, [], `${target.route} 存在控制台报错（含水合错误）: ${consoleErrors.join(' | ')}`)

        const state = await page.evaluate((origin) => {
          const root = document.getElementById('root')
          const first = root ? root.firstElementChild : null
          const imgs = Array.from(document.querySelectorAll('img')).filter((img) => {
            const src = img.getAttribute('src')
            return src && (src.startsWith('/') || src.startsWith(origin))
          })
          const brokenLocalImgs = imgs
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.getAttribute('src'))
          return {
            isPrerendered: root ? root.getAttribute('data-prerendered') === 'true' : false,
            textLen: root ? root.textContent.trim().length : 0,
            isPreservedRootChild: Boolean(first && first.__expubPrerenderMark === true),
            brokenLocalImgs,
          }
        }, serverHandle.baseUrl)

        assert.equal(state.isPrerendered, true, `${target.route} 缺少 #root[data-prerendered="true"]`)
        assert.ok(state.textLen > 20, `${target.route} 水合后页面内容过短或空白`)
        assert.deepEqual(state.brokenLocalImgs, [], `${target.route} 存在加载失败的本地图片: ${state.brokenLocalImgs.join(', ')}`)
        if (target.isCheckDomIdentity) {
          assert.equal(
            state.isPreservedRootChild,
            true,
            `${target.route} 首节点在水合后被替换（可能发生了静默水合回退）`,
          )
        }
      } finally {
        await context.close()
      }
    }
  })

  it('色彩工具页交互冒烟：输入颜色值后正常更新且零运行时异常', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    const pageErrors = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    await page.route('**/*', (route) => {
      const reqUrl = route.request().url()
      if (reqUrl.startsWith(serverHandle.baseUrl) || reqUrl.startsWith('data:') || reqUrl.startsWith('blob:')) {
        return route.continue()
      }
      return route.abort()
    })

    try {
      await page.goto(`${serverHandle.baseUrl}/color/`, { waitUntil: 'load', timeout: 15_000 })
      await page.waitForTimeout(500)
      const firstInput = page.locator('input').first()
      await firstInput.waitFor({ state: 'visible', timeout: 5_000 })
      await firstInput.fill('#123456')
      await page.waitForTimeout(200)
      assert.deepEqual(pageErrors, [], `色彩工具页交互出现异常: ${pageErrors.join(' | ')}`)
    } finally {
      await context.close()
    }
  })
})

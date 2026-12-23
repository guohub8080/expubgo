import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isArray, defaultTo } from 'es-toolkit/compat'
import { isNotNil, isPlainObject, isString } from 'es-toolkit/predicate'

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url))
const WEBVIEW_ROOT = path.resolve(TESTS_DIR, '..')
const REPO_ROOT = path.resolve(WEBVIEW_ROOT, '..')
const DIST_DIR = path.join(WEBVIEW_ROOT, defaultTo(process.env.BUILD_OUT_DIR, 'dist'))

function collectFiles(dir, predicate) {
  const results = []
  if (!fs.existsSync(dir)) return results
  const stack = [dir]
  while (stack.length > 0) {
    const current = stack.pop()
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name)
      if (entry.isDirectory()) {
        stack.push(fullPath)
      } else if (predicate(fullPath)) {
        results.push(fullPath)
      }
    }
  }
  return results.sort()
}

function extractLocalAssetUrls(html) {
  const urls = []
  const patterns = [
    /<script[^>]+src="([^"]+)"/g,
    /<link[^>]+href="([^"]+)"/g,
    /<img[^>]+src="([^"]+)"/g,
  ]
  for (const re of patterns) {
    for (const match of html.matchAll(re)) {
      const rawUrl = match[1]
      if (!isString(rawUrl) || rawUrl === '') continue
      if (/^(?:https?:|data:|mailto:|tel:|blob:|#)/i.test(rawUrl)) continue
      urls.push(rawUrl)
    }
  }
  return urls
}

describe('构建产物不变量与桌面配置防线 (buildInvariants)', () => {
  it('dist 产物包含壳页、预渲染 404、核心静态页与平台兜底文件', () => {
    assert.ok(
      fs.existsSync(path.join(DIST_DIR, 'index.html')),
      `缺少 ${DIST_DIR}/index.html，请先执行 pnpm build`,
    )
    for (const rel of [
      '404.html',
      '.nojekyll',
      '_redirects',
      'home/index.html',
      'settings/index.html',
      'color/index.html',
      'svg-react/index.html',
    ]) {
      assert.ok(fs.existsSync(path.join(DIST_DIR, rel)), `构建产物缺少必要文件: ${rel}`)
    }

    const userDocPages = collectFiles(
      path.join(DIST_DIR, 'user_doc'),
      (filePath) => path.basename(filePath) === 'index.html',
    )
    assert.ok(userDocPages.length > 0, 'user_doc 下应至少产出 1 个预渲染书页')
  })

  it('预渲染 HTML 均带水合标记且全部本地静态资源路径真实落盘（防 assetFileNames 漂移）', () => {
    const htmlFiles = collectFiles(DIST_DIR, (filePath) => filePath.endsWith('.html'))
    const prerenderedFiles = htmlFiles.filter(
      (filePath) => path.relative(DIST_DIR, filePath) !== 'index.html',
    )
    assert.ok(prerenderedFiles.length >= 5, `预渲染页面数量异常偏少: ${prerenderedFiles.length}`)

    const missingAssets = []
    for (const htmlFile of prerenderedFiles) {
      const relHtml = path.relative(DIST_DIR, htmlFile)
      const html = fs.readFileSync(htmlFile, 'utf-8')
      assert.ok(
        html.includes('<div id="root" data-prerendered="true">'),
        `${relHtml} 缺少 data-prerendered="true" 标记`,
      )

      for (const assetUrl of extractLocalAssetUrls(html)) {
        const cleanUrl = assetUrl.split('?')[0].split('#')[0]
        // 兼容根路径 /assets/... 与 GitHub Pages /expubgo/assets/...
        const stripped = cleanUrl.replace(/^\/expubgo\//, '/').replace(/^\/+/, '')
        const resolved = cleanUrl.startsWith('/')
          ? path.join(DIST_DIR, stripped)
          : path.resolve(path.dirname(htmlFile), cleanUrl)
        if (!fs.existsSync(resolved)) {
          missingAssets.push(`${relHtml} -> ${assetUrl}`)
        }
      }
    }

    assert.deepEqual(missingAssets, [], `预渲染 HTML 存在指向不存在文件的本地资源:\n${missingAssets.join('\n')}`)
  })

  it('纯 Web 构建产物零 Tauri 桌面代码泄漏（双保险复核 webPurityGate）', () => {
    const jsFiles = collectFiles(path.join(DIST_DIR, 'assets'), (filePath) => filePath.endsWith('.js'))
    assert.ok(jsFiles.length > 0, 'dist/assets 下应存在编译后的 JS 分块')

    const leaks = []
    for (const jsFile of jsFiles) {
      const code = fs.readFileSync(jsFile, 'utf-8')
      if (code.includes('@tauri-apps/') || code.includes('__TAURI_INTERNALS__')) {
        leaks.push(path.relative(DIST_DIR, jsFile))
      }
    }
    assert.deepEqual(leaks, [], `纯 Web 构建产物中检测到桌面运行时泄漏: ${leaks.join(', ')}`)
  })

  it('Tauri 桌面壳权限清单与 Info.plist 关键配置完整', () => {
    const capPath = path.join(REPO_ROOT, 'src-tauri', 'capabilities', 'default.json')
    const plistPath = path.join(REPO_ROOT, 'src-tauri', 'Info.plist')
    assert.ok(fs.existsSync(capPath), '缺少 src-tauri/capabilities/default.json')
    assert.ok(fs.existsSync(plistPath), '缺少 src-tauri/Info.plist')

    const cap = JSON.parse(fs.readFileSync(capPath, 'utf-8'))
    assert.ok(isPlainObject(cap) && isArray(cap.permissions), 'capabilities.permissions 结构异常')

    for (const perm of [
      'core:default',
      'opener:default',
      'dialog:allow-save',
      'fs:allow-write-file',
      'clipboard-manager:allow-write-image',
    ]) {
      assert.ok(cap.permissions.includes(perm), `Tauri capabilities 缺少关键权限: ${perm}`)
    }

    const httpPerm = cap.permissions.find(
      (item) => isPlainObject(item) && item.identifier === 'http:default',
    )
    assert.ok(isNotNil(httpPerm) && isArray(httpPerm.allow), '缺少 http:default 白名单配置')
    const allowedUrls = httpPerm.allow.map((entry) => entry.url)
    assert.ok(allowedUrls.includes('https://api.weixin.qq.com/*'), 'http:default 缺少微信接口域名放行')
    assert.ok(allowedUrls.includes('https://mmbiz.qpic.cn/*'), 'http:default 缺少微信图床域名放行')

    const plist = fs.readFileSync(plistPath, 'utf-8')
    assert.ok(
      plist.includes('NSAllowsArbitraryLoadsInWebContent'),
      'Info.plist 缺少 NSAllowsArbitraryLoadsInWebContent（会导致打包版 http 微信图加载失败）',
    )
  })
})

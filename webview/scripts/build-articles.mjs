#!/usr/bin/env node
/**
 * 把 JSX 文章源转换成文章对象文件（index.json）。
 *
 * 转换必须在真实浏览器里做（JSX 要真的渲染、等效果提交、等图片加载才拍得准），所以分三步：
 *   1. 把浏览器侧的转换入口连同全部文章源打成一个小产物——复用 vite.config.ts 的别名、
 *      构建期常量和 React 插件，按生产形态编译（文章里的 import.meta.env.DEV 为 false）
 *   2. 临时静态服务托管产物，无头浏览器打开
 *   3. 页面里逐篇转换，结果写回各文章目录的 index.json
 *
 * 用法：pnpm gen:articles [路径片段…]
 *   只转换路径含任一片段的文章；不带参数 = 全部。
 *   PUBLISHERS 环境变量与构建一致（只转换启用的 publisher）。
 *
 * 发现规则在浏览器侧（src/dev/articles/convertArticleSources.ts），与壳子加载器同源。
 */

import { build } from 'vite'
import { chromium } from 'playwright'
import { defaultTo } from 'es-toolkit/compat'
import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'

const PROJECT_ROOT = resolve(import.meta.dirname, '..')
const ENTRY = join(PROJECT_ROOT, 'src/dev/articles/convertArticleSources.ts')
const SOURCE_SUFFIX = '/index.tsx'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff',
}

const log = (message) => console.log(`[gen-articles] ${message}`)
const formatSize = (text) => text.length >= 1024 * 1024 ? `${(text.length / 1024 / 1024).toFixed(1)} MB` : `${Math.round(text.length / 1024)} KB`

/** 静态托管产物目录：只读，路径不得越出目录 */
const serveDirectory = (root) => {
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`)
    if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404)
      res.end('not found')
      return
    }
    res.writeHead(200, { 'content-type': defaultTo(MIME[extname(file)], 'application/octet-stream') })
    createReadStream(file).pipe(res)
  })
  return new Promise((resolvePromise, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolvePromise(server))
  })
}

const filters = process.argv.slice(2).filter((argument) => !argument.startsWith('-'))
const outDir = mkdtempSync(join(tmpdir(), 'expubgo-articles-'))
let staticServer
let browser

try {
  const buildStarted = Date.now()
  await build({
    root: PROJECT_ROOT,
    configFile: join(PROJECT_ROOT, 'vite.config.ts'),
    configLoader: 'native',
    base: '/',
    publicDir: false,
    logLevel: 'warn',
    // 库模式打包默认不替换 process.env.NODE_ENV（留给使用方的打包器）；这里是给自己用的
    // 最终产物，按生产形态写死，React 等库按生产分支执行
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      outDir,
      emptyOutDir: true,
      minify: false,
      sourcemap: false,
      reportCompressedSize: false,
      lib: { entry: ENTRY, formats: ['es'], fileName: 'entry' },
      rollupOptions: {
        output: {
          entryFileNames: 'entry.js',
          chunkFileNames: 'chunks/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
          // 文章源各自成块，转换时按需加载；不沿用站点构建的拆包函数
          manualChunks: () => undefined,
        },
      },
    },
  })
  log(`转换入口打包完成（${((Date.now() - buildStarted) / 1000).toFixed(1)}s）`)

  // 无头浏览器打开的页面：只有一行，加载转换入口
  writeFileSync(join(outDir, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"></head><body><script type="module" src="./entry.js"></script></body></html>\n')
  staticServer = await serveDirectory(outDir)
  const origin = `http://127.0.0.1:${staticServer.address().port}`

  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } })
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  await page.goto(`${origin}/`, { waitUntil: 'load' })

  const convertStarted = Date.now()
  // 逐个过滤片段各跑一轮（一轮内逐篇转换）；没有片段 = 全部
  const wanted = filters.length > 0 ? filters : ['']
  const results = []
  for (const filter of wanted) {
    const batch = await page.evaluate(async (piece) => {
      const entry = await import(new URL('./entry.js', location.href).href)
      return entry.convertArticleSources({ filter: piece })
    }, filter)
    results.push(...batch)
  }

  if (results.length === 0) {
    log(`没有找到 JSX 文章源${filters.length > 0 ? `（过滤：${filters.join(' / ')}）` : ''}`)
  }

  let failed = 0
  for (const result of results) {
    const label = result.path.slice(1)
    if (!result.ok) {
      failed += 1
      log(`✗ ${label}\n    ${result.error}`)
      continue
    }
    const target = resolve(PROJECT_ROOT, `.${result.path.slice(0, -SOURCE_SUFFIX.length)}/index.json`)
    const next = `${JSON.stringify(result.article, null, 2)}\n`
    const changed = !existsSync(target) || readFileSync(target, 'utf8') !== next
    if (changed) {
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, next)
    }
    log(`✓ ${label.slice(0, -SOURCE_SUFFIX.length)}/index.json  ${formatSize(next)}${changed ? '' : '  未变化'}`)
  }
  log(`共 ${results.length} 篇，成功 ${results.length - failed}，失败 ${failed}（转换 ${((Date.now() - convertStarted) / 1000).toFixed(1)}s）`)

  if (pageErrors.length > 0) {
    log('页面报错：')
    pageErrors.forEach((error) => log(`  ${error}`))
  }
  process.exitCode = failed > 0 ? 1 : 0
} catch (error) {
  console.error(`[gen-articles] 转换中断：${error instanceof Error ? defaultTo(error.stack, error.message) : String(error)}`)
  process.exitCode = 1
} finally {
  await browser?.close()
  await new Promise((resolvePromise) => (staticServer ? staticServer.close(resolvePromise) : resolvePromise()))
  // GEN_ARTICLES_KEEP=1：留下打包产物排查问题
  if (process.env.GEN_ARTICLES_KEEP !== '1') rmSync(outDir, { recursive: true, force: true })
  else log(`打包产物保留在 ${outDir}`)
}

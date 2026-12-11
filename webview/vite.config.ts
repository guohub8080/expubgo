import path from "path"
import fs from "fs"
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import terser from '@rollup/plugin-terser'
import { expubMdx } from '@guohub8080/expub-suitekit/mdx/plugin'
import { exBookGo } from '@guohub8080/expub-suitekit/exbookgo/plugin'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { isNotNil } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'

const isProduction = process.env.NODE_ENV === 'production';
const isGitHubPages = process.env.GITHUB_PAGES === 'true';
const isSingleFile = process.env.SINGLE_FILE === 'true';
// 桌面版构建目标（pnpm tauri dev / tauri build 经 webview 的 dev:desktop / build:desktop 注入）：
// 注入构建期常量 __DESKTOP__，桌面专属分支只在这类构建里存在
const isDesktop = process.env.DESKTOP === 'true';

// ============================================ Publisher 选择性构建 ============================================
//
// 环境变量协议：
//   PUBLISHERS=<p1>,<p2>       逗号分隔的目录名列表
//   PUBLISHERS_MODE=include    include（默认，只打包列出的）/ exclude（打包列表之外的）
//
// 不传 PUBLISHERS → 全部启用（向后兼容，现有 pnpm build / pnpm gh 行为不变）
//
// 解析出的 enabledPublishers 会通过 define 注入为每个 publisher 的独立布尔常量 __PUB_<NAME>__，
// 与生成文件 publisherBranches.generated.tsx 内的 glob 守卫配对（见 scripts/generate-publisher-branches.cjs），
// 在构建期消除未启用 publisher 的 glob 分支，真正减小体积。
// ==============================================================================================================

// 内容源从两个根动态扫描（放了 publisher.config.ts 的直接子目录）——公共配置不硬编码任何目录名；
// 与 scripts/content-sources.cjs 的扫描逻辑同源，保证 define 与生成文件内的守卫一致
//   publishers/     纯内容根：非隐藏子目录必须带 publisher.config.ts，缺了直接报错
//   plugins/<id>/   本地插件的目录里放了 publisher.config.ts 的，也算内容源
// 两个根下同名直接报错（__PUB_<NAME>__ 按目录名取，重名会互相覆盖）
const CONTENT_ROOTS = ['publishers', 'plugins'] as const

interface I_ContentSource {
  /** 目录名，也是 __PUB_<NAME>__ 的名字 */
  name: string
  /** 所在的根 */
  root: string
  dir: string
  configPath: string
  /** 报错与日志里用的相对写法（<根>/<名字>/publisher.config.ts） */
  configRel: string
}

/** 目录下的非隐藏子目录名；目录不存在时为空 */
function listVisibleDirs(rootDir: string): string[] {
  if (!fs.existsSync(rootDir)) return []
  return fs.readdirSync(rootDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => entry.name)
}

function scanContentSources(): I_ContentSource[] {
  const sources: I_ContentSource[] = []
  for (const root of CONTENT_ROOTS) {
    const rootDir = path.resolve(import.meta.dirname, root)
    for (const name of listVisibleDirs(rootDir)) {
      const dir = path.join(rootDir, name)
      const configPath = path.join(dir, 'publisher.config.ts')
      const isContent = fs.existsSync(configPath)
      if (!isContent) {
        if (root === 'publishers') {
          throw new Error(`[content-sources] 缺少配置：publishers/${name} 下没有 publisher.config.ts`)
        }
        continue
      }
      if (sources.some(source => source.name === name)) {
        throw new Error(`[content-sources] 两个根下有同名的内容源：${name}（publishers/ 与 plugins/ 里只能留一个）`)
      }
      sources.push({ name, root, dir, configPath, configRel: `${root}/${name}/publisher.config.ts` })
    }
  }
  return sources
}

const contentSources: I_ContentSource[] = scanContentSources()
const ALL_PUBLISHERS: string[] = contentSources.map(source => source.name)
const PUBLISHERS_ENV = (process.env.PUBLISHERS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean)
const PUBLISHERS_MODE = process.env.PUBLISHERS_MODE === 'exclude' ? 'exclude' : 'include'

// 计算启用的 publisher 列表
let enabledPublishers: string[]
if (PUBLISHERS_ENV.length === 0) {
  // 未指定 → 全部启用
  enabledPublishers = [...ALL_PUBLISHERS]
} else if (PUBLISHERS_MODE === 'exclude') {
  enabledPublishers = ALL_PUBLISHERS.filter(p => !PUBLISHERS_ENV.includes(p))
} else {
  // include 模式：只保留列表中存在的合法目录名，避免拼写错误悄悄失效
  enabledPublishers = PUBLISHERS_ENV.filter(p => ALL_PUBLISHERS.includes(p))
}

if (PUBLISHERS_ENV.length > 0) {
  const invalid = PUBLISHERS_ENV.filter(p => !ALL_PUBLISHERS.includes(p))
  if (invalid.length > 0) {
    console.warn(`[publisher-filter] 未知的 publisher 目录名将被忽略：${invalid.join(', ')}（可选值：${ALL_PUBLISHERS.join(', ')}）`)
  }
  console.log(`[publisher-filter] 本次构建启用的 publisher：${enabledPublishers.join(', ') || '（空）'}`)
}

// 单文件模式后处理：把 HTML 里所有外部 SVG/PNG/JPG 引用替换为 base64 data URI，并删除外部文件
function postInlineAssetsPlugin(): Plugin {
  return {
    name: 'post-inline-assets',
    enforce: 'post',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, 'dist-single-html')
      const htmlPath = path.join(distDir, 'index.html')
      if (!fs.existsSync(htmlPath)) return

      let html = fs.readFileSync(htmlPath, 'utf-8')

      const assetsDir = path.join(distDir, 'assets')
      if (!fs.existsSync(assetsDir)) {
        fs.writeFileSync(htmlPath, html)
        return
      }

      const replacedFiles = new Set<string>()
      const mimeMap: Record<string, string> = {
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.ico': 'image/x-icon',
      }

      const walk = (dir: string) => {
        for (const name of fs.readdirSync(dir)) {
          const full = path.join(dir, name)
          const stat = fs.statSync(full)
          if (stat.isDirectory()) {
            walk(full)
            continue
          }
          const ext = path.extname(name).toLowerCase()
          const rel = path.relative(distDir, full).replace(/\\/g, '/')
          // 单文件模式：跳过字体文件（woff2/ttf/woff/eot），太大且不内联
          if (['.woff2', '.woff', '.ttf', '.eot'].includes(ext)) {
            console.log(`[post-inline] skip font: ${rel}`)
            continue
          }
          const mime = mimeMap[ext]
          if (!mime) continue
          const content = fs.readFileSync(full)
          const dataUri = `data:${mime};base64,${content.toString('base64')}`
          // 匹配 ./rel、/rel、rel 三种写法
          const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const re = new RegExp(`(["'\\(])\\.?/?${escaped}(["'\\)])`, 'g')
          const before = html
          html = html.replace(re, `$1${dataUri}$2`)
          if (before !== html) {
            replacedFiles.add(full)
            console.log(`[post-inline] replaced: ${rel} (${(content.length / 1024).toFixed(1)} KB)`)
          }
        }
      }
      walk(assetsDir)

      // 删除 HTML 中所有内联的 woff2 字体 base64（避免单文件体积爆炸）
      const fontRegex = /url\(data:font\/woff2;base64,[A-Za-z0-9+/=]+\)/g
      const fontMatches = html.match(fontRegex)
      if (fontMatches) {
        console.log(`[post-inline] removed ${fontMatches.length} inline woff2 fonts from HTML`)
        html = html.replace(fontRegex, 'url()')
      }

      fs.writeFileSync(htmlPath, html)

      // 删除已经被内联的外部资源文件
      for (const f of replacedFiles) {
        try { fs.unlinkSync(f) } catch { /* ignore */ }
      }
      // 清理空目录：所有路径锚定在 assetsDir 内并校验边界（防路径穿越）；
      // lstat 不跟随符号链接，避免经链接递归到产物目录之外
      const assetsRoot = path.resolve(assetsDir)
      const isInsideAssets = (p: string) => {
        const resolved = path.resolve(p)
        return resolved === assetsRoot || resolved.startsWith(assetsRoot + path.sep)
      }
      const cleanEmpty = (dir: string) => {
        if (!isInsideAssets(dir)) return
        if (!fs.existsSync(dir)) return
        for (const name of fs.readdirSync(dir)) {
          const full = path.join(dir, name)
          if (!isInsideAssets(full)) continue
          if (fs.lstatSync(full).isDirectory()) cleanEmpty(full)
        }
        try {
          if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir)
        } catch { /* ignore */ }
      }
      cleanEmpty(assetsDir)
    },
  }
}

// 单文件模式下：删除 CSS 中所有 @font-face 规则，避免字体文件被 base64 内联进 HTML
function removeFontFacesPlugin(): Plugin {
  return {
    name: 'remove-font-faces',
    enforce: 'post',
    transform(code, id) {
      if (!id.endsWith('.css')) return null
      const cleaned = code.replace(/@font-face\s*\{[^}]*\}/gs, '')
      const removed = (code.match(/@font-face\s*\{/g) || []).length
      if (removed > 0) {
        console.log(`[remove-font-faces] ${id}: removed ${removed} @font-face rules`)
      }
      return { code: cleaned, map: null }
    },
  }
}

// 单文件模式下：拦截所有 SVG import，强制返回 base64 data URI（避免成为外部文件后被丢失）
function inlineSvgPlugin(): Plugin {
  let count = 0
  return {
    name: 'inline-svg-as-data-uri',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source.endsWith('.svg')) {
        // 让 vite 正常解析路径，但保留 raw query 让我们能拦截
        return null
      }
      return null
    },
    transform(_code, id) {
      const cleanId = id.split('?')[0]
      if (!cleanId.endsWith('.svg')) return null
      try {
        const svg = fs.readFileSync(cleanId)
        const base64 = svg.toString('base64')
        const dataUri = `data:image/svg+xml;base64,${base64}`
        count++
        console.log(`[inline-svg] #${count}: ${path.relative(process.cwd(), cleanId)}`)
        return {
          code: `export default ${JSON.stringify(dataUri)}`,
          map: null,
        }
      } catch (e) {
        console.warn(`[inline-svg] failed: ${cleanId}`, e)
        return null
      }
    },
  }
}

interface I_AliasOwner {
  /** 配置所在的目录：alias 里的相对路径以它为基准 */
  dir: string
  configPath: string
  /** 报错与日志里用的相对写法 */
  configRel: string
}

/** 本地插件的清单（plugins/<id>/plugin.config.ts）：只认直接子目录，没有清单的目录不算插件 */
function scanPluginOwners(): I_AliasOwner[] {
  const pluginsRoot = path.resolve(import.meta.dirname, 'plugins')
  return listVisibleDirs(pluginsRoot)
    .map(name => ({
      dir: path.join(pluginsRoot, name),
      configPath: path.join(pluginsRoot, name, 'plugin.config.ts'),
      configRel: `plugins/${name}/plugin.config.ts`,
    }))
    .filter(owner => fs.existsSync(owner.configPath))
}

/** 从一份配置里读出 alias 对象的键值对；没写返回空数组；写了但一条都读不出就报错 */
function readAliasPairs(owner: I_AliasOwner): Array<{ alias: string; target: string }> {
  const configContent = fs.readFileSync(owner.configPath, 'utf-8')

  // 匹配 alias: { "@xxx": "./path", ... }
  const aliasMatch = configContent.match(/alias\s*:\s*\{([^}]*)\}/s)
  if (!aliasMatch) return []

  // 键值两侧的引号单双都认
  const pairRegex = /["'](@[^"']+)["']\s*:\s*["']([^"']+)["']/g
  const pairs: Array<{ alias: string; target: string }> = []
  for (const pairMatch of aliasMatch[1].matchAll(pairRegex)) {
    pairs.push({ alias: pairMatch[1], target: pairMatch[2] })
  }
  if (pairs.length === 0) {
    throw new Error(
      `[alias] 配置错误：${owner.configRel} 中的 alias 对象格式不正确，应为 { "@别名": "./路径" }`
    )
  }
  return pairs
}

/**
 * 读出所有 @短路径 别名。来源两处，规则相同：
 * - 内容源的内容配置 publisher.config.ts（两个根下都算）
 * - 本地插件的清单 plugin.config.ts（plugins/<id>/）
 *
 * 规则：
 * - alias 对象两处都可省；写了就是 { "@别名": "./相对路径" }，键值两侧的引号单双都认
 * - 路径以配置所在的目录为基准解析
 * - 两种冲突直接报错：与静态别名（@dev/@apps 等）重复；被另一份配置先用
 *
 * 这样新增内容源或插件时只需建目录 + 配置，无需修改本文件
 */
function generateContentAliases(): Record<string, string> {
  const aliases: Record<string, string> = {}

  // 静态别名 key 集合（避免与已有的 @dev/@apps 等冲突）
  const staticAliases = new Set([
    '@', '@dev', '@comps', '@apps', '@styles', '@assets',
    '@utils', '@vite-dev', '@api', '@pub-html',
    '@sns', '@pub-utils', '@svg-anim', '@svg-set',
    '@book-svg-tool', '@shadcn', '@books', '@articles',
    '@publishers', '@mdx', '@book-comps',
  ])
  const usedBy = new Map<string, string>()

  // publisher 选择性构建说明：
  // 别名仍为所有内容源与插件注册（注册别名不会增加打包体积，只是路径映射）。
  // 真正的体积控制靠 articlesLoader / PublisherAccountManager / SideList 里的 glob 分支，
  // 那里的 isPublisherEnabled(id) 会被 define 折叠为常量，未启用 publisher 的 glob 整支被 tree-shake。
  // 这里不跳过别名，是为了避免「某处残留的跨 publisher 引用」因别名缺失而在构建期炸掉。

  // 只扫两个根的直接子目录，不递归进入下级
  const owners: I_AliasOwner[] = [
    ...contentSources.map(source => ({ dir: source.dir, configPath: source.configPath, configRel: source.configRel })),
    ...scanPluginOwners(),
  ]
  for (const owner of owners) {
    for (const { alias: aliasName, target: relativePath } of readAliasPairs(owner)) {

      // 冲突检测 1：与静态别名重复
      if (staticAliases.has(aliasName)) {
        throw new Error(
          `[alias] 别名冲突：${owner.configRel} 声明的 ${aliasName} 与静态别名冲突，请修改这份配置`
        )
      }

      // 冲突检测 2：与另一份配置的别名重名
      const usedOwner = usedBy.get(aliasName)
      if (isNotNil(usedOwner)) {
        throw new Error(
          `[alias] 别名冲突：${aliasName} 已被 ${usedOwner} 使用，请修改 ${owner.configRel}`
        )
      }
      usedBy.set(aliasName, owner.configRel)

      // 解析相对路径为绝对路径
      const targetPath = path.resolve(owner.dir, relativePath)
      if (!fs.existsSync(targetPath)) {
        throw new Error(
          `[alias] 路径不存在：${owner.configRel} 中 ${aliasName} 指向的 "${relativePath}" 不存在`
        )
      }

      // 添加精确匹配别名（如 @demo → .../components）
      aliases[aliasName] = targetPath
      console.log(`[alias] ${aliasName} → ${path.relative(import.meta.dirname, targetPath)}`)

      // 如果目标路径是目录，同时添加 /* 前缀匹配别名（如 @demo/xxx → .../components/xxx）
      const stat = fs.statSync(targetPath)
      if (stat.isDirectory()) {
        const wildcardAlias = `${aliasName}/*`
        aliases[wildcardAlias] = targetPath
        console.log(`[alias] ${wildcardAlias} → ${path.relative(import.meta.dirname, targetPath)}`)
      }
    }
  }

  return aliases
}

// ══════════════════════════════ 共享构建语义 ══════════════════════════════
// 以下三块被浏览器构建（本文件）与预渲染 SSR 构建（vite.prerender.config.ts）共同
// 消费——别名/define/扩展名必须同源，否则预渲染产物与浏览器树分叉

// ============================================ 纯 Web 构建的纯净闸门 ============================================
//
// 桌面能力只在桌面构建（DESKTOP=true）里存在：应用代码只认识接缝 src/dev/desktop/index.ts，
// 接缝在 __DESKTOP__ 守卫后动态引入 ./runtime；纯 Web 构建里 __DESKTOP__ 恒为 false，分支随构建裁掉。
// 「裁掉」是打包器的行为，保证不靠它——非桌面构建在这里检查产物模块图：
// 出现桌面运行时（接缝文件除外）或 Tauri 包即构建失败。新增桌面能力的落点见接缝文件头注释。

const DESKTOP_SEAM = '/src/dev/desktop/index.ts'

/** 非桌面构建启用：产物模块图里不得出现桌面运行时（接缝除外）与 Tauri 包 */
function webPurityGatePlugin(): Plugin {
  const isDesktopModule = (id: string): boolean =>
    id.includes('@tauri-apps/') || (id.includes('/src/dev/desktop/') && !id.endsWith(DESKTOP_SEAM))
  return {
    name: 'web-purity-gate',
    apply: 'build',
    generateBundle(_options, bundle) {
      const offenders = new Set<string>()
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        for (const id of Object.keys(output.modules)) {
          if (isDesktopModule(id)) offenders.add(id)
        }
      }
      if (offenders.size > 0) {
        throw new Error(`[web-purity] 纯 Web 构建混入了桌面专属模块：\n${[...offenders].join('\n')}`)
      }
    },
  }
}

// 构建期常量：每个 publisher 一个布尔字面量（配合 glob 守卫做 tree-shake，见文件头注释）
export const publisherDefines: Record<string, string> = Object.fromEntries(
  ALL_PUBLISHERS.map(name => [
    `__PUB_${name.toUpperCase()}__`,
    JSON.stringify(enabledPublishers.includes(name)),
  ])
)

// 路径别名总表（静态别名 + 扫描出来的别名）
export const resolveAliasMap: Record<string, string> = {
  "@": path.resolve(import.meta.dirname, "./src"),
  "@dev": path.resolve(import.meta.dirname, "./src/dev"),
  "@comps": path.resolve(import.meta.dirname, "./src/dev/components"),
  "@apps": path.resolve(import.meta.dirname, "./src/dev/apps"),
  "@styles": path.resolve(import.meta.dirname, "./src/dev/styles"),
  "@assets": path.resolve(import.meta.dirname, "./src/dev/assets"),
  "@utils": path.resolve(import.meta.dirname, "./src/dev/utils"),
  "@vite-dev": path.resolve(import.meta.dirname, "./src/dev/utils/vite-dev"),
  "@api": path.resolve(import.meta.dirname, "./src/dev/api"),
  "@pub-html": path.resolve(import.meta.dirname, "./src/dev/pubComponents/PureHTML"),
  "@sns": path.resolve(import.meta.dirname, "./src/dev/pubComponents/SnsTemplate"),
  "@pub-utils": path.resolve(import.meta.dirname, "./src/dev/pubUtils"),
  "@svg-anim": path.resolve(import.meta.dirname, "./src/dev/pubUtils/genSvgAnimate"),
  "@svg-set": path.resolve(import.meta.dirname, "./src/dev/pubUtils/genSvgAnimate/set"),
  "@book-svg-tool": path.resolve(import.meta.dirname, "./src/books/SvgToolFunctions"),
  "@shadcn": path.resolve(import.meta.dirname, "./src/dev/shadcn"),
  "@books": path.resolve(import.meta.dirname, "./src/books"),
  "@articles": path.resolve(import.meta.dirname, "./src/articles"),
  "@publishers": path.resolve(import.meta.dirname, "./publishers"),
  "@mdx": path.resolve(import.meta.dirname, "./src/dev/components/mdx"),
  "@book-comps": path.resolve(import.meta.dirname, "./src/dev/components/bookComponents"),
  // 内容源的内容配置与本地插件的清单里声明的 @短路径 别名
  ...generateContentAliases(),
  path: "path-browserify",
}

// 模块解析扩展名（books 内容含 .md/.mdx）
export const moduleExtensions = [".ts", ".tsx", ".js", ".jsx", ".mdx", ".md"]

// 静态资源（图片、字体等）的产物命名。浏览器构建与预渲染 SSR 构建（vite.prerender.config.ts）
// 必须共用：预渲染会把资源的 URL 写进 HTML，两边各自起名时同一文件路径不同（曾是
// assets/png/x.png 对 assets/x.png），水合时 src 对不上——React 不改写这类属性，
// 页面上留下的是预渲染那条取不到的路径
export const assetFileNames = "assets/[ext]/[name]-[hash][extname]"

// https://vitejs.dev/config/
/**
 * 套件的内容插件：MDX 编译（构建期高亮）+ 书文件夹注册。
 * 浏览器构建与预渲染 SSR 构建共用同一份（含同一份书清单）——
 * 两棵树必须同源，水合才能对齐；各自声明就会漂移（曾漂移过一次）。
 */
export const suiteContentPlugins: ReturnType<typeof expubMdx> = [
  ...expubMdx(),
  exBookGo({
    books: [
      'src/books/UserDocument',
      'src/books/SvgToolFunctions',
      'src/books/SvgComponentsDoc',
    ],
  }),
]

const mainConfig = defineConfig({
  // 统一使用相对路径，兼容所有部署平台（GitHub Pages、Cloudflare、Netlify、Vercel）
  // 无论部署到子路径还是根域名，资源引用都能正确解析
  // GitHub Pages 子路径模式用绝对路径（站点部署在 guohub8080.github.io/expubgo/）
  // 注意：根域镜像用绝对 '/'（预渲染产生的嵌套目录页在 './' 相对基准下资源会解析错层；
  // 仅单文件模式保留 './'，它离线 file:// 直开且不产生嵌套页）
  base: isGitHubPages ? '/expubgo/' : (isSingleFile ? './' : '/'),
  // 不清屏：pnpm tauri dev 时 Vite 日志与 Tauri 壳的输出同在一个终端，清屏会吞掉后者
  clearScreen: false,
  // 注入构建期常量：为每个 publisher 注入独立的布尔字面量 __PUB_<NAME>__。
  // 关键：必须用「布尔常量直接判断」，不能用 Array.includes()——
  // rollup/terser 会把 `false ? glob : {}` 整支消除（tree-shake），
  // 但不会折叠 `["p1"].includes("p2")` 这种运行时方法调用。
  // __SINGLE_FILE__：路由器协议开关（真路径 vs hash，见 src/dev/router/index.tsx）
  // __DESKTOP__：构建目标是否为桌面版（见 src/dev/desktop/index.ts；预渲染配置里同步定义为 false）
  define: {
    ...publisherDefines,
    __SINGLE_FILE__: JSON.stringify(isSingleFile),
    __DESKTOP__: JSON.stringify(isDesktop),
  },
  plugins: [
    isSingleFile && removeFontFacesPlugin(),
    isSingleFile && inlineSvgPlugin(),
    // 纯 Web 构建不得带入桌面专属代码（桌面构建自己需要它，故只在非桌面构建启用）
    !isDesktop && webPurityGatePlugin(),
    react(),
    tailwindcss(),
    ...suiteContentPlugins,
    isProduction && terser(), // 只在生产环境下使用 terser 压缩
    isSingleFile && viteSingleFile({
      // 只内联 JS 和 CSS，图片字体等资源保留为外部文件
      inlinePattern: ['**/*.css', '**/*.js'],
    }),
    isSingleFile && postInlineAssetsPlugin(),
  ],
  // Worker 配置
  worker: {
    format: 'es',
  },
  resolve: {
    // link: 走 realpath，包内 dist 对 react/react-dom 的裸导入会解析到包自己的
    // node_modules（第二实例 → hooks 报错）；dedupe 强制整树单实例
    // （@guohub8080/expub-tool/xray 起，包首次带 React 代码）
    // react-router 同理：套件的壳/书页用 useMatches 等路由 hook，第二实例会让它们
    // 报「must be used within a data router」——生产白屏、预渲染整页失败
    // （dev 模式解析方式不同不暴露）。预渲染配置的 dedupe 必须与这里保持一致
    dedupe: ["react", "react-dom", "react-router"],
    alias: resolveAliasMap,
    extensions: moduleExtensions
  },

  // 开发环境配置
  server: {
    // 固定端口：避免 vite 自动顺延（5173→5174→...）导致 cloudflared/书签/文档里的 URL 失效
    // strictPort: 端口被占直接报错，配合 dev 脚本里的 lsof 强杀，保证始终是 6768
    // （logiguo 用 6868、guookcase 用 6767；三个项目同时 dev 时互不干扰）
    port: 6768,
    strictPort: true,
    host: true, // 允许局域网访问（手机同 WiFi 测试 + cloudflared tunnel）
    // 允许通过 cloudflared tunnel 绑定的域名访问（Vite 默认只允许 localhost，会 403）
    allowedHosts: ['dev.guohub.top'],
    // 文件监听不走 fsevents 原生绑定：在这台 macOS 27 上它把改动事件压后 15–30 秒才送（有时更久），
    // 表现为「改完要等半分钟才热更新、像是监听失效」；逐文件的 fs.watch 是即时的（2026-12-07 实测：
    // fsevents 绑定 14–15 秒、逐文件 0.3 秒）。只影响 macOS，别的平台本来就不走它
    watch: {
      useFsEvents: false,
    },
    // ══════ 【临时注释 2026-10-06】微信图代理——纯插件模式测试②（全链路关闭），看完还原 ══════
    // 还原：删除本标记块，恢复下方 proxy 块的注释即可
    // proxy: {
    //   '/api/wechat-img': {
    //     target: 'https://mmbiz.qpic.cn',
    //     changeOrigin: true,
    //     rewrite: (path) => path.replace(/^\/api\/wechat-img/, ''),
    //     configure: (proxy) => {
    //       proxy.on('proxyReq', (proxyReq) => {
    //         proxyReq.setHeader('Referer', 'https://mp.weixin.qq.com/')
    //       })
    //     },
    //   }
    // }
  },

  build: {
    // 产物目录：构建命令经 BUILD_OUT_DIR 注入平台专属目录（github-pages/
    // cloudflare-pages/netlify/vercel，见 package.json 的 build:* 系列）；
    // 缺省 dist（本地调试用中性目录），单文件模式独占 dist-single-html
    outDir: defaultTo(process.env.BUILD_OUT_DIR, isSingleFile ? "dist-single-html" : "dist"),
    minify: isProduction,
    // 单文件模式：用函数强制内联所有资源（包括 SVG，覆盖 Vite 默认排除 SVG 的行为）
    assetsInlineLimit: isSingleFile
      ? function (filePath, content) { return content.length < 100 * 1024 }
      : 4096,
    rollupOptions: {
      output: {
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames,

        // 单文件模式：合并动态 import，关闭手动拆包
        ...(isSingleFile ? {
          inlineDynamicImports: true,
          manualChunks: undefined,
        } : {
          // 将第三方依赖库单独打包成一个文件
          // vite 8(rolldown) 只收函数形 manualChunks（对象形报 "manualChunks is not a function"）：
          // 按 module.id 命中包名归组，未命中的返回 undefined 走默认拆包
          manualChunks: (id: string) => {
            if (id.includes('node_modules')) {
              if (/[\\/](react|react-dom|scheduler|react-use)[\\/]/.test(id)) return 'react'
              if (/[\\/](es-toolkit|ramda|ahooks)[\\/]/.test(id)) return 'baseTool'
              if (/[\\/]dayjs[\\/]/.test(id)) return 'dayjs'
              if (/[\\/](monaco-editor|@monaco-editor)[\\/]/.test(id)) return 'monaco'
            }
            return undefined
          }
        })
      }
    },
    commonjsOptions: {
      exclude: ['ckeditor/*'],
    },
  }
})

export default mainConfig

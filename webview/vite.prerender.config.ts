import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import {
  assetFileNames,
  publisherDefines,
  resolveAliasMap,
  moduleExtensions,
  suiteContentPlugins,
} from './vite.config.ts'

// SSR 别名 = 共享别名去掉浏览器专属项：path 在 Node 是内建模块，
// 浏览器构建的 path→path-browserify 映射在 SSR 里反而会把内建导入改写坏
const ssrAliasMap: Record<string, string> = { ...resolveAliasMap }
delete ssrAliasMap.path

/**
 * 预渲染 SSR 构建配置——把 scripts/prerender/entry.server.tsx 打包成可在 Node
 * 里直接 import 的 ESM（node_modules/.prerender/entry.server.mjs），由
 * scripts/prerender.mjs 驱动逐路径渲染。
 *
 * 与浏览器构建共享别名/publisher define/扩展名/套件内容插件/资源命名（vite.config.ts 导出），
 * 两棵树必须同源，水合才能对齐。外框见 src/dev/AppFrame.tsx（两端渲染同一棵树）。
 * 不含：tailwind（SSR 不产 CSS，样式由浏览器 HTML 的 <link> 提供）、
 * terser/singlefile（仅浏览器产物）。
 */
// base 与浏览器构建同源（GH Pages 子路径 / 根域）：否则静态资源前缀两侧不一致
const isGitHubPages = process.env.GITHUB_PAGES === 'true'

export default defineConfig({
  base: isGitHubPages ? '/expubgo/' : '/',
  // __DESKTOP__ 必须定义：应用模块在顶层读它（导航栏、面板入口），不定义则 Node 端求值抛 ReferenceError。
  // 预渲染只服务 Web 部署，恒为 false（桌面构建不走预渲染）
  define: { ...publisherDefines, __DESKTOP__: 'false' },
  plugins: [react(), ...suiteContentPlugins],
  resolve: {
    // dedupe 与浏览器构建同源必抄：expub-tool（link 包）的 react 会解析到它自己
    // node_modules 的另一份（双实例 → hooks 报 null），强制整树单实例
    // 与浏览器构建同源：react / react-dom / react-router 三者都强制单实例
    dedupe: ['react', 'react-dom', 'react-router'],
    alias: ssrAliasMap,
    extensions: moduleExtensions,
  },
  ssr: {
    // 全量打包依赖（仅 Node 内建模块外部化）：大量前端 ESM 包内部用目录导入/
    // 无扩展名导入（react-icons、react-syntax-highlighter 等），Node 运行时
    // 一律解析不了，外部化就炸——统一打进包内由构建器解析，一劳永逸
    noExternal: true,
  },
  build: {
    ssr: path.resolve(import.meta.dirname, 'scripts/prerender/entry.server.tsx'),
    outDir: path.resolve(import.meta.dirname, 'node_modules/.prerender'),
    emptyOutDir: true,
    minify: false,
    reportCompressedSize: false,
    rollupOptions: {
      output: {
        format: 'es',
        entryFileNames: 'entry.server.mjs',
        // 与浏览器构建同源：预渲染写进 HTML 的资源 URL 必须和浏览器端算出的一致
        assetFileNames,
      },
    },
  },
  logLevel: 'warn',
})

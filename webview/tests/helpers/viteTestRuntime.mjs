import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { isFunction, isNil, isNotNil, isPlainObject } from 'es-toolkit/predicate'
import { defaultTo } from 'es-toolkit/compat'

const HELPERS_DIR = path.dirname(fileURLToPath(import.meta.url))
export const WEBVIEW_ROOT = path.resolve(HELPERS_DIR, '../..')

const DESKTOP_MOCK_STORE_KEY = '__EXPUBGO_TEST_DESKTOP_HANDLERS__'

function getDesktopMockStore() {
  const host = globalThis
  if (!isPlainObject(host[DESKTOP_MOCK_STORE_KEY])) {
    host[DESKTOP_MOCK_STORE_KEY] = {}
  }
  return host[DESKTOP_MOCK_STORE_KEY]
}

function createBaseAliasMap() {
  return {
    '@': path.resolve(WEBVIEW_ROOT, 'src'),
    '@dev': path.resolve(WEBVIEW_ROOT, 'src/dev'),
    '@comps': path.resolve(WEBVIEW_ROOT, 'src/dev/components'),
    '@apps': path.resolve(WEBVIEW_ROOT, 'src/dev/apps'),
    '@styles': path.resolve(WEBVIEW_ROOT, 'src/dev/styles'),
    '@assets': path.resolve(WEBVIEW_ROOT, 'src/dev/assets'),
    '@utils': path.resolve(WEBVIEW_ROOT, 'src/dev/utils'),
    '@vite-dev': path.resolve(WEBVIEW_ROOT, 'src/dev/utils/vite-dev'),
    '@api': path.resolve(WEBVIEW_ROOT, 'src/dev/api'),
    '@shadcn': path.resolve(WEBVIEW_ROOT, 'src/dev/shadcn'),
    '@books': path.resolve(WEBVIEW_ROOT, 'src/books'),
    '@mdx': path.resolve(WEBVIEW_ROOT, 'src/dev/components/mdx'),
    '@book-comps': path.resolve(WEBVIEW_ROOT, 'src/dev/components/bookComponents'),
  }
}

/**
 * 创建轻量级 Vite SSR 模块加载器，用于在 node:test 中直接导入 webview/src 下的 TS 模块。
 * - 不加载完整 vite.config.ts（跳过 Tailwind/MDX/书页扫描），启动在百毫秒级。
 * - 支持按需注入 @dev/desktop 虚拟桩模块，隔离 Tauri 原生通道。
 */
export async function createViteTestRuntime(options = {}) {
  const isDesktop = defaultTo(options.isDesktop, false)
  const isMockDesktop = defaultTo(options.isMockDesktop, false)
  const runtimeId = `rt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const virtualDesktopId = `\0expubgo-test:desktop:${runtimeId}`

  const textCalls = []
  const formCalls = []
  let textHandler = async () => null
  let formHandler = async () => null

  const desktopStub = {
    get textCalls() {
      return textCalls
    },
    get formCalls() {
      return formCalls
    },
    setTextHandler(fn) {
      textHandler = isFunction(fn) ? fn : async () => null
    },
    setFormHandler(fn) {
      formHandler = isFunction(fn) ? fn : async () => null
    },
    reset() {
      textCalls.length = 0
      formCalls.length = 0
      textHandler = async () => null
      formHandler = async () => null
    },
  }

  const store = getDesktopMockStore()
  if (isMockDesktop) {
    store[runtimeId] = {
      isDesktop,
      async fetchHttpTextDesktop(url, init) {
        textCalls.push({ url, init })
        return textHandler(url, init)
      },
      async fetchHttpFormDesktop(url, init) {
        formCalls.push({ url, init })
        return formHandler(url, init)
      },
    }
  }

  const plugins = []
  const desktopDir = path.resolve(WEBVIEW_ROOT, 'src/dev/desktop')
  const desktopIndex = path.join(desktopDir, 'index.ts')
  if (isMockDesktop) {
    plugins.push({
      name: 'expubgo-test-desktop-mock',
      enforce: 'pre',
      resolveId(source) {
        if (source === '@dev/desktop' || source === desktopDir || source === desktopIndex) {
          return virtualDesktopId
        }
        return void 0
      },
      load(id) {
        if (id !== virtualDesktopId) return void 0
        return `
          const bridge = globalThis[${JSON.stringify(DESKTOP_MOCK_STORE_KEY)}][${JSON.stringify(runtimeId)}];
          export const IS_DESKTOP = bridge.isDesktop;
          export const isDesktopRuntime = () => bridge.isDesktop;
          export const loadDesktopRuntime = async () => null;
          export const fetchHttpTextDesktop = (url, init) => bridge.fetchHttpTextDesktop(url, init);
          export const fetchHttpBytesDesktop = async () => null;
          export const fetchHttpFormDesktop = (url, init) => bridge.fetchHttpFormDesktop(url, init);
          export const saveFileDesktop = async () => null;
          export const copyImageDesktop = async () => null;
        `
      },
    })
  }

  const server = await createServer({
    root: WEBVIEW_ROOT,
    configFile: false,
    logLevel: 'error',
    server: {
      middlewareMode: true,
      hmr: false,
      ws: false,
      watch: null,
    },
    optimizeDeps: {
      noDiscovery: true,
    },
    define: {
      __DESKTOP__: JSON.stringify(isDesktop),
      __SINGLE_FILE__: 'false',
    },
    resolve: {
      alias: createBaseAliasMap(),
      extensions: ['.ts', '.tsx', '.js', '.jsx'],
    },
    plugins,
  })

  return {
    desktopStub,
    async load(specifier) {
      return server.ssrLoadModule(specifier)
    },
    async close() {
      const current = store[runtimeId]
      if (isNotNil(current)) {
        delete store[runtimeId]
      }
      if (isNotNil(server) && isNil(server.httpServer)) {
        await server.close()
        return
      }
      await server.close()
    },
  }
}

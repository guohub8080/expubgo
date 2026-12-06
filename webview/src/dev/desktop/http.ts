/**
 * 桌面侧跨域请求：走官方 http 插件（Rust 侧发出，绕开网页视图的 CORS 限制）。
 * 允许的目标范围在 capabilities http:default 里声明（当前仅微信接口域名 api.weixin.qq.com）。
 * 只能经接缝（@dev/desktop）的守卫动态引入，不得被应用代码直接 import。
 */
export async function desktopHttpText(url: string, init?: { method?: string; body?: string }): Promise<string> {
  const { fetch: pluginFetch } = await import('@tauri-apps/plugin-http')
  const response = await pluginFetch(url, {
    method: init?.method ?? 'GET',
    body: init?.body,
    headers: init?.body ? { 'content-type': 'application/json' } : undefined,
  })
  return response.text()
}

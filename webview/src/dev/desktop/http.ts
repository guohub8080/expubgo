/**
 * 桌面侧跨域请求：走官方 http 插件（Rust 侧发出，绕开网页视图的 CORS 限制）。
 * 允许的目标范围在 capabilities http:default 里声明（当前仅微信接口域名 api.weixin.qq.com）。
 * 只能经接缝（@dev/desktop）的守卫动态引入，不得被应用代码直接 import。
 */
/** 一次跨域请求的公共部分：默认 GET，带请求体即按 JSON 发 */
async function send(url: string, init?: { method?: string; body?: string }) {
  const { fetch: pluginFetch } = await import('@tauri-apps/plugin-http')
  return pluginFetch(url, {
    method: init?.method ?? 'GET',
    body: init?.body,
    headers: init?.body ? { 'content-type': 'application/json' } : undefined,
  })
}

export async function desktopHttpText(url: string, init?: { method?: string; body?: string }): Promise<string> {
  const response = await send(url, init)
  return response.text()
}

/** 取二进制响应（素材图片等）：响应不成功（4xx/5xx）返回 null */
export async function desktopHttpBytes(url: string, init?: { method?: string; body?: string }): Promise<{ data: Uint8Array; contentType: string } | null> {
  const response = await send(url, init)
  if (!response.ok) return null
  const contentType = response.headers.get('content-type')
  return { data: new Uint8Array(await response.arrayBuffer()), contentType: contentType === null ? '' : contentType }
}

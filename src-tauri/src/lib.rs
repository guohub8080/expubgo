//! ExPubGo 桌面壳：窗口、插件注册与桌面命令都从这里出发。
//! 网页内容在 webview/（独立构建），产物经 tauri.conf.json 的 frontendDist 嵌入应用。

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    // 外链交给系统浏览器：应用里的 target="_blank" 不应把主窗口导航走
    .plugin(tauri_plugin_opener::init())
    // 跨域请求走 Rust 侧发出（微信配置页验证凭据用）；放行范围在 capabilities http:default
    .plugin(tauri_plugin_http::init())
    // 保存文件走系统的「存储为」对话框；选中的路径由对话框插件自己加进文件插件的作用域，
    // 所以文件权限只要放行写命令、不必预先写死目录
    .plugin(tauri_plugin_dialog::init())
    // 往对话框选中的位置写文件（封面制作保存本地）
    .plugin(tauri_plugin_fs::init())
    // 图片写进系统剪贴板（封面制作复制到剪贴板）
    .plugin(tauri_plugin_clipboard_manager::init())
    .on_window_event(|window, event| {
      // macOS 关窗只隐藏：关掉后应用留在程序坞，点图标时经 RunEvent::Reopen 原样恢复（页面状态不丢）；退出走 Cmd+Q。
      // Linux / Windows 无程序坞 Reopen 事件且无系统托盘，隐藏会留下无法唤回的后台进程，直接正常关闭。
      #[cfg(target_os = "macos")]
      if let tauri::WindowEvent::CloseRequested { api, .. } = event {
        api.prevent_close();
        let _ = window.hide();
      }
      #[cfg(not(target_os = "macos"))]
      let _ = (window, event);
    })
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      // macOS 藏掉系统红绿灯：窗口保留 Overlay 标题栏样式（圆角、阴影、backgroundColor 都还在），
      // 只把三枚标准按钮藏起来——窗口控制由页面导航栏右缘的自绘条负责（runtime.ts）。
      #[cfg(target_os = "macos")]
      {
        use objc2_app_kit::NSWindowButton;
        let buttons = [
          NSWindowButton::CloseButton,
          NSWindowButton::MiniaturizeButton,
          NSWindowButton::ZoomButton,
        ];
        for window in app.webview_windows().values() {
          if let Ok(ns_window) = window.ns_window() {
            let ns_window = ns_window as *mut objc2_app_kit::NSWindow;
            if let Some(ns_window) = unsafe { ns_window.as_ref() } {
              for button in buttons {
                if let Some(button) = ns_window.standardWindowButton(button) {
                  button.setHidden(true);
                }
              }
            }
          }
        }
      }
      // Linux / Windows 不支持 macOS 专属的 titleBarStyle: Overlay，默认会保留 GTK / Win32 原生标题栏，
      // 与页面导航栏右缘的自绘 windowControls 叠成双标题栏；非 macOS 在 setup 中关闭原生边框。
      #[cfg(not(target_os = "macos"))]
      {
        for window in app.webview_windows().values() {
          let _ = window.set_decorations(false);
        }
      }
      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|app, event| {
      // 点程序坞图标时没有可见窗口（关过窗、或都最小化了）→ 把窗口找回来
      #[cfg(target_os = "macos")]
      if let tauri::RunEvent::Reopen {
        has_visible_windows: false,
        ..
      } = event
      {
        for window in app.webview_windows().values() {
          let _ = window.unminimize();
          let _ = window.show();
          let _ = window.set_focus();
        }
      }
    });
}

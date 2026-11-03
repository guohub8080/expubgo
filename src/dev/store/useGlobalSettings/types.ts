/**
 * 站点残余全局设置：只剩 lastVisitedUrl（回上次页面）。
 *
 * 其余全部收编套件设置线：主题（./tokens）、背景（./background）、
 * 字体（./webfont）、navbar（./layout）、书页几何（./exbookgo）。
 */
export interface GlobalSettingsState {
  /** 上次访问路径；MainLayout 记录，启动时可跳回。 */
  lastVisitedUrl: string;
  setLastVisitedUrl: (url: string) => void;
}

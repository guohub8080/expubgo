/**
 * 站点级 webfont 实例（消费 @guohub8080/expub-suitekit/webfont）。
 * 挂载给 <ExPubProvider webfontKit={webfont}> 统一管理持久化与按族懒加载。
 */
import { createWebfontKit } from '@guohub8080/expub-suitekit/webfont';

export const webfont = createWebfontKit({
  catalogFilter: {
    exclude: ['syht-jp-v', 'syst-jp-v', 'gentium-book-plus'],
  },
});

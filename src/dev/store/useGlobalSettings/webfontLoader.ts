/**
 * 本地适配层（suitekit link 测试）
 *
 * 字体实例统一由 src/dev/siteWebfont.ts 创建；这里只保留原有的
 * ensureWebfont 导出，避免设置页和业务调用点大改。
 */
import { webfont } from '@dev/siteWebfont.ts';

export const ensureWebfont = webfont.ensureWebfont;

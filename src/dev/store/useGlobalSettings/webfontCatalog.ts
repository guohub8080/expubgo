/**
 * 兼容层：字体目录改由站点 webfont kit 提供。
 *
 * kit 已应用 guohub-suitekit.config.json 的 catalogFilter；
 * FontSelect 继续从这里拿分组即可。
 */
import { webfont } from '@dev/siteWebfont.ts';

export const catalogByCategory = webfont.catalogByCategory;

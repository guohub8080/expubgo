/**
 * 站点级 webfont 实例。
 *
 * 声明配置在仓库根 guohub-suitekit.config.json；运行时函数/派生值留在这里。
 * 目前通过本地 pnpm link 使用 @guohub8080/guohub-suitekit，尚未写入 package.json。
 */
import rawConfig from '../../guohub-suitekit.config.json';
import { createWebfontKit } from '@guohub8080/guohub-suitekit/webfont';
import type { SiteWebfontConfig } from '@guohub8080/guohub-suitekit/webfont';

const config = rawConfig.webfont as unknown as SiteWebfontConfig;

export const webfont = createWebfontKit(config);

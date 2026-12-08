#!/usr/bin/env node
/**
 * 生成「按内容源拆分的 import.meta.glob 分支」模块
 *
 * 为什么需要生成：import.meta.glob 第一参数必须是静态字面量（不能插变量），
 * 而按内容源拆分 glob + __PUB_<NAME>__ 守卫是选择性构建（tree-shake）的前提。
 * 把含真实目录名的分支代码放进本生成文件（gitignore，仅本地/CI 现场生成），
 * 公开源码（articlesLoader / SideList / PublisherAccountManager）只 import 本模块的导出，全程零目录名。
 *
 * 内容源的扫描在 content-sources.cjs：两个根——publishers/，以及 plugins/ 下放了 publisher.config.ts 的目录
 * （插件顺带是内容源）。本地插件那一页不经过这里：它用通配 glob 发现，不需要按名字分支
 * （见 src/dev/plugins/pluginsLoader.tsx）。
 *
 * 生成物：src/dev/articles/publisherBranches.generated.tsx 与 src/dev/articles/articleSources.generated.ts
 * - 没有内容源（CI / 全新 clone）时生成空对象版本，保证构建链可跑
 */

const fs = require('fs')
const path = require('path')
const { scanContentSources } = require('./content-sources.cjs')

const PROJECT_ROOT = path.resolve(__dirname, '..')
const OUT_PATH = path.join(PROJECT_ROOT, 'src/dev/articles/publisherBranches.generated.tsx')
// 第二份产物：JSX 文章源清单。两个消费方：「源 → 文章对象」的转换脚本（scripts/build-articles.mjs，
// 静态引入）与壳子的 XRay 透视模式（开发环境经动态引入，生产构建不进包）。
// 壳子运行时不静态引用它，所以单独成文件，不混进上面那份
const SOURCES_OUT_PATH = path.join(PROJECT_ROOT, 'src/dev/articles/articleSources.generated.ts')

const sources = scanContentSources(PROJECT_ROOT)
const constName = (name) => `__PUB_${name.toUpperCase()}__`
/** 模块路径里的目录：/publishers/<名字> 或 /plugins/<名字> */
const dirOf = (source) => `/${source.root}/${source.name}`

let body
if (sources.length === 0) {
  body = `// 本地没有内容源（CI / 全新 clone）：全部导出为空对象
export const publisherConfigModules: Record<string, unknown> = {}
export const publisherArticleJsonModules: Record<string, unknown> = {}
export const publisherImageModules: Record<string, string> = {}
`
} else {
  const declares = sources.map((source) => `declare const ${constName(source.name)}: boolean`).join('\n')
  const configBranches = sources
    .map((source) => `  ...(${constName(source.name)} ? import.meta.glob('${dirOf(source)}/publisher.config.ts', { eager: true }) : {}),`)
    .join('\n')
  // 文章只认 index.json（文章对象）；JSX/MDX 源文件不再被扫描——书写期的源码经转换才成为文章
  const articleBranches = sources
    .map((source) => `  ...(${constName(source.name)}\n    ? import.meta.glob('${dirOf(source)}/**/index.json', { eager: true, import: 'default' }) as Record<string, unknown>\n    : {}),`)
    .join('\n')
  const imageBranches = sources
    .map((source) => `  ...(${constName(source.name)} ? import.meta.glob('${dirOf(source)}/**/*.{png,jpg,jpeg,svg,gif,webp}', { eager: true, import: 'default' }) as Record<string, string> : {}),`)
    .join('\n')

  body = `// 选择性构建守卫（vite define 同源注入，勿手改）
${declares}

/** 各内容源的 publisher.config.ts 模块（key 为 /<根>/<名字>/publisher.config.ts） */
export const publisherConfigModules: Record<string, unknown> = {
${configBranches}
}

/** 各内容源的文章对象文件（key 为文件路径，value 为文章对象） */
export const publisherArticleJsonModules: Record<string, unknown> = {
${articleBranches}
}

/** 各内容源的图片资源（key 为文件路径，value 为构建后 URL） */
export const publisherImageModules: Record<string, string> = {
${imageBranches}
}
`
}

const header = `// ⚠️ 自动生成（scripts/generate-publisher-branches.cjs）——勿手改、勿提交（已 gitignore）
// 含本地内容源真实目录名，仅存在于本地磁盘 / CI 构建现场。
`

const sourceConfigType = '{ publisherId: string; articleDir?: string }'
const sourceLoaderType = '() => Promise<unknown>'
let sourcesBody
if (sources.length === 0) {
  sourcesBody = `// 本地没有内容源（CI / 全新 clone）：publisher 两项导出为空对象
export const publisherSourceConfigModules: Record<string, { default: ${sourceConfigType} }> = {}
export const publisherArticleSourceModules: Record<string, ${sourceLoaderType}> = {}
export const exampleArticleSourceModules: Record<string, ${sourceLoaderType}> = import.meta.glob('./examples/**/index.tsx') as Record<string, ${sourceLoaderType}>
`
} else {
  const declares = sources.map((source) => `declare const ${constName(source.name)}: boolean`).join('\n')
  const configBranches = sources
    .map((source) => `  ...(${constName(source.name)} ? import.meta.glob('${dirOf(source)}/publisher.config.ts', { eager: true }) as Record<string, { default: ${sourceConfigType} }> : {}),`)
    .join('\n')
  // JSX 文章源：懒加载，用时才取模块
  const sourceBranches = sources
    .map((source) => `  ...(${constName(source.name)} ? import.meta.glob('${dirOf(source)}/**/index.tsx') as Record<string, ${sourceLoaderType}> : {}),`)
    .join('\n')

  sourcesBody = `// 选择性构建守卫（vite define 同源注入，勿手改）
${declares}

/** 各内容源的配置模块（key 为 /<根>/<名字>/publisher.config.ts） */
export const publisherSourceConfigModules: Record<string, { default: ${sourceConfigType} }> = {
${configBranches}
}

/** 各内容源的 JSX 文章源（key 为文件路径，value 为动态 import） */
export const publisherArticleSourceModules: Record<string, ${sourceLoaderType}> = {
${sourceBranches}
}

/** 内置示例的 JSX 文章源（key 为相对 src/dev/articles 的路径） */
export const exampleArticleSourceModules: Record<string, ${sourceLoaderType}> = import.meta.glob('./examples/**/index.tsx') as Record<string, ${sourceLoaderType}>
`
}

fs.writeFileSync(OUT_PATH, header + body + '\n')
fs.writeFileSync(SOURCES_OUT_PATH, header + sourcesBody + '\n')
console.log(`[gen-pub-branches] ${path.relative(PROJECT_ROOT, OUT_PATH)}（${sources.length} 个内容源）`)
console.log(`[gen-pub-branches] ${path.relative(PROJECT_ROOT, SOURCES_OUT_PATH)}`)

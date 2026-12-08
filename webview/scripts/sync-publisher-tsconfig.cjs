#!/usr/bin/env node
/**
 * 自动更新 tsconfig.publisher.json 的 paths（tsconfig.app.json 与 tsconfig.json 都 extends 它）
 *
 * paths = 静态别名 + 扫描出来的别名。别名来自两处：内容配置 publisher.config.ts 与本地插件清单 plugin.config.ts，
 * 两处都可省；扫描与冲突规则在 content-sources.cjs，与 vite.config.ts 的别名表同源
 * （静态别名要同时改这里的 STATIC_PATHS 与 vite.config.ts）。
 *
 * tsconfig.publisher.json 是 gitignore 的生成物：CI / 全新 clone 上不存在，由本脚本现场生成——
 * 没有内容源与插件时就是纯静态别名。
 */

const fs = require('fs')
const path = require('path')
const { collectAliases } = require('./content-sources.cjs')

const PROJECT_ROOT = path.resolve(__dirname, '..')
const TSCONFIG_PATH = path.join(PROJECT_ROOT, 'tsconfig.publisher.json')

// 需要保留的非内容源路径别名
const STATIC_PATHS = {
  "@/*": ["./src/*"],
  "@dev/*": ["./src/dev/*"],
  "@apps/*": ["./src/dev/apps/*"],
  "@comps/*": ["./src/dev/components/*"],
  "@assets/*": ["./src/dev/assets/*"],
  "@utils/*": ["./src/dev/utils/*"],
  "@vite-dev/*": ["./src/dev/utils/vite-dev/*"],
  "@api/*": ["./src/dev/api/*"],
  "@styles/*": ["./src/dev/styles/*"],
  "@pub-html/*": ["./src/dev/pubComponents/PureHTML/*"],
  "@sns/*": ["./src/dev/pubComponents/SnsTemplate/*"],
  "@pub-utils/*": ["src/dev/pubUtils/*"],
  "@svg-anim": ["src/dev/pubUtils/genSvgAnimate"],
  "@svg-anim/*": ["src/dev/pubUtils/genSvgAnimate/*"],
  "@svg-set/*": ["src/dev/pubUtils/genSvgAnimate/set/*"],
  "@book-svg-tool/*": ["./src/books/SvgToolFunctions/*"],
  "@book-comps": ["./src/dev/components/bookComponents"],
  "@book-comps/*": ["./src/dev/components/bookComponents/*"],
  "@shadcn/*": ["./src/dev/shadcn/*"],
  "@books/*": ["./src/books/*"],
  "@articles/*": ["./src/articles/*"],
  "@publishers/*": ["./publishers/*"],
  "@music12doc/*": ["./src/books/Music12Document/*"],
  "@tonicml/*": ["./src/dev/tonicml/*"],
  "@mdx/*": ["./src/dev/components/mdx/*"],
}

/** 扫描出来的别名：@名字 与 @名字/* 两条都指到同一个目标（与静态别名的写法一致） */
function scanAliasPaths() {
  const paths = {}
  const aliases = collectAliases({
    projectRoot: PROJECT_ROOT,
    staticAliasNames: new Set(Object.keys(STATIC_PATHS)),
  })
  for (const { alias, targetPath } of aliases) {
    const relativeDir = path.relative(PROJECT_ROOT, targetPath).split(path.sep).join('/')
    paths[alias] = [`./${relativeDir}`]
    paths[`${alias}/*`] = [`./${relativeDir}/*`]
    console.log(`[sync] ${alias} → ./${relativeDir}`)
  }
  return paths
}

function updateTsConfig() {
  // tsconfig.publisher.json 是 gitignore 的生成物：CI / 全新 clone 上不存在，
  // 此时以最小骨架初始化（与本地生成物结构一致），避免 readFileSync ENOENT 中断构建
  const tsConfig = fs.existsSync(TSCONFIG_PATH)
    ? JSON.parse(fs.readFileSync(TSCONFIG_PATH, 'utf-8'))
    : { compilerOptions: { baseUrl: '.' } }

  const aliasPaths = scanAliasPaths()

  tsConfig.compilerOptions = tsConfig.compilerOptions || {}
  tsConfig.compilerOptions.paths = {
    ...STATIC_PATHS,
    ...aliasPaths,
  }

  fs.writeFileSync(TSCONFIG_PATH, JSON.stringify(tsConfig, null, 2) + '\n')
  console.log('[sync] tsconfig.publisher.json 已更新')
}

updateTsConfig()

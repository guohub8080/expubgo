/**
 * 内容源与本地插件的扫描——generate-publisher-branches.cjs 与 sync-publisher-tsconfig.cjs 共用。
 * 规则见 devDocs/PLUGIN_SPEC.md：
 *
 * - 内容源可以住在这两个根下：publishers/，以及 plugins/ 下放了 publisher.config.ts 的目录。
 *   publishers/ 是纯内容根：里面的非隐藏子目录必须带 publisher.config.ts，缺了就是配置错了，直接报错。
 *   plugins/ 下没带 publisher.config.ts 的目录只是一个插件，不算内容源，跳过。
 * - plugins/ 下带 plugin.config.ts 的目录是一个本地插件（一个插件 = 一条登记 + 一页）。
 * - 别名从两处读：内容配置 publisher.config.ts 与插件清单 plugin.config.ts，两处都可省；
 *   别名写成 { "@名字": "./相对路径" }，引号单双都认，路径以所在目录为基准。
 * - 任何入库文件都不出现具体目录名：这里只交回扫到的结果，带名字的分支一律写进生成的（不入库的）文件。
 */
const fs = require('fs')
const path = require('path')

const CONTENT_ROOTS = ['publishers', 'plugins']

/** 目录下的非隐藏子目录名；目录不存在时为空 */
const listVisibleDirs = (dir) => {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
}

/**
 * 内容源：{ name, root, dir, configPath, configRel }
 * name 是目录名（也是 __PUB_<NAME>__ 的名字），root 是 publishers 或 plugins，
 * dir 是绝对路径，configRel 是报错与日志里用的相对写法（publishers/<名字>/publisher.config.ts）
 */
const scanContentSources = (projectRoot) => {
  const sources = []
  for (const root of CONTENT_ROOTS) {
    const rootDir = path.join(projectRoot, root)
    for (const name of listVisibleDirs(rootDir)) {
      const dir = path.join(rootDir, name)
      const configPath = path.join(dir, 'publisher.config.ts')
      const isContent = fs.existsSync(configPath)
      if (!isContent) {
        if (root === 'publishers') {
          throw new Error(`[content-sources] 缺少配置：publishers/${name} 下没有 publisher.config.ts`)
        }
        continue
      }
      if (sources.some((source) => source.name === name)) {
        throw new Error(`[content-sources] 两个根下有同名的内容源：${name}（publishers/ 与 plugins/ 里只能留一个）`)
      }
      sources.push({ name, root, dir, configPath, configRel: `${root}/${name}/publisher.config.ts` })
    }
  }
  return sources
}

/** 本地插件：{ id, dir, configPath, configRel }；id 就是目录名（清单里的 id 必须与它相同，由加载器校验） */
const scanPlugins = (projectRoot) => {
  const rootDir = path.join(projectRoot, 'plugins')
  return listVisibleDirs(rootDir)
    .map((id) => ({
      id,
      dir: path.join(rootDir, id),
      configPath: path.join(rootDir, id, 'plugin.config.ts'),
      configRel: `plugins/${id}/plugin.config.ts`,
    }))
    .filter((plugin) => fs.existsSync(plugin.configPath))
}

/** 从一份配置里读 alias 对象；没写返回空数组；写了但一条都读不出就报错 */
const readAliasPairs = (config) => {
  const content = fs.readFileSync(config.configPath, 'utf-8')
  const aliasMatch = content.match(/alias\s*:\s*\{([^}]*)\}/s)
  if (!aliasMatch) return []
  const pairs = []
  const pairRegex = /["'](@[^"']+)["']\s*:\s*["']([^"']+)["']/g
  let pairMatch
  while ((pairMatch = pairRegex.exec(aliasMatch[1])) !== null) {
    pairs.push({ alias: pairMatch[1], target: pairMatch[2] })
  }
  if (pairs.length === 0) {
    throw new Error(`[content-sources] 配置错误：${config.configRel} 中的 alias 对象格式不正确，应为 { "@别名": "./路径" }`)
  }
  return pairs
}

/**
 * 所有要登记的别名，返回 [{ alias, target, targetPath, configRel }]
 * target 是清单里写的相对路径，targetPath 是以所在目录解析后的绝对路径（已确认存在）。
 * 两种冲突都直接报错：与静态别名重复（调用方把静态别名的名字交进来，带 /* 的形式也算）、被另一份配置先用。
 */
const collectAliases = (props) => {
  const owners = [
    ...scanContentSources(props.projectRoot),
    ...scanPlugins(props.projectRoot),
  ]
  const usedBy = new Map()
  const result = []
  for (const owner of owners) {
    for (const { alias, target } of readAliasPairs(owner)) {
      const isStatic = props.staticAliasNames.has(alias) || props.staticAliasNames.has(`${alias}/*`)
      if (isStatic) {
        throw new Error(`[content-sources] 别名冲突：${owner.configRel} 声明的 ${alias} 与静态别名冲突`)
      }
      if (usedBy.has(alias)) {
        throw new Error(`[content-sources] 别名冲突：${owner.configRel} 声明的 ${alias} 已被 ${usedBy.get(alias)} 使用`)
      }
      usedBy.set(alias, owner.configRel)
      const targetPath = path.resolve(owner.dir, target)
      if (!fs.existsSync(targetPath)) {
        throw new Error(`[content-sources] 路径不存在：${owner.configRel} 中 ${alias} 指向的 "${target}" 不存在`)
      }
      result.push({ alias, target, targetPath, configRel: owner.configRel })
    }
  }
  return result
}

module.exports = { CONTENT_ROOTS, listVisibleDirs, scanContentSources, scanPlugins, collectAliases }

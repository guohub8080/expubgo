import { defineExPubBookInfo } from '@guohub8080/expub-book'
import { svgToolFunctionsConfig } from './data/info.tsx'

/** 书根 info：title / slug 保留静态字面量供构建期扫描器直接读取。 */
export default defineExPubBookInfo({
  ...svgToolFunctionsConfig,
  title: 'ExPub Tool 手册',
  slug: 'svg-tool-functions',
  description: '@guohub8080/expub-tool v0.4.0 权威接口与交互式实时演示手册',
})

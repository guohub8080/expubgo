import { defineExPubBookInfo } from '@guohub8080/expub-suitekit/book';
import { svgComponentsDocConfig } from './data/info.tsx';

/** 书根 info：title / slug 保留静态字面量供构建期扫描器直接读取。 */
export default defineExPubBookInfo({
  ...svgComponentsDocConfig,
  title: 'SVG组件文档',
  slug: 'svg_components_doc',
});

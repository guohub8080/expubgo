import { defineExPubBookInfo } from '@guohub8080/expub-suitekit/book';
import { userDocumentConfig } from './data/info.tsx';

/** 书根 info：title / slug 保留静态字面量供构建期扫描器直接读取。 */
export default defineExPubBookInfo({
  ...userDocumentConfig,
  title: '用户手册',
  slug: 'user_doc',
});

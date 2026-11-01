import { defineExBookGoInfo } from '@guohub8080/expub-suitekit/exbookgo';
import { svgToolFunctionsConfig } from './data/info.tsx';

/** 书根 info：define 提供 TS 上下文，运行时校验由套件 manifest 负责。 */
export default defineExBookGoInfo(svgToolFunctionsConfig);

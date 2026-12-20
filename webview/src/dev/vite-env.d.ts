/// <reference types="vite/client" />
/** 构建期常量：构建目标是否为桌面版。vite.config.ts 按 DESKTOP=true 注入，纯 Web 构建恒为 false（见 src/dev/desktop/index.ts） */
declare const __DESKTOP__: boolean
declare module '*.tsx'
declare module '*.jsx'
declare module '*.js'
declare module '*.ts'
declare module 'virtual:expub-book-local' {
  import type { ExPubBookSource } from '@guohub8080/expub-suitekit/book'
  export const localExPubBooks: ExPubBookSource[]
  export default localExPubBooks
}
declare module 'virtual:expub-book-host-shared' {
  import type {
    CreateExPubBookSharedPoolOptions,
    ExPubBookHostSharedRegistration,
    ExPubBookSharedPool,
  } from '@guohub8080/expub-suitekit/book'
  export const hostSharedModules: readonly ExPubBookHostSharedRegistration[]
  export function createHostExPubBookSharedPool(
    overrides?: CreateExPubBookSharedPoolOptions,
  ): ExPubBookSharedPool
  export default hostSharedModules
}

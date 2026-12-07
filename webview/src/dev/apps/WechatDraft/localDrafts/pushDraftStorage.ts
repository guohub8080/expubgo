/**
 * 编排稿的本地落盘（IndexedDB）。
 *
 * 草稿的编排（调序 / 并入 / 移除 / 还没创建的新推送）原本只活在内存里，关掉页面就没了。
 * 这里把它按账号存到本地：正本在本地，微信草稿箱是同步目标——第一步只做「编排稿不丢」，
 * 编辑态（字段 / 正文 / 封面）还有待换成本地草稿表，届时一并迁进同一个库。
 *
 * 为什么不放 localStorage：单篇正文实测 20 万字符，草稿几十条就撞上 5–10MB 的额度；
 * 编排稿虽然只有槽位，但落盘位置要与后续的本地草稿同库，不留两套。
 */
import { isNil } from 'es-toolkit/predicate'
import type { I_PushDraft } from '../store/useWechatDraftStore'

/** 一个账号的编排稿：键 = 草稿 id（新推送用 NEW_PUSH_KEY） */
export interface I_PushDraftRecord {
  accountId: string
  pushDraftMap: Record<string, I_PushDraft>
  /** 最后写入时间（ISO），排查「为什么没恢复」时看这个 */
  updatedAt: string
}

const DB_NAME = 'expubgo-wechat'
const DB_VERSION = 1
const STORE_NAME = 'pushDrafts'

/** 打开库（首次调用时建库建表）；环境没有 IndexedDB 时返回 null，调用方按「没有本地副本」处理 */
function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    const factory = globalThis.indexedDB
    if (isNil(factory)) {
      resolve(null)
      return
    }
    const request = factory.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'accountId' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => resolve(null)
  })
}

/** 在一个事务里跑一次读写；任何失败都按「没有结果」处理，不让本地存储的问题挡住编辑 */
async function runTransaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T> | null,
): Promise<T | null> {
  const db = await openDatabase()
  if (isNil(db)) return null
  return new Promise((resolve) => {
    const finish = (value: T | null) => {
      db.close()
      resolve(value)
    }
    let transaction: IDBTransaction
    try {
      transaction = db.transaction(STORE_NAME, mode)
    } catch {
      finish(null)
      return
    }
    transaction.onerror = () => finish(null)
    transaction.onabort = () => finish(null)
    const request = run(transaction.objectStore(STORE_NAME))
    if (isNil(request)) {
      transaction.oncomplete = () => finish(null)
      return
    }
    request.onsuccess = () => finish(request.result as T)
    request.onerror = () => finish(null)
  })
}

/** 读一个账号的编排稿 */
export async function readPushDraftRecord(accountId: string): Promise<I_PushDraftRecord | null> {
  const record = await runTransaction<I_PushDraftRecord | undefined>('readonly', (store) => store.get(accountId))
  if (isNil(record)) return null
  return record
}

/** 写一个账号的编排稿（整条覆盖） */
export async function writePushDraftRecord(accountId: string, pushDraftMap: Record<string, I_PushDraft>): Promise<void> {
  const record: I_PushDraftRecord = { accountId, pushDraftMap, updatedAt: new Date().toISOString() }
  await runTransaction('readwrite', (store) => store.put(record))
}

/** 清掉一个账号的编排稿（编排保存成功、或用户主动放弃时用） */
export async function clearPushDraftRecord(accountId: string): Promise<void> {
  await runTransaction('readwrite', (store) => store.delete(accountId))
}

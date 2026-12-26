/**
 * 二维码工具本地最近历史（最近 12 条生成/识别记录），持久化于 localStorage。
 */
import { useCallback, useEffect, useState } from 'react'
import { isArray } from 'es-toolkit/compat'
import { isNil, isNumber, isPlainObject, isString, isUndefined } from 'es-toolkit/predicate'
import type { I_QrHistoryEntry } from '../types'

const STORAGE_KEY = 'expubgo:qr-tool-history:v1'
const MAX_HISTORY_ITEMS = 12

function readHistory(): I_QrHistoryEntry[] {
  try {
    if (isUndefined(globalThis.window) || isNil(globalThis.window.localStorage)) return []
  } catch {
    return []
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (isNil(raw) || raw === '') return []
    const parsed: unknown = JSON.parse(raw)
    if (!isArray(parsed)) return []
    return parsed.filter((item): item is I_QrHistoryEntry => {
      if (!isPlainObject(item)) return false
      return (
        isString(item.id) &&
        (item.mode === 'generate' || item.mode === 'decode') &&
        isString(item.content) &&
        isString(item.kindLabel) &&
        isNumber(item.createdAt)
      )
    })
  } catch {
    return []
  }
}

function writeHistory(items: I_QrHistoryEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)))
  } catch {
    // 忽略隐私模式或配额不足
  }
}

export function useQrHistoryStore() {
  const [entries, setEntries] = useState<I_QrHistoryEntry[]>([])

  useEffect(() => {
    setEntries(readHistory())
  }, [])

  const record = useCallback(
    (props: { mode: 'generate' | 'decode'; content: string; kindLabel: string }) => {
      const trimmed = props.content.trim()
      if (trimmed === '') return
      setEntries((prev) => {
        const nextItem: I_QrHistoryEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          mode: props.mode,
          content: trimmed,
          kindLabel: props.kindLabel,
          createdAt: Date.now(),
        }
        const deduped = prev.filter(
          (item) => !(item.mode === props.mode && item.content === trimmed),
        )
        const next = [nextItem, ...deduped].slice(0, MAX_HISTORY_ITEMS)
        writeHistory(next)
        return next
      })
    },
    [],
  )

  const removeEntry = useCallback((id: string) => {
    setEntries((prev) => {
      const next = prev.filter((item) => item.id !== id)
      writeHistory(next)
      return next
    })
  }, [])

  const clearHistory = useCallback(() => {
    setEntries([])
    writeHistory([])
  }, [])

  return { entries, record, removeEntry, clearHistory }
}

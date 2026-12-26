/**
 * 「另存为我的样式」本地持久化存储（localStorage，最多保存 24 套个人样式模板）。
 */
import { useCallback, useEffect, useState } from 'react'
import { isArray } from 'es-toolkit/compat'
import { isNil, isNumber, isPlainObject, isString, isUndefined } from 'es-toolkit/predicate'
import { DEFAULT_QR_STYLE, type I_QrSavedStyle, type I_QrStyleConfig } from '../types'

const STORAGE_KEY = 'expubgo:qr-saved-styles:v1'
const MAX_SAVED_STYLES = 24

function readSavedStyles(): I_QrSavedStyle[] {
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
    return parsed
      .filter((item): item is I_QrSavedStyle => {
        if (!isPlainObject(item)) return false
        return (
          isString(item.id) &&
          isString(item.name) &&
          isNumber(item.createdAt) &&
          isPlainObject(item.style)
        )
      })
      .map((item) => ({
        ...item,
        style: { ...DEFAULT_QR_STYLE, ...item.style },
      }))
  } catch {
    return []
  }
}

function writeSavedStyles(items: I_QrSavedStyle[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_SAVED_STYLES)))
  } catch {
    // 忽略隐私模式或配额超限（例如包含超大自定义底图时）
  }
}

export function useQrSavedStylesStore() {
  const [savedStyles, setSavedStyles] = useState<I_QrSavedStyle[]>([])

  useEffect(() => {
    setSavedStyles(readSavedStyles())
  }, [])

  const saveStyle = useCallback((props: { name: string; style: I_QrStyleConfig }): I_QrSavedStyle => {
    const trimmed = props.name.trim()
    const entry: I_QrSavedStyle = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed !== '' ? trimmed : '未命名样式',
      createdAt: Date.now(),
      style: { ...props.style },
    }
    setSavedStyles((prev) => {
      const next = [entry, ...prev].slice(0, MAX_SAVED_STYLES)
      writeSavedStyles(next)
      return next
    })
    return entry
  }, [])

  const removeSavedStyle = useCallback((id: string) => {
    setSavedStyles((prev) => {
      const next = prev.filter((item) => item.id !== id)
      writeSavedStyles(next)
      return next
    })
  }, [])

  return { savedStyles, saveStyle, removeSavedStyle }
}

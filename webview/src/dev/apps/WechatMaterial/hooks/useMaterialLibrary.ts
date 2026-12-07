/**
 * 素材库的数据编排（页面级唯一一份）：账号 → 各类计数 + 当前类型的列表（分页）→ 上传、删除。
 * 两道「代号」负责丢弃在途的旧响应，旧数据不会串进新的里：
 * - 账号代号：换账号后，旧账号的计数与列表一律不收；
 * - 列表代号：列表每次整体重拉（换账号、换类型、刷新）都换代，之前发出的列表请求（含取下一页）回来得再晚也不收。
 * 列表请求串行（刷新、取下一页不并发）；撞上进行中的请求时刷新不丢弃，等它完了补一次。
 */
import { useEffect, useRef, useState } from 'react'
import { useAtomValue } from 'jotai'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import {
  deleteMaterial,
  fetchMaterialCount,
  fetchMaterialList,
  resolveMaterialUpload,
  uploadMaterial,
  type T_MaterialType,
  type T_UploadableMaterialType,
} from '@dev/wechatApi'
import { wechatApiAccountsAtom, type I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { MATERIAL_LIST_INITIAL, useWechatMaterialStore } from '../store/useWechatMaterialStore'

/** 上传进度：传完了几个 / 共几个 */
export interface I_UploadProgress {
  done: number
  total: number
  currentName: string
}

/** 一次上传的小结：成功几个、失败的各是什么原因 */
export interface I_UploadSummary {
  succeeded: number
  /** 传成功的都属于哪一类（混合类型时按第一个成功的算，列表切到它） */
  type: T_UploadableMaterialType | null
  failures: string[]
}

export function useMaterialLibrary() {
  const accounts = useAtomValue(wechatApiAccountsAtom)
  const {
    activeAccountId, materialType, materialList, materialCount,
    setActiveAccountId, setMaterialType, setMaterialList, setMaterialCount,
  } = useWechatMaterialStore()
  const [uploadProgress, setUploadProgress] = useState<I_UploadProgress | null>(null)
  const [isRemoving, setIsRemoving] = useState(false)

  /** 当前账号：上次选的那个；已被移除（或没选过）取第一个 */
  const activeAccount: I_WechatApiAccount | undefined = defaultTo(accounts.find((account) => account.id === activeAccountId), accounts[0])
  const accountId = activeAccount?.id

  // effect 里要用的最新值走 ref：依赖只认账号，避免无关渲染反复拉取
  const activeAccountRef = useRef(activeAccount)
  activeAccountRef.current = activeAccount
  const typeRef = useRef(materialType)
  typeRef.current = materialType
  const listRef = useRef(materialList)
  listRef.current = materialList
  /** 换账号即换代：旧账号的计数与列表响应一律丢弃 */
  const epochRef = useRef(0)
  /** 列表每次整体重拉都换代：之前发出的列表请求回来得再晚也不收 */
  const listEpochRef = useRef(0)
  /** 列表请求串行 */
  const isBusyRef = useRef(false)
  /** 列表请求进行中时又来了刷新：等它完了补拉一次 */
  const isRefreshPendingRef = useRef(false)

  /** 取某一类的第一页并整体替换列表（列表换代）。isRefreshing：已有内容时不清空、只转圈 */
  const fetchFirstPage = async (props: { type: T_MaterialType; isRefreshing: boolean }): Promise<void> => {
    const account = activeAccountRef.current
    if (isNil(account)) return
    const epoch = epochRef.current
    listEpochRef.current += 1
    const listEpoch = listEpochRef.current
    setMaterialList((prev) => (props.isRefreshing && prev.items.length > 0 ? { ...prev, isRefreshing: true } : { ...MATERIAL_LIST_INITIAL, type: props.type, status: 'loading' }))
    const result = await fetchMaterialList({ account, type: props.type, offset: 0 })
    if (epochRef.current !== epoch || listEpochRef.current !== listEpoch) return
    setMaterialList(
      'error' in result
        ? { ...MATERIAL_LIST_INITIAL, type: props.type, status: 'error', failure: result.error }
        : { ...MATERIAL_LIST_INITIAL, type: props.type, status: 'ready', items: result.value.items, totalCount: result.value.totalCount },
    )
  }

  /** 各类计数（失败不打扰：计数只是头部标签上的数字） */
  const fetchCounts = async (): Promise<void> => {
    const account = activeAccountRef.current
    if (isNil(account)) return
    const epoch = epochRef.current
    const result = await fetchMaterialCount({ account })
    if (epochRef.current !== epoch) return
    if ('value' in result) setMaterialCount(result.value)
  }

  // 进入页面 / 换账号：清空旧数据，拉计数与当前类型的第一页
  useEffect(() => {
    epochRef.current += 1
    listEpochRef.current += 1
    isBusyRef.current = false
    isRefreshPendingRef.current = false
    setMaterialList(MATERIAL_LIST_INITIAL)
    setMaterialCount(null)
    const type = typeRef.current
    void fetchCounts()
    void fetchFirstPage({ type, isRefreshing: false })
    // 账号变了才重来；取数函数每次渲染都是新的，不进依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, setMaterialList, setMaterialCount])

  /** 重拉：计数与当前类型的第一页（列表换代并重新开始分页；拉失败时已有内容照旧留着，只提示） */
  const refresh = async (): Promise<void> => {
    if (isBusyRef.current) {
      isRefreshPendingRef.current = true
      return
    }
    const account = activeAccountRef.current
    if (isNil(account)) return
    isBusyRef.current = true
    const epoch = epochRef.current
    listEpochRef.current += 1
    const listEpoch = listEpochRef.current
    const type = typeRef.current
    setMaterialList((prev) => ({ ...prev, isRefreshing: true }))
    try {
      const [count, list] = await Promise.all([fetchMaterialCount({ account }), fetchMaterialList({ account, type, offset: 0 })])
      if (epochRef.current !== epoch) return
      if ('value' in count) setMaterialCount(count.value)
      if (listEpochRef.current !== listEpoch) return
      if ('error' in list) {
        setMaterialList((prev) => (prev.items.length > 0 ? { ...prev, isRefreshing: false } : { ...MATERIAL_LIST_INITIAL, type, status: 'error', failure: list.error }))
        toast.error(list.error.hint)
        return
      }
      setMaterialList({ ...MATERIAL_LIST_INITIAL, type, status: 'ready', items: list.value.items, totalCount: list.value.totalCount })
    } catch {
      if (epochRef.current === epoch && listEpochRef.current === listEpoch) toast.error('刷新素材库失败')
    } finally {
      isBusyRef.current = false
      if (epochRef.current === epoch && listEpochRef.current === listEpoch) setMaterialList((prev) => ({ ...prev, isRefreshing: false }))
      if (isRefreshPendingRef.current) {
        isRefreshPendingRef.current = false
        void refresh()
      }
    }
  }

  /** 取下一页，追加到列表尾（按 mediaId 去重） */
  const loadMore = async (): Promise<void> => {
    const account = activeAccountRef.current
    const current = listRef.current
    if (isNil(account) || isBusyRef.current || current.status !== 'ready' || current.items.length >= current.totalCount) return
    isBusyRef.current = true
    const epoch = epochRef.current
    const listEpoch = listEpochRef.current
    setMaterialList((prev) => ({ ...prev, isFetchingMore: true }))
    try {
      const result = await fetchMaterialList({ account, type: current.type, offset: current.items.length })
      if (epochRef.current !== epoch || listEpochRef.current !== listEpoch) return
      if ('error' in result) {
        toast.error(result.error.hint)
        return
      }
      const knownIds = new Set(current.items.map((item) => item.mediaId))
      setMaterialList((prev) => ({
        ...prev,
        items: [...prev.items, ...result.value.items.filter((item) => !knownIds.has(item.mediaId))],
        totalCount: result.value.totalCount,
      }))
    } finally {
      isBusyRef.current = false
      if (epochRef.current === epoch && listEpochRef.current === listEpoch) setMaterialList((prev) => ({ ...prev, isFetchingMore: false }))
      // 取下一页的路上有人点了刷新：现在补上（否则那次点击就丢了）
      if (isRefreshPendingRef.current) {
        isRefreshPendingRef.current = false
        void refresh()
      }
    }
  }

  const selectAccount = (nextAccountId: string) => {
    if (nextAccountId !== accountId) setActiveAccountId(nextAccountId)
  }

  /** 换类型：列表整体换成那一类的第一页（同一类不重拉，要重来点刷新） */
  const selectType = (type: T_MaterialType) => {
    if (type === typeRef.current) return
    setMaterialType(type)
    void fetchFirstPage({ type, isRefreshing: false })
  }

  /** 逐个上传：每个文件先按官方限制本地判断，再传；传完切到传成功的那一类并重拉 */
  const uploadFiles = async (files: File[]): Promise<I_UploadSummary> => {
    const account = activeAccountRef.current
    const summary: I_UploadSummary = { succeeded: 0, type: null, failures: [] }
    if (isNil(account) || files.length === 0) return summary
    const epoch = epochRef.current
    for (const [index, file] of files.entries()) {
      setUploadProgress({ done: index, total: files.length, currentName: file.name })
      const plan = resolveMaterialUpload({ name: file.name, contentType: file.type, size: file.size })
      if ('error' in plan) {
        summary.failures.push(`${file.name}：${plan.error}`)
        continue
      }
      const result = await uploadMaterial({
        account,
        type: plan.value.type,
        fileName: file.name,
        contentType: plan.value.contentType,
        data: new Uint8Array(await file.arrayBuffer()),
        fields: plan.value.fields,
      })
      if ('error' in result) {
        summary.failures.push(`${file.name}：${result.error.hint}`)
        continue
      }
      summary.succeeded += 1
      summary.type = defaultTo(summary.type, plan.value.type)
    }
    setUploadProgress(null)
    // 传的过程中换了账号：只提示，不动新账号的列表
    if (summary.succeeded > 0 && epochRef.current === epoch && summary.type !== null) {
      if (summary.type !== typeRef.current) setMaterialType(summary.type)
      await fetchCounts()
      await fetchFirstPage({ type: summary.type, isRefreshing: false })
    }
    if (summary.succeeded > 0) toast.success(`已上传 ${summary.succeeded} 个素材`)
    if (summary.failures.length > 0) toast.error(summary.failures.length === 1 ? summary.failures[0] : `${summary.failures.length} 个没传上去：${summary.failures[0]}`)
    return summary
  }

  /** 删除一条（不可撤销；确认框由界面负责）。成功后从列表与计数里去掉 */
  const remove = async (mediaId: string): Promise<boolean> => {
    const account = activeAccountRef.current
    if (isNil(account)) return false
    const epoch = epochRef.current
    const type = listRef.current.type
    setIsRemoving(true)
    const result = await deleteMaterial({ account, mediaId })
    setIsRemoving(false)
    // 删的路上换了账号：不动新账号的列表与计数
    if (epochRef.current !== epoch) return false
    if ('error' in result) {
      toast.error(result.error.hint)
      return false
    }
    setMaterialList((prev) => ({ ...prev, items: prev.items.filter((item) => item.mediaId !== mediaId), totalCount: Math.max(0, prev.totalCount - 1) }))
    setMaterialCount((prev) => {
      if (isNil(prev)) return prev
      return { ...prev, [type]: Math.max(0, prev[type] - 1) }
    })
    toast.success('已删除')
    return true
  }

  return {
    accounts, activeAccount, materialType, materialList, materialCount, uploadProgress, isRemoving,
    refresh, loadMore, selectAccount, selectType, uploadFiles, remove,
  }
}

export type T_MaterialLibrary = ReturnType<typeof useMaterialLibrary>

/**
 * 素材库的数据编排（页面级唯一一份）：账号 → 各类计数 + 当前类型的列表（分页，每页 20 条）→ 搜索、上传、删除。
 * 取过的页按页码缓存在内存里：翻回看过的页不再问接口；搜索要翻遍所有页，取过的页直接用。
 * 两道「代号」负责丢弃在途的旧响应：账号代号（换账号后，旧账号的计数与列表一律不收）、
 * 列表代号（列表每次整体重拉——翻页、换类型、刷新——都换代，之前发出的列表请求回来得再晚也不收）。
 * 搜索另有自己的代号：换关键词、换类型、换账号都会让在跑的搜索作废。
 * 官方接口没有按名称搜素材的能力，搜索是自己翻遍每一页筛出来的。
 */
import { useEffect, useRef, useState } from 'react'
import { useAtomValue } from 'jotai'
import toast from 'react-hot-toast'
import { clamp, defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  WECHAT_MATERIAL_PAGE_SIZE,
  deleteMaterial,
  fetchMaterialCount,
  fetchMaterialList,
  resolveMaterialUpload,
  uploadMaterial,
  type I_MaterialItem,
  type I_MaterialListPage,
  type I_WechatApiFailure,
  type T_MaterialType,
  type T_UploadableMaterialType,
} from '@dev/wechatApi'
import { wechatApiAccountsAtom, type I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { MATERIAL_LIST_INITIAL, useWechatMaterialStore } from '../store/useWechatMaterialStore'
import { isMaterialMatch } from '../utils'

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

/** 搜索进度：已经查到第几页 / 这一类一共几页 */
export interface I_SearchProgress {
  done: number
  total: number
}

/** 一页的取数结果：成功带整页，失败带原因，途中被取代（换了账号或清了缓存）是 null */
type T_LoadedPage = { value: I_MaterialListPage } | { error: I_WechatApiFailure } | null

/** 输入停顿这么久才开始搜（边打边搜会一串请求） */
const SEARCH_DEBOUNCE_MS = 250

/** 总数换算成总页数（至少 1） */
export function pageCountOf(totalCount: number): number {
  return Math.max(1, Math.ceil(totalCount / WECHAT_MATERIAL_PAGE_SIZE))
}

export function useMaterialLibrary() {
  const accounts = useAtomValue(wechatApiAccountsAtom)
  const {
    activeAccountId, materialType, materialList, materialCount,
    setActiveAccountId, setMaterialType, setMaterialList, setMaterialCount,
  } = useWechatMaterialStore()
  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState<I_MaterialItem[]>([])
  const [searchPage, setSearchPage] = useState(1)
  const [isSearching, setIsSearching] = useState(false)
  const [searchProgress, setSearchProgress] = useState<I_SearchProgress | null>(null)
  const [uploadProgress, setUploadProgress] = useState<I_UploadProgress | null>(null)
  const [isRemoving, setIsRemoving] = useState(false)

  /** 当前账号：上次选的那个；已被移除（或没选过）取第一个 */
  const activeAccount: I_WechatApiAccount | undefined = defaultTo(accounts.find((account) => account.id === activeAccountId), accounts[0])
  const accountId = activeAccount?.id

  // 函数里要用的最新值走 ref：避免无关渲染把依赖搅乱
  const activeAccountRef = useRef(activeAccount)
  activeAccountRef.current = activeAccount
  const typeRef = useRef(materialType)
  typeRef.current = materialType
  const listRef = useRef(materialList)
  listRef.current = materialList
  const queryRef = useRef(query)
  queryRef.current = query
  const searchResultsRef = useRef(searchResults)
  searchResultsRef.current = searchResults
  /** 换账号即换代：旧账号的计数与列表响应一律丢弃 */
  const epochRef = useRef(0)
  /** 列表每次整体重拉都换代：之前发出的列表请求回来得再晚也不收 */
  const listEpochRef = useRef(0)
  /** 每次搜索一个代号：换关键词 / 换类型 / 换账号后，旧搜索回来得再晚也不收 */
  const searchEpochRef = useRef(0)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  /** 当前账号、当前类型下取过的页：页码 → 那一页 */
  const pageCacheRef = useRef(new Map<number, I_MaterialListPage>())
  /** 缓存每清一次加一：清缓存时在途的取页请求回来后不再入缓存 */
  const cacheVersionRef = useRef(0)

  const clearPageCache = () => {
    pageCacheRef.current.clear()
    cacheVersionRef.current += 1
  }

  /** 取某一页：取过的页直接给缓存，没取过的问接口并记进缓存 */
  const loadPage = async (props: { type: T_MaterialType; page: number }): Promise<T_LoadedPage> => {
    const account = activeAccountRef.current
    if (isNil(account)) return null
    const epoch = epochRef.current
    const cacheVersion = cacheVersionRef.current
    const cached = pageCacheRef.current.get(props.page)
    if (isNotNil(cached)) return { value: cached }
    const result = await fetchMaterialList({ account, type: props.type, offset: (props.page - 1) * WECHAT_MATERIAL_PAGE_SIZE })
    if ('error' in result) return { error: result.error }
    if (epochRef.current !== epoch || cacheVersionRef.current !== cacheVersion) return null
    pageCacheRef.current.set(props.page, result.value)
    return { value: result.value }
  }

  /** 取某一页并整体替换列表（列表换代）。isRefresh：已有内容时不清空、只转圈 */
  const fetchPage = async (props: { type: T_MaterialType; page: number; isRefresh: boolean }): Promise<void> => {
    const epoch = epochRef.current
    listEpochRef.current += 1
    const listEpoch = listEpochRef.current
    const isKeepContent = props.isRefresh && listRef.current.items.length > 0
    setMaterialList(() => (isKeepContent ? { ...listRef.current, isRefreshing: true } : { ...MATERIAL_LIST_INITIAL, type: props.type, page: props.page, status: 'loading' }))
    const loaded = await loadPage({ type: props.type, page: props.page })
    if (isNil(loaded) || epochRef.current !== epoch || listEpochRef.current !== listEpoch) return
    if ('error' in loaded) {
      if (isKeepContent) {
        setMaterialList((prev) => ({ ...prev, isRefreshing: false }))
        toast.error(loaded.error.hint)
        return
      }
      setMaterialList({ ...MATERIAL_LIST_INITIAL, type: props.type, page: props.page, status: 'error', failure: loaded.error })
      return
    }
    const { items, totalCount } = loaded.value
    // 这一页已经不存在了（比如别处删过素材）：落到最后一页
    if (items.length === 0 && props.page > pageCountOf(totalCount)) {
      void fetchPage({ type: props.type, page: pageCountOf(totalCount), isRefresh: false })
      return
    }
    setMaterialList({ ...MATERIAL_LIST_INITIAL, type: props.type, page: props.page, status: 'ready', items, totalCount })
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

  /** 退出搜索：清空关键词与结果，作废在跑的搜索 */
  const resetSearch = () => {
    searchEpochRef.current += 1
    clearTimeout(searchTimerRef.current)
    setQuery('')
    setSearchResults([])
    setSearchPage(1)
    setIsSearching(false)
    setSearchProgress(null)
  }

  /** 搜当前类型的全部素材：从第一页翻到最后一页，边查边出结果；中途有页取不到就停在那一页（结果可能不全） */
  const runSearch = async (keyword: string): Promise<void> => {
    const epoch = epochRef.current
    const searchEpoch = searchEpochRef.current
    const type = typeRef.current
    const isStale = () => epochRef.current !== epoch || searchEpochRef.current !== searchEpoch
    // 刷新时也会走到这里：把「正在找」重新点亮（结果先留着，新的来了再换）
    setIsSearching(true)
    let matched: I_MaterialItem[] = []
    let done = 0
    // 总页数先按列表里已知的总数估，第一页回来后换成接口给的
    let total = pageCountOf(listRef.current.totalCount)
    let isComplete = false
    for (let page = 1; ; page += 1) {
      const loaded = await loadPage({ type, page })
      if (isStale()) return
      if (isNil(loaded)) break
      if ('error' in loaded) {
        toast.error(loaded.error.hint)
        break
      }
      matched = [...matched, ...loaded.value.items.filter((item) => isMaterialMatch(item, keyword))]
      setSearchResults(matched)
      total = pageCountOf(loaded.value.totalCount)
      done = page
      setSearchProgress({ done, total })
      if (page >= total) {
        isComplete = true
        break
      }
    }
    if (isStale()) return
    setIsSearching(false)
    // 没查完时进度留着：界面据它提示「结果可能不全」
    setSearchProgress(isComplete ? null : { done, total })
  }

  /** 输入框变化：清空就退出搜索；否则停顿一下再搜 */
  const search = (value: string): void => {
    setQuery(value)
    searchEpochRef.current += 1
    clearTimeout(searchTimerRef.current)
    setSearchResults([])
    setSearchPage(1)
    setSearchProgress(null)
    const keyword = value.trim().toLowerCase()
    if (keyword === '') {
      setIsSearching(false)
      return
    }
    setIsSearching(true)
    searchTimerRef.current = setTimeout(() => void runSearch(keyword), SEARCH_DEBOUNCE_MS)
  }

  // 进入页面 / 换账号：清空旧数据与缓存，拉计数与第一页
  useEffect(() => {
    epochRef.current += 1
    listEpochRef.current += 1
    clearPageCache()
    resetSearch()
    setMaterialList(MATERIAL_LIST_INITIAL)
    setMaterialCount(null)
    void fetchCounts()
    void fetchPage({ type: typeRef.current, page: 1, isRefresh: false })
    // 账号变了才重来；取数函数每次渲染都是新的，不进依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, setMaterialList, setMaterialCount])

  // 离开页面：别让还没起跑的搜索在别处发作
  useEffect(() => () => { searchEpochRef.current += 1; clearTimeout(searchTimerRef.current) }, [])

  /** 重拉：计数与当前页（清缓存后重新取）。搜索中就把所有页重新查一遍，再刷当前页 */
  const refresh = async (): Promise<void> => {
    clearPageCache()
    const epoch = epochRef.current
    const keyword = queryRef.current.trim().toLowerCase()
    const type = typeRef.current
    const page = listRef.current.page
    if (keyword !== '') {
      searchEpochRef.current += 1
      await Promise.all([fetchCounts(), runSearch(keyword)])
      if (epochRef.current !== epoch) return
      await fetchPage({ type, page, isRefresh: true })
      return
    }
    await Promise.all([fetchCounts(), fetchPage({ type, page, isRefresh: true })])
  }

  const selectAccount = (nextAccountId: string) => {
    if (nextAccountId !== accountId) setActiveAccountId(nextAccountId)
  }

  /** 换类型：回到第一页重新取（同一类不重拉，要重来点刷新） */
  const selectType = (type: T_MaterialType) => {
    if (type === typeRef.current) return
    setMaterialType(type)
    clearPageCache()
    resetSearch()
    void fetchPage({ type, page: 1, isRefresh: false })
  }

  // ────── 当前面看到的是哪一页 ──────
  const keyword = query.trim().toLowerCase()
  const isSearchMode = keyword !== ''
  const totalCount = isSearchMode ? searchResults.length : materialList.totalCount
  const totalPages = pageCountOf(totalCount)
  const page = isSearchMode ? searchPage : materialList.page
  const visibleItems = isSearchMode ? searchResults.slice((searchPage - 1) * WECHAT_MATERIAL_PAGE_SIZE, searchPage * WECHAT_MATERIAL_PAGE_SIZE) : materialList.items

  /** 翻到第几页：搜索结果是在内存里切的页，普通列表要问接口 */
  const goToPage = (nextPage: number): void => {
    const target = clamp(nextPage, 1, totalPages)
    if (isSearchMode) {
      setSearchPage(target)
      return
    }
    if (target !== listRef.current.page) void fetchPage({ type: typeRef.current, page: target, isRefresh: false })
  }

  /** 逐个上传：每个文件先按官方限制本地判断，再传；传完退出搜索、切到传成功的那一类并回到第一页 */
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
      clearPageCache()
      resetSearch()
      await fetchCounts()
      await fetchPage({ type: summary.type, page: 1, isRefresh: false })
    }
    if (summary.succeeded > 0) toast.success(`已上传 ${summary.succeeded} 个素材`)
    if (summary.failures.length > 0) toast.error(summary.failures.length === 1 ? summary.failures[0] : `${summary.failures.length} 个没传上去：${summary.failures[0]}`)
    return summary
  }

  /** 删除一条（不可撤销；确认框由界面负责）。成功后从列表、搜索结果、页缓存与计数里去掉 */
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
    const isKept = (item: I_MaterialItem) => item.mediaId !== mediaId
    const current = listRef.current
    // 先改页缓存再动列表：退到前一页时拿到的才是改过的那一页（条数与总数一起改，
    // 否则翻回看过的页时总数还是删之前的）
    for (const [pageNumber, cached] of pageCacheRef.current) {
      pageCacheRef.current.set(pageNumber, { ...cached, items: cached.items.filter(isKept), totalCount: Math.max(0, cached.totalCount - 1) })
    }
    // 搜索结果里删的可能不在列表当前这一页上：只有它确实在这一页、且这一页只剩它，才算删空
    const isOnCurrentPage = current.items.some((item) => item.mediaId === mediaId)
    if (isOnCurrentPage && current.items.length === 1 && current.page > 1) {
      // 这一页删空了：退到前一页
      void fetchPage({ type: current.type, page: current.page - 1, isRefresh: false })
    } else {
      setMaterialList((prev) => ({ ...prev, items: prev.items.filter(isKept), totalCount: Math.max(0, prev.totalCount - 1) }))
    }
    const remainingResults = searchResultsRef.current.filter(isKept)
    setSearchResults(remainingResults)
    setSearchPage((prev) => Math.min(prev, pageCountOf(remainingResults.length)))
    setMaterialCount((prev) => (isNil(prev) ? prev : { ...prev, [type]: Math.max(0, prev[type] - 1) }))
    toast.success('已删除')
    return true
  }

  return {
    accounts, activeAccount, materialType, materialList, materialCount,
    query, isSearchMode, isSearching, searchProgress, totalCount, totalPages, page, visibleItems,
    uploadProgress, isRemoving,
    search, refresh, goToPage, selectAccount, selectType, uploadFiles, remove,
  }
}

export type T_MaterialLibrary = ReturnType<typeof useMaterialLibrary>

/**
 * 草稿箱的数据编排（页面级唯一一份）：账号 → 列表分页 → 选中草稿的详情。
 * 选中的草稿记在地址里（/wechat-draft/<mediaId>）：可直达、可前进后退；换账号即清空重来。
 * 换账号按「代号」丢弃旧账号的在途响应，旧数据不会串进新账号。
 */
import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { useAtomValue } from 'jotai'
import toast from 'react-hot-toast'
import { defaultTo, has } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { fetchDraftDetail, fetchDraftList } from '@dev/wechatApi'
import routerPaths from '@dev/router/paths.ts'
import { wechatApiAccountsAtom, type I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import {
  WECHAT_DRAFT_LIST_INITIAL,
  useWechatDraftStore,
  type T_DraftDetailEntry,
} from '../store/useWechatDraftStore'

export function useDraftBox({ mediaId }: { mediaId: string | undefined }) {
  const navigate = useNavigate()
  const accounts = useAtomValue(wechatApiAccountsAtom)
  const { activeAccountId, draftList, draftDetailMap, setActiveAccountId, setDraftList, setDraftDetailMap } = useWechatDraftStore()

  /** 当前账号：上次选的那个；已被移除（或没选过）取第一个 */
  const activeAccount: I_WechatApiAccount | undefined = defaultTo(accounts.find((account) => account.id === activeAccountId), accounts[0])
  const accountId = activeAccount?.id

  // effect 里要用的最新值走 ref：依赖只认账号与选中项，避免无关渲染反复拉取
  const activeAccountRef = useRef(activeAccount)
  activeAccountRef.current = activeAccount
  const mediaIdRef = useRef(mediaId)
  mediaIdRef.current = mediaId
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  /** 换账号即换代：旧代号的响应一律丢弃 */
  const epochRef = useRef(0)
  /** 列表请求串行：刷新与取下一页不并发 */
  const isBusyRef = useRef(false)

  // 进入页面 / 换账号：清空旧数据与选中项，拉第一页
  useEffect(() => {
    epochRef.current += 1
    const epoch = epochRef.current
    isBusyRef.current = false
    setDraftList(WECHAT_DRAFT_LIST_INITIAL)
    setDraftDetailMap({})
    if (isNotNil(mediaIdRef.current)) navigateRef.current(`/${routerPaths.wechatDraft}`, { replace: true })
    const account = activeAccountRef.current
    if (isNil(account)) return
    setDraftList({ ...WECHAT_DRAFT_LIST_INITIAL, status: 'loading' })
    void (async () => {
      const result = await fetchDraftList({ account, offset: 0 })
      if (epochRef.current !== epoch) return
      setDraftList(
        'error' in result
          ? { ...WECHAT_DRAFT_LIST_INITIAL, status: 'error', failure: result.error }
          : { ...WECHAT_DRAFT_LIST_INITIAL, status: 'ready', items: result.value.items, totalCount: result.value.totalCount },
      )
    })()
  }, [accountId, setDraftList, setDraftDetailMap])

  // 列表就绪而地址里没有选中项：默认选中最新一篇
  useEffect(() => {
    if (isNotNil(mediaId) || draftList.status !== 'ready' || draftList.items.length === 0) return
    navigateRef.current(`/${routerPaths.wechatDraft}/${encodeURIComponent(draftList.items[0].mediaId)}`, { replace: true })
  }, [mediaId, draftList.status, draftList.items])

  // 选中的草稿：没有缓存就取详情（失败也记下，重试 = 删掉这一条）
  useEffect(() => {
    const account = activeAccountRef.current
    if (isNil(account) || isNil(mediaId) || has(draftDetailMap, mediaId)) return
    const epoch = epochRef.current
    setDraftDetailMap((prev) => ({ ...prev, [mediaId]: { status: 'loading' } }))
    void (async () => {
      const result = await fetchDraftDetail({ account, mediaId })
      if (epochRef.current !== epoch) return
      const entry: T_DraftDetailEntry = 'error' in result ? { status: 'error', failure: result.error } : { status: 'ready', detail: result.value }
      setDraftDetailMap((prev) => ({ ...prev, [mediaId]: entry }))
    })()
  }, [mediaId, draftDetailMap, setDraftDetailMap])

  /** 重拉第一页：失败时已有内容照旧留着（只提示），空列表才进错误态 */
  const refresh = async () => {
    const account = activeAccountRef.current
    if (isNil(account) || isBusyRef.current) return
    isBusyRef.current = true
    const epoch = epochRef.current
    setDraftList((prev) => ({ ...prev, isRefreshing: true }))
    try {
      const result = await fetchDraftList({ account, offset: 0 })
      if (epochRef.current !== epoch) return
      if ('error' in result) {
        setDraftList((prev) => (prev.items.length > 0 ? { ...prev, isRefreshing: false } : { ...WECHAT_DRAFT_LIST_INITIAL, status: 'error', failure: result.error }))
        toast.error(result.error.hint)
        return
      }
      setDraftList({ ...WECHAT_DRAFT_LIST_INITIAL, status: 'ready', items: result.value.items, totalCount: result.value.totalCount })
    } catch {
      if (epochRef.current === epoch) toast.error('刷新草稿列表失败')
    } finally {
      isBusyRef.current = false
      if (epochRef.current === epoch) setDraftList((prev) => ({ ...prev, isRefreshing: false }))
    }
  }

  /** 取下一页，追加到列表尾（按 mediaId 去重） */
  const loadMore = async () => {
    const account = activeAccountRef.current
    if (isNil(account) || isBusyRef.current || draftList.status !== 'ready' || draftList.items.length >= draftList.totalCount) return
    isBusyRef.current = true
    const epoch = epochRef.current
    setDraftList((prev) => ({ ...prev, isFetchingMore: true }))
    try {
      const result = await fetchDraftList({ account, offset: draftList.items.length })
      if (epochRef.current !== epoch) return
      if ('error' in result) {
        toast.error(result.error.hint)
        return
      }
      const knownIds = new Set(draftList.items.map((item) => item.mediaId))
      setDraftList((prev) => ({
        ...prev,
        items: [...prev.items, ...result.value.items.filter((item) => !knownIds.has(item.mediaId))],
        totalCount: result.value.totalCount,
      }))
    } catch {
      if (epochRef.current === epoch) toast.error('加载更多草稿失败')
    } finally {
      isBusyRef.current = false
      if (epochRef.current === epoch) setDraftList((prev) => ({ ...prev, isFetchingMore: false }))
    }
  }

  /** 详情取失败了：删掉记录，选中项还在就会重取 */
  const retryDetail = (targetMediaId: string) => {
    setDraftDetailMap((prev) => {
      const next = { ...prev }
      delete next[targetMediaId]
      return next
    })
  }

  const selectAccount = (nextAccountId: string) => {
    if (nextAccountId !== accountId) setActiveAccountId(nextAccountId)
  }

  return { accounts, activeAccount, draftList, draftDetailMap, refresh, loadMore, retryDetail, selectAccount }
}

export type T_DraftBox = ReturnType<typeof useDraftBox>

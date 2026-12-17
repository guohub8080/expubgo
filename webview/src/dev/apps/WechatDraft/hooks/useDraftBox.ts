/**
 * 草稿箱的数据编排（页面级唯一一份）：账号 → 列表分页 → 选中草稿的详情 → 写入。
 * 选中的草稿与篇记在地址里（/wechat-draft/<mediaId>/<篇序号>）：可直达、可前进后退；
 * 换账号即清空重来，未保存的修改与编排稿也一并作废。
 * 换账号按「代号」丢弃旧账号的在途响应，旧数据不会串进新账号。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAtom, useAtomValue } from 'jotai'
import toast from 'react-hot-toast'
import { defaultTo, has, omit } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  buildLocalArticlePayload,
  fetchDraftDetail,
  fetchDraftList,
  type I_DraftArticle,
  type I_DraftArticleFields,
  type I_WechatApiFailure,
  type T_ApiCall,
} from '@dev/wechatApi'
import routerPaths from '@dev/router/paths.ts'
import {
  VIRTUAL_DEMO_WECHAT_ACCOUNT,
  isVirtualDemoWechatAccountId,
  isVirtualWechatDemoHiddenAtom,
  isVirtualWechatDemoVisible,
  wechatApiAccountsAtom,
  type I_WechatApiAccount,
} from '@apps/WechatSettings/store/configStore'
import {
  VIRTUAL_DEMO_DRAFT_COUNT,
  VIRTUAL_DEMO_DRAFT_ITEMS,
  getVirtualDemoDraftDetail,
} from '../virtualDemo'
import { rebuildPush, removeDraft, writeArticle, type I_RebuildResult, type I_WriteContext } from './draftWriter'
import { loadLocalArticleSource } from './localArticles'
import { readPushDraftRecord, writePushDraftRecord } from '../localDrafts/pushDraftStorage'
import {
  NEW_PUSH_KEY,
  WECHAT_DRAFT_LIST_INITIAL,
  articleEditKey,
  movedOutSlotsOf,
  persistSnapshots,
  trimSnapshots,
  useWechatDraftStore,
  type I_ArticleEdit,
  type I_DraftSnapshot,
  type T_DraftDetailEntry,
} from '../store/useWechatDraftStore'

/** 地址里的篇序号段 → 序号（第一篇为 0；缺省或不是数字都当第一篇） */
export function parseArticleIndex(value: string | undefined): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0
}

const NO_ACCOUNT: I_WechatApiFailure = { hint: '还没有选公众号账号', ips: [], raw: '' }
/** 换账号后旧请求的返回一律作废 */
const STALE: I_WechatApiFailure = { hint: '账号已切换', ips: [], raw: '' }

export function useDraftBox({ mediaId }: { mediaId: string | undefined }) {
  const navigate = useNavigate()
  const realAccounts = useAtomValue(wechatApiAccountsAtom)
  const [isVirtualDemoHidden, setIsVirtualDemoHidden] = useAtom(isVirtualWechatDemoHiddenAtom)
  const isShowVirtualDemo = isVirtualWechatDemoVisible({
    realAccountCount: realAccounts.length,
    isHidden: isVirtualDemoHidden,
  })
  const accounts = useMemo<I_WechatApiAccount[]>(
    () => (isShowVirtualDemo ? [VIRTUAL_DEMO_WECHAT_ACCOUNT, ...realAccounts] : realAccounts),
    [isShowVirtualDemo, realAccounts],
  )
  /** 用户至少已配置 1 个真实公众号（即专区总条目 > 1）时，允许隐藏虚拟模拟样例 */
  const isCanHideVirtualDemo = realAccounts.length >= 1
  const {
    activeAccountId, draftList, draftDetailMap, pushDraftMap, articleEditMap, draftSnapshots,
    setActiveAccountId, setDraftList, setDraftDetailMap, setPushDraftMap, setArticleEditMap, setDraftSnapshots,
  } = useWechatDraftStore()
  /** 正在写微信（同步 / 重建 / 删除期间按钮转圈） */
  const [isWriting, setIsWriting] = useState(false)

  /** 当前账号：上次选的那个；已被移除（或没选过）取第一个 */
  const activeAccount: I_WechatApiAccount | undefined = defaultTo(accounts.find((account) => account.id === activeAccountId), accounts[0])
  const accountId = activeAccount?.id
  const isVirtualDemo = isVirtualDemoWechatAccountId(accountId)
  /** 地址里是「新推送」：草稿还没建出来 */
  const isNewPush = mediaId === NEW_PUSH_KEY
  const draftMediaId = isNewPush ? undefined : mediaId

  // effect 里要用的最新值走 ref：依赖只认账号与选中项，避免无关渲染反复拉取
  const activeAccountRef = useRef(activeAccount)
  activeAccountRef.current = activeAccount
  const mediaIdRef = useRef(draftMediaId)
  mediaIdRef.current = draftMediaId
  const navigateRef = useRef(navigate)
  navigateRef.current = navigate
  const draftListRef = useRef(draftList)
  draftListRef.current = draftList
  const draftDetailMapRef = useRef(draftDetailMap)
  draftDetailMapRef.current = draftDetailMap
  const pushDraftMapRef = useRef(pushDraftMap)
  pushDraftMapRef.current = pushDraftMap
  const articleEditMapRef = useRef(articleEditMap)
  articleEditMapRef.current = articleEditMap
  const snapshotsRef = useRef(draftSnapshots)
  snapshotsRef.current = draftSnapshots
  /** 换账号即换代：旧代号的响应一律丢弃 */
  const epochRef = useRef(0)
  /** 列表请求串行：刷新与取下一页不并发 */
  const isBusyRef = useRef(false)
  /** 列表请求进行中时又来了刷新：等它完了补拉一次 */
  const isRefreshPendingRef = useRef(false)
  /** 本地编排稿是否已经读回来：读完之前不写盘，免得拿空稿把已存的覆盖掉 */
  const isPushDraftHydratedRef = useRef(false)

  // 进入页面 / 换账号：清空旧数据、选中项与未保存的东西，拉第一页
  useEffect(() => {
    epochRef.current += 1
    const epoch = epochRef.current
    isBusyRef.current = false
    isRefreshPendingRef.current = false
    setDraftList(WECHAT_DRAFT_LIST_INITIAL)
    setDraftDetailMap({})
    setPushDraftMap({})
    setArticleEditMap({})
    if (isNotNil(mediaIdRef.current)) navigateRef.current(`/${routerPaths.wechatDraft}`, { replace: true })
    const account = activeAccountRef.current
    isPushDraftHydratedRef.current = false
    if (isNil(account)) {
      isPushDraftHydratedRef.current = true
      return
    }
    if (isVirtualDemoWechatAccountId(account.id)) {
      isPushDraftHydratedRef.current = true
      setDraftList({
        ...WECHAT_DRAFT_LIST_INITIAL,
        status: 'ready',
        items: VIRTUAL_DEMO_DRAFT_ITEMS,
        totalCount: VIRTUAL_DEMO_DRAFT_COUNT,
      })
      return
    }
    // 编排稿的正本在本地：换账号 / 重进页面都先把它读回来（读不到就是没有本地副本）
    void readPushDraftRecord(account.id).then((record) => {
      if (epochRef.current !== epoch) return
      isPushDraftHydratedRef.current = true
      if (isNil(record)) return
      setPushDraftMap(record.pushDraftMap)
    })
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
  }, [accountId, setDraftList, setDraftDetailMap, setPushDraftMap, setArticleEditMap])

  // 编排稿落本地：调到一半关掉页面也不丢。正本在本地，微信草稿箱是同步目标
  useEffect(() => {
    const account = activeAccountRef.current
    if (isNil(account) || !isPushDraftHydratedRef.current || isVirtualDemoWechatAccountId(account.id)) return
    const targetAccountId = account.id
    const timer = window.setTimeout(() => {
      void writePushDraftRecord(targetAccountId, pushDraftMap)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [accountId, pushDraftMap])

  // 列表就绪而地址里没有选中项：默认选中最新一条
  useEffect(() => {
    if (isNotNil(mediaId) || draftList.status !== 'ready' || draftList.items.length === 0) return
    navigateRef.current(`/${routerPaths.wechatDraft}/${encodeURIComponent(draftList.items[0].mediaId)}`, { replace: true })
  }, [mediaId, draftList.status, draftList.items])

  // 选中的草稿：没有缓存就取详情（失败也记下，重试 = 删掉这一条）
  useEffect(() => {
    const account = activeAccountRef.current
    const targetMediaId = mediaIdRef.current
    if (isNil(account) || isNil(targetMediaId) || has(draftDetailMap, targetMediaId)) return
    if (isVirtualDemoWechatAccountId(account.id)) {
      const detail = getVirtualDemoDraftDetail(targetMediaId)
      const entry: T_DraftDetailEntry = isNotNil(detail)
        ? { status: 'ready', detail }
        : { status: 'error', failure: { hint: '未找到对应的模拟样例草稿', ips: [], raw: '' } }
      setDraftDetailMap((prev) => ({ ...prev, [targetMediaId]: entry }))
      return
    }
    const epoch = epochRef.current
    setDraftDetailMap((prev) => ({ ...prev, [targetMediaId]: { status: 'loading' } }))
    void (async () => {
      const result = await fetchDraftDetail({ account, mediaId: targetMediaId })
      if (epochRef.current !== epoch) return
      const entry: T_DraftDetailEntry = 'error' in result ? { status: 'error', failure: result.error } : { status: 'ready', detail: result.value }
      setDraftDetailMap((prev) => ({ ...prev, [targetMediaId]: entry }))
    })()
  }, [draftMediaId, draftDetailMap, setDraftDetailMap])

  /** 重拉第一页：失败时已有内容照旧留着（只提示），空列表才进错误态。
   *  撞上进行中的列表请求时不丢弃：记一笔，等它完了再拉一次（重建、删除之后的那次刷新不能丢） */
  const refresh = async () => {
    if (isBusyRef.current) {
      isRefreshPendingRef.current = true
      return
    }
    const account = activeAccountRef.current
    if (isNil(account)) return
    if (isVirtualDemoWechatAccountId(account.id)) {
      setDraftList({
        ...WECHAT_DRAFT_LIST_INITIAL,
        status: 'ready',
        items: VIRTUAL_DEMO_DRAFT_ITEMS,
        totalCount: VIRTUAL_DEMO_DRAFT_COUNT,
      })
      toast.success('模拟样例已刷新')
      return
    }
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
      if (isRefreshPendingRef.current) {
        isRefreshPendingRef.current = false
        void refresh()
      }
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

  /** 选中一条草稿的某一篇：篇序号记进地址（第一篇不带序号段） */
  const openArticle = (targetMediaId: string, index: number) => {
    navigateRef.current(`/${routerPaths.wechatDraft}/${encodeURIComponent(targetMediaId)}${index > 0 ? `/${index}` : ''}`)
  }

  /** 新建推送：开一份空的编排稿（已有的接着编）并切过去；草稿要等保存才真的建出来 */
  const openNewPush = () => {
    if (isVirtualDemo) {
      toast('当前为虚拟模拟样例，添加真实公众号后可新建并同步推送')
      return
    }
    setPushDraftMap((prev) => ({ ...prev, [NEW_PUSH_KEY]: defaultTo(prev[NEW_PUSH_KEY], { slots: [] }) }))
    navigateRef.current(`/${routerPaths.wechatDraft}/${NEW_PUSH_KEY}`)
  }

  /** 隐藏首页与切换器里的虚拟模拟样例（仅当用户已有至少 1 个真实公众号时生效） */
  const hideVirtualDemo = () => {
    if (realAccounts.length === 0) {
      toast('请先添加至少 1 个真实公众号后再隐藏模拟样例')
      return
    }
    setIsVirtualDemoHidden(true)
    setActiveAccountId(realAccounts[0].id)
    toast.success('已隐藏首页模拟样例，可在微信公众号配置中恢复')
    navigateRef.current(`/${routerPaths.home}`)
  }

  // ────── 写入 ──────

  /** 取某条草稿带正文的篇：详情缓存里有就用，没有拉一次并记下 */
  const loadArticles = async (targetMediaId: string): Promise<T_ApiCall<I_DraftArticle[]>> => {
    const account = activeAccountRef.current
    if (isNil(account)) return { error: NO_ACCOUNT }
    const cached = draftDetailMapRef.current[targetMediaId]
    if (isNotNil(cached) && cached.status === 'ready') return { value: cached.detail.articles }
    const epoch = epochRef.current
    const result = await fetchDraftDetail({ account, mediaId: targetMediaId })
    if (epochRef.current !== epoch) return { error: STALE }
    const entry: T_DraftDetailEntry = 'error' in result ? { status: 'error', failure: result.error } : { status: 'ready', detail: result.value }
    setDraftDetailMap((prev) => ({ ...prev, [targetMediaId]: entry }))
    return 'error' in result ? result : { value: result.value.articles }
  }

  /** 写入上下文：快照只留被写的那几条草稿的篇；本地文章作为新篇写入时原文链接留空、留言默认关 */
  const makeCtx = (account: I_WechatApiAccount): I_WriteContext => ({
    account,
    loadArticles,
    buildLocalArticle: async ({ viewKey, cover }) => {
      const source = await loadLocalArticleSource({ viewKey })
      if ('error' in source) return source
      return buildLocalArticlePayload({ source: source.value, cover })
    },
    snapshot: (mediaIds) => {
      const at = Date.now()
      const added: I_DraftSnapshot[] = []
      for (const snapshotMediaId of mediaIds) {
        const entry = draftDetailMapRef.current[snapshotMediaId]
        if (isNil(entry) || entry.status !== 'ready') continue
        entry.detail.articles.forEach((article, index) => added.push({ at, mediaId: snapshotMediaId, index, article }))
      }
      const next = trimSnapshots([...snapshotsRef.current, ...added])
      snapshotsRef.current = next
      setDraftSnapshots(next)
      persistSnapshots(next)
    },
  })

  /** 写完某一条草稿后：丢掉它的详情缓存，让选中状态把它重取回来（以微信那边为准） */
  const invalidateDetail = (targetMediaId: string) => {
    setDraftDetailMap((prev) => omit(prev, [targetMediaId]))
  }

  /** 把当前篇的修改同步到微信后台（整篇覆盖）。成功后清掉这篇的未同步修改并重取草稿 */
  const saveArticle = async ({ targetMediaId, index }: { targetMediaId: string; index: number }) => {
    const account = activeAccountRef.current
    const entry = draftDetailMapRef.current[targetMediaId]
    const edit = articleEditMapRef.current[articleEditKey(targetMediaId, index)]
    if (isNil(account) || isVirtualDemoWechatAccountId(account.id) || isNil(entry) || entry.status !== 'ready' || isNil(edit)) return
    const article = entry.detail.articles[index]
    if (isNil(article)) return
    setIsWriting(true)
    const epoch = epochRef.current
    const result = await writeArticle({ ctx: makeCtx(account), mediaId: targetMediaId, index, article, edit })
    setIsWriting(false)
    if (epochRef.current !== epoch) return
    if ('error' in result) {
      toast.error(result.error.hint)
      return
    }
    setArticleEditMap((prev) => omit(prev, [articleEditKey(targetMediaId, index)]))
    // 左栏跟着改：标题，以及换封面时的预览图与素材 id（左栏按素材 id 取原图来裁；刷新后以接口为准）
    const nextTitle = defaultTo(edit.fields?.title, article.title)
    const nextCover = isNotNil(edit.cover) ? { thumbMediaId: edit.cover.thumbMediaId, thumbUrl: edit.cover.previewUrl, crops: edit.cover.crops } : {}
    setDraftList((prev) => ({
      ...prev,
      items: prev.items.map((item) => item.mediaId !== targetMediaId ? item : { ...item, articles: item.articles.map((itemArticle, itemIndex) => itemIndex !== index ? itemArticle : { ...itemArticle, title: nextTitle, ...nextCover }) }),
    }))
    invalidateDetail(targetMediaId)
    toast.success('已同步到微信后台')
  }

  /** 同步编排稿：新建一条草稿再删掉被取代的旧草稿；移出的篇各自新建一条单篇草稿。baseMediaId 为空 = 新推送 */
  const savePush = async ({ baseMediaId }: { baseMediaId: string | null }) => {
    const account = activeAccountRef.current
    const key = defaultTo(baseMediaId, NEW_PUSH_KEY)
    const draft = pushDraftMapRef.current[key]
    if (isNil(account) || isVirtualDemoWechatAccountId(account.id) || isNil(draft) || draft.slots.length === 0) return
    setIsWriting(true)
    const epoch = epochRef.current
    // 被取代的旧草稿：这条推送原来那条，加上篇目全被拿走的其他草稿
    const consumed = new Set<string>()
    if (isNotNil(baseMediaId)) consumed.add(baseMediaId)
    const referenced = new Map<string, Set<number>>()
    for (const slot of draft.slots) {
      if (slot.source !== 'wechat' || slot.mediaId === baseMediaId) continue
      const indexes = defaultTo(referenced.get(slot.mediaId), new Set<number>())
      indexes.add(slot.index)
      referenced.set(slot.mediaId, indexes)
    }
    for (const [sourceMediaId, indexes] of referenced) {
      const sourceCount = draftListRef.current.items.find((item) => item.mediaId === sourceMediaId)?.articles.length
      if (isNotNil(sourceCount) && indexes.size >= sourceCount) consumed.add(sourceMediaId)
    }
    const result = await rebuildPush({
      ctx: makeCtx(account),
      slots: draft.slots,
      movedOut: movedOutSlotsOf(draft).map((item) => item.slot),
      consumedMediaIds: [...consumed],
    })
    setIsWriting(false)
    if (epochRef.current !== epoch) return
    if ('error' in result) {
      toast.error(result.error.hint)
      return
    }
    finishRebuild({ result: result.value, baseKey: key, consumedMediaIds: [...consumed] })
  }

  const finishRebuild = ({ result, baseKey, consumedMediaIds }: { result: I_RebuildResult; baseKey: string; consumedMediaIds: string[] }) => {
    setPushDraftMap((prev) => omit(prev, [baseKey]))
    setDraftDetailMap((prev) => omit(prev, consumedMediaIds))
    setArticleEditMap((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !consumedMediaIds.some((id) => key.startsWith(`${id}:`)))))
    setDraftList((prev) => ({
      ...prev,
      items: prev.items.filter((item) => !consumedMediaIds.includes(item.mediaId)),
      // 少了被取代的旧草稿，多了重建的那条与移出的篇各自的那几条
      totalCount: Math.max(0, prev.totalCount - consumedMediaIds.length + 1 + result.movedOutMediaIds.length),
    }))
    void refresh()
    navigateRef.current(`/${routerPaths.wechatDraft}/${encodeURIComponent(result.mediaId)}`)
    if (result.undeleted.length === 0) {
      if (result.movedOutMediaIds.length > 0) toast.success(`已重建；移出的 ${result.movedOutMediaIds.length} 篇各自成为了一条草稿`)
      else toast.success(baseKey === NEW_PUSH_KEY ? '已创建草稿' : '已重建，草稿 id 已变')
    } else toast(`${result.undeleted.length} 条旧草稿没删掉：${result.undeleted[0].hint}`, { icon: '⚠️' })
  }

  /** 删除整条草稿（不可撤销；确认框由界面负责） */
  const deleteDraftWithCleanup = async ({ targetMediaId }: { targetMediaId: string }) => {
    const account = activeAccountRef.current
    if (isNil(account) || isVirtualDemoWechatAccountId(account.id)) return
    setIsWriting(true)
    const epoch = epochRef.current
    const result = await removeDraft({ ctx: makeCtx(account), mediaId: targetMediaId })
    setIsWriting(false)
    if (epochRef.current !== epoch) return
    if ('error' in result) {
      toast.error(result.error.hint)
      return
    }
    setDraftDetailMap((prev) => omit(prev, [targetMediaId]))
    setPushDraftMap((prev) => omit(prev, [targetMediaId]))
    setArticleEditMap((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !key.startsWith(`${targetMediaId}:`))))
    setDraftList((prev) => ({ ...prev, items: prev.items.filter((item) => item.mediaId !== targetMediaId), totalCount: Math.max(0, prev.totalCount - 1) }))
    if (mediaIdRef.current === targetMediaId) navigateRef.current(`/${routerPaths.wechatDraft}`)
    toast.success('已删除')
  }

  /** 把某一篇放回写前快照的样子（标题等信息、正文、封面都写回；封面用的是快照里那一条草稿自己的素材） */
  const restoreSnapshot = async (snapshot: I_DraftSnapshot) => {
    const account = activeAccountRef.current
    const entry = draftDetailMapRef.current[snapshot.mediaId]
    if (isNil(account) || isVirtualDemoWechatAccountId(account.id) || isNil(entry) || entry.status !== 'ready') return
    const current = entry.detail.articles[snapshot.index]
    if (isNil(current)) return
    const { article } = snapshot
    const fields: I_DraftArticleFields = {
      title: article.title,
      author: article.author,
      digest: article.digest,
      contentSourceUrl: article.contentSourceUrl,
      needOpenComment: article.needOpenComment,
      onlyFansCanComment: article.onlyFansCanComment,
    }
    const edit: I_ArticleEdit = {
      fields,
      content: { html: article.content, fromLabel: '写前快照' },
      cover: article.thumbMediaId === '' ? undefined : { thumbMediaId: article.thumbMediaId, previewUrl: article.thumbUrl, crops: article.crops },
    }
    setIsWriting(true)
    const epoch = epochRef.current
    const result = await writeArticle({ ctx: makeCtx(account), mediaId: snapshot.mediaId, index: snapshot.index, article: current, edit })
    setIsWriting(false)
    if (epochRef.current !== epoch) return
    if ('error' in result) {
      toast.error(result.error.hint)
      return
    }
    invalidateDetail(snapshot.mediaId)
    toast.success('已恢复到写入前的样子')
  }

  return {
    accounts, activeAccount, draftList, draftDetailMap, pushDraftMap, articleEditMap, draftSnapshots,
    isNewPush, isWriting, isVirtualDemo, isCanHideVirtualDemo, realAccountCount: realAccounts.length,
    refresh, loadMore, retryDetail, selectAccount, openArticle, openNewPush, hideVirtualDemo,
    saveArticle, savePush, deleteDraft: deleteDraftWithCleanup, restoreSnapshot,
  }
}

export type T_DraftBox = ReturnType<typeof useDraftBox>

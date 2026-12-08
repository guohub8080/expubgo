/** @jsxImportSource react */
/**
 * 从素材库里挑一张图（草稿箱配封面、编排稿选封面、封面制作都用它）：图片素材铺成瀑布流
 * （排布是公共件 ImageFlow；每块高度跟着原图比例走、不裁切；横图占两列——「适合横向的就横向铺」），点一张就是选中。
 * 翻页看：一页就是接口的一页（20 条，最新在前），页码、上一页 / 下一页、跳页都在下面的分页器上（输进页码就跳）；
 * 看到哪一页就悄悄把下一页（连缩略图）备好，翻过去不用等；取过的页记在内存里，翻回去不再请求。
 * 按文件名找：官方没有按名称搜素材的接口，找的时候把所有页翻一遍、自己筛，边找边出结果，结果在内存里分页。
 * 只在展开时挂着：不展开不发请求；换账号清掉重来，旧账号在路上的响应一律不收。
 * 缩略图走图床的缩略变体（materialThumbUrlOf），取不到退回原图；排布要先知道每张图多宽，没量够之前先画骨架。
 * 图片地址不能带来源（带了只给占位图），所以显式写 no-referrer。
 */
import { useEffect, useRef, useState } from 'react'
import { CornerDownLeft, FileStack, ImageOff, Loader2, RefreshCw, Search, X } from 'lucide-react'
import { clamp } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import {
  Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
} from '@shadcn/components/ui/pagination.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import {
  WECHAT_MATERIAL_PAGE_SIZE,
  fetchMaterialList,
  type I_MaterialItem,
  type I_MaterialListPage,
  type I_WechatApiFailure,
} from '@dev/wechatApi'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import ImageFlow from '@dev/components/imageFlow/ImageFlow'
import { markImageBroken, prefetchImageRatios, useImageRatios } from '@dev/components/imageFlow/useImageRatios'
import { pageCountOf } from '../hooks/useMaterialLibrary'
import { isMaterialMatch, materialNameOf, materialThumbUrlOf, pagerItems } from '../utils'

interface I_MaterialImagePickerProps {
  /** 当前的公众号；没有账号时只提示，不发请求 */
  account: I_WechatApiAccount | undefined
  /** 已经选中的那条（高亮） */
  selectedMediaId: string
  onPick: (item: I_MaterialItem) => void
}

/** 输入停顿这么久才开始找（边打边找会一串请求） */
const SEARCH_DEBOUNCE_MS = 200
/** 跳页时还可能再补一位的数，停这么久再跳 */
const JUMP_WAIT_MS = 600
/** 瀑布流的一列目标宽度（像素）：比素材库页的（200）小一档，选择器是弹窗里的工具，不是浏览页 */
const PICKER_COLUMN_WIDTH = 150
const PICKER_MIN_COLUMNS = 2
/** 横图占两列（2026-12-08 站长：「适合横向的就横向铺」）：宽高比 1.5 以上的占两列，方图 / 竖图占一列 */
const PICKER_WIDE_SPAN = { minRatio: 1.5, columns: 2 }
/** 选择器里瀑布流的排法（间隙跟素材库页一样是 12） */
const PICKER_FLOW = { columnWidth: PICKER_COLUMN_WIDTH, minColumns: PICKER_MIN_COLUMNS, wideSpan: PICKER_WIDE_SPAN }

type T_LoadedPage = { value: I_MaterialListPage } | { error: I_WechatApiFailure }

/** 平时翻页看的状态：当前这一页 */
interface I_PickerState {
  status: 'loading' | 'error' | 'ready'
  page: number
  totalPages: number
  /** 图片素材总数（第一页回来后才有） */
  totalCount: number
  items: I_MaterialItem[]
  failure: I_WechatApiFailure | null
}

/** 按文件名找的状态：结果与进度 */
interface I_PickerSearch {
  results: I_MaterialItem[]
  /** 正在翻页找 */
  isSearching: boolean
  /** 已经查到第几页 */
  donePages: number
  /** 没找完就断了（有页取不到）：结果可能不全 */
  isIncomplete: boolean
}

const INITIAL_STATE: I_PickerState = { status: 'loading', page: 1, totalPages: 1, totalCount: 0, items: [], failure: null }
const INITIAL_SEARCH: I_PickerSearch = { results: [], isSearching: false, donePages: 0, isIncomplete: false }

/** 没有账号时的占位原因（组件里不会走到取数那一步） */
const NO_ACCOUNT: I_WechatApiFailure = { hint: '还没有添加公众号', ips: [], raw: '' }

const itemKeyOf = (item: I_MaterialItem): string => item.mediaId
const placeholderRatio = (): number => 1
const renderNothing = (): null => null

/** 骨架：这一页还在取、或者这一页的图还没量够时，先按瀑布流摆一圈灰块 */
function ThumbSkeleton() {
  return (
    <ImageFlow<I_MaterialItem>
      items={[]}
      keyOf={itemKeyOf}
      ratioOf={placeholderRatio}
      renderTile={renderNothing}
      isReady={false}
      {...PICKER_FLOW}
    />
  )
}

/** 没东西可摆时的一句说明 */
function Note({ text, hint, isError = false }: { text: string; hint?: string; isError?: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-md border border-dashed py-6 text-center text-muted-foreground">
      <FileStack className="size-6 opacity-60" />
      <span className={cn('text-xs', isError && 'text-destructive')}>{text}</span>
      {isNotNil(hint) && <span className="text-[11px]">{hint}</span>}
    </div>
  )
}

export default function MaterialImagePicker({ account, selectedMediaId, onPick }: I_MaterialImagePickerProps) {
  const [state, setState] = useState<I_PickerState>(INITIAL_STATE)
  const [query, setQuery] = useState('')
  const [keyword, setKeyword] = useState('')
  const [search, setSearch] = useState<I_PickerSearch>(INITIAL_SEARCH)
  /** 搜索结果里正看着第几页（结果在内存里切的页） */
  const [searchPage, setSearchPage] = useState(1)
  /** 跳页输入框里的字 */
  const [jumpText, setJumpText] = useState('1')
  /** 还可能再补一位的数：停一下再跳，等的是这个计时器 */
  const jumpTimerRef = useRef<number | undefined>(undefined)
  /** 在途的取页请求：页码 → 请求（失败的不留） */
  const inflightRef = useRef(new Map<number, Promise<T_LoadedPage>>())
  /** 已经到手的页：页码 → 那一页（翻回去直接摆，不等） */
  const loadedPagesRef = useRef(new Map<number, I_MaterialListPage>())
  /** 换账号、卸载都换代：旧代号的响应不收 */
  const epochRef = useRef(0)
  /** 翻页每次换代：连点几下以最后一次为准，路上的页不等 */
  const pageEpochRef = useRef(0)
  /** 每次找东西一个代号：换词、换账号后，旧的那一轮回来得再晚也不收 */
  const searchEpochRef = useRef(0)
  const accountRef = useRef(account)
  accountRef.current = account
  const stateRef = useRef(state)
  stateRef.current = state

  /** 取某一页：到过手的直接给、在途的等它，都没问接口；失败的从缓存里拿掉，下次重取 */
  const loadPage = (page: number): Promise<T_LoadedPage> => {
    const current = accountRef.current
    if (isNil(current)) return Promise.resolve({ error: NO_ACCOUNT })
    const loaded = loadedPagesRef.current.get(page)
    if (isNotNil(loaded)) return Promise.resolve({ value: loaded })
    const inflight = inflightRef.current.get(page)
    if (isNotNil(inflight)) return inflight
    const epoch = epochRef.current
    const request = fetchMaterialList({ account: current, type: 'image', offset: (page - 1) * WECHAT_MATERIAL_PAGE_SIZE }).then((result): T_LoadedPage => {
      if ('error' in result) inflightRef.current.delete(page)
      // 换了账号才回来的不记（换账号那一步已经清过缓存）
      else if (epochRef.current === epoch) loadedPagesRef.current.set(page, result.value)
      return result
    })
    inflightRef.current.set(page, request)
    return request
  }

  /** 悄悄把某一页备好（连缩略图一起量了），翻过去不用等；取不到就算了，翻到时再取 */
  const prefetchPage = (page: number) => {
    void loadPage(page).then((result) => {
      if ('value' in result) prefetchImageRatios(result.value.items.map((item) => materialThumbUrlOf(item.url)))
    })
  }

  /** 翻到某一页并摆出来：到过手的立刻摆，没到手的先画骨架。不是末页就顺手把下一页备好 */
  const showPage = (target: number) => {
    const accountEpoch = epochRef.current
    const pageEpoch = (pageEpochRef.current += 1)
    const loaded = loadedPagesRef.current.get(target)
    if (isNotNil(loaded)) {
      setState({ status: 'ready', page: target, totalPages: pageCountOf(loaded.totalCount), totalCount: loaded.totalCount, items: loaded.items, failure: null })
      if (target < pageCountOf(loaded.totalCount)) prefetchPage(target + 1)
      return
    }
    setState((prev) => ({ ...prev, status: 'loading', page: target, items: [], failure: null }))
    void loadPage(target).then((result) => {
      if (epochRef.current !== accountEpoch || pageEpochRef.current !== pageEpoch) return
      if ('error' in result) {
        setState((prev) => ({ ...prev, status: 'error', failure: result.error }))
        return
      }
      const { items, totalCount } = result.value
      const totalPages = pageCountOf(totalCount)
      // 这一页已经不存在了（别处删过素材）：落到最后一页
      if (items.length === 0 && target > totalPages) {
        showPage(totalPages)
        return
      }
      setState({ status: 'ready', page: target, totalPages, totalCount, items: items.filter((item) => item.url !== ''), failure: null })
      if (target < totalPages) prefetchPage(target + 1)
    })
  }

  /** 搜整个素材库：从第一页翻到最后一页，边找边出结果；中途有页取不到就停在那儿（结果可能不全） */
  const runSearch = async (target: string) => {
    const accountEpoch = epochRef.current
    const searchEpoch = (searchEpochRef.current += 1)
    const isStale = () => epochRef.current !== accountEpoch || searchEpochRef.current !== searchEpoch
    setSearch({ results: [], isSearching: true, donePages: 0, isIncomplete: false })
    setSearchPage(1)
    let matched: I_MaterialItem[] = []
    let done = 0
    // 总页数先按平时看到的估，第一页回来后换成接口给的
    let total = stateRef.current.totalPages
    let isIncomplete = false
    for (let page = 1; ; page += 1) {
      const result = await loadPage(page)
      if (isStale()) return
      if ('error' in result) {
        isIncomplete = true
        break
      }
      const { items, totalCount } = result.value
      matched = [...matched, ...items.filter((item) => item.url !== '' && isMaterialMatch(item, target))]
      total = pageCountOf(totalCount)
      done = page
      setSearch({ results: matched, isSearching: true, donePages: done, isIncomplete: false })
      if (page >= total) break
    }
    if (isStale()) return
    setSearch((prev) => ({ ...prev, isSearching: false, isIncomplete }))
  }
  const runSearchRef = useRef(runSearch)
  runSearchRef.current = runSearch

  const isSearchMode = keyword !== ''
  const results = search.results
  const totalPages = isSearchMode ? pageCountOf(results.length) : state.totalPages
  const page = isSearchMode ? searchPage : state.page
  const items = isSearchMode
    ? results.slice((searchPage - 1) * WECHAT_MATERIAL_PAGE_SIZE, searchPage * WECHAT_MATERIAL_PAGE_SIZE)
    : state.items
  const failureText = isNotNil(state.failure) ? state.failure.hint : ''

  // 挂上 / 换账号：清缓存与已经找到的，从第一页看起
  useEffect(() => {
    epochRef.current += 1
    pageEpochRef.current += 1
    searchEpochRef.current += 1
    inflightRef.current.clear()
    loadedPagesRef.current.clear()
    setQuery('')
    setKeyword('')
    setSearch(INITIAL_SEARCH)
    setSearchPage(1)
    showPage(1)
    return () => {
      epochRef.current += 1
      pageEpochRef.current += 1
    }
    // showPage 每次渲染都是新的，不进依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id])

  // 输入停顿一下再把词定下来
  useEffect(() => {
    const timer = window.setTimeout(() => setKeyword(query.trim().toLowerCase()), SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [query])

  // 换了词：空词退出搜索（回到平时看的那一页），否则从头找一遍
  useEffect(() => {
    searchEpochRef.current += 1
    setSearchPage(1)
    if (keyword === '') {
      setSearch(INITIAL_SEARCH)
      return
    }
    void runSearchRef.current(keyword)
  }, [keyword])

  // 翻页（不管从哪儿发起的）都把跳页输入框里的数跟回来；从别处翻了页，还在等着跳的那个数就作废
  useEffect(() => {
    window.clearTimeout(jumpTimerRef.current)
    setJumpText(String(page))
  }, [page])
  useEffect(() => () => { window.clearTimeout(jumpTimerRef.current) }, [])

  const variantUrls = items.map((item) => materialThumbUrlOf(item.url))
  const variants = useImageRatios(variantUrls)
  /** 缩略图地址：缩略变体取不到的退回原图 */
  const thumbUrlOf = (item: I_MaterialItem): string => {
    const variant = materialThumbUrlOf(item.url)
    return variant !== item.url && variants.isBroken(variant) ? item.url : variant
  }
  const thumbs = useImageRatios(items.map(thumbUrlOf))
  const isMeasured = variants.isReady && thumbs.isReady

  /** 翻到第几页：搜索结果是在内存里切的页，平时要问接口 */
  const goToPage = (nextPage: number) => {
    const target = clamp(nextPage, 1, totalPages)
    if (isSearchMode) setSearchPage(target)
    else showPage(target)
  }

  /** 跳页：翻到输入框里那个数（空着就还原成当前页；超界按首尾夹住） */
  const jumpTo = (digits: string) => {
    window.clearTimeout(jumpTimerRef.current)
    if (digits === '') {
      setJumpText(String(page))
      return
    }
    const target = clamp(Number(digits), 1, totalPages)
    setJumpText(String(target))
    goToPage(target)
  }

  /**
   * 输入跳页：一输就跳，不用再点回车。这个数不可能再往后补位（补一位就越界）就立刻跳；
   * 还可能补位的（比如共 43 页时打了个 4）停一下再跳，等人把后面的数打完。回车、失焦都是立刻跳。
   */
  const onJumpChange = (value: string) => {
    const digits = value.replace(/[^\d]/g, '')
    setJumpText(digits)
    window.clearTimeout(jumpTimerRef.current)
    if (digits === '') return
    if (Number(digits) * 10 <= totalPages) {
      jumpTimerRef.current = window.setTimeout(() => jumpTo(digits), JUMP_WAIT_MS)
      return
    }
    jumpTo(digits)
  }

  /** 工具行右边的那句状态话 */
  const statusText = (): string => {
    if (isSearchMode) {
      if (search.isSearching) return `正在找，已查 ${search.donePages} / ${state.totalPages} 页，找到 ${results.length} 张`
      return search.isIncomplete ? `找到 ${results.length} 张，有页没取到，结果可能不全` : `找到 ${results.length} 张`
    }
    if (state.status === 'loading') return '正在取素材库…'
    if (state.status === 'error') return `素材库没取到：${failureText}`
    return `共 ${state.totalCount} 张`
  }

  const isPageMiss = isSearchMode ? results.length === 0 : state.status === 'ready' && state.items.length === 0
  const isPagerVisible = !isPageMiss && totalPages > 0

  /** 缩略图区里摆什么 */
  const renderBody = () => {
    if (isNil(account)) return <Note text="还没有添加公众号" />
    if (!isSearchMode && state.status === 'loading') return <ThumbSkeleton />
    if (!isSearchMode && state.status === 'error') return <Note text="素材库没取到" hint={failureText} isError />
    if (isPageMiss) {
      if (isSearchMode) {
        return (
          <div className="flex items-center justify-center gap-1.5 py-5 text-xs text-muted-foreground">
            {search.isSearching ? <><Loader2 className="size-3.5 animate-spin" /><span>正在找…</span></> : <span>没有文件名包含「{query.trim()}」的图片</span>}
          </div>
        )
      }
      return <Note text="素材库里没有图片" hint="先去「素材库」传几张进来" />
    }
    if (!isMeasured) return <ThumbSkeleton />
    return (
      <ImageFlow<I_MaterialItem>
        items={items}
        keyOf={itemKeyOf}
        ratioOf={(item) => thumbs.ratioOf(thumbUrlOf(item))}
        {...PICKER_FLOW}
        renderTile={({ item, imageWidth, imageHeight }) => {
          const thumbUrl = thumbUrlOf(item)
          const name = materialNameOf(item)
          const isSelected = item.mediaId === selectedMediaId
          return (
            <button
              type="button"
              title={name}
              aria-label={`选这张：${name}`}
              aria-pressed={isSelected}
              onClick={() => onPick(item)}
              // 图框与原图同一个比例（瀑布流量好的），整张都看得到、不裁
              style={{ width: imageWidth, height: imageHeight }}
              className={cn(
                'mx-auto block max-w-full cursor-pointer overflow-hidden rounded-md border bg-white transition-shadow hover:ring-2 hover:ring-primary dark:bg-neutral-950',
                isSelected && 'border-primary ring-2 ring-primary',
              )}
            >
              {thumbs.isBroken(thumbUrl) ? (
                <span className="flex h-full w-full items-center justify-center text-muted-foreground/40"><ImageOff className="size-5" /></span>
              ) : (
                <img
                  src={thumbUrl}
                  alt=""
                  decoding="async"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() => markImageBroken(thumbUrl)}
                  className="h-full w-full object-cover"
                />
              )}
            </button>
          )
        }}
      />
    )
  }

  return (
    <div className="space-y-2">
      {/* 工具行：按文件名找 + 一句状态（没取到时带重试） */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground/70" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="按文件名找"
            aria-label="按文件名找"
            spellCheck={false}
            autoComplete="off"
            disabled={isNil(account) || (state.status === 'ready' && state.totalCount === 0)}
            className={cn('h-8 pl-8 text-xs', query !== '' && 'pr-8')}
          />
          {query !== '' && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="清空搜索"
              title="清空搜索"
              className="absolute top-1/2 right-2 flex size-4 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <span className="shrink-0 text-xs leading-5 text-muted-foreground tabular-nums select-none">{statusText()}</span>
        {!isSearchMode && state.status === 'error' && (
          <button
            type="button"
            onClick={() => showPage(state.page)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs text-foreground transition-colors hover:text-primary"
          >
            <RefreshCw className="size-3" />
            重试
          </button>
        )}
      </div>

      {/* 缩略图区：图放大以后一页摆不下时自己滚，不把分页器顶出视野（最多占到窗口高度的一半多一点，下面的裁剪窗格还能露着头）。整块不可选中（里面没有输入框），连点、拖过缩略图不会高亮一片 */}
      <div className="max-h-[56vh] select-none overflow-y-auto">{renderBody()}</div>

      {/* 分页：页码 + 上一页 / 下一页 + 跳页（取数途中不禁用：连点几下以最后一次为准） */}
      {isPagerVisible && (
        <Pagination aria-label="素材分页" className="mx-0 w-auto flex-wrap justify-between gap-2">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#"
                onClick={(event) => { event.preventDefault(); goToPage(page - 1) }}
                aria-disabled={page <= 1}
                tabIndex={page <= 1 ? -1 : undefined}
                className={cn('h-8 text-xs', page <= 1 && 'pointer-events-none opacity-50')}
              />
            </PaginationItem>
            {pagerItems({ page, totalPages }).map((item, index) => (item === 'gap' ? (
              <PaginationItem key={`gap-${index}`}><PaginationEllipsis className="h-8" /></PaginationItem>
            ) : (
              <PaginationItem key={item}>
                <PaginationLink
                  href="#"
                  isActive={item === page}
                  onClick={(event) => { event.preventDefault(); goToPage(item) }}
                  size="icon-sm"
                  className="font-mono text-xs tabular-nums"
                >
                  {item}
                </PaginationLink>
              </PaginationItem>
            )))}
            <PaginationItem>
              <PaginationNext
                href="#"
                onClick={(event) => { event.preventDefault(); goToPage(page + 1) }}
                aria-disabled={page >= totalPages}
                tabIndex={page >= totalPages ? -1 : undefined}
                className={cn('h-8 text-xs', page >= totalPages && 'pointer-events-none opacity-50')}
              />
            </PaginationItem>
          </PaginationContent>
          <form
            className="flex items-center gap-1 text-[11px] text-muted-foreground"
            onSubmit={(event) => {
              event.preventDefault()
              jumpTo(jumpText)
            }}
          >
            <span className="select-none">跳至</span>
            <Input
              value={jumpText}
              onChange={(event) => onJumpChange(event.target.value)}
              // 点进去数字是全选的：直接打数就是换掉，不会接在原来的页码后面
              onFocus={(event) => event.currentTarget.select()}
              onClick={(event) => event.currentTarget.select()}
              onBlur={() => jumpTo(jumpText)}
              inputMode="numeric"
              aria-label="跳到的页码"
              className="h-7 w-11 px-1 text-center font-mono text-xs tabular-nums"
            />
            <Button type="submit" variant="outline" size="icon-xs" aria-label="跳到这一页" title="跳到这一页" className="text-muted-foreground">
              <CornerDownLeft />
            </Button>
          </form>
        </Pagination>
      )}
    </div>
  )
}

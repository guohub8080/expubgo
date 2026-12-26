/** @jsxImportSource react */
/**
 * 从素材库里挑一张图（草稿箱配封面、编排稿选封面、封面制作都用它）：图片素材铺成格子（排布是公共件 ImageFlow，
 * 与素材库页同一套——每张图按宽高比占几格、整张显示不裁；2026-12-08 站长：「素材库和 modal 里的素材库都是一样的」），点一张就是选中。
 * 缩略图区不限高：弹窗自己会滚。
 */
import { useEffect, useRef, useState } from 'react'
import { CornerDownLeft, FileStack, ImageOff, Loader2, RefreshCw } from 'lucide-react'
import { clamp } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Input } from '@shadcn/components/ui/input.tsx'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@shadcn/components/ui/pagination.tsx'
import { SearchInput, ToolbarRow } from '@shadcn/components/ui/toolbar-row.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import {
  WECHAT_MATERIAL_PAGE_SIZE,
  fetchMaterialList,
  type I_MaterialItem,
  type I_MaterialListPage,
  type I_WechatApiFailure,
} from '@dev/wechatApi'
import { WechatApiErrorCard } from '@apps/WechatDraft/components/WechatApiErrorCard'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import ImageFlow from '@dev/components/imageFlow/ImageFlow'
import { flowFigureStyle } from '@dev/components/imageFlow/flowBox'
import { markImageBroken, prefetchImageRatios, useImageRatios } from '@dev/components/imageFlow/useImageRatios'
import { pageCountOf } from '../hooks/useMaterialLibrary'
import { isMaterialMatch, materialNameOf, materialThumbUrlOf, pagerItems } from '../utils'

interface I_MaterialImagePickerProps {
  account: I_WechatApiAccount | undefined
  selectedMediaId: string
  onPick: (item: I_MaterialItem) => void
}

const SEARCH_DEBOUNCE_MS = 200
const JUMP_WAIT_MS = 600

type T_LoadedPage = { value: I_MaterialListPage } | { error: I_WechatApiFailure }

interface I_PickerState {
  status: 'loading' | 'error' | 'ready'
  page: number
  totalPages: number
  totalCount: number
  items: I_MaterialItem[]
  failure: I_WechatApiFailure | null
}

interface I_PickerSearch {
  results: I_MaterialItem[]
  isSearching: boolean
  donePages: number
  isIncomplete: boolean
}

const INITIAL_STATE: I_PickerState = {
  status: 'loading',
  page: 1,
  totalPages: 1,
  totalCount: 0,
  items: [],
  failure: null,
}
const INITIAL_SEARCH: I_PickerSearch = {
  results: [],
  isSearching: false,
  donePages: 0,
  isIncomplete: false,
}

const NO_ACCOUNT: I_WechatApiFailure = { hint: '还没有添加公众号', ips: [], raw: '' }

const itemKeyOf = (item: I_MaterialItem): string => item.mediaId

function Note({ text, hint, isError = false }: { text: string; hint?: string; isError?: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-card/50 py-6 text-center text-muted-foreground">
      <FileStack className="size-6 opacity-60" />
      <span className={cn('text-xs', isError && 'text-error-foreground')}>{text}</span>
      {isNotNil(hint) && <span className="text-[11px]">{hint}</span>}
    </div>
  )
}

export default function MaterialImagePicker({
  account,
  selectedMediaId,
  onPick,
}: I_MaterialImagePickerProps) {
  const [state, setState] = useState<I_PickerState>(INITIAL_STATE)
  const [query, setQuery] = useState('')
  const [keyword, setKeyword] = useState('')
  const [search, setSearch] = useState<I_PickerSearch>(INITIAL_SEARCH)
  const [searchPage, setSearchPage] = useState(1)
  const [jumpText, setJumpText] = useState('1')
  const jumpTimerRef = useRef<number | undefined>(void 0)
  const inflightRef = useRef(new Map<number, Promise<T_LoadedPage>>())
  const loadedPagesRef = useRef(new Map<number, I_MaterialListPage>())
  const epochRef = useRef(0)
  const pageEpochRef = useRef(0)
  const searchEpochRef = useRef(0)
  const accountRef = useRef(account)
  accountRef.current = account
  const stateRef = useRef(state)
  stateRef.current = state

  const loadPage = (page: number): Promise<T_LoadedPage> => {
    const current = accountRef.current
    if (isNil(current)) return Promise.resolve({ error: NO_ACCOUNT })
    const loaded = loadedPagesRef.current.get(page)
    if (isNotNil(loaded)) return Promise.resolve({ value: loaded })
    const inflight = inflightRef.current.get(page)
    if (isNotNil(inflight)) return inflight
    const epoch = epochRef.current
    const request = fetchMaterialList({
      account: current,
      type: 'image',
      offset: (page - 1) * WECHAT_MATERIAL_PAGE_SIZE,
    }).then((result): T_LoadedPage => {
      if ('error' in result) inflightRef.current.delete(page)
      else if (epochRef.current === epoch) loadedPagesRef.current.set(page, result.value)
      return result
    })
    inflightRef.current.set(page, request)
    return request
  }

  const prefetchPage = (page: number) => {
    void loadPage(page).then((result) => {
      if ('value' in result) {
        prefetchImageRatios(result.value.items.map((item) => materialThumbUrlOf(item.url)))
      }
    })
  }

  const showPage = (target: number) => {
    const accountEpoch = epochRef.current
    const pageEpoch = (pageEpochRef.current += 1)
    const loaded = loadedPagesRef.current.get(target)
    if (isNotNil(loaded)) {
      setState({
        status: 'ready',
        page: target,
        totalPages: pageCountOf(loaded.totalCount),
        totalCount: loaded.totalCount,
        items: loaded.items,
        failure: null,
      })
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
      if (items.length === 0 && target > totalPages) {
        showPage(totalPages)
        return
      }
      setState({
        status: 'ready',
        page: target,
        totalPages,
        totalCount,
        items: items.filter((item) => item.url !== ''),
        failure: null,
      })
      if (target < totalPages) prefetchPage(target + 1)
    })
  }

  const runSearch = async (target: string) => {
    const accountEpoch = epochRef.current
    const searchEpoch = (searchEpochRef.current += 1)
    const isStale = () => epochRef.current !== accountEpoch || searchEpochRef.current !== searchEpoch
    setSearch({ results: [], isSearching: true, donePages: 0, isIncomplete: false })
    setSearchPage(1)
    let matched: I_MaterialItem[] = []
    let done = 0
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
      matched = [
        ...matched,
        ...items.filter((item) => item.url !== '' && isMaterialMatch(item, target)),
      ]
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
    ? results.slice(
        (searchPage - 1) * WECHAT_MATERIAL_PAGE_SIZE,
        searchPage * WECHAT_MATERIAL_PAGE_SIZE,
      )
    : state.items
  const failureText = isNotNil(state.failure) ? state.failure.hint : ''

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id])

  useEffect(() => {
    const timer = window.setTimeout(
      () => setKeyword(query.trim().toLowerCase()),
      SEARCH_DEBOUNCE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    searchEpochRef.current += 1
    setSearchPage(1)
    if (keyword === '') {
      setSearch(INITIAL_SEARCH)
      return
    }
    void runSearchRef.current(keyword)
  }, [keyword])

  useEffect(() => {
    window.clearTimeout(jumpTimerRef.current)
    setJumpText(String(page))
  }, [page])
  useEffect(
    () => () => {
      window.clearTimeout(jumpTimerRef.current)
    },
    [],
  )

  const variantUrls = items.map((item) => materialThumbUrlOf(item.url))
  const variants = useImageRatios(variantUrls)
  const thumbUrlOf = (item: I_MaterialItem): string => {
    const variant = materialThumbUrlOf(item.url)
    return variant !== item.url && variants.isBroken(variant) ? item.url : variant
  }
  const thumbs = useImageRatios(items.map(thumbUrlOf))
  const isMeasured = variants.isReady && thumbs.isReady

  const goToPage = (nextPage: number) => {
    const target = clamp(nextPage, 1, totalPages)
    if (isSearchMode) setSearchPage(target)
    else showPage(target)
  }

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

  const statusText = (): string => {
    if (isSearchMode) {
      if (search.isSearching) {
        return `正在找，已查 ${search.donePages} / ${state.totalPages} 页，找到 ${results.length} 张`
      }
      return search.isIncomplete
        ? `找到 ${results.length} 张，有页没取到，结果可能不全`
        : `找到 ${results.length} 张`
    }
    if (state.status === 'loading') return '正在取素材库…'
    if (state.status === 'error') return `素材库没取到：${failureText}`
    return `共 ${state.totalCount} 张`
  }

  const isPageMiss = isSearchMode
    ? results.length === 0
    : state.status === 'ready' && state.items.length === 0
  const isPagerVisible = !isPageMiss && totalPages > 0

  const renderBody = () => {
    if (isNil(account)) return <Note text="还没有添加公众号" />
    if (!isSearchMode && state.status === 'error' && isNotNil(state.failure)) {
      return (
        <div className="py-2">
          <WechatApiErrorCard failure={state.failure} onRetry={() => showPage(state.page)} />
        </div>
      )
    }
    if (isPageMiss) {
      if (isSearchMode) {
        return (
          <div className="flex items-center justify-center gap-1.5 py-5 text-xs text-muted-foreground">
            {search.isSearching ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>正在找…</span>
              </>
            ) : (
              <span>没有文件名包含「{query.trim()}」的图片</span>
            )}
          </div>
        )
      }
      return <Note text="素材库里没有图片" hint="先去「素材库」传几张进来" />
    }
    const isPageLoading = !isSearchMode && state.status === 'loading'
    return (
      <ImageFlow<I_MaterialItem>
        items={isPageLoading ? [] : items}
        keyOf={itemKeyOf}
        ratioOf={(item) => thumbs.ratioOf(thumbUrlOf(item))}
        isReady={!isPageLoading && isMeasured}
        renderTile={({ item, box, cell }) => {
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
              className="flex h-full w-full cursor-pointer flex-col items-center justify-center"
            >
              <div
                style={flowFigureStyle({ box, cell })}
                className={cn(
                  'relative overflow-hidden rounded-md border bg-white transition-shadow hover:ring-2 hover:ring-primary dark:bg-neutral-950',
                  isSelected && 'border-primary ring-2 ring-primary',
                )}
              >
                {thumbs.isBroken(thumbUrl) ? (
                  <span className="flex h-full w-full items-center justify-center text-muted-foreground/40">
                    <ImageOff className="size-5" />
                  </span>
                ) : (
                  <img
                    src={thumbUrl}
                    alt=""
                    decoding="async"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => markImageBroken(thumbUrl)}
                    className="block h-auto w-full object-contain"
                  />
                )}
              </div>
            </button>
          )
        }}
      />
    )
  }

  return (
    <div className="space-y-2.5">
      {/* 工具行：统一锁定 32px (`sm`) */}
      <ToolbarRow size="sm" className="flex-nowrap">
        <SearchInput
          value={query}
          onValueChange={setQuery}
          onClear={() => setQuery('')}
          placeholder="按文件名找"
          aria-label="按文件名找"
          spellCheck={false}
          autoComplete="off"
          containerClassName="min-w-0 flex-1 sm:w-auto"
          disabled={isNil(account) || (state.status === 'ready' && state.totalCount === 0)}
        />
        <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums select-none">
          {statusText()}
        </span>
        {!isSearchMode && state.status === 'error' && (
          <Button variant="outline" size="xs" onClick={() => showPage(state.page)}>
            <RefreshCw className="size-3" />
            重试
          </Button>
        )}
      </ToolbarRow>

      <div className="select-none">{renderBody()}</div>

      {/* 分页与跳页：整行锁定 32px (`sm`) */}
      {isPagerVisible && (
        <ToolbarRow size="sm">
          <Pagination aria-label="素材分页" className="mx-0 w-auto justify-start">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(event) => {
                    event.preventDefault()
                    goToPage(page - 1)
                  }}
                  aria-disabled={page <= 1}
                  tabIndex={page <= 1 ? -1 : void 0}
                  className={cn(page <= 1 && 'pointer-events-none opacity-50')}
                />
              </PaginationItem>
              {pagerItems({ page, totalPages }).map((item, index) =>
                item === 'gap' ? (
                  <PaginationItem key={`gap-${index}`}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={item}>
                    <PaginationLink
                      href="#"
                      isActive={item === page}
                      onClick={(event) => {
                        event.preventDefault()
                        goToPage(item)
                      }}
                    >
                      {item}
                    </PaginationLink>
                  </PaginationItem>
                ),
              )}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(event) => {
                    event.preventDefault()
                    goToPage(page + 1)
                  }}
                  aria-disabled={page >= totalPages}
                  tabIndex={page >= totalPages ? -1 : void 0}
                  className={cn(page >= totalPages && 'pointer-events-none opacity-50')}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
          <form
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
            onSubmit={(event) => {
              event.preventDefault()
              jumpTo(jumpText)
            }}
          >
            <span className="select-none">跳至</span>
            <Input
              value={jumpText}
              onChange={(event) => onJumpChange(event.target.value)}
              onFocus={(event) => event.currentTarget.select()}
              onClick={(event) => event.currentTarget.select()}
              onBlur={() => jumpTo(jumpText)}
              inputMode="numeric"
              aria-label="跳到的页码"
              className="w-12 px-1.5 text-center font-mono text-xs tabular-nums"
            />
            <Button
              type="submit"
              variant="outline"
              size="icon-sm"
              aria-label="跳到这一页"
              title="跳到这一页"
            >
              <CornerDownLeft className="size-3.5" />
            </Button>
          </form>
        </ToolbarRow>
      )}
    </div>
  )
}

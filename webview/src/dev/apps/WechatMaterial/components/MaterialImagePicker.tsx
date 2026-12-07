/** @jsxImportSource react */
/**
 * 从素材库里挑一张图（草稿箱配封面用）：图片素材按页列出来，点一张就是选中。
 * 只在展开时挂着：不展开不发请求；挂上才取第一页，翻页再取那一页（每页 20 条，最新在前）。
 * 取过的页记在内存里，翻回去不再问接口；换账号清掉重来，旧账号在路上的响应一律不收。
 * 图片地址不能带来源（带了只给占位图），所以显式写 no-referrer。
 */
import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  WECHAT_MATERIAL_PAGE_SIZE,
  fetchMaterialList,
  type I_MaterialItem,
  type I_WechatApiFailure,
} from '@dev/wechatApi'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { cn } from '@shadcn/lib/utils.ts'
import { pageCountOf } from '../hooks/useMaterialLibrary'
import MaterialPager from './MaterialPager'

interface I_MaterialImagePickerProps {
  /** 当前的公众号；没有账号时只提示，不发请求 */
  account: I_WechatApiAccount | undefined
  /** 已经选中的那条（高亮） */
  selectedMediaId: string
  onPick: (item: I_MaterialItem) => void
}

type T_PickerState =
  | { status: 'loading'; page: number }
  | { status: 'error'; page: number; failure: I_WechatApiFailure }
  | { status: 'ready'; page: number; items: I_MaterialItem[]; totalCount: number }

const PICKER_LOADING: T_PickerState = { status: 'loading', page: 1 }

export default function MaterialImagePicker({ account, selectedMediaId, onPick }: I_MaterialImagePickerProps) {
  const [state, setState] = useState<T_PickerState>(PICKER_LOADING)
  /** 取过的页：页码 → 那一页 */
  const pageCacheRef = useRef(new Map<number, { items: I_MaterialItem[]; totalCount: number }>())
  /** 换账号、卸载都换代：旧代号的响应不收，也不入缓存 */
  const epochRef = useRef(0)
  const accountRef = useRef(account)
  accountRef.current = account

  /** 取某一页：取过的直接给缓存，没取过的问接口 */
  const loadPage = async (page: number) => {
    const current = accountRef.current
    if (isNil(current)) return
    const epoch = epochRef.current
    const cached = pageCacheRef.current.get(page)
    if (isNotNil(cached)) {
      setState({ status: 'ready', page, ...cached })
      return
    }
    setState({ status: 'loading', page })
    const result = await fetchMaterialList({ account: current, type: 'image', offset: (page - 1) * WECHAT_MATERIAL_PAGE_SIZE })
    if (epochRef.current !== epoch) return
    if ('error' in result) {
      setState({ status: 'error', page, failure: result.error })
      return
    }
    const loaded = { items: result.value.items, totalCount: result.value.totalCount }
    pageCacheRef.current.set(page, loaded)
    setState({ status: 'ready', page, ...loaded })
  }

  // 挂上 / 换账号：清缓存，从第一页取起
  useEffect(() => {
    epochRef.current += 1
    pageCacheRef.current.clear()
    if (isNotNil(accountRef.current)) void loadPage(1)
    return () => { epochRef.current += 1 }
    // loadPage 每次渲染都是新的，不进依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id])

  const isReady = state.status === 'ready'
  const page = state.page
  const items = isReady ? state.items.filter((item) => item.url !== '') : []

  const statusText = isNil(account)
    ? '还没有添加公众号。'
    : state.status === 'loading'
      ? '正在取素材库…'
      : state.status === 'error'
        ? `素材库没取到：${state.failure.hint}`
        : items.length === 0
          ? '素材库里没有图片。'
          : ''

  return (
    <div className="space-y-2">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <span className="min-w-0 text-xs leading-5 text-muted-foreground">{statusText}</span>
        {state.status === 'error' && (
          <button
            type="button"
            onClick={() => void loadPage(page)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs text-foreground transition-colors hover:text-primary"
          >
            <RefreshCw className="size-3" />
            重试
          </button>
        )}
        {isReady && items.length > 0 && (
          <MaterialPager page={page} totalPages={pageCountOf(state.totalCount)} onPage={(next) => void loadPage(next)} isShowNumbers={false} />
        )}
      </div>
      {isReady && items.length > 0 && (
        // 网格自己滚：素材多时不把下面的裁切窗格顶出视野
        <div className="max-h-[38vh] overflow-y-auto">
          <div className="columns-3 gap-2 lg:columns-6">
            {items.map((item) => {
              const isSelected = item.mediaId === selectedMediaId
              return (
                <button
                  key={item.mediaId}
                  type="button"
                  title={item.name}
                  aria-label={`选这张：${item.name}`}
                  aria-pressed={isSelected}
                  onClick={() => onPick(item)}
                  className={cn(
                    'mb-2 block w-full cursor-pointer break-inside-avoid overflow-hidden rounded-md border bg-muted/40 transition-shadow hover:ring-2 hover:ring-primary',
                    isSelected && 'ring-2 ring-primary',
                  )}
                >
                  <img src={item.url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} className="h-auto max-h-40 w-full object-contain" />
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

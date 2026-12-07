/** @jsxImportSource react */
/**
 * 封面制作的一张裁切卡：一档封面，各用各的图、各裁各的（图不动、框动）。
 * 抬头是用途、比例与官方尺寸；放了图，右端是「更换图片」下拉（本地图片 / 微信图链 / 从素材库选 / 撤掉这张图）。
 * 没放图时内容区是空状态：拖一张进来，或点下面三个入口；放了图就是图片框与坐标。
 * 素材库要调微信接口，只有桌面版有。整张卡都是拖放区。
 */
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useNavigate } from 'react-router'
import { ChevronDown, Image as ImageIcon, ImagePlus, Images, Link2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { defaultTo } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@shadcn/components/ui/dropdown-menu.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@shadcn/components/ui/card.tsx'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@shadcn/components/ui/empty.tsx'
import { cn } from '@shadcn/lib/utils.ts'
import { isDesktopRuntime } from '@dev/desktop'
import routerPaths from '@dev/router/paths.ts'
import { CoverCropEditor } from '@dev/components/wechatCoverCrop/CoverCropEditor'
import { CoverSourceRow, type I_CoverSourceStatus } from '@dev/components/wechatCoverCrop/CoverConfigDialog'
import type { I_MaterialItem } from '@dev/wechatApi'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import { isMmbizUrl } from '../slotImage'
import type { T_CoverSlot } from '../hooks/useCoverSlot'
import LibraryPickDialog from './LibraryPickDialog'

const IDLE_STATUS: I_CoverSourceStatus = { state: 'idle' }
const EMPTY_TITLE = '还没有图片'
const EMPTY_DESCRIPTION = '拖一张进来，或从下面选'
const FRAME_EMPTY_HINT = '把图片拖到这里'
const LOADING_HINT = '正在载入图片…'
const URL_PLACEHOLDER = 'https://mmbiz.qpic.cn/mmbiz_png/…'
const URL_INVALID = '仅支持微信图链（mmbiz.qpic.cn）'
const CODE_FONT = { fontFamily: 'var(--expub-code-font-family)' }

interface I_CoverSlotCardProps {
  /** 成品的左段还是右段（只作标记，给自动化认） */
  side: 'left' | 'right'
  slot: T_CoverSlot
  aspect: number
  label: string
  description: string
  /** 素材库归属的公众号；一个账号都没有就是 undefined */
  account: I_WechatApiAccount | undefined
}

function hasDraggedFiles(event: DragEvent<HTMLDivElement>): boolean {
  return Array.from(event.dataTransfer.types).includes('Files')
}

export default function CoverSlotCard({ side, slot, aspect, label, description, account }: I_CoverSlotCardProps) {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const urlInputRef = useRef<HTMLInputElement>(null)
  /** 拖着文件悬在这张卡上（进出子元素会连着触发 enter / leave，用计数抵消） */
  const dragDepthRef = useRef(0)
  const [isDragging, setIsDragging] = useState(false)
  const [isUrlEditing, setIsUrlEditing] = useState(false)
  const [urlText, setUrlText] = useState('')
  const [urlError, setUrlError] = useState('')
  const [isShowLibrary, setIsShowLibrary] = useState(false)
  const isDesktop = isDesktopRuntime()

  const { image, isLoading, failure } = slot
  const isEmpty = isNil(image) && !isLoading
  const paneUrl = isLoading ? '' : defaultTo(image?.url, '')

  // 填图链的那一行出来时，焦点直接落在输入框里
  useEffect(() => {
    if (isUrlEditing) urlInputRef.current?.focus()
  }, [isUrlEditing])

  const closeUrlEditing = () => {
    setIsUrlEditing(false)
    setUrlText('')
    setUrlError('')
  }

  const submitUrl = () => {
    const url = urlText.trim()
    if (!isMmbizUrl(url)) {
      setUrlError(URL_INVALID)
      return
    }
    closeUrlEditing()
    slot.load({ kind: 'remote', url })
  }

  /** 从素材库选：没有公众号就先去微信配置里添加 */
  const openLibrary = () => {
    if (isNil(account)) {
      toast('先在微信配置里添加公众号')
      navigate(`/${routerPaths.wechatSettings}`)
      return
    }
    setIsShowLibrary(true)
  }

  const pickFromLibrary = (item: I_MaterialItem) => {
    if (item.url === '') {
      toast.error('这条素材没有图片地址')
      return
    }
    slot.load({ kind: 'remote', url: item.url })
  }

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event)) return
    event.preventDefault()
    dragDepthRef.current += 1
    setIsDragging(true)
  }

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event)) return
    event.preventDefault()
  }

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event)) return
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setIsDragging(false)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragDepthRef.current = 0
    setIsDragging(false)
    const file = event.dataTransfer.files[0]
    if (isNil(file)) return
    closeUrlEditing()
    slot.load({ kind: 'file', file })
  }

  /** 三个图源入口，空状态里的按钮与下拉里的条目做的是同样三件事 */
  const sourceButtons = (
    <>
      <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
        <ImagePlus />
        本地图片
      </Button>
      <Button variant="outline" size="sm" onClick={() => setIsUrlEditing(true)}>
        <Link2 />
        微信图链
      </Button>
      {isDesktop && (
        <Button variant="outline" size="sm" onClick={openLibrary}>
          <Images />
          从素材库选
        </Button>
      )}
    </>
  )

  /** 填图链的那一行：抬头与图片框之间临时插进来 */
  const urlRow = isUrlEditing ? (
    <div className="mb-3 flex select-none items-center gap-2">
      <div className="min-w-0 flex-1">
        <CoverSourceRow label="微信图链" status={IDLE_STATUS} isInvalid={urlError !== ''} invalidText={URL_INVALID}>
          <input
            ref={urlInputRef}
            value={urlText}
            onChange={(event) => { setUrlText(event.target.value); setUrlError('') }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submitUrl()
              if (event.key === 'Escape') closeUrlEditing()
            }}
            placeholder={URL_PLACEHOLDER}
            aria-label="微信图链"
            aria-invalid={urlError !== ''}
            spellCheck={false}
            className="h-full min-w-0 flex-1 border-0 bg-transparent pl-2.5 pr-2 text-xs outline-none"
            style={CODE_FONT}
          />
        </CoverSourceRow>
      </div>
      <Button size="sm" onClick={submitUrl}>使用</Button>
      <Button size="sm" variant="ghost" onClick={closeUrlEditing}>取消</Button>
    </div>
  ) : void 0

  return (
    <Card
      data-cover-slot={side}
      className={cn('relative gap-4', isDragging && 'ring-2 ring-primary ring-offset-4 ring-offset-background')}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <CardHeader>
        <CardTitle>{label}</CardTitle>
        <CardDescription>{aspect} : 1，官方尺寸 {description}</CardDescription>
        {!isEmpty && (
          <CardAction>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={isLoading}>
                  更换图片
                  <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuGroup>
                  <DropdownMenuItem onSelect={() => fileInputRef.current?.click()}>
                    <ImagePlus />
                    本地图片
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setIsUrlEditing(true)}>
                    <Link2 />
                    微信图链
                  </DropdownMenuItem>
                  {isDesktop && (
                    <DropdownMenuItem onSelect={openLibrary}>
                      <Images />
                      从素材库选
                    </DropdownMenuItem>
                  )}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem onSelect={slot.clear}>
                    <X />
                    撤掉这张图
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </CardAction>
        )}
      </CardHeader>

      <CardContent>
        {isEmpty ? (
          <Empty className="aspect-[2.35/1] gap-4 border p-4 md:p-4">
            <EmptyHeader>
              <EmptyMedia variant="icon"><ImageIcon /></EmptyMedia>
              {/* 空状态是嵌在卡片内容区里的，标题与说明按卡片内的字号收小 */}
              <EmptyTitle className="text-sm">{EMPTY_TITLE}</EmptyTitle>
              <EmptyDescription className="text-xs">{failure === '' ? EMPTY_DESCRIPTION : failure}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">{sourceButtons}</div>
            </EmptyContent>
          </Empty>
        ) : (
          <CoverCropEditor
            isShowHeader={false}
            belowHeader={urlRow}
            label={label}
            description={description}
            aspect={aspect}
            url={paneUrl}
            crop={slot.crop}
            onChange={slot.setCrop}
            emptyHint={isLoading ? LOADING_HINT : FRAME_EMPTY_HINT}
          />
        )}
      </CardContent>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="选本地图片"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (isNotNil(file)) slot.load({ kind: 'file', file })
        }}
      />
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-10 flex select-none items-center justify-center rounded-xl border-2 border-dashed border-primary bg-primary/5 text-sm font-medium text-primary">
          松手放进这一格
        </div>
      )}
      {isShowLibrary && (
        <LibraryPickDialog
          isOpen={isShowLibrary}
          onOpenChange={setIsShowLibrary}
          account={account}
          onPick={pickFromLibrary}
        />
      )}
    </Card>
  )
}

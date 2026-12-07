/** @jsxImportSource react */
/**
 * 「当前篇」：标题 / 作者 / 摘要 / 原文链接 / 封面 / 留言开关，就地改；保存 = 整篇更新。
 * 改动先记在内存里（按「草稿:篇」记），切走再回来还在；点了保存才写进微信，以微信那边为准重取。
 * 每次写入前会留一份写前快照，写坏了可以一键放回去。
 */
import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { ImagePlus, RotateCcw } from 'lucide-react'
import toast from 'react-hot-toast'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import { Button } from '@shadcn/components/ui/button.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { defaultTo, omit } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import {
  centerCropsOfImage,
  deletePermanentImage,
  uploadNewCover,
  type I_DraftArticle,
  type I_DraftArticleFields,
} from '@dev/wechatApi'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { draftCoverStyle } from '../../draftCover'
import { articleEditKey, useWechatDraftStore, type I_ArticleEdit, type I_DraftSnapshot } from '../../store/useWechatDraftStore'
import { DirtyBar, Field, Section } from './shared'
import { inputClass, textareaClass } from './panelUtils'

/** 官方的长度限制（按字算） */
const TITLE_MAX = 32
const AUTHOR_MAX = 16
const DIGEST_MAX = 120

/** 封面预览：主图（2.35:1）与次图（1:1）两档 */
const COVER_BANNER_STYLE: CSSProperties = { width: 169, height: 72 }
const COVER_SQUARE_STYLE: CSSProperties = { width: 72, height: 72 }

interface I_ArticleEditorProps {
  box: T_DraftBox
  mediaId: string
  article: I_DraftArticle
  /** 这篇在草稿里的序号 */
  index: number
  /** 这条草稿一共几篇（多图文没有摘要） */
  articleCount: number
}

export default function ArticleEditor({ box, mediaId, article, index, articleCount }: I_ArticleEditorProps) {
  const { setArticleEditMap } = useWechatDraftStore()
  const [isUploadingCover, setIsUploadingCover] = useState(false)
  const [isShowRestoreConfirm, setIsShowRestoreConfirm] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const editKey = articleEditKey(mediaId, index)
  const edit = defaultTo(box.articleEditMap[editKey], {})
  const fields = defaultTo(edit.fields, {})
  const pendingCover = edit.cover
  const isFieldDirty = isNotNil(edit.fields)
  const isCoverDirty = isNotNil(pendingCover)

  /** 这篇最近的一份写前快照（恢复入口用） */
  const lastSnapshot: I_DraftSnapshot | undefined = box.draftSnapshots.filter((snapshot) => snapshot.mediaId === mediaId && snapshot.index === index).at(-1)

  /** 改未保存修改：改完什么都不剩就把这篇的记录整个删掉 */
  const patchEdit = (update: (current: I_ArticleEdit) => I_ArticleEdit) => {
    setArticleEditMap((prev) => {
      const next = update({ ...defaultTo(prev[editKey], {}) })
      const rest = { ...prev }
      if (Object.keys(next).length === 0) delete rest[editKey]
      else rest[editKey] = next
      return rest
    })
  }

  /** 改一个字段：值回到原样就把这个字段从「未保存」里拿掉 */
  const setField = <K extends keyof I_DraftArticleFields>(key: K, value: I_DraftArticleFields[K]) => {
    patchEdit((current) => {
      const nextFields: Partial<I_DraftArticleFields> = { ...defaultTo(current.fields, {}) }
      if (value === article[key]) delete nextFields[key]
      else nextFields[key] = value
      const next: I_ArticleEdit = { ...current }
      if (Object.keys(nextFields).length === 0) delete next.fields
      else next.fields = nextFields
      return next
    })
  }

  /** 换封面：挑一张图 → 传成永久素材 → 两档都按居中裁。保存时才真正写进微信 */
  const pickCover = async (file: File | undefined) => {
    const account = box.activeAccount
    if (isNil(file) || isNil(account)) return
    setIsUploadingCover(true)
    try {
      const data = new Uint8Array(await file.arrayBuffer())
      const result = await uploadNewCover({ account, data, contentType: defaultTo(file.type, 'image/jpeg') })
      if ('error' in result) {
        toast.error(result.error.hint)
        return
      }
      const uploaded = result.value
      patchEdit((current) => ({ ...current, cover: { thumbMediaId: uploaded.mediaId, previewUrl: URL.createObjectURL(file), crops: centerCropsOfImage(uploaded) } }))
    } finally {
      setIsUploadingCover(false)
      if (isNotNil(fileInputRef.current)) fileInputRef.current.value = ''
    }
  }

  /** 不换封面了：刚传的素材没用上，删掉 */
  const discardCover = async () => {
    const cover = pendingCover
    if (isNil(cover)) return
    patchEdit((current) => omit(current, ['cover']))
    if (isNotNil(box.activeAccount)) await deletePermanentImage({ account: box.activeAccount, mediaId: cover.thumbMediaId })
  }

  const discardAll = async () => {
    patchEdit(() => ({}))
    if (isNotNil(pendingCover) && isNotNil(box.activeAccount)) await deletePermanentImage({ account: box.activeAccount, mediaId: pendingCover.thumbMediaId })
  }

  /** 封面显示：待写入的新封面优先 */
  const coverSource = isNotNil(pendingCover) ? { thumbUrl: pendingCover.previewUrl, crops: pendingCover.crops } : { thumbUrl: article.thumbUrl, crops: article.crops }
  const isPicMessage = article.articleType === 'newspic'
  const isTitleEmpty = defaultTo(fields.title, article.title).trim() === ''

  return (
    <Section title={articleCount > 1 ? `第 ${index + 1} 篇${index === 0 ? ' · 头条' : ''}` : '文章'}>
      <Field label="标题" count={`${defaultTo(fields.title, article.title).length} / ${TITLE_MAX}`}>
        <Input value={defaultTo(fields.title, article.title)} maxLength={TITLE_MAX} onChange={(event) => setField('title', event.target.value)} className={inputClass} aria-invalid={isTitleEmpty} />
      </Field>
      <Field label="作者" count={`${defaultTo(fields.author, article.author).length} / ${AUTHOR_MAX}`}>
        <Input value={defaultTo(fields.author, article.author)} maxLength={AUTHOR_MAX} onChange={(event) => setField('author', event.target.value)} className={inputClass} placeholder="可不填" />
      </Field>
      <Field label="摘要" count={articleCount > 1 ? undefined : `${defaultTo(fields.digest, article.digest).length} / ${DIGEST_MAX}`}>
        <Textarea
          value={articleCount > 1 ? '' : defaultTo(fields.digest, article.digest)}
          maxLength={DIGEST_MAX}
          onChange={(event) => setField('digest', event.target.value)}
          className={textareaClass}
          placeholder={articleCount > 1 ? '多图文没有摘要' : '不填则取正文前 54 个字'}
          disabled={articleCount > 1}
        />
      </Field>
      <Field label="原文链接">
        <Input
          type="text"
          inputMode="url"
          value={defaultTo(fields.contentSourceUrl, article.contentSourceUrl)}
          onChange={(event) => setField('contentSourceUrl', event.target.value.trim())}
          className={inputClass}
          placeholder="点「阅读原文」去的地址，可不填"
          spellCheck={false}
          autoComplete="off"
        />
      </Field>

      {/* 封面：图文才有（图片消息的封面是第一张图，没有单独的封面可换） */}
      {!isPicMessage && (
        <div className="space-y-1.5">
          <span className="block text-xs text-muted-foreground select-none">封面</span>
          {coverSource.thumbUrl === '' && !isCoverDirty && (
            <p className="text-xs leading-relaxed text-amber-700">这篇没有封面图。微信要求图文必须带封面，保存前先换一张。</p>
          )}
          <div className="flex gap-2">
            <div className="shrink-0 overflow-hidden rounded-md border bg-black/5" style={{ ...COVER_BANNER_STYLE, ...draftCoverStyle(coverSource, '2.35_1') }} title="主图 2.35:1" />
            <div className="shrink-0 overflow-hidden rounded-md border bg-black/5" style={{ ...COVER_SQUARE_STYLE, ...draftCoverStyle(coverSource, '1_1') }} title="次图 1:1" />
          </div>
          <div className="flex items-center gap-2">
            <Button size="xs" variant="outline" className="gap-1" onClick={() => fileInputRef.current?.click()} disabled={isUploadingCover || box.isWriting}>
              <ImagePlus className="size-3" />
              {isUploadingCover ? '正在传…' : '换封面'}
            </Button>
            {isCoverDirty && (
              <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={() => void discardCover()} disabled={box.isWriting}>还原封面</Button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/bmp"
              className="hidden"
              aria-label="选择封面图"
              onChange={(event) => void pickCover(event.target.files?.[0])}
            />
          </div>
          {isCoverDirty && <p className="text-[11px] text-muted-foreground">待写入的新封面（自己挑的图两档按居中裁）；保存后才写进微信。</p>}
        </div>
      )}

      <div className="space-y-2 pt-1">
        <label className="flex items-center justify-between gap-3 text-xs">
          <span>开启留言</span>
          <Switch checked={defaultTo(fields.needOpenComment, article.needOpenComment)} onCheckedChange={(checked) => setField('needOpenComment', checked)} aria-label="开启留言" />
        </label>
        <label className="flex items-center justify-between gap-3 text-xs">
          <span>仅粉丝可留言</span>
          <Switch checked={defaultTo(fields.onlyFansCanComment, article.onlyFansCanComment)} onCheckedChange={(checked) => setField('onlyFansCanComment', checked)} aria-label="仅粉丝可留言" />
        </label>
      </div>

      {(isFieldDirty || isCoverDirty) && (
        <DirtyBar
          message="修改还没写入微信。保存会整篇覆盖这一篇（写前的版本留一份快照）。"
          saveLabel="保存修改"
          isSaveDisabled={isTitleEmpty}
          isSaving={box.isWriting}
          onSave={() => void box.saveArticle({ targetMediaId: mediaId, index })}
          onDiscard={() => void discardAll()}
        />
      )}

      {isNotNil(lastSnapshot) && !isFieldDirty && !isCoverDirty && (
        <>
          <button
            type="button"
            onClick={() => setIsShowRestoreConfirm(true)}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            <RotateCcw className="size-3" />
            恢复到 {getDayjs(lastSnapshot.at).format('MM-DD HH:mm')} 写入前的版本
          </button>
          <AlertDialog open={isShowRestoreConfirm} onOpenChange={setIsShowRestoreConfirm}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>恢复到写入前的版本？</AlertDialogTitle>
                <AlertDialogDescription>
                  会把这一篇的标题、作者、摘要、原文链接、留言设置和正文整篇写回 {getDayjs(lastSnapshot.at).format('MM-DD HH:mm')} 保存前的样子（当前版本也会先留一份快照）。
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction onClick={() => void box.restoreSnapshot(lastSnapshot)}>恢复</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </Section>
  )
}

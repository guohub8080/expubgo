/** @jsxImportSource react */
/**
 * 「当前篇」：标题 / 作者 / 摘要 / 原文链接 / 封面 / 留言开关，就地改；保存 = 整篇更新。
 * 改动先记在内存里（按「草稿:篇」记），切走再回来还在；点了保存才写进微信，以微信那边为准重取。
 * 封面只认素材库的素材 id：弹窗里从素材库选图、或贴素材 id（上传归素材库，这里不传图），弹窗与两档裁剪和文章预览页是同一份；
 * 原稿自己的封面按素材 id 另取原图（草稿带回来的封面地址是微信裁过的那张，不能当原图裁）。
 * 只改裁剪不换图也算未保存修改，保存时按原封面素材写坐标。
 * 每次写入前会留一份写前快照，写坏了可以一键放回去。
 */
import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import { Switch } from '@shadcn/components/ui/switch.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { defaultTo, omit } from 'es-toolkit/compat'
import { isNotNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_DraftArticle, I_DraftArticleFields, I_DraftCrop } from '@dev/wechatApi'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { articleEditKey, useWechatDraftStore, type I_ArticleEdit, type I_DraftSnapshot } from '../../store/useWechatDraftStore'
import { useMaterialImage } from '../../hooks/materialImage'
import CoverField from './CoverField'
import type { I_PastedCover } from './coverPaste'
import { isSameCrops } from './coverCrops'
import { DirtyBar, Field, PanelSection } from './shared'
import { inputClass, textareaClass } from './panelUtils'

/** 官方的长度限制（按字算） */
const TITLE_MAX = 32
const AUTHOR_MAX = 16
const DIGEST_MAX = 120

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
  const [isShowRestoreConfirm, setIsShowRestoreConfirm] = useState(false)

  const editKey = articleEditKey(mediaId, index)
  const edit = defaultTo(box.articleEditMap[editKey], {})
  const fields = defaultTo(edit.fields, {})
  const pendingCover = edit.cover
  const pendingCrops = edit.coverCrops
  const isFieldDirty = isNotNil(edit.fields)
  const isCoverDirty = isNotNil(pendingCover) || isNotNil(pendingCrops)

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

  /**
   * 换封面：素材 id 是素材库里的（地址只用来预览，可以不给）。
   * 裁剪先留空 = 官方居中裁，进弹窗还能改；换了图，之前记的裁剪就作废。
   */
  const changeCover = (next: I_PastedCover) => {
    patchEdit((current) => ({ ...omit(current, ['coverCrops']), cover: { thumbMediaId: next.mediaId, previewUrl: next.url, crops: [] } }))
  }

  /** 改裁剪：换过封面就改待写入的封面；没换封面就记成「只改裁剪」，保存时按原封面素材写坐标 */
  const changeCrops = (next: I_DraftCrop[]) => {
    patchEdit((current) => {
      if (isNotNil(current.cover)) return { ...current, cover: { ...current.cover, crops: next } }
      if (isSameCrops(next, article.crops)) return omit(current, ['coverCrops'])
      return { ...current, coverCrops: next }
    })
  }

  /** 还原封面：把换图与裁剪的改动撤掉（素材是素材库的，这里不删） */
  const resetCover = () => {
    patchEdit((current) => omit(current, ['cover', 'coverCrops']))
  }

  const discardAll = () => {
    patchEdit(() => ({}))
  }

  const isPicMessage = article.articleType === 'newspic'
  /** 原稿封面的原图：草稿带回来的是微信裁过的那张，按素材 id 另取（取回的本地地址按素材缓存，看过一次就不再取） */
  const original = useMaterialImage({ account: box.activeAccount, mediaId: isNotNil(pendingCover) || isPicMessage || article.thumbMediaId === '' ? '' : article.thumbMediaId })

  /** 封面显示：待写入的新封面优先（它带的本来就是原图地址），其次原封面 */
  const coverSource = isNotNil(pendingCover)
    ? { thumbMediaId: pendingCover.thumbMediaId, thumbUrl: pendingCover.previewUrl, crops: pendingCover.crops, isThumbDerived: false }
    : {
      thumbMediaId: article.thumbMediaId,
      thumbUrl: original.status === 'ready' ? original.url : article.thumbUrl,
      crops: defaultTo(pendingCrops, article.crops),
      // 原图还没取到（或这篇没有素材 id 可取）：手上这个地址是裁过的图
      isThumbDerived: original.status !== 'ready',
    }
  /** 封面落定了没有：选了素材库的图，或者原稿自己带封面素材（没落定微信不让保存） */
  const isCoverSet = coverSource.thumbMediaId !== ''
  const isTitleEmpty = defaultTo(fields.title, article.title).trim() === ''
  const sectionTitle = articleCount > 1 ? `第 ${index + 1} 篇` : '当前篇'

  return (
    <PanelSection
      title={sectionTitle}
      status={(isFieldDirty || isCoverDirty) ? '未保存' : undefined}
      isAttention={isFieldDirty || isCoverDirty}
    >
      {/* 封面：图文才有（图片消息的封面是第一张图，没有单独的封面可换） */}
      {!isPicMessage && (
        <div className="space-y-1">
          <span className="block text-xs text-muted-foreground select-none">封面</span>
          <CoverField
            account={box.activeAccount}
            thumbMediaId={coverSource.thumbMediaId}
            thumbUrl={coverSource.thumbUrl}
            isThumbDerived={coverSource.isThumbDerived}
            isCoverSet={isCoverSet}
            crops={coverSource.crops}
            isWriting={box.isWriting}
            isDirty={isCoverDirty}
            onChangeCover={changeCover}
            onReset={resetCover}
            onChangeCrops={changeCrops}
          />
        </div>
      )}

      <Field label="标题" count={`${defaultTo(fields.title, article.title).length} / ${TITLE_MAX}`}>
        <Input value={defaultTo(fields.title, article.title)} maxLength={TITLE_MAX} onChange={(event) => setField('title', event.target.value)} className={inputClass} aria-invalid={isTitleEmpty} />
      </Field>
      {articleCount === 1 && (
        <Field label="摘要" count={`${defaultTo(fields.digest, article.digest).length} / ${DIGEST_MAX}`}>
          <Textarea
            value={defaultTo(fields.digest, article.digest)}
            maxLength={DIGEST_MAX}
            onChange={(event) => setField('digest', event.target.value)}
            className={textareaClass}
            placeholder="不填则取正文前 54 个字"
          />
        </Field>
      )}
      <Field label="作者" count={`${defaultTo(fields.author, article.author).length} / ${AUTHOR_MAX}`}>
        <Input value={defaultTo(fields.author, article.author)} maxLength={AUTHOR_MAX} onChange={(event) => setField('author', event.target.value)} className={inputClass} placeholder="可不填" />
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


      <div className="space-y-1.5 rounded-lg border px-3 py-2">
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
    </PanelSection>
  )
}

/** @jsxImportSource react */
/**
 * 「文章」Tab：正在看的那一篇——封面图 / 信息（标题、摘要、作者、原文链接）/ 留言 / 正文，就地改；底下一张操作表。
 * 改动先记在内存里（按「草稿:篇」记），切走再回来还在；**同步按钮不在这里**——在「草稿」Tab 的篇目里改过的那一篇那一行上，
 * 点一下把这条推送里改过的篇都写回去（2026-12-08 站长：「保存按钮应该放在"本次推送"里；而且是哪个真的改了才显示，虽然点击保存是集体推送」）。
 * 写进微信这件事界面上一律叫「同步到微信后台」，不叫「保存」（同日站长：「这个不应该用保存这个概念，而是用同步到微信后台」）。
 * 这里只留「放弃这些修改」。写入后以微信那边为准重取。
 * 封面只能从素材库里挑（微信的封面字段只认永久素材 id）：弹窗里从素材库选图、再定两档裁剪，弹窗的壳与裁切和文章预览页是同一份；
 * 原稿自己的封面按素材 id 另取原图（草稿带回来的封面地址是微信裁过的那张，不能当原图裁）。
 * 只改裁剪不换图也算未保存修改，保存时按原封面素材写坐标。
 * 正文可以用本地文章替换：挑一篇后正文与篇信息先记进这一篇的未同步修改（标题、作者、摘要一并预填，还能再改），
 * 点了「同步到微信后台」才整篇写进微信；原文链接、留言设置与封面都沿用草稿里原有的。
 * 每次写入前会留一份写前快照，写坏了可以一键放回去。
 */
import { useState } from 'react'
import { Copy, FileUp, Loader2, RotateCcw, Undo2 } from 'lucide-react'
import { toast } from '@shadcn/lib/toast'
import { Input } from '@shadcn/components/ui/input.tsx'
import { Textarea } from '@shadcn/components/ui/textarea.tsx'
import { ButtonGroupItem, ButtonTable, ButtonTableRow } from '@shadcn/components/ui/button-group.tsx'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'
import { defaultTo, omit } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { getDayjs } from '@dev/utils/utDateTime/exDayjs'
import type { I_DraftArticle, I_DraftArticleFields } from '@dev/wechatApi'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { loadLocalArticleSource } from '../../hooks/localArticles'
import { articleEditKey, useWechatDraftStore, type I_ArticleEdit, type I_DraftSnapshot, type I_PendingCover } from '../../store/useWechatDraftStore'
import { useMaterialImage } from '../../hooks/materialImage'
import CoverField from './CoverField'
import LocalArticlePicker from './LocalArticlePicker'
import type { I_CoverPickResult } from './CoverPickerDialog'
import { isSameCrops } from './coverCrops'
import { Field, PanelBlock, SwitchRow } from './shared'
import { copyText, formatBytes, inputClass, textareaClass } from './panelUtils'

/** 官方的长度限制（按字算） */
const TITLE_MAX = 32
const AUTHOR_MAX = 16
const DIGEST_MAX = 120

/** 操作表里竖排大格的写法：图标在上、文字在下可换行（与文章预览页右栏的「复制富文本」那一行同款） */
const BIG_CELL_CLASS = 'h-[68px] flex-col gap-1 px-2 whitespace-normal'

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
  const [isShowLocalPicker, setIsShowLocalPicker] = useState(false)
  const [isPreparing, setIsPreparing] = useState(false)

  const editKey = articleEditKey(mediaId, index)
  const edit = defaultTo(box.articleEditMap[editKey], {})
  const fields = defaultTo(edit.fields, {})
  const pendingCover = edit.cover
  const pendingCrops = edit.coverCrops
  const isFieldDirty = isNotNil(edit.fields)
  const isCoverDirty = isNotNil(pendingCover) || isNotNil(pendingCrops)
  const isDirty = isFieldDirty || isCoverDirty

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
   * 弹窗里确认了封面。换了图：新封面的素材是素材库里的，裁剪先留空 = 官方居中裁，进弹窗还能改；旧的裁剪作废。
   * 没换图、只动了框：记成「只改裁剪」，保存时按原封面素材写坐标（值回到原样就不算改过）。
   */
  const applyCover = ({ cover, isSourceChanged }: I_CoverPickResult) => {
    patchEdit((current) => {
      if (isSourceChanged) return { ...omit(current, ['coverCrops']), cover }
      if (isNotNil(current.cover)) return { ...current, cover: { ...current.cover, crops: cover.crops } }
      if (isSameCrops(cover.crops, article.crops)) return omit(current, ['coverCrops'])
      return { ...current, coverCrops: cover.crops }
    })
  }

  /** 还原封面：把换图与裁剪的改动撤掉（素材是素材库的，这里不删） */
  const resetCover = () => {
    patchEdit((current) => omit(current, ['cover', 'coverCrops']))
  }

  const discardAll = () => {
    patchEdit(() => ({}))
  }

  /** 正文：草稿里现有的那一份，和等着写进去的本地文章 */
  const content = defaultTo(article.content, '')
  const pendingContent = edit.content

  /** 挑好一篇本地文章：取正文，连同预填字段一起记进未保存修改（封面不动） */
  const pick = async (viewKey: string) => {
    setIsPreparing(true)
    try {
      const source = await loadLocalArticleSource({ viewKey })
      if ('error' in source) {
        toast.error(source.error.hint)
        return
      }
      const local = source.value
      setArticleEditMap((prev) => {
        const current: I_ArticleEdit = { ...defaultTo(prev[editKey], {}) }
        const nextFields: Partial<I_DraftArticleFields> = { ...defaultTo(current.fields, {}) }
        // 标题、作者、摘要从本地文章预填；用户已经改过的字段不覆盖
        if (!('title' in nextFields)) nextFields.title = local.title
        if (!('author' in nextFields)) nextFields.author = local.author
        if (!('digest' in nextFields)) nextFields.digest = local.digest
        return { ...prev, [editKey]: { ...current, fields: nextFields, content: { html: local.html, fromLabel: local.title } } }
      })
    } finally {
      setIsPreparing(false)
    }
  }

  /** 撤销替换：正文回到草稿里现有的 */
  const undoReplace = () => setArticleEditMap((prev) => {
    const next = { ...prev }
    const current = omit(defaultTo(prev[editKey], {}), ['content'])
    if (Object.keys(current).length === 0) delete next[editKey]
    else next[editKey] = current
    return next
  })

  const isPicMessage = article.articleType === 'newspic'
  /** 原稿封面的原图：草稿带回来的是微信裁过的那张，按素材 id 另取（取回的本地地址按素材缓存，看过一次就不再取） */
  const original = useMaterialImage({ account: box.activeAccount, mediaId: isNotNil(pendingCover) || isPicMessage || article.thumbMediaId === '' ? '' : article.thumbMediaId })

  /** 封面显示：待写入的新封面优先（它带的本来就是原图地址），其次原封面 */
  const coverSource: I_PendingCover = isNotNil(pendingCover)
    ? pendingCover
    : {
      thumbMediaId: article.thumbMediaId,
      previewUrl: original.status === 'ready' ? original.url : article.thumbUrl,
      crops: defaultTo(pendingCrops, article.crops),
    }
  // 原图还没取到（或这篇没有素材 id 可取）：手上这个地址是裁过的图
  const isThumbDerived = isNil(pendingCover) && original.status !== 'ready'
  /** 封面落定了没有：选了素材库的图，或者原稿自己带封面素材（没落定微信不让保存） */
  const isCoverSet = coverSource.thumbMediaId !== ''
  const isTitleEmpty = defaultTo(fields.title, article.title).trim() === ''

  const isOpenComment = defaultTo(fields.needOpenComment, article.needOpenComment)
  const isOnlyFansCanComment = defaultTo(fields.onlyFansCanComment, article.onlyFansCanComment)

  /** 能恢复时才给恢复入口：有写前快照，且这一篇现在没有未同步的修改 */
  const restorableSnapshot: I_DraftSnapshot | undefined = isNotNil(lastSnapshot) && !isDirty ? lastSnapshot : undefined

  /** 正文区块头上的数值：等着的本地文章优先（那才是将要写进去的），其次现有的 */
  const contentBadgeValue = isNotNil(pendingContent)
    ? `${pendingContent.html.length.toLocaleString()} 字符`
    : content.length > 0 ? `${content.length.toLocaleString()} 字符` : '空'

  return (
    <>
      {/* 封面：图文才有（图片消息的封面是第一张图，没有单独的封面可换）。缺省收起，只留区块头 */}
      {!isPicMessage && (
        <PanelBlock
          blockKey="cover"
          title="封面图"
          value={!isCoverSet ? '未设置' : isCoverDirty ? '已修改' : '已设置'}
          isAttention={!isCoverSet || isCoverDirty}
          isDefaultCollapsed
        >
          <CoverField
            account={box.activeAccount}
            cover={coverSource}
            isThumbDerived={isThumbDerived}
            isCoverSet={isCoverSet}
            isWriting={box.isWriting}
            isDirty={isCoverDirty}
            onConfirm={applyCover}
            onReset={resetCover}
          />
        </PanelBlock>
      )}

      <PanelBlock blockKey="info" title="信息" value={isDirty ? '未同步' : `${index + 1} / ${articleCount}`} isAttention={isDirty}>
        <Field label="标题" count={`${defaultTo(fields.title, article.title).length} / ${TITLE_MAX}`}>
          <Input value={defaultTo(fields.title, article.title)} maxLength={TITLE_MAX} onChange={(event) => setField('title', event.target.value)} className={inputClass} aria-invalid={isTitleEmpty} />
        </Field>
        {/* 摘要多篇也显示（2026-12-08 站长：「为什么多篇的摘要这个选项没了？」）。官方文档写「摘要仅单图文有、多图文为空」，
            所以原先只在单图文时显示；多篇的摘要微信收不收没有在真账号上验过，被拒会在保存时报错 */}
        <Field label="摘要" count={`${defaultTo(fields.digest, article.digest).length} / ${DIGEST_MAX}`}>
          <Textarea
            value={defaultTo(fields.digest, article.digest)}
            maxLength={DIGEST_MAX}
            onChange={(event) => setField('digest', event.target.value)}
            className={textareaClass}
            placeholder="不填则取正文前 54 个字"
          />
        </Field>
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
      </PanelBlock>

      <PanelBlock
        blockKey="comment"
        title="留言"
        value={`${(isOpenComment ? 1 : 0) + (isOnlyFansCanComment ? 1 : 0)}/2`}
        isDefaultCollapsed
      >
        <SwitchRow
          id="draft-open-comment"
          name="开启留言"
          label={isOpenComment ? '已开启留言' : '未开启留言'}
          hint={isOpenComment ? '读者可以在这一篇下留言' : '读者不能在这一篇下留言'}
          isChecked={isOpenComment}
          onCheckedChange={(checked) => setField('needOpenComment', checked)}
        />
        <SwitchRow
          id="draft-only-fans-comment"
          name="仅粉丝可留言"
          label="仅粉丝可留言"
          hint={isOnlyFansCanComment ? '只有关注了公众号的读者能留言' : '关注与否都能留言'}
          isChecked={isOnlyFansCanComment}
          onCheckedChange={(checked) => setField('onlyFansCanComment', checked)}
        />
      </PanelBlock>

      {/* 正文：没在等本地文章时缺省收起；挑了一篇要写进去就自己展开 */}
      <PanelBlock blockKey="content" title="正文" value={contentBadgeValue} isAttention={isNotNil(pendingContent)} isDefaultCollapsed={isNil(pendingContent)}>
        {isPicMessage ? (
          <p className="text-xs leading-relaxed text-muted-foreground select-none">图片消息的正文是纯文本，图片按素材存放；本地文章替换只适用于图文。</p>
        ) : isNotNil(pendingContent) ? (
          <div className="space-y-1.5 rounded-md border border-orange-500/40 bg-orange-500/8 px-3 py-2.5">
            <p className="text-xs leading-relaxed">
              将写入本地文章《<span className="font-medium">{pendingContent.fromLabel}</span>》
            </p>
            <p className="text-[11px] leading-4 text-muted-foreground">
              {pendingContent.html.length.toLocaleString()} 字符 · {formatBytes(new Blob([pendingContent.html]).size)}。标题、作者、摘要已按这篇预填，封面不变；点「同步到微信后台」才写进微信。
            </p>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground select-none">
            现在是微信草稿箱里的正文：{content.length.toLocaleString()} 字符{content.length > 0 ? ` · ${formatBytes(new Blob([content]).size)}` : ''}。
          </p>
        )}
      </PanelBlock>

      {/* 操作表：行间横线、格间竖线，占满栏宽贴底（-mt-3 只抵消外层的 12px 间隔，表的上缘线与上一区块的分线重合） */}
      <section className="p-0 -mt-3">
        <ButtonTable className="rounded-none border-0 border-b lg:border-b-0">
          {!isPicMessage && (
            <ButtonTableRow>
              {isNotNil(pendingContent) ? (
                <ButtonGroupItem className={BIG_CELL_CLASS} onClick={undoReplace} disabled={box.isWriting}>
                  <Undo2 className="h-5 w-5" />
                  <span className="text-sm font-medium">撤销替换</span>
                </ButtonGroupItem>
              ) : (
                <ButtonGroupItem className={BIG_CELL_CLASS} onClick={() => setIsShowLocalPicker(true)} disabled={isPreparing || box.isWriting}>
                  {isPreparing ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileUp className="h-5 w-5" />}
                  <span className="text-sm font-medium">{isPreparing ? '正在准备…' : '用本地文章替换正文'}</span>
                </ButtonGroupItem>
              )}
              <ButtonGroupItem className={BIG_CELL_CLASS} onClick={() => void copyText({ value: content, label: '正文 HTML' })} disabled={content === ''}>
                <Copy className="h-5 w-5" />
                <span className="text-sm font-medium">复制正文 HTML</span>
              </ButtonGroupItem>
            </ButtonTableRow>
          )}
          {/* 同步不在这里：按钮在「草稿」里改过的那一篇上，点一下把这条推送里改过的篇都写回去 */}
          {isDirty && (
            <ButtonTableRow>
              <ButtonGroupItem className="h-11" onClick={() => void discardAll()} disabled={box.isWriting}>
                <RotateCcw className="h-4 w-4" />
                <span className="text-sm font-medium">放弃这些修改</span>
              </ButtonGroupItem>
            </ButtonTableRow>
          )}
          {isNotNil(restorableSnapshot) && (
            <ButtonTableRow>
              <ButtonGroupItem className="h-11" onClick={() => setIsShowRestoreConfirm(true)}>
                <RotateCcw className="h-4 w-4" />
                <span className="text-sm font-medium">恢复到 {getDayjs(restorableSnapshot.at).format('MM-DD HH:mm')} 写入前的版本</span>
              </ButtonGroupItem>
            </ButtonTableRow>
          )}
        </ButtonTable>
      </section>

      {/* 本地文章：加进来的正文要到点了「同步到微信后台」才写进微信 */}
      <LocalArticlePicker isOpen={isShowLocalPicker} onOpenChange={setIsShowLocalPicker} onPick={(viewKey) => void pick(viewKey)} excludeViewKeys={[]} />

      {isNotNil(restorableSnapshot) && (
        <AlertDialog open={isShowRestoreConfirm} onOpenChange={setIsShowRestoreConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>恢复到写入前的版本？</AlertDialogTitle>
              <AlertDialogDescription>
                会把这一篇的标题、作者、摘要、原文链接、留言设置和正文整篇写回 {getDayjs(restorableSnapshot.at).format('MM-DD HH:mm')} 同步前的样子（当前版本也会先留一份快照）。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <AlertDialogAction onClick={() => void box.restoreSnapshot(restorableSnapshot)}>恢复</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  )
}

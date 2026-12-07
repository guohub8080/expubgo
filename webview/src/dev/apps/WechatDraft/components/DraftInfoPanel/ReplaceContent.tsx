/** @jsxImportSource react */
/**
 * 「用本地文章替换正文与封面」：挑一篇本地文章后，正文与封面先记进这一篇的未保存修改
 * （标题、作者、摘要一并预填，还能再改），点了「保存修改」才整篇写进微信。
 * 原文链接与留言设置沿用草稿里原有的，不被替换冲掉。
 * 挑的时候就把封面上传好，右栏能直接预览；放弃时把没用上的素材删掉。
 */
import { useState } from 'react'
import { FileUp, Loader2, Undo2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@shadcn/components/ui/button.tsx'
import { defaultTo, omit } from 'es-toolkit/compat'
import { isNil, isNotNil } from 'es-toolkit/predicate'
import { NO_COVER, deletePermanentImage, uploadLocalArticleCover, type I_DraftArticle, type I_DraftArticleFields, type I_UploadedCover } from '@dev/wechatApi'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { loadLocalArticleSource } from '../../hooks/localArticles'
import { articleEditKey, useWechatDraftStore, type I_ArticleEdit, type I_PendingCover } from '../../store/useWechatDraftStore'
import LocalArticlePicker from './LocalArticlePicker'
import { formatBytes } from './panelUtils'

interface I_ReplaceContentProps {
  box: T_DraftBox
  mediaId: string
  article: I_DraftArticle
  index: number
}

export default function ReplaceContent({ box, mediaId, article, index }: I_ReplaceContentProps) {
  const { setArticleEditMap } = useWechatDraftStore()
  const [isShowPicker, setIsShowPicker] = useState(false)
  const [isPreparing, setIsPreparing] = useState(false)

  const editKey = articleEditKey(mediaId, index)
  const currentEdit = defaultTo(box.articleEditMap[editKey], {})
  const pendingContent = currentEdit.content

  /** 挑好一篇：取正文、传封面、连同预填字段一起记进未保存修改 */
  const pick = async (viewKey: string) => {
    const account = box.activeAccount
    if (isNil(account)) return
    setIsPreparing(true)
    const uploaded: I_UploadedCover[] = []
    try {
      const source = await loadLocalArticleSource({ viewKey })
      if ('error' in source) {
        toast.error(source.error.hint)
        return
      }
      const local = source.value
      // 草稿现在没有封面（也没有待写入的新封面）时，本地文章必须自己带封面
      const hasCoverAlready = isNotNil(currentEdit.cover) || article.thumbUrl !== ''
      if (!hasCoverAlready && (isNil(local.cover) || local.cover.url === '')) {
        toast.error(NO_COVER.hint)
        return
      }
      let cover: I_PendingCover | undefined
      if (isNotNil(local.cover) && local.cover.url !== '') {
        const uploadedCover = await uploadLocalArticleCover({ account, cover: local.cover, uploaded })
        if ('error' in uploadedCover) {
          toast.error(uploadedCover.error.hint)
          return
        }
        cover = { thumbMediaId: uploadedCover.value.thumbMediaId, previewUrl: uploadedCover.value.previewUrl, crops: uploadedCover.value.crops }
      }
      setArticleEditMap((prev) => {
        const current: I_ArticleEdit = { ...defaultTo(prev[editKey], {}) }
        const fields: Partial<I_DraftArticleFields> = { ...defaultTo(current.fields, {}) }
        // 标题、作者、摘要从本地文章预填；用户已经改过的字段不覆盖
        if (!('title' in fields)) fields.title = local.title
        if (!('author' in fields)) fields.author = local.author
        if (!('digest' in fields)) fields.digest = local.digest
        return { ...prev, [editKey]: { ...current, fields, cover: defaultTo(cover, current.cover), content: { html: local.html, fromLabel: local.title } } }
      })
      // 之前待写入的新封面被这次替换顶掉：那份素材没用了
      const previousCover = currentEdit.cover
      if (isNotNil(cover) && isNotNil(previousCover)) {
        await deletePermanentImage({ account, mediaId: previousCover.thumbMediaId })
      }
    } finally {
      setIsPreparing(false)
    }
  }

  /** 撤销替换：正文回到草稿里现有的（待写入的封面留着，「还原封面」单独管） */
  const undo = () => setArticleEditMap((prev) => {
    const next = { ...prev }
    const current = omit(defaultTo(prev[editKey], {}), ['content'])
    if (Object.keys(current).length === 0) delete next[editKey]
    else next[editKey] = current
    return next
  })

  if (isNil(pendingContent)) {
    return (
      <>
        <Button size="sm" variant="outline" className="h-7 w-full gap-1.5 text-xs" onClick={() => setIsShowPicker(true)} disabled={isPreparing || box.isWriting}>
          {isPreparing ? <Loader2 className="size-3.5 animate-spin" /> : <FileUp className="size-3.5" />}
          {isPreparing ? '正在准备…' : '用本地文章替换正文与封面'}
        </Button>
        <LocalArticlePicker isOpen={isShowPicker} onOpenChange={setIsShowPicker} onPick={(viewKey) => void pick(viewKey)} excludeViewKeys={[]} />
      </>
    )
  }

  return (
    <div className="space-y-1.5 rounded-lg border border-primary/30 bg-primary/5 p-2.5">
      <p className="text-xs leading-relaxed">
        将写入本地文章《{pendingContent.fromLabel}》
        <span className="ml-1 font-mono text-[11px] tabular-nums text-muted-foreground">{pendingContent.html.length.toLocaleString()} 字符 · {formatBytes(new Blob([pendingContent.html]).size)}</span>
      </p>
      <p className="text-[11px] text-muted-foreground">标题、作者、摘要已按这篇预填；点「保存修改」才写进微信。</p>
      <Button size="xs" variant="ghost" className="-ml-1 gap-1 text-muted-foreground" onClick={undo} disabled={box.isWriting}>
        <Undo2 className="size-3" />
        撤销替换
      </Button>
    </div>
  )
}

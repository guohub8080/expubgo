/** @jsxImportSource react */
/**
 * 「用本地文章替换正文」：挑一篇本地文章后，正文与篇信息先记进这一篇的未同步修改
 * （标题、作者、摘要一并预填，还能再改），点了「同步到微信后台」才整篇写进微信。
 * 原文链接、留言设置与封面都沿用草稿里原有的——封面只能从素材库里选，想换去「配置封面图」里换。
 */
import { useState } from 'react'
import { FileUp, Loader2, Undo2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '@shadcn/components/ui/button.tsx'
import { defaultTo, omit } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import type { I_DraftArticleFields } from '@dev/wechatApi'
import type { T_DraftBox } from '../../hooks/useDraftBox'
import { loadLocalArticleSource } from '../../hooks/localArticles'
import { articleEditKey, useWechatDraftStore, type I_ArticleEdit } from '../../store/useWechatDraftStore'
import LocalArticlePicker from './LocalArticlePicker'
import { formatBytes } from './panelUtils'

interface I_ReplaceContentProps {
  box: T_DraftBox
  mediaId: string
  index: number
}

export default function ReplaceContent({ box, mediaId, index }: I_ReplaceContentProps) {
  const { setArticleEditMap } = useWechatDraftStore()
  const [isShowPicker, setIsShowPicker] = useState(false)
  const [isPreparing, setIsPreparing] = useState(false)

  const editKey = articleEditKey(mediaId, index)
  const currentEdit = defaultTo(box.articleEditMap[editKey], {})
  const pendingContent = currentEdit.content

  /** 挑好一篇：取正文，连同预填字段一起记进未保存修改（封面不动） */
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
        const fields: Partial<I_DraftArticleFields> = { ...defaultTo(current.fields, {}) }
        // 标题、作者、摘要从本地文章预填；用户已经改过的字段不覆盖
        if (!('title' in fields)) fields.title = local.title
        if (!('author' in fields)) fields.author = local.author
        if (!('digest' in fields)) fields.digest = local.digest
        return { ...prev, [editKey]: { ...current, fields, content: { html: local.html, fromLabel: local.title } } }
      })
    } finally {
      setIsPreparing(false)
    }
  }

  /** 撤销替换：正文回到草稿里现有的 */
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
        <Button size="sm" variant="outline" className="h-8 w-full gap-1.5 text-xs" onClick={() => setIsShowPicker(true)} disabled={isPreparing || box.isWriting}>
          {isPreparing ? <Loader2 className="size-3.5 animate-spin" /> : <FileUp className="size-3.5" />}
          {isPreparing ? '正在准备…' : '用本地文章替换正文'}
        </Button>
        <LocalArticlePicker isOpen={isShowPicker} onOpenChange={setIsShowPicker} onPick={(viewKey) => void pick(viewKey)} excludeViewKeys={[]} />
      </>
    )
  }

  return (
    <div className="space-y-1.5 rounded-lg border bg-muted/40 p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 text-xs leading-relaxed">
          将写入本地文章《<span className="font-medium">{pendingContent.fromLabel}</span>》
        </p>
        <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
          {pendingContent.html.length.toLocaleString()} 字符 · {formatBytes(new Blob([pendingContent.html]).size)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] leading-4 text-muted-foreground">标题、作者、摘要已按这篇预填，封面不变；点「同步到微信后台」才写进微信。</p>
        <Button size="xs" variant="ghost" className="shrink-0 gap-1 px-1.5 text-muted-foreground" onClick={undo} disabled={box.isWriting}>
          <Undo2 className="size-3" />
          撤销替换
        </Button>
      </div>
    </div>
  )
}

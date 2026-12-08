/** @jsxImportSource react */
/**
 * 「从素材库选图片」弹窗：里面就是草稿箱选封面用的那个素材库选择器（翻页看、能按文件名找），选一张即关。
 * 选出来的素材只当图源用——这一页不记素材 id，成品拼好另传素材库。
 */
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@shadcn/components/ui/dialog.tsx'
import type { I_MaterialItem } from '@dev/wechatApi'
import type { I_WechatApiAccount } from '@apps/WechatSettings/store/configStore'
import MaterialImagePicker from '@apps/WechatMaterial/components/MaterialImagePicker'

interface I_LibraryPickDialogProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  /** 素材库归属的公众号；打开这个弹窗前一定有 */
  account: I_WechatApiAccount | undefined
  onPick: (item: I_MaterialItem) => void
}

export default function LibraryPickDialog({ isOpen, onOpenChange, account, onPick }: I_LibraryPickDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      {/* 弹窗与草稿箱那个配置封面弹窗一样宽：素材库选择器在两处排出来才是同一个样子 */}
      <DialogContent aria-describedby={undefined} className="max-h-[92vh] w-[96vw] max-w-6xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="select-none">从素材库选图片</DialogTitle>
        </DialogHeader>
        {/* 内容随弹窗打开挂载：每次打开都从第一页看起 */}
        {isOpen && (
          <div className="select-none">
            <MaterialImagePicker
              account={account}
              selectedMediaId=""
              onPick={(item) => {
                onPick(item)
                onOpenChange(false)
              }}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

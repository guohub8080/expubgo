/** @jsxImportSource react */
/**
 * 点了「删除」时弹的说明（2026-12-08 站长：「为了安全起见请去后台删除」「现在不支持从这里删除素材，只能添加，不能删除」）。
 * 这里不做删除：入口留着，点开只告诉人去公众平台后台删。
 */
import {
  AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@shadcn/components/ui/alert-dialog.tsx'

interface I_DeleteNoticeProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

export default function DeleteNotice({ isOpen, onOpenChange }: I_DeleteNoticeProps) {
  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>为了安全起见，请去后台删除</AlertDialogTitle>
          <AlertDialogDescription>这里现在只能添加素材，不能删除。要删请登录公众平台，在素材管理里删。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction>知道了</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

import { FileText } from 'lucide-react'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyIcon,
  EmptyTitle,
} from '@shadcn/components/ui/empty.tsx'

/**
 * 无文章提示组件
 * 当当前 publisher 没有文章时显示
 */
export default function EmptyArticle() {
  return (
    <div className="flex min-h-[400px] items-center justify-center px-4 py-16">
      <Empty className="max-w-sm border-0 bg-transparent">
        <EmptyIcon>
          <FileText />
        </EmptyIcon>
        <EmptyHeader>
          <EmptyTitle>暂无文章</EmptyTitle>
          <EmptyDescription>当前发布者还没有创建任何文章</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  )
}

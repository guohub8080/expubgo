import * as React from 'react'
import { Check, Copy } from 'lucide-react'
import { toast } from '@shadcn/lib/toast'
import { isNotNil } from 'es-toolkit/predicate'
import { Button } from '@shadcn/components/ui/button.tsx'
import { cn } from '@shadcn/lib/utils.ts'

interface CopyButtonProps {
  /** 要复制的值 */
  value: string
  /** 按钮文字 */
  children: React.ReactNode
  /** 额外的 CSS 类名 */
  className?: string
}

export const CopyButton: React.FC<CopyButtonProps> = ({ value, children, className }) => {
  const [isCopying, setIsCopying] = React.useState(false)
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(() => {
    return () => {
      if (isNotNil(timerRef.current)) {
        clearTimeout(timerRef.current)
      }
    }
  }, [])

  const handleCopy = async () => {
    if (isCopying) return

    try {
      await navigator.clipboard.writeText(value)
      setIsCopying(true)
      if (isNotNil(timerRef.current)) {
        clearTimeout(timerRef.current)
      }
      timerRef.current = setTimeout(() => {
        setIsCopying(false)
        timerRef.current = null
      }, 1500)
    } catch (error) {
      console.error('复制失败:', error)
      toast.error('复制失败')
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => void handleCopy()}
      disabled={isCopying}
      className={cn(
        isCopying && 'border-success/35 bg-success/10 text-success-foreground disabled:opacity-100',
        className,
      )}
    >
      {isCopying ? (
        <>
          <Check className="size-3.5" />
          <span>复制成功</span>
        </>
      ) : (
        <>
          <Copy className="size-3.5" />
          {children}
        </>
      )}
    </Button>
  )
}

export default CopyButton
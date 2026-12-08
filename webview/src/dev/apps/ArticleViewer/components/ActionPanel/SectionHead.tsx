import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Badge } from '@shadcn/components/ui/badge.tsx';
import { Label } from '@shadcn/components/ui/label.tsx';
import { isNotNil } from 'es-toolkit/predicate';
import { cn } from '@shadcn/lib/utils.ts';

/**
 * 可折叠区块的标题行：整行即折叠触发区（含标题/结果值/箭头），折叠后仅保留本行。
 * 文章预览页与微信草稿箱的右栏共用这一份——两边的区块头是同一个样子。
 * valueClassName 可覆盖结果徽章配色（如封面区改动的橙色警示态）；value 不给就没有徽章
 */
export default function SectionHead({ title, value, isCollapsed, onToggle, valueClassName, icon }: {
  title: string;
  value?: string | number;
  isCollapsed: boolean;
  onToggle: () => void;
  valueClassName?: string;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isCollapsed ? `展开${title}` : `折叠${title}`}
      className="flex w-full cursor-pointer select-none items-center justify-between"
    >
      <Label className="text-sm font-medium flex items-center gap-1.5">{icon}{title}</Label>
      <div className="flex items-center gap-1">
        {isNotNil(value) && (
          <Badge className={cn('text-xs bg-primary text-primary-foreground', valueClassName)} style={{ fontFamily: 'var(--expub-code-font-family)' }}>
            {value}
          </Badge>
        )}
        {isCollapsed
          ? <ChevronRight className="size-4 text-muted-foreground" />
          : <ChevronDown className="size-4 text-muted-foreground" />}
      </div>
    </button>
  );
}

import { cn } from '@shadcn/lib/utils';
import type { ComponentProps } from 'react';

/**
 * 右栏专属卡片（文章预览页与微信草稿箱共用）——从 shadcn Card 复制出来的独立分叉，
 * 怎么改都不影响其他组件对共享 Card 的使用；改它，两边的右栏会一起变。
 *
 * 关键差异：**无圆角 head**——顶部圆角全部去掉（rounded-t-none），顶边保持直线。
 * 面板的 head 由 PanelTabBar 的 Tab 充当：Tab 骑在本卡片顶边上，
 * 顶边线即 Tab 落座基线（选中/图标 Tab 的 bg-card 下压 1px 盖线连体）。
 * 只有底部保留圆角（rounded-b-lg），左右边框向上直通顶边与首个 Tab 的侧线对齐。
 */
export default function PanelCard({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        // 阴影定制：向下偏移 2px + 负扩散 -1px，影子最高点在顶边之下——顶边是 Tab 的融合缝，
        // 四向 shadow-sm 会在缝合处渗出暗线把 Tab 与卡片切开（浮起感只由底部+两侧承担）
        'flex min-h-0 flex-col overflow-hidden rounded-t-none rounded-b-lg border bg-card shadow-[0_2px_4px_-1px_rgb(0_0_0/0.06)]',
        className,
      )}
      {...props}
    />
  );
}

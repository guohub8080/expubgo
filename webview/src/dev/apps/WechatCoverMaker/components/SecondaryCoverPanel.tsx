/** @jsxImportSource react */
/**
 * 次图面板 —— 占位
 * 公众号次图官方规格 1:1（383 × 383），对应封面契约的 picCrop_1_1。
 */
const SecondaryCoverPanel = () => {
  return (
    <div className="flex flex-col items-center gap-3 pt-6">
      <div className="w-full max-w-[383px] aspect-square rounded-lg border border-dashed border-border bg-muted/40 flex items-center justify-center">
        <p className="text-sm text-muted-foreground">次图画布占位 · 1:1（383 × 383）</p>
      </div>
    </div>
  )
}

export default SecondaryCoverPanel

/** @jsxImportSource react */
/**
 * 主图面板 —— 占位
 * 公众号头图官方规格 2.35:1（900 × 383），对应封面契约的 picCrop_235_1。
 */
const MainCoverPanel = () => {
  return (
    <div className="flex flex-col items-center gap-3 pt-6">
      <div className="w-full max-w-[900px] aspect-[2.35/1] rounded-lg border border-dashed border-border bg-muted/40 flex items-center justify-center">
        <p className="text-sm text-muted-foreground">主图画布占位 · 2.35:1（900 × 383）</p>
      </div>
    </div>
  )
}

export default MainCoverPanel

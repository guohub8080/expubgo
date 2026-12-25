"use client";

/**
 * ExPub WebUI 复合取色器组件（组合 ColorCanvas + Popover + Button + Input + Tabs + Toast + ControlSize）：
 * - ColorPickerPanel：独立可嵌入的取色面板（方形色域 / 圆形色轮 / 预设色块 / HEX+RGB 输入 / 屏幕吸管 / 复制）；
 * - ColorPicker：完整 Popover 封装，支持紧凑色块按钮、带标签表单按钮（自动接入 ControlSize 高度栅格）或自定义 trigger。
 */
import * as React from "react";
import { Copy, Pipette, RotateCcw } from "lucide-react";
import { isFunction, isNotNil } from "es-toolkit/predicate";
import { Button } from "@shadcn/components/ui/button";
import { ColorCanvas } from "@shadcn/components/ui/color-canvas";
import { Input } from "@shadcn/components/ui/input";
import { Label } from "@shadcn/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@shadcn/components/ui/popover";
import { Separator } from "@shadcn/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@shadcn/components/ui/tabs";
import { normalizeHexColor, parseColorInput } from "@shadcn/lib/color";
import {
  type ControlSize,
  useResolvedControlSize,
} from "@shadcn/lib/control-size";
import { toast } from "@shadcn/lib/toast";
import { cn } from "@shadcn/lib/utils";

interface EyeDropperCtorLike {
  new (): { open: () => Promise<{ sRGBHex: string }> };
}

const swatchSizeClassNames: Record<ControlSize, string> = {
  xs: "size-6 p-0.5",
  sm: "size-7 p-1",
  default: "size-9 p-1.5",
  lg: "size-10 p-1.5",
};

const swatchButtonSizeMap: Record<
  ControlSize,
  "icon-xs" | "icon-sm" | "icon" | "icon-lg"
> = {
  xs: "icon-xs",
  sm: "icon-sm",
  default: "icon",
  lg: "icon-lg",
};

export interface ColorPickerPanelProps {
  value: string;
  fallback?: string;
  title?: string;
  isAuto?: boolean;
  swatches?: readonly string[];
  defaultView?: "box" | "wheel";
  onChange: (hex: string) => void;
  onResetAuto?: () => void;
}

/** 独立可嵌入的取色面板（方形色域 / 圆形色轮 / 预设色块 / HEX+RGB 输入 / 屏幕吸管 / 复制） */
export function ColorPickerPanel({
  value,
  fallback = "#334155",
  title,
  isAuto = false,
  swatches,
  defaultView = "box",
  onChange,
  onResetAuto,
}: ColorPickerPanelProps): React.ReactElement {
  const safeHex = normalizeHexColor(value, fallback);
  const [view, setView] = React.useState<"box" | "wheel">(defaultView);
  const [draft, setDraft] = React.useState(safeHex.toUpperCase());

  React.useEffect(() => {
    setDraft(safeHex.toUpperCase());
  }, [safeHex]);

  const emitColor = (nextHex: string) => {
    const norm = normalizeHexColor(nextHex, fallback);
    setDraft(norm.toUpperCase());
    onChange(norm);
  };

  const handleTextChange = (raw: string) => {
    setDraft(raw);
    const parsed = parseColorInput(raw);
    if (isNotNil(parsed)) {
      onChange(parsed);
    }
  };

  const handleEyeDropper = async () => {
    const EyeDropperCtor = (
      globalThis as unknown as { EyeDropper?: EyeDropperCtorLike }
    ).EyeDropper;
    if (!isFunction(EyeDropperCtor)) {
      toast.error("当前浏览器不支持屏幕吸管取色");
      return;
    }
    try {
      const eye = new EyeDropperCtor();
      const res = await eye.open();
      const parsed = parseColorInput(res.sRGBHex);
      if (isNotNil(parsed)) {
        emitColor(parsed);
        toast.success(`已吸取 ${parsed.toUpperCase()}`);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      toast.error("屏幕取色已取消或不可用");
    }
  };

  const handleCopyHex = async () => {
    try {
      await navigator.clipboard.writeText(safeHex.toUpperCase());
      toast.success(`已复制 ${safeHex.toUpperCase()}`);
    } catch {
      toast.error("复制失败");
    }
  };

  return (
    <div data-slot="color-picker-panel" className="w-[232px] space-y-3">
      {/* 顶栏：标题 / 视图切换（方形 vs 色轮） / 自动重置 */}
      <div className="flex items-center justify-between gap-1.5">
        <Label className="truncate text-xs font-medium">
          {isNotNil(title) && title.length > 0 ? title : "选择颜色"}
        </Label>
        <div className="flex shrink-0 items-center gap-1">
          <Tabs
            value={view}
            onValueChange={(v) => setView(v as "box" | "wheel")}
          >
            <TabsList size="xs">
              <TabsTrigger value="box" className="px-2 text-[11px]">
                方形
              </TabsTrigger>
              <TabsTrigger value="wheel" className="px-2 text-[11px]">
                色轮
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {isNotNil(onResetAuto) && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="size-6 text-muted-foreground"
              title="恢复自动颜色"
              onClick={onResetAuto}
            >
              <RotateCcw className="size-3" />
            </Button>
          )}
        </div>
      </div>

      {/* 核心交互取色区 */}
      <ColorCanvas mode={view} value={safeHex} onChange={emitColor} />

      {/* 可选快捷预设色块 */}
      {isNotNil(swatches) && swatches.length > 0 && (
        <div className="grid grid-cols-8 gap-1">
          {swatches.map((swatch) => {
            const isPicked =
              !isAuto && safeHex.toLowerCase() === swatch.toLowerCase();
            return (
              <Button
                key={swatch}
                type="button"
                variant="outline"
                size="icon-xs"
                onClick={() => emitColor(swatch)}
                title={swatch}
                className={cn(
                  "size-6 p-0.5",
                  isPicked && "ring-2 ring-primary ring-offset-1",
                )}
              >
                <span
                  className="block size-full rounded-[3px] border border-border/50"
                  style={{ backgroundColor: swatch }}
                />
              </Button>
            );
          })}
        </div>
      )}

      <Separator />

      {/* 底部：实时预览色块 + HEX/RGB 万能输入 + 屏幕吸管 + 复制 */}
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onClick={() => void handleCopyHex()}
          title="点击复制色值"
          className="size-8 shrink-0 p-1"
        >
          <span
            className="block size-full rounded-[3px] border border-border/50"
            style={{ backgroundColor: safeHex }}
          />
        </Button>
        <Input
          size="sm"
          value={draft}
          onChange={(e) => handleTextChange(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          placeholder="#FFFFFF"
          className="flex-1 px-2 font-mono text-xs"
        />
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="size-8 shrink-0"
          title="屏幕吸管取色"
          onClick={() => void handleEyeDropper()}
        >
          <Pipette className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="size-8 shrink-0"
          title="复制 HEX 色值"
          onClick={() => void handleCopyHex()}
        >
          <Copy className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

export interface ColorPickerProps extends ColorPickerPanelProps {
  disabled?: boolean;
  /** 控件尺寸档位（带 label 时继承 ControlSize 上下文，默认 default；纯色块按钮默认 xs） */
  size?: ControlSize;
  /** 传入后渲染全宽带标签的 outline 按钮（如设置项表单） */
  label?: string;
  /** 自定义触发器元素（透传给 PopoverTrigger asChild） */
  trigger?: React.ReactNode;
  /** 在 Dialog 内使用时传 true 保持焦点与指针交互正常 */
  modal?: boolean;
  align?: "start" | "center" | "end";
  sideOffset?: number;
  contentClassName?: string;
}

/** ExPub WebUI 共享取色器 Popover 完整封装 */
export function ColorPicker({
  value,
  fallback = "#334155",
  title = "选择颜色",
  isAuto = false,
  swatches,
  defaultView = "box",
  disabled = false,
  size,
  label,
  trigger,
  modal = false,
  align = "start",
  sideOffset = 6,
  contentClassName,
  onChange,
  onResetAuto,
}: ColorPickerProps): React.ReactElement {
  const safeHex = normalizeHexColor(value, fallback);
  const resolvedLabelSize = useResolvedControlSize(size, "default");
  const resolvedSwatchSize: ControlSize = isNotNil(size) ? size : "xs";

  const defaultTrigger = isNotNil(label) ? (
    <Button
      type="button"
      variant="outline"
      size={resolvedLabelSize}
      disabled={disabled}
      data-slot="color-picker-trigger"
      className="w-full justify-between gap-2 px-2.5 font-normal"
    >
      <span className="flex min-w-0 items-center gap-2">
        <span
          className="size-4 shrink-0 rounded border border-border/70 shadow-xs"
          style={{ backgroundColor: safeHex }}
        />
        <span className="truncate text-xs text-muted-foreground">{label}</span>
      </span>
      <span className="shrink-0 font-mono text-[11px] text-foreground/80">
        {safeHex.toUpperCase()}
      </span>
    </Button>
  ) : (
    <Button
      type="button"
      variant="outline"
      size={swatchButtonSizeMap[resolvedSwatchSize]}
      disabled={disabled}
      title={title}
      data-slot="color-picker-trigger"
      className={swatchSizeClassNames[resolvedSwatchSize]}
    >
      <span
        className={cn(
          "block size-full rounded-[3px] border border-border/70",
          isAuto && "border-dashed opacity-45",
        )}
        style={{ backgroundColor: safeHex }}
      />
    </Button>
  );

  return (
    <Popover modal={modal}>
      <PopoverTrigger asChild>
        {isNotNil(trigger) ? trigger : defaultTrigger}
      </PopoverTrigger>
      <PopoverContent
        align={align}
        sideOffset={sideOffset}
        className={cn("w-auto p-3.5", contentClassName)}
      >
        <ColorPickerPanel
          value={value}
          fallback={fallback}
          title={title}
          isAuto={isAuto}
          swatches={swatches}
          defaultView={defaultView}
          onChange={onChange}
          onResetAuto={onResetAuto}
        />
      </PopoverContent>
    </Popover>
  );
}

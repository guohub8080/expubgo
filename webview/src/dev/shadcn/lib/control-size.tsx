"use client";

import * as React from "react";
import { defaultTo } from "es-toolkit/compat";

/**
 * ExPub WebUI 统一控件高度栅格（border-box 外高严格锁定）：
 * - xs:      28px (h-7)  —— 高密度检查器 / HUD / 画布属性栏
 * - sm:      32px (h-8)  —— 紧凑工具栏 / 页头动作条 / 筛选栏
 * - default: 36px (h-9)  —— 标准表单 / 设置项 / 弹窗动作
 * - lg:      40px (h-10) —— 主入口大尺寸操作
 */
export type ControlSize = "xs" | "sm" | "default" | "lg";

const ControlSizeContext = React.createContext<ControlSize | undefined>(
  void 0,
);

export function ControlSizeProvider({
  size,
  children,
}: {
  size: ControlSize;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <ControlSizeContext.Provider value={size}>
      {children}
    </ControlSizeContext.Provider>
  );
}

/**
 * 解析控件高度档位：显式传入的 size 优先，否则继承外层 ToolbarRow / InspectorPanel 的档位，最后回退 fallback。
 * 保证同一行内混合摆放 Button / Input / InputGroup / Select / Tabs / SegmentedControl 时像素级对齐。
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useResolvedControlSize(
  explicitSize?: ControlSize,
  fallback: ControlSize = "default",
): ControlSize {
  const inherited = React.useContext(ControlSizeContext);
  return defaultTo(explicitSize, defaultTo(inherited, fallback));
}

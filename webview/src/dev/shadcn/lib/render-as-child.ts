import * as React from "react";
import { isNotNil, isString } from "es-toolkit/predicate";

export interface AsChildRenderInput<TRender = React.ReactElement> {
  asChild?: boolean;
  render?: TRender;
  children?: React.ReactNode;
}

export interface ResolvedAsChildRender<TRender = React.ReactElement> {
  render: TRender | React.ReactElement | undefined;
  children: React.ReactNode;
  isIntrinsicNonButton: boolean;
}

/**
 * 统一桥接 Base UI 原生 `render` 属性与既有 shadcn 调用点的 `asChild` 写法：
 * - 显式传入 `render` 时优先透传 `render`；
 * - `asChild === true` 且 `children` 为合法单节点 ReactElement 时，将其转为 `render`，
 *   同时识别非 `<button>` 原生标签以便自动设置 `nativeButton={false}`。
 */
export function resolveAsChildRender<TRender = React.ReactElement>(
  input: AsChildRenderInput<TRender>,
): ResolvedAsChildRender<TRender> {
  const { asChild = false, render, children } = input;

  if (isNotNil(render)) {
    const isIntrinsicNonButton =
      React.isValidElement(render) &&
      isString(render.type) &&
      render.type !== "button";
    return {
      children,
      isIntrinsicNonButton,
      render,
    };
  }

  if (asChild && React.isValidElement(children)) {
    const isIntrinsicNonButton =
      isString(children.type) && children.type !== "button";
    return {
      children: void 0,
      isIntrinsicNonButton,
      render: children,
    };
  }

  return {
    children,
    isIntrinsicNonButton: false,
    render: void 0,
  };
}

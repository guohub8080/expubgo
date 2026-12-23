import * as React from "react"
import { isNotNil, isString } from "es-toolkit/predicate"

export interface AsChildRenderInput<TRender = React.ReactElement> {
  asChild?: boolean
  render?: TRender
  children?: React.ReactNode
}

export interface ResolvedAsChildRender<TRender = React.ReactElement> {
  render: TRender | React.ReactElement | undefined
  children: React.ReactNode
  isIntrinsicNonButton: boolean
}

/**
 * 统一桥接 Base UI 原生 `render` 属性与既有 shadcn 调用点的 `asChild` 写法：
 * - 显式传入 `render` 时直接优先透传 `render`（保留各原语组件自身的 `ComponentRenderFn` 状态泛型）；
 * - `asChild === true` 且 `children` 为合法单节点 ReactElement 时，将其转为 `render`，
 *   同时识别非 `<button>` 原生标签（如 `<div>` / `<span>` / `<a>`）以便自动传 `nativeButton={false}`。
 */
export function resolveAsChildRender<TRender = React.ReactElement>(
  input: AsChildRenderInput<TRender>
): ResolvedAsChildRender<TRender> {
  const { asChild = false, render, children } = input

  if (isNotNil(render)) {
    const isIntrinsicNonButton =
      React.isValidElement(render) &&
      isString(render.type) &&
      render.type !== "button"
    return {
      render,
      children,
      isIntrinsicNonButton,
    }
  }

  if (asChild && React.isValidElement(children)) {
    const isIntrinsicNonButton =
      isString(children.type) && children.type !== "button"
    return {
      render: children,
      children: void 0,
      isIntrinsicNonButton,
    }
  }

  return {
    render: void 0,
    children,
    isIntrinsicNonButton: false,
  }
}

import { isString } from 'es-toolkit/predicate'

/** React 元素的最小结构（递归遍历用，字段动态不加严类型） */
interface LooseReactElement {
  type?: unknown
  props?: { className?: string; children?: unknown } & Record<string, unknown>
}

/**
 * 递归查找第一个h1元素的文本内容
 * 用于从MDX组件中提取标题
 */
export function findFirstH1(element: unknown): string | null {
  if (!element) return null;
  
  // 如果是数组，遍历每个元素
  if (Array.isArray(element)) {
    for (const item of element) {
      const result = findFirstH1(item);
      if (result) return result;
    }
    return null;
  }
  
  // 如果是React元素
  if (element && typeof element === 'object') {
    const el = element as LooseReactElement
    // 检查是否是h1元素
    if (el.type === 'h1' || el.props?.className?.includes('h1')) {
      // 提取文本内容
      if (isString(el.props?.children)) {
        return el.props.children
      }
      if (Array.isArray(el.props?.children)) {
        return el.props.children.join('')
      }
    }

    // 递归查找子元素
    if (el.props?.children) {
      return findFirstH1(el.props.children)
    }
  }
  
  return null;
}

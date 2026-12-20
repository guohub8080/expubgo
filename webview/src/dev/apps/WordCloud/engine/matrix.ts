/**
 * 2×3 仿射矩阵库（行向量布局 [[a,b,tx],[c,d,ty]]，y 轴向下）。
 */

export type Mat = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
]

export interface RectLike {
  x: number
  y: number
  width: number
  height: number
}

export const IDENTITY: Mat = [
  [1, 0, 0],
  [0, 1, 0],
]

/** 矩阵乘法 a · b */
export function mul(a: Mat, b: Mat): Mat {
  return [
    [
      a[0][0] * b[0][0] + a[0][1] * b[1][0],
      a[0][0] * b[0][1] + a[0][1] * b[1][1],
      a[0][0] * b[0][2] + a[0][1] * b[1][2] + a[0][2],
    ],
    [
      a[1][0] * b[0][0] + a[1][1] * b[1][0],
      a[1][0] * b[0][1] + a[1][1] * b[1][1],
      a[1][0] * b[0][2] + a[1][1] * b[1][2] + a[1][2],
    ],
  ]
}

/** 旋转矩阵（θ 弧度） */
export function rotate(theta: number): Mat {
  const c = Math.cos(theta)
  const s = Math.sin(theta)
  return [
    [c, s, 0],
    [-s, c, 0],
  ]
}

/** 缩放矩阵 */
export function scale(sx: number, sy: number): Mat {
  return [
    [sx, 0, 0],
    [0, sy, 0],
  ]
}

/** 平移矩阵 */
export function translate(tx: number, ty: number): Mat {
  return [
    [1, 0, tx],
    [0, 1, ty],
  ]
}

/** 求逆矩阵 */
export function invert(m: Mat): Mat {
  const det = m[0][0] * m[1][1] - m[0][1] * m[1][0]
  if (det === 0) throw new Error('matrix not invertible')
  return [
    [m[1][1] / det, -m[0][1] / det, (m[0][1] * m[1][2] - m[0][2] * m[1][1]) / det],
    [-m[1][0] / det, m[0][0] / det, (m[0][2] * m[1][0] - m[0][0] * m[1][2]) / det],
  ]
}

/** 分解矩阵为缩放、角度与平移 */
export function decompose(m: Mat): {
  sx: number
  sy: number
  angle: number
  tx: number
  ty: number
} {
  return {
    sx: Math.sqrt(m[0][0] * m[0][0] + m[1][0] * m[1][0]),
    sy: Math.sqrt(m[0][1] * m[0][1] + m[1][1] * m[1][1]),
    angle: (180 * Math.atan2(m[1][0], m[0][0])) / Math.PI,
    tx: m[0][2],
    ty: m[1][2],
  }
}

/** 点 × 矩阵 */
export function applyPoint(
  p: { x: number; y: number },
  m: Mat,
): { x: number; y: number } {
  return {
    x: m[0][0] * p.x + m[0][1] * p.y + m[0][2],
    y: m[1][0] * p.x + m[1][1] * p.y + m[1][2],
  }
}

/** 包围盒四角变换后取轴对齐包围盒 */
export function transformBBox(box: RectLike, m: Mat): RectLike {
  const corners = [
    applyPoint({ x: box.x, y: box.y }, m),
    applyPoint({ x: box.x + box.width, y: box.y + box.height }, m),
    applyPoint({ x: box.x, y: box.y + box.height }, m),
    applyPoint({ x: box.x + box.width, y: box.y }, m),
  ]
  const xs = corners.map((c) => c.x)
  const ys = corners.map((c) => c.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

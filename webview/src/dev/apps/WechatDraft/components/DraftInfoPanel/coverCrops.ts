/**
 * 封面裁剪在「接口形状」与「归一化元组」之间的换算。
 * 接口：I_DraftCrop[]，ratio 是 '2.35_1' / '1_1'，四个坐标是字符串（官方就这么给）。
 * 编辑器：归一化元组 [x1, y1, x2, y2]（0–1 相对原图），与文章预览页共用同一套模型。
 */
import { defaultTo } from 'es-toolkit/compat'
import { isNil } from 'es-toolkit/predicate'
import type { CoverCropTuple } from '@dev/components/wechatCoverCrop/cropModel'
import type { I_DraftCrop } from '@dev/wechatApi'

/** 两档的比例键（接口里的写法） */
export const COVER_RATIO_MAIN = '2.35_1'
export const COVER_RATIO_SQUARE = '1_1'

/** 坐标收成最多六位小数的字符串（与接口对齐，不产生 1e-06 这类写法） */
function cropText(value: number): string {
  return String(Number(value.toFixed(6)))
}

/** 某一档的裁剪元组；没有、或者四个坐标不全（官方没写的档全是 0）时返回 null */
export function cropTupleOf(crops: I_DraftCrop[], ratio: string): CoverCropTuple | null {
  const crop = crops.find((entry) => entry.ratio === ratio)
  if (isNil(crop)) return null
  const values = [Number(crop.x1), Number(crop.y1), Number(crop.x2), Number(crop.y2)]
  if (!values.every(Number.isFinite)) return null
  const [x1, y1, x2, y2] = values as [number, number, number, number]
  if (!(x2 - x1 > 0) || !(y2 - y1 > 0)) return null
  return [x1, y1, x2, y2]
}

/** 换掉某一档的裁剪，另一档原样保留（保存裁剪时按档写，不会把另一档冲掉） */
export function withCrop(crops: I_DraftCrop[], ratio: string, tuple: CoverCropTuple): I_DraftCrop[] {
  const next: I_DraftCrop = { ratio, x1: cropText(tuple[0]), y1: cropText(tuple[1]), x2: cropText(tuple[2]), y2: cropText(tuple[3]) }
  const rest = crops.filter((entry) => entry.ratio !== ratio)
  return [...rest, next]
}

/** 两档都不变的判断（保存按钮用：没动过就不用回写） */
export function isSameCrops(a: I_DraftCrop[], b: I_DraftCrop[]): boolean {
  const keyOf = (list: I_DraftCrop[]): string => list.map((entry) => `${entry.ratio}:${entry.x1},${entry.y1},${entry.x2},${entry.y2}`).sort().join('|')
  return defaultTo(keyOf(a), '') === keyOf(b)
}

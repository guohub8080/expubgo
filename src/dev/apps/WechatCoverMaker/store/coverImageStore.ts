import { atom } from "jotai"

/**
 * 封面图状态 —— 主图/次图各自独立（站长定规，互不共享）
 *
 * 主图来源两种（次图来源待定，形状先对齐）：
 * 1. 本地：文件选择或拖拽（File + objectURL 预览）
 * 2. 线上：微信图链（仅 mmbiz.qpic.cn，其余域拒绝）
 */

/** 本地来源 */
export interface LocalCoverSource {
	kind: 'local'
	file: File
	previewUrl: string
}

/** 线上来源（微信图链） */
export interface WechatCoverSource {
	kind: 'wechat'
	url: string
}

export type CoverSource = LocalCoverSource | WechatCoverSource

/** 主图（2.35:1）状态 */
export const mainCoverAtom = atom<CoverSource | null>(null)

/** 次图（1:1）状态 */
export const secondaryCoverAtom = atom<CoverSource | null>(null)

/** 微信图链校验：仅 mmbiz.qpic.cn（含子域） */
export const isMmbizUrl = (url: string): boolean => {
	try {
		const { hostname } = new URL(url)
		return hostname === 'mmbiz.qpic.cn' || hostname.endsWith('.mmbiz.qpic.cn')
	} catch {
		return false
	}
}

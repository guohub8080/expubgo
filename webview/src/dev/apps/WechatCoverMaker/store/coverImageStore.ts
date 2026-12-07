import { atom } from "jotai"

/**
 * 封面图状态 —— 两档（2.35:1、1:1）各自独立（站长定规，互不共享）
 *
 * 2.35:1 一档来源两种（1:1 一档来源待定，形状先对齐）：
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

// 可空 atom 的初值走具名常量：项目未开 strictNullChecks，字面量 null 会被 atom()
// 的「读取函数」重载接走，atom 被推成只读、拿不到 setter
const NO_SOURCE: CoverSource | null = null

/** 2.35:1 一档的状态 */
export const mainCoverAtom = atom<CoverSource | null>(NO_SOURCE)

/** 1:1 一档的状态 */
export const secondaryCoverAtom = atom<CoverSource | null>(NO_SOURCE)

/** 微信图链校验：仅 mmbiz.qpic.cn（含子域） */
export const isMmbizUrl = (url: string): boolean => {
	try {
		const { hostname } = new URL(url)
		return hostname === 'mmbiz.qpic.cn' || hostname.endsWith('.mmbiz.qpic.cn')
	} catch {
		return false
	}
}

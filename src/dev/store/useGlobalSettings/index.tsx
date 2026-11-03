import { atom, useAtomValue, getDefaultStore } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { isUndefined } from "es-toolkit/predicate"
import { DEFAULT_VALUES } from './defaultValues.ts';

// ============================================================
// 持久化的数据字段（atomWithStorage，与 migrate 工具的 key 一致）
// ============================================================
const st = <T,>(key: string, def: T) => atomWithStorage<T>(`global-settings.${key}`, def);


// 纯内存字段（不持久化）
export const lastVisitedUrlAtom = atom<string>(DEFAULT_VALUES.lastVisitedUrl);

// ============================================================
// ============================================================

// ============================================================
// React hook：站点残余设置（lastVisitedUrl）的读写入口
// 默认导出，含数据字段 + 全部操作方法
// ============================================================
export default function useGlobalSettings() {
	const lastVisitedUrl = useAtomValue(lastVisitedUrlAtom)

	// tsx 里泛型箭头函数会与 JSX 冲突，用普通 function 声明
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function setAtom(a: any, v: unknown) { getDefaultStore().set(a, v) }

	return {
		lastVisitedUrl,

		setLastVisitedUrl: (u: string) => setAtom(lastVisitedUrlAtom, u),
	}
}


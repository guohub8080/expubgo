import { useEffect } from 'react';
import { atom, useAtomValue, getDefaultStore } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { isUndefined } from "es-toolkit/predicate"
import type { ThemeMode, BackgroundMode } from './types.ts';
import { DEFAULT_VALUES } from './defaultValues.ts';

// ============================================================
// 主题副作用（应用到 DOM，监听系统主题）
// ============================================================

/** 应用主题到 DOM */
const applyTheme = (theme: ThemeMode) => {
	if (isUndefined(document)) return;
	const root = document.documentElement;
	if (theme === 'system') {
		const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		root.setAttribute('data-theme', systemTheme);
	} else {
		root.setAttribute('data-theme', theme);
	}
};

let systemThemeListener: ((e: MediaQueryListEvent) => void) | null = null;

const setupSystemThemeListener = (theme: ThemeMode) => {
	if (isUndefined(window)) return;
	const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
	if (systemThemeListener) {
		mediaQuery.removeEventListener('change', systemThemeListener);
		systemThemeListener = null;
	}
	if (theme === 'system') {
		systemThemeListener = (e: MediaQueryListEvent) => {
			const root = document.documentElement;
			root.setAttribute('data-theme', e.matches ? 'dark' : 'light');
		};
		mediaQuery.addEventListener('change', systemThemeListener);
	}
};

// ============================================================
// 持久化的数据字段（atomWithStorage，与 migrate 工具的 key 一致）
// ============================================================
const st = <T,>(key: string, def: T) => atomWithStorage<T>(`global-settings.${key}`, def);

export const themeAtom = st<ThemeMode>('theme', DEFAULT_VALUES.theme);
// 旧拼写 key 一次性迁移（mainDynamicBackround → mainBackground）
const legacyBackgroundKey = 'global-settings.mainDynamicBackround'
const backgroundKey = 'global-settings.mainBackground'
const legacyBackgroundRaw = globalThis.localStorage?.getItem(legacyBackgroundKey)
if (legacyBackgroundRaw !== null) {
  if (globalThis.localStorage.getItem(backgroundKey) === null) {
    globalThis.localStorage.setItem(backgroundKey, legacyBackgroundRaw)
  }
  globalThis.localStorage.removeItem(legacyBackgroundKey)
}

export const mainBackgroundAtom = st<BackgroundMode>('mainBackground', DEFAULT_VALUES.mainBackground);
export const navigationHeightAtom = st<number>('navigationHeight', DEFAULT_VALUES.navigationHeight);

// 纯内存字段（不持久化）
export const lastVisitedUrlAtom = atom<string>(DEFAULT_VALUES.lastVisitedUrl);
export const isNavigationPanelOpenAtom = atom<boolean>(DEFAULT_VALUES.isNavigationPanelOpen);

// ============================================================
// ============================================================
export const globalSettingsStore = {
	getState() {
		const s = getDefaultStore()
		return {
			}
	},
}

// ============================================================
// React hook（兼容旧调用：const { theme, setTheme, ... } = useGlobalSettings()）
// 默认导出，含数据字段 + 全部操作方法
// ============================================================
export default function useGlobalSettings() {
	const theme = useAtomValue(themeAtom)
	const mainBackground = useAtomValue(mainBackgroundAtom)
	const navigationHeight = useAtomValue(navigationHeightAtom)
	const lastVisitedUrl = useAtomValue(lastVisitedUrlAtom)
	const isNavigationPanelOpen = useAtomValue(isNavigationPanelOpenAtom)

	// tsx 里泛型箭头函数会与 JSX 冲突，用普通 function 声明
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function setAtom(a: any, v: unknown) { getDefaultStore().set(a, v) }

	return {
		theme, mainBackground, navigationHeight,
		lastVisitedUrl, isNavigationPanelOpen,

		setTheme: (t: ThemeMode) => { applyTheme(t); setupSystemThemeListener(t); setAtom(themeAtom, t) },
		toggleTheme: () => {
			const s = getDefaultStore()
			const newTheme: ThemeMode = s.get(themeAtom) === 'dark' ? 'light' : 'dark'
			applyTheme(newTheme); setupSystemThemeListener(newTheme)
			s.set(themeAtom, newTheme)
		},
		setMainBackground: (bg: BackgroundMode) => setAtom(mainBackgroundAtom, bg),
		setNavigationHeight: (h: number) => setAtom(navigationHeightAtom, h),
		setLastVisitedUrl: (u: string) => setAtom(lastVisitedUrlAtom, u),
		setIsNavigationPanelOpen: (o: boolean) => setAtom(isNavigationPanelOpenAtom, o),
		toggleNavigationPanel: () => { const st = getDefaultStore(); st.set(isNavigationPanelOpenAtom, !st.get(isNavigationPanelOpenAtom)) },
		resetStore: () => {
			const s = getDefaultStore()
			s.set(themeAtom, DEFAULT_VALUES.theme)
			s.set(mainBackgroundAtom, DEFAULT_VALUES.mainBackground)
			s.set(navigationHeightAtom, DEFAULT_VALUES.navigationHeight)
		},
	}
}

// ============================================================
// 副作用 Effect 组件（挂载到 app root，订阅 atom 写 CSS 变量 / 应用主题）
// 替代旧 store 的 onRehydrateStorage + 默认导出里的两个 useEffect
// ============================================================
export function GlobalSettingsEffects() {
	const theme = useAtomValue(themeAtom)

	// 主题变化（含首次 rehydrate 后应用）→ DOM
	useEffect(() => {
		applyTheme(theme)
		setupSystemThemeListener(theme)
	}, [theme])



	return null
}

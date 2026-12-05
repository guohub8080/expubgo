/** @jsxImportSource react */
/**
 * 桌面版标识（导航右侧动作区）：只有桌面构建会渲染——纯 Web 构建里 IS_DESKTOP 恒为 false，
 * JSX 随构建裁掉。同时是双构建隔离的验证切片：桌面构建能取到应用版本，纯 Web 产物里没有这段代码。
 */
import { useEffect, useState } from 'react';
import { isNotNil } from 'es-toolkit/predicate';
import { IS_DESKTOP, isDesktopRuntime, loadDesktopRuntime } from '@dev/desktop';

export function DesktopBadge() {
  const [version, setVersion] = useState('');
  useEffect(() => {
    if (!isDesktopRuntime()) return;
    loadDesktopRuntime().then((runtime) => {
      if (isNotNil(runtime)) runtime.appVersion().then(setVersion);
    });
  }, []);
  if (!IS_DESKTOP) return null;
  return (
    <span
      title={version === '' ? '桌面版' : `桌面版 ${version}`}
      className="hidden select-none items-center rounded px-1.5 text-[11px] leading-5 text-muted-foreground lg:flex"
      style={{ fontFamily: 'var(--expub-code-font-family)' }}
    >
      桌面版{version === '' ? '' : ` ${version}`}
    </span>
  );
}

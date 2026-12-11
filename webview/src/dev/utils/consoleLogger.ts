/**
 * 全局控制台日志捕获器
 * 从应用启动就开始记录所有控制台输出
 * 使用 Jotai atom 存储日志
 *
 * 捕获机制在 suite 的 ExPubConsoleLogger；这里只负责：
 * - 把 record 写进 expubgo 的 useConsoleLogStore
 * - 从错误堆栈补 url/line/column
 * - 挂到 window 方便调试
 */

import { addLog } from '@dev/store/useConsoleLogStore';
import { ExPubConsoleLogger } from '@guohub8080/expub-suitekit/errors';
import { isString } from 'es-toolkit/predicate';
import type { ConsoleLogEntry } from '@dev/store/useConsoleLogStore';

function isArgHasStackTrace(args: readonly unknown[]): boolean {
  return args.some(arg =>
    arg instanceof Error ||
    (isString(arg) && (arg.includes('Error:') || arg.includes('at ')))
  );
}

function parseLocation(
  args: readonly unknown[],
  message: string,
  level: ConsoleLogEntry['level'],
): { url: string; line?: number; column?: number } {
  let url = window.location.href;
  let line: number | undefined;
  let column: number | undefined;

  if (level === 'error' && isArgHasStackTrace(args)) {
    const stackMatch = message.match(/at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)/);
    if (stackMatch) {
      const [, , matchedUrl, matchedLine, matchedColumn] = stackMatch;
      url = matchedUrl;
      line = parseInt(matchedLine, 10);
      column = parseInt(matchedColumn, 10);
    }
  }

  return { url, line, column };
}

const isHasWindow = typeof window !== 'undefined'; // exdevai:allow-ts-no-typeof 未声明的全局只能用 typeof 探测，直接引用会抛 ReferenceError（根 AGENTS.md 写明的唯一例外）

// HMR/重复初始化时先停掉上一实例，避免 console 被层层包装。
if (isHasWindow) {
  const previous = (
    window as unknown as {
      __consoleLogger?: { stop?: () => void; restore?: () => void };
    }
  ).__consoleLogger;
  previous?.stop?.();
  previous?.restore?.();
}

export const globalConsoleLogger = new ExPubConsoleLogger({
  sink: ({ args, message, level, timestamp }) => {
    const location = parseLocation(args, message, level);
    addLog({
      message,
      level,
      timestamp,
      ...location,
    });
  },
});

globalConsoleLogger.start();

// 同时挂载到 window 对象，方便其他地方访问
if (isHasWindow) {
  (window as unknown as Record<string, unknown>).__consoleLogger =
    globalConsoleLogger;
}

// 导出类型
export type { ConsoleLogEntry };

import type { ReactNode } from "react";
import { useLocation } from "react-router";
import { GuohubErrorBoundary } from "@guohub8080/guohub-suitekit/errors";
import { ErrorDisplay } from "./ErrorDisplay.tsx";
import { parseErrorStack } from "./utils.ts";
import { getLogs } from "@dev/store/useConsoleLogStore";
import { logger } from "@dev/utils/logger";

interface PreviewErrorBoundaryProps {
  children: ReactNode;
  errorTitle?: string;
}

/**
 * 站点适配层：把 expubgo 的控制台 store、logger 和 ErrorDisplay
 * 接到 suite 的通用错误边界上。
 *
 * 边界逻辑（捕获、日志快照、resetKeys）在 suite；
 * 这张卡片式 fallback UI 仍是 expubgo 的 shadcn 组件。
 */
export default function PreviewErrorBoundary(
  props: PreviewErrorBoundaryProps,
) {
  const { children, errorTitle } = props;
  const location = useLocation();

  return (
    <GuohubErrorBoundary
      getLogs={getLogs}
      resetKeys={[location.pathname]}
      onError={(error, errorInfo) => {
        const stackInfo = parseErrorStack(error.stack || "");
        logger.captureException(error, {
          componentStack: errorInfo.componentStack,
          source: stackInfo.source,
          line: stackInfo.line,
          column: stackInfo.column,
        });
      }}
      fallback={({ error, errorInfo, logs }) => {
        const stackInfo = parseErrorStack(error.stack || "");
        return (
          <ErrorDisplay
            errorTitle={errorTitle}
            error={{
              name: error.name,
              message: error.message,
              stack: error.stack,
              componentStack: errorInfo?.componentStack ?? void 0,
              source: stackInfo.source,
              line: stackInfo.line,
              column: stackInfo.column,
              consoleErrors: logs,
            }}
          />
        );
      }}
    >
      {children}
    </GuohubErrorBoundary>
  );
}

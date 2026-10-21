import type { ReactNode } from "react";
import { useLocation } from "react-router";
import {
  GuohubErrorBoundary,
  parseErrorStack,
} from "@guohub8080/guohub-suitekit/errors";
import { getLogs } from "@dev/store/useConsoleLogStore";
import { logger } from "@dev/utils/logger";

interface PreviewErrorBoundaryProps {
  children: ReactNode;
  errorTitle?: string;
}

/**
 * 站点适配层：把 expubgo 的控制台 store、logger 和路由接到
 * suite 的通用错误边界上。
 *
 * 错误界面由 suite 的 GuohubErrorFallback 提供；
 * expubgo 不再维护自己的 ErrorDisplay。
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
      title={errorTitle}
      onError={(error, errorInfo) => {
        const stackInfo = parseErrorStack(error.stack || "");
        logger.captureException(error, {
          componentStack: errorInfo.componentStack,
          source: stackInfo.source,
          line: stackInfo.line,
          column: stackInfo.column,
        });
      }}
    >
      {children}
    </GuohubErrorBoundary>
  );
}

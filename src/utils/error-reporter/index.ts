import type { App } from 'vue';

type ErrorSource =
  | 'access'
  | 'bootstrap'
  | 'chunk'
  | 'resource'
  | 'router'
  | 'unhandled-rejection'
  | 'vue'
  | 'window';

type ErrorContext = Record<string, unknown>;

export interface ApplicationErrorEvent {
  context?: ErrorContext;
  error: {
    message: string;
    name: string;
    stack?: string;
  };
  occurredAt: string;
  source: ErrorSource;
  url: string;
  version: string;
}

export interface ErrorReporterAdapter {
  report: (event: ApplicationErrorEvent) => Promise<void> | void;
}

interface ReportErrorOptions {
  context?: ErrorContext;
  source: ErrorSource;
}

interface ErrorReporterOptions {
  adapter?: ErrorReporterAdapter;
  getContext?: () => ErrorContext;
}

const DEDUPLICATION_WINDOW = 3_000;
const MAX_RECENT_ERRORS = 100;
const MAX_CONTEXT_DEPTH = 4;
const MAX_STRING_LENGTH = 2_000;
const SENSITIVE_KEY_PATTERN =
  /authorization|cookie|credential|password|secret|token|api[-_]?key/i;
const recentErrors = new Map<string, number>();
const nativelyReportedErrors = new WeakSet<object>();

let getSharedContext: (() => ErrorContext) | undefined;

/**
 * 默认适配器沿用浏览器原生上报能力；旧浏览器则输出到控制台。
 * 使用 WeakSet 标记原生上报对象，防止 reportError 再次触发 window.error 后循环上报。
 */
const defaultAdapter: ErrorReporterAdapter = {
  report(event) {
    const error = Object.assign(new Error(event.error.message), {
      cause: event,
      name: event.error.name,
      stack: event.error.stack,
    });
    if (typeof globalThis.reportError === 'function') {
      nativelyReportedErrors.add(error);
      globalThis.reportError(error);
      return;
    }
    console.error('[ApplicationError]', event);
  },
};

let reporterAdapter: ErrorReporterAdapter = defaultAdapter;

function redactString(value: string): string {
  return value
    .replace(/Bearer\s+[^\s"']+/giu, 'Bearer [REDACTED]')
    .replace(
      /([?&](?:api[-_]?key|password|secret|token)=)[^&#]*/giu,
      '$1[REDACTED]',
    )
    .slice(0, MAX_STRING_LENGTH);
}

/** 只复制可序列化的有限深度上下文，避免泄漏凭证或遍历 Vue 响应式对象。 */
function sanitizeValue(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>(),
): unknown {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    typeof value === 'number'
  )
    return value;
  if (typeof value === 'string') return redactString(value);
  if (typeof value === 'bigint' || typeof value === 'symbol')
    return String(value);
  if (typeof value === 'function') return '[Function]';
  if (depth >= MAX_CONTEXT_DEPTH) return '[Truncated]';
  if (typeof value !== 'object') return '[Unserializable]';
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (value instanceof Error) {
    return {
      message: redactString(value.message),
      name: value.name,
      stack: value.stack ? redactString(value.stack) : undefined,
    };
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, 20)
      .map((item) => sanitizeValue(item, depth + 1, seen));
  }

  const output: ErrorContext = {};
  for (const [key, item] of Object.entries(value).slice(0, 30)) {
    output[key] = SENSITIVE_KEY_PATTERN.test(key)
      ? '[REDACTED]'
      : sanitizeValue(item, depth + 1, seen);
  }
  return output;
}

/** 基本类型直接字符串化；`object`/`function` 交给调用方序列化，避免 `[object Object]`。 */
function describePrimitive(value: unknown): string {
  switch (typeof value) {
    case 'boolean':
    case 'bigint':
    case 'number': {
      return String(value);
    }
    case 'symbol': {
      return value.toString();
    }
    default: {
      return 'Unknown error';
    }
  }
}

function normalizeError(error: unknown): ApplicationErrorEvent['error'] {
  if (error instanceof Error) {
    return {
      message: redactString(error.message || 'Unknown error'),
      name: error.name || 'Error',
      stack: error.stack ? redactString(error.stack) : undefined,
    };
  }
  if (typeof error === 'string') {
    return { message: redactString(error), name: 'Error' };
  }
  const serialized =
    typeof error === 'object'
      ? JSON.stringify(sanitizeValue(error))
      : error === undefined
        ? 'Unknown error'
        : describePrimitive(error);
  return {
    message: redactString(serialized),
    name: 'NonErrorThrown',
  };
}

function isDuplicate(event: ApplicationErrorEvent): boolean {
  const fingerprint = [
    event.source,
    event.error.name,
    event.error.message,
    event.error.stack?.split('\n', 2)[1],
  ].join('|');
  const now = Date.now();
  const previous = recentErrors.get(fingerprint);
  // 更新已有指纹的插入顺序，使 Map 头部始终是最久未出现的异常。
  recentErrors.delete(fingerprint);
  recentErrors.set(fingerprint, now);

  // 先淘汰过期指纹，再设置硬上限，防止短时间异常风暴持续撑大内存。
  if (recentErrors.size > MAX_RECENT_ERRORS) {
    for (const [key, timestamp] of recentErrors) {
      if (now - timestamp > DEDUPLICATION_WINDOW) recentErrors.delete(key);
    }
    while (recentErrors.size > MAX_RECENT_ERRORS) {
      const oldestKey = recentErrors.keys().next().value;
      if (oldestKey === undefined) break;
      recentErrors.delete(oldestKey);
    }
  }
  return previous !== undefined && now - previous < DEDUPLICATION_WINDOW;
}

/** 配置第三方适配器和公共上下文；业务代码无需直接依赖具体监控 SDK。 */
export function configureErrorReporter(
  options: ErrorReporterOptions = {},
): void {
  reporterAdapter = options.adapter ?? defaultAdapter;
  getSharedContext = options.getContext;
}

/** 所有异常入口最终都调用此方法，以获得一致的脱敏、去重和事件结构。 */
export function reportApplicationError(
  error: unknown,
  options: ReportErrorOptions,
): void {
  if (typeof error === 'object' && error && nativelyReportedErrors.has(error))
    return;

  let sharedContext: ErrorContext = {};
  try {
    sharedContext = getSharedContext?.() ?? {};
  } catch {
    // 上下文采集失败不能阻断真正的异常上报。
  }

  const event: ApplicationErrorEvent = {
    context: sanitizeValue(
      { ...sharedContext, ...options.context },
      0,
    ) as ErrorContext,
    error: normalizeError(error),
    occurredAt: new Date().toISOString(),
    source: options.source,
    url: redactString(globalThis.location?.href ?? ''),
    version: __APP_VERSION__,
  };
  if (isDuplicate(event)) return;

  try {
    void Promise.resolve(reporterAdapter.report(event)).catch(
      (reporterError) => {
        console.error('[ErrorReporter] Adapter failed:', reporterError);
      },
    );
  } catch (reporterError) {
    console.error('[ErrorReporter] Adapter failed:', reporterError);
  }
}

function getResourceContext(
  target: EventTarget | null,
): ErrorContext | undefined {
  if (!(target instanceof Element)) return undefined;
  const url =
    target instanceof HTMLImageElement ||
    target instanceof HTMLScriptElement ||
    target instanceof HTMLSourceElement
      ? target.src
      : target instanceof HTMLLinkElement
        ? target.href
        : undefined;
  if (!url) return undefined;
  return { tagName: target.tagName.toLowerCase(), url };
}

/** 安装一次浏览器级监听；返回清理函数，便于测试或微前端卸载。 */
export function installGlobalErrorHandlers(): () => void {
  const handleError = (event: ErrorEvent | Event): void => {
    if (event instanceof ErrorEvent) {
      reportApplicationError(event.error ?? event.message, {
        context: {
          column: event.colno,
          file: event.filename,
          line: event.lineno,
        },
        source: 'window',
      });
      return;
    }
    const context = getResourceContext(event.target);
    if (context) {
      reportApplicationError(new Error('Static resource failed to load'), {
        context,
        source: 'resource',
      });
    }
  };
  const handleRejection = (event: PromiseRejectionEvent): void => {
    reportApplicationError(event.reason, { source: 'unhandled-rejection' });
  };

  // 资源加载错误不会冒泡，必须在捕获阶段监听。
  globalThis.addEventListener('error', handleError, true);
  globalThis.addEventListener('unhandledrejection', handleRejection);
  return () => {
    globalThis.removeEventListener('error', handleError, true);
    globalThis.removeEventListener('unhandledrejection', handleRejection);
  };
}

/** 接入 Vue 运行时错误，同时保留组件生命周期信息而不序列化组件实例。 */
export function installVueErrorHandler(app: App): void {
  app.config.errorHandler = (error, _instance, info) => {
    reportApplicationError(error, { context: { info }, source: 'vue' });
  };
}

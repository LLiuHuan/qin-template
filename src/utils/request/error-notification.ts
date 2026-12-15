/**
 * 接口错误提示：把统一归一化后的错误文案交给宿主的提示能力。
 *
 * 请求工具层不直接依赖 Vue 组件或 UI 库：真实 toast 通过 `import()` 按需加载，
 * 因此单测只需注入假的 notify，不必在 node 环境加载 `.vue` / `vue-sonner`。
 */
import axios from 'axios';

import { isUnauthorizedError } from './axios/preset-interceptors';

/** 宿主注入的提示函数；返回值（如 toast id）与节流无关。 */
type NotifyFn = (message: string) => unknown;

interface ErrorNotifierOptions {
  notify: NotifyFn;
  /** 同一文案的最小提示间隔，默认 1.5s，用于压掉并发请求的重复报错。 */
  throttleMs?: number;
}

const DEFAULT_THROTTLE_MS = 1500;

/** 参与节流的文案上限；超过后先清理已过窗口的记录，避免 Map 无限增长。 */
const MAX_TRACKED_MESSAGES = 50;

/**
 * 创建错误提示函数（依赖注入，便于单测）。
 *
 * 规则：取消请求静默 → 登录失效静默 → 空文案静默 → 同一文案在 throttleMs 内只提示一次。
 */
export function createErrorNotifier({
  notify,
  throttleMs = DEFAULT_THROTTLE_MS,
}: ErrorNotifierOptions): (message: string, error?: unknown) => void {
  const lastShownAt = new Map<string, number>();

  return function notifyError(message: string, error?: unknown): void {
    if (axios.isCancel(error)) return;
    // 登录失效（HTTP 401 或 GoFrame 业务码 61）由登录过期弹窗/跳转统一处理，
    // 这里静默，避免同一失效事件再叠一条 toast。
    if (isUnauthorizedError(error)) return;

    const text = message.trim();
    if (!text) return;

    const now = Date.now();
    const lastShown = lastShownAt.get(text);
    if (lastShown !== undefined && now - lastShown < throttleMs) return;

    if (lastShownAt.size >= MAX_TRACKED_MESSAGES) {
      for (const [trackedText, shownAt] of lastShownAt) {
        if (now - shownAt >= throttleMs) lastShownAt.delete(trackedText);
      }
    }

    lastShownAt.set(text, now);
    notify(text);
  };
}

/** 按需加载真实提示实现；提示能力异常只记录日志，不能打断业务侧的 reject。 */
function notifyLazily(message: string): void {
  // 动态引入：避免 api 层 / 请求工具层在模块初始化阶段静态依赖 Vue 组件。
  import('@/components/core/base/qin-toaster/notification')
    .then(({ notify }) => {
      notify(message);
    })
    .catch((error: unknown) => {
      console.warn('[request] 请求错误提示不可用：', error);
    });
}

/** 请求客户端使用的默认实例：真实 toast + 1.5s 节流 + 取消 / 登录失效静默。 */
export const notifyRequestError = createErrorNotifier({ notify: notifyLazily });

import { axios } from './axios';

/**
 * 瞬时请求故障的重试策略。
 *
 * 访问上下文初始化（`/user/info`、`/auth/codes`、`/menu/all`）失败时，用户会被送到
 * 500 页面，而 500 页面只有「重新加载」一条出路。后端重启、开发代理刚起来、容器
 * 滚动更新这些场景都会让首批请求直接失败，此时「重试一次」通常就能恢复，不需要
 * 用户手动刷新或清理浏览器缓存。
 */

/** 默认重试次数（不含首次请求）。 */
export const TRANSIENT_RETRY_ATTEMPTS = 2;

/** 默认退避间隔：先快后慢，避免后端刚起来时的惊群。 */
export const TRANSIENT_RETRY_DELAYS = [300, 900] as const;

export interface TransientRetryOptions {
  /** 重试次数上限。 */
  attempts?: number;
  /** 每轮重试前的等待时间；不足时复用最后一项。 */
  delays?: readonly number[];
  /** 便于测试注入，默认使用真实定时器。 */
  sleep?: (milliseconds: number) => Promise<void>;
  /** 每次决定重试前调用，便于记录可观测事件。 */
  onRetry?: (error: unknown, attempt: number) => void;
}

function defaultSleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

/**
 * 判断错误是否属于「过一会儿再试可能成功」的瞬时故障。
 *
 * - 没有 HTTP 响应：网络中断、连接被拒绝、请求超时、代理未就绪；
 * - 5xx：后端未完成启动、依赖不可用、网关错误；
 * - 429：被限流。
 *
 * 4xx（除 429）代表请求本身有问题，重试没有意义。
 */
export function isTransientRequestError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status;
  if (status === undefined) return true;
  return status === 429 || status >= 500;
}

/**
 * 按退避策略重试瞬时故障；非瞬时错误立即抛出，不浪费请求配额。
 *
 * 只重试「最后一次」失败：一旦成功就返回结果，避免调用方看到中间态。
 */
export async function retryTransientRequest<T>(
  task: () => Promise<T>,
  options: TransientRetryOptions = {},
): Promise<T> {
  const attempts = Math.max(0, options.attempts ?? TRANSIENT_RETRY_ATTEMPTS);
  const delays = options.delays ?? TRANSIENT_RETRY_DELAYS;
  const sleep = options.sleep ?? defaultSleep;

  // 循环至少执行一次，因此这里的初值只用于满足类型检查，不会真的抛出。
  let lastError: Error = new Error('Request failed without an error');
  for (let attempt = 0; attempt <= attempts; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      // axios 抛出的 AxiosError 本身就是 Error，这里保持对象身份不变，
      // 调用方仍可用 axios.isAxiosError 读取 HTTP 状态码；只包装非 Error 抛出物。
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt === attempts || !isTransientRequestError(error)) break;
      options.onRetry?.(lastError, attempt + 1);
      await sleep(delays[Math.min(attempt, delays.length - 1)] ?? 0);
    }
  }
  throw lastError;
}

import type { AxiosError } from 'axios';

import { describe, expect, it, vi } from 'vitest';

import {
  applySilentRetryFlag,
  isTransientRequestError,
  retryTransientRequest,
} from '@/utils/request';

/** 构造与 axios 同形的真实 Error，用于验证重试期间保持对象身份。 */
function httpError(status?: number): AxiosError {
  const error = new Error(
    status ? `Request failed with status code ${status}` : 'Network Error',
  ) as AxiosError;
  error.isAxiosError = true;
  error.name = 'AxiosError';
  if (status !== undefined) {
    error.response = { status } as AxiosError['response'];
  }
  return error;
}

describe('isTransientRequestError', () => {
  it('没有响应、5xx 与 429 视为可重试', () => {
    expect(isTransientRequestError(httpError())).toBe(true);
    expect(isTransientRequestError(httpError(500))).toBe(true);
    expect(isTransientRequestError(httpError(502))).toBe(true);
    expect(isTransientRequestError(httpError(429))).toBe(true);
  });

  it('4xx 与非 axios 错误不重试', () => {
    expect(isTransientRequestError(httpError(400))).toBe(false);
    expect(isTransientRequestError(httpError(401))).toBe(false);
    expect(isTransientRequestError(httpError(403))).toBe(false);
    expect(isTransientRequestError(new Error('boom'))).toBe(false);
    expect(isTransientRequestError(undefined)).toBe(false);
  });
});

describe('retryTransientRequest', () => {
  it('首次成功时不重试', async () => {
    const task = vi.fn().mockResolvedValue('ok');
    const sleep = vi.fn().mockResolvedValue(undefined);

    await expect(retryTransientRequest(task, { sleep })).resolves.toBe('ok');
    expect(task).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('瞬时故障会按退避重试并最终成功', async () => {
    const task = vi
      .fn()
      .mockRejectedValueOnce(httpError())
      .mockRejectedValueOnce(httpError(503))
      .mockResolvedValue('recovered');
    const sleep = vi.fn().mockResolvedValue(undefined);

    await expect(retryTransientRequest(task, { sleep })).resolves.toBe(
      'recovered',
    );
    expect(task).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map(([delay]) => delay)).toEqual([300, 900]);
  });

  it('非瞬时错误立即抛出且保持原始对象身份', async () => {
    const original = httpError(401);
    const task = vi.fn().mockRejectedValue(original);
    const sleep = vi.fn().mockResolvedValue(undefined);

    await expect(retryTransientRequest(task, { sleep })).rejects.toBe(original);
    expect(task).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('重试次数用尽后抛出最后一次错误', async () => {
    const last = httpError(500);
    const task = vi
      .fn()
      .mockRejectedValueOnce(httpError())
      .mockRejectedValue(last);
    const sleep = vi.fn().mockResolvedValue(undefined);

    await expect(
      retryTransientRequest(task, { attempts: 1, sleep }),
    ).rejects.toBe(last);
    expect(task).toHaveBeenCalledTimes(2);
  });

  it('每次重试都会回调 onRetry，便于可观测', async () => {
    const onRetry = vi.fn();
    const task = vi
      .fn()
      .mockRejectedValueOnce(httpError(500))
      .mockResolvedValue('ok');

    await retryTransientRequest(task, {
      onRetry,
      sleep: vi.fn().mockResolvedValue(undefined),
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onRetry.mock.calls[0]?.[1]).toBe(1);
  });
});

describe('retryTransientRequest 的静默标记', () => {
  /** 模拟请求拦截器：每次尝试都把重试上下文抄到 config 上并记录结果。 */
  function recordSilentFlags(): {
    flags: Array<boolean | undefined>;
    mark: (config: Record<string, unknown>) => void;
  } {
    const flags: Array<boolean | undefined> = [];
    return {
      flags,
      mark(config) {
        flags.push(applySilentRetryFlag(config).silentError);
      },
    };
  }

  it('前 N-1 次尝试带 silentError，最后一次不带', async () => {
    const { flags, mark } = recordSilentFlags();
    const task = vi.fn(async () => {
      mark({ url: '/user/info' });
      if (flags.length < 3) throw httpError(500);
      return 'recovered';
    });

    await expect(
      retryTransientRequest(task, {
        sleep: vi.fn().mockResolvedValue(undefined),
      }),
    ).resolves.toBe('recovered');
    expect(flags).toEqual([true, true, false]);
  });

  it('重试次数耗尽时最后一次不静默，保证仍会提示一次', async () => {
    const { flags, mark } = recordSilentFlags();
    const lastError = httpError(500);
    const task = vi.fn(async () => {
      mark({ url: '/menu/all' });
      throw flags.length === 1 ? httpError(503) : lastError;
    });

    await expect(
      retryTransientRequest(task, {
        attempts: 1,
        sleep: vi.fn().mockResolvedValue(undefined),
      }),
    ).rejects.toBe(lastError);
    expect(flags).toEqual([true, false]);
  });

  it('重试结束（成功或最终失败）后不再给后续请求打标记', async () => {
    await retryTransientRequest(
      vi.fn().mockRejectedValueOnce(httpError(500)).mockResolvedValue('ok'),
      { sleep: vi.fn().mockResolvedValue(undefined) },
    );
    expect(applySilentRetryFlag({}).silentError).toBe(false);

    await expect(
      retryTransientRequest(vi.fn().mockRejectedValue(httpError(500)), {
        attempts: 1,
        sleep: vi.fn().mockResolvedValue(undefined),
      }),
    ).rejects.toBeDefined();
    expect(applySilentRetryFlag({}).silentError).toBe(false);
  });

  it('非瞬时错误提前中断后也不会残留标记', async () => {
    const original = httpError(400);

    await expect(
      retryTransientRequest(vi.fn().mockRejectedValue(original), {
        sleep: vi.fn().mockResolvedValue(undefined),
      }),
    ).rejects.toBe(original);
    expect(applySilentRetryFlag({}).silentError).toBe(false);
  });
});

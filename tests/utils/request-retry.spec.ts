import type { AxiosError } from 'axios';

import { describe, expect, it, vi } from 'vitest';

import {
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

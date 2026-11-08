import type { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type {
  RequestClient,
  RequestResponse,
  ResponseReturnMode,
} from '@/utils/request';

import { AxiosHeaders } from 'axios';
import { describe, expect, it, vi } from 'vitest';

import {
  authenticateResponseInterceptor,
  BusinessRequestError,
  defaultResponseInterceptor,
  getHttpErrorMessage,
  isForbiddenError,
  isUnauthorizedError,
} from '@/utils/request';

function deferred<T>() {
  let reject!: (reason?: unknown) => void;
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
}

function unauthorizedError(url: string): AxiosError {
  return {
    config: {
      headers: new AxiosHeaders(),
      method: 'get',
      url,
    } as InternalAxiosRequestConfig,
    isAxiosError: true,
    message: 'Unauthorized',
    name: 'AxiosError',
    response: { status: 401 },
  } as AxiosError;
}

describe('authenticateResponseInterceptor', () => {
  it('多个并发 401 只刷新一次，并分别重放原请求', async () => {
    const token = deferred<string>();
    const retry = vi.fn((config: InternalAxiosRequestConfig) =>
      Promise.resolve(config),
    );
    const doRefreshToken = vi.fn(() => token.promise);
    const interceptor = authenticateResponseInterceptor({
      client: { retry } as unknown as RequestClient<ResponseReturnMode>,
      doReAuthenticate: vi.fn(),
      doRefreshToken,
      enableRefreshToken: true,
      formatToken: (value) => `Bearer ${value}`,
    });
    const firstError = unauthorizedError('/first');
    const secondError = unauthorizedError('/second');

    const first = Promise.resolve(interceptor.rejected?.(firstError));
    const second = Promise.resolve(interceptor.rejected?.(secondError));
    expect(doRefreshToken).toHaveBeenCalledTimes(1);

    token.resolve('new-token');
    await Promise.all([first, second]);

    expect(retry).toHaveBeenCalledTimes(2);
    expect(retry.mock.calls.map(([config]) => config.url)).toEqual([
      '/first',
      '/second',
    ]);
    for (const [config] of retry.mock.calls) {
      expect(config.headers.Authorization).toBe('Bearer new-token');
    }
  });

  it('并发刷新失败时只触发一次重新认证，并保留刷新错误', async () => {
    const refresh = deferred<string>();
    const reauthentication = deferred<void>();
    const doReAuthenticate = vi.fn(() => reauthentication.promise);
    const interceptor = authenticateResponseInterceptor({
      client: {
        retry: vi.fn(),
      } as unknown as RequestClient<ResponseReturnMode>,
      doReAuthenticate,
      doRefreshToken: () => refresh.promise,
      enableRefreshToken: true,
      formatToken: (value) => value,
    });
    const refreshError = new Error('refresh failed');
    const results = Promise.allSettled([
      Promise.resolve(interceptor.rejected?.(unauthorizedError('/first'))),
      Promise.resolve(interceptor.rejected?.(unauthorizedError('/second'))),
    ]);

    refresh.reject(refreshError);
    await vi.waitFor(() => expect(doReAuthenticate).toHaveBeenCalledTimes(1));
    reauthentication.resolve();

    expect(await results).toEqual([
      { reason: refreshError, status: 'rejected' },
      { reason: refreshError, status: 'rejected' },
    ]);
  });

  it('重试请求再次返回 401 时不循环刷新', async () => {
    const doReAuthenticate = vi.fn(() => Promise.resolve());
    const doRefreshToken = vi.fn(() => Promise.resolve('unused'));
    const interceptor = authenticateResponseInterceptor({
      client: {
        retry: vi.fn(),
      } as unknown as RequestClient<ResponseReturnMode>,
      doReAuthenticate,
      doRefreshToken,
      enableRefreshToken: true,
      formatToken: (value) => value,
    });
    const error = unauthorizedError('/retried');
    Object.assign(error.config ?? {}, { __isRetryRequest: true });

    await expect(interceptor.rejected?.(error)).rejects.toBe(error);
    expect(doRefreshToken).not.toHaveBeenCalled();
    expect(doReAuthenticate).toHaveBeenCalledTimes(1);
  });
});

describe('defaultResponseInterceptor', () => {
  const config = {
    headers: new AxiosHeaders(),
    responseReturn: 'data' as const,
  } as InternalAxiosRequestConfig & { responseReturn: 'data' };

  it('只解包成功的业务响应', () => {
    const interceptor = defaultResponseInterceptor();
    const response = {
      config,
      data: { code: 0, data: { id: '42' } },
      headers: {},
      status: 200,
      statusText: 'OK',
    };

    expect(interceptor.fulfilled?.(response)).toEqual({ id: '42' });
  });

  it('业务失败和非 2xx 响应都返回结构化错误', () => {
    const interceptor = defaultResponseInterceptor();
    const response = {
      config,
      data: { code: 403, message: ' denied ' },
      headers: {},
      status: 200,
      statusText: 'OK',
    };

    expect(() => interceptor.fulfilled?.(response)).toThrowError(
      BusinessRequestError,
    );
    expect(getHttpErrorMessage(new BusinessRequestError(response, 403))).toBe(
      'denied',
    );
    expect(() =>
      interceptor.fulfilled?.({ ...response, data: {}, status: 500 }),
    ).toThrowError('HTTP request failed (500)');
  });
});

function businessRequestError(
  url: string,
  code: number,
  message = 'business rejected',
): BusinessRequestError {
  const config = {
    headers: new AxiosHeaders(),
    method: 'get',
    url,
  } as InternalAxiosRequestConfig;
  return new BusinessRequestError(
    {
      config,
      data: { code, message },
      headers: {},
      status: 200,
      statusText: 'OK',
    } as unknown as RequestResponse,
    code,
  );
}

function forbiddenAxiosError(url: string): AxiosError {
  return {
    config: {
      headers: new AxiosHeaders(),
      method: 'get',
      url,
    } as InternalAxiosRequestConfig,
    isAxiosError: true,
    message: 'Forbidden',
    name: 'AxiosError',
    response: { status: 403 },
  } as AxiosError;
}

describe('鉴权错误归一化', () => {
  it('http 401 与业务码 61 都判定为登录失效', () => {
    expect(isUnauthorizedError(unauthorizedError('/x'))).toBe(true);
    expect(isUnauthorizedError(businessRequestError('/x', 61))).toBe(true);
    expect(isUnauthorizedError(businessRequestError('/x', 62))).toBe(false);
    expect(isUnauthorizedError(new Error('other'))).toBe(false);
  });

  it('http 403 与业务码 62 都判定为缺少权限', () => {
    expect(isForbiddenError(forbiddenAxiosError('/x'))).toBe(true);
    expect(isForbiddenError(businessRequestError('/x', 62))).toBe(true);
    expect(isForbiddenError(businessRequestError('/x', 61))).toBe(false);
    expect(isForbiddenError(new Error('other'))).toBe(false);
  });
});

describe('authenticateResponseInterceptor 与业务码', () => {
  it('业务码 61 视为登录失效：刷新令牌后重放原请求', async () => {
    const retry = vi.fn((config: InternalAxiosRequestConfig) =>
      Promise.resolve(config),
    );
    const doRefreshToken = vi.fn(() => Promise.resolve('new-token'));
    const interceptor = authenticateResponseInterceptor({
      client: { retry } as unknown as RequestClient<ResponseReturnMode>,
      doReAuthenticate: vi.fn(),
      doRefreshToken,
      enableRefreshToken: true,
      formatToken: (value) => `Bearer ${value}`,
    });

    await interceptor.rejected?.(
      businessRequestError('/business', 61, '登录身份已失效，请重新登录！'),
    );

    expect(doRefreshToken).toHaveBeenCalledTimes(1);
    expect(retry).toHaveBeenCalledTimes(1);
    expect(retry.mock.calls[0]?.[0].headers.Authorization).toBe(
      'Bearer new-token',
    );
  });

  it('业务码 61 且刷新失败时触发重新认证并保留刷新错误', async () => {
    const doReAuthenticate = vi.fn(() => Promise.resolve());
    const refreshError = new Error('refresh failed');
    const interceptor = authenticateResponseInterceptor({
      client: {
        retry: vi.fn(),
      } as unknown as RequestClient<ResponseReturnMode>,
      doReAuthenticate,
      doRefreshToken: () => Promise.reject(refreshError),
      enableRefreshToken: true,
      formatToken: (value) => value,
    });

    await expect(
      interceptor.rejected?.(businessRequestError('/business', 61)),
    ).rejects.toBe(refreshError);
    expect(doReAuthenticate).toHaveBeenCalledTimes(1);
  });

  it('业务码 62 表示缺少权限，不刷新令牌也不重放', async () => {
    const doRefreshToken = vi.fn(() => Promise.resolve('unused'));
    const interceptor = authenticateResponseInterceptor({
      client: {
        retry: vi.fn(),
      } as unknown as RequestClient<ResponseReturnMode>,
      doReAuthenticate: vi.fn(),
      doRefreshToken,
      enableRefreshToken: true,
      formatToken: (value) => value,
    });

    const error = businessRequestError('/forbidden', 62, '你没有访问权限！');
    await expect(interceptor.rejected?.(error)).rejects.toBe(error);
    expect(doRefreshToken).not.toHaveBeenCalled();
  });
});

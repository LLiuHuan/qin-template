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
  errorMessageResponseInterceptor,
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

  it('刷新失败时给抛出的错误补上 401 标记，供统一提示识别', async () => {
    const refreshError = Object.assign(new Error('refresh failed'), {
      code: 'requestFailed',
    });
    const interceptor = authenticateResponseInterceptor({
      client: {
        retry: vi.fn(),
      } as unknown as RequestClient<ResponseReturnMode>,
      doReAuthenticate: vi.fn(() => Promise.resolve()),
      doRefreshToken: () => Promise.reject(refreshError),
      enableRefreshToken: true,
      formatToken: (value) => value,
    });

    await expect(
      interceptor.rejected?.(unauthorizedError('/first')),
    ).rejects.toBe(refreshError);

    // 原始 401 已被丢弃，补上的 status 是唯一能让统一 toast 静默的线索；
    // 用非枚举属性补，避免污染日志/序列化结果。
    expect(Object.keys(refreshError)).toEqual(['code']);
    expect(isUnauthorizedError(refreshError)).toBe(true);
  });

  it('重新认证失败时不覆盖原始刷新错误', async () => {
    const refreshError = new Error('refresh failed');
    const reauthError = new Error('navigation failed');
    const interceptor = authenticateResponseInterceptor({
      client: {
        retry: vi.fn(),
      } as unknown as RequestClient<ResponseReturnMode>,
      // 清会话 / 跳登录本身也可能抛错（例如守卫异常），不能让它替换原始错误。
      doReAuthenticate: () => Promise.reject(reauthError),
      doRefreshToken: () => Promise.reject(refreshError),
      enableRefreshToken: true,
      formatToken: (value) => value,
    });

    await expect(
      interceptor.rejected?.(unauthorizedError('/first')),
    ).rejects.toBe(refreshError);
    // 仍然带 401 语义，统一提示据此静默，不会再弹一条无关错误。
    expect(isUnauthorizedError(refreshError)).toBe(true);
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

  it('把字符串形式的成功码也视为成功（与认证接口的宽松判定一致）', () => {
    const interceptor = defaultResponseInterceptor();
    const response = {
      config,
      data: { code: '0', data: { id: '42' } },
      headers: {},
      status: 200,
      statusText: 'OK',
    };

    expect(interceptor.fulfilled?.(response)).toEqual({ id: '42' });
  });

  it('拒绝非数字的字符串业务码，避免把未知响应当成成功', () => {
    const interceptor = defaultResponseInterceptor();
    const response = {
      config,
      data: { code: 'ok', data: { id: '42' } },
      headers: {},
      status: 200,
      statusText: 'OK',
    };

    expect(() => interceptor.fulfilled?.(response)).toThrowError(
      BusinessRequestError,
    );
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

  it('刷新失败抛出的错误带上 status=401 后同样判定为登录失效', () => {
    // 刷新失败时原始 401 被 refreshError 替换，只剩 status 这一条线索；
    // 统一提示据此静默，避免和登录过期弹窗重复提示。
    expect(isUnauthorizedError({ status: 401 })).toBe(true);
    expect(isUnauthorizedError({ status: 500 })).toBe(false);
    expect(
      isUnauthorizedError(Object.assign(new Error('refresh'), { status: 401 })),
    ).toBe(true);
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

/** 构造带 HTTP 状态码的 axios 错误（无响应体）。 */
function statusAxiosError(status: number): AxiosError {
  return {
    config: {
      headers: new AxiosHeaders(),
      method: 'get',
      url: '/status',
    } as InternalAxiosRequestConfig,
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    name: 'AxiosError',
    response: { status },
  } as AxiosError;
}

/** 构造无响应的 axios 错误：超时看 code，断网只有 message。 */
function transportAxiosError(code: string): AxiosError {
  return {
    code,
    config: {
      headers: new AxiosHeaders(),
      method: 'get',
      url: '/transport',
    } as InternalAxiosRequestConfig,
    isAxiosError: true,
    message: code,
    name: 'AxiosError',
  } as AxiosError;
}

describe('getHttpErrorMessage 文案国际化', () => {
  it('不传 translate 时沿用内置中文文案', () => {
    expect(getHttpErrorMessage(statusAxiosError(400))).toBe('请求参数错误');
    expect(getHttpErrorMessage(statusAxiosError(401))).toBe('登录状态已失效');
    expect(getHttpErrorMessage(statusAxiosError(503))).toBe('服务暂时不可用');
    expect(getHttpErrorMessage(statusAxiosError(418))).toBe('请求失败（418）');
    expect(getHttpErrorMessage(transportAxiosError('ECONNABORTED'))).toBe(
      '请求超时',
    );
    expect(getHttpErrorMessage(transportAxiosError('ERR_NETWORK'))).toBe(
      '网络连接异常',
    );
    expect(getHttpErrorMessage(new Error('boom'))).toBe('请求失败');
  });

  it('传 translate 时按状态码取语言包 key', () => {
    const translate = vi.fn((key: string) => `t:${key}`);

    expect(getHttpErrorMessage(statusAxiosError(400), translate)).toBe(
      't:request.error.badRequest',
    );
    expect(translate).toHaveBeenCalledWith('request.error.badRequest');
    expect(getHttpErrorMessage(statusAxiosError(504), translate)).toBe(
      't:request.error.gatewayTimeout',
    );
    expect(translate).toHaveBeenCalledWith('request.error.gatewayTimeout');
  });

  it('未覆盖的状态码使用 withStatus 并透传 { status }', () => {
    const translate = vi.fn(
      (key: string, params?: Record<string, unknown>) =>
        `${key}(${String(params?.status)})`,
    );

    expect(getHttpErrorMessage(statusAxiosError(418), translate)).toBe(
      'request.error.withStatus(418)',
    );
    expect(translate).toHaveBeenCalledWith('request.error.withStatus', {
      status: 418,
    });
  });

  it('业务失败且响应体没有 message 时不把内部英文兜底文案当提示', () => {
    const config = {
      headers: new AxiosHeaders(),
    } as InternalAxiosRequestConfig;
    const businessFailure = (status: number, code: unknown, data: unknown) =>
      new BusinessRequestError(
        {
          config,
          data,
          headers: {},
          status,
          statusText: 'OK',
        } as unknown as RequestResponse,
        code,
      );

    // error.message 是内部兜底 'Business request failed'，不能直接展示给用户。
    expect(getHttpErrorMessage(businessFailure(200, 51, { code: 51 }))).toBe(
      '请求失败',
    );
    expect(
      getHttpErrorMessage(
        businessFailure(200, 51, { code: 51 }),
        (key) => `t:${key}`,
      ),
    ).toBe('t:request.error.unknown');
    // 非 2xx 且没有 message：按状态码取文案，而不是 'HTTP request failed (502)'。
    expect(getHttpErrorMessage(businessFailure(502, undefined, {}))).toBe(
      '网关错误',
    );
    expect(getHttpErrorMessage(businessFailure(418, undefined, {}))).toBe(
      '请求失败（418）',
    );
    // 有服务端 message 时仍然优先使用服务端文案。
    expect(
      getHttpErrorMessage(
        businessFailure(200, 51, { message: ' 账号已存在 ' }),
      ),
    ).toBe('账号已存在');
  });

  it('超时、断网与未知错误使用对应语言包 key', () => {
    const translate = (key: string) => `t:${key}`;

    expect(
      getHttpErrorMessage(transportAxiosError('ETIMEDOUT'), translate),
    ).toBe('t:request.error.requestTimeout');
    expect(
      getHttpErrorMessage(transportAxiosError('ERR_NETWORK'), translate),
    ).toBe('t:request.error.network');
    expect(getHttpErrorMessage(new Error('boom'), translate)).toBe(
      't:request.error.unknown',
    );
  });
});

describe('errorMessageResponseInterceptor 国际化透传', () => {
  it('把翻译后的文案交给 makeErrorMessage', async () => {
    const makeErrorMessage = vi.fn();
    const translate = vi.fn((key: string) => `i18n:${key}`);
    const interceptor = errorMessageResponseInterceptor(
      makeErrorMessage,
      translate,
    );
    const error = statusAxiosError(500);

    await expect(interceptor.rejected?.(error)).rejects.toBe(error);
    expect(makeErrorMessage).toHaveBeenCalledWith(
      'i18n:request.error.internal',
      error,
    );
  });

  it('不传 translate 时提示中文文案', async () => {
    const makeErrorMessage = vi.fn();
    const interceptor = errorMessageResponseInterceptor(makeErrorMessage);
    const error = statusAxiosError(500);

    await expect(interceptor.rejected?.(error)).rejects.toBe(error);
    expect(makeErrorMessage).toHaveBeenCalledWith('服务器内部错误', error);
  });
});

describe('errorMessageResponseInterceptor 重试静默', () => {
  /** 给 axios 错误的请求配置补上重试静默标记，模拟请求拦截器的写入。 */
  function silentStatusAxiosError(status: number): AxiosError {
    const error = statusAxiosError(status);
    if (error.config) Object.assign(error.config, { silentError: true });
    return error;
  }

  it('带 silentError 的错误不弹提示，但仍透传 reject', async () => {
    const makeErrorMessage = vi.fn();
    const interceptor = errorMessageResponseInterceptor(makeErrorMessage);
    const error = silentStatusAxiosError(500);

    await expect(interceptor.rejected?.(error)).rejects.toBe(error);
    expect(makeErrorMessage).not.toHaveBeenCalled();
  });

  it('不带 silentError 的错误仍弹提示', async () => {
    const makeErrorMessage = vi.fn();
    const interceptor = errorMessageResponseInterceptor(makeErrorMessage);
    const error = statusAxiosError(500);

    await expect(interceptor.rejected?.(error)).rejects.toBe(error);
    expect(makeErrorMessage).toHaveBeenCalledTimes(1);
  });

  it('业务错误同样按 response.config 的 silentError 静默', async () => {
    const makeErrorMessage = vi.fn();
    const interceptor = errorMessageResponseInterceptor(makeErrorMessage);
    const error = new BusinessRequestError(
      {
        config: Object.assign(
          { headers: new AxiosHeaders() } as InternalAxiosRequestConfig,
          { silentError: true },
        ),
        data: { message: '业务失败' },
        headers: {},
        status: 200,
        statusText: 'OK',
      } as RequestResponse,
      51,
    );

    await expect(interceptor.rejected?.(error)).rejects.toBe(error);
    expect(makeErrorMessage).not.toHaveBeenCalled();
  });
});

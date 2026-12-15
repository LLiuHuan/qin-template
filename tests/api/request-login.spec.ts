import type { AxiosError } from 'axios';
import type { RequestResponse } from '@/utils/request';

import { describe, expect, it, vi } from 'vitest';

import AuthAPI, { AuthRequestError } from '@/api/core/auth';
import { $t } from '@/locales';

// 登录相关接口的客户端替身：baseRequestClient 不挂全局错误 toast，
// requestClient 挂了。这里直接观察登录走的是哪一个。
const mocks = vi.hoisted(() => ({
  basePost: vi.fn(),
  requestPost: vi.fn(),
}));

vi.mock('@/api/request', () => ({
  baseRequestClient: { get: vi.fn(), post: mocks.basePost },
  requestClient: { get: vi.fn(), post: mocks.requestPost },
}));

function okResponse(data: unknown): RequestResponse {
  return {
    config: {} as RequestResponse['config'],
    data,
    headers: {},
    status: 200,
    statusText: 'OK',
  };
}

/** 构造 axios 错误：`isAxiosError` 是 axios.isAxiosError 的判定依据。 */
function axiosError(overrides: Partial<AxiosError>): AxiosError {
  return {
    isAxiosError: true,
    message: 'request failed',
    name: 'AxiosError',
    ...overrides,
  } as AxiosError;
}

describe('loginApi 的客户端选择', () => {
  it('走 baseRequestClient，不再经过会弹全局 toast 的 requestClient', async () => {
    mocks.basePost.mockResolvedValue(okResponse({ accessToken: 'token-1' }));

    await expect(
      AuthAPI.loginApi({
        account: 'admin',
        password: 'secret',
        remember: false,
      }),
    ).resolves.toEqual({ accessToken: 'token-1' });

    expect(mocks.basePost).toHaveBeenCalledWith('/auth/login', {
      password: 'secret',
      username: 'admin',
    });
    // requestClient 挂了全局错误 toast；登录失败交给页面内联展示，因此不能被调用。
    expect(mocks.requestPost).not.toHaveBeenCalled();
  });
});

describe('loginApi 的 axios 错误包装', () => {
  it('超时错误包装为 timeout', async () => {
    mocks.basePost.mockRejectedValue(axiosError({ code: 'ECONNABORTED' }));

    await expect(
      AuthAPI.loginApi({ account: 'admin', password: 'x', remember: false }),
    ).rejects.toMatchObject({ code: 'timeout', name: 'AuthRequestError' });
  });

  it('无响应包装为 network', async () => {
    mocks.basePost.mockRejectedValue(axiosError({ code: 'ERR_NETWORK' }));

    const error = await AuthAPI.loginApi({
      account: 'admin',
      password: 'x',
      remember: false,
    }).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(AuthRequestError);
    expect(error).toMatchObject({ code: 'network' });
  });

  it('http 错误包装为 requestFailed 并保留状态码', async () => {
    mocks.basePost.mockRejectedValue(
      axiosError({ response: { status: 500 } as AxiosError['response'] }),
    );

    await expect(
      AuthAPI.loginApi({ account: 'admin', password: 'x', remember: false }),
    ).rejects.toMatchObject({ code: 'requestFailed', status: 500 });
  });
});

describe('loginApi 的业务失败识别', () => {
  it('http 200 + 业务码失败时用服务端文案抛错，而不是笼统的 invalidResponse', async () => {
    mocks.basePost.mockResolvedValue(
      okResponse({ code: 51, message: ' 账号或密码错误 ' }),
    );

    const error = await AuthAPI.loginApi({
      account: 'admin',
      password: 'wrong',
      remember: false,
    }).catch((reason: unknown) => reason);

    // 登录页 resolveAuthError 对普通 Error 走 message 分支，内联展示服务端文案；
    // 之前这里只能拿到 invalidResponse（提示“响应异常”），服务端原因被吞掉。
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(AuthRequestError);
    expect((error as Error).message).toBe('账号或密码错误');
  });

  it('业务码失败且响应体没有可读文案时抛出兜底错误，而不是静默成功', async () => {
    mocks.basePost.mockResolvedValue(okResponse({ code: 51 }));

    const error = await AuthAPI.loginApi({
      account: 'admin',
      password: 'x',
      remember: false,
    }).catch((reason: unknown) => reason);

    // 之前的实现无 message 时直接 return，HTTP 200 + 业务码失败会被当成成功；
    // 现在抛出普通 Error，由页面用 request.error.unknown 兜底文案提示。
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(AuthRequestError);
    expect((error as Error).message).toBe($t('request.error.unknown'));
  });

  it('code 为 0 的成功响应照常解析 token', async () => {
    mocks.basePost.mockResolvedValue(
      okResponse({ code: 0, data: { accessToken: 'token-2' } }),
    );

    await expect(
      AuthAPI.loginApi({ account: 'admin', password: 'x', remember: false }),
    ).resolves.toEqual({ accessToken: 'token-2' });
  });
});

describe('注册/找回密码的业务失败识别', () => {
  it('注册接口 http 200 + 业务码失败时抛错，避免页面误报注册成功', async () => {
    mocks.basePost.mockResolvedValue(
      okResponse({ code: 52, message: '账号已存在' }),
    );

    await expect(
      AuthAPI.registerAccount({ account: 'admin', password: 'secret' }),
    ).rejects.toThrow('账号已存在');
  });

  it('注册接口业务码失败但响应体没有可读文案时同样抛错', async () => {
    mocks.basePost.mockResolvedValue(okResponse({ code: 51 }));

    await expect(
      AuthAPI.registerAccount({ account: 'admin', password: 'secret' }),
    ).rejects.toThrow($t('request.error.unknown'));
  });

  it('找回密码接口业务码失败时优先使用 error 字段文案抛错', async () => {
    mocks.basePost.mockResolvedValue(
      okResponse({ code: 77, error: ' 账号不存在 ' }),
    );

    await expect(AuthAPI.requestPasswordReset('admin')).rejects.toThrow(
      '账号不存在',
    );
  });

  it('找回密码接口成功响应（code 0）不抛错', async () => {
    mocks.basePost.mockResolvedValue(okResponse({ code: 0, data: null }));

    await expect(
      AuthAPI.requestPasswordReset('admin'),
    ).resolves.toBeUndefined();
  });
});

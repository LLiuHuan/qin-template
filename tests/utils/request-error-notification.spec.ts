import type { AxiosError, RequestResponse } from '@/utils/request/axios';

import { CanceledError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BusinessRequestError } from '@/utils/request/axios';
import { createErrorNotifier } from '@/utils/request/error-notification';

/** 构造 axios 错误：`isAxiosError` 是 axios.isAxiosError 的判定依据。 */
function httpError(status: number): AxiosError {
  return {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    name: 'AxiosError',
    response: { status },
  } as AxiosError;
}

/** 构造 GoFrame 业务错误：后端用 HTTP 200 + 业务码表达鉴权失败。 */
function businessError(code: number, message: string): BusinessRequestError {
  return new BusinessRequestError(
    {
      config: {},
      data: { message },
      headers: {},
      status: 200,
      statusText: 'OK',
    } as RequestResponse,
    code,
  );
}

/** 注入假 notify，返回可断言的提示记录。 */
function createNotifier(throttleMs?: number) {
  const notify = vi.fn<(message: string) => void>();
  const notifyError = createErrorNotifier({ notify, throttleMs });
  return { notify, notifyError };
}

describe('createErrorNotifier', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('普通错误提示一次并透传归一化文案', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('请求失败（500）', httpError(500));

    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('请求失败（500）');
  });

  it('错误对象是普通 Error 时也能提示', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('请求失败', new Error('boom'));

    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('请求失败');
  });

  it('同一文案在 1500ms 内只提示一次', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('网络连接异常', httpError(500));
    vi.advanceTimersByTime(1499);
    notifyError('网络连接异常', httpError(502));

    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('不同文案互不影响，窗口内各自提示', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('网络连接异常');
    notifyError('服务器内部错误');

    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('超过 1500ms 窗口后同一文案可再次提示', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('网络连接异常');
    vi.advanceTimersByTime(1500);
    notifyError('网络连接异常');

    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('支持自定义节流窗口', () => {
    const { notify, notifyError } = createNotifier(300);

    notifyError('网络连接异常');
    vi.advanceTimersByTime(299);
    notifyError('网络连接异常');
    expect(notify).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    notifyError('网络连接异常');
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('取消请求静默', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('网络连接异常', new CanceledError('canceled'));

    expect(notify).not.toHaveBeenCalled();
  });

  it('401 静默，由登录过期流程提示', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('登录状态已失效', httpError(401));

    expect(notify).not.toHaveBeenCalled();
  });

  it('业务码 61（GoFrame 登录失效）同样静默', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('登录状态已失效', businessError(61, '登录状态已失效'));

    expect(notify).not.toHaveBeenCalled();
  });

  it('刷新令牌失败后抛出的错误带 401 标记，同样静默', () => {
    const { notify, notifyError } = createNotifier();
    // 刷新失败时 authenticateResponseInterceptor 会给错误补 status=401；
    // 此时登录过期弹窗/跳转已经提示过，不能再叠一条 toast。
    const refreshError = Object.assign(new Error('refresh failed'), {
      status: 401,
    });

    notifyError('请求失败', refreshError);

    expect(notify).not.toHaveBeenCalled();
  });

  it('401 静默不占用节流窗口，随后的正常错误仍会提示', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('登录状态已失效', httpError(401));
    notifyError('服务器内部错误', httpError(500));

    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith('服务器内部错误');
  });

  it('空文案与纯空白文案不提示', () => {
    const { notify, notifyError } = createNotifier();

    notifyError('');
    notifyError('   ');

    expect(notify).not.toHaveBeenCalled();
  });
});

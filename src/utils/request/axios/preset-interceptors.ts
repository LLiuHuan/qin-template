import type { InternalAxiosRequestConfig } from 'axios';
import type { RequestClient } from './request-client';
import type {
  MakeErrorMessageFn,
  RequestResponse,
  ResponseInterceptorConfig,
  ResponseReturnMode,
} from './types';

import axios from 'axios';

interface DefaultResponseInterceptorOptions {
  codeField?: string;
  dataField?: ((response: unknown) => unknown) | string;
  successCode?: ((code: unknown) => boolean) | number | string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

class BusinessRequestError extends Error {
  public readonly code: unknown;
  public readonly response: RequestResponse;

  constructor(
    response: RequestResponse,
    code: unknown,
    fallbackMessage?: string,
  ) {
    const data = response.data;
    const message =
      isRecord(data) && typeof data.message === 'string'
        ? data.message.trim()
        : '';
    super(message || fallbackMessage || 'Business request failed');
    this.name = 'BusinessRequestError';
    this.code = code;
    this.response = response;
  }
}

/**
 * GoFrame 业务码：CodeNotAuthorized（61）表示登录身份失效。
 * 后端中间件用 HTTP 200 + 业务码返回鉴权失败，因此不能只看 HTTP 状态。
 */
const BUSINESS_CODE_NOT_AUTHORIZED = 61;

/** GoFrame 业务码：CodeSecurityReason（62）表示已登录但缺少权限。 */
const BUSINESS_CODE_SECURITY_REASON = 62;

/** 判断错误是否表示登录身份失效：HTTP 401 或后端业务码 61。 */
export function isUnauthorizedError(error: unknown): boolean {
  if (error instanceof BusinessRequestError) {
    return Number(error.code) === BUSINESS_CODE_NOT_AUTHORIZED;
  }
  return axios.isAxiosError(error) && error.response?.status === 401;
}

/** 判断错误是否表示已登录但缺少权限：HTTP 403 或后端业务码 62。 */
export function isForbiddenError(error: unknown): boolean {
  if (error instanceof BusinessRequestError) {
    return Number(error.code) === BUSINESS_CODE_SECURITY_REASON;
  }
  return axios.isAxiosError(error) && error.response?.status === 403;
}

/**
 * 取出可重放的原请求配置。
 *
 * 业务错误不经过 axios 的 reject 分支，原始配置挂在 `response.config` 上；
 * 只有拿到它才能在刷新令牌后重放原请求。
 */
function requestConfigOf(
  error: unknown,
): (InternalAxiosRequestConfig & { __isRetryRequest?: boolean }) | undefined {
  if (error instanceof BusinessRequestError) {
    return error.response.config as
      | (InternalAxiosRequestConfig & { __isRetryRequest?: boolean })
      | undefined;
  }
  if (axios.isAxiosError(error)) {
    return error.config as
      | (InternalAxiosRequestConfig & { __isRetryRequest?: boolean })
      | undefined;
  }
  return undefined;
}

export function defaultResponseInterceptor({
  codeField = 'code',
  dataField = 'data',
  successCode = 0,
}: DefaultResponseInterceptorOptions = {}): ResponseInterceptorConfig {
  return {
    fulfilled(response) {
      const { config, data, status } = response;
      if (config.responseReturn === 'raw') return response;
      // Axios 默认只会把 2xx 交给 fulfilled，但 validateStatus 可被业务覆盖，
      // 因此仍需在解包前防止 3xx/4xx 响应被当作正常数据返回。
      if (status < 200 || status >= 300) {
        throw new BusinessRequestError(
          response,
          undefined,
          `HTTP request failed (${status})`,
        );
      }
      if (config.responseReturn === 'body') return data;
      if (!isRecord(data)) {
        throw new BusinessRequestError(
          response,
          undefined,
          'Invalid business response',
        );
      }

      const successful =
        typeof successCode === 'function'
          ? successCode(data[codeField])
          : data[codeField] === successCode;
      if (!successful) {
        throw new BusinessRequestError(response, data[codeField]);
      }
      return typeof dataField === 'function'
        ? dataField(data)
        : data[dataField];
    },
  };
}

interface AuthenticateInterceptorOptions {
  client: RequestClient<ResponseReturnMode>;
  doReAuthenticate: () => Promise<void>;
  doRefreshToken: () => Promise<string>;
  /** 可传 getter，让运行时偏好修改无需重建请求客户端即可生效。 */
  enableRefreshToken: boolean | (() => boolean);
  formatToken: (token: string) => null | string;
}

export function authenticateResponseInterceptor({
  client,
  doReAuthenticate,
  doRefreshToken,
  enableRefreshToken,
  formatToken,
}: AuthenticateInterceptorOptions): ResponseInterceptorConfig {
  let refreshPromise: Promise<string> | undefined;
  let reauthenticatePromise: Promise<void> | undefined;

  const reauthenticateOnce = () => {
    reauthenticatePromise ??= doReAuthenticate().finally(() => {
      reauthenticatePromise = undefined;
    });
    return reauthenticatePromise;
  };

  return {
    async rejected(error: unknown) {
      // HTTP 401 和后端业务码 61 都表示登录身份失效；后者是 GoFrame 中间件的实际返回形式。
      // HTTP 401 and backend business code 61 both mean the session expired; the latter is what the GoFrame middleware actually returns.
      const config = requestConfigOf(error);
      if (!isUnauthorizedError(error) || !config) throw error;

      const refreshEnabled =
        typeof enableRefreshToken === 'function'
          ? enableRefreshToken()
          : enableRefreshToken;
      if (!refreshEnabled || config.__isRetryRequest) {
        await reauthenticateOnce();
        throw error;
      }
      config.__isRetryRequest = true;

      try {
        refreshPromise ??= doRefreshToken().finally(() => {
          refreshPromise = undefined;
        });
        const token = await refreshPromise;
        config.headers.Authorization = formatToken(token);
        return client.retry({ ...config, url: config.url ?? '' });
      } catch (refreshError) {
        await reauthenticateOnce();
        throw refreshError;
      }
    },
  };
}

const statusMessages: Record<number, string> = {
  400: '请求参数错误',
  401: '登录状态已失效',
  403: '没有访问权限',
  404: '请求的资源不存在',
  408: '请求超时',
  429: '请求过于频繁',
  500: '服务器内部错误',
  502: '网关错误',
  503: '服务暂时不可用',
  504: '网关响应超时',
};

export function getHttpErrorMessage(error: unknown): string {
  const response =
    isRecord(error) && isRecord(error.response) ? error.response : undefined;
  const responseData =
    response && 'data' in response ? response.data : undefined;
  if (isRecord(responseData)) {
    const serverMessage = [responseData.message, responseData.error].find(
      (value): value is string =>
        typeof value === 'string' && value.trim().length > 0,
    );
    if (serverMessage) return serverMessage.trim().slice(0, 200);
  }
  if (error instanceof BusinessRequestError) return error.message;

  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return '请求超时';
    }
    if (!error.response) return '网络连接异常';
    return (
      statusMessages[error.response.status] ??
      `请求失败（${error.response.status}）`
    );
  }
  return '请求失败';
}

export function errorMessageResponseInterceptor(
  makeErrorMessage?: MakeErrorMessageFn,
): ResponseInterceptorConfig {
  return {
    rejected(error: unknown) {
      if (!axios.isCancel(error)) {
        makeErrorMessage?.(getHttpErrorMessage(error), error);
      }
      return Promise.reject(error);
    },
  };
}

export type {
  AuthenticateInterceptorOptions,
  DefaultResponseInterceptorOptions,
};
export { BusinessRequestError };

import type { InternalAxiosRequestConfig } from 'axios';
import type { SilentRetryRequestConfig } from '../retry';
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
  if (axios.isAxiosError(error)) return error.response?.status === 401;
  // 刷新令牌失败后抛出的错误不是 axios 错误，但语义上仍表示登录失效：
  // 抛出处会用 markSessionExpired 补上 status，这里一并识别，
  // 否则统一错误提示会在「登录已过期」弹窗之外再弹一条重复提示。
  return isRecord(error) && error.status === 401;
}

/** 判断错误是否表示已登录但缺少权限：HTTP 403 或后端业务码 62。 */
export function isForbiddenError(error: unknown): boolean {
  if (error instanceof BusinessRequestError) {
    return Number(error.code) === BUSINESS_CODE_SECURITY_REASON;
  }
  return axios.isAxiosError(error) && error.response?.status === 403;
}

/**
 * 响应拦截器需要读取的内部扩展字段。
 *
 * `__isRetryRequest` 标记刷新令牌后的重放；`silentError` 标记重试中的非最后一次
 * 尝试（由 `retryTransientRequest` 经请求拦截器写入），此类错误不弹统一提示。
 */
type InterceptorRequestConfig = InternalAxiosRequestConfig &
  SilentRetryRequestConfig & {
    __isRetryRequest?: boolean;
    /** 业务显式声明：该请求的错误由页面就地展示，不再弹全局提示。 */
    muteErrorToast?: boolean;
  };

/**
 * 取出可重放的原请求配置。
 *
 * 业务错误不经过 axios 的 reject 分支，原始配置挂在 `response.config` 上；
 * 只有拿到它才能在刷新令牌后重放原请求。
 */
function requestConfigOf(error: unknown): InterceptorRequestConfig | undefined {
  if (error instanceof BusinessRequestError) {
    return error.response.config as InterceptorRequestConfig | undefined;
  }
  if (axios.isAxiosError(error)) {
    return error.config as InterceptorRequestConfig | undefined;
  }
  return undefined;
}

/**
 * 判断业务码是否代表成功。
 *
 * GoFrame 等后端可能把 `code` 序列化成字符串 `'0'`；认证接口
 * （`assertBusinessSuccess`）已按宽松规则接受，全局拦截器必须保持一致，
 * 否则同一个后端下「认证接口成功、普通接口全部报错」。
 */
function isSuccessCode(value: unknown, successCode: number | string): boolean {
  if (value === successCode) return true;
  if (typeof value === 'string' && value.trim() !== '') {
    return value.trim() === String(successCode).trim();
  }
  return false;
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
          : isSuccessCode(data[codeField], successCode);
      if (!successful) {
        throw new BusinessRequestError(response, data[codeField]);
      }
      return typeof dataField === 'function'
        ? dataField(data)
        : data[dataField];
    },
  };
}

/**
 * 给刷新令牌失败抛出的错误补上「登录失效」语义。
 *
 * 刷新失败时原始 401 被 `refreshError` 替换掉，调用方（重放逻辑、统一错误提示）
 * 只能看到 `AuthRequestError` 这类普通 Error，认不出这是登录失效，
 * 于是过期弹窗和错误 toast 会同时出现。这里用非枚举属性补 status，
 * 不污染枚举/序列化结果（日志、toEqual 等）。
 */
function markSessionExpired(error: unknown): void {
  if (!isRecord(error) || error.status !== undefined) return;
  // 冻结/密封的对象补不了属性，直接放弃：只影响静默优化，不能让它盖掉原始错误。
  if (!Object.isExtensible(error)) return;
  Object.defineProperty(error, 'status', {
    configurable: true,
    enumerable: false,
    value: 401,
    writable: true,
  });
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
        await reauthenticateOnce().catch(() => undefined);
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
        // 重新认证（清会话 + 跳登录）自身抛错时不能覆盖 refreshError：
        // 否则抛出去的是导航/清理错误，既丢了登录失效语义，又会让统一提示
        // 在过期跳转之外再弹一条无关的错误 toast。
        await reauthenticateOnce().catch(() => undefined);
        // 原始 401 在上面已被 refreshError 替换，补回登录失效语义再抛出。
        markSessionExpired(refreshError);
        throw refreshError;
      }
    },
  };
}

/**
 * 错误文案翻译函数：语言包 key + 插值参数（如 `withStatus` 的 `{ status }`）。
 * 由上层注入，请求工具层不直接依赖 Vue / i18n 实例。
 */
export type ErrorTranslate = (
  key: string,
  params?: Record<string, unknown>,
) => string;

/**
 * HTTP 状态码 → 语言包 `request.error` 分组的 key。
 * 状态码语义固定，映射集中在此，便于和语言包逐项对照。
 */
const STATUS_MESSAGE_KEYS: Record<number, string> = {
  400: 'request.error.badRequest',
  401: 'request.error.sessionExpired',
  403: 'request.error.forbidden',
  404: 'request.error.notFound',
  408: 'request.error.requestTimeout',
  429: 'request.error.tooManyRequests',
  500: 'request.error.internal',
  502: 'request.error.badGateway',
  503: 'request.error.serviceUnavailable',
  504: 'request.error.gatewayTimeout',
};

/** 非状态码类错误使用的语言包 key。 */
const ERROR_MESSAGE_KEYS = {
  network: 'request.error.network',
  requestTimeout: 'request.error.requestTimeout',
  unknown: 'request.error.unknown',
  withStatus: 'request.error.withStatus',
} as const;

/**
 * 中文回退文案：未注入 translate 时使用（单测 / 非 Vue 环境）。
 * key 与语言包保持一致，避免两套命名走散；`{ status }` 由 resolveErrorMessage 插值。
 */
const FALLBACK_ERROR_MESSAGES: Record<string, string> = {
  'request.error.badRequest': '请求参数错误',
  'request.error.sessionExpired': '登录状态已失效',
  'request.error.forbidden': '没有访问权限',
  'request.error.notFound': '请求的资源不存在',
  'request.error.requestTimeout': '请求超时',
  'request.error.tooManyRequests': '请求过于频繁',
  'request.error.internal': '服务器内部错误',
  'request.error.badGateway': '网关错误',
  'request.error.serviceUnavailable': '服务暂时不可用',
  'request.error.gatewayTimeout': '网关响应超时',
  'request.error.network': '网络连接异常',
  'request.error.unknown': '请求失败',
  'request.error.withStatus': '请求失败（{status}）',
};

/** 有 translate 时交给语言包；否则用内置中文模板并手动插值。 */
function resolveErrorMessage(
  key: string,
  translate?: ErrorTranslate,
  params?: Record<string, unknown>,
): string {
  if (translate) return params ? translate(key, params) : translate(key);
  const template =
    FALLBACK_ERROR_MESSAGES[key] ??
    FALLBACK_ERROR_MESSAGES[ERROR_MESSAGE_KEYS.unknown] ??
    '';
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

export function getHttpErrorMessage(
  error: unknown,
  translate?: ErrorTranslate,
): string {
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
  if (error instanceof BusinessRequestError) {
    // 走到这里说明响应体里没有可展示的 message，`error.message` 是内部兜底英文
    //（'Business request failed' / 'Invalid business response' / 'HTTP request failed (500)'），
    // 直接 toast 给用户就是一条中英混杂的乱码文案，改为按状态码走语言包。
    const { status } = error.response;
    if (status < 200 || status >= 300) {
      const statusKey = STATUS_MESSAGE_KEYS[status];
      return statusKey
        ? resolveErrorMessage(statusKey, translate)
        : resolveErrorMessage(ERROR_MESSAGE_KEYS.withStatus, translate, {
            status,
          });
    }
    return resolveErrorMessage(ERROR_MESSAGE_KEYS.unknown, translate);
  }

  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return resolveErrorMessage(ERROR_MESSAGE_KEYS.requestTimeout, translate);
    }
    if (!error.response) {
      return resolveErrorMessage(ERROR_MESSAGE_KEYS.network, translate);
    }
    const { status } = error.response;
    const statusKey = STATUS_MESSAGE_KEYS[status];
    return statusKey
      ? resolveErrorMessage(statusKey, translate)
      : resolveErrorMessage(ERROR_MESSAGE_KEYS.withStatus, translate, {
          status,
        });
  }
  return resolveErrorMessage(ERROR_MESSAGE_KEYS.unknown, translate);
}

export function errorMessageResponseInterceptor(
  makeErrorMessage?: MakeErrorMessageFn,
  translate?: ErrorTranslate,
): ResponseInterceptorConfig {
  return {
    rejected(error: unknown) {
      // 重试中的非最后一次尝试带 silentError：马上还会重试成功，先不打扰用户；
      // 业务声明 muteErrorToast 时页面已就地展示错误，避免 toast + 红条双提醒。
      // 取消请求、登录失效（在 notifyRequestError 里静默）等既有逻辑保持不变。
      const config = requestConfigOf(error);
      if (
        !axios.isCancel(error) &&
        !config?.silentError &&
        !config?.muteErrorToast
      ) {
        makeErrorMessage?.(getHttpErrorMessage(error, translate), error);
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

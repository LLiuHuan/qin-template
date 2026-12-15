import { baseRequestClient, requestClient } from '@/api/request';
import { $t } from '@/locales';
import { axios } from '@/utils/request';

const AUTH_BASE_URL = '/auth';

interface LoginResult {
  accessToken: string;
}

interface LoginCredentials {
  account: string;
  password: string;
  /** 仅决定前端把 token 写入 localStorage 还是 sessionStorage。 */
  remember: boolean;
  /** 服务端启用验证码时必填，值与取图接口返回的挑战一一对应。 */
  captcha?: LoginCaptchaChallenge;
}

interface LoginCaptchaChallenge {
  cid: string;
  code: string;
}

interface LoginCaptchaResult {
  base64?: string;
  cid?: string;
  enabled: boolean;
}

interface RegisterCredentials {
  account: string;
  password: string;
}

export type AuthErrorCode =
  | 'invalidResponse'
  | 'network'
  | 'requestFailed'
  | 'timeout';

/** 认证响应结构错误使用稳定错误码，页面可据此显示当前语言的提示。 */
export class AuthRequestError extends Error {
  public readonly code: AuthErrorCode;
  public readonly status?: number;

  constructor(code: AuthErrorCode, status?: number, options?: ErrorOptions) {
    super(code, options);
    this.name = 'AuthRequestError';
    this.code = code;
    this.status = status;
  }
}

function parseLoginResult(value: unknown): LoginResult {
  const accessToken = readToken(value);
  if (!accessToken) throw new AuthRequestError('invalidResponse');
  return { accessToken };
}

/** 权限接口属于认证边界，拒绝非数组响应并清理空值、重复值。 */
function parseAccessCodes(value: unknown): string[] {
  if (!Array.isArray(value)) throw new AuthRequestError('invalidResponse');
  return [
    ...new Set(
      value.flatMap((code) =>
        typeof code === 'string' && code.trim() ? [code.trim()] : [],
      ),
    ),
  ];
}

/** 兼容常见 token 字段和业务 data 包装，不引入表单级 Schema 校验。 */
function readToken(value: unknown, depth = 0): string | undefined {
  if (depth > 2) return undefined;
  if (typeof value === 'string') return value.trim() || undefined;
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  for (const key of ['accessToken', 'token'] as const) {
    const token = record[key];
    if (typeof token === 'string' && token.trim()) return token.trim();
  }
  return readToken(record.data, depth + 1);
}

function readText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

/**
 * 认证接口走 `baseRequestClient`（不挂全局 toast，也不经过 defaultResponseInterceptor），
 * 因此拿不到 GoFrame `code !== 0` 的业务失败判定：HTTP 200 + `{ code: 51, message }`
 * 会被当成成功。这里补一次判定，并用服务端文案抛错，
 * 让登录页/注册页的内联错误条显示「账号或密码错误」这类具体原因，
 * 而不是笼统的「响应异常」。
 *
 * 服务端没有可读文案时同样必须抛错：否则注册/找回密码在 HTTP 200 + `{ code: 51 }`
 * 时会被当成成功，页面直接提示「注册成功」并跳转登录。
 */
function assertBusinessSuccess(payload: unknown): void {
  if (typeof payload !== 'object' || payload === null) return;
  const record = payload as Record<string, unknown>;
  const { code } = record;
  if (code === 0 || code === '0' || code === undefined || code === null) return;
  const message =
    readText(record.message) ??
    readText(record.error) ??
    $t('request.error.unknown');
  throw new Error(message);
}

/** 将 Axios 传输错误转换为认证页面可国际化的稳定错误码。 */
async function runAuthRequest<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (error instanceof AuthRequestError) throw error;
    if (!axios.isAxiosError(error)) throw error;
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      throw new AuthRequestError('timeout', undefined, { cause: error });
    }
    if (!error.response) {
      throw new AuthRequestError('network', undefined, { cause: error });
    }
    throw new AuthRequestError('requestFailed', error.response.status, {
      cause: error,
    });
  }
}

const AuthAPI = {
  /**
   * 登录成功后只返回 token，用户资料和权限码由对应接口并行获取。
   *
   * 登录失败由页面就地展示内联错误（`AuthRequestError` → `resolveAuthError`），
   * 因此走不挂全局 toast 的 `baseRequestClient`，避免「全局提示 + 表单红条」双提示。
   */
  async loginApi(credentials: LoginCredentials): Promise<LoginResult> {
    const response = await runAuthRequest(() =>
      baseRequestClient.post<unknown>(`${AUTH_BASE_URL}/login`, {
        password: credentials.password,
        username: credentials.account,
        ...(credentials.captcha
          ? {
              cid: credentials.captcha.cid,
              code: credentials.captcha.code,
            }
          : {}),
      }),
    );
    assertBusinessSuccess(response.data);
    return parseLoginResult(response.data);
  },

  /**
   * 验证码开关由服务端决定；关闭时不返回挑战，登录页据此隐藏输入项。
   * 挑战为一次性凭据，校验失败后必须重新获取。
   * The server decides the captcha switch; a disabled switch returns no challenge and the login page hides the input.
   * A challenge is single-use, so a failed sign-in must fetch a new one.
   */
  async getCaptchaApi(): Promise<LoginCaptchaResult> {
    const result = await runAuthRequest(() =>
      // 验证码获取失败由登录页内联展示（`captchaError`），关闭全局 toast。
      requestClient.get<unknown>(`${AUTH_BASE_URL}/captcha`, {
        muteErrorToast: true,
      }),
    );
    if (typeof result !== 'object' || result === null) {
      throw new AuthRequestError('invalidResponse');
    }
    const record = result as Record<string, unknown>;
    const enabled = record.enabled === true;
    const cid = readText(record.cid);
    const base64 = readText(record.base64);
    if (enabled && (!cid || !base64)) {
      throw new AuthRequestError('invalidResponse');
    }
    return { base64, cid, enabled };
  },

  /**
   * 刷新接口使用未注入 Bearer token 的基础客户端，防止失效 token 干扰刷新。
   * Cookie 型 refresh token 通过 withCredentials 发送。
   */
  async refreshTokenApi(): Promise<string> {
    const response = await runAuthRequest(() =>
      baseRequestClient.post<unknown>(`${AUTH_BASE_URL}/refresh`, undefined, {
        withCredentials: true,
      }),
    );
    const token = readToken(response.data);
    if (!token) throw new AuthRequestError('invalidResponse');
    return token;
  },

  /**
   * 退出接口可能返回空响应，因此不经过业务 data 解包。
   * 调用方在清理本地会话前捕获的 token 需要显式传入，否则服务端会话无法撤销。
   * The logout endpoint may return an empty response and is therefore not unwrapped.
   * The token captured before local session cleanup must be passed explicitly, otherwise the server-side session cannot be revoked.
   */
  async logoutApi(token?: string): Promise<void> {
    await baseRequestClient.post(`${AUTH_BASE_URL}/logout`, undefined, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      withCredentials: true,
    });
  },

  async getAccessCodesApi(): Promise<string[]> {
    const result = await requestClient.get<unknown>(`${AUTH_BASE_URL}/codes`);
    return parseAccessCodes(result);
  },

  async requestPasswordReset(account: string): Promise<void> {
    const response = await runAuthRequest(() =>
      baseRequestClient.post<unknown>(`${AUTH_BASE_URL}/password-reset`, {
        account,
      }),
    );
    assertBusinessSuccess(response.data);
  },

  async registerAccount(credentials: RegisterCredentials): Promise<void> {
    const response = await runAuthRequest(() =>
      baseRequestClient.post<unknown>(`${AUTH_BASE_URL}/register`, credentials),
    );
    // 否则业务失败（HTTP 200 + code !== 0）会被当成注册成功，页面直接提示「注册成功」。
    assertBusinessSuccess(response.data);
  },
};

// 解构对象方法会丢失接收者，这里用箭头函数保留 AuthAPI 的 this 绑定。
const registerAccount = (credentials: RegisterCredentials): Promise<void> =>
  AuthAPI.registerAccount(credentials);
const requestPasswordReset = (account: string): Promise<void> =>
  AuthAPI.requestPasswordReset(account);

export default AuthAPI;
export { registerAccount, requestPasswordReset };
export type {
  LoginCaptchaChallenge,
  LoginCaptchaResult,
  LoginCredentials,
  LoginResult,
  RegisterCredentials,
};

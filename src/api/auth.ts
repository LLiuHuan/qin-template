export interface LoginCredentials {
  account: string;
  password: string;
  remember: boolean;
}

/** 认证接口返回的最小用户摘要。 */
export interface AuthenticatedUser {
  id: string;
  name: string;
  avatar?: string;
  description?: string;
}

export interface LoginResult {
  token: string;
  user: AuthenticatedUser;
}

export type AuthErrorCode =
  | 'invalidResponse'
  | 'network'
  | 'requestFailed'
  | 'timeout';

/** 认证适配器只返回稳定错误码，具体展示文案由页面语言包决定。 */
export class AuthRequestError extends Error {
  constructor(
    public readonly code: AuthErrorCode,
    public readonly status?: number,
    options?: ErrorOptions,
  ) {
    super(code, options);
    this.name = 'AuthRequestError';
  }
}

interface ErrorResponse {
  message?: string;
}

async function readResponseBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  // 同时兼容 application/json 与 application/problem+json。
  if (!contentType.toLowerCase().includes('json')) return undefined;

  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function isErrorResponse(value: unknown): value is ErrorResponse {
  return typeof value === 'object' && value !== null && 'message' in value;
}

function isLoginResult(value: unknown): value is LoginResult {
  if (typeof value !== 'object' || value === null) return false;
  const result = value as Partial<LoginResult>;
  return (
    typeof result.token === 'string' &&
    Boolean(result.token.trim()) &&
    typeof result.user?.id === 'string' &&
    Boolean(result.user.id.trim()) &&
    typeof result.user.name === 'string' &&
    Boolean(result.user.name.trim())
  );
}

/**
 * 默认认证适配器。
 *
 * 不同项目的响应结构通常不同，接入后端时只需替换本文件，页面和会话 Store
 * 无需感知请求库或接口字段。接口需返回 `{ token, user }`。
 */
export async function login(
  credentials: LoginCredentials,
): Promise<LoginResult> {
  let response: Response;
  try {
    response = await fetch(
      import.meta.env.VITE_AUTH_LOGIN_URL || '/api/auth/login',
      {
        // remember 仅控制前端令牌生命周期，不属于后端登录凭据。
        body: JSON.stringify({
          account: credentials.account,
          password: credentials.password,
        }),
        credentials:
          import.meta.env.VITE_WITH_CREDENTIALS === 'true'
            ? 'include'
            : 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
        signal: AbortSignal.timeout(15_000),
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new AuthRequestError('timeout', undefined, { cause: error });
    }
    throw new AuthRequestError('network', undefined, { cause: error });
  }

  const body = await readResponseBody(response);

  if (!response.ok) {
    const message =
      isErrorResponse(body) && typeof body.message === 'string'
        ? body.message.trim()
        : '';
    if (message) throw new Error(message.slice(0, 200));
    throw new AuthRequestError('requestFailed', response.status);
  }

  if (!isLoginResult(body)) {
    throw new AuthRequestError('invalidResponse');
  }
  return body;
}

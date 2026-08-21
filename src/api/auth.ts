import { z } from 'zod';

export interface LoginCredentials {
  account: string;
  password: string;
  remember: boolean;
}

/** 认证接口返回的最小用户摘要。 */
const authenticatedUserSchema = z.object({
  avatar: z.string().optional(),
  description: z.string().optional(),
  email: z.email().optional(),
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
});

const loginResultSchema = z.object({
  token: z.string().trim().min(1),
  user: authenticatedUserSchema,
});

type AuthenticatedUser = z.infer<typeof authenticatedUserSchema>;
type LoginResult = z.infer<typeof loginResultSchema>;

export type { AuthenticatedUser, LoginResult };

export interface RegisterCredentials {
  account: string;
  password: string;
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

const errorResponseSchema = z.object({ message: z.string().optional() });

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

function getErrorMessage(value: unknown): string {
  const parsed = errorResponseSchema.safeParse(value);
  return parsed.success ? (parsed.data.message?.trim() ?? '') : '';
}

/** 统一认证请求的超时、网络错误和后端错误处理。 */
async function postAuthRequest(url: string, payload: object): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      body: JSON.stringify(payload),
      credentials:
        import.meta.env.VITE_WITH_CREDENTIALS === 'true'
          ? 'include'
          : 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new AuthRequestError('timeout', undefined, { cause: error });
    }
    throw new AuthRequestError('network', undefined, { cause: error });
  }

  const body = await readResponseBody(response);
  if (!response.ok) {
    const message = getErrorMessage(body);
    if (message) throw new Error(message.slice(0, 200));
    throw new AuthRequestError('requestFailed', response.status);
  }
  return body;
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
  const body = await postAuthRequest(
    import.meta.env.VITE_AUTH_LOGIN_URL || '/api/auth/login',
    // remember 仅控制前端令牌生命周期，不属于后端登录凭据。
    { account: credentials.account, password: credentials.password },
  );

  const result = loginResultSchema.safeParse(body);
  if (!result.success) {
    throw new AuthRequestError('invalidResponse');
  }
  return result.data;
}

/** 请求发送密码重置说明；接口不返回账号是否存在，避免泄露用户信息。 */
export async function requestPasswordReset(account: string): Promise<void> {
  await postAuthRequest('/api/auth/password-reset', { account });
}

/** 创建账号。业务项目可在认证适配层扩充验证码、租户和邀请信息。 */
export async function registerAccount(
  credentials: RegisterCredentials,
): Promise<void> {
  await postAuthRequest('/api/auth/register', credentials);
}

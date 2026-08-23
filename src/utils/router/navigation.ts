const INTERNAL_ORIGIN = 'http://qin-admin.internal';

function isAuthPath(path: string): boolean {
  return path === '/auth' || path.startsWith('/auth/');
}

/**
 * 将未知值规范化为可交给 Vue Router 的站内地址。
 *
 * 固定基准域名只用于解析，不依赖浏览器环境；协议相对地址、外部协议、认证页
 * 和格式错误的地址都会被拒绝，防止登录 redirect 形成开放跳转或认证循环。
 */
function normalizeInternalRoute(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('/')) return undefined;

  try {
    const target = new URL(value, INTERNAL_ORIGIN);
    if (target.origin !== INTERNAL_ORIGIN || isAuthPath(target.pathname)) {
      return undefined;
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return undefined;
  }
}

/** 依次校验目标和回退地址；两者都无效时回到应用根路由。 */
function resolveInternalRoute(value: unknown, fallback: unknown = '/'): string {
  return (
    normalizeInternalRoute(value) ?? normalizeInternalRoute(fallback) ?? '/'
  );
}

export { isAuthPath, normalizeInternalRoute, resolveInternalRoute };

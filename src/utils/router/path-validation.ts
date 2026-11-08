/** 路由地址中的 `.` / `..` 会绕过直观的父子层级，应在注册前统一拒绝。 */
function hasUnsafeRoutePathSegments(value: string): boolean {
  return value
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

export { hasUnsafeRoutePathSegments };

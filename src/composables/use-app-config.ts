/**
 * 读取应用配置。
 *
 * 开发环境使用 Vite 的 import.meta.env；生产构建由 extra-app-config 插件
 * 生成的 _app.config-<version>-<hash>.js 注入 window._QIN_ADMIN_APP_CONF_。
 * 保留 import.meta.env 作为兜底，避免静态部署时配置脚本加载失败导致应用直接崩溃。
 */
export function useAppConfig(
  env: Record<string, unknown>,
  isProduction: boolean,
): ApplicationConfig {
  const runtimeConfig = isProduction
    ? globalThis.window?._QIN_ADMIN_APP_CONF_
    : undefined;
  const config = runtimeConfig ?? (env as QinAdminAppConfigRaw);
  const apiUrl = readString(
    config.VITE_GLOB_API_URL,
    readString(env.VITE_GLOB_API_URL, '/api'),
  );

  return {
    apiUrl,
  };
}

function readString(value: unknown, fallback: string): string {
  const normalized = typeof value === 'string' ? value.trim() : '';
  return normalized || fallback;
}

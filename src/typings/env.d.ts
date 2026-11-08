/** 构建时注入的应用版本号。 */
declare const __APP_VERSION__: string;
/** 当前产物的唯一构建标识，用于检测静态资源是否已更新。 */
declare const __APP_BUILD_ID__: string;

declare module 'nprogress';

interface ImportMetaEnv {
  readonly VITE_API_PROXY_URL?: string;
  readonly VITE_APP_TITLE?: string;
  readonly VITE_GLOB_API_URL?: string;
  readonly VITE_BASE_URL?: string;
  readonly VITE_BUILD_ID?: string;
  readonly VITE_DEVTOOLS?: 'false' | 'true';
  readonly VITE_ENABLE_EXAMPLE_ROUTES?: 'false' | 'true';
  readonly VITE_PORT?: string;
  readonly VITE_ROUTER_HISTORY?: 'hash' | 'history';
  readonly VITE_STORAGE_PREFIX?: string;
  readonly VITE_VERSION?: string;
  readonly VITE_WITH_CREDENTIALS?: 'false' | 'true';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface ApplicationConfig {
  /** API 基础地址；apiURL 保留 qin-admin 的命名兼容性。 */
  apiUrl: string;
}

interface QinAdminAppConfigRaw {
  VITE_GLOB_API_URL?: string;
}

interface Window {
  _QIN_ADMIN_APP_CONF_?: QinAdminAppConfigRaw;
}

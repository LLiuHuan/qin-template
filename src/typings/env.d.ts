/** 构建时注入的应用版本号。 */
declare const __APP_VERSION__: string;

declare module 'nprogress';

interface ImportMetaEnv {
  readonly VITE_API_PROXY_URL?: string;
  readonly VITE_AUTH_ENABLED?: 'false' | 'true';
  readonly VITE_AUTH_LOGIN_URL?: string;
  readonly VITE_BASE_URL?: string;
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

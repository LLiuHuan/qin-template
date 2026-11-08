import JSONBigInt from 'json-bigint';

import type {
  AxiosResponseHeaders,
  RawAxiosResponseHeaders,
  RequestClientOptions,
  ResponseReturnMode,
} from '@/utils/request';
import {
  authenticateResponseInterceptor,
  AxiosHeaders,
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
  RequestClient,
} from '@/utils/request';
import AuthAPI from '@/api/core/auth';
import { useAppConfig } from '@/composables/use-app-config';
import { useAccessStore } from '@/store/modules/access';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import { navigateToLogin } from '@/router/core/auth-navigation';

const { apiUrl } = useAppConfig(import.meta.env, import.meta.env.PROD);
const jsonParser = JSONBigInt({ storeAsString: true, strict: true });

/**
 * 保留超过 Number.MAX_SAFE_INTEGER 的 JSON 整数。
 *
 * JSONBigInt 会直接创建新的对象，无需再 cloneDeep；解析失败时回退到原始文本，
 * 由响应结构校验给出明确错误，而不是悄悄产生精度错误。
 */
function transformJsonResponse(
  data: unknown,
  headers: AxiosResponseHeaders | RawAxiosResponseHeaders | undefined,
): unknown {
  if (typeof data !== 'string') return data;
  const contentType =
    headers instanceof AxiosHeaders
      ? headers.getContentType()
      : Object.entries(headers ?? {}).find(
          ([key]) => key.toLowerCase() === 'content-type',
        )?.[1];
  if (
    !String(contentType ?? '')
      .toLowerCase()
      .includes('json')
  )
    return data;

  try {
    return jsonParser.parse(data) as unknown;
  } catch (error) {
    console.warn('Failed to parse JSON response:', error);
    return data;
  }
}

/** 创建带业务协议、认证恢复和全局请求头的 Axios 客户端。 */
function createRequestClient<Mode extends ResponseReturnMode = 'raw'>(
  baseURL: string,
  options?: RequestClientOptions<unknown, Mode>,
): RequestClient<Mode> {
  const client = new RequestClient<Mode>({
    ...options,
    baseURL,
    transformResponse: options?.transformResponse ?? transformJsonResponse,
  });

  client.addRequestInterceptor({
    fulfilled(config) {
      const { preferences } = useSettingStore();
      const token = useAccessStore().accessToken;
      config.headers.Authorization = token ? `Bearer ${token}` : null;
      config.headers['Accept-Language'] = preferences.app.locale;
      config.headers['X-Timezone'] = preferences.app.timezone;
      return config;
    },
  });

  client.addResponseInterceptor(
    defaultResponseInterceptor({
      codeField: 'code',
      dataField: 'data',
      successCode: 0,
    }),
  );

  client.addResponseInterceptor(
    authenticateResponseInterceptor({
      client,
      async doReAuthenticate() {
        const accessStore = useAccessStore();
        const { preferences } = useSettingStore();
        const showExpiredModal =
          preferences.app.loginExpiredMode === 'modal' &&
          accessStore.isAccessChecked;
        useSessionStore().clearSession();

        if (showExpiredModal) accessStore.setLoginExpired(true);
        else {
          // 页面模式直接结束当前工作区，避免下一次登录看到上一会话的页签。
          useTabbarStore().clearTabs();
          await navigateToLogin();
        }
      },
      async doRefreshToken() {
        // AuthAPI 仅在拦截器执行时调用，模块初始化阶段不会访问尚未创建的 client。
        const accessStore = useAccessStore();
        const sessionVersion = accessStore.sessionVersion;
        const token = await AuthAPI.refreshTokenApi();
        if (
          accessStore.sessionVersion !== sessionVersion ||
          !accessStore.accessToken
        ) {
          throw new Error('Session changed while refreshing access token');
        }
        accessStore.setAccessToken(token);
        return token;
      },
      enableRefreshToken: () =>
        useSettingStore().preferences.app.enableRefreshToken,
      formatToken: (token) => (token ? `Bearer ${token}` : null),
    }),
  );

  // UI 如何提示错误属于宿主业务；默认只保留统一的错误归一化和 reject 语义。
  client.addResponseInterceptor(errorMessageResponseInterceptor());
  return client;
}

export const requestClient = createRequestClient(apiUrl, {
  responseReturn: 'data',
  withCredentials: import.meta.env.VITE_WITH_CREDENTIALS === 'true',
});

/** 刷新、退出、文件等不遵循业务 data 协议的请求使用原始响应客户端。 */
export const baseRequestClient = new RequestClient({
  baseURL: apiUrl,
  transformResponse: transformJsonResponse,
  withCredentials: import.meta.env.VITE_WITH_CREDENTIALS === 'true',
});

export { createRequestClient };

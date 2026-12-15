import JSONBigInt from 'json-bigint';

import type {
  AxiosResponseHeaders,
  ErrorTranslate,
  RawAxiosResponseHeaders,
  RequestClientOptions,
  RequestResolvedConfig,
  ResponseReturnMode,
} from '@/utils/request';
import {
  applySilentRetryFlag,
  authenticateResponseInterceptor,
  AxiosHeaders,
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
  RequestClient,
} from '@/utils/request';
import { notifyRequestError } from '@/utils/request/error-notification';
import AuthAPI from '@/api/core/auth';
import { $t } from '@/locales';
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

/**
 * 请求错误文案的翻译适配器。
 *
 * 请求工具层只接收 `(key, params) => string`，不直接依赖 i18n 实例；
 * `withStatus` 这类带插值的 key 需要把参数透传给 `$t`。
 */
const translateRequestError: ErrorTranslate = (key, params) =>
  params ? $t(key, params) : $t(key);

/**
 * 写入语言、时区等公共请求头。
 *
 * 登录 / 刷新 / 退出走 `baseRequestClient`（不挂全局 toast），但这些请求同样需要
 * 服务端按用户语言返回提示文案（登录失败原因就来自响应体的 message），
 * 因此两个客户端共用这段逻辑；Authorization 只在主客户端设置——
 * 刷新与退出必须显式携带自己的 token，绝不能带上已失效的 access token。
 */
function applyCommonHeaders(config: RequestResolvedConfig) {
  const { preferences } = useSettingStore();
  config.headers['Accept-Language'] = preferences.app.locale;
  config.headers['X-Timezone'] = preferences.app.timezone;
  return config;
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

  // 重试包装的是「发起请求的闭包」，拿不到 Axios config；这里把重试层的
  // 「非最后一次尝试」上下文桥接到 config.silentError，失败时统一提示先跳过。
  client.addRequestInterceptor({
    fulfilled(config) {
      return applySilentRetryFlag(config);
    },
  });

  client.addRequestInterceptor({
    fulfilled(config) {
      const token = useAccessStore().accessToken;
      config.headers.Authorization = token ? `Bearer ${token}` : null;
      return applyCommonHeaders(config);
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

  // 接口失败统一提示：文案已在拦截器里归一化（走语言包），这里补上 1.5s 同文案节流；
  // 401 / 登录失效交给登录过期弹窗处理，取消请求静默，均不会重复 toast。
  client.addResponseInterceptor(
    errorMessageResponseInterceptor((message, error) => {
      notifyRequestError(message, error);
    }, translateRequestError),
  );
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

baseRequestClient.addRequestInterceptor({ fulfilled: applyCommonHeaders });

export { createRequestClient };

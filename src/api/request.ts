import {
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
  RequestClient,
} from '@/utils/request';
import type { RequestClientOptions } from '@/utils/request';

import { useAppConfig } from '@/composables/use-app-config';

const { apiUrl } = useAppConfig(import.meta.env, import.meta.env.PROD);

/**
 * 创建业务请求客户端。
 *
 * 认证 token、刷新 token 和消息组件属于具体业务，因此只在业务项目中通过
 * addRequestInterceptor/addResponseInterceptor 继续扩展，模板本身保持无状态。
 */
function createRequestClient(
  baseURL: string,
  options?: RequestClientOptions,
): RequestClient {
  const client = new RequestClient({
    ...options,
    baseURL,
  });

  client.addResponseInterceptor(
    defaultResponseInterceptor({
      codeField: 'code',
      dataField: 'data',
      successCode: 0,
    }),
  );
  client.addResponseInterceptor(errorMessageResponseInterceptor());
  return client;
}

export const requestClient = createRequestClient(apiUrl, {
  responseReturn: 'data',
});

/** 不解包业务响应的基础客户端，适用于文件、特殊协议或自定义响应结构。 */
export const baseRequestClient = new RequestClient({ baseURL: apiUrl });

export { createRequestClient };

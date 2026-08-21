import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  Method,
} from 'axios';
import type {
  ParamsSerializerMode,
  RequestClientConfig,
  RequestClientOptions,
} from './types';

import axios from 'axios';
import qs from 'qs';

import { FileDownloader } from './modules/downloader';
import { InterceptorManager } from './modules/interceptor';
import { SSE } from './modules/sse';
import { FileUploader } from './modules/uploader';

function isSerializerMode(value: unknown): value is ParamsSerializerMode {
  return ['brackets', 'comma', 'indices', 'repeat'].includes(String(value));
}

function getParamsSerializer(
  serializer: RequestClientOptions['paramsSerializer'],
): Exclude<RequestClientOptions['paramsSerializer'], ParamsSerializerMode> {
  if (!isSerializerMode(serializer)) return serializer;
  return {
    serialize: (params) => qs.stringify(params, { arrayFormat: serializer }),
  };
}

class RequestClient {
  public readonly addRequestInterceptor;
  public readonly addResponseInterceptor;
  public readonly clearRequestInterceptors;
  public readonly clearResponseInterceptors;
  public readonly download;
  public readonly instance: AxiosInstance;
  public readonly postSSE;
  public readonly requestSSE;
  public readonly upload;

  constructor(options: RequestClientOptions = {}) {
    const { paramsSerializer, responseReturn, ...axiosOptions } = options;
    this.instance = axios.create({
      headers: { 'Content-Type': 'application/json;charset=utf-8' },
      timeout: 10_000,
      ...axiosOptions,
      ...(paramsSerializer
        ? { paramsSerializer: getParamsSerializer(paramsSerializer) }
        : {}),
    });
    (
      this.instance.defaults as AxiosRequestConfig & { responseReturn: string }
    ).responseReturn = responseReturn ?? 'raw';

    const interceptorManager = new InterceptorManager(this.instance);
    this.addRequestInterceptor =
      interceptorManager.addRequestInterceptor.bind(interceptorManager);
    this.addResponseInterceptor =
      interceptorManager.addResponseInterceptor.bind(interceptorManager);
    this.clearRequestInterceptors =
      interceptorManager.clearRequestInterceptors.bind(interceptorManager);
    this.clearResponseInterceptors =
      interceptorManager.clearResponseInterceptors.bind(interceptorManager);

    const uploader = new FileUploader(this);
    this.upload = uploader.upload.bind(uploader);
    const downloader = new FileDownloader(this);
    this.download = downloader.download.bind(downloader);
    const sse = new SSE(this);
    this.postSSE = sse.postSSE.bind(sse);
    this.requestSSE = sse.requestSSE.bind(sse);
  }

  public delete<T = unknown>(url: string, config?: RequestClientConfig) {
    return this.request<T>(url, { ...config, method: 'DELETE' });
  }

  public get<T = unknown>(url: string, config?: RequestClientConfig) {
    return this.request<T>(url, { ...config, method: 'GET' });
  }

  public getBaseUrl() {
    return this.instance.defaults.baseURL;
  }

  public head<T = unknown>(url: string, config?: RequestClientConfig) {
    return this.request<T>(url, { ...config, method: 'HEAD' });
  }

  public options<T = unknown>(url: string, config?: RequestClientConfig) {
    return this.request<T>(url, { ...config, method: 'OPTIONS' });
  }

  public patch<T = unknown>(
    url: string,
    data?: unknown,
    config?: RequestClientConfig,
  ) {
    return this.request<T>(url, { ...config, data, method: 'PATCH' });
  }

  public post<T = unknown>(
    url: string,
    data?: unknown,
    config?: RequestClientConfig,
  ) {
    return this.request<T>(url, { ...config, data, method: 'POST' });
  }

  public put<T = unknown>(
    url: string,
    data?: unknown,
    config?: RequestClientConfig,
  ) {
    return this.request<T>(url, { ...config, data, method: 'PUT' });
  }

  public async request<T = unknown>(
    url: string,
    config: RequestClientConfig = {},
  ): Promise<T> {
    const { paramsSerializer, ...requestConfig } = config;
    const response: AxiosResponse<T> = await this.instance.request({
      ...requestConfig,
      url,
      ...(paramsSerializer
        ? { paramsSerializer: getParamsSerializer(paramsSerializer) }
        : {}),
    });
    return response as T;
  }

  /** 用于刷新令牌后重放原请求，避免调用方依赖 Axios 内部配置类型。 */
  public retry<T = unknown>(config: RequestClientConfig & { url: string }) {
    const { url, ...rest } = config;
    return this.request<T>(url, rest);
  }

  /** 供 SSE 模块复用请求拦截器生成请求头。 */
  public async resolveRequestConfig(
    url: string,
    method: Method,
  ): Promise<RequestClientConfig> {
    const handlers = (
      this.instance.interceptors.request as unknown as {
        handlers: Array<{
          fulfilled?: (
            config: RequestClientConfig,
          ) => RequestClientConfig | Promise<RequestClientConfig>;
        }>;
      }
    ).handlers;
    return handlers.toReversed().reduce(
      async (pending, handler) => {
        const current = await pending;
        if (!handler?.fulfilled) return current;
        return handler.fulfilled(current) as Promise<RequestClientConfig>;
      },
      Promise.resolve({
        baseURL: this.instance.defaults.baseURL,
        headers: { 'Content-Type': 'application/json;charset=utf-8' },
        method,
        url,
      } as RequestClientConfig),
    );
  }
}

export { RequestClient };

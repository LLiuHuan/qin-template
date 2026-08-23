import type {
  AxiosHeaderValue,
  AxiosInstance,
  AxiosRequestConfig,
  Method,
} from 'axios';
import type {
  ParamsSerializerMode,
  RequestClientConfig,
  RequestClientOptions,
  RequestResolvedConfig,
  RequestResult,
  ResponseReturnMode,
} from './types';

import axios, { AxiosHeaders } from 'axios';
import qs from 'qs';

import { FileDownloader } from './modules/downloader';
import { InterceptorManager } from './modules/interceptor';
import { SSE } from './modules/sse';
import { FileUploader } from './modules/uploader';

const serializerModes: readonly ParamsSerializerMode[] = [
  'brackets',
  'comma',
  'indices',
  'repeat',
];
const methodHeaderKeys = [
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
] as const;
type MethodHeaderKey = (typeof methodHeaderKeys)[number];

function isSerializerMode(value: unknown): value is ParamsSerializerMode {
  return serializerModes.includes(value as ParamsSerializerMode);
}

function isMethodHeaderKey(value: string): value is MethodHeaderKey {
  return methodHeaderKeys.includes(value as MethodHeaderKey);
}

function getParamsSerializer(
  serializer: RequestClientOptions['paramsSerializer'],
): Exclude<RequestClientOptions['paramsSerializer'], ParamsSerializerMode> {
  if (!isSerializerMode(serializer)) return serializer;
  return {
    serialize: (params) => qs.stringify(params, { arrayFormat: serializer }),
  };
}

function appendHeaders(headers: AxiosHeaders, source: unknown) {
  if (!source || typeof source !== 'object') return;
  for (const [key, value] of Object.entries(source)) {
    if (
      value === null ||
      Array.isArray(value) ||
      ['boolean', 'number', 'string'].includes(typeof value)
    ) {
      headers.set(key, value as AxiosHeaderValue);
    }
  }
}

class RequestClient<DefaultMode extends ResponseReturnMode = 'raw'> {
  public readonly addRequestInterceptor: InterceptorManager['addRequestInterceptor'];
  public readonly addResponseInterceptor: InterceptorManager['addResponseInterceptor'];
  public readonly clearRequestInterceptors: InterceptorManager['clearRequestInterceptors'];
  public readonly clearResponseInterceptors: InterceptorManager['clearResponseInterceptors'];
  public readonly download;
  public readonly ejectRequestInterceptor: InterceptorManager['ejectRequestInterceptor'];
  public readonly ejectResponseInterceptor: InterceptorManager['ejectResponseInterceptor'];
  public readonly instance: AxiosInstance;
  public readonly postSSE;
  public readonly requestSSE;
  public readonly upload;
  private readonly interceptorManager: InterceptorManager;

  constructor(options: RequestClientOptions<unknown, DefaultMode> = {}) {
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
    this.interceptorManager = interceptorManager;
    this.addRequestInterceptor =
      interceptorManager.addRequestInterceptor.bind(interceptorManager);
    this.addResponseInterceptor =
      interceptorManager.addResponseInterceptor.bind(interceptorManager);
    this.clearRequestInterceptors =
      interceptorManager.clearRequestInterceptors.bind(interceptorManager);
    this.clearResponseInterceptors =
      interceptorManager.clearResponseInterceptors.bind(interceptorManager);
    this.ejectRequestInterceptor =
      interceptorManager.ejectRequestInterceptor.bind(interceptorManager);
    this.ejectResponseInterceptor =
      interceptorManager.ejectResponseInterceptor.bind(interceptorManager);

    const uploader = new FileUploader<DefaultMode>(this);
    this.upload = uploader.upload.bind(uploader);
    const downloader = new FileDownloader<DefaultMode>(this);
    this.download = downloader.download.bind(downloader);
    const sse = new SSE<DefaultMode>(this);
    this.postSSE = sse.postSSE.bind(sse);
    this.requestSSE = sse.requestSSE.bind(sse);
  }

  public delete<T = unknown, Mode extends ResponseReturnMode = DefaultMode>(
    url: string,
    config?: RequestClientConfig<unknown, Mode>,
  ): Promise<RequestResult<T, Mode>> {
    return this.request<T, Mode>(url, { ...config, method: 'DELETE' });
  }

  public get<T = unknown, Mode extends ResponseReturnMode = DefaultMode>(
    url: string,
    config?: RequestClientConfig<unknown, Mode>,
  ): Promise<RequestResult<T, Mode>> {
    return this.request<T, Mode>(url, { ...config, method: 'GET' });
  }

  public head<T = unknown, Mode extends ResponseReturnMode = DefaultMode>(
    url: string,
    config?: RequestClientConfig<unknown, Mode>,
  ): Promise<RequestResult<T, Mode>> {
    return this.request<T, Mode>(url, { ...config, method: 'HEAD' });
  }

  public options<T = unknown, Mode extends ResponseReturnMode = DefaultMode>(
    url: string,
    config?: RequestClientConfig<unknown, Mode>,
  ): Promise<RequestResult<T, Mode>> {
    return this.request<T, Mode>(url, { ...config, method: 'OPTIONS' });
  }

  public patch<T = unknown, Mode extends ResponseReturnMode = DefaultMode>(
    url: string,
    data?: unknown,
    config?: RequestClientConfig<unknown, Mode>,
  ): Promise<RequestResult<T, Mode>> {
    return this.request<T, Mode>(url, { ...config, data, method: 'PATCH' });
  }

  public post<T = unknown, Mode extends ResponseReturnMode = DefaultMode>(
    url: string,
    data?: unknown,
    config?: RequestClientConfig<unknown, Mode>,
  ): Promise<RequestResult<T, Mode>> {
    return this.request<T, Mode>(url, { ...config, data, method: 'POST' });
  }

  public put<T = unknown, Mode extends ResponseReturnMode = DefaultMode>(
    url: string,
    data?: unknown,
    config?: RequestClientConfig<unknown, Mode>,
  ): Promise<RequestResult<T, Mode>> {
    return this.request<T, Mode>(url, { ...config, data, method: 'PUT' });
  }

  public async request<
    T = unknown,
    Mode extends ResponseReturnMode = DefaultMode,
  >(
    url: string,
    config: RequestClientConfig<unknown, Mode> = {},
  ): Promise<RequestResult<T, Mode>> {
    const { paramsSerializer, ...requestConfig } = config;
    const response = await this.instance.request<T>({
      ...requestConfig,
      url,
      ...(paramsSerializer
        ? { paramsSerializer: getParamsSerializer(paramsSerializer) }
        : {}),
    });
    return response as RequestResult<T, Mode>;
  }

  /** 用于刷新令牌后重放原请求，避免调用方依赖 Axios 内部配置类型。 */
  public retry<T = unknown, Mode extends ResponseReturnMode = DefaultMode>(
    config: RequestClientConfig<unknown, Mode> & { url: string },
  ): Promise<RequestResult<T, Mode>> {
    const { url, ...rest } = config;
    return this.request<T, Mode>(url, rest);
  }

  /**
   * 为 SSE 等非 Axios 适配器请求生成最终配置。
   *
   * 先使用 Axios 自身的合并规则继承 auth、signal、paramsSerializer 等默认值，
   * 再按 Axios 的 common -> method -> 直接配置顺序展平请求头，最后执行请求
   * 拦截器。这样旁路请求与普通 Axios 请求的鉴权和参数处理尽量保持一致。
   */
  public async resolveRequestConfig(
    url: string,
    method: Method,
    data?: unknown,
  ): Promise<RequestResolvedConfig> {
    const normalizedMethod = method.toLowerCase();
    const usesQuery = normalizedMethod === 'get' || normalizedMethod === 'head';
    const headers = new AxiosHeaders();
    appendHeaders(headers, this.instance.defaults.headers.common);
    if (isMethodHeaderKey(normalizedMethod)) {
      appendHeaders(headers, this.instance.defaults.headers[normalizedMethod]);
    }
    // defaults.headers 中除 common/method 外的字段是直接配置的请求头，优先级最高。
    appendHeaders(headers, this.instance.defaults.headers);
    const config = axios.mergeConfig(
      this.instance.defaults as AxiosRequestConfig,
      {
        data: usesQuery ? undefined : data,
        method,
        params: usesQuery ? data : undefined,
        url,
      },
    ) as RequestResolvedConfig;
    // mergeConfig 会保留 defaults.headers 的 common/method 分组；请求拦截器与
    // Fetch 需要的是已展平的 AxiosHeaders，因此在合并其他默认项后显式覆盖。
    config.headers = headers;
    return this.interceptorManager.resolveRequestConfig(config);
  }
}

export { RequestClient };

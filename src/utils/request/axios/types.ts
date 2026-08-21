import type {
  AxiosRequestConfig,
  AxiosResponse,
  CreateAxiosDefaults,
  InternalAxiosRequestConfig,
} from 'axios';

type ParamsSerializerMode = 'brackets' | 'comma' | 'indices' | 'repeat';

interface RequestClientExtension<T = unknown> {
  /** 数组查询参数的快捷序列化模式，也可传入 Axios 原生序列化配置。 */
  paramsSerializer?:
    | AxiosRequestConfig<T>['paramsSerializer']
    | ParamsSerializerMode;
  /**
   * raw: 完整 AxiosResponse；body: response.data；data: 按业务协议解包后的数据。
   */
  responseReturn?: 'body' | 'data' | 'raw';
}

type RequestClientConfig<T = unknown> = Omit<
  AxiosRequestConfig<T>,
  'paramsSerializer'
> &
  RequestClientExtension<T>;

type RequestResponse<T = unknown> = AxiosResponse<T> & {
  config: InternalAxiosRequestConfig & RequestClientExtension;
};

type RequestClientOptions<T = unknown> = Omit<
  CreateAxiosDefaults<T>,
  'paramsSerializer'
> &
  RequestClientExtension<T>;

type RequestContentType =
  | 'application/json;charset=utf-8'
  | 'application/octet-stream;charset=utf-8'
  | 'application/x-www-form-urlencoded;charset=utf-8'
  | 'multipart/form-data;charset=utf-8';

interface SseMessage {
  data: string;
  event?: string;
  id?: string;
  retry?: number;
}

interface SseRequestOptions extends RequestInit {
  /** 兼容旧版：每收到一个完整 SSE 事件时返回其 data。 */
  onMessage?: (message: string) => void;
  /** 需要 event/id/retry 等信息时使用。 */
  onEvent?: (event: SseMessage) => void;
  onEnd?: () => void;
}

interface RequestInterceptorConfig {
  fulfilled?: (
    config: InternalAxiosRequestConfig & RequestClientExtension,
  ) =>
    | (InternalAxiosRequestConfig & RequestClientExtension)
    | Promise<InternalAxiosRequestConfig & RequestClientExtension>;
  rejected?: (error: unknown) => unknown;
}

interface ResponseInterceptorConfig<T = unknown> {
  fulfilled?: (response: RequestResponse<T>) => unknown | Promise<unknown>;
  rejected?: (error: unknown) => unknown;
}

type MakeErrorMessageFn = (message: string, error: unknown) => void;

interface HttpResponse<T = unknown> {
  code: number | string;
  data: T;
  message: string;
}

export type {
  HttpResponse,
  MakeErrorMessageFn,
  ParamsSerializerMode,
  RequestClientConfig,
  RequestClientOptions,
  RequestContentType,
  RequestInterceptorConfig,
  RequestResponse,
  ResponseInterceptorConfig,
  SseMessage,
  SseRequestOptions,
};

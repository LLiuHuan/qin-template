import type {
  AxiosRequestConfig,
  AxiosResponse,
  CreateAxiosDefaults,
  InternalAxiosRequestConfig,
  Method,
} from 'axios';

type ParamsSerializerMode = 'brackets' | 'comma' | 'indices' | 'repeat';
type ResponseReturnMode = 'body' | 'data' | 'raw';

interface RequestClientExtension<
  T = unknown,
  Mode extends ResponseReturnMode = ResponseReturnMode,
> {
  /** 数组查询参数的快捷序列化模式，也可传入 Axios 原生序列化配置。 */
  paramsSerializer?:
    | AxiosRequestConfig<T>['paramsSerializer']
    | ParamsSerializerMode;
  /**
   * raw: 完整 AxiosResponse；body: response.data；data: 按业务协议解包后的数据。
   */
  responseReturn?: Mode;
  /**
   * 关闭该请求失败时的全局错误提示。
   *
   * 页面已经就地展示错误（表单红条、列表错误行）时必须设置，否则同一失败会
   * 「右上角 toast + 页内提示」出现两次。与 `silentError` 的区别：后者由重试
   * 逻辑维护、每次请求都会重写，业务侧不能用；本字段只由业务显式声明。
   */
  muteErrorToast?: boolean;
}

type RequestClientConfig<
  T = unknown,
  Mode extends ResponseReturnMode = ResponseReturnMode,
> = Omit<AxiosRequestConfig<T>, 'paramsSerializer'> &
  RequestClientExtension<T, Mode>;

type RequestResolvedConfig = InternalAxiosRequestConfig &
  RequestClientExtension;

type RequestResponse<T = unknown> = AxiosResponse<T> & {
  config: RequestResolvedConfig;
};

type RequestClientOptions<
  T = unknown,
  Mode extends ResponseReturnMode = ResponseReturnMode,
> = Omit<CreateAxiosDefaults<T>, 'paramsSerializer'> &
  RequestClientExtension<T, Mode>;

type RequestResult<T, Mode extends ResponseReturnMode> = Mode extends 'raw'
  ? RequestResponse<T>
  : T;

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

interface SseRequestOptions extends Omit<RequestInit, 'method'> {
  method?: Method;
  /** 整条流允许保持的最长时间（毫秒）；默认不限制，避免长连接被普通请求超时中断。 */
  timeout?: number;
  /** 兼容旧版：每收到一个完整 SSE 事件时返回其 data。 */
  onMessage?: (message: string) => void;
  /** 需要 event/id/retry 等信息时使用。 */
  onEvent?: (event: SseMessage) => void;
  /** 仅在服务端正常结束流后调用；取消、网络错误和解析异常不会触发。 */
  onEnd?: () => void;
}

interface RequestInterceptorConfig {
  fulfilled?: (
    config: RequestResolvedConfig,
  ) => Promise<RequestResolvedConfig> | RequestResolvedConfig;
  rejected?: (error: unknown) => unknown;
}

interface ResponseInterceptorConfig<T = unknown> {
  fulfilled?: (response: RequestResponse<T>) => unknown;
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
  RequestResolvedConfig,
  RequestResult,
  RequestResponse,
  ResponseReturnMode,
  ResponseInterceptorConfig,
  SseMessage,
  SseRequestOptions,
};

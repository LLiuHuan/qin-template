import type { AxiosInstance } from 'axios';
import type {
  RequestInterceptorConfig,
  RequestResolvedConfig,
  ResponseInterceptorConfig,
} from '../types';

class InterceptorManager {
  private readonly requestInterceptors = new Map<
    number,
    RequestInterceptorConfig
  >();

  constructor(private readonly instance: AxiosInstance) {}

  addRequestInterceptor(config: RequestInterceptorConfig = {}) {
    const id = this.instance.interceptors.request.use(
      config.fulfilled,
      config.rejected,
    );
    this.requestInterceptors.set(id, config);
    return id;
  }

  addResponseInterceptor<T = unknown>(
    config: ResponseInterceptorConfig<T> = {},
  ) {
    // 响应拦截器允许解包业务响应，返回值不再局限于 AxiosResponse。
    const fulfilled = config.fulfilled
      ? (response: unknown) => config.fulfilled?.(response as never)
      : undefined;
    return this.instance.interceptors.response.use(
      fulfilled as never,
      config.rejected,
    );
  }

  clearRequestInterceptors() {
    this.instance.interceptors.request.clear();
    this.requestInterceptors.clear();
  }

  clearResponseInterceptors() {
    this.instance.interceptors.response.clear();
  }

  ejectRequestInterceptor(id: number) {
    this.instance.interceptors.request.eject(id);
    this.requestInterceptors.delete(id);
  }

  ejectResponseInterceptor(id: number) {
    this.instance.interceptors.response.eject(id);
  }

  /**
   * 为 Fetch/SSE 等旁路请求复用公开注册的请求转换逻辑。
   * Axios 按后注册先执行，并将每一组 fulfilled/rejected 组成 Promise 链；这里
   * 保持相同语义且不读取其私有 handlers 字段，避免 Axios 升级后实现失效。
   */
  resolveRequestConfig(config: RequestResolvedConfig) {
    let chain = Promise.resolve(config);
    const interceptors = [...this.requestInterceptors.values()].toReversed();
    for (const interceptor of interceptors) {
      chain = chain.then(
        interceptor.fulfilled,
        interceptor.rejected,
      ) as Promise<RequestResolvedConfig>;
    }
    return chain;
  }
}

export { InterceptorManager };

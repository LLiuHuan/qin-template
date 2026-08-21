import type { AxiosInstance } from 'axios';
import type {
  RequestInterceptorConfig,
  ResponseInterceptorConfig,
} from '../types';

class InterceptorManager {
  constructor(private readonly instance: AxiosInstance) {}

  addRequestInterceptor(config: RequestInterceptorConfig = {}) {
    return this.instance.interceptors.request.use(
      config.fulfilled,
      config.rejected,
    );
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
  }

  clearResponseInterceptors() {
    this.instance.interceptors.response.clear();
  }
}

export { InterceptorManager };

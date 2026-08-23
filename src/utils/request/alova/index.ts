import type {
  AlovaGenerics,
  AlovaMethodCommonConfig,
  AlovaMethodCreateConfig,
  Method,
  RequestBody,
  RespondedAlovaGenerics,
  RespondedHandler,
  ResponseCompleteHandler,
  ResponseErrorHandler,
} from 'alova';
import type {
  AlovaRequestAdapterUnified,
  TokenAuthenticationResult,
} from 'alova/client';
import type {
  AlovaInterceptorDisposer,
  AlovaRequestInterceptor,
  CustomAlovaConfig,
} from './types';

import { createAlova } from 'alova';
import adapterFetch from 'alova/fetch';
import VueHook from 'alova/vue';

function addInterceptor<T>(
  list: T[],
  interceptor: T,
): AlovaInterceptorDisposer {
  list.push(interceptor);
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    const index = list.indexOf(interceptor);
    if (index >= 0) list.splice(index, 1);
  };
}

/**
 * 面向 Vue 的 Alova 客户端。
 *
 * 保留 qin-admin 原有 API，并为每个拦截器注册方法返回注销函数。Method 是
 * PromiseLike，需要发送请求时可直接 `await client.get(...)`。
 */
class AlovaClient {
  public readonly instance;
  public readonly requestInterceptor: AlovaRequestInterceptor<AlovaGenerics>[] =
    [];
  public readonly responseCompleteInterceptor: ResponseCompleteHandler<AlovaGenerics>[] =
    [];
  public readonly responseErrorInterceptor: ResponseErrorHandler<AlovaGenerics>[] =
    [];
  public readonly responseSuccessInterceptor: RespondedHandler<AlovaGenerics>[] =
    [];

  constructor(
    options: CustomAlovaConfig<AlovaGenerics> = {},
    authOptions?: TokenAuthenticationResult<
      typeof VueHook,
      AlovaRequestAdapterUnified
    >,
  ) {
    const { responseParser, ...alovaOptions } = options;
    const beforeRequest = async (method: Method<AlovaGenerics>) => {
      // 快照可避免拦截器在执行过程中增删导致跳项或重复执行。
      for (const interceptor of [...this.requestInterceptor]) {
        await interceptor(method);
      }
    };

    const handleResponseError = async (
      error: unknown,
      method: Method<AlovaGenerics>,
    ): Promise<never> => {
      for (const interceptor of [...this.responseErrorInterceptor]) {
        await interceptor(error, method);
      }
      // Alova 的全局 onError 不抛出会将错误视为已恢复；封装层默认保留 reject。
      throw error;
    };

    const responded = {
      onSuccess: async (response: Response, method: Method<AlovaGenerics>) => {
        try {
          for (const interceptor of [...this.responseSuccessInterceptor]) {
            const result = await interceptor(response, method);
            // undefined 表示仅观察响应并继续交给下一个处理器。
            if (result !== undefined) return result;
          }
          if (responseParser) return await responseParser(response, method);
          // 未配置解析器时保留适配器原始响应，由调用方自行决定解析方式。
          return response;
        } catch (error) {
          // Alova 不会把全局 onSuccess 中的解析异常交给全局 onError，因此在此
          // 主动接入同一错误链，确保业务错误和网络错误都能被统一记录或提示。
          return handleResponseError(error, method);
        }
      },
      onError: handleResponseError,
      onComplete: async (method: Method<AlovaGenerics>) => {
        for (const interceptor of [...this.responseCompleteInterceptor]) {
          await interceptor(method);
        }
      },
    };

    const { onAuthRequired, onResponseRefreshToken } = authOptions ?? {};
    this.instance = createAlova({
      ...alovaOptions,
      beforeRequest: onAuthRequired
        ? onAuthRequired(beforeRequest)
        : beforeRequest,
      requestAdapter: alovaOptions.requestAdapter ?? adapterFetch(),
      responded: onResponseRefreshToken
        ? onResponseRefreshToken(responded)
        : responded,
      statesHook: VueHook,
      timeout: alovaOptions.timeout ?? 10_000,
    });
  }

  public addRequestInterceptor(
    interceptor: AlovaRequestInterceptor<AlovaGenerics>,
  ) {
    return addInterceptor(this.requestInterceptor, interceptor);
  }

  public addResponseCompleteInterceptor(
    interceptor: ResponseCompleteHandler<AlovaGenerics>,
  ) {
    return addInterceptor(this.responseCompleteInterceptor, interceptor);
  }

  public addResponseErrorInterceptor(
    interceptor: ResponseErrorHandler<AlovaGenerics>,
  ) {
    return addInterceptor(this.responseErrorInterceptor, interceptor);
  }

  public addResponseSuccessInterceptor(
    interceptor: RespondedHandler<AlovaGenerics>,
  ) {
    return addInterceptor(this.responseSuccessInterceptor, interceptor);
  }

  public clearInterceptors() {
    this.requestInterceptor.length = 0;
    this.responseCompleteInterceptor.length = 0;
    this.responseErrorInterceptor.length = 0;
    this.responseSuccessInterceptor.length = 0;
  }

  public delete<Responded = unknown, Transformed = unknown>(
    url: string,
    data?: RequestBody,
    config?: AlovaMethodCreateConfig<AlovaGenerics, Responded, Transformed>,
  ): Method<RespondedAlovaGenerics<AlovaGenerics, Responded, Transformed>> {
    return this.instance.Delete(url, data, config);
  }

  public get<Responded = unknown, Transformed = unknown>(
    url: string,
    config?: AlovaMethodCreateConfig<AlovaGenerics, Responded, Transformed>,
  ): Method<RespondedAlovaGenerics<AlovaGenerics, Responded, Transformed>> {
    return this.instance.Get(url, config);
  }

  public head<Responded = unknown, Transformed = unknown>(
    url: string,
    config?: AlovaMethodCreateConfig<AlovaGenerics, Responded, Transformed>,
  ): Method<RespondedAlovaGenerics<AlovaGenerics, Responded, Transformed>> {
    return this.instance.Head(url, config);
  }

  public options<Responded = unknown, Transformed = unknown>(
    url: string,
    config?: AlovaMethodCreateConfig<AlovaGenerics, Responded, Transformed>,
  ): Method<RespondedAlovaGenerics<AlovaGenerics, Responded, Transformed>> {
    return this.instance.Options(url, config);
  }

  public patch<Responded = unknown, Transformed = unknown>(
    url: string,
    data?: RequestBody,
    config?: AlovaMethodCreateConfig<AlovaGenerics, Responded, Transformed>,
  ): Method<RespondedAlovaGenerics<AlovaGenerics, Responded, Transformed>> {
    return this.instance.Patch(url, data, config);
  }

  public post<Responded = unknown, Transformed = unknown>(
    url: string,
    data?: RequestBody,
    config?: AlovaMethodCreateConfig<AlovaGenerics, Responded, Transformed>,
  ): Method<RespondedAlovaGenerics<AlovaGenerics, Responded, Transformed>> {
    return this.instance.Post(url, data, config);
  }

  public put<Responded = unknown, Transformed = unknown>(
    url: string,
    data?: RequestBody,
    config?: AlovaMethodCreateConfig<AlovaGenerics, Responded, Transformed>,
  ): Method<RespondedAlovaGenerics<AlovaGenerics, Responded, Transformed>> {
    return this.instance.Put(url, data, config);
  }

  public request<Responded = unknown, Transformed = unknown>(
    config: AlovaMethodCommonConfig<AlovaGenerics, Responded, Transformed>,
  ): Method<RespondedAlovaGenerics<AlovaGenerics, Responded, Transformed>> {
    return this.instance.Request(config);
  }
}

export { AlovaClient, VueHook };
export * from './preset-parsers';
export * from './types';

// Alova 的 hooks、缓存与 token 策略可继续从此子入口统一导入。
export * from 'alova';
export {
  createClientTokenAuthentication,
  createServerTokenAuthentication,
  updateState,
  useAutoRequest,
  useCaptcha,
  useFetcher,
  useForm,
  usePagination,
  useRequest,
  useRetriableRequest,
  useSSE,
  useSerialRequest,
  useSerialWatcher,
  useUploader,
  useWatcher,
} from 'alova/client';
export type {
  AlovaRequestAdapterUnified,
  TokenAuthenticationResult,
} from 'alova/client';

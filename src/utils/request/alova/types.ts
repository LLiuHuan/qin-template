import type {
  AlovaGenerics,
  AlovaOptions,
  AlovaRequestAdapter,
  Method,
  RespondedHandler,
} from 'alova';

type AlovaRequestInterceptor<AG extends AlovaGenerics = AlovaGenerics> = (
  method: Method<AG>,
) => Promise<void> | void;

type CustomAlovaConfig<AG extends AlovaGenerics = AlovaGenerics> = Omit<
  AlovaOptions<AG>,
  'beforeRequest' | 'requestAdapter' | 'responded' | 'statesHook'
> & {
  /** 成功拦截器均返回 undefined 时使用的最终响应解析器。 */
  responseParser?: RespondedHandler<AG>;
  requestAdapter?: AlovaRequestAdapter<
    AG['RequestConfig'],
    AG['Response'],
    AG['ResponseHeader']
  >;
};

type AlovaInterceptorDisposer = () => void;

export type {
  AlovaInterceptorDisposer,
  AlovaRequestInterceptor,
  CustomAlovaConfig,
};

import type {
  AlovaGenerics,
  AlovaOptions,
  AlovaRequestAdapter,
  Method,
} from 'alova';

type AlovaRequestInterceptor<AG extends AlovaGenerics = AlovaGenerics> = (
  method: Method<AG>,
) => Promise<void> | void;

type CustomAlovaConfig<AG extends AlovaGenerics> = Omit<
  AlovaOptions<AG>,
  'beforeRequest' | 'requestAdapter' | 'responded' | 'statesHook'
> & {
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

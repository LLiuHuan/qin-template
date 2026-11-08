/**
 * 请求工具总入口。
 *
 * Axios 封装可直接从本入口导入；Alova 本身导出的名称较多，为避免与 Axios
 * 类型冲突，请从 `@/utils/request/alova` 导入 Alova 的扩展 API。
 */
export * from './axios';
export * from './retry';
export {
  AlovaClient,
  AlovaResponseError,
  createAlovaFetchJsonParser,
  VueHook,
} from './alova';
export type {
  AlovaFetchJsonParserOptions,
  AlovaInterceptorDisposer,
  AlovaRequestInterceptor,
  CustomAlovaConfig,
} from './alova';

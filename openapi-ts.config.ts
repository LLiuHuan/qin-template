import { defineConfig } from '@hey-api/openapi-ts';

const input =
  process.env.APIFOX_OPENAPI_URL?.trim() ||
  process.env.OPENAPI_SCHEMA_PATH?.trim();

if (!input) {
  throw new Error(
    'Missing APIFOX_OPENAPI_URL or OPENAPI_SCHEMA_PATH for API generation',
  );
}

/**
 * 只生成接口类型，不生成独立 Fetch/Axios 客户端。
 *
 * 业务请求继续复用 src/utils/request 下的 Axios 或 Alova 封装，避免代码生成器
 * 再维护一套鉴权、刷新 Token 和错误处理逻辑。
 */
export default defineConfig({
  input,
  output: 'src/api/generated',
  plugins: ['@hey-api/typescript'],
});

import { describeValue } from '@/utils/common/describe';

/**
 * 校验并规范化 iframe 地址。
 *
 * 支持站内绝对路径和 HTTP(S) 地址；拒绝协议相对地址、反斜线及脚本协议，避免
 * 后端菜单把未经校验的内容直接写入 iframe src。
 */
function normalizeIframeUrl(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.trim() !== value ||
    value.includes('\\') ||
    value.startsWith('//')
  ) {
    throw new Error(`Invalid iframe URL: ${describeValue(value)}`);
  }

  if (value.startsWith('/')) return value;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid iframe URL: ${value}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`Unsupported iframe protocol: ${url.protocol}`);
  }
  return url.href;
}

export { normalizeIframeUrl };

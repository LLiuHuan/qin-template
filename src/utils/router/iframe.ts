import { describeValue } from '@/utils/common/describe';

/**
 * iframe sandbox 允许的 token 白名单。
 *
 * 刻意不包含 `allow-same-origin`、`allow-popups-to-escape-sandbox` 和
 * `allow-top-navigation`：
 * - 同源 iframe 同时拿到 `allow-same-origin` 与 `allow-scripts` 时，iframe 内的
 *   脚本可以直接读写父页面的 localStorage/cookie，sandbox 形同虚设；
 * - `allow-popups-to-escape-sandbox` 让弹出窗口脱离 sandbox 限制；
 * - `allow-top-navigation` 允许第三方页面劫持整个应用窗口。
 * 后端菜单只能在这份白名单内追加能力，不能整体替换 sandbox。
 */
const IFRAME_SANDBOX_WHITELIST = [
  'allow-downloads',
  'allow-forms',
  'allow-modals',
  'allow-pointer-lock',
  'allow-popups',
  'allow-presentation',
  'allow-scripts',
  'allow-top-navigation-by-user-activation',
] as const;

/**
 * 默认 sandbox：收窄为白名单中除顶部导航以外的能力。
 *
 * 默认值不再包含 `allow-same-origin`，因此跨域 iframe 始终运行在不透明源里；
 * 只有显式需要脚本交互的页面才依赖 `allow-scripts`。
 */
const DEFAULT_IFRAME_SANDBOX = IFRAME_SANDBOX_WHITELIST.filter(
  (token) => token !== 'allow-top-navigation-by-user-activation',
).join(' ');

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

/**
 * 判断 iframe 地址是否与当前应用同源。
 *
 * 站内相对路径（如 `/docs`）按当前 origin 解析，同样视为同源；解析失败时按
 * 非同源处理，交给调用方继续走白名单兜底。
 */
function isSameOriginIframe(
  source: string | undefined,
  origin: string | undefined,
): boolean {
  if (!source || !origin) return false;
  try {
    return new URL(source, origin).origin === origin;
  } catch {
    return false;
  }
}

/**
 * 计算实际写入 iframe 的 sandbox 值。
 *
 * 后端可以传自定义 sandbox，但只能逐 token 命中白名单；同源地址还必须去掉
 * `allow-scripts`：同源页面本身已经能通过站内路由访问，iframe 再执行脚本只会
 * 把父页面文档暴露给不可信内容，没有业务收益。
 */
function resolveIframeSandbox(
  sandbox: string | undefined,
  source: string | undefined,
  origin: string | undefined = globalThis.location?.origin,
): string {
  // undefined 表示后端没有配置，使用收窄后的默认值；显式空串则尊重调用方，
  // 视为「不授予任何能力」，不能悄悄回退到默认值而放宽隔离。
  const requested = new Set(
    (sandbox === undefined ? DEFAULT_IFRAME_SANDBOX : sandbox)
      .trim()
      .split(/\s+/u)
      .filter(Boolean),
  );

  if (isSameOriginIframe(source, origin)) {
    // 同源 + allow-same-origin + allow-scripts 等于让 iframe 以父页面身份执行脚本，
    // 出现脚本 token 时整体降级为不带 allow-same-origin，再从下方白名单二次剔除。
    if (requested.has('allow-same-origin') && requested.has('allow-scripts')) {
      requested.delete('allow-same-origin');
    }
    // 同源地址强制不含脚本权限：即使 sandbox 里写了 allow-scripts 也不生效。
    requested.delete('allow-scripts');
  }

  // 按固定顺序输出，便于比较与测试；白名单外的 token（尤其 allow-same-origin）
  // 无论来自后端还是默认值都会被丢弃。
  return IFRAME_SANDBOX_WHITELIST.filter((token) => requested.has(token)).join(
    ' ',
  );
}

export {
  DEFAULT_IFRAME_SANDBOX,
  IFRAME_SANDBOX_WHITELIST,
  normalizeIframeUrl,
  resolveIframeSandbox,
};

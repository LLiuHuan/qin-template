/**
 * 外链地址只允许 http(s) 绝对地址。
 *
 * 渲染层、表单提交和第三方回填的数据都可能带任意字符串，统一在写入 DOM 前
 * 走同一份协议白名单，避免 `javascript:`/`data:` 等地址被渲染成可点击链接。
 * 返回值使用 `URL#href`，顺带完成补全尾斜杠、小写协议等规范化。
 */
function resolveSafeHref(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.href
      : undefined;
  } catch {
    // 相对地址、空 host 或非法 URL 一律视为不安全。
    return undefined;
  }
}

export { resolveSafeHref };

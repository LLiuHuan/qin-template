/**
 * 把任意值转成可读的调试字符串。
 *
 * `String(value)` 对普通对象只会得到 `[object Object]`，放进错误信息里等于没写；
 * 这里优先用 JSON，序列化失败（循环引用、BigInt）再退回类型名。所有库内错误
 * 信息统一走这里，避免同一个问题在不同模块里输出不同形状的文本。
 */
export function describeValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint' ||
    typeof value === 'symbol'
  )
    return String(value);
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';

  try {
    const serialized = JSON.stringify(value);
    if (serialized !== undefined) return serialized;
  } catch {
    // 循环引用或含 BigInt 时 JSON 会抛错，退回构造函数名。
  }
  return Object.prototype.toString.call(value);
}

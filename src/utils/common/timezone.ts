/** 顶栏和偏好设置共享的常用时区，避免多个组件分别维护同一份列表。 */
const timezoneOptions = [
  { labelKey: 'timezone.shanghai', value: 'Asia/Shanghai' },
  { labelKey: 'timezone.tokyo', value: 'Asia/Tokyo' },
  { labelKey: 'timezone.london', value: 'Europe/London' },
  { labelKey: 'timezone.newYork', value: 'America/New_York' },
] as const;

/**
 * 验证任意 IANA 时区，而不是把业务配置限制在顶栏展示的常用选项中。
 * 这也能阻止损坏的持久化配置在 Intl.DateTimeFormat 中触发 RangeError。
 */
function isValidTimezone(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

export { isValidTimezone, timezoneOptions };

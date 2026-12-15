import { getActivePinia } from 'pinia';

/** 顶栏和偏好设置共享的常用时区，避免多个组件分别维护同一份列表。 */
const timezoneOptions = [
  { labelKey: 'timezone.shanghai', value: 'Asia/Shanghai' },
  { labelKey: 'timezone.tokyo', value: 'Asia/Tokyo' },
  { labelKey: 'timezone.london', value: 'Europe/London' },
  { labelKey: 'timezone.newYork', value: 'America/New_York' },
] as const;

/** 与 `AppDefaults.app.timezone` 一致的兜底时区，偏好不可用或损坏时使用。 */
const DEFAULT_TIMEZONE = 'Asia/Shanghai';

/** 输入非法且调用方没有指定 fallback 时的占位文本。 */
const DEFAULT_FALLBACK = '-';

/**
 * 模块级缓存上限：正常业务的时区与粒度组合远小于该值，
 * 超出后整体丢弃，避免损坏的持久化配置或外部入参把缓存无限撑大。
 */
const MAX_CACHE_ENTRIES = 64;

/**
 * 时区合法性缓存：`isValidTimezone` 会被校验层与逐行格式化反复调用，
 * 同一字符串只探测一次，避免列表 50 行 × 多列反复构造探测实例。
 */
const timezoneValidityCache = new Map<string, boolean>();

/**
 * 日期时间输入。
 *
 * `number` 按毫秒时间戳解释，与 `new Date(number)` 保持同一语义；
 * 后端返回的 Unix 秒需要调用方先乘以 1000。
 */
type DateTimeInput = Date | number | string | null | undefined;

/** 展示粒度：默认精确到分钟，业务页不需要更细的组合。 */
interface DateTimeFormatOptions {
  /** 只输出 `YYYY-MM-DD`。 */
  dateOnly?: boolean;
  /** 额外输出秒，得到 `YYYY-MM-DD HH:mm:ss`。 */
  withSeconds?: boolean;
  /** 输入非法或格式化失败时返回的文本，默认 `-`。 */
  fallback?: string;
}

/**
 * 验证任意 IANA 时区，而不是把业务配置限制在顶栏展示的常用选项中。
 * 这也能阻止损坏的持久化配置在 Intl.DateTimeFormat 中触发 RangeError。
 */
function isValidTimezone(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;

  const cached = timezoneValidityCache.get(value);
  if (cached !== undefined) return cached;

  let valid = false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format();
    valid = true;
  } catch {
    valid = false;
  }

  // 探测实例用完即弃，只缓存结果；缓存满时整体丢弃，避免外部入参撑大内存
  if (timezoneValidityCache.size >= MAX_CACHE_ENTRIES) {
    timezoneValidityCache.clear();
  }
  timezoneValidityCache.set(value, valid);
  return valid;
}

/** 仅用于取数字片段；最终 `YYYY-MM-DD HH:mm(:ss)` 布局由 `formatParts` 拼接。 */
const PART_LOCALE = 'en-US';

function pad(value: string | undefined): string {
  return (value ?? '').padStart(2, '0');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 空串、NaN、Infinity、非法 Date 统一视为非法输入。 */
function toValidDate(value: DateTimeInput): Date | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  // 复制 Date 实例，避免调用方后续修改同一对象影响格式化结果。
  const date =
    value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * 显式构造 Intl 选项，避免在对象字面量里用条件展开导致 `hourCycle`
 * 等字面量类型被拓宽成 string。
 */
function buildFormatterOptions(
  timeZone: string,
  withTime: boolean,
  withSeconds: boolean,
): Intl.DateTimeFormatOptions {
  const options: Intl.DateTimeFormatOptions = {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  };
  if (!withTime) return options;

  options.hour = '2-digit';
  // 强制 24 小时制：`hour12: false` 在部分运行时会输出 24 点，h23 保证 00–23。
  options.hourCycle = 'h23';
  options.minute = '2-digit';
  if (withSeconds) options.second = '2-digit';
  return options;
}

/**
 * 格式化器缓存：`Intl.DateTimeFormat` 构造开销较大，
 * 列表逐行渲染时同一（时区、粒度）组合会反复出现，复用实例即可。
 * 实例本身不持有日期状态、可安全复用，key 为 `${timeZone}|${dateOnly}|${withSeconds}`。
 */
const formatterCache = new Map<string, Intl.DateTimeFormat>();

/**
 * 取（或构造并缓存）指定组合的格式化器。
 * 非法时区构造时会抛 RangeError，此时不写缓存，交给 `formatDateTimeIn` 的回落逻辑处理。
 */
function resolveFormatter(
  timeZone: string,
  dateOnly: boolean,
  withSeconds: boolean,
): Intl.DateTimeFormat {
  // dateOnly 时秒不参与输出，统一归一化为 false，避免等价选项各建一个实例
  const effectiveSeconds = !dateOnly && withSeconds;
  const key = `${timeZone}|${String(dateOnly)}|${String(effectiveSeconds)}`;

  const cached = formatterCache.get(key);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat(
    PART_LOCALE,
    buildFormatterOptions(timeZone, !dateOnly, effectiveSeconds),
  );

  if (formatterCache.size >= MAX_CACHE_ENTRIES) {
    formatterCache.clear();
  }
  formatterCache.set(key, formatter);
  return formatter;
}

/**
 * 按目标时区取年月日时分秒片段并拼接。
 *
 * 不用 `Intl.DateTimeFormat('sv-SE', ...).format()` 直接取结果：分隔符依赖运行时
 * ICU（部分版本输出逗号），手动拼接才能保证各时区、各 Node/浏览器版本输出一致。
 */
function formatParts(
  date: Date,
  timeZone: string,
  options: DateTimeFormatOptions,
): string {
  const dateOnly = options.dateOnly === true;
  const formatter = resolveFormatter(
    timeZone,
    dateOnly,
    options.withSeconds === true,
  );

  const parts = new Map<string, string>();
  for (const part of formatter.formatToParts(date)) {
    parts.set(part.type, part.value);
  }

  const year = (parts.get('year') ?? '').padStart(4, '0');
  const dateText = `${year}-${pad(parts.get('month'))}-${pad(parts.get('day'))}`;
  if (dateOnly) return dateText;

  const timeText = `${pad(parts.get('hour'))}:${pad(parts.get('minute'))}`;
  return options.withSeconds === true
    ? `${dateText} ${timeText}:${pad(parts.get('second'))}`
    : `${dateText} ${timeText}`;
}

/**
 * 读取顶栏当前选中的时区。
 *
 * 这里不能直接 `useSettingStore()`：`utils/preference/validation.ts` 已经从本模块
 * 引入 `isValidTimezone`，而 `store/modules/setting.ts` 又依赖 `utils/preference`，
 * 静态 import store 会形成
 * `timezone -> setting -> preference -> validation -> timezone` 的循环依赖。
 * 改为从 Pinia 根状态按 store id 读取：运行时不存在模块环，读到的 `preferences`
 * 仍是响应式对象，顶栏切换时区后 computed/模板会自动重新计算。
 * 没有 Pinia（单元测试、构建脚本）或 store 尚未实例化时回落到默认时区。
 */
function readPreferenceTimezone(): string {
  // 单测、预渲染等无 DOM 环境下不存在 Pinia 实例，直接回落默认时区，
  // 也避免 getActivePinia 在没有注入上下文时打印 SSR 警告。
  if (typeof document === 'undefined') return DEFAULT_TIMEZONE;

  try {
    const pinia = getActivePinia();
    const state: unknown = pinia?.state.value.settingStore;
    if (!isRecord(state) || !isRecord(state.preferences)) {
      return DEFAULT_TIMEZONE;
    }
    const app = state.preferences.app;
    const timezone = isRecord(app) ? app.timezone : undefined;
    return isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/**
 * 按指定时区格式化日期时间。
 *
 * - `dateOnly`：`YYYY-MM-DD`；
 * - `withSeconds`：`YYYY-MM-DD HH:mm:ss`；
 * - 默认：`YYYY-MM-DD HH:mm`。
 *
 * 输入非法返回 `options.fallback ?? '-'`；非法时区回落到 Asia/Shanghai，
 * 避免损坏的持久化偏好中断整页渲染。
 */
function formatDateTimeIn(
  timeZone: string,
  value: DateTimeInput,
  options: DateTimeFormatOptions = {},
): string {
  const fallback = options.fallback ?? DEFAULT_FALLBACK;
  const date = toValidDate(value);
  if (!date) return fallback;

  try {
    return formatParts(date, timeZone, options);
  } catch {
    try {
      return formatParts(date, DEFAULT_TIMEZONE, options);
    } catch {
      return fallback;
    }
  }
}

/**
 * 按应用偏好时区格式化日期时间，业务页的展示格式化统一走这里。
 *
 * 偏好时区保证「列表/详情显示的时间」与顶栏时区一致，而不是浏览器本地时区。
 */
function formatDateTime(
  value: DateTimeInput,
  options: DateTimeFormatOptions = {},
): string {
  return formatDateTimeIn(readPreferenceTimezone(), value, options);
}

export { formatDateTime, formatDateTimeIn, isValidTimezone, timezoneOptions };
export type { DateTimeFormatOptions, DateTimeInput };

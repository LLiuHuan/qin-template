import type { PreferenceType } from './preferences';

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends readonly unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

/**
 * 声明项目级偏好覆盖项。
 *
 * 偏好面板复制出的 JSON 可以直接作为该函数的参数；未声明的字段继续使用
 * 框架默认值，并保留完整的类型检查。
 */
function defineOverridesPreferences(
  overrides: DeepPartial<PreferenceType>,
): DeepPartial<PreferenceType> {
  return overrides;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 创建独立对象，避免运行态修改默认值或项目覆盖对象。 */
function mergePreferences(
  defaults: PreferenceType,
  overrides: DeepPartial<PreferenceType>,
): PreferenceType {
  const mergeRecord = (
    base: Record<string, unknown>,
    patch: Record<string, unknown>,
  ): Record<string, unknown> => {
    const result = structuredClone(base);
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) continue;
      result[key] =
        isPlainRecord(result[key]) && isPlainRecord(value)
          ? mergeRecord(result[key], value)
          : structuredClone(value);
    }
    return result;
  };

  return mergeRecord(
    defaults as unknown as Record<string, unknown>,
    overrides as Record<string, unknown>,
  ) as unknown as PreferenceType;
}

export { defineOverridesPreferences, mergePreferences };
export type { DeepPartial };

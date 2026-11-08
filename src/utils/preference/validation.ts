import { isSupportedLocale } from '@/locales/constants';
import { isValidTimezone } from '@/utils/common/timezone';

import type { PreferenceType } from './preferences';
import { ContentCompactOptions } from './content';
import { HeaderMenuAlignOptions, HeaderModeOptions } from './header';
import { LayoutOptions } from './layout';
import { NavigationStyleOptions } from './navigation';
import { ThemeModeOptions } from './theme';
import { isTransitionPreset } from './transition';

type PreferenceValidator = (value: unknown) => boolean;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isOneOf =
  (values: readonly string[]): PreferenceValidator =>
  (value) =>
    typeof value === 'string' && values.includes(value);

const isNumberInRange =
  (minimum: number, maximum: number) =>
  (value: unknown): boolean =>
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum;

const validators: Record<string, PreferenceValidator> = {
  'app.accessMode': isOneOf(['backend', 'frontend', 'mixed']),
  'app.authPageLayout': isOneOf(['panel-center', 'panel-left', 'panel-right']),
  'app.checkUpdatesInterval': isNumberInRange(1, 60),
  'app.defaultHomePath': (value) =>
    typeof value === 'string' && value.startsWith('/'),
  'app.locale': isSupportedLocale,
  'app.loginExpiredMode': isOneOf(['modal', 'page']),
  'app.preferencesButtonPosition': isOneOf(['floating', 'header']),
  'app.timezone': isValidTimezone,
  'breadcrumb.styleType': isOneOf(['background', 'normal']),
  'content.compact': isOneOf(Object.values(ContentCompactOptions)),
  'content.compactWidth': isNumberInRange(960, 1600),
  'content.padding': isNumberInRange(0, 40),
  'content.paddingBottom': isNumberInRange(0, 40),
  'content.paddingLeft': isNumberInRange(0, 40),
  'content.paddingRight': isNumberInRange(0, 40),
  'content.paddingTop': isNumberInRange(0, 40),
  'header.menuAlign': isOneOf(Object.values(HeaderMenuAlignOptions)),
  'header.mode': isOneOf(Object.values(HeaderModeOptions)),
  'layout.layout': isOneOf(Object.values(LayoutOptions)),
  'navigation.styleType': isOneOf(Object.values(NavigationStyleOptions)),
  'sidebar.width': isNumberInRange(180, 320),
  'tabbar.maxCount': isNumberInRange(0, 30),
  'tabbar.styleType': isOneOf(['brisk', 'card', 'chrome', 'plain']),
  'theme.fontSize': isNumberInRange(15, 22),
  'theme.mode': isOneOf(Object.values(ThemeModeOptions)),
  'theme.primaryColor': (value) =>
    typeof value === 'string' &&
    /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/iu.test(value),
  'theme.radius': isOneOf(['0', '0.25', '0.5', '0.75', '1']),
  'transition.name': isTransitionPreset,
};

function isCompatibleValue(
  path: string,
  value: unknown,
  fallback: unknown,
): boolean {
  const validator = validators[path];
  if (validator) return validator(value);
  if (typeof value !== typeof fallback) return false;
  return typeof value !== 'number' || (Number.isFinite(value) && value >= 0);
}

/**
 * 根据当前偏好模型清理持久化或跨标签页快照。
 *
 * 只复制已知字段，并拒绝类型错误、非法枚举和超出设置面板范围的数值，避免
 * 损坏缓存或旧窗口消息把无效值带入布局与 CSS 计算。
 */
function normalizePreferenceSnapshot(
  base: PreferenceType,
  incoming: unknown,
): PreferenceType {
  // 跨标签页同步传入的是 Vue reactive Proxy，structuredClone 无法直接复制。
  // 偏好模型只包含可持久化基础值，JSON 快照在这里更适合且与存储格式一致。
  const normalized = JSON.parse(JSON.stringify(base)) as PreferenceType;
  if (!isRecord(incoming)) return normalized;

  for (const section of Object.keys(base) as (keyof PreferenceType)[]) {
    const source = incoming[section];
    if (!isRecord(source)) continue;

    const target = normalized[section] as unknown as Record<string, unknown>;
    for (const [key, fallback] of Object.entries(target)) {
      const value = source[key];
      if (isCompatibleValue(`${section}.${key}`, value, fallback)) {
        target[key] = structuredClone(value);
      }
    }
  }

  return normalized;
}

/** 仅在缓存明确来自不兼容的结构版本时执行整体重置。 */
function shouldResetPreferenceStorage(
  persistedVersion: unknown,
  currentVersion: number,
): boolean {
  return persistedVersion !== undefined && persistedVersion !== currentVersion;
}

/** 项目默认偏好首次接管旧缓存或内容发生变化时，重新应用新的项目基线。 */
function shouldApplyPreferenceDefaults(
  persistedSignature: unknown,
  currentSignature: string,
): boolean {
  return persistedSignature !== currentSignature;
}

export {
  normalizePreferenceSnapshot,
  shouldApplyPreferenceDefaults,
  shouldResetPreferenceStorage,
};

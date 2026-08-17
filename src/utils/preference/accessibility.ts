/**
 * 全局视觉辅助配置。
 * 灰色模式、色弱模式。
 */
const VisualAccessibilityPreferenceDefaults = {
  /** 是否开启灰色模式 */
  colorGrayMode: false,
  /** 是否开启色弱模式 */
  colorWeakMode: false,
};

type VisualAccessibilityPreferenceType =
  typeof VisualAccessibilityPreferenceDefaults;

export { VisualAccessibilityPreferenceDefaults };
export type { VisualAccessibilityPreferenceType };

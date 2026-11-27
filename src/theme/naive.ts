import type { MaybeRefOrGetter } from 'vue';

import { computed, toValue } from 'vue';

import { readDesignTokens } from './tokens';

/**
 * naive-ui 的主题注入（ARCHITECTURE.md §3.5）。
 *
 * 外壳固定用 shadcn，只有**生成 naive 产物**时页面才直接用 naive-ui；那时候需要让
 * naive 的主色/圆角与平台 token 一致。naive 的主题是 JS 对象，所以这里在运行时把
 * `src/style.css` 的 CSS 变量读出来映射成 `themeOverrides`：
 *
 * ```vue
 * <!-- App.vue（naive 产物） -->
 * <NConfigProvider :theme="settingStore.isDark ? darkTheme : null" :theme-overrides="themeOverrides">
 * ```
 *
 * ```ts
 * const appearance = useAppearanceVersion();
 * const themeOverrides = useNaiveThemeOverrides(() => settingStore.isDark, appearance);
 * ```
 *
 * 刻意不 `import type { GlobalThemeOverrides } from 'naive-ui'`：模板默认产物不装 naive-ui，
 * 这里返回普通对象，结构上与 naive 的 themeOverrides 兼容；生成 naive 产物后类型会自动对齐。
 */

/**
 * naive 的 `common` 里字号/圆角是一整套**固定刻度**，不是单一基准值：
 * `fontSizeMini/Tiny 12`、`Small/Medium 14`、`Large 15`、`Huge 16`、`borderRadius 3`、
 * `borderRadiusSmall 2`。只写 `fontSize` 改不到按钮（它读 `fontSizeMedium`），
 * 所以这里以 `tokens.fontSize` / `tokens.radiusPx` 为基准按默认比例整体缩放。
 */
const NAIVE_BASE_FONT_SIZE = 14;
const NAIVE_BASE_RADIUS = 3;
const NAIVE_FONT_SCALE = {
  fontSizeMini: 12 / NAIVE_BASE_FONT_SIZE,
  fontSizeTiny: 12 / NAIVE_BASE_FONT_SIZE,
  fontSizeSmall: 14 / NAIVE_BASE_FONT_SIZE,
  fontSizeMedium: 14 / NAIVE_BASE_FONT_SIZE,
  fontSizeLarge: 15 / NAIVE_BASE_FONT_SIZE,
  fontSizeHuge: 16 / NAIVE_BASE_FONT_SIZE,
} as const;

export function useNaiveThemeOverrides(
  isDark: MaybeRefOrGetter<boolean>,
  appearance?: MaybeRefOrGetter<number>,
) {
  return computed(() => {
    // 依赖暗色状态与外观版本号：`.dark` 与 `html` 上的 style 都会改变这些变量的取值。
    void toValue(isDark);
    if (appearance !== undefined) void toValue(appearance);
    const tokens = readDesignTokens();
    const fontSizes = Object.fromEntries(
      Object.entries(NAIVE_FONT_SCALE).map(([name, ratio]) => [
        name,
        `${roundToPixel(tokens.fontSize * ratio)}px`,
      ]),
    );
    return {
      common: {
        borderRadius: `${tokens.radiusPx}px`,
        borderRadiusSmall: `${roundToPixel((tokens.radiusPx / NAIVE_BASE_RADIUS) * 2)}px`,
        errorColor: tokens.danger,
        errorColorHover: tokens.dangerHover,
        errorColorPressed: tokens.dangerPressed,
        fontSize: `${tokens.fontSize}px`,
        ...fontSizes,
        primaryColor: tokens.primary,
        primaryColorHover: tokens.primaryHover,
        primaryColorPressed: tokens.primaryPressed,
        primaryColorSuppl: tokens.primarySuppl,
      },
    };
  });
}

/** 保留一位小数，避免 12.857142857px 这类噪声值写进 CSS。 */
function roundToPixel(value: number): number {
  return Math.round(value * 10) / 10;
}

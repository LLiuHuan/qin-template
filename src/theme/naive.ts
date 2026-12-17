import type { MaybeRefOrGetter } from 'vue';

import { computed, toValue } from 'vue';

import { fontSizeForLibrary, readDesignTokens } from './tokens';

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
 * 所以这里把每个默认值按"库默认值 + 框架增减量"平移（见 `fontSizeForLibrary()`）；
 * 圆角仍按 `tokens.radiusPx` 与默认值的比例缩放。
 *
 * 刻度**逐项显式写**而不是 `Object.fromEntries` 展开：`naive.ts` 刻意不依赖 naive-ui 的
 * 类型（模板默认产物不装它），所以返回对象的形状就是类型来源，用展开会把键抹成
 * `Record<string, string>` 而丢掉 `fontSizeMedium` 这类具体键，产物里接手写类型时会失配。
 */
const NAIVE_FONT_SIZES = {
  fontSizeMini: 12,
  fontSizeTiny: 12,
  fontSizeSmall: 14,
  fontSizeMedium: 14,
  fontSizeLarge: 15,
  fontSizeHuge: 16,
} as const;
const NAIVE_BASE_RADIUS = 3;

export function useNaiveThemeOverrides(
  isDark: MaybeRefOrGetter<boolean>,
  appearance?: MaybeRefOrGetter<number>,
) {
  return computed(() => {
    // 依赖暗色状态与外观版本号：`.dark` 与 `html` 上的 style 都会改变这些变量的取值。
    void toValue(isDark);
    if (appearance !== undefined) void toValue(appearance);
    const tokens = readDesignTokens();
    const font = (base: number) =>
      `${fontSizeForLibrary(base, tokens.fontSize)}px`;
    return {
      common: {
        borderRadius: `${tokens.radiusPx}px`,
        borderRadiusSmall: `${roundToPixel((tokens.radiusPx / NAIVE_BASE_RADIUS) * 2)}px`,
        errorColor: tokens.danger,
        errorColorHover: tokens.dangerHover,
        errorColorPressed: tokens.dangerPressed,
        fontSize: font(NAIVE_FONT_SIZES.fontSizeMedium),
        fontSizeHuge: font(NAIVE_FONT_SIZES.fontSizeHuge),
        fontSizeLarge: font(NAIVE_FONT_SIZES.fontSizeLarge),
        fontSizeMedium: font(NAIVE_FONT_SIZES.fontSizeMedium),
        fontSizeMini: font(NAIVE_FONT_SIZES.fontSizeMini),
        fontSizeSmall: font(NAIVE_FONT_SIZES.fontSizeSmall),
        fontSizeTiny: font(NAIVE_FONT_SIZES.fontSizeTiny),
        primaryColor: tokens.primary,
        primaryColorHover: tokens.primaryHover,
        primaryColorPressed: tokens.primaryPressed,
        primaryColorSuppl: tokens.primarySuppl,
      },
      /*
       * naive 的实心主色按钮把文字写死成 `baseColor`（白），浅主色（橙黄、淡黄）
       * 下对比度不足；这里把主色按钮各态的文字都接到 `--primary-foreground`
       * （setting store 按主色亮度派生的白/深灰）。文字按钮、ghost 按钮用的是
       * `primaryColor` 文本色，保持主色不受影响。
       */
      Button: {
        textColorPrimary: tokens.primaryForeground,
        textColorHoverPrimary: tokens.primaryForeground,
        textColorPressedPrimary: tokens.primaryForeground,
        textColorFocusPrimary: tokens.primaryForeground,
        textColorDisabledPrimary: tokens.primaryForeground,
      },
    };
  });
}

/** 保留一位小数，避免 12.857142857px 这类噪声值写进 CSS。 */
function roundToPixel(value: number): number {
  return Math.round(value * 10) / 10;
}

import { fontSizeForLibrary, readDesignTokens } from './tokens';

/**
 * ant-design-vue / antdv-next 的主题 token（两者的 token 名称一致）。
 *
 * antd 的主题是 JS 对象（`theme.token`），只能运行时注入；暗色不在这里写第二套色值，
 * 而是由调用方选择库自带的 `darkAlgorithm`（见产物里的 `src/App.vue`）。
 *
 * ```ts
 * const themeConfig = computed(() => ({
 *   algorithm: isDark.value ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
 *   token: createAntdThemeTokens(),
 * }));
 * ```
 */
export function createAntdThemeTokens(): Record<string, number | string> {
  const tokens = readDesignTokens();
  return {
    borderRadius: tokens.radiusPx,
    colorError: tokens.danger,
    colorPrimary: tokens.primary,
    colorPrimaryActive: tokens.primaryPressed,
    colorPrimaryHover: tokens.primaryHover,
    // antd 默认正文 14px：跟随框架字号时只平移增减量，框架 16 时仍是 14。
    fontSize: fontSizeForLibrary(14, tokens.fontSize),
  };
}

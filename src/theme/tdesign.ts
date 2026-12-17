import { fontSizeForLibrary, mixHex, readDesignTokens } from './tokens';

/**
 * tdesign-vue-next 的主题注入。
 *
 * TDesign 的皮肤是一组 CSS 变量（`--td-brand-color` 等），所以与 element 一样不需要
 * JS 主题对象：运行时写回 `:root` 即可。暗色不写第二套变量，由调用方在 `html` 上切
 * `theme-mode="dark"`，让库自带的深色变量生效。
 *
 * 两个必须注意的点（2026-11-26 实测）：
 * ① **字号没有 `--td-font-size-base` 这个变量**（库内 0 命中）。组件实际消费的是
 *    `--td-font-size-body-{large,medium,small}`、`--td-font-size-title-large`、
 *    `--td-font-size-headline-medium` 这组成体系的刻度，所以按每个默认值逐个平移
 *    （库默认值 + 框架增减量，见 `fontSizeForLibrary()`；框架 16 时仍是 TDesign 的 14）。
 * ② 圆角同理：组件消费 `--td-radius-{small,default,medium,large}`，`--td-radius-default`
 *    用得最多（111 处），其余也要跟着缩放，否则"按钮圆了、输入框还是 3px"。
 * ③ `--td-brand-color-focus` 的语义是"品牌色的**浅**色那一档"（库默认值就是
 *    `var(--td-brand-color-2)`：亮色 #d9e1ff / 暗色 #173463），用在 `.t-input:focus`
 *    的 `box-shadow: 0 0 0 2px var(--td-brand-color-focus)` 上画 2px 焦点光环。
 *    这里必须从主色混出浅色：若把它写成近主色的实色（例如 12% 白），2px 光环会变成
 *    一条不透明的 2px 实心边，输入框看起来就是"2px 粗边框"。
 */

/** TDesign 默认字号刻度（`es/style/index.css`）——平移的基准。 */
const TD_FONT_SIZES: readonly (readonly [string, number])[] = [
  ['--td-font-size-body-small', 12],
  ['--td-font-size-body-medium', 14],
  ['--td-font-size-body-large', 16],
  ['--td-font-size-title-small', 14],
  ['--td-font-size-title-medium', 16],
  ['--td-font-size-title-large', 18],
  ['--td-font-size-headline-medium', 28],
];
const TD_BASE_RADIUS = 3;
/**
 * 焦点色 = 主色混 80% 白（暗色下混 80% 黑），亮度与 TDesign 默认的 `brand-color-2`
 * 同级；80% 这个比例同时让亮色焦点光环与 naive 的 `#cce1fa` 逐通道一致。
 */
const TD_BRAND_FOCUS_MIX_RATIO = 0.8;
const TD_RADIUS_SCALES: readonly (readonly [string, number])[] = [
  // [变量名, 默认 px]——默认值都以 `--td-radius-default: 3px` 为基准
  ['--td-radius-small', 2],
  ['--td-radius-default', 3],
  ['--td-radius-medium', 6],
  ['--td-radius-large', 9],
];

/**
 * TDesign 产物用 `html[theme-mode="dark"]` 表达暗色（见产物 `App.vue` 的 watch，
 * 它在调用 `applyTDesignTheme()` 之前先写属性）。无 DOM 时按亮色处理。
 */
function isTDesignDarkMode(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.getAttribute('theme-mode') === 'dark';
}

export function createTDesignThemeVars(): Record<string, string> {
  const tokens = readDesignTokens();
  const radiusScale = tokens.radiusPx / TD_BASE_RADIUS;
  const vars: Record<string, string> = {
    '--td-brand-color': tokens.primary,
    '--td-brand-color-active': tokens.primaryPressed,
    '--td-brand-color-focus': mixHex(
      tokens.primary,
      isTDesignDarkMode() ? 'black' : 'white',
      TD_BRAND_FOCUS_MIX_RATIO,
    ),
    '--td-brand-color-hover': tokens.primaryHover,
    '--td-error-color': tokens.danger,
  };
  for (const [name, defaultPx] of TD_FONT_SIZES) {
    vars[name] = `${fontSizeForLibrary(defaultPx, tokens.fontSize)}px`;
  }
  for (const [name, defaultPx] of TD_RADIUS_SCALES) {
    vars[name] = `${roundToPixel(defaultPx * radiusScale)}px`;
  }
  return vars;
}

/** 把品牌 token 写到 `:root`（幂等，外观或暗色变化后可重复调用）。 */
export function applyTDesignTheme(
  root: HTMLElement = document.documentElement,
): void {
  for (const [name, value] of Object.entries(createTDesignThemeVars())) {
    root.style.setProperty(name, value);
  }
}

/** 保留一位小数，避免 12.857142857px 这类噪声值写进 CSS。 */
function roundToPixel(value: number): number {
  return Math.round(value * 10) / 10;
}

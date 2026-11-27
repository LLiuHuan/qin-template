import { readDesignTokens } from './tokens';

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
 *    `--td-font-size-headline-medium` 这组成体系的刻度，所以按比例逐个写。
 * ② 圆角同理：组件消费 `--td-radius-{small,default,medium,large}`，`--td-radius-default`
 *    用得最多（111 处），其余也要跟着缩放，否则"按钮圆了、输入框还是 3px"。
 */

/** TDesign 默认刻度（`es/style/index.css`）——用作等比缩放的基准。 */
const TD_BASE_FONT_SIZE = 14;
const TD_FONT_SCALES: readonly (readonly [string, number, number])[] = [
  // [变量名, 默认 px, 相对 body-medium(14) 的比例基准]
  ['--td-font-size-body-small', 12, 12],
  ['--td-font-size-body-medium', 14, 14],
  ['--td-font-size-body-large', 16, 16],
  ['--td-font-size-title-small', 14, 14],
  ['--td-font-size-title-medium', 16, 16],
  ['--td-font-size-title-large', 18, 18],
  ['--td-font-size-headline-medium', 28, 28],
];
const TD_BASE_RADIUS = 3;
const TD_RADIUS_SCALES: readonly (readonly [string, number])[] = [
  // [变量名, 默认 px]——默认值都以 `--td-radius-default: 3px` 为基准
  ['--td-radius-small', 2],
  ['--td-radius-default', 3],
  ['--td-radius-medium', 6],
  ['--td-radius-large', 9],
];

export function createTDesignThemeVars(): Record<string, string> {
  const tokens = readDesignTokens();
  const fontScale = tokens.fontSize / TD_BASE_FONT_SIZE;
  const radiusScale = tokens.radiusPx / TD_BASE_RADIUS;
  const vars: Record<string, string> = {
    '--td-brand-color': tokens.primary,
    '--td-brand-color-active': tokens.primaryPressed,
    '--td-brand-color-focus': tokens.primarySuppl,
    '--td-brand-color-hover': tokens.primaryHover,
    '--td-error-color': tokens.danger,
  };
  for (const [name, defaultPx] of TD_FONT_SCALES) {
    vars[name] = `${roundToPixel(defaultPx * fontScale)}px`;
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

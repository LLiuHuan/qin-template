/**
 * 设计 token 的**运行时读取**（ARCHITECTURE.md §3.5）。
 *
 * 设计 token 的唯一来源是 `src/style.css` 的 `:root` / `.dark` 变量——换库不换品牌。
 * 但 CSS 变量只能被 CSS 消费，naive-ui / element-plus 的主题是 JS 对象或自有变量名，
 * 所以这个模块负责把 token 读出来交给各库的主题层。
 *
 * 为什么读 CSS 变量而不是在 TS 里维护第二份色值：
 * ① 主色/圆角改一处就够（`--primary` / `--radius`），暗色态自动跟着 `.dark` 走；
 * ② 库自身的组件与 Tailwind 写的布局用同一套色值，不会出现"按钮是品牌蓝、边框是默认灰"。
 */

import { ThemeDefaults } from '@/utils/preference/theme';

/** 读取一个 CSS 变量；SSR / 未挂载时退回兜底值。 */
export function readCssVar(name: string, fallback = ''): string {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

/**
 * 读取一个颜色变量。部分库（naive 的颜色工具）不解析 `oklch()`，
 * 遇到这类值退回兜底色，避免把非法色值塞进库的主题里。
 */
export function readCssColor(name: string, fallback: string): string {
  const value = readCssVar(name);
  if (!value || value.startsWith('oklch(') || value.startsWith('color-mix(')) {
    return fallback;
  }
  return value;
}

/** 圆角 token 是 rem，多数库要 px 数字。 */
export function readRadiusPx(fallback = 8): number {
  const value = readCssVar('--radius');
  if (!value) return fallback;
  const rem = Number.parseFloat(value);
  return Number.isFinite(rem) ? Math.round(rem * 16) : fallback;
}

/** 库侧字号下限，兜住 `--font-size-base` 被写成 `1rem` 之类解析失败的值。 */
const MIN_LIBRARY_FONT_SIZE = 10;

/**
 * 把框架字号换算成目标库自己的字号：`库默认值 + (框架字号 - 框架默认字号)`。
 *
 * 各库的默认正文字号并不相同：element / naive / antd / tdesign 都是 14px，而平台外壳
 * 是 16px（`ThemeDefaults.fontSize`）。所以库侧**不能**直接套用框架字号，否则换库后
 * 业务页整体大一号；库侧只跟随"用户相对框架默认值的增减量"。
 *
 * 例：element 默认 14px，框架默认 16px → 仍是 14px；框架调到 17px → 15px；
 * 调到 15px → 13px。这样"调大一号"在两个体系里都是 +1px，而不是把 14 直接拉成 17。
 */
export function fontSizeForLibrary(
  libraryBase: number,
  frameworkFontSize: number,
): number {
  return Math.max(
    MIN_LIBRARY_FONT_SIZE,
    libraryBase + frameworkFontSize - ThemeDefaults.fontSize,
  );
}

/** 把 hex 往黑/白混一点——多数库只给主色，hover/pressed 要自己算。 */
export function mixHex(
  hex: string,
  target: 'black' | 'white',
  ratio: number,
): string {
  const matched = /^#([\da-f]{6})$/iu.exec(hex);
  if (!matched) return hex;
  const int = Number.parseInt(matched[1], 16);
  const channels = [(int >> 16) & 255, (int >> 8) & 255, int & 255];
  const base = target === 'black' ? 0 : 255;
  const mixed = channels.map((channel) =>
    Math.round(channel + (base - channel) * ratio),
  );
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export interface DesignTokens {
  /** 品牌主色（`--primary`）。 */
  primary: string;
  /**
   * 实心主色面上的前景色（`--primary-foreground`）：深主色为白、极浅主色为深灰。
   * 库的实心主色按钮若把文字写死成白色，应改接这个值。
   */
  primaryForeground: string;
  /** 主色的 hover / pressed / suppl 变体，库通常需要这三个。 */
  primaryHover: string;
  primaryPressed: string;
  primarySuppl: string;
  /** 危险色（`--destructive`）。 */
  danger: string;
  dangerHover: string;
  dangerPressed: string;
  /** 圆角像素值（`--radius`，rem → px）。 */
  radiusPx: number;
  /**
   * **框架**正文字号（`--font-size-base`，缺省 16px，与 `ThemeDefaults.fontSize` 一致）。
   * 库侧不要直接拿它当组件字号，用 `fontSizeForLibrary()` 换算成"库默认值 + 增减量"。
   */
  fontSize: number;
}

/**
 * 读取整套 token。
 * `isDark` 只用来表明"调用方需要在暗色切换时重新读"——变量本身由 `.dark` 覆盖，
 * 因此这里读值时不需要分支，只要在暗色变化后重新调用。
 */
export function readDesignTokens(): DesignTokens {
  const primary = readCssColor('--primary', '#006be6');
  const danger = readCssColor('--destructive', '#e5484d');
  const fontSize = Number.parseFloat(
    readCssVar('--font-size-base', String(ThemeDefaults.fontSize)),
  );
  return {
    danger,
    dangerHover: mixHex(danger, 'white', 0.12),
    dangerPressed: mixHex(danger, 'black', 0.12),
    fontSize: Number.isFinite(fontSize) ? fontSize : ThemeDefaults.fontSize,
    primary,
    primaryForeground: readCssColor('--primary-foreground', '#ffffff'),
    primaryHover: mixHex(primary, 'white', 0.12),
    primaryPressed: mixHex(primary, 'black', 0.12),
    primarySuppl: mixHex(primary, 'white', 0.12),
    radiusPx: readRadiusPx(8),
  };
}

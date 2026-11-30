import { fontSizeForLibrary, readDesignTokens } from './tokens';

/**
 * element-plus 的主题注入（ARCHITECTURE.md §3.5）。
 *
 * element 的主题是**一组 CSS 变量**（`--el-color-primary` 等），所以不需要 JS 对象，
 * 直接在运行时写回 `:root` 即可；暗色态写 `html.dark` 同理。
 *
 * ```ts
 * // App.vue（element 产物）：外观一变就重写，否则改主色/圆角要刷新才生效。
 * const appearance = useAppearanceVersion();
 * watch([appearance, isDark], () => applyElementTheme(), { flush: 'post', immediate: true });
 * ```
 *
 * 也可以把同样的键值写进 `src/style.css` 的 `:root`——两种方式等价，
 * 运行时注入的好处是只维护 `--primary` 一份来源。
 */

/**
 * element 的字号也是一组变量（默认 12/13/14/16/18/20）。
 * 只改 `--el-font-size-base` 的话，消费 `--el-font-size-small/large` 的组件不会跟随，
 * 所以按"库默认值 + 框架增减量"逐个写（见 `fontSizeForLibrary()`）——框架 16 时
 * element 仍是自己的 14，调到 17 时变 15。
 */
const EL_FONT_SIZES: readonly (readonly [string, number])[] = [
  ['--el-font-size-extra-small', 12],
  ['--el-font-size-small', 13],
  ['--el-font-size-base', 14],
  ['--el-font-size-medium', 16],
  ['--el-font-size-large', 18],
  ['--el-font-size-extra-large', 20],
];

export function createElementThemeVars(): Record<string, string> {
  const tokens = readDesignTokens();
  const scale = (ratio: number, target: 'black' | 'white') => {
    const matched = /^#([\da-f]{6})$/iu.exec(tokens.primary);
    if (!matched) return tokens.primary;
    const int = Number.parseInt(matched[1], 16);
    const channels = [(int >> 16) & 255, (int >> 8) & 255, int & 255];
    const base = target === 'black' ? 0 : 255;
    return `#${channels
      .map((channel) =>
        Math.round(channel + (base - channel) * ratio)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
  };

  return {
    '--el-border-radius-base': `${tokens.radiusPx}px`,
    '--el-color-danger': tokens.danger,
    '--el-color-primary': tokens.primary,
    '--el-color-primary-dark-2': scale(0.2, 'black'),
    '--el-color-primary-light-3': scale(0.3, 'white'),
    '--el-color-primary-light-5': scale(0.5, 'white'),
    '--el-color-primary-light-7': scale(0.7, 'white'),
    '--el-color-primary-light-8': scale(0.8, 'white'),
    '--el-color-primary-light-9': scale(0.9, 'white'),
    ...Object.fromEntries(
      EL_FONT_SIZES.map(([name, base]) => [
        name,
        `${fontSizeForLibrary(base, tokens.fontSize)}px`,
      ]),
    ),
  };
}

/** 把 element 主题变量写到 `:root`（或传入的根元素）。 */
export function applyElementTheme(
  root: HTMLElement = document.documentElement,
): void {
  const vars = createElementThemeVars();
  for (const [name, value] of Object.entries(vars)) {
    root.style.setProperty(name, value);
  }
}

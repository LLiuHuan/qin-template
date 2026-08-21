/**
 * 主题模式。
 */
const ThemeModeOptions = {
  Auto: 'auto',
  Dark: 'dark',
  Light: 'light',
} as const;

/**
 * 内置主题色。
 *
 * 使用标准 CSS 颜色值，运行时会写入 shadcn-ui 的 --primary 等语义变量。
 * 业务项目可以继续扩充该列表，无需修改组件代码。
 */
const ThemeColorPresets = [
  { label: 'themeColor.default', value: '#006be6' },
  { label: 'themeColor.violet', value: '#7166f0' },
  { label: 'themeColor.cherry', value: '#e84a5f' },
  { label: 'themeColor.orange', value: '#f59e0b' },
  { label: 'themeColor.sky', value: '#0ea5e9' },
  { label: 'themeColor.rose', value: '#e11d48' },
  { label: 'themeColor.lemon', value: '#10b981' },
  { label: 'themeColor.emerald', value: '#059669' },
] as const;

const ThemeDefaults = {
  /** 主题模式。 */
  mode: ThemeModeOptions.Auto as ThemeModeType,
  /** 是否使用 Art Design 风格的简洁外观。 */
  simpleMode: false,
  /** 品牌主题色。 */
  primaryColor: ThemeColorPresets[0].value as ThemeColorType,
  /** 全局圆角倍率，单位 rem。 */
  radius: '0.5',
  /** 根字号，单位 px。 */
  fontSize: 16,
  /** 顶栏使用深色外观。 */
  semiDarkHeader: false,
  /** 主侧栏使用深色外观。 */
  semiDarkSidebar: false,
  /** 双列布局的次级侧栏使用深色外观。 */
  semiDarkSidebarSub: false,
};

type ThemeModeType = (typeof ThemeModeOptions)[keyof typeof ThemeModeOptions];
/** 允许内置色之外的标准十六进制颜色，供颜色选择器写入自定义主题色。 */
type ThemeColorType = `#${string}`;
type ThemeType = typeof ThemeDefaults;

export { ThemeColorPresets, ThemeDefaults, ThemeModeOptions };

export type { ThemeColorType, ThemeModeType, ThemeType };

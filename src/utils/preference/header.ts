/**
 * 顶栏菜单位置。
 */
const HeaderMenuAlignOptions = {
  Center: 'center',
  End: 'end',
  Start: 'start',
} as const;

/**
 * 顶栏显示模式。
 */
const HeaderModeOptions = {
  Auto: 'auto',
  AutoScroll: 'auto-scroll',
  Fixed: 'fixed',
  Static: 'static',
} as const;

/**
 * 顶栏配置。
 */
const HeaderDefaults = {
  /** 顶栏是否启用 */
  enable: true,
  /** 顶栏高度 */
  height: 50,
  /** 顶栏是否隐藏，css 隐藏 */
  hidden: false,
  /** 顶栏菜单位置 */
  menuAlign: HeaderMenuAlignOptions.Start as HeaderMenuAlignType,
  /** header 显示模式 */
  mode: HeaderModeOptions.Fixed as HeaderModeType,
};

type HeaderType = typeof HeaderDefaults;
type HeaderMenuAlignType =
  (typeof HeaderMenuAlignOptions)[keyof typeof HeaderMenuAlignOptions];
type HeaderModeType =
  (typeof HeaderModeOptions)[keyof typeof HeaderModeOptions];

export { HeaderDefaults, HeaderMenuAlignOptions, HeaderModeOptions };
export type { HeaderType, HeaderMenuAlignType, HeaderModeType };

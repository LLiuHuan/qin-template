const NavigationStyleOptions = {
  Plain: 'plain',
  Rounded: 'rounded',
} as const;

/** 导航菜单行为配置。 */
const NavigationDefaults = {
  /** 同级菜单是否保持单一展开项。 */
  accordion: true,
  /** 混合布局下是否拆分顶栏与侧栏菜单。 */
  split: true,
  /** 菜单项视觉风格。 */
  styleType: NavigationStyleOptions.Rounded as NavigationStyleType,
};

type NavigationStyleType =
  (typeof NavigationStyleOptions)[keyof typeof NavigationStyleOptions];
type NavigationType = typeof NavigationDefaults;

export { NavigationDefaults, NavigationStyleOptions };
export type { NavigationStyleType, NavigationType };

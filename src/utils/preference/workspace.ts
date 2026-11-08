/** 面包屑导航配置。 */
const BreadcrumbDefaults = {
  enable: true,
  hideOnlyOne: false,
  showHome: false,
  showIcon: true,
  styleType: 'normal' as 'background' | 'normal',
};

/** 多页签栏配置。 */
const TabbarDefaults = {
  draggable: true,
  enable: true,
  height: 40,
  keepAlive: true,
  /** 0 表示不限制标签数量。 */
  maxCount: 0,
  middleClickToClose: false,
  persist: true,
  showIcon: true,
  showMaximize: true,
  showMore: true,
  showRefresh: true,
  styleType: 'chrome' as 'brisk' | 'card' | 'chrome' | 'plain',
  /** 关闭当前标签后返回最近访问的标签。 */
  visitHistory: true,
  wheelable: true,
};

/** 框架全局工具配置。 */
const WidgetDefaults = {
  /** 是否显示全屏按钮。 */
  fullscreen: true,
  /** 是否显示全局搜索。 */
  globalSearch: true,
  /** 是否显示语言切换。 */
  languageToggle: true,
  /** 是否显示锁屏入口。 */
  lockScreen: true,
  /** 是否显示通知入口。 */
  notification: false,
  /** 是否显示页面刷新按钮。 */
  refresh: true,
  /** 是否显示侧栏折叠按钮。 */
  sidebarToggle: true,
  /** 是否显示明暗主题切换。 */
  themeToggle: true,
  /** 是否显示时区入口。 */
  timezone: true,
};

/** 版权区配置。 */
const CopyrightDefaults = {
  /** 版权主体名称。 */
  companyName: 'Qin Admin',
  /** 版权年份。 */
  date: '2026',
  /** 是否显示版权信息。 */
  enable: true,
  /** 是否在偏好设置中显示版权配置。 */
  settingShow: true,
};

type BreadcrumbType = typeof BreadcrumbDefaults;
type CopyrightType = typeof CopyrightDefaults;
type TabbarType = typeof TabbarDefaults;
type WidgetType = typeof WidgetDefaults;

export {
  BreadcrumbDefaults,
  CopyrightDefaults,
  TabbarDefaults,
  WidgetDefaults,
};
export type { BreadcrumbType, CopyrightType, TabbarType, WidgetType };

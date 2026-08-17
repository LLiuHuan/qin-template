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
  fullscreen: true,
  globalSearch: true,
  languageToggle: true,
  lockScreen: true,
  notification: true,
  refresh: true,
  sidebarToggle: true,
  themeToggle: true,
  timezone: true,
};

/** 版权区配置。 */
const CopyrightDefaults = {
  companyName: 'Qin Admin',
  date: '2026',
  enable: true,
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

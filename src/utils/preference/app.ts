/**
 * 权限路由来源。
 *
 * frontend 表示使用前端静态路由，backend 表示由后端返回菜单和路由数据。
 */
const AccessModeOptions = {
  Backend: 'backend',
  Frontend: 'frontend',
} as const;

/**
 * 应用基础偏好。
 *
 * 与布局、顶栏、侧栏等视觉配置分开维护，避免单个配置对象持续膨胀。
 */
const AppDefaults = {
  /** 权限路由来源。 */
  accessMode: AccessModeOptions.Frontend as AccessModeType,
  /** 是否显示版本更新检查。 */
  enableCheckUpdates: true,
  /** 版本更新轮询间隔，单位为分钟。 */
  checkUpdatesInterval: 1,
  /** 是否允许复制偏好配置。 */
  enableCopyPreferences: true,
  /** 偏好设置页签导航是否吸顶。 */
  enableStickyPreferencesNavigationBar: true,
  /** 当前语言。 */
  locale: 'zh-CN',
  /** 应用名称。 */
  name: 'Qin Admin',
  /** 是否根据当前路由动态更新页面标题。 */
  dynamicTitle: true,
  /** 当前时区。 */
  timezone: 'Asia/Shanghai',
  /** 是否显示全局水印。 */
  watermark: false,
  /** 水印内容。 */
  watermarkContent: 'Qin Admin',
};

type AccessModeType =
  (typeof AccessModeOptions)[keyof typeof AccessModeOptions];
type AppPreferenceType = typeof AppDefaults;

export { AccessModeOptions, AppDefaults };
export type { AccessModeType, AppPreferenceType };

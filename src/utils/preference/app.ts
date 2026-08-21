/**
 * 应用基础偏好。
 *
 * 与布局、顶栏、侧栏等视觉配置分开维护，避免单个配置对象持续膨胀。
 */
const AppDefaults = {
  /** 登录、注册等认证页面的表单面板位置。 */
  authPageLayout: 'panel-right' as
    | 'panel-center'
    | 'panel-left'
    | 'panel-right',
  /** 是否显示版本更新检查。 */
  enableCheckUpdates: true,
  /** 版本更新轮询间隔，单位为分钟。 */
  checkUpdatesInterval: 1,
  /** 是否允许复制偏好配置。 */
  enableCopyPreferences: true,
  /** 偏好设置页签导航是否吸顶。 */
  enableStickyPreferencesNavigationBar: true,
  /** 偏好设置入口位置。 */
  preferencesButtonPosition: 'floating' as 'floating' | 'header',
  /** 当前语言。 */
  locale: 'zh-CN' as App.I18n.LangType,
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

type AppPreferenceType = typeof AppDefaults;

export { AppDefaults };
export type { AppPreferenceType };

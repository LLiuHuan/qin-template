/**
 * 应用基础偏好。
 *
 * 与布局、顶栏、侧栏等视觉配置分开维护，避免单个配置对象持续膨胀。
 */
const AppDefaults = {
  /**
   * 菜单权限来源：前端路由、后端菜单接口，或二者合并。
   *
   * 使用 mixed：后端 /menu/all 决定系统管理的菜单、标题、图标与顺序，
   * 本地路由只补齐组件实现并保留模板自带的仪表盘等页面。
   * 纯 backend 会移除本地仪表盘路由，导致默认首页 /dashboard/overview 不存在。
   */
  accessMode: 'mixed' as 'backend' | 'frontend' | 'mixed',
  /** 登录、注册等认证页面的表单面板位置。 */
  authPageLayout: 'panel-right' as
    | 'panel-center'
    | 'panel-left'
    | 'panel-right',
  /** 是否显示版本更新检查。 */
  enableCheckUpdates: true,
  /** 版本更新轮询间隔，单位为分钟。 */
  checkUpdatesInterval: 5,
  /** 是否允许复制偏好配置。 */
  enableCopyPreferences: true,
  /** 401 后是否尝试使用 HttpOnly Cookie 中的 refresh token 自动续期。 */
  enableRefreshToken: false,
  /** 偏好设置页签导航是否吸顶。 */
  enableStickyPreferencesNavigationBar: true,
  /** 偏好设置入口位置。 */
  preferencesButtonPosition: 'floating' as 'floating' | 'header',
  /** 当前语言。 */
  locale: 'zh-CN' as App.I18n.LangType,
  /** 登录成功且没有 redirect 参数时进入的默认页面。 */
  defaultHomePath: '/dashboard/overview',
  /** 登录失效后跳转登录页，或留在当前页显示重新登录提示。 */
  loginExpiredMode: 'page' as 'modal' | 'page',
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

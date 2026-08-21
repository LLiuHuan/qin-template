/** 全局快捷键配置。 */
const ShortcutDefaults = {
  /** 是否启用全局快捷键。 */
  enable: true,
  /** 按 Escape 时是否关闭当前浮层。 */
  globalEscape: false,
  /** 是否启用锁屏快捷键。 */
  globalLockScreen: true,
  /** 是否启用退出登录快捷键。 */
  globalLogout: true,
  /** 是否启用打开偏好设置快捷键。 */
  globalPreferences: true,
  /** 是否启用全局搜索快捷键。 */
  globalSearch: true,
};

type ShortcutType = typeof ShortcutDefaults;

export { ShortcutDefaults };
export type { ShortcutType };

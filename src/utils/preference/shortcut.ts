/** 全局快捷键配置。 */
const ShortcutDefaults = {
  enable: true,
  globalEscape: false,
  globalLockScreen: true,
  globalLogout: true,
  globalPreferences: true,
  globalSearch: true,
};

type ShortcutType = typeof ShortcutDefaults;

export { ShortcutDefaults };
export type { ShortcutType };

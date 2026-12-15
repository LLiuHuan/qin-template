/**
 * 顶栏小部件布局。
 *
 * 排序与归属数据只保存 key 数组，渲染层按 key 决定具体组件与可用性：
 * 偏好存储不感知 Vue 组件，升级新增部件时只需扩展这里的 key 列表，
 * 旧快照会按默认顺序自动补齐缺失项。
 */

/** 参与顶栏排序的小部件，顺序即默认渲染顺序。 */
const WIDGET_KEYS = [
  'globalSearch',
  'refresh',
  'fullscreen',
  'languageToggle',
  'timezone',
  'notification',
  'preferences',
  'themeToggle',
] as const;

/**
 * 允许收进用户下拉菜单的小部件。
 *
 * notification 依赖右上角弹层、languageToggle/timezone 需要二级选择菜单，
 * 平铺进用户菜单会破坏交互层级，因此本轮不支持转移。
 */
const WIDGET_USER_MENU_KEYS = [
  'globalSearch',
  'refresh',
  'fullscreen',
  'themeToggle',
  'preferences',
] as const;

type WidgetKey = (typeof WIDGET_KEYS)[number];
type WidgetUserMenuKey = (typeof WIDGET_USER_MENU_KEYS)[number];

const widgetKeySet: ReadonlySet<string> = new Set<string>(WIDGET_KEYS);
const widgetUserMenuKeySet: ReadonlySet<string> = new Set<string>(
  WIDGET_USER_MENU_KEYS,
);

/**
 * 规范化保存的排序：过滤未知 key、去重，再按 WIDGET_KEYS 默认顺序补齐缺失项。
 * 空数组与 undefined 都会得到完整默认顺序，保证升级后的新部件自动出现。
 */
function normalizeWidgetOrder(
  order: readonly string[] | undefined,
): WidgetKey[] {
  const normalized: WidgetKey[] = [];
  const seen = new Set<WidgetKey>();

  for (const key of order ?? []) {
    if (!widgetKeySet.has(key)) continue;
    const widgetKey = WIDGET_KEYS.find((item) => item === key);
    if (!widgetKey || seen.has(widgetKey)) continue;
    seen.add(widgetKey);
    normalized.push(widgetKey);
  }

  for (const key of WIDGET_KEYS) {
    if (!seen.has(key)) normalized.push(key);
  }

  return normalized;
}

/** 规范化用户菜单归属：过滤不可转移的 key 并去重。 */
function normalizeWidgetUserMenu(
  keys: readonly string[] | undefined,
): WidgetUserMenuKey[] {
  const normalized: WidgetUserMenuKey[] = [];
  const seen = new Set<WidgetUserMenuKey>();

  for (const key of keys ?? []) {
    if (!widgetUserMenuKeySet.has(key)) continue;
    const menuKey = WIDGET_USER_MENU_KEYS.find((item) => item === key);
    if (!menuKey || seen.has(menuKey)) continue;
    seen.add(menuKey);
    normalized.push(menuKey);
  }

  return normalized;
}

/** 判断某个顶栏部件是否被收进了用户下拉菜单。 */
function isWidgetInUserMenu(key: string, userMenu: readonly string[]): boolean {
  return normalizeWidgetUserMenu(userMenu).some((item) => item === key);
}

export {
  WIDGET_KEYS,
  WIDGET_USER_MENU_KEYS,
  isWidgetInUserMenu,
  normalizeWidgetOrder,
  normalizeWidgetUserMenu,
};
export type { WidgetKey, WidgetUserMenuKey };

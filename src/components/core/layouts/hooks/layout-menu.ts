import type { FrameworkMenu } from '../menu';

/** 清理隐藏菜单并按 order 递归排序，保证所有布局获得一致的数据。 */
export function normalizeMenus(menus: FrameworkMenu[]): FrameworkMenu[] {
  return menus
    .filter((item) => !item.hide)
    .toSorted((current, next) => (current.order ?? 0) - (next.order ?? 0))
    .map((item) => ({
      ...item,
      children: item.children ? normalizeMenus(item.children) : undefined,
    }));
}

/** 在完整菜单树中查找指定路径。 */
export function findMenuByPath(
  menus: FrameworkMenu[],
  path: string,
): FrameworkMenu | undefined {
  for (const menu of menus) {
    if (menu.path === path) return menu;
    const child = menu.children
      ? findMenuByPath(menu.children, path)
      : undefined;
    if (child) return child;
  }
}

/** 查找指定路径所属的当前层级菜单，主要用于一级菜单与双列菜单定位。 */
export function findTopMenuByPath(
  menus: FrameworkMenu[],
  path: string,
): FrameworkMenu | undefined {
  for (const menu of menus) {
    if (menu.path === path || findMenuByPath(menu.children ?? [], path)) {
      return menu;
    }
  }
}

/** 目录菜单没有独立页面时，递归选择第一个可导航叶子节点。 */
export function pickNavigableMenu(menu: FrameworkMenu): FrameworkMenu {
  return menu.children?.length ? pickNavigableMenu(menu.children[0]) : menu;
}

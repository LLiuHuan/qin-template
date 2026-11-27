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

/**
 * 在完整菜单树中查找指定路径，返回**最具体**的那个节点。
 *
 * 必须先查子级再查自身：后端下发的菜单里，目录 `path: '/system'` 与其默认子页
 * （`path: ''`，注册后完整路径同样是 `/system`）会形成两个同地址节点。若先命中
 * 父节点，调用方会把真正的可导航子页当成"不可导航的目录"而丢弃点击。
 */
export function findMenuByPath(
  menus: FrameworkMenu[],
  path: string,
): FrameworkMenu | undefined {
  for (const menu of menus) {
    const child = menu.children
      ? findMenuByPath(menu.children, path)
      : undefined;
    if (child) return child;
    if (menu.path === path) return menu;
  }
  return undefined;
}

/**
 * 查找指定路径所属的**一级**菜单（一级菜单高亮、双列布局定位用）。
 *
 * 与 `findMenuByPath` 的"取最具体节点"相反，这里必须返回顶层节点：目录与其
 * 默认子页同地址时返回子页会让调用方拿到一个不是一级菜单的节点。
 */
export function findTopMenuByPath(
  menus: FrameworkMenu[],
  path: string,
): FrameworkMenu | undefined {
  for (const menu of menus) {
    if (menu.path === path || findMenuByPath(menu.children ?? [], path)) {
      return menu;
    }
  }
  return undefined;
}

/** 目录菜单没有独立页面时，递归选择第一个可导航叶子节点。 */
export function pickNavigableMenu(menu: FrameworkMenu): FrameworkMenu {
  return menu.children?.length ? pickNavigableMenu(menu.children[0]) : menu;
}

/**
 * 解析当前路由对应的菜单上下文（一级菜单 + 双列二级菜单）。
 *
 * 关键点是**菜单外页面不能改变上下文**：个人中心、异常页等 `isHide` 路由不在
 * 菜单树里，若回落到第一个菜单，双列布局的第二列会切到无关分组；第一个菜单
 * 恰好没有子项时整列直接消失。因此未命中时保留上一次命中的分组，只有当它
 * 已不在菜单里（例如权限变化后菜单重建）才回落到第一个。
 */
export function resolveActiveMenuContext(
  menus: FrameworkMenu[],
  activePath: string,
  currentTopPath: string,
  currentRailPath: string,
  useRail: boolean,
): { railPath: string; topPath: string } {
  const topMenu = findTopMenuByPath(menus, activePath);
  let topPath = topMenu?.path;

  if (!topPath) {
    const stillAvailable = menus.some((item) => item.path === currentTopPath);
    topPath = stillAvailable ? currentTopPath : (menus[0]?.path ?? '');
  }

  if (!useRail || !topPath) return { railPath: '', topPath };

  const railCandidates =
    menus.find((item) => item.path === topPath)?.children ?? [];
  const railMenu = findTopMenuByPath(railCandidates, activePath);
  let railPath = railMenu?.path;

  if (!railPath) {
    const stillAvailable = railCandidates.some(
      (item) => item.path === currentRailPath,
    );
    railPath = stillAvailable
      ? currentRailPath
      : (railCandidates[0]?.path ?? '');
  }

  return { railPath, topPath };
}

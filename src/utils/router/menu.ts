import type { RouteRecordRaw } from 'vue-router';

import type { FrameworkMenu } from '@/components/core/layouts/menu';
import { $t, $te } from '@/locales';

/**
 * 将 Vue Router 路由转换为框架菜单。
 *
 * 这里只处理展示数据，不负责权限过滤。权限路由完成过滤和动态注册后，
 * 再调用该方法即可得到与当前用户权限一致的菜单树。
 *
 * 隐藏语义：
 * - `meta.isHide`：整棵子树都不进菜单（路由仍可访问）；
 * - `meta.hideInMenu`：只隐藏节点自身，有子路由时把子路由提升到当前层级，
 *   路由本身仍照常注册、可访问；两者同时设置时 `isHide` 优先；
 * - `meta.hideChildrenInMenu`：只隐藏子级、保留自身可点击（与 `hideInMenu`
 *   隐藏自身相反），用于「有子页面但菜单只展示父入口」的场景。
 */
function routesToMenus(routes: readonly RouteRecordRaw[]): FrameworkMenu[] {
  return routesToMenusAt(routes);
}

/**
 * @param parentPath 已解析的父路由绝对路径，用于把子路由的相对 path 拼成完整地址；
 *   顶层路由省略。注意不要用空串判断"没有父级"，父路由 path 本身也可能为空串。
 */
function routesToMenusAt(
  routes: readonly RouteRecordRaw[],
  parentPath?: string,
): FrameworkMenu[] {
  return routes
    .filter((route) => !route.meta?.isHide)
    .flatMap((route) => {
      const routePath =
        parentPath === undefined
          ? route.path
          : resolveRoutePath(parentPath, route.path);

      // hideInMenu 只隐藏自身：没有子路由就整条丢弃，有子路由则提升到当前层级。
      // 子路由仍走本函数，因此嵌套的 hideInMenu 会被逐层展开。
      if (route.meta?.hideInMenu) {
        return route.children?.length
          ? routesToMenusAt(route.children, routePath)
          : [];
      }

      const externalPath = route.meta?.href;
      const path = externalPath ?? routePath;
      const children = route.children?.length
        ? routesToMenusAt(route.children, routePath)
        : undefined;

      const menu: FrameworkMenu = {
        key: route.name ? String(route.name) : path,
        name: resolveMenuTitle(route.meta?.title ?? route.name ?? path),
        path,
        icon: route.meta?.icon as string | undefined,
        badge: route.meta?.badge as number | string | undefined,
        order: route.meta?.order as number | undefined,
        openInNewWindow:
          (route.meta?.openInNewWindow as boolean | undefined) ??
          Boolean(externalPath),
        children,
      };

      // 隐藏子级 ≠ 隐藏自身：菜单管理里勾选「隐藏子级」后，父入口仍需保留并可点击，
      // 只是不再展开子菜单。因此这里在计算完 children（含 hideInMenu 提升）后清空它；
      // 若父路由同时设置了 hideInMenu，上面已按提升语义提前返回，本行不会生效，
      // 与「hideInMenu 优先于 hideChildrenInMenu」的约定一致。
      if (route.meta?.hideChildrenInMenu) menu.children = undefined;

      return [menu];
    })
    .filter((menu) => menu.path && (menu.name || menu.children?.length));
}

function resolveMenuTitle(title: unknown): string {
  const value = String(title);
  return $te(value) ? $t(value) : value;
}

/** 将子路由的相对地址解析为可直接跳转的完整地址。 */
function resolveRoutePath(parentPath: string, childPath: string): string {
  // 空路径表示父路由自身的首页，菜单跳转地址就是父路由地址。
  if (!childPath) return parentPath || '/';
  if (childPath.startsWith('/')) return childPath;
  const normalizedParent = parentPath.endsWith('/')
    ? parentPath.slice(0, -1)
    : parentPath;
  return `${normalizedParent}/${childPath}`.replaceAll(/\/+/g, '/');
}

export { routesToMenus };

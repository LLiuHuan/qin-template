import type { RouteRecordRaw } from 'vue-router';

import type { FrameworkMenu } from '@/components/core/layouts/menu';
import { $t, $te } from '@/locales';

/**
 * 将 Vue Router 路由转换为框架菜单。
 *
 * 这里只处理展示数据，不负责权限过滤。权限路由完成过滤和动态注册后，
 * 再调用该方法即可得到与当前用户权限一致的菜单树。
 */
function routesToMenus(routes: readonly RouteRecordRaw[]): FrameworkMenu[] {
  return routes
    .filter((route) => !route.meta?.isHide)
    .map((route) => {
      const routePath = String(route.path);
      const externalPath = route.meta?.href;
      const path = String(externalPath ?? routePath);
      const children = route.children?.length
        ? routesToMenus(
            route.children.map((child) => ({
              ...child,
              path: resolveRoutePath(routePath, child.path),
            })),
          )
        : undefined;

      return {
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

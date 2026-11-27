import type { RouteLocationNormalizedLoaded } from 'vue-router';

type MatchedRoutes = RouteLocationNormalizedLoaded['matched'];

interface BreadcrumbRouteSource {
  matched: MatchedRoutes;
  meta: RouteLocationNormalizedLoaded['meta'];
}

interface BreadcrumbRouteResolver {
  (path: string): { matched: MatchedRoutes };
}

/**
 * 解析用于渲染当前面包屑的路由匹配记录。
 *
 * 默认直接用当前路由的 `matched`。对于"列表页 → 详情页"这种详情页不进菜单的场景，
 * 详情页可以把 `meta.activePath` 指回列表页，并打开 `meta.breadcrumbUseActivePath`，
 * 此时面包屑会变成「列表页 → 详情页」，而不是只剩详情页自己。
 *
 * 规则：
 * - 未开启该开关、或 `activePath` 解析不出任何匹配时，退回当前 `matched`（不抛错，不空面包屑）；
 * - 开启后用 activePath 的匹配做前缀，再接上当前路由里"没出现过"的部分；
 * - 去重按 `name ?? 匹配对象本身`：同名路由只保留先出现的一次，但没有名字的匹配
 *   （父子同 path 的 index 子路由）是两个不同对象，必须都保留，否则会把默认子页吃掉。
 */
export function resolveBreadcrumbMatches(
  route: BreadcrumbRouteSource,
  resolveRoute: BreadcrumbRouteResolver,
): MatchedRoutes {
  const { activePath, breadcrumbUseActivePath } = route.meta;

  if (!breadcrumbUseActivePath || !activePath) {
    return route.matched;
  }

  const activeMatches = resolveRoute(activePath).matched;
  if (activeMatches.length === 0) {
    return route.matched;
  }

  const seen = new Set<unknown>(
    activeMatches.map((match) => match.name ?? match),
  );
  const currentMatches = route.matched.filter((match) => {
    const key = match.name ?? match;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return [...activeMatches, ...currentMatches];
}

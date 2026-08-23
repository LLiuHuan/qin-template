import type { RouteLocationRaw, Router } from 'vue-router';

import { axios } from '@/utils/request';
import { AuthRequestError } from '@/api/core/auth';
import { useAccessStore } from '@/store/modules/access';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import { resolveInternalRoute } from '@/utils/router/navigation';
import { initializeAccess } from '../core/access-initializer';

const LOGIN_PATH = '/auth/login';
const FORBIDDEN_PATH = '/exception/403';
const SERVER_ERROR_PATH = '/exception/500';

function getErrorStatus(error: unknown): number | undefined {
  if (error instanceof AuthRequestError) return error.status;
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

function createLoginLocation(
  fullPath: string,
  defaultHomePath: string,
): RouteLocationRaw {
  return {
    path: LOGIN_PATH,
    query: fullPath === defaultHomePath ? undefined : { redirect: fullPath },
    replace: true,
  };
}

function clearInvalidSession(): void {
  useSessionStore().clearSession();
  useTabbarStore().clearTabs();
}

/**
 * 生产访问守卫。
 *
 * 默认拒绝未认证访问；登录用户首次进入业务页时初始化动态路由；认证失败、
 * 权限不足和未知异常分别进入登录页、403 和 500，避免失败后重复导航。
 */
export function setupAccessGuard(router: Router): void {
  router.beforeEach(async (to) => {
    const { preferences } = useSettingStore();
    const defaultHomePath = resolveInternalRoute(
      preferences.app.defaultHomePath,
    );
    const accessStore = useAccessStore();
    const sessionStore = useSessionStore();
    const ignoreAccess = to.matched.some((record) => record.meta.ignoreAccess);
    const guestOnly = to.matched.some((record) => record.meta.guestOnly);

    if (ignoreAccess) return true;

    if (!accessStore.accessToken) {
      // 与 qin-admin 一致采用默认拒绝：除核心白名单外，所有页面都必须登录。
      return guestOnly
        ? true
        : createLoginLocation(to.fullPath, defaultHomePath);
    }

    if (guestOnly) {
      const homePath = resolveInternalRoute(
        sessionStore.user?.homePath,
        defaultHomePath,
      );
      return {
        path: resolveInternalRoute(to.query.redirect, homePath),
        replace: true,
      };
    }

    if (accessStore.isAccessChecked) return true;

    try {
      if (!(await initializeAccess(router))) return false;
      // 首次导航可能先匹配到 404，注册权限路由后必须使用原参数重新解析。
      return {
        path: to.path,
        query: to.query,
        hash: to.hash,
        replace: true,
      };
    } catch (error) {
      const status = getErrorStatus(error);
      if (status === 401) {
        clearInvalidSession();
        return createLoginLocation(to.fullPath, defaultHomePath);
      }
      if (status === 403) clearInvalidSession();
      console.error('Failed to initialize access routes:', error);
      return {
        path: status === 403 ? FORBIDDEN_PATH : SERVER_ERROR_PATH,
        query: { redirect: to.fullPath },
        replace: true,
      };
    }
  });
}

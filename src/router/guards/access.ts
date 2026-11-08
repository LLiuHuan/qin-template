import type { RouteLocationRaw, Router } from 'vue-router';

import { axios, isForbiddenError, isUnauthorizedError } from '@/utils/request';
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

/**
 * 归一化认证类错误的 HTTP 语义。
 *
 * 后端中间件用 HTTP 200 + 业务码拒绝请求，若只看 HTTP 状态会把「登录失效」
 * 误判成服务端故障并落到 500 页面；这里把业务码 61/62 映射成 401/403。
 */
function getErrorStatus(error: unknown): number | undefined {
  if (isUnauthorizedError(error)) return 401;
  if (isForbiddenError(error)) return 403;
  if (error instanceof AuthRequestError) return error.status;
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

type AccessFailureReason = 'internal' | 'network' | 'server';

/**
 * 区分三类失败：拿不到响应是网络故障，有 HTTP 状态是服务端故障，其余（例如动态路由
 * 注册时发现重复名称）是客户端错误。
 *
 * 之前把「非 axios 错误」也归为网络故障，于是路由注册失败会显示「无法连接到服务端」，
 * 把排查方向直接带偏，因此这里单独给出 internal。
 * Distinguish three failure classes: no response means a network fault, an HTTP status means a
 * server fault, and anything else (such as a duplicate route name during registration) is a client
 * error. Non-axios errors used to be reported as network faults, which misdirected diagnosis.
 */
function resolveFailureReason(error: unknown): AccessFailureReason {
  if (axios.isAxiosError(error)) {
    return error.response ? 'server' : 'network';
  }
  if (error instanceof AuthRequestError) {
    return error.status === undefined ? 'network' : 'server';
  }
  return 'internal';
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
      // 403 是「已登录但没权限」，不清会话；清掉反而会把可用的登录态赶回登录页。
      // A 403 means authenticated-but-forbidden, so keep the session; clearing it would only bounce the user back to login.
      console.error('Failed to initialize access routes:', error);
      return {
        path: status === 403 ? FORBIDDEN_PATH : SERVER_ERROR_PATH,
        query: {
          // 失败原因决定用户该做什么：网络故障要确认服务是否在运行，服务端故障稍后重试，
          // 客户端错误则只能刷新或反馈控制台信息。
          reason: status === 403 ? 'server' : resolveFailureReason(error),
          redirect: to.fullPath,
        },
        replace: true,
      };
    }
  });
}

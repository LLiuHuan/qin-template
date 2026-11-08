import type { RouteRecordRaw, Router } from 'vue-router';

import { acceptHMRUpdate, defineStore } from 'pinia';

import {
  localStg,
  sessionStg,
  storageLocalKeys,
  storageSessionKeys,
} from '@/utils/storage';
import {
  clearAccessRoutes,
  replaceAccessRoutes,
} from '@/router/core/access-route-registry';

interface AccessState {
  /** 当前登录 access token。 */
  accessToken: string | null;
  /** 后端返回的权限码。 */
  accessCodes: string[];
  /** 权限过滤后动态注册的路由。 */
  accessRoutes: RouteRecordRaw[];
  /** 是否已经完成当前会话的权限初始化。 */
  isAccessChecked: boolean;
  /** 是否展示登录过期提示，而不是立即跳转登录页。 */
  loginExpired: boolean;
  /** 登录上下文版本，用于废弃退出或切换账号前发起的异步任务。 */
  sessionVersion: number;
}

/**
 * 访问控制状态。
 *
 * token 和权限计算结果放在同一个 Store；sessionStore 只维护用户资料，并通过
 * 此 Store 读取 token，避免两个 Store 同时保存 token 后产生状态分叉。
 */
export const useAccessStore = defineStore('accessStore', {
  actions: {
    /** 校验并注册动态路由，成功后再提交权限状态。 */
    applyAccess(router: Router, routes: RouteRecordRaw[]): void {
      replaceAccessRoutes(router, routes);
      this.accessRoutes = routes;
      this.isAccessChecked = true;
    },
    /** 清除 token 与其绑定的全部权限上下文。 */
    invalidateSession(): void {
      localStg.remove(storageLocalKeys.token);
      sessionStg.remove(storageSessionKeys.token);
      this.accessToken = null;
      clearAccessRoutes();
      this.accessCodes = [];
      this.accessRoutes = [];
      this.isAccessChecked = false;
      this.loginExpired = false;
      this.sessionVersion += 1;
    },
    restoreAccessToken(): void {
      this.accessToken =
        sessionStg.get(storageSessionKeys.token) ||
        localStg.get(storageLocalKeys.token) ||
        null;
    },
    /**
     * 放弃上一次失败或不完整的权限初始化结果，让守卫重新请求会话上下文。
     * token 保持不变，因此不需要用户重新登录或清理浏览器缓存。
     */
    resetAccessCheck(): void {
      clearAccessRoutes();
      this.accessCodes = [];
      this.accessRoutes = [];
      this.isAccessChecked = false;
    },
    setAccessCodes(codes: string[]): void {
      this.accessCodes = [...codes];
    },
    /** 保存新 token；未指定 remember 时沿用当前 token 的存储位置。 */
    setAccessToken(token: string, remember?: boolean): void {
      const persist = remember ?? Boolean(localStg.get(storageLocalKeys.token));
      localStg.remove(storageLocalKeys.token);
      sessionStg.remove(storageSessionKeys.token);
      if (persist) localStg.set(storageLocalKeys.token, token);
      else sessionStg.set(storageSessionKeys.token, token);
      this.accessToken = token;
    },
    setLoginExpired(expired: boolean): void {
      this.loginExpired = expired;
    },
  },
  // 权限结果与当前 token 强关联，不跨刷新持久化，启动后应由业务接口重新获取。
  state: (): AccessState => ({
    accessToken: null,
    accessCodes: [],
    accessRoutes: [],
    isAccessChecked: false,
    loginExpired: false,
    sessionVersion: 0,
  }),
});

const hot = import.meta.hot;
if (hot) hot.accept(acceptHMRUpdate(useAccessStore, hot));

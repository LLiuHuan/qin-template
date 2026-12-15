import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import type { LoginCredentials } from '@/api/core/auth';
import type { UserInfo } from '@/api/core/user';
import AuthAPI, { AuthRequestError } from '@/api/core/auth';
import UserAPI from '@/api/core/user';
import { $t } from '@/locales';
import { publishSessionSyncEvent } from '@/utils/cross-tab-sync';
import { localStg, storageLocalKeys } from '@/utils/storage';
import { useAccessStore } from './access';

export type SessionUser = UserInfo;

/** 会话已在异步请求期间被退出或替换，旧结果不得继续写入 Store。 */
export class StaleSessionError extends Error {
  constructor() {
    super('Session context has changed');
    this.name = 'StaleSessionError';
  }
}

/** 当前登录会话，是 access token 和用户资料的唯一数据源。 */
export const useSessionStore = defineStore(
  'sessionStore',
  () => {
    const accessStore = useAccessStore();
    const user = ref<SessionUser>();
    const loginAccount = ref('');
    const loginLoading = ref(false);
    let logoutPromise: Promise<void> | undefined;
    let sessionInitialization:
      | { promise: Promise<SessionUser>; version: number }
      | undefined;
    let sessionContextReady = false;
    let loginAttempt = 0;

    const accessToken = computed(() => accessStore.accessToken ?? undefined);
    const isAuthenticated = computed(() => Boolean(accessStore.accessToken));
    const displayName = computed(
      () => user.value?.name.trim() || $t('user.defaultName'),
    );

    /** 从 Web Storage 恢复 token；权限结果应在应用启动后重新获取。 */
    function restoreSession(): void {
      accessStore.restoreAccessToken();
      if (!accessStore.accessToken) {
        clearUser();
        loginAccount.value = '';
      }
      // 权限码不持久化，因此刷新页面后必须重新获取会话上下文。
      sessionContextReady = false;
    }

    function setUser(value: SessionUser): void {
      user.value = value;
    }

    function clearUser(): void {
      user.value = undefined;
    }

    /**
     * 更新 token 时沿用当前“记住登录”策略。刷新 token 后调用该方法不会把
     * sessionStorage 会话意外升级为长期 localStorage 会话。
     */
    function setAccessToken(token: string): void {
      accessStore.setAccessToken(token);
    }

    function resetSessionState(invalidatePendingLogin: boolean): void {
      if (invalidatePendingLogin) {
        loginAttempt += 1;
        loginLoading.value = false;
      }
      accessStore.invalidateSession();
      loginAccount.value = '';
      clearUser();
      sessionContextReady = false;
    }

    function clearSession(options: { broadcast?: boolean } = {}): void {
      resetSessionState(true);
      if (options.broadcast !== false) publishSessionSyncEvent('expired');
    }

    /** 拉取当前用户和权限码；Promise 去重避免多个导航守卫发起重复请求。 */
    function initializeSession(): Promise<SessionUser> {
      if (!accessStore.accessToken) {
        return Promise.reject(new AuthRequestError('requestFailed', 401));
      }
      if (sessionContextReady && user.value) return Promise.resolve(user.value);

      const version = accessStore.sessionVersion;
      if (sessionInitialization?.version === version) {
        return sessionInitialization.promise;
      }

      const promise = Promise.all([
        UserAPI.getUserInfoApi(),
        AuthAPI.getAccessCodesApi(),
      ])
        .then(([userInfo, accessCodes]) => {
          if (accessStore.sessionVersion !== version) {
            throw new StaleSessionError();
          }
          setUser(userInfo);
          accessStore.setAccessCodes(accessCodes);
          sessionContextReady = true;
          return userInfo;
        })
        .finally(() => {
          if (sessionInitialization?.promise === promise)
            sessionInitialization = undefined;
        });
      sessionInitialization = { promise, version };
      return promise;
    }

    /** 登录后初始化完整会话，任一步失败都会回滚 token、用户和权限状态。 */
    async function login(credentials: LoginCredentials): Promise<SessionUser> {
      const attempt = ++loginAttempt;
      loginLoading.value = true;
      let loginSessionVersion: number | undefined;
      try {
        // 广播前要带上「被替换掉的旧持久 token」，接收方据此避免误删它人刚写入的凭据。
        const previousPersistedToken =
          localStg.get(storageLocalKeys.token) ?? null;
        const { accessToken: token } = await AuthAPI.loginApi(credentials);
        if (attempt !== loginAttempt) throw new StaleSessionError();
        resetSessionState(false);
        accessStore.setAccessToken(token, credentials.remember);
        loginSessionVersion = accessStore.sessionVersion;
        loginAccount.value = credentials.account;
        const userInfo = await initializeSession();
        if (attempt !== loginAttempt) throw new StaleSessionError();
        // setAccessToken 可能写 localStorage 也可能只写 sessionStorage（未勾选
        // 「记住登录」），必须在它和 initializeSession 之后读取，才能把发送方
        // 实际落盘的持久化 token 交给其它标签页；没有持久化 token 时传 null。
        publishSessionSyncEvent('login', {
          previousToken: previousPersistedToken,
          token: localStg.get(storageLocalKeys.token) ?? null,
        });
        return userInfo;
      } catch (error) {
        // 较早的登录请求失败时，不能清除较新请求已经建立的会话。
        if (
          attempt === loginAttempt &&
          (loginSessionVersion === undefined ||
            accessStore.sessionVersion === loginSessionVersion)
        ) {
          resetSessionState(false);
        }
        throw error;
      } finally {
        if (attempt === loginAttempt) loginLoading.value = false;
      }
    }

    /** 服务端退出失败也必须清理本地身份；Promise 去重可防止重复点击并发请求。 */
    function logout(): Promise<void> {
      logoutPromise ??= (async () => {
        // 服务端撤销只认 Bearer，因此必须在清理本地会话前捕获 token。
        // The server revokes only through the Bearer header, so the token must be captured before local session cleanup.
        const token = accessStore.accessToken ?? undefined;
        // 先使本地会话失效，避免退出接口响应期间继续发出带身份的业务请求。
        resetSessionState(true);
        publishSessionSyncEvent('logout');
        try {
          await AuthAPI.logoutApi(token);
        } catch {
          // 退出接口不可用不应恢复已经清理的本地身份。
        }
      })().finally(() => {
        logoutPromise = undefined;
      });
      return logoutPromise;
    }

    /**
     * 重新拉取当前用户摘要。
     *
     * 本人资料或昵称变更后必须刷新，否则头部展示与本地持久化的会话摘要会一直是旧值。
     */
    function refreshSession(): Promise<SessionUser> {
      sessionContextReady = false;
      return initializeSession();
    }

    return {
      accessToken,
      clearSession,
      clearUser,
      displayName,
      isAuthenticated,
      initializeSession,
      login,
      loginAccount,
      loginLoading,
      logout,
      refreshSession,
      restoreSession,
      setAccessToken,
      setUser,
      user,
    };
  },
  // token 使用独立的 local/session 策略，这里只持久化可展示的用户摘要。
  { persist: { pick: ['loginAccount', 'user'] } },
);

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

import type { AuthenticatedUser, LoginCredentials } from '@/api/auth';
import { login as requestLogin } from '@/api/auth';
import { $t } from '@/locales';
import {
  localStg,
  sessionStg,
  storageLocalKeys,
  storageSessionKeys,
} from '@/utils/storage';

/** 布局层需要的最小用户信息，业务项目可以在此基础上扩展。 */
export type SessionUser = AuthenticatedUser;

/**
 * 当前登录会话。
 *
 * 用户信息通常应在应用启动或登录成功后由业务接口写入，不在布局组件中提供
 * 伪造账号。这里仅维护框架组件所需的统一读取入口。
 */
export const useSessionStore = defineStore(
  'sessionStore',
  () => {
    const user = ref<SessionUser>();
    const accessToken = ref<string>();
    const loginAccount = ref('');

    const isAuthenticated = computed(() => Boolean(accessToken.value));
    const displayName = computed(
      () => user.value?.name.trim() || $t('user.defaultName'),
    );

    /** 从 Web Storage 恢复令牌，并丢弃不存在有效令牌的过期用户快照。 */
    function restoreSession(): void {
      accessToken.value =
        sessionStg.get(storageSessionKeys.token) ||
        localStg.get(storageLocalKeys.token) ||
        undefined;
      if (!accessToken.value) {
        clearUser();
        loginAccount.value = '';
      }
    }

    function setUser(value: SessionUser): void {
      user.value = value;
    }

    function clearUser(): void {
      user.value = undefined;
    }

    function clearSession(): void {
      localStg.remove(storageLocalKeys.token);
      sessionStg.remove(storageSessionKeys.token);
      accessToken.value = undefined;
      loginAccount.value = '';
      clearUser();
    }

    async function login(credentials: LoginCredentials): Promise<void> {
      const result = await requestLogin(credentials);
      clearSession();
      if (credentials.remember) {
        localStg.set(storageLocalKeys.token, result.token);
      } else {
        sessionStg.set(storageSessionKeys.token, result.token);
      }
      accessToken.value = result.token;
      loginAccount.value = credentials.account;
      setUser(result.user);
    }

    /** 使用当前账号密码重新认证，并用后端返回结果刷新登录会话。 */
    async function verifyCurrentPassword(password: string): Promise<boolean> {
      const account = loginAccount.value.trim();
      if (!account || !password) return false;

      const remember = Boolean(localStg.get(storageLocalKeys.token));
      try {
        const result = await requestLogin({ account, password, remember });
        localStg.remove(storageLocalKeys.token);
        sessionStg.remove(storageSessionKeys.token);
        if (remember) {
          localStg.set(storageLocalKeys.token, result.token);
        } else {
          sessionStg.set(storageSessionKeys.token, result.token);
        }
        accessToken.value = result.token;
        setUser(result.user);
        return true;
      } catch {
        return false;
      }
    }

    return {
      accessToken,
      clearSession,
      clearUser,
      displayName,
      isAuthenticated,
      login,
      loginAccount,
      restoreSession,
      setUser,
      user,
      verifyCurrentPassword,
    };
  },
  // 只持久化可展示的用户摘要；令牌由上面的会话策略单独管理。
  { persist: { pick: ['loginAccount', 'user'] } },
);

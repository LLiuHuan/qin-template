<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { $t } from '@/locales';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import { resolveInternalRoute } from '@/utils/router/navigation';

const route = useRoute();
const router = useRouter();
const { preferences } = useSettingStore();

/**
 * access 守卫初始化权限路由失败时才带 reason 跳到本页：HTTP 403 记 server，
 * 其余请求失败记 network/internal。提示语据此区分「账号没权限」和
 * 「权限信息没加载成功」这两种完全不同的处理方式。
 */
const failureReason = computed(() => String(route.query.reason ?? 'server'));
const hint = computed(() =>
  failureReason.value === 'server'
    ? $t('exception.forbiddenPermissionHint')
    : $t('exception.forbiddenAccessFailedHint'),
);

/** 返回首页前统一走站内地址校验，避免偏好里出现非法地址。 */
function backHome(): void {
  void router.replace(resolveInternalRoute(preferences.app.defaultHomePath));
}

/** 「重新登录」必须真正清掉会话与页签，否则会被 guestOnly 守卫按旧身份弹回首页。 */
async function logout(): Promise<void> {
  // 走统一的退出流程：撤销服务端会话、广播到其它标签页、并发去重；
  // 只清本地会留下仍可用的 token，且其它标签页毫无感知。
  await useSessionStore().logout();
  useTabbarStore().clearTabs();
  await router.replace({ path: '/auth/login', replace: true });
}
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <div class="max-w-md text-center">
      <QinIcon
        class="text-primary-text mx-auto mb-5 size-16"
        icon="lucide:shield-alert"
      />
      <p class="text-primary-text text-sm font-medium">403</p>
      <h1 class="mt-2 text-3xl font-semibold">
        {{ $t('exception.forbiddenTitle') }}
      </h1>
      <p class="text-muted-foreground mt-3 text-sm">
        {{ $t('exception.forbiddenDescription') }}
      </p>
      <p class="text-muted-foreground mt-2 text-xs leading-5">
        {{ hint }}
      </p>
      <div class="mt-6 flex items-center justify-center gap-2">
        <Button type="button" @click="backHome">
          {{ $t('exception.backHome') }}
        </Button>
        <Button type="button" variant="outline" @click="logout">
          {{ $t('exception.logout') }}
        </Button>
      </div>
    </div>
  </main>
</template>

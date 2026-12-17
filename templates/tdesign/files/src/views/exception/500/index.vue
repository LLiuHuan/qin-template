<!--
  500（tdesign-vue-next 版）

  TDesign 1.20 没有 Result 组件，状态码/图标/标题/描述/操作区用 Tailwind
  utility 与平台 token 自绘，只有按钮交给 TButton；失败原因的补充提示
  仍按 naive 版放在描述下方。
-->
<script setup lang="ts">
import { Button } from 'tdesign-vue-next';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { QinIcon } from '@/components/core/base';
import { $t } from '@/locales';
import { useAccessStore } from '@/store/modules/access';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';
import { useTabbarStore } from '@/store/modules/tabbar';
import { resolveInternalRoute } from '@/utils/router/navigation';

const route = useRoute();
const router = useRouter();
const accessStore = useAccessStore();
const { preferences } = useSettingStore();

/**
 * 失败原因决定用户该做什么：网络层失败要确认后端是否在运行，
 * 服务端报错则只需要稍后重试。
 */
const failureReason = computed(() => String(route.query.reason ?? 'server'));
const isNetworkFailure = computed(() => failureReason.value === 'network');
const isInternalFailure = computed(() => failureReason.value === 'internal');
const description = computed(() => {
  if (isNetworkFailure.value)
    return $t('exception.serverErrorNetworkDescription');
  if (isInternalFailure.value)
    return $t('exception.serverErrorInternalDescription');
  return '';
});

function retry(): void {
  // 失败结果不会被缓存，这里会真正重新发起访问上下文请求。
  accessStore.resetAccessCheck();
  void router.replace(
    resolveInternalRoute(route.query.redirect, preferences.app.defaultHomePath),
  );
}

/** 会话上下文反复失败时，退回登录页比反复刷新更有效，也不需要清理浏览器缓存。 */
async function backToLogin(): Promise<void> {
  useSessionStore().clearSession({ broadcast: false });
  useTabbarStore().clearTabs();
  await router.replace({ path: '/auth/login', replace: true });
}
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <section class="max-w-md text-center">
      <span
        class="bg-destructive/10 text-destructive mx-auto grid size-16 place-items-center rounded-3xl"
      >
        <QinIcon class="size-8" icon="lucide:server-crash" />
      </span>
      <p class="text-primary-text mt-6 text-sm font-medium">500</p>
      <h1 class="mt-2 text-3xl font-semibold">
        {{ $t('exception.serverErrorTitle') }}
      </h1>
      <p class="text-muted-foreground mt-3 text-sm leading-6">
        {{ description || $t('exception.serverErrorDescription') }}
      </p>
      <p
        v-if="isNetworkFailure"
        class="text-muted-foreground mt-2 text-xs leading-5"
      >
        {{ $t('exception.serverErrorNetworkHint') }}
      </p>
      <p
        v-else-if="isInternalFailure"
        class="text-muted-foreground mt-2 text-xs leading-5"
      >
        {{ $t('exception.serverErrorInternalHint') }}
      </p>
      <div class="mt-6 flex items-center justify-center gap-2">
        <Button theme="primary" @click="retry">
          {{ $t('exception.retry') }}
        </Button>
        <Button @click="backToLogin">
          {{ $t('exception.backToLogin') }}
        </Button>
      </div>
    </section>
  </main>
</template>

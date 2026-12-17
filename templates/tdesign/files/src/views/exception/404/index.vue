<!--
  404（tdesign-vue-next 版）

  TDesign 1.20 没有 Result 组件，状态码/图标/标题/描述/操作区用 Tailwind
  utility 与平台 token 自绘，只有按钮交给 TButton。
-->
<script setup lang="ts">
import { Button } from 'tdesign-vue-next';
import { useRouter } from 'vue-router';

import { QinIcon } from '@/components/core/base';
import { useSettingStore } from '@/store/modules/setting';
import { resolveInternalRoute } from '@/utils/router/navigation';

const router = useRouter();
const { preferences } = useSettingStore();

function backHome(): void {
  void router.replace(resolveInternalRoute(preferences.app.defaultHomePath));
}
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <section class="max-w-md text-center">
      <span
        class="bg-primary/10 text-primary-text mx-auto grid size-16 place-items-center rounded-3xl"
      >
        <QinIcon class="size-8" icon="lucide:compass" />
      </span>
      <p class="text-primary-text mt-6 text-sm font-medium">404</p>
      <h1 class="mt-2 text-3xl font-semibold">
        {{ $t('exception.notFoundTitle') }}
      </h1>
      <p class="text-muted-foreground mt-3 text-sm leading-6">
        {{ $t('exception.notFoundDescription') }}
      </p>
      <div class="mt-6 flex justify-center">
        <Button theme="primary" @click="backHome">
          {{ $t('exception.backWorkspace') }}
        </Button>
      </div>
    </section>
  </main>
</template>

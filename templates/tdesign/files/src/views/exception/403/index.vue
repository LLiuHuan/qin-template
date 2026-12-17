<!--
  403（tdesign-vue-next 版）

  TDesign 1.20 没有 Result 组件，无法像 naive 的 NResult 那样一处配置出
  状态码/标题/描述/操作区。这里把「状态码 + 图标 + 标题 + 描述 + 操作」
  用 Tailwind utility 与平台 token 自绘，只有按钮交给 TButton，
  组件外观仍由 TDesign 自己决定。
-->
<script setup lang="ts">
import { Button } from 'tdesign-vue-next';
import { useRouter } from 'vue-router';

import { QinIcon } from '@/components/core/base';

const router = useRouter();
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <section class="max-w-md text-center">
      <span
        class="bg-primary/10 text-primary-text mx-auto grid size-16 place-items-center rounded-3xl"
      >
        <QinIcon class="size-8" icon="lucide:shield-x" />
      </span>
      <p class="text-primary-text mt-6 text-sm font-medium">403</p>
      <h1 class="mt-2 text-3xl font-semibold">
        {{ $t('exception.forbiddenTitle') }}
      </h1>
      <p class="text-muted-foreground mt-3 text-sm leading-6">
        {{ $t('exception.forbiddenDescription') }}
      </p>
      <div class="mt-6 flex justify-center">
        <Button theme="primary" @click="router.replace('/auth/login')">
          {{ $t('exception.backHome') }}
        </Button>
      </div>
    </section>
  </main>
</template>

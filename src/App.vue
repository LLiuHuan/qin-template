<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
import { RouterView } from 'vue-router';

import { useApplication } from '@/composables/use-application';

// 通知容器是全局能力，但无需阻塞首屏；异步加载可避免把 Sonner 常驻代码并入主包。
const QinToaster = defineAsyncComponent(
  () => import('@/components/core/base/qin-toaster/index.vue'),
);

// App 只负责应用级初始化；具体页面外壳由路由布局承载。
useApplication();
</script>

<template>
  <RouterView />
  <QinToaster />
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router';

import { useApplication } from '@/composables/use-application';

// App 只负责应用级初始化；具体页面外壳由路由布局承载。
useApplication();
</script>

<template>
  <RouterView />
</template>

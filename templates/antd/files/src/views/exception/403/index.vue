<!--
  403 页面：控件全部来自 ant-design-vue（Result / Button），不覆盖其内部类名，
  主题与语言由 App.vue 的 ConfigProvider 统一提供，这里不再包一层。
  naive 的 #footer 插槽在 antd 里对应 #extra（Result 的底部操作区）。
-->
<script setup lang="ts">
import { Button, Result } from 'ant-design-vue';
import { useRouter } from 'vue-router';

const router = useRouter();
</script>

<template>
  <main class="bg-background-deep grid min-h-screen place-items-center p-6">
    <Result
      class="max-w-md"
      :sub-title="$t('exception.forbiddenDescription')"
      :title="$t('exception.forbiddenTitle')"
      status="403"
    >
      <template #extra>
        <Button type="primary" @click="router.replace('/auth/login')">
          <span>{{ $t('exception.backLogin') }}</span>
        </Button>
      </template>
    </Result>
  </main>
</template>

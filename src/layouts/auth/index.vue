<script setup lang="ts">
import { RouterView } from 'vue-router';

import { QinLogo } from '@/components/core/base';

defineOptions({ name: 'AuthLayout' });
</script>

<template>
  <main class="bg-background-deep grid min-h-dvh place-items-center px-4 py-10">
    <section
      class="border-border bg-card w-full max-w-sm rounded-2xl border p-7 shadow-sm"
      :aria-label="$t('auth.authentication')"
    >
      <QinLogo class="mb-8" text="Qin Admin" />
      <RouterView />
    </section>
  </main>
</template>

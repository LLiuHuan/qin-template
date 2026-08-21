<script setup lang="ts">
import { useNow } from '@vueuse/core';
import { computed } from 'vue';

import { QinIcon } from '@/components/core/base';
import { useSessionStore } from '@/store/modules/session';
import { useSettingStore } from '@/store/modules/setting';

defineOptions({ name: 'DashboardPage' });

const sessionStore = useSessionStore();
const settingStore = useSettingStore();
// 页面长时间驻留时仍需跨午夜刷新日期；分钟级更新足以满足只展示日期的场景。
const now = useNow({ interval: 60_000 });
const formattedDate = computed(() =>
  new Intl.DateTimeFormat(settingStore.preferences.app.locale, {
    dateStyle: 'full',
    timeZone: settingStore.preferences.app.timezone,
  }).format(now.value),
);
</script>

<template>
  <section class="mx-auto max-w-7xl">
    <div
      class="border-border bg-card overflow-hidden rounded-2xl border shadow-sm"
    >
      <div class="grid gap-8 p-7 md:grid-cols-[1fr_auto] md:p-10">
        <div class="space-y-4">
          <div>
            <h1 class="text-3xl font-semibold tracking-tight">
              {{ $t('dashboard.welcome', { name: sessionStore.displayName }) }}
            </h1>
            <p class="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
              {{ formattedDate }}
            </p>
          </div>
        </div>
        <div
          class="bg-primary/10 text-primary hidden size-32 place-items-center rounded-3xl md:grid"
        >
          <QinIcon class="size-14" icon="lucide:sparkles" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useOnline, useTimeoutFn } from '@vueuse/core';
import { Wifi, WifiOff } from 'lucide';

import { QinMorphIcon } from '@/components/core/base';

defineOptions({ name: 'LayoutNetworkStatus' });

const online = useOnline();
const restored = ref(false);
const { start: hideRestoredStatus } = useTimeoutFn(
  () => {
    restored.value = false;
  },
  3000,
  { immediate: false },
);

watch(online, (current, previous) => {
  if (!current || previous) return;
  restored.value = true;
  hideRestoredStatus();
});
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="-translate-y-full opacity-0"
    leave-active-class="transition duration-150 ease-in"
    leave-to-class="-translate-y-full opacity-0"
  >
    <div
      v-if="!online || restored"
      class="fixed inset-x-0 top-0 z-400 flex min-h-9 items-center justify-center gap-2 px-4 py-2 text-center text-sm font-medium shadow-sm"
      :class="
        online
          ? 'bg-emerald-600 text-white'
          : 'bg-destructive text-destructive-foreground'
      "
      role="status"
      aria-live="polite"
    >
      <QinMorphIcon class="size-4 shrink-0" :icon="online ? Wifi : WifiOff" />
      {{ $t(online ? 'network.restored' : 'network.offline') }}
    </div>
  </Transition>
</template>

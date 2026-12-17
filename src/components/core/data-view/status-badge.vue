<script setup lang="ts">
import { computed } from 'vue';

defineOptions({ name: 'QinStatusBadge' });

type BadgeTone = 'danger' | 'info' | 'muted' | 'success' | 'warning';

const props = withDefaults(
  defineProps<{
    tone?: BadgeTone;
    /** 是否在文字前显示状态圆点，用于弱化纯色块的视觉重量。 */
    dot?: boolean;
  }>(),
  { dot: false, tone: 'muted' },
);

const toneClass = computed(() => {
  switch (props.tone) {
    case 'success':
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
    case 'warning':
      return 'bg-amber-500/12 text-amber-600 dark:text-amber-400';
    case 'danger':
      return 'bg-destructive/10 text-destructive';
    case 'info':
      return 'bg-primary/10 text-primary-text';
    default:
      return 'bg-muted text-muted-foreground';
  }
});
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap"
    :class="toneClass"
  >
    <span v-if="dot" class="size-1.5 shrink-0 rounded-full bg-current" />
    <slot />
  </span>
</template>

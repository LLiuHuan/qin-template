<script setup lang="ts">
import { computed } from 'vue';

import { QinIcon } from '@/components/core/base';

defineOptions({ name: 'LayoutPreview' });

const props = defineProps<{
  active?: boolean;
  type:
    | 'compact'
    | 'full'
    | 'header'
    | 'header-mixed'
    | 'header-sidebar'
    | 'mixed'
    | 'sidebar'
    | 'sidebar-mixed'
    | 'wide';
}>();

const hasHeader = computed(
  () => props.type.includes('header') || props.type === 'mixed',
);
const hasPrimarySidebar = computed(
  () => props.type.includes('sidebar') || props.type.includes('mixed'),
);
const hasSecondarySidebar = computed(() => props.type.includes('mixed'));
const isContentPreview = computed(() =>
  ['compact', 'full', 'wide'].includes(props.type),
);

const contentClass = computed(() => {
  if (props.type === 'compact') {
    return 'inset-y-1.5 left-1/2 w-2/5 -translate-x-1/2';
  }
  if (props.type === 'wide') return 'inset-1.5';
  if (props.type === 'full') return 'inset-1';

  const top = hasHeader.value ? 'top-3.5' : 'top-1.5';
  const left = hasSecondarySidebar.value
    ? 'left-6'
    : hasPrimarySidebar.value
      ? 'left-4'
      : 'left-1.5';
  return `${top} right-1.5 bottom-1.5 ${left}`;
});
</script>

<template>
  <span
    :class="
      active
        ? 'border-primary bg-primary/5 ring-primary/15 shadow-sm ring-2'
        : 'border-border/80 bg-muted/45'
    "
    class="group-hover:border-primary/60 relative block h-16 overflow-hidden rounded-lg border p-1.5 transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out group-hover:-translate-y-0.5 group-hover:shadow-md group-active:translate-y-0 group-active:scale-[0.98]"
  >
    <span
      class="ring-border/50 bg-background relative block size-full overflow-hidden rounded-[5px] shadow-sm ring-1"
    >
      <i
        v-if="hasHeader"
        class="bg-primary/85 absolute inset-x-0 top-0 h-2.5"
      />
      <i
        v-if="hasPrimarySidebar"
        :class="
          type === 'header-sidebar' || type === 'header-mixed'
            ? 'top-2.5'
            : 'top-0'
        "
        class="bg-primary/35 absolute bottom-0 left-0 w-3"
      />
      <i
        v-if="hasSecondarySidebar"
        :class="type === 'header-mixed' ? 'top-2.5' : 'top-0'"
        class="bg-primary/60 absolute bottom-0 left-3 w-2"
      />

      <span
        :class="contentClass"
        class="bg-muted/65 absolute flex flex-col gap-1 rounded-[3px] p-1"
      >
        <i class="bg-foreground/10 h-1 w-3/4 rounded-full" />
        <i class="bg-foreground/8 h-1 w-full rounded-full" />
        <i class="bg-foreground/8 h-1 w-2/3 rounded-full" />
      </span>

      <span
        v-if="isContentPreview && type === 'compact'"
        class="border-primary/20 absolute inset-y-1.5 left-1/2 w-2/5 -translate-x-1/2 rounded-[3px] border"
      />
    </span>

    <span
      v-if="active"
      class="bg-primary text-primary-foreground absolute top-1 right-1 flex size-4 items-center justify-center rounded-full shadow-sm"
    >
      <QinIcon class="size-2.5" icon="lucide:check" />
    </span>
  </span>
</template>

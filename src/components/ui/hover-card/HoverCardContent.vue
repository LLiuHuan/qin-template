<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import type { HoverCardContentProps } from 'reka-ui';
import { reactiveOmit } from '@vueuse/core';
import { HoverCardContent, HoverCardPortal } from 'reka-ui';
import { cn } from '@/utils/common';

interface Props extends HoverCardContentProps {
  class?: HTMLAttributes['class'];
}

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), {
  sideOffset: 8,
});
const delegatedProps = reactiveOmit(props, 'class');
</script>

<template>
  <HoverCardPortal>
    <HoverCardContent
      v-bind="{ ...$attrs, ...delegatedProps }"
      :class="
        cn(
          'bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 z-50 w-64 rounded-md border p-4 shadow-md outline-hidden',
          props.class,
        )
      "
    >
      <slot />
    </HoverCardContent>
  </HoverCardPortal>
</template>

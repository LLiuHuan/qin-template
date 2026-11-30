<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { NumberFieldInput } from 'reka-ui';
import { cn } from '@/utils/common';

const props = defineProps<{
  class?: HTMLAttributes['class'];
}>();
</script>

<template>
  <NumberFieldInput
    data-slot="input"
    :class="
      cn(
        'border-input placeholder:text-muted-foreground focus-visible:border-primary flex h-9 w-full rounded-md border bg-transparent py-1 text-center text-sm shadow-sm transition-[color,border-color] outline-none disabled:cursor-not-allowed disabled:opacity-50',
        props.class,
      )
    "
  />
</template>

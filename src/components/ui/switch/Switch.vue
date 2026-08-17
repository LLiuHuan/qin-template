<script setup lang="ts">
import type { SwitchRootEmits, SwitchRootProps } from 'reka-ui';
import { SwitchRoot, SwitchThumb, useForwardPropsEmits } from 'reka-ui';

defineOptions({ name: 'QinSwitch', inheritAttrs: false });

const props = defineProps<SwitchRootProps>();
const emit = defineEmits<SwitchRootEmits>();
const forwarded = useForwardPropsEmits(props, emit);
</script>

<template>
  <SwitchRoot
    v-bind="{ ...$attrs, ...forwarded }"
    class="data-[state=checked]:bg-primary data-[state=checked]:hover:bg-primary-hover data-[state=unchecked]:bg-input data-[state=unchecked]:hover:bg-muted-foreground/35 focus-visible:ring-ring/50 inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent shadow-xs transition-[background-color,box-shadow,transform] duration-200 ease-out outline-none focus-visible:ring-3 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
  >
    <SwitchThumb
      class="bg-background pointer-events-none block size-4 rounded-full shadow-sm ring-0 transition-transform duration-200 ease-out data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0"
    />
  </SwitchRoot>
</template>

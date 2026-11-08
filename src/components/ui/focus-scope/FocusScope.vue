<script setup lang="ts">
import type { FocusScopeEmits, FocusScopeProps } from 'reka-ui';
import { FocusScope as RekaFocusScope, useForwardPropsEmits } from 'reka-ui';

const props = defineProps<FocusScopeProps>();
const emits = defineEmits<FocusScopeEmits>();
const forwarded = useForwardPropsEmits(props, emits);
</script>

<template>
  <RekaFocusScope v-bind="forwarded">
    <slot />
  </RekaFocusScope>
</template>

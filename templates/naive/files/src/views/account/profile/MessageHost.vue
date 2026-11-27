<script setup lang="ts">
import { useMessage } from 'naive-ui';

defineOptions({ name: 'ProfileMessageHost' });

defineSlots<{
  default(props: { show: (text: string) => void }): unknown;
}>();

const message = useMessage();

function show(text: string): void {
  message.info(text);
}
</script>

<template>
  <slot :show="show" />
</template>

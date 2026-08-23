<script setup lang="ts">
import { computed } from 'vue';

import type { AccessStrategy, AccessValues } from '@/composables/use-access';
import { useAccess } from '@/composables/use-access';

defineOptions({ name: 'AccessControl' });

const props = withDefaults(
  defineProps<{
    codes?: AccessValues;
    roles?: AccessValues;
    strategy?: AccessStrategy;
  }>(),
  { strategy: 'any' },
);

const { hasAccess } = useAccess();
const allowed = computed(() =>
  hasAccess({
    codes: props.codes,
    roles: props.roles,
    strategy: props.strategy,
  }),
);
</script>

<template>
  <slot v-if="allowed" />
  <slot v-else name="fallback" />
</template>

<script setup lang="ts">
import type { IconInput, MorphOptions, SpringPreset } from 'morphicons/vue';
import { MorphIcon } from 'morphicons/vue';

defineOptions({
  name: 'QinMorphIcon',
  inheritAttrs: false,
});

const props = withDefaults(
  defineProps<{
    /** 当前图标数据；引用变化时由 Morphicons 自动补间。 */
    icon: IconInput;
    /** 图标的无障碍名称；按钮已有名称时保持为空，避免重复朗读。 */
    label?: string;
    size?: number | string;
    spring?: MorphOptions | SpringPreset;
    strokeWidth?: number | string;
  }>(),
  {
    label: undefined,
    size: 24,
    spring: 'snappy',
    strokeWidth: 2,
  },
);
</script>

<template>
  <MorphIcon
    v-bind="$attrs"
    data-morph-icon="true"
    :icon="props.icon"
    :label="props.label"
    reduced-motion="user"
    :size="props.size"
    :spring="props.spring"
    :stroke-width="props.strokeWidth"
  />
</template>

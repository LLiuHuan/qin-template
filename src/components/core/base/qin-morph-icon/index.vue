<script setup lang="ts">
import type { Morph } from 'morphicons/dom';
import type { IconInput, MorphOptions, SpringPreset } from 'morphicons/vue';
import { canonicalD, createMorph } from 'morphicons/dom';
import { onBeforeUnmount, onMounted, shallowRef, watch } from 'vue';

import { simplifyMorphPath } from './simplify-morph-path';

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
    /** 减弱动效策略；默认跟随系统设置（user）。 */
    reducedMotion?: 'never' | 'user' | 'always';
  }>(),
  {
    label: undefined,
    size: 24,
    spring: 'snappy',
    strokeWidth: 2,
    reducedMotion: 'user',
  },
);

const path = shallowRef<SVGPathElement>();
// 初始 d 只供首次渲染；后续每一帧的 d 由形变引擎直接写入元素，
// 避免 Vue 重渲染时用旧值覆盖正在播放的动画帧。
const initialD = canonicalD(props.icon);
let morph: Morph | undefined;

onMounted(() => {
  const element = path.value;
  if (!element) return;
  // 使用 morphicons/dom 的底层入口，自己持有 <path> 并在写入 d 前做折线抽稀；
  // 官方 Vue 组件在每次重渲染时会把 d 重置回初始值，对连续切换不安全。
  morph = createMorph(
    {
      setAttribute: (name, value) => {
        element.setAttribute(
          name,
          name === 'd' ? simplifyMorphPath(value) : value,
        );
      },
    },
    props.icon,
    { reducedMotion: props.reducedMotion },
  );
});

watch(
  () => props.icon,
  (icon) => {
    if (!morph) return;
    // 图形与动效策略可能同批更新，重定向前先同步，不能沿用上一帧的配置。
    morph.reducedMotion = props.reducedMotion;
    morph.morphTo(icon, props.spring);
  },
);

watch(
  () => props.reducedMotion,
  (value) => {
    if (morph) morph.reducedMotion = value;
  },
);

onBeforeUnmount(() => {
  morph?.destroy();
  morph = undefined;
});
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    :width="props.size"
    :height="props.size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="props.strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    :role="props.label ? 'img' : undefined"
    :aria-hidden="props.label ? undefined : 'true'"
    data-morph-icon="true"
    v-bind="$attrs"
  >
    <title v-if="props.label">{{ props.label }}</title>
    <path ref="path" :d="initialD" />
  </svg>
</template>

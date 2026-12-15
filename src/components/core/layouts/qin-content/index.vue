<script lang="ts" setup>
import type { CSSProperties } from 'vue';
import type { ContentCompactType } from '@/utils/preference';

import { computed } from 'vue';
import { ContentDefaults } from '@/utils/preference';

defineOptions({ name: 'QinContent' });

interface Props {
  /** 内容区是否定宽。 */
  compact?: ContentCompactType;
  /** 内容区定宽宽度。 */
  compactWidth?: number;
  /** 内容区内边距。 */
  padding?: number;
  /** 四方向边距可由宿主项目独立覆盖。 */
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
}

const props = withDefaults(defineProps<Props>(), {
  compact: ContentDefaults.compact,
  compactWidth: ContentDefaults.compactWidth,
  padding: ContentDefaults.padding,
  paddingBottom: ContentDefaults.paddingBottom,
  paddingLeft: ContentDefaults.paddingLeft,
  paddingRight: ContentDefaults.paddingRight,
  paddingTop: ContentDefaults.paddingTop,
});

// 定宽模式只限制最大宽度，宽屏和窄屏都保持自然响应。
const innerStyle = computed((): CSSProperties => {
  return {
    maxWidth: props.compact === 'compact' ? `${props.compactWidth}px` : '100%',
    padding: `${props.padding}px`,
    paddingBottom: `${props.paddingBottom}px`,
    paddingLeft: `${props.paddingLeft}px`,
    paddingRight: `${props.paddingRight}px`,
    paddingTop: `${props.paddingTop}px`,
  };
});
</script>

<template>
  <!-- 内容区域：只处理 padding 和 compact 宽度，滚动由外层功能区控制。 -->
  <main class="qin-layout-content bg-background-deep flex flex-1 flex-col">
    <div :style="innerStyle" class="mx-auto flex w-full flex-1 flex-col">
      <slot></slot>
    </div>
  </main>
</template>

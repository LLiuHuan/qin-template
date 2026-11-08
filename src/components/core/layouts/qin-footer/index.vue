<script lang="ts" setup>
import { FooterDefaults } from '@/utils/preference';

defineOptions({ name: 'QinFooter' });

interface Props {
  /** 页脚高度。 */
  height?: number;
  /** 是否吸附在当前布局容器底部。 */
  fixed?: boolean;
  /** 默认页脚文案。 */
  text?: string;
}

const props = withDefaults(defineProps<Props>(), {
  height: FooterDefaults.height,
  fixed: FooterDefaults.fixed,
  text: 'Qin Admin',
});
</script>

<template>
  <!-- 页脚区域：fixed=true 时吸附在当前布局容器底部。 -->
  <footer
    :class="{ 'sticky bottom-0 z-20': props.fixed }"
    :style="{ height: `${props.height}px` }"
    class="qin-layout-footer border-border bg-background/95 shrink-0 border-t backdrop-blur"
  >
    <slot>
      <div
        class="text-muted-foreground flex h-full items-center justify-center px-4 text-xs"
      >
        {{ props.text }}
      </div>
    </slot>
  </footer>
</template>

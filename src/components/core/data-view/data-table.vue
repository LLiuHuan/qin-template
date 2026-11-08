<script setup lang="ts">
import { QinIcon } from '@/components/core/base';

defineOptions({ name: 'QinDataTable' });

withDefaults(
  defineProps<{
    /** 是否正在加载；加载时保留旧数据但显示顶部进度条，避免整表闪烁。 */
    loading?: boolean;
    /** 是否展示空状态；由调用方决定，便于区分“无数据”和“筛选后为空”。 */
    empty?: boolean;
    emptyText?: string;
    /** 表格最小宽度，窄屏下由外层滚动而不是挤压列。 */
    minWidth?: string;
  }>(),
  {
    empty: false,
    emptyText: '',
    loading: false,
    minWidth: '56rem',
  },
);
</script>

<template>
  <div
    class="border-border/70 bg-card relative overflow-hidden rounded-xl border shadow-xs"
  >
    <!-- 加载指示只用顶部细条，避免遮住已有数据造成闪烁。 -->
    <div
      v-if="loading"
      class="bg-primary/70 absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse"
      role="status"
      :aria-label="emptyText"
    />

    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-sm" :style="{ minWidth }">
        <thead class="bg-muted/40 text-muted-foreground text-left">
          <tr>
            <slot name="header" />
          </tr>
        </thead>
        <tbody>
          <tr v-if="empty && !loading">
            <td class="px-4 py-14" colspan="100">
              <div
                class="text-muted-foreground flex flex-col items-center gap-2 text-sm"
              >
                <QinIcon class="size-6 opacity-60" icon="lucide:inbox" />
                <slot name="empty">{{ emptyText }}</slot>
              </div>
            </td>
          </tr>
          <slot v-else />
        </tbody>
      </table>
    </div>

    <div
      v-if="$slots.footer"
      class="border-border/60 border-t px-4 py-3 text-sm"
    >
      <slot name="footer" />
    </div>
  </div>
</template>

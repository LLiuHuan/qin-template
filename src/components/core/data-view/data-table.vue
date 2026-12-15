<script setup lang="ts">
import { computed } from 'vue';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { $t, $te } from '@/locales';

defineOptions({ name: 'QinDataTable' });

const props = withDefaults(
  defineProps<{
    /** 是否正在加载；加载时保留旧数据但显示顶部进度条，避免整表闪烁。 */
    loading?: boolean;
    /** 是否展示空状态；由调用方决定，便于区分“无数据”和“筛选后为空”。 */
    empty?: boolean;
    emptyText?: string;
    /**
     * 错误态：true 用通用文案（request.error.unknown），字符串直接展示；
     * 与空态互斥，优先级高于空态。
     */
    error?: string | boolean;
    /** 错误态「重试」按钮文案；默认取语言包，页面可覆盖。 */
    retryText?: string;
    /** 表格最小宽度，窄屏下由外层滚动而不是挤压列。 */
    minWidth?: string;
    /** 表头是否带背景色；跟随列表页的「设置 → 表头背景」。 */
    headerBackground?: boolean;
  }>(),
  {
    empty: false,
    headerBackground: true,
    emptyText: '',
    error: false,
    loading: false,
    minWidth: '56rem',
    retryText: '',
  },
);

const emit = defineEmits<{ retry: [] }>();

const hasError = computed(() => Boolean(props.error));
const errorText = computed(() =>
  typeof props.error === 'string' && props.error
    ? props.error
    : $t('request.error.unknown'),
);
// 公共语言包暂无 common.retry：存在则优先取它，否则复用已本地化的 exception.retry。
const resolvedRetryText = computed(() => {
  if (props.retryText) return props.retryText;
  return $te('common.retry') ? $t('common.retry') : $t('exception.retry');
});
</script>

<template>
  <div
    class="border-border/70 bg-card relative overflow-hidden rounded-xl border shadow-xs"
    data-slot="data-table"
    :aria-busy="loading"
  >
    <!-- 加载指示只用顶部细条，避免遮住已有数据造成闪烁。 -->
    <div
      v-if="loading"
      class="bg-primary/70 absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse"
      role="status"
    >
      <span class="sr-only">{{ $t('common.loading') }}</span>
    </div>

    <!-- 表格上方的功能行（列设置、刷新等功能按钮），由列表页传入。 -->
    <div
      v-if="$slots.toolbar"
      class="border-border/60 border-b px-3 py-2"
      data-slot="data-table-toolbar"
    >
      <slot name="toolbar" />
    </div>

    <!-- 宽表在窄屏下横向滚动；滚动容器必须可聚焦，键盘用户才能横向查看列。 -->
    <div
      class="scrollbar-thin overflow-x-auto"
      role="region"
      :aria-label="$t('common.tableRegion')"
      tabindex="0"
    >
      <table
        class="w-full border-collapse text-sm"
        data-slot="data-table-table"
        :style="{ minWidth }"
      >
        <thead
          class="text-muted-foreground text-left"
          :class="headerBackground ? 'bg-muted/40' : ''"
        >
          <tr>
            <slot name="header" />
          </tr>
        </thead>
        <tbody>
          <!-- 错误态优先于空态：加载中先保留旧数据，失败后整块替换为可重试提示。 -->
          <tr v-if="hasError && !loading">
            <td class="px-4 py-14" colspan="100">
              <div
                class="text-muted-foreground flex flex-col items-center gap-2 text-sm"
                role="alert"
              >
                <QinIcon
                  class="text-destructive size-6 opacity-60"
                  icon="lucide:circle-alert"
                />
                <slot name="error">{{ errorText }}</slot>
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  @click="emit('retry')"
                >
                  <QinIcon class="size-4" icon="lucide:rotate-cw" />
                  {{ resolvedRetryText }}
                </Button>
              </div>
            </td>
          </tr>
          <tr v-else-if="empty && !loading">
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

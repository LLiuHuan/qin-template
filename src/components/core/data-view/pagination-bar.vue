<script setup lang="ts">
import { computed } from 'vue';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { $t } from '@/locales';

defineOptions({ name: 'QinPaginationBar' });

const props = withDefaults(
  defineProps<{
    page: number;
    pageSize: number;
    totalCount: number;
    disabled?: boolean;
    /** 左侧汇总文案；由调用方决定统计口径（例如“根菜单”还是“角色”）。 */
    summary?: string;
  }>(),
  { disabled: false, summary: '' },
);

const emit = defineEmits<{ 'update:page': [number] }>();

const pageCount = computed(() =>
  Math.max(1, Math.ceil(props.totalCount / Math.max(1, props.pageSize))),
);
const canGoPrev = computed(() => !props.disabled && props.page > 1);
const canGoNext = computed(
  () => !props.disabled && props.page < pageCount.value,
);

function go(next: number): void {
  if (next < 1 || next > pageCount.value || next === props.page) return;
  emit('update:page', next);
}
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <span class="text-muted-foreground text-xs">
      <slot name="summary">{{ summary }}</slot>
    </span>

    <div class="flex items-center gap-2">
      <span aria-live="polite" class="text-muted-foreground text-xs">
        {{ page }} / {{ pageCount }}
      </span>
      <Button
        :aria-label="$t('common.previousPage')"
        :disabled="!canGoPrev"
        size="icon"
        type="button"
        variant="outline"
        @click="go(page - 1)"
      >
        <QinIcon class="size-4" icon="lucide:chevron-left" />
      </Button>
      <Button
        :aria-label="$t('common.nextPage')"
        :disabled="!canGoNext"
        size="icon"
        type="button"
        variant="outline"
        @click="go(page + 1)"
      >
        <QinIcon class="size-4" icon="lucide:chevron-right" />
      </Button>
    </div>
  </div>
</template>

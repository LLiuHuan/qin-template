<script setup lang="ts">
/**
 * 列表上方工具栏：标题/描述在左，左侧附加内容（如筛选状态、批量选择）与右侧
 * 动作按钮（如新增/导入/导出）分列两端，窄屏自动换行不溢出。
 *
 * 具名插槽：
 * - default：标题右侧的左侧内容区。
 * - actions：右对齐的动作按钮区。
 */
defineOptions({ name: 'QinTableToolbar' });

withDefaults(
  defineProps<{
    title: string;
    description?: string;
  }>(),
  { description: '' },
);
</script>

<template>
  <div
    class="flex flex-wrap items-start justify-between gap-3"
    data-slot="table-toolbar"
  >
    <div class="flex min-w-0 flex-1 flex-wrap items-center gap-3">
      <div class="min-w-0 space-y-0.5">
        <h2 class="text-sm font-medium">
          {{ title }}
        </h2>
        <p
          v-if="description"
          class="text-muted-foreground text-xs leading-5 break-words"
        >
          {{ description }}
        </p>
      </div>
      <div v-if="$slots.default" class="flex flex-wrap items-center gap-2">
        <slot />
      </div>
    </div>

    <div
      v-if="$slots.actions"
      class="flex shrink-0 flex-wrap items-center gap-2"
      data-slot="table-toolbar-actions"
    >
      <slot name="actions" />
    </div>
  </div>
</template>

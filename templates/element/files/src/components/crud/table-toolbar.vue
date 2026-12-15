<!--
  列表上方工具栏（element-plus 适配层）

  与平台核心层 `@/components/core/data-view` 的 TableToolbar 保持相同的 props
  与插槽契约。工具栏本身只有排版，没有库控件，因此模板与核心层一致，
  单独保留这一份是为了让「每 UI 库适配层」目录结构统一：

    import TableToolbar from '@/components/crud/table-toolbar.vue';

  具名插槽：
  - default：标题右侧的左侧内容区（筛选状态、批量选择等）。
  - actions：右对齐的动作按钮区（ElButton 等由页面传入）。
-->
<script setup lang="ts">
defineOptions({ name: 'ElTableToolbar' });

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
        <div class="text-sm font-medium">
          {{ title }}
        </div>
        <div
          v-if="description"
          class="text-xs leading-5 break-words text-[var(--el-text-color-secondary)]"
        >
          {{ description }}
        </div>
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

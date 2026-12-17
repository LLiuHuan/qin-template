<!--
  列表页检索区容器（element-plus 适配层）

  与平台核心层 `@/components/core/data-view` 的 QueryPanel 保持完全相同的
  props / 插槽 / 事件契约，换库时只替换导入路径，页面代码不用改：

    import QueryPanel from '@/components/crud/query-panel.vue';

  外观交给 element-plus 自己（ElCard + ElButton 的默认样式），
  与「字号按各库自身默认值」的策略一致，不强行复刻 shadcn 的像素。

  具名插槽：
  - default：筛选控件（ElInput / ElSelect / ElDatePicker 等），与查询/重置按钮同一行。
  - actions：整块替换默认的「查询/重置」按钮组。
    传 actions 时内置按钮不再渲染，loading 需页面自行绑定到自定义按钮。
  - extra：筛选行末端动作区（例如「新增」），默认靠右，extra-align="start" 紧跟按钮。
  - hint：筛选行下方说明文案。

  事件：search（提交表单/点击查询）、reset（点击重置）。
-->
<script setup lang="ts">
import { ElButton, ElCard } from 'element-plus';
import { computed, ref, useId } from 'vue';

import {
  QinIcon,
  QinMorphIcon,
  chevronDownIcon,
  chevronUpIcon,
} from '@/components/core/base';
import { $t } from '@/locales';

defineOptions({ name: 'ElQueryPanel' });

const props = withDefaults(
  defineProps<{
    title?: string;
    description?: string;
    /** 是否显示折叠按钮；默认 false，筛选区常驻展示。 */
    collapsible?: boolean;
    /**
     * 查询按钮是否禁用/加载中，通常传 useListPage 的 loading。
     * 传 actions 时内置按钮不再渲染，loading 需页面自行绑定到自定义按钮。
     */
    loading?: boolean;
    /** 查询按钮文案；默认取 common.search。 */
    searchText?: string;
    /** 重置按钮文案；默认取 common.reset，需页面自定义时传入。 */
    resetText?: string;
    /** extra 插槽对齐：end（默认）靠右，start 紧跟查询/重置按钮。 */
    extraAlign?: 'start' | 'end';
  }>(),
  {
    collapsible: false,
    description: '',
    extraAlign: 'end',
    loading: false,
    resetText: '',
    searchText: '',
    title: '',
  },
);

const emit = defineEmits<{ reset: []; search: [] }>();

const isCollapsed = ref(false);
const bodyId = useId();
const hasHeader = computed(
  () => Boolean(props.title || props.description) || props.collapsible,
);
const resolvedSearchText = computed(
  () => props.searchText || $t('common.search'),
);
const resolvedResetText = computed(() => props.resetText || $t('common.reset'));
const toggleLabel = computed(() =>
  isCollapsed.value ? $t('common.expandFilters') : $t('common.collapseFilters'),
);

function handleSearch(): void {
  emit('search');
}

function handleReset(): void {
  emit('reset');
}

function toggleCollapsed(): void {
  isCollapsed.value = !isCollapsed.value;
}
</script>

<template>
  <ElCard class="crud-query-panel" shadow="never">
    <template v-if="hasHeader" #header>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0 space-y-0.5">
          <div v-if="title" class="text-sm font-medium">
            {{ title }}
          </div>
          <div
            v-if="description"
            class="text-xs leading-5 break-words text-[var(--el-text-color-secondary)]"
          >
            {{ description }}
          </div>
        </div>
        <ElButton
          v-if="collapsible"
          :aria-controls="bodyId"
          :aria-expanded="!isCollapsed"
          :aria-label="toggleLabel"
          link
          native-type="button"
          @click="toggleCollapsed"
        >
          <QinMorphIcon
            class="size-4"
            :icon="isCollapsed ? chevronDownIcon : chevronUpIcon"
          />
        </ElButton>
      </div>
    </template>

    <div v-show="!isCollapsed" :id="bodyId">
      <!-- 用 form 承载回车提交，键盘操作与点击查询按钮等价。 -->
      <form
        class="flex flex-wrap items-end gap-3"
        data-slot="query-panel-form"
        role="search"
        @submit.prevent="handleSearch"
      >
        <slot />

        <div v-if="$slots.actions" class="flex items-center gap-2">
          <slot name="actions" />
        </div>
        <div
          v-else
          class="flex items-center gap-2"
          data-slot="query-panel-actions"
        >
          <ElButton :loading="loading" native-type="submit" type="primary">
            <QinIcon v-if="!loading" class="mr-1 size-4" icon="lucide:search" />
            {{ resolvedSearchText }}
          </ElButton>
          <ElButton native-type="button" @click="handleReset">
            {{ resolvedResetText }}
          </ElButton>
        </div>

        <div
          v-if="$slots.extra"
          :class="[
            'flex shrink-0 flex-wrap items-center gap-2',
            extraAlign === 'end' ? 'ml-auto' : '',
          ]"
          data-slot="query-panel-extra"
        >
          <slot name="extra" />
        </div>
      </form>

      <p
        v-if="$slots.hint"
        class="mt-3 text-xs leading-5 text-[var(--el-text-color-secondary)]"
        data-slot="query-panel-hint"
      >
        <slot name="hint" />
      </p>
    </div>
  </ElCard>
</template>

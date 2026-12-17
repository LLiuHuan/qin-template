<script setup lang="ts">
import { computed, ref, useId } from 'vue';

import {
  QinIcon,
  QinMorphIcon,
  chevronDownIcon,
  chevronUpIcon,
} from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { $t } from '@/locales';

/**
 * 列表页检索区容器：统一「卡片 + 标题 + 筛选表单 + 查询/重置」的结构。
 * 只有容器与按钮外观，筛选控件由页面通过默认插槽提供，因此与具体 UI 库解耦。
 *
 * 具名插槽：
 * - default：筛选控件区（label/Input/Select 等），与查询/重置按钮同一行、自动换行。
 * - actions：整块替换默认的「查询/重置」按钮组；不传时使用内置按钮并 emit search/reset。
 *   传 actions 时内置按钮不再渲染，loading 需页面自行绑定到自定义按钮。
 * - extra：筛选行末端的动作区（例如「新增」按钮）。默认靠右（ml-auto），
 *   行宽不足时随行换行；传 extra-align="start" 可让它紧跟查询/重置按钮。
 * - hint：筛选行下方的说明文案（例如规则提示），自带 px-4 pb-3 text-xs 排版。
 *
 * 事件：search（提交表单/点击查询）、reset（点击重置）。
 */
defineOptions({ name: 'QinQueryPanel' });

const props = withDefaults(
  defineProps<{
    title?: string;
    description?: string;
    /** 是否显示折叠按钮；默认 false，筛选区常驻展示。 */
    collapsible?: boolean;
    /**
     * 查询按钮是否禁用，通常传 useListPage 的 loading。
     * 传 actions 时内置按钮不再渲染，loading 需页面自行绑定到自定义按钮。
     */
    loading?: boolean;
    /** 查询按钮文案；默认取 common.search，需页面自定义时传入。 */
    searchText?: string;
    /** 重置按钮文案；默认取 common.reset，需页面自定义时传入。 */
    resetText?: string;
    /**
     * extra 插槽的对齐方式：end（默认）靠右，start 紧跟查询/重置按钮。
     * 需要与既有页面「动作按钮紧跟筛选按钮」的排版保持一致时传 start。
     */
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
  <section
    :aria-label="title || undefined"
    class="border-border/70 bg-card rounded-xl border shadow-xs"
    data-slot="query-panel"
  >
    <header
      v-if="hasHeader"
      class="border-border/60 flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3"
      data-slot="query-panel-header"
    >
      <div class="min-w-0 space-y-0.5">
        <h2 v-if="title" class="text-sm font-medium">
          {{ title }}
        </h2>
        <p
          v-if="description"
          class="text-muted-foreground text-xs leading-5 break-words"
        >
          {{ description }}
        </p>
      </div>
      <Button
        v-if="collapsible"
        :aria-controls="bodyId"
        :aria-expanded="!isCollapsed"
        :aria-label="toggleLabel"
        size="icon-sm"
        type="button"
        variant="ghost"
        @click="toggleCollapsed"
      >
        <QinMorphIcon
          class="size-4"
          :icon="isCollapsed ? chevronDownIcon : chevronUpIcon"
        />
      </Button>
    </header>

    <div v-show="!isCollapsed" :id="bodyId">
      <!-- 用 form 承载回车提交，键盘操作与点击查询按钮等价。 -->
      <form
        class="flex flex-wrap items-end gap-3 p-4"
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
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ resolvedSearchText }}
          </Button>
          <Button type="button" variant="outline" @click="handleReset">
            {{ resolvedResetText }}
          </Button>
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
        class="text-muted-foreground px-4 pb-3 text-xs leading-5"
        data-slot="query-panel-hint"
      >
        <slot name="hint" />
      </p>
    </div>
  </section>
</template>

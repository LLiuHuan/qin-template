<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import type { AcceptableValue } from 'reka-ui';

import {
  QinIcon,
  QinMorphIcon,
  chevronDownIcon,
  chevronUpIcon,
  maximizeIcon,
  minimizeIcon,
  sortMorphIcon,
} from '@/components/core/base';
import type { SortMorphState } from '@/components/core/base';
import {
  DataTable,
  StatusBadge,
  useColumnDrag,
  useListSchema,
} from '@/components/core/data-view';
import type {
  ListColumn,
  ListDensity,
  ListOption,
  ListPaginationItem,
  ListSearchField,
  ListSort,
  ListTone,
  ListToolbarAction,
} from '@/components/core/data-view';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  NumberField,
  NumberFieldContent,
  NumberFieldInput,
} from '@/components/ui/number-field';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';

/**
 * 列表页：一份 schema 同时描述检索字段与表格列，页面只写配置与取数函数。
 *
 * 与组件库无关的部分（查询条件清洗、分页夹回、展开状态、列设置、排序筛选、
 * 视图外观持久化）都在 `@/components/core/data-view/schema` 的 useListSchema 里；
 * 本文件只负责用 shadcn 的基础控件把状态渲染出来。其它组件库的产物用同名的
 * ListPage 组件替换本文件（props / 插槽 / 事件保持一致）。
 *
 * 具名插槽：
 * - toolbar-left：表格上方功能行左侧的自定义按钮（如新增 / 批量删除 / 导入导出）。
 * - field-<prop>：自定义某个检索字段的控件；插槽参数 { field, value, setValue }。
 * - cell-<prop>：自定义某个单元格；插槽参数 { row, value, column, index }。
 * - actions：操作列内容；插槽参数 { row, index }，需配合 columns 里 type: 'actions'。
 * - empty：空态文案。
 *
 * 事件：row-click（行点击）、selection-change（勾选列变化）。
 */
defineOptions({ name: 'QinListPage' });

type Row = Record<string, unknown>;

const props = withDefaults(
  defineProps<{
    /** 检索字段 schema。 */
    fields?: ListSearchField[];
    /** 表格列 schema。 */
    columns: ListColumn[];
    /**
     * 取数适配器：返回当前页数据与总数。
     * list 用 object[] 而不是 Record<string, unknown>[]，页面才能直接传自己的
     * interface 行类型（interface 没有隐式索引签名）。
     * 排序 / 筛选是服务端条件，随 params 一起提交，不需要时忽略即可。
     */
    fetch: (
      params: Row & {
        page: number;
        pageSize: number;
        sort?: ListSort | null;
        filters?: Record<string, unknown[]>;
      },
    ) => Promise<{ list: object[]; total: number }>;
    /** 覆盖字段默认值（例如从路由 query 带进来的条件）。 */
    queryDefaults?: Row;
    pageSize?: number;
    immediate?: boolean;
    /** 检索区折叠时保留的字段数，默认 3。 */
    collapsedCount?: number;
    /** 列设置 / 视图状态的持久化 key；不传则不持久化。 */
    storageKey?: string;
    /** 行唯一键字段名，默认 id。 */
    rowKey?: string;
    /** 是否显示勾选列。 */
    selectable?: boolean;
    /** 是否显示序号列。 */
    index?: boolean;
    /** 表格上方功能行右侧的按钮与顺序；默认全部展示。 */
    toolbar?: ListToolbarAction[];
    /** 表格外观初始值（行高 / 斑马线 / 边框 / 表头背景），用户改动后会记住。 */
    table?: {
      density?: ListDensity;
      zebra?: boolean;
      border?: boolean;
      headerBackground?: boolean;
    };
    /** 分页配置：每页条数候选、位置、部件与顺序。 */
    pagination?: {
      pageSizes?: number[];
      align?: 'left' | 'center' | 'right';
      items?: ListPaginationItem[];
    };
    /** 查询按钮文案，默认「查询」。 */
    searchText?: string;
    /** 重置按钮文案，默认「重置」。 */
    resetText?: string;
    /** 展开按钮文案，默认「展开」。 */
    expandText?: string;
    /** 收起按钮文案，默认「收起」。 */
    collapseText?: string;
  }>(),
  {
    collapsedCount: 3,
    collapseText: '',
    expandText: '',
    fields: () => [],
    immediate: true,
    index: false,
    pageSize: 10,
    resetText: '',
    rowKey: 'id',
    searchText: '',
    selectable: false,
    storageKey: '',
  },
);

const emit = defineEmits<{
  'row-click': [row: Row, index: number];
  'selection-change': [rows: Row[]];
}>();

const {
  border,
  canConfigureColumns,
  canExpand,
  canMoveColumn,
  changePage,
  changePageSize,
  clearFilters,
  configurableColumns,
  density,
  error,
  expanded,
  filters,
  fullscreen,
  headerBackground,
  isColumnPinned,
  isColumnVisible,
  loading,
  moveColumn,
  moveColumnTo,
  page,
  pageCount,
  pageSize,
  pageSizes,
  paginationAlign,
  paginationItems,
  query,
  refresh,
  reset,
  resetColumns,
  rows,
  search,
  searchVisible,
  searching,
  setDensity,
  setFilter,
  sort,
  toggleBorder,
  toggleColumn,
  toggleExpanded,
  toggleFullscreen,
  toggleHeaderBackground,
  toggleSearchVisible,
  toggleSort,
  toggleZebra,
  toolbarActions,
  total,
  visibleColumns,
  visibleFields,
  zebra,
} = useListSchema<Row, Row>({
  fields: props.fields,
  columns: props.columns,
  collapsedCount: props.collapsedCount,
  fetch: (params) =>
    props.fetch(params) as Promise<{ list: Row[]; total: number }>,
  immediate: props.immediate,
  pageSize: props.pageSize,
  pagination: props.pagination,
  queryDefaults: props.queryDefaults,
  storageKey: props.storageKey,
  table: props.table,
  toolbar: props.toolbar,
});

const uid = useId();
/** 下拉框的「不限」哨兵：reka-ui 的 Select 不接受空字符串作为选项值。 */
const ALL_OPTION = '__all__';

const {
  dragging,
  handlers: dragHandlers,
  over,
} = useColumnDrag({
  moveTo: moveColumnTo,
});

const selectedKeys = ref<string[]>([]);
/** 跳页输入框：默认显示当前页，输入回车或失焦时跳转并夹回范围内。 */
const jumpPage = ref<number>(page.value);

watch(page, (next) => {
  jumpPage.value = next;
});

const searchLabel = computed(() => props.searchText || $t('common.search'));
const resetLabel = computed(() => props.resetText || $t('common.reset'));
const expandLabel = computed(() => props.expandText || $t('common.expand'));
const collapseLabel = computed(
  () => props.collapseText || $t('common.collapse'),
);

/** 行高 → 单元格内边距。 */
const cellPadding = computed(() => {
  if (density.value === 'compact') return 'px-2 py-1';
  if (density.value === 'loose') return 'px-4 py-3.5';
  return 'px-3 py-2';
});

const densityOptions = computed<{ label: string; value: ListDensity }[]>(() => [
  { label: $t('common.densityCompact'), value: 'compact' },
  { label: $t('common.densityDefault'), value: 'default' },
  { label: $t('common.densityLoose'), value: 'loose' },
]);

const paginationJustify = computed(() => {
  if (paginationAlign.value === 'left') return 'justify-start';
  if (paginationAlign.value === 'right') return 'justify-end';
  return 'justify-center';
});

/** 页码窗口：首尾常驻，当前页左右各一页，其余用省略号折叠。 */
const pageNumbers = computed<(number | 'gap')[]>(() => {
  const count = pageCount.value;
  if (count <= 7) {
    return Array.from({ length: count }, (_, index) => index + 1);
  }
  const current = page.value;
  const result: (number | 'gap')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(count - 1, current + 1);
  if (start > 2) result.push('gap');
  for (let index = start; index <= end; index += 1) result.push(index);
  if (end < count - 1) result.push('gap');
  result.push(count);
  return result;
});

function rawValue(prop: string): unknown {
  return (query as Row)[prop];
}

function textValue(prop: string): string {
  const value = rawValue(prop);
  return value === null || value === undefined ? '' : String(value);
}

function boolValue(prop: string): boolean {
  return Boolean(rawValue(prop));
}

function rangeValue(prop: string, position: number): string {
  const value = rawValue(prop);
  if (!Array.isArray(value)) return '';
  const item: unknown = value[position];
  return item === null || item === undefined ? '' : String(item);
}

function setValue(prop: string, value: unknown): void {
  (query as Row)[prop] = value;
}

function setRangeValue(prop: string, position: number, value: string): void {
  const current = rawValue(prop);
  const next = Array.isArray(current) ? [...current] : ['', ''];
  next[position] = value;
  setValue(prop, next);
}

/** 下拉框值统一走字符串；回写时按 options 还原成原始类型（数字状态码等）。 */
function selectValue(prop: string): string {
  const value = rawValue(prop);
  if (value === '' || value === null || value === undefined) return ALL_OPTION;
  return String(value);
}

function handleSelectChange(
  prop: string,
  options: ListOption[] | undefined,
  value: AcceptableValue,
): void {
  const next = value === null ? ALL_OPTION : String(value);
  if (next === ALL_OPTION) {
    setValue(prop, '');
    return;
  }
  const matched = options?.find((option) => String(option.value) === next);
  setValue(prop, matched ? matched.value : next);
}

function inputId(prop: string): string {
  return `list-${uid}-${prop}`;
}

/** 字段 span → 栅格类；栅格固定 4 列，窄屏退化为单列。 */
function fieldClass(field: ListSearchField): string {
  const span = Math.min(4, Math.max(1, field.span ?? 1));
  if (span === 4) return 'sm:col-span-2 xl:col-span-4';
  if (span === 3) return 'sm:col-span-2 xl:col-span-3';
  if (span === 2) return 'sm:col-span-2';
  return '';
}

function rowKeyOf(row: Row, position: number): string {
  const value = row[props.rowKey];
  return value === null || value === undefined
    ? String(position)
    : String(value);
}

function optionOf(
  options: ListOption[] | undefined,
  value: unknown,
): ListOption | undefined {
  return options?.find((option) => String(option.value) === String(value));
}

function cellText(column: ListColumn, row: Row): string {
  const value = row[column.prop];
  if (column.formatter) return column.formatter(row, value);
  const option = optionOf(column.options, value);
  if (option) return option.label;
  if (value === null || value === undefined) return '';
  return String(value);
}

function cellTone(column: ListColumn, row: Row): ListTone {
  return optionOf(column.options, row[column.prop])?.tone ?? 'muted';
}

function cellAlign(column: ListColumn): string {
  if (column.align === 'center') return 'text-center';
  if (column.align === 'right') return 'text-right';
  return 'text-left';
}

function cellStyle(column: ListColumn): Record<string, string> {
  const style: Record<string, string> = {};
  if (column.width !== undefined) {
    style.width =
      typeof column.width === 'number'
        ? `${String(column.width)}px`
        : column.width;
  }
  if (column.minWidth !== undefined) {
    style.minWidth =
      typeof column.minWidth === 'number'
        ? `${String(column.minWidth)}px`
        : column.minWidth;
  }
  return style;
}

/**
 * 表头/单元格的额外边框：跟随「设置 → 边框」。
 * 始终保留 1px 的右/下边框，关闭时只把颜色设为透明 —— 这样切换边框不会改变
 * 单元格尺寸与行高（否则每次开关都会抖 1px）。外层卡片已有边框，所以末列末行
 * 仍由调用处把对应边归零，避免与外框叠成 2px。
 */
const borderClass = computed(() =>
  border.value
    ? 'border-border/60 border-r border-b'
    : 'border-transparent border-r border-b',
);

/** 斑马线：偶数行（从 0 开始算，即第 2、4 行）加底色。 */
function rowClass(position: number): string {
  if (!zebra.value) return '';
  return position % 2 === 1 ? 'bg-muted/30' : '';
}

function sortState(prop: string): SortMorphState {
  const current = sort.value;
  if (!current || current.prop !== prop) return 'none';
  return current.order === 'asc' ? 'asc' : 'desc';
}

function sortActive(prop: string): boolean {
  return sort.value?.prop === prop;
}

function ariaSort(prop: string): 'ascending' | 'descending' | 'none' {
  const state = sortState(prop);
  if (state === 'asc') return 'ascending';
  if (state === 'desc') return 'descending';
  return 'none';
}

function filterActive(prop: string): boolean {
  return (filters.value[prop]?.length ?? 0) > 0;
}

function isFilterChecked(prop: string, value: unknown): boolean {
  return (
    filters.value[prop]?.some((item) => String(item) === String(value)) ?? false
  );
}

function toggleFilter(prop: string, value: unknown): void {
  const current: unknown[] = filters.value[prop] ?? [];
  const exists = current.some((item) => String(item) === String(value));
  const next = exists
    ? current.filter((item) => String(item) !== String(value))
    : [...current, value];
  setFilter(prop, next);
}

function toggleRow(row: Row, position: number): void {
  const key = rowKeyOf(row, position);
  selectedKeys.value = selectedKeys.value.includes(key)
    ? selectedKeys.value.filter((item) => item !== key)
    : [...selectedKeys.value, key];
  emit(
    'selection-change',
    rows.value.filter((item, index) =>
      selectedKeys.value.includes(rowKeyOf(item, index)),
    ),
  );
}

function isRowSelected(row: Row, position: number): boolean {
  return selectedKeys.value.includes(rowKeyOf(row, position));
}

const allSelected = computed(
  () =>
    rows.value.length > 0 && selectedKeys.value.length === rows.value.length,
);

function toggleAll(): void {
  const nextAll = !allSelected.value;
  selectedKeys.value = nextAll
    ? rows.value.map((row, position) => rowKeyOf(row, position))
    : [];
  emit('selection-change', nextAll ? [...rows.value] : []);
}

function handleRowClick(row: Row, position: number): void {
  emit('row-click', row, position);
}

function handlePageSizeChange(value: AcceptableValue): void {
  void changePageSize(Number(value));
}

function submitJump(): void {
  const next = Math.trunc(Number(jumpPage.value));
  if (!Number.isFinite(next)) {
    jumpPage.value = page.value;
    return;
  }
  const target = Math.min(Math.max(next, 1), Math.max(pageCount.value, 1));
  jumpPage.value = target;
  if (target !== page.value) void changePage(target);
}

function toolbarLabel(action: ListToolbarAction): string {
  if (action === 'refresh') return $t('common.refresh');
  if (action === 'search') return $t('common.search');
  if (action === 'density') return $t('common.density');
  if (action === 'fullscreen') {
    return fullscreen.value
      ? $t('common.exitFullscreen')
      : $t('common.fullscreen');
  }
  if (action === 'columns') return $t('common.columns');
  return $t('common.settings');
}
</script>

<template>
  <div
    :class="
      fullscreen
        ? 'bg-background fixed inset-0 z-50 space-y-4 overflow-auto p-4'
        : 'space-y-4'
    "
    data-slot="list-page"
  >
    <section
      v-if="searchVisible && visibleFields.length > 0"
      class="border-border/70 bg-card rounded-xl border shadow-xs"
      data-slot="query-panel"
    >
      <form
        class="p-4"
        data-slot="query-panel-form"
        role="search"
        @submit.prevent="search"
      >
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div
            v-for="field in visibleFields"
            :key="field.prop"
            class="flex min-w-0 items-center gap-2"
            :class="fieldClass(field)"
          >
            <label
              class="text-muted-foreground w-16 shrink-0 text-right text-xs"
              :for="inputId(field.prop)"
            >
              {{ field.label }}
            </label>

            <div class="min-w-0 flex-1">
              <slot
                :name="`field-${field.prop}`"
                :field="field"
                :set-value="(value: unknown) => setValue(field.prop, value)"
                :value="rawValue(field.prop)"
              >
                <div
                  v-if="field.type === 'switch'"
                  class="flex h-8 items-center"
                >
                  <Switch
                    :id="inputId(field.prop)"
                    :model-value="boolValue(field.prop)"
                    @update:model-value="
                      (next: boolean) => setValue(field.prop, next)
                    "
                  />
                </div>

                <Select
                  v-else-if="field.type === 'select'"
                  :model-value="selectValue(field.prop)"
                  @update:model-value="
                    (next: AcceptableValue) =>
                      handleSelectChange(field.prop, field.options, next)
                  "
                >
                  <SelectTrigger
                    :id="inputId(field.prop)"
                    size="sm"
                    class="w-full"
                  >
                    <SelectValue
                      :placeholder="field.placeholder || $t('common.all')"
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem :value="ALL_OPTION">{{
                      $t('common.all')
                    }}</SelectItem>
                    <SelectItem
                      v-for="option in field.options ?? []"
                      :key="String(option.value)"
                      :disabled="option.disabled"
                      :value="String(option.value)"
                    >
                      {{ option.label }}
                    </SelectItem>
                  </SelectContent>
                </Select>

                <div
                  v-else-if="
                    field.type === 'daterange' || field.type === 'datetimerange'
                  "
                  class="flex items-center gap-2"
                >
                  <Input
                    :id="inputId(field.prop)"
                    class="h-8"
                    :model-value="rangeValue(field.prop, 0)"
                    :type="
                      field.type === 'daterange' ? 'date' : 'datetime-local'
                    "
                    @update:model-value="
                      (next: string | number) =>
                        setRangeValue(field.prop, 0, String(next))
                    "
                  />
                  <span class="text-muted-foreground text-xs">~</span>
                  <Input
                    class="h-8"
                    :model-value="rangeValue(field.prop, 1)"
                    :type="
                      field.type === 'daterange' ? 'date' : 'datetime-local'
                    "
                    @update:model-value="
                      (next: string | number) =>
                        setRangeValue(field.prop, 1, String(next))
                    "
                  />
                </div>

                <Input
                  v-else
                  :id="inputId(field.prop)"
                  class="h-8"
                  :model-value="textValue(field.prop)"
                  :placeholder="field.placeholder"
                  :type="
                    field.type === 'number'
                      ? 'number'
                      : field.type === 'date'
                        ? 'date'
                        : field.type === 'datetime'
                          ? 'datetime-local'
                          : field.type === 'time'
                            ? 'time'
                            : 'text'
                  "
                  @update:model-value="
                    (next: string | number) => setValue(field.prop, next)
                  "
                />
              </slot>
            </div>
          </div>

          <!-- 动作组固定落在检索区最后一行的右侧：重置 → 查询 → 展开/收起。 -->
          <div
            class="flex flex-wrap items-center justify-end gap-2 sm:col-span-2 xl:col-span-1 xl:col-start-4"
            data-slot="query-panel-actions"
          >
            <Button size="sm" type="button" variant="outline" @click="reset">
              {{ resetLabel }}
            </Button>
            <Button size="sm" type="submit" :disabled="searching">
              {{ searchLabel }}
            </Button>
            <Button
              v-if="canExpand"
              size="sm"
              type="button"
              variant="ghost"
              @click="toggleExpanded"
            >
              <QinMorphIcon
                class="size-4"
                :icon="expanded ? chevronUpIcon : chevronDownIcon"
              />
              {{ expanded ? collapseLabel : expandLabel }}
            </Button>
          </div>
        </div>
      </form>
    </section>

    <DataTable
      :empty="!loading && rows.length === 0"
      :error="error ?? false"
      :header-background="headerBackground"
      :loading="loading"
      @retry="refresh"
    >
      <template #toolbar>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <slot name="toolbar-left" />
          </div>

          <div class="flex items-center gap-1">
            <template v-for="action in toolbarActions" :key="action">
              <Button
                v-if="action === 'refresh'"
                :aria-label="toolbarLabel(action)"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="refresh"
              >
                <QinIcon class="size-4" icon="lucide:rotate-cw" />
              </Button>

              <Button
                v-else-if="action === 'search'"
                :aria-label="toolbarLabel(action)"
                :aria-pressed="searchVisible"
                :class="searchVisible ? 'text-primary-text' : ''"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="toggleSearchVisible"
              >
                <QinIcon class="size-4" icon="lucide:search" />
              </Button>

              <DropdownMenu v-else-if="action === 'density'">
                <DropdownMenuTrigger as-child>
                  <Button
                    :aria-label="toolbarLabel(action)"
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <QinIcon class="size-4" icon="lucide:align-justify" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" class="w-32">
                  <DropdownMenuItem
                    v-for="option in densityOptions"
                    :key="option.value"
                    @select="setDensity(option.value)"
                  >
                    <QinIcon
                      class="size-4"
                      :class="density === option.value ? '' : 'opacity-0'"
                      icon="lucide:check"
                    />
                    {{ option.label }}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                v-else-if="action === 'fullscreen'"
                :aria-label="toolbarLabel(action)"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="toggleFullscreen"
              >
                <QinMorphIcon
                  class="size-4"
                  :icon="fullscreen ? minimizeIcon : maximizeIcon"
                />
              </Button>

              <Popover v-else-if="action === 'columns' && canConfigureColumns">
                <PopoverTrigger as-child>
                  <Button
                    :aria-label="toolbarLabel(action)"
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <QinIcon class="size-4" icon="lucide:columns-3" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" class="w-64 p-2">
                  <div
                    class="flex items-center justify-between gap-2 px-2 py-1"
                  >
                    <span class="text-xs font-medium">{{
                      $t('common.columns')
                    }}</span>
                    <Button
                      class="h-6 px-2 text-xs"
                      size="sm"
                      type="button"
                      variant="ghost"
                      @click="resetColumns"
                    >
                      {{ $t('common.resetColumns') }}
                    </Button>
                  </div>
                  <div
                    class="max-h-64 overflow-y-auto px-0.5"
                    data-slot="column-settings-list"
                  >
                    <!--
                      固定列（操作列等）也列出来，但只读：没有把手、勾选框禁用、
                      不参与拖拽与上下移，位置永远在最后。
                    -->
                    <div
                      v-for="column in configurableColumns"
                      :key="column.prop"
                      v-bind="
                        isColumnPinned(column.prop)
                          ? {}
                          : dragHandlers(column.prop)
                      "
                      class="hover:bg-muted/60 flex items-center gap-2 rounded-sm px-1 py-1"
                      :class="[
                        dragging === column.prop ? 'opacity-40' : '',
                        over === column.prop && dragging !== column.prop
                          ? 'ring-ring/40 ring-1'
                          : '',
                      ]"
                      :data-column-pinned="isColumnPinned(column.prop)"
                    >
                      <QinIcon
                        class="text-muted-foreground size-3.5 shrink-0"
                        :class="
                          isColumnPinned(column.prop)
                            ? 'opacity-50'
                            : 'cursor-grab'
                        "
                        :icon="
                          isColumnPinned(column.prop)
                            ? 'lucide:lock'
                            : 'lucide:grip-vertical'
                        "
                      />
                      <Checkbox
                        :disabled="isColumnPinned(column.prop)"
                        :model-value="isColumnVisible(column.prop)"
                        @update:model-value="toggleColumn(column.prop)"
                      />
                      <span
                        class="min-w-0 flex-1 truncate text-sm"
                        :class="
                          isColumnPinned(column.prop)
                            ? 'text-muted-foreground cursor-default'
                            : 'cursor-pointer'
                        "
                        @click="
                          isColumnPinned(column.prop)
                            ? undefined
                            : toggleColumn(column.prop)
                        "
                      >
                        {{ column.label }}
                      </span>
                      <template v-if="!isColumnPinned(column.prop)">
                        <Button
                          :aria-label="$t('common.moveUp')"
                          :disabled="!canMoveColumn(column.prop, -1)"
                          class="size-6"
                          size="icon-sm"
                          type="button"
                          variant="ghost"
                          @click="moveColumn(column.prop, -1)"
                        >
                          <QinIcon class="size-3.5" icon="lucide:chevron-up" />
                        </Button>
                        <Button
                          :aria-label="$t('common.moveDown')"
                          :disabled="!canMoveColumn(column.prop, 1)"
                          class="size-6"
                          size="icon-sm"
                          type="button"
                          variant="ghost"
                          @click="moveColumn(column.prop, 1)"
                        >
                          <QinIcon
                            class="size-3.5"
                            icon="lucide:chevron-down"
                          />
                        </Button>
                      </template>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              <Popover v-else-if="action === 'settings'">
                <PopoverTrigger as-child>
                  <Button
                    :aria-label="toolbarLabel(action)"
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <QinIcon class="size-4" icon="lucide:settings-2" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" class="w-56 p-3">
                  <div class="space-y-2.5">
                    <label
                      class="flex items-center justify-between gap-3 text-sm"
                    >
                      {{ $t('common.zebra') }}
                      <Switch
                        :model-value="zebra"
                        @update:model-value="toggleZebra"
                      />
                    </label>
                    <label
                      class="flex items-center justify-between gap-3 text-sm"
                    >
                      {{ $t('common.tableBorder') }}
                      <Switch
                        :model-value="border"
                        @update:model-value="toggleBorder"
                      />
                    </label>
                    <label
                      class="flex items-center justify-between gap-3 text-sm"
                    >
                      {{ $t('common.headerBackground') }}
                      <Switch
                        :model-value="headerBackground"
                        @update:model-value="toggleHeaderBackground"
                      />
                    </label>
                  </div>
                </PopoverContent>
              </Popover>
            </template>
          </div>
        </div>
      </template>

      <template #header>
        <th
          v-if="selectable"
          class="w-10 px-3 py-2 text-center"
          :class="borderClass"
        >
          <Checkbox
            :aria-label="$t('common.all')"
            class="mx-auto"
            :model-value="allSelected"
            @update:model-value="toggleAll"
          />
        </th>
        <th
          v-if="index"
          class="w-12 text-left font-medium"
          :class="[cellPadding, borderClass]"
        >
          #
        </th>
        <th
          v-for="(column, columnIndex) in visibleColumns"
          :key="column.prop"
          class="font-medium whitespace-nowrap"
          :class="[
            cellPadding,
            borderClass,
            column.sortable ? 'cursor-pointer select-none' : '',
            columnIndex === visibleColumns.length - 1 ? 'border-r-0' : '',
          ]"
          :style="cellStyle(column)"
          :aria-sort="column.sortable ? ariaSort(column.prop) : undefined"
          :tabindex="column.sortable ? 0 : undefined"
          @click="column.sortable ? toggleSort(column.prop) : undefined"
          @keydown.enter.prevent="
            column.sortable ? toggleSort(column.prop) : undefined
          "
          @keydown.space.prevent="
            column.sortable ? toggleSort(column.prop) : undefined
          "
        >
          <div class="flex w-full items-center gap-1">
            <span class="min-w-0 flex-1 truncate" :class="cellAlign(column)">{{
              column.label
            }}</span>
            <span
              v-if="column.filterable || column.sortable"
              class="inline-flex shrink-0 items-center gap-0.5"
            >
              <Popover v-if="column.filterable">
                <PopoverTrigger as-child>
                  <Button
                    :aria-label="$t('common.filter')"
                    class="size-6"
                    :class="
                      filterActive(column.prop)
                        ? 'text-primary-text'
                        : 'text-muted-foreground'
                    "
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                    @click.stop
                  >
                    <QinIcon class="size-3.5" icon="lucide:filter" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" class="w-52 p-2">
                  <p class="text-muted-foreground px-2 pb-1 text-xs">
                    {{ column.label }}
                  </p>
                  <div class="max-h-56 overflow-y-auto">
                    <label
                      v-for="option in column.options ?? []"
                      :key="String(option.value)"
                      class="hover:bg-muted/60 flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm"
                    >
                      <Checkbox
                        :model-value="
                          isFilterChecked(column.prop, option.value)
                        "
                        @update:model-value="
                          toggleFilter(column.prop, option.value)
                        "
                      />
                      <span class="truncate">{{ option.label }}</span>
                    </label>
                  </div>
                  <div class="border-border/60 mt-2 border-t pt-2">
                    <Button
                      class="w-full justify-center"
                      size="sm"
                      type="button"
                      variant="ghost"
                      @click="clearFilters(column.prop)"
                    >
                      {{ $t('common.clearFilter') }}
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
              <QinMorphIcon
                v-if="column.sortable"
                class="size-3.5"
                :class="
                  sortActive(column.prop)
                    ? 'text-primary-text'
                    : 'text-muted-foreground'
                "
                :icon="sortMorphIcon(sortState(column.prop))"
              />
            </span>
          </div>
        </th>
      </template>

      <tr
        v-for="(row, position) in rows"
        :key="rowKeyOf(row, position)"
        class="hover:bg-muted/40 border-border/60 cursor-pointer border-t transition-colors"
        :class="[
          rowClass(position),
          position === rows.length - 1 ? '[&>td]:border-b-0' : '',
        ]"
        @click="handleRowClick(row, position)"
      >
        <td
          v-if="selectable"
          class="py-2 text-center"
          :class="[borderClass, 'px-3']"
          @click.stop
        >
          <Checkbox
            :aria-label="$t('common.actions')"
            class="mx-auto"
            :model-value="isRowSelected(row, position)"
            @update:model-value="toggleRow(row, position)"
          />
        </td>
        <td
          v-if="index"
          class="text-muted-foreground"
          :class="[cellPadding, borderClass]"
        >
          {{ (page - 1) * pageSize + position + 1 }}
        </td>
        <td
          v-for="(column, columnIndex) in visibleColumns"
          :key="column.prop"
          class="align-middle"
          :class="[
            cellPadding,
            cellAlign(column),
            borderClass,
            columnIndex === visibleColumns.length - 1 ? 'border-r-0' : '',
          ]"
          :style="cellStyle(column)"
        >
          <slot
            :name="`cell-${column.prop}`"
            :column="column"
            :index="position"
            :row="row"
            :value="row[column.prop]"
          >
            <slot
              v-if="column.type === 'actions'"
              name="actions"
              :index="position"
              :row="row"
            />
            <StatusBadge
              v-else-if="column.type === 'status' || column.type === 'tag'"
              :dot="column.type === 'status'"
              :tone="cellTone(column, row)"
            >
              {{ cellText(column, row) }}
            </StatusBadge>
            <span v-else>{{ cellText(column, row) }}</span>
          </slot>
        </td>
      </tr>

      <template #footer>
        <div
          class="flex flex-wrap items-center gap-3"
          :class="paginationJustify"
          data-slot="pagination"
        >
          <template v-for="item in paginationItems" :key="item">
            <span v-if="item === 'total'" class="text-muted-foreground text-xs">
              {{ $t('common.totalRecords', { total }) }}
            </span>

            <Select
              v-else-if="item === 'sizes'"
              :model-value="String(pageSize)"
              @update:model-value="handlePageSizeChange"
            >
              <SelectTrigger
                :aria-label="$t('common.pageSize')"
                class="h-8 w-auto min-w-28"
                size="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in pageSizes"
                  :key="option"
                  :value="String(option)"
                >
                  {{ $t('common.pageSizeOption', { size: option }) }}
                </SelectItem>
              </SelectContent>
            </Select>

            <Button
              v-else-if="item === 'prev'"
              :aria-label="$t('common.previousPage')"
              :disabled="page <= 1"
              size="icon-sm"
              type="button"
              variant="outline"
              @click="changePage(page - 1)"
            >
              <QinIcon class="size-4" icon="lucide:chevron-left" />
            </Button>

            <div v-else-if="item === 'pager'" class="flex items-center gap-1">
              <template
                v-for="(entry, position) in pageNumbers"
                :key="`${entry}-${position}`"
              >
                <span
                  v-if="entry === 'gap'"
                  class="text-muted-foreground px-1 text-xs"
                >
                  …
                </span>
                <Button
                  v-else
                  :aria-current="entry === page ? 'page' : undefined"
                  class="min-w-8"
                  size="icon-sm"
                  type="button"
                  :variant="entry === page ? 'default' : 'outline'"
                  @click="changePage(entry)"
                >
                  {{ entry }}
                </Button>
              </template>
            </div>

            <Button
              v-else-if="item === 'next'"
              :aria-label="$t('common.nextPage')"
              :disabled="page >= pageCount"
              size="icon-sm"
              type="button"
              variant="outline"
              @click="changePage(page + 1)"
            >
              <QinIcon class="size-4" icon="lucide:chevron-right" />
            </Button>

            <div
              v-else-if="item === 'jumper'"
              class="text-foreground flex items-center gap-1 text-xs"
            >
              {{ $t('common.jumpTo') }}
              <NumberField
                v-model="jumpPage"
                :max="pageCount"
                :min="1"
                @update:model-value="submitJump"
              >
                <NumberFieldContent>
                  <NumberFieldInput
                    :aria-label="$t('common.jumpTo')"
                    class="text-foreground h-8 w-14 text-center text-xs"
                    @blur="submitJump"
                    @keydown.enter.prevent="submitJump"
                  />
                </NumberFieldContent>
              </NumberField>
              {{ $t('common.page') }}
            </div>
          </template>
        </div>
      </template>
    </DataTable>
  </div>
</template>

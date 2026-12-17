<!--
  TDesign 列表页适配层。

  与 shadcn 版本共用 `useListSchema` 逻辑层：查询条件、排序、筛选、分页、列顺序/显隐、
  外观偏好、全屏等状态全部由逻辑层维护，本文件只负责把它们映射到 tdesign-vue-next 的
  组件与交互上。

  TDesign 特有的坑（改这个文件前先看一遍）：
  1. `t-table` 没有 `rowSelection` 属性。勾选列要写成 `{ colKey: 'row-select', type: 'multiple' }`，
     再用 `selected-row-keys` 受控、`@select-change` 回写。库自带的 checkbox 已经占满单元格并居中。
  2. `t-table` 也没有通用的序号列类型（内置 serial-number 用的是表格自己的分页，外部受控分页时
     拿不到全局行号），所以 `index` 为 true 时由这里补一个 `colKey: 'index'` 的列自己算。
  3. 单元格只能走「与 colKey 同名的插槽」：`cell` 函数会遮蔽插槽，而 `colKey` 一律用 `column.prop`，
     这样 `cell-<prop>` 契约插槽才能生效。表头同理——标题写成字符串，并在表格上用同名插槽渲染自定义表头。
  4. 分页组件只有 `change` 一个事件，页码和每页条数都从 `pageInfo` 里拆，必须比较 `pageSize` 才能分流。
  5. 语义色映射：tdesign 的 Tag/Switch 用 theme=`success | warning | danger`，没有 info/muted，
     `ListTone` 里的 info/muted 要降级到 default；状态点则用自己画的圆点 + 设计 token 上色。
  6. tdesign 的 Button `type` 是原生 type（submit/reset/button），主题走 `theme`/`variant`；
     表单里不写 `type` 的按钮默认就是 submit（会导致点重置也触发查询），所以重置、展开都要显式
     `type="button"`。
  7. `DateRangePicker` 和 `DatePicker` 是两个组件，日期区间必须单独渲染；datetime 用 DatePicker 的
     `enable-time-picker`。
  8. `Popup` 在 `trigger="click"` 时内部点击一般不会关闭（document mousedown 会判断是否在 popper 内），
     但为了兼容嵌套点击/拖拽，内容区仍加 `@click.stop`；另外 click 触发不监听 Esc，关闭要自己挂全局监听。
  9. 分页组件的子节点顺序固定（total → sizes → prev → pager → next → jumper），也没有默认插槽，
     不能把自绘的跳页框塞进去；这里用 CSS `order`（变量由 `paginationItems` 顺序生成）重排，
     并把根节点设成 `display: contents`，让库的内部件和自绘跳页框一起成为外层 flex 的 item，
     顺序能力才不会因为自绘跳页而退化。
  10. 分页组件默认 `width: 100%; justify-content: flex-end` 且 total 是 `flex: 1`，要居中/靠左时
      必须覆盖根节点和 total 的 flex，否则会被 total 撑开。
  11. 内置跳页是 `InputNumber` 外包 `InputAdornment`（append 写死成「/ N 页」），输入框宽 56px
      且样式由库锁死。为了和 shadcn 版同构（「前往 [ ] 页」），跳页自绘：`theme="normal"` 才没有
      加减按钮，`align="center"` 才居中，失焦/回车都提交并夹回 `[1, pageCount]`。
-->
<script setup lang="ts">
import type { CSSProperties } from 'vue';
import type {
  ListColumn,
  ListDensity,
  ListOption,
  ListPaginationConfig,
  ListPaginationItem,
  ListSearchField,
  ListSort,
  ListTableAppearance,
  ListTone,
  ListToolbarAction,
} from '@/components/core/data-view/schema/types';
import type {
  PrimaryTableCol,
  RowEventContext,
  SelectOptions,
  TableSort,
} from 'tdesign-vue-next';
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from 'vue';
import {
  Alert,
  Button,
  Cascader,
  Checkbox,
  CheckboxGroup,
  DatePicker,
  DateRangePicker,
  Input,
  InputNumber,
  Pagination,
  Popup,
  Radio,
  RadioGroup,
  Select,
  Switch,
  Table,
  Tag,
  Textarea,
  TimePicker,
  TreeSelect,
} from 'tdesign-vue-next';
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
import { useColumnDrag } from '@/components/core/data-view/schema/use-column-drag';
import { useListSchema } from '@/components/core/data-view/schema/use-list-schema';
import { $t } from '@/locales';

defineOptions({ name: 'TdesignListPage' });

type Row = Record<string, unknown>;

const props = withDefaults(
  defineProps<{
    fields?: ListSearchField[];
    columns: ListColumn<Row>[];
    fetch: (
      params: Row & {
        page: number;
        pageSize: number;
        sort?: ListSort | null;
        filters?: Record<string, unknown[]>;
      },
    ) => Promise<{ list: object[]; total: number }>;
    queryDefaults?: Record<string, unknown>;
    pageSize?: number;
    immediate?: boolean;
    collapsedCount?: number;
    storageKey?: string;
    rowKey?: string;
    selectable?: boolean;
    index?: boolean;
    toolbar?: ListToolbarAction[];
    table?: ListTableAppearance;
    pagination?: ListPaginationConfig;
    searchText?: string;
    resetText?: string;
    expandText?: string;
    collapseText?: string;
  }>(),
  {
    collapsedCount: 3,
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
    collapseText: '',
    table: undefined,
    toolbar: undefined,
    pagination: undefined,
    queryDefaults: undefined,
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
  fetch: (params) =>
    props.fetch(params) as Promise<{ list: Row[]; total: number }>,
  queryDefaults: props.queryDefaults,
  pageSize: props.pageSize,
  immediate: props.immediate,
  collapsedCount: props.collapsedCount,
  storageKey: props.storageKey,
  toolbar: props.toolbar,
  table: props.table,
  pagination: props.pagination,
});

const searchLabel = computed(() => props.searchText || $t('common.search'));
const resetLabel = computed(() => props.resetText || $t('common.reset'));
const expandLabel = computed(() => props.expandText || $t('common.expand'));
const collapseLabel = computed(
  () => props.collapseText || $t('common.collapse'),
);

/* -------------------------------------------------------------------------- */
/* 检索区                                                                      */
/* -------------------------------------------------------------------------- */

function fieldClass(span?: number) {
  const n = Math.min(4, Math.max(1, span ?? 1));
  return `list-page__field--span-${n}`;
}

function setValue(prop: string, value: unknown) {
  (query as Row)[prop] = value;
}

function textValue(prop: string): string {
  const value = (query as Row)[prop];
  return typeof value === 'string' || typeof value === 'number'
    ? String(value)
    : '';
}

function numberValue(prop: string): number | undefined {
  const value = (query as Row)[prop];
  return typeof value === 'number' ? value : undefined;
}

function selectValue(
  prop: string,
): string | number | boolean | Array<string | number | boolean> | undefined {
  const value = (query as Row)[prop];
  if (value === '' || value === null || value === undefined) return undefined;
  return value as string | number | boolean | Array<string | number | boolean>;
}

/** 单选组只接受标量，select 允许多选数组，所以这里单独窄化。 */
function radioValue(prop: string): string | number | boolean | undefined {
  const value = selectValue(prop);
  return Array.isArray(value) ? undefined : value;
}

function boolValue(prop: string): boolean {
  return Boolean((query as Row)[prop]);
}

function arrayValue(prop: string): Array<string | number | boolean> {
  const value = (query as Row)[prop];
  return Array.isArray(value)
    ? (value as Array<string | number | boolean>)
    : [];
}

/** DateRangePicker 只接受数组，清空时传空数组（不要传 ''）。 */
function rangeValue(prop: string): Array<string | number> {
  const value = (query as Row)[prop];
  return Array.isArray(value) ? (value as Array<string | number>) : [];
}

function handleRangeChange(prop: string, value: unknown) {
  setValue(prop, Array.isArray(value) ? value : []);
}

function cascaderValue(prop: string) {
  const value = (query as Row)[prop];
  return value as string | number | Array<string | number> | undefined;
}

function treeValue(prop: string) {
  const value = (query as Row)[prop];
  return value as string | number | Array<string | number> | undefined;
}

/**
 * Cascader / TreeSelect 的 value 只接受 string | number，ListOption 允许 boolean；
 * 这里做一次窄化（布尔值在树形选择里没有意义，转成字符串）。
 */
function treeOptions(field: { options?: ListOption[] }) {
  return (field.options ?? []).map((option) => ({
    label: option.label,
    value:
      typeof option.value === 'string' || typeof option.value === 'number'
        ? option.value
        : String(option.value),
    disabled: option.disabled,
  }));
}

/* -------------------------------------------------------------------------- */
/* 工具栏                                                                      */
/* -------------------------------------------------------------------------- */

const densityOpen = ref(false);
const columnsOpen = ref(false);
const settingsOpen = ref(false);
const filterOpen = reactive<Record<string, boolean>>({});

function toolbarLabel(action: ListToolbarAction) {
  if (action === 'refresh') return $t('common.refresh');
  if (action === 'search') return $t('common.search');
  if (action === 'density') return $t('common.density');
  if (action === 'fullscreen')
    return fullscreen.value
      ? $t('common.exitFullscreen')
      : $t('common.fullscreen');
  if (action === 'columns') return $t('common.columns');
  if (action === 'settings') return $t('common.settings');
  return action;
}

const densityOptions = computed<Array<{ label: string; value: ListDensity }>>(
  () => [
    { label: $t('common.densityCompact'), value: 'compact' },
    { label: $t('common.densityDefault'), value: 'default' },
    { label: $t('common.densityLoose'), value: 'loose' },
  ],
);

function chooseDensity(value: ListDensity) {
  setDensity(value);
  densityOpen.value = false;
}

/** tdesign 的 size 只有 small/medium/large，和紧凑/默认/宽松一一对应。 */
const tableSize = computed<'small' | 'medium' | 'large'>(() => {
  if (density.value === 'compact') return 'small';
  if (density.value === 'loose') return 'large';
  return 'medium';
});

/**
 * 列设置的拖拽排序：手势由逻辑层的 useColumnDrag 提供，
 * 顺序调整交给 moveColumnTo（只改逻辑层的 columnOrder），本文件不维护顺序副本。
 */
const {
  dragging,
  handlers: dragHandlers,
  over,
} = useColumnDrag({
  moveTo: moveColumnTo,
});

/* -------------------------------------------------------------------------- */
/* 表格：列、排序、筛选、勾选                                                  */
/* -------------------------------------------------------------------------- */

const selectedKeys = ref<Array<string | number>>([]);

function headerSlotName(column: ListColumn<Row>) {
  // 列标题用「不可能和业务插槽重名」的前缀，避免覆盖调用方的 header-<prop>。
  return `list-page-header-${column.prop}`;
}

const tableColumns = computed<PrimaryTableCol<Row>[]>(() => {
  const list: PrimaryTableCol<Row>[] = [];

  // 库没有 rowSelection 属性，只能造一个 colKey 为 row-select 的列。
  if (props.selectable) {
    list.push({
      colKey: 'row-select',
      type: 'multiple',
      width: 48,
      align: 'center',
    });
  }

  // 库没有序号列；这里自绘，行号 = (page - 1) * pageSize + 当前页下标 + 1。
  if (props.index) {
    list.push({ colKey: 'index', title: '#', width: 56, align: 'center' });
  }

  for (const column of visibleColumns.value) {
    list.push({
      colKey: column.prop,
      // 字符串标题 + 同名插槽 = 自定义表头；排序/筛选图标由库包在外层。
      title: headerSlotName(column),
      width: column.width,
      minWidth: column.minWidth,
      align: column.align,
      fixed: column.fixed,
      // 表头不要再包 TEllipsis，否则筛选弹层会被 Tooltip 包一层，点不开。
      ellipsis: column.type !== 'actions',
      ellipsisTitle: false,
      // 不用库内置 sorter：它只能画固定的双箭头，表头布局也不可控。
      // 排序图标 / 筛选按钮统一在 header 插槽里自绘，点击整格仍走同一条 sort 逻辑。
      attrs: column.sortable
        ? (context: { type?: string }) => {
            if (context.type !== 'th') return {};
            return {
              class: 'list-page__th-cell--sortable',
              'aria-sort': ariaSort(column.prop),
              tabindex: 0,
              onClick: () => {
                handleSortChange({ sortBy: column.prop, descending: false });
              },
              onKeydown: (event: KeyboardEvent) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                handleSortChange({ sortBy: column.prop, descending: false });
              },
            };
          }
        : undefined,
    });
  }

  return list;
});

const tableSort = computed<TableSort | undefined>(() => {
  const current = sort.value;
  return current
    ? { sortBy: current.prop, descending: current.order === 'desc' }
    : undefined;
});

/**
 * tdesign 自己按 asc → desc → 取消 循环，并在第三次点击时抛 undefined；
 * 逻辑层的 toggleSort 也是同样的循环。这里不相信 payload 的 descending，
 * 只把点击当成「切到下一态」：有值就 toggle 当前列，undefined 就取消当前列。
 */
function handleSortChange(next?: TableSort) {
  if (next) {
    const info = Array.isArray(next) ? next[0] : next;
    if (info?.sortBy) toggleSort(info.sortBy);
    return;
  }
  if (sort.value) toggleSort(sort.value.prop);
}

/** 表头排序图标的三态：不属于当前排序列时是 none（不高亮）。 */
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

function rawValue(row: Row, column: { prop: string }) {
  return row[column.prop];
}

function optionOf(
  column: ListColumn<Row>,
  value: unknown,
): ListOption | undefined {
  return column.options?.find((option) => option.value === value);
}

function cellText(row: Row, column: ListColumn<Row>): string {
  const value = rawValue(row, column);
  if (column.formatter) return column.formatter(row, value);
  const option = optionOf(column, value);
  if (option) return option.label;
  return value === null || value === undefined || value === ''
    ? '-'
    : String(value);
}

/** ListTone → tdesign Tag theme；info/muted 没有对应主题，落到 default。 */
function tagTheme(
  column: ListColumn<Row>,
  value: unknown,
): 'default' | 'primary' | 'success' | 'warning' | 'danger' {
  const tone = optionOf(column, value)?.tone;
  if (tone === 'success' || tone === 'warning' || tone === 'danger')
    return tone;
  if (tone === 'info') return 'primary';
  return 'default';
}

function dotTone(
  column: ListColumn<Row>,
  value: unknown,
): ListTone | 'default' {
  return optionOf(column, value)?.tone ?? 'default';
}

function handleTableSelect(
  keys: Array<string | number>,
  context: SelectOptions<Row>,
) {
  // useRowSelect 内部用 includes 严格比较，keys 必须保留原始类型（number 不能转成 string）。
  selectedKeys.value = [...keys];
  const selected = (context?.selectedRowData ?? []).filter((row): row is Row =>
    Boolean(row),
  );
  emit('selection-change', selected);
}

function handleRowClick(context: RowEventContext<Row>) {
  emit('row-click', context.row, context.index);
}

function isFilterChecked(prop: string, value: unknown) {
  return (filters.value[prop] ?? []).includes(value);
}

function toggleFilter(prop: string, value: unknown, checked: boolean) {
  const current = filters.value[prop] ?? [];
  const next = checked
    ? [...current, value]
    : current.filter((item) => item !== value);
  setFilter(prop, next);
}

function filterActive(prop: string) {
  return (filters.value[prop] ?? []).length > 0;
}

/* -------------------------------------------------------------------------- */
/* 分页                                                                        */
/* -------------------------------------------------------------------------- */

const pageSizeSelectOptions = computed(() =>
  pageSizes.value.map((size) => ({
    label: $t('common.pageSizeOption', { size }),
    value: size,
  })),
);

const paginationAlignClass = computed(
  () => `list-page__pagination--${paginationAlign.value}`,
);

const showPrev = computed(() => paginationItems.value.includes('prev'));
const showNext = computed(() => paginationItems.value.includes('next'));

function showPaginationItem(item: ListPaginationItem) {
  return paginationItems.value.includes(item);
}

/**
 * tdesign 的分页顺序写死在模板里，只能靠 flex order 重排；
 * 变量名按 item 生成，CSS 里对每个分区读对应的变量。
 */
const paginationOrderStyle = computed<CSSProperties>(() => {
  const style: CSSProperties = {};
  paginationItems.value.forEach((item, index) => {
    style[`--lp-order-${item}`] = String(index);
  });
  return style;
});

/** tdesign 只有 change 事件，页码和每页条数都从这里拆。 */
function handlePageChange(pageInfo: { current: number; pageSize: number }) {
  if (pageInfo.pageSize !== pageSize.value) {
    changePageSize(pageInfo.pageSize);
    return;
  }
  changePage(pageInfo.current);
}

/**
 * 跳页输入框：默认显示当前页；失焦或回车都提交，提交后回写最终页码（不清空），
 * 越界夹回 [1, pageCount]。当前页被别处改动时同步进来。
 */
const jumpPage = ref<number | string>(page.value);

watch(page, (next) => {
  jumpPage.value = next;
});

function submitJump() {
  const raw = jumpPage.value;
  const next = Math.trunc(Number(raw));
  // 清空/非法输入回落到当前页，避免失焦时把用户送到第 1 页。
  if (
    raw === '' ||
    raw === null ||
    raw === undefined ||
    !Number.isFinite(next)
  ) {
    jumpPage.value = page.value;
    return;
  }
  const target = Math.min(Math.max(next, 1), Math.max(pageCount.value, 1));
  jumpPage.value = target;
  if (target !== page.value) void changePage(target);
}

/* -------------------------------------------------------------------------- */
/* 键盘                                                                        */
/* -------------------------------------------------------------------------- */

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  for (const prop of Object.keys(filterOpen)) {
    filterOpen[prop] = false;
  }
  columnsOpen.value = false;
  densityOpen.value = false;
  settingsOpen.value = false;
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <div
    class="list-page"
    :class="{ 'list-page--fullscreen': fullscreen }"
    data-slot="list-page"
  >
    <!-- 检索区：4 列栅格，窄屏 1 列、中屏 2 列；字段通过 span 控制占几列。 -->
    <section
      v-if="searchVisible && visibleFields.length > 0"
      class="list-page__search"
      data-slot="query-panel"
    >
      <form
        class="list-page__form"
        role="search"
        data-slot="query-panel-form"
        @submit.prevent="search"
      >
        <div
          v-for="field in visibleFields"
          :key="field.prop"
          class="list-page__field"
          :class="[
            fieldClass(field.span),
            { 'list-page__field--switch': field.type === 'switch' },
          ]"
          data-field
          :data-field-prop="field.prop"
        >
          <label class="list-page__label">{{ field.label }}</label>

          <!-- 自定义字段：整个控件交给调用方，插槽参数与 shadcn 完全一致。 -->
          <slot
            v-if="field.type === 'custom'"
            :name="`field-${field.prop}`"
            :field="field"
            :value="(query as Row)[field.prop]"
            :set-value="(value: unknown) => setValue(field.prop, value)"
          />

          <Input
            v-else-if="!field.type || field.type === 'input'"
            :value="textValue(field.prop)"
            :placeholder="field.placeholder"
            clearable
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value ?? '')"
          />

          <Textarea
            v-else-if="field.type === 'textarea'"
            :value="textValue(field.prop)"
            :placeholder="field.placeholder"
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value ?? '')"
          />

          <InputNumber
            v-else-if="field.type === 'number'"
            :value="numberValue(field.prop)"
            :placeholder="field.placeholder"
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value ?? '')"
          />

          <Select
            v-else-if="field.type === 'select'"
            :value="selectValue(field.prop)"
            :options="field.options ?? []"
            :placeholder="field.placeholder ?? $t('common.all')"
            clearable
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value ?? '')"
          />

          <RadioGroup
            v-else-if="field.type === 'radio'"
            :value="radioValue(field.prop)"
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value)"
          >
            <Radio
              v-for="option in field.options ?? []"
              :key="String(option.value)"
              :value="option.value"
              :disabled="option.disabled"
            >
              {{ option.label }}
            </Radio>
          </RadioGroup>

          <CheckboxGroup
            v-else-if="field.type === 'checkbox'"
            :value="arrayValue(field.prop)"
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value)"
          >
            <Checkbox
              v-for="option in field.options ?? []"
              :key="String(option.value)"
              :value="option.value"
              :disabled="option.disabled"
            >
              {{ option.label }}
            </Checkbox>
          </CheckboxGroup>

          <Switch
            v-else-if="field.type === 'switch'"
            :value="boolValue(field.prop)"
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, Boolean(value))"
          />

          <!-- DateRangePicker 与 DatePicker 是两个组件，区间必须单独渲染。 -->
          <DateRangePicker
            v-else-if="
              field.type === 'daterange' || field.type === 'datetimerange'
            "
            :value="rangeValue(field.prop)"
            :enable-time-picker="field.type === 'datetimerange'"
            clearable
            v-bind="field.attrs"
            @change="(value: unknown) => handleRangeChange(field.prop, value)"
          />

          <DatePicker
            v-else-if="field.type === 'date' || field.type === 'datetime'"
            :value="textValue(field.prop)"
            :enable-time-picker="field.type === 'datetime'"
            clearable
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value ?? '')"
          />

          <TimePicker
            v-else-if="field.type === 'time'"
            :value="textValue(field.prop)"
            format="HH:mm:ss"
            clearable
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value ?? '')"
          />

          <Cascader
            v-else-if="field.type === 'cascader'"
            :value="cascaderValue(field.prop)"
            :options="treeOptions(field)"
            clearable
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value ?? '')"
          />

          <TreeSelect
            v-else-if="field.type === 'tree-select'"
            :value="treeValue(field.prop)"
            :data="treeOptions(field)"
            clearable
            v-bind="field.attrs"
            @change="(value: unknown) => setValue(field.prop, value ?? '')"
          />

          <Input
            v-else
            :value="textValue(field.prop)"
            :placeholder="field.placeholder"
            @change="(value: unknown) => setValue(field.prop, value ?? '')"
          />
        </div>

        <!-- 动作组固定在栅格最后一行右侧：重置 → 查询 → 展开/收起。 -->
        <div
          class="list-page__field list-page__field--actions"
          data-slot="query-panel-actions"
        >
          <Button
            type="button"
            variant="outline"
            theme="default"
            @click="reset"
            >{{ resetLabel }}</Button
          >
          <!-- 查询不要放 icon；不写 type 时原生按钮默认 submit，这里显式写 submit 更清楚。 -->
          <Button type="submit" theme="primary" :disabled="searching">{{
            searchLabel
          }}</Button>
          <Button
            v-if="canExpand"
            type="button"
            variant="text"
            @click="toggleExpanded"
          >
            <template #icon>
              <QinMorphIcon
                class="size-4"
                :icon="expanded ? chevronUpIcon : chevronDownIcon"
              />
            </template>
            {{ expanded ? collapseLabel : expandLabel }}
          </Button>
        </div>
      </form>
    </section>

    <!-- 表格上方的功能行：左侧业务按钮（#toolbar-left），右侧纯图标工具栏。 -->
    <div class="list-page__toolbar">
      <div class="list-page__toolbar-left" data-slot="toolbar-left">
        <slot name="toolbar-left" />
      </div>
      <div class="list-page__toolbar-right" data-slot="toolbar-icons">
        <template v-for="action in toolbarActions" :key="action">
          <Button
            v-if="action === 'refresh'"
            variant="text"
            shape="square"
            type="button"
            :aria-label="toolbarLabel(action)"
            :title="toolbarLabel(action)"
            @click="refresh"
          >
            <template #icon><QinIcon icon="lucide:rotate-cw" /></template>
          </Button>

          <Button
            v-else-if="action === 'search'"
            variant="text"
            shape="square"
            type="button"
            :class="{ 'list-page__icon-btn--active': searchVisible }"
            :aria-label="toolbarLabel(action)"
            :title="toolbarLabel(action)"
            :aria-pressed="searchVisible"
            @click="toggleSearchVisible"
          >
            <template #icon><QinIcon icon="lucide:search" /></template>
          </Button>

          <Popup
            v-else-if="action === 'density'"
            v-model:visible="densityOpen"
            trigger="click"
            placement="bottom-right"
          >
            <Button
              variant="text"
              shape="square"
              type="button"
              :aria-label="toolbarLabel(action)"
              :title="toolbarLabel(action)"
              :class="{ 'list-page__icon-btn--active': densityOpen }"
            >
              <template #icon><QinIcon icon="lucide:align-justify" /></template>
            </Button>
            <template #content>
              <div
                class="list-page__popup list-page__popup--density"
                @click.stop
                @mousedown.stop
              >
                <button
                  v-for="option in densityOptions"
                  :key="option.value"
                  type="button"
                  class="list-page__option"
                  :class="{
                    'list-page__option--active': density === option.value,
                  }"
                  @click="chooseDensity(option.value)"
                >
                  <span>{{ option.label }}</span>
                  <QinIcon
                    v-if="density === option.value"
                    icon="lucide:check"
                    class="list-page__option-check"
                  />
                </button>
              </div>
            </template>
          </Popup>

          <Button
            v-else-if="action === 'fullscreen'"
            variant="text"
            shape="square"
            type="button"
            :aria-label="toolbarLabel(action)"
            :title="toolbarLabel(action)"
            :aria-pressed="fullscreen"
            @click="toggleFullscreen"
          >
            <template #icon
              ><QinMorphIcon
                class="size-4"
                :icon="fullscreen ? minimizeIcon : maximizeIcon"
            /></template>
          </Button>

          <Popup
            v-else-if="action === 'columns' && canConfigureColumns"
            v-model:visible="columnsOpen"
            trigger="click"
            placement="bottom-right"
          >
            <Button
              variant="text"
              shape="square"
              type="button"
              :aria-label="toolbarLabel(action)"
              :title="toolbarLabel(action)"
              :class="{ 'list-page__icon-btn--active': columnsOpen }"
            >
              <template #icon><QinIcon icon="lucide:columns-3" /></template>
            </Button>
            <template #content>
              <div
                class="list-page__popup list-page__popup--columns"
                @click.stop
                @mousedown.stop
              >
                <div class="list-page__popup-head">
                  <span class="list-page__popup-title">{{
                    $t('common.columns')
                  }}</span>
                  <Button
                    variant="text"
                    size="small"
                    type="button"
                    @click="resetColumns"
                    >{{ $t('common.resetColumns') }}</Button
                  >
                </div>
                <div
                  class="list-page__columns"
                  data-slot="column-settings-list"
                >
                  <!--
                    直接遍历逻辑层的 configurableColumns：它是 computed，moveColumn /
                    拖拽排序改了 columnOrder 后这里和表头会一起更新，不需要本地再排序。
                  -->
                  <div
                    v-for="column in configurableColumns"
                    :key="column.prop"
                    v-bind="
                      isColumnPinned(column.prop)
                        ? {}
                        : dragHandlers(column.prop)
                    "
                    class="list-page__column-row"
                    :class="{
                      'list-page__column-row--dragging':
                        dragging === column.prop,
                      'list-page__column-row--over':
                        over === column.prop && dragging !== column.prop,
                      'list-page__column-row--pinned': isColumnPinned(
                        column.prop,
                      ),
                    }"
                    :data-column-pinned="
                      isColumnPinned(column.prop) ? 'true' : 'false'
                    "
                  >
                    <span
                      class="list-page__column-grip"
                      :class="{
                        'list-page__column-grip--pinned': isColumnPinned(
                          column.prop,
                        ),
                      }"
                      aria-hidden="true"
                    >
                      <QinIcon
                        :icon="
                          isColumnPinned(column.prop)
                            ? 'lucide:lock'
                            : 'lucide:grip-vertical'
                        "
                      />
                    </span>
                    <Checkbox
                      :checked="isColumnVisible(column.prop)"
                      :disabled="isColumnPinned(column.prop)"
                      @change="() => toggleColumn(column.prop)"
                    />
                    <label
                      class="list-page__column-label"
                      :class="{
                        'list-page__column-label--pinned': isColumnPinned(
                          column.prop,
                        ),
                      }"
                      @click.prevent="
                        isColumnPinned(column.prop)
                          ? undefined
                          : toggleColumn(column.prop)
                      "
                      >{{ column.label }}</label
                    >
                    <div
                      v-if="!isColumnPinned(column.prop)"
                      class="list-page__column-move"
                    >
                      <Button
                        variant="text"
                        shape="square"
                        size="small"
                        type="button"
                        :disabled="!canMoveColumn(column.prop, -1)"
                        :aria-label="`${$t('common.moveUp')} ${column.label}`"
                        :title="$t('common.moveUp')"
                        @click="moveColumn(column.prop, -1)"
                      >
                        <template #icon
                          ><QinIcon icon="lucide:arrow-up"
                        /></template>
                      </Button>
                      <Button
                        variant="text"
                        shape="square"
                        size="small"
                        type="button"
                        :disabled="!canMoveColumn(column.prop, 1)"
                        :aria-label="`${$t('common.moveDown')} ${column.label}`"
                        :title="$t('common.moveDown')"
                        @click="moveColumn(column.prop, 1)"
                      >
                        <template #icon
                          ><QinIcon icon="lucide:arrow-down"
                        /></template>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </Popup>

          <Popup
            v-else-if="action === 'settings'"
            v-model:visible="settingsOpen"
            trigger="click"
            placement="bottom-right"
          >
            <Button
              variant="text"
              shape="square"
              type="button"
              :aria-label="toolbarLabel(action)"
              :title="toolbarLabel(action)"
              :class="{ 'list-page__icon-btn--active': settingsOpen }"
            >
              <template #icon><QinIcon icon="lucide:settings-2" /></template>
            </Button>
            <template #content>
              <div
                class="list-page__popup list-page__popup--settings"
                @click.stop
                @mousedown.stop
              >
                <div class="list-page__setting-row">
                  <span>{{ $t('common.zebra') }}</span>
                  <Switch :value="zebra" @change="toggleZebra" />
                </div>
                <div class="list-page__setting-row">
                  <span>{{ $t('common.tableBorder') }}</span>
                  <Switch :value="border" @change="toggleBorder" />
                </div>
                <div class="list-page__setting-row">
                  <span>{{ $t('common.headerBackground') }}</span>
                  <Switch
                    :value="headerBackground"
                    @change="toggleHeaderBackground"
                  />
                </div>
              </div>
            </template>
          </Popup>
        </template>
      </div>
    </div>

    <Alert
      v-if="error"
      class="list-page__error"
      theme="error"
      :message="error"
      :close="false"
    />

    <!--
      表格：
      - 勾选列由 t-table 的 row-select 列自带 checkbox，选中状态受控。
      - 单元格一律走与 colKey 同名的动态插槽（colKey = column.prop）。
      - 表头也用同名插槽渲染，才能把筛选按钮塞进表头而不被库的排序图标覆盖。
      - 边框不用 t-table 的 bordered（它会额外画一圈外框，和卡片边框重叠），
        改由 list-page__table--border 只补单元格之间的内部线。
    -->
    <div
      class="list-page__table"
      :class="{
        'list-page__table--border': border,
        'list-page__table--header-background': headerBackground,
      }"
      data-slot="list-table"
    >
      <Table
        :data="rows"
        :columns="tableColumns"
        :loading="loading"
        :row-key="rowKey"
        :selected-row-keys="selectedKeys"
        :sort="tableSort"
        :stripe="zebra"
        :size="tableSize"
        hover
        @select-change="handleTableSelect"
        @sort-change="handleSortChange"
        @row-click="handleRowClick"
      >
        <template #empty>
          <slot name="empty">{{ $t('common.empty') }}</slot>
        </template>

        <template
          v-for="column in visibleColumns"
          :key="`head-${column.prop}`"
          #[headerSlotName(column)]
        >
          <div class="list-page__th">
            <span class="list-page__th-label" :title="column.label">{{
              column.label
            }}</span>
            <Popup
              v-if="column.filterable"
              v-model:visible="filterOpen[column.prop]"
              trigger="click"
              placement="bottom-left"
            >
              <Button
                variant="text"
                shape="square"
                size="small"
                type="button"
                class="list-page__filter-trigger"
                :class="{
                  'list-page__icon-btn--active': filterActive(column.prop),
                }"
                :aria-label="`${$t('common.filter')} ${column.label}`"
                :title="$t('common.filter')"
                @click.stop
              >
                <template #icon>
                  <QinIcon
                    class="size-3.5"
                    :class="
                      filterActive(column.prop)
                        ? 'text-primary-text'
                        : 'text-muted-foreground'
                    "
                    icon="lucide:filter"
                  />
                </template>
              </Button>
              <template #content>
                <div
                  class="list-page__popup list-page__popup--filter"
                  @click.stop
                  @mousedown.stop
                >
                  <div class="list-page__filter-title">{{ column.label }}</div>
                  <div class="list-page__filter-options">
                    <div
                      v-for="option in column.options ?? []"
                      :key="String(option.value)"
                      class="list-page__filter-option"
                      :class="{
                        'list-page__filter-option--disabled': option.disabled,
                      }"
                      role="checkbox"
                      :aria-checked="isFilterChecked(column.prop, option.value)"
                      :tabindex="option.disabled ? -1 : 0"
                      @click="
                        !option.disabled &&
                        toggleFilter(
                          column.prop,
                          option.value,
                          !isFilterChecked(column.prop, option.value),
                        )
                      "
                      @keydown.enter.prevent="
                        !option.disabled &&
                        toggleFilter(
                          column.prop,
                          option.value,
                          !isFilterChecked(column.prop, option.value),
                        )
                      "
                      @keydown.space.prevent="
                        !option.disabled &&
                        toggleFilter(
                          column.prop,
                          option.value,
                          !isFilterChecked(column.prop, option.value),
                        )
                      "
                    >
                      <span @click.stop>
                        <Checkbox
                          :checked="isFilterChecked(column.prop, option.value)"
                          :disabled="option.disabled"
                          @change="
                            (checked: boolean) =>
                              toggleFilter(column.prop, option.value, checked)
                          "
                        />
                      </span>
                      <span>{{ option.label }}</span>
                    </div>
                  </div>
                  <div class="list-page__filter-footer">
                    <Button
                      variant="text"
                      type="button"
                      block
                      @click="clearFilters(column.prop)"
                    >
                      {{ $t('common.clearFilter') }}
                    </Button>
                  </div>
                </div>
              </template>
            </Popup>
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
          </div>
        </template>

        <template
          v-for="column in visibleColumns"
          :key="`cell-${column.prop}`"
          #[column.prop]="{ row, rowIndex }"
        >
          <slot
            :name="`cell-${column.prop}`"
            :row="row"
            :value="rawValue(row, column)"
            :column="column"
            :index="rowIndex"
          >
            <template v-if="column.type === 'actions'">
              <slot name="actions" :row="row" :index="rowIndex" />
            </template>
            <Tag
              v-else-if="column.type === 'tag'"
              :theme="tagTheme(column, rawValue(row, column))"
              variant="light"
            >
              {{ cellText(row, column) }}
            </Tag>
            <span
              v-else-if="column.type === 'status'"
              class="list-page__status"
            >
              <i
                class="list-page__dot"
                :class="`list-page__dot--${dotTone(column, rawValue(row, column))}`"
              />
              <span>{{ cellText(row, column) }}</span>
            </span>
            <span v-else>{{ cellText(row, column) }}</span>
          </slot>
        </template>

        <!-- 自绘序号列：外部受控分页时库拿不到全局行号，只能自己算。 -->
        <template #index="{ rowIndex }">
          <span class="list-page__index">{{
            (page - 1) * pageSize + rowIndex + 1
          }}</span>
        </template>
      </Table>
    </div>

    <!--
      分页：tdesign 的子项顺序固定，这里用 CSS order 变量按 paginationItems 重排；
      show-* 只负责显示/隐藏，对齐交给外层 flex。跳页框由本文件自绘（库内置的无法改样式、
      也没有插槽可插入），所以根节点要 display: contents，才能和库的内部件同处一个 flex 容器。
    -->
    <div
      class="list-page__pagination"
      :class="paginationAlignClass"
      :style="paginationOrderStyle"
      data-slot="pagination"
    >
      <Pagination
        class="list-page__pagination-inner"
        :class="{
          'list-page__pagination-inner--no-prev': !showPrev,
          'list-page__pagination-inner--no-next': !showNext,
        }"
        :current="page"
        :page-size="pageSize"
        :total="total"
        :page-size-options="pageSizeSelectOptions"
        :show-page-size="showPaginationItem('sizes')"
        :show-page-number="showPaginationItem('pager')"
        :show-jumper="false"
        :show-previous-and-next-btn="showPrev || showNext"
        :total-content="showPaginationItem('total') ? undefined : false"
        @change="handlePageChange"
      >
        <template #totalContent>
          <span class="t-pagination__total" data-slot="pagination-total">{{
            $t('common.totalRecords', { total })
          }}</span>
        </template>
      </Pagination>

      <div
        v-if="showPaginationItem('jumper')"
        class="list-page__jumper"
        data-slot="pagination-jumper"
      >
        <span>{{ $t('common.jumpTo') }}</span>
        <InputNumber
          v-model="jumpPage"
          class="list-page__jumper-input"
          theme="normal"
          align="center"
          :min="1"
          :max="pageCount"
          :step="1"
          @blur="submitJump"
          @enter="submitJump"
        />
        <span>{{ $t('common.page') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.list-page--fullscreen {
  position: fixed;
  inset: 0;
  z-index: 50;
  overflow: auto;
  padding: 16px;
  background: var(--td-bg-color-container);
}

.list-page__search {
  padding: 16px;
  border-radius: var(--td-radius-medium);
  background: var(--td-bg-color-container);
  box-shadow: var(--td-shadow-1);
}

.list-page__form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

@media (min-width: 640px) {
  .list-page__form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1280px) {
  .list-page__form {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

/* 检索字段：label 在左（固定宽、右对齐），控件在右占满剩余宽度，二者同一行垂直居中。 */
.list-page__field {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.list-page__label {
  flex: none;
  width: 64px;
  font-size: 12px;
  line-height: 20px;
  text-align: right;
  color: var(--td-text-color-secondary);
}

/* 控件吃掉 label 之外的剩余宽度：库的 input/select 本身是 width:100%，这里再兜底 min-width。
   开关是不能拉伸的固定宽度控件，动作组是按钮，二者都排除。 */
.list-page__field:not(.list-page__field--actions, .list-page__field--switch)
  > :not(.list-page__label) {
  flex: 1 1 0%;
  min-width: 0;
}

/* 检索字段 span：1~4，和 shadcn 的 sm/xl 断点行为保持一致。 */
.list-page__field--span-2 {
  grid-column: span 1;
}

.list-page__field--span-3,
.list-page__field--span-4 {
  grid-column: span 1;
}

@media (min-width: 640px) {
  .list-page__field--span-2,
  .list-page__field--span-3,
  .list-page__field--span-4 {
    grid-column: span 2;
  }
}

@media (min-width: 1280px) {
  .list-page__field--span-2 {
    grid-column: span 2;
  }

  .list-page__field--span-3 {
    grid-column: span 3;
  }

  .list-page__field--span-4 {
    grid-column: span 4;
  }
}

/* 动作组占最后一行的右侧一格，视觉上和查询表单连在一起；按钮高度对齐 32px 的输入框。 */
.list-page__field--actions {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  grid-column: span 1;
}

.list-page__field--actions :deep(.t-button) {
  height: var(--td-comp-size-m);
}

@media (min-width: 640px) {
  .list-page__field--actions {
    grid-column: span 2;
  }
}

@media (min-width: 1280px) {
  .list-page__field--actions {
    grid-column: 4 / span 1;
  }
}

/* 开关字段没有输入框，label 后面直接跟开关，水平居中对齐即可。 */
.list-page__field--switch {
  flex-direction: row;
  align-items: center;
}

.list-page__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.list-page__toolbar-left,
.list-page__toolbar-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
}

.list-page__toolbar-left {
  gap: 8px;
}

/* 纯 icon 按钮的高亮态：检索区开启、列设置/设置弹层打开、筛选生效。 */
.list-page__icon-btn--active {
  color: var(--td-brand-color) !important;
  background: var(--td-brand-color-light) !important;
}

.list-page__error {
  margin: 0;
}

.list-page__table :deep(.t-table) {
  width: 100%;
}

/*
 * 边框开关：不用 t-table 的 bordered（它会额外画一圈外框，和卡片边框重叠）。
 * 关键约束：切换只允许换颜色，不允许动布局——
 * - 所有 th/td 常驻 1px right + bottom（关闭态 transparent），开启态只把
 *   border-color 换成灰色。原先"关闭时 border: 0、开启时再补 1px"会让单元格
 *   高度在切换前后差 1px（整表高度差 10px），表格会抖一下。
 * - 末列右边 / 末行下边恒为 0，把外圈让给下面的伪元素，避免和外圈叠成 2px。
 * 用 thead/tbody 限定选择器，是为了压过库的 .t-table--striped:not(...) 规则。
 */
.list-page__table :deep(.t-table th),
.list-page__table :deep(.t-table td) {
  border: 0;
  border-right: 1px solid transparent;
  border-bottom: 1px solid transparent;
}

.list-page__table :deep(.t-table thead th:last-child),
.list-page__table :deep(.t-table tbody td:last-child) {
  border-right: 0;
}

.list-page__table :deep(.t-table tbody tr:last-child td),
.list-page__table :deep(.t-table .t-table__td-last-row) {
  border-bottom: 0;
}

/* 开启边框：只切颜色，宽度与位置全程不变。 */
.list-page__table--border :deep(.t-table thead th),
.list-page__table--border :deep(.t-table tbody td) {
  border-color: var(--td-component-stroke);
}

/*
 * 外圈：伪元素常驻 1px 边框，关闭态 transparent、开启态灰色；绝对定位不参与布局，
 * 所以开关不会挤压列宽（直接给容器加真 border 会把内容挤窄 1px）。
 * 只切 border-color、不加 transition：过渡会让开合瞬间出现一条插值出来的深色线。
 */
.list-page__table {
  position: relative;
}

.list-page__table::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 4;
  border: 1px solid transparent;
  pointer-events: none;
}

.list-page__table--border::after {
  border-color: var(--td-component-stroke);
}

/* 表头背景：库会把 th 背景设为 inherit、tr 背景设成容器色，两处都要压。 */
.list-page__table--header-background :deep(.t-table thead tr) {
  background: var(--td-bg-color-secondarycontainer);
}

.list-page__table--header-background :deep(.t-table thead th) {
  background: var(--td-bg-color-secondarycontainer);
}

/* 表头自定义内容：label 占满剩余宽度并截断，右侧图标组（筛选 → 排序）贴右、不换行。 */
.list-page__th {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 2px;
  width: 100%;
  min-width: 0;
}

.list-page__th-label {
  flex: 1 1 auto;
  min-width: 0;
  margin-right: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 排序图标不参与压缩：窄列只截断 label，图标始终保持 size-3.5 并贴右。 */
.list-page__th > svg[data-morph-icon] {
  flex: 0 0 auto;
}

.list-page__table :deep(th.list-page__th-cell--sortable) {
  cursor: pointer;
  user-select: none;
}

.list-page__table :deep(th.list-page__th-cell--sortable:focus-visible) {
  outline: 2px solid var(--td-brand-color);
  outline-offset: -2px;
}

/* 筛选按钮收成 24px 方形（跟参考实现一致），也给排序图标留出贴右的位置。 */
.list-page__filter-trigger {
  flex: 0 0 auto;
  width: var(--td-comp-size-xs);
  height: var(--td-comp-size-xs);
  margin: 0;
  padding: 0;
}

.list-page__filter-trigger :deep(.t-button__text) {
  display: none;
}

.list-page__status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.list-page__dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--td-gray-color-5);
}

/* 语义色映射：success/warning/danger 直接用 tdesign 的设计 token，info/muted 走中性色。 */
.list-page__dot--success {
  background: var(--td-success-color);
}

.list-page__dot--warning {
  background: var(--td-warning-color);
}

.list-page__dot--danger {
  background: var(--td-error-color);
}

.list-page__dot--info {
  background: var(--td-brand-color);
}

.list-page__dot--muted {
  background: var(--td-gray-color-5);
}

.list-page__dot--default {
  background: var(--td-gray-color-5);
}

.list-page__index {
  font-variant-numeric: tabular-nums;
  color: var(--td-text-color-placeholder);
}

/* 弹层内容：Popup 自带内边距，这里只控制宽度和分隔。 */
.list-page__popup {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.list-page__popup--density {
  min-width: 120px;
}

.list-page__popup--columns {
  width: 256px;
}

.list-page__popup--settings {
  width: 208px;
}

.list-page__popup--filter {
  width: 220px;
  padding: 0;
}

.list-page__popup-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 4px 8px;
  border-bottom: 1px solid var(--td-component-stroke);
}

.list-page__popup-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--td-text-color-primary);
}

.list-page__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 7px 8px;
  border: 0;
  border-radius: var(--td-radius-default);
  background: transparent;
  color: var(--td-text-color-primary);
  font-size: 14px;
  line-height: 22px;
  text-align: left;
  cursor: pointer;
}

.list-page__option:hover {
  background: var(--td-bg-color-container-hover);
}

.list-page__option--active {
  color: var(--td-brand-color);
  background: var(--td-brand-color-light);
}

.list-page__option-check {
  font-size: 16px;
}

.list-page__columns {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 320px;
  overflow: auto;
  /* 左右留出 2px：拖拽落点的高亮环贴着行边框画，条目贴边时会被 overflow 裁掉左右两边。 */
  padding: 4px 2px 2px;
}

.list-page__column-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding: 0 4px;
  border-radius: var(--td-radius-default);
}

.list-page__column-row:hover {
  background: var(--td-bg-color-container-hover);
}

/* 拖拽把手：整行是拖拽源，把手只做视觉提示（cursor: grab）。 */
.list-page__column-grip {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 16px;
  color: var(--td-text-color-placeholder);
  cursor: grab;
}

/* 拖拽中的行整体淡出，落点行用内描边提示「会插到这里」。 */
.list-page__column-row--dragging {
  opacity: 0.4;
}

.list-page__column-row--over {
  outline: 1px solid var(--td-brand-color);
  outline-offset: -1px;
}

/* 固定列（操作列等）：只读行，锁图标替代把手，文字次要色，不显示上移/下移。 */
.list-page__column-row--pinned {
  cursor: default;
}

.list-page__column-grip--pinned {
  color: var(--td-text-color-secondary);
  cursor: default;
  opacity: 0.8;
}

.list-page__column-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  color: var(--td-text-color-primary);
  cursor: pointer;
}

/* 放在基础样式之后：同特异度下后者生效，固定列文字压回次要色。 */
.list-page__column-label--pinned {
  color: var(--td-text-color-secondary);
  cursor: default;
}

.list-page__column-move {
  display: flex;
  align-items: center;
  gap: 0;
}

/* 库的 filter-controller 没有自定义底栏，所以筛选弹层用自绘：选项 + 分割线 + 清空。 */
.list-page__filter-title {
  padding: 4px 4px 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--td-text-color-primary);
}

.list-page__filter-options {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 260px;
  overflow: auto;
}

.list-page__filter-option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding: 0 4px;
  border-radius: var(--td-radius-default);
  font-size: 14px;
  color: var(--td-text-color-primary);
  cursor: pointer;
}

.list-page__filter-option:hover {
  background: var(--td-bg-color-container-hover);
}

.list-page__filter-option--disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.list-page__filter-footer {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px solid var(--td-component-stroke);
}

.list-page__filter-footer :deep(.t-button) {
  justify-content: center;
}

.list-page__setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 32px;
  padding: 0 4px;
  font-size: 14px;
  color: var(--td-text-color-primary);
}

/* 分页外层负责对齐与排序；内层（库的 .t-pagination）设成 display: contents，
   这样库的内部件和自绘跳页框都是外层 flex 的 item，能一起按 order 变量排序。 */
.list-page__pagination {
  display: flex;
  align-items: center;
  width: 100%;
  white-space: nowrap;
}

.list-page__pagination--start {
  justify-content: flex-start;
}

.list-page__pagination--center {
  justify-content: center;
}

.list-page__pagination--end {
  justify-content: flex-end;
}

.list-page__pagination-inner {
  display: contents;
  white-space: nowrap;
}

/* total 默认 flex:1 会把后面的项推到最右边，这里取消掉，让所有项按配置顺序紧挨排列。 */
.list-page__pagination-inner :deep(.t-pagination__total) {
  flex: none;
  margin-right: 8px;
}

.list-page__pagination-inner :deep(.t-pagination__select) {
  width: auto;
  min-width: 104px;
  margin-right: 8px;
}

/* 库给每页条数选择器的宽度是按文本量出来的（autoWidth），不含下拉箭头和内边距，
   「每页 100 条」这类长文案会被截断；这里放开写死的宽度，让它按内容自适应。 */
.list-page__pagination-inner :deep(.t-pagination__select .t-select),
.list-page__pagination-inner :deep(.t-pagination__select .t-input) {
  width: auto;
  min-width: 104px;
  /* 内联宽度被放开后会退回到 input 的默认内在宽度（约 150px），这里封顶保持紧凑。 */
  max-width: 132px;
}

.list-page__pagination-inner :deep(.t-pagination__select .t-input__inner) {
  width: auto !important;
  min-width: 88px;
}

.list-page__pagination-inner :deep(.t-pagination__btn-prev) {
  margin-right: 4px;
}

.list-page__pagination-inner :deep(.t-pagination__btn-next) {
  margin-left: 4px;
}

/* 分页顺序完全由 paginationItems 决定；每个分区读自己的 order 变量。 */
.list-page__pagination-inner :deep(.t-pagination__total) {
  order: var(--lp-order-total, 0);
}

.list-page__pagination-inner :deep(.t-pagination__select) {
  order: var(--lp-order-sizes, 1);
}

.list-page__pagination-inner :deep(.t-pagination__btn-prev) {
  order: var(--lp-order-prev, 2);
}

.list-page__pagination-inner :deep(.t-pagination__pager) {
  order: var(--lp-order-pager, 3);
}

.list-page__pagination-inner :deep(.t-pagination__btn-next) {
  order: var(--lp-order-next, 4);
}

/* 自绘跳页框：库内置的跳页在 Pagination 内部、样式锁死，这里保持和「前往 [ ] 页」同构。 */
.list-page__jumper {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  order: var(--lp-order-jumper, 5);
  height: var(--td-comp-size-m);
  /* 跳页文案与页码都用主文字色，暗色下不会显得像禁用。 */
  color: var(--td-text-color-primary);
  padding-left: var(--td-comp-margin-s);
  font: var(--td-font-body-medium);
  color: var(--td-text-color-secondary);
}

.list-page__jumper-input {
  flex: none;
  width: 56px;
}

/* theme=normal 没有加减按钮，只保留输入框；数字居中，和库内置跳页一致。 */
.list-page__jumper-input :deep(.t-input__inner) {
  text-align: center;
  color: var(--td-text-color-primary);
}

/* 只配置 prev 或 next 时，showPreviousAndNextBtn 仍会渲染两个按钮，把缺的那个藏掉。 */
.list-page__pagination-inner--no-prev :deep(.t-pagination__btn-prev) {
  display: none !important;
}

.list-page__pagination-inner--no-next :deep(.t-pagination__btn-next) {
  display: none !important;
}

.list-page__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>

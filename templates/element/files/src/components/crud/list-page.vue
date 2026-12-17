<!--
  列表页（element-plus 适配层）

  与基础产物的 `@/components/crud` ListPage 保持完全相同的 props / 插槽 / 事件契约，
  换库时只替换导入路径与控件实现，页面里的 schema 不用改：

    import { ListPage } from '@/components/crud';

  逻辑全部来自 `@/components/core/data-view/schema` 的 useListSchema（与 UI 无关）：
  查询条件清洗、分页夹回、检索区展开状态、排序 / 表头筛选、列设置与视图持久化都在那里。
  这一层只做「element-plus 控件 → 契约」的映射，不维护任何业务状态。

  表格不提供标题区（标题 / 描述由页面自己写），功能行右侧的按钮由 `toolbar` 控制。

  具名插槽：
  - toolbar-left：功能行左侧的自定义按钮。
  - field-<prop>：自定义检索字段控件；参数 { field, value, setValue }。
  - cell-<prop>：自定义单元格；参数 { row, value, column, index }。
  - actions：操作列内容；参数 { row, index }，需配合 columns 里 type: 'actions'。
  - empty：空态文案。

  事件：row-click（行点击）、selection-change（勾选列变化）。
-->
<script setup lang="ts">
import {
  ElAlert,
  ElButton,
  ElCard,
  ElCheckbox,
  ElCheckboxGroup,
  ElDatePicker,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElInput,
  ElInputNumber,
  ElOption,
  ElPagination,
  ElPopover,
  ElSelect,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTag,
} from 'element-plus';
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';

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
import { useColumnDrag, useListSchema } from '@/components/core/data-view';
import type {
  ListColumn,
  ListDensity,
  ListOption,
  ListPaginationItem,
  ListSearchField,
  ListSort,
  ListToolbarAction,
} from '@/components/core/data-view';
import { $t } from '@/locales';

defineOptions({ name: 'ElListPage' });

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
    /** 功能行右侧的按钮与顺序；默认全部展示。 */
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
  searching,
  searchVisible,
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

/**
 * 列设置的拖拽排序。
 *
 * 指针手势（draggable / dragstart / drop）由六库共用的 useColumnDrag 提供，
 * 真正的顺序调整交给逻辑层的 moveColumnTo —— 弹层列表和表头都读同一份
 * columnOrder，所以落点那一刻两边同时变，不会出现「表头变了弹层没变」。
 */
const {
  dragging,
  handlers: dragHandlers,
  over,
} = useColumnDrag({ moveTo: moveColumnTo });

/**
 * 表格的总列数：勾选列 + 序号列 + 业务列。
 *
 * el-table 的 cell-class-name 会给勾选列 / 序号列也回调一次，它们的 columnIndex
 * 同样从 0 开始算，所以「最后一列」必须按总列数判断，不能只看 visibleColumns 长度。
 */
const totalColumnCount = computed(
  () =>
    visibleColumns.value.length +
    (props.selectable ? 1 : 0) +
    (props.index ? 1 : 0),
);

/**
 * 跳页输入框：默认显示当前页，回车 / 失焦时提交并夹回 [1, pageCount]。
 *
 * 为什么不用 el-pagination 的 jumper：它内部是 ElInput type="number"，
 * 浏览器原生箭头和数值框在悬浮/聚焦时的表现不受主题控制；换成 ElInputNumber
 * 才能统一外观并完全去掉原生 spin button。
 */
const jumpPage = ref<number | undefined>(page.value);

watch(page, (next) => {
  jumpPage.value = next;
});

/**
 * ElInputNumber 的 formatter/parser 不只是格式化：element-plus 只有检测到
 * formatter 时才会把内部 ElInput 渲染成 type="text"，否则即使 controls=false，
 * 内层仍是 type="number"（原生 spinner 只是被 CSS 隐藏，不是不存在）。
 * 这里用恒等转换，只为拿到 text 输入框。
 */
function formatJumpPage(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

function parseJumpPage(value: string): string {
  return value.replace(/[^\d]/g, '');
}

/**
 * 提交跳页：非数字 / 空值回退到当前页；合法值夹回范围内再交给逻辑层。
 * 提交后把输入框写回最终页码，避免 ElInputNumber 内部 userInput 被清空后显示空。
 */
function submitJump(): void {
  const raw = Number(jumpPage.value);
  if (jumpPage.value === undefined || !Number.isFinite(raw)) {
    jumpPage.value = page.value;
    return;
  }
  const target = Math.min(
    Math.max(Math.trunc(raw), 1),
    Math.max(pageCount.value, 1),
  );
  jumpPage.value = target;
  if (target !== page.value) void changePage(target);
}

/**
 * 回车提交后主动失焦：ElInputNumber 在聚焦期间优先显示内部 userInput（用户敲的原文），
 * 只有失焦才会用夹取后的值重绘——否则输入 999 回车，页已跳到末页，框里还留着 999。
 */
function handleJumpKeydown(event: KeyboardEvent): void {
  submitJump();
  (event.target as HTMLInputElement | null)?.blur();
}

const searchLabel = computed(() => props.searchText || $t('common.search'));
const resetLabel = computed(() => props.resetText || $t('common.reset'));
const expandLabel = computed(() => props.expandText || $t('common.expand'));
const collapseLabel = computed(
  () => props.collapseText || $t('common.collapse'),
);

const densityOptions = computed<{ label: string; value: ListDensity }[]>(() => [
  { label: $t('common.densityCompact'), value: 'compact' },
  { label: $t('common.densityDefault'), value: 'default' },
  { label: $t('common.densityLoose'), value: 'loose' },
]);

/** density → 单元格类名：查表而不是拼字符串，类名对静态分析可见。 */
const DENSITY_CELL_CLASS: Record<ListDensity, string> = {
  compact: 'crud-cell--compact',
  default: 'crud-cell--default',
  loose: 'crud-cell--loose',
};

const paginationJustify = computed(() => {
  if (paginationAlign.value === 'left') return 'justify-start';
  if (paginationAlign.value === 'right') return 'justify-end';
  return 'justify-center';
});

/**
 * paginationItems 的顺序 → el-pagination 的 layout 串。
 *
 * element-plus 固定按 layout 里逗号分隔的顺序渲染部件，所以直接按契约顺序拼接即可；
 * total 部件没有自定义文案的入口（写死语言包的 el.pagination.total），
 * 需要别的文案时只能换成插槽，这里保持库默认。
 */
const PAGINATION_PARTS: Record<ListPaginationItem, string> = {
  total: 'total',
  sizes: 'sizes',
  prev: 'prev',
  pager: 'pager',
  next: 'next',
  jumper: 'slot',
};

const paginationLayout = computed(() =>
  paginationItems.value.map((item) => PAGINATION_PARTS[item]).join(', '),
);

/**
 * 浮层开合状态。
 *
 * element-plus 的 el-popover 只有在「没有 update:visible 监听」时才算受控
 * （tooltip 内部 `controlled = isBoolean(visible) && !hasUpdateHandler`）：
 * 此时它自带的 trigger 开关、点击外部关闭全部失效，开合完全由这里的状态决定。
 * 这样做正是为了满足「点浮层内部（勾选 / 上移 / 下移 / 恢复默认）不关闭」——
 * 否则 el-popover 的 click 触发会在内层点击时把浮层收起。
 *
 * 代价是外部关闭要自己补：下面用 document 的 pointerdown（捕获阶段）+ Esc 处理，
 * 并靠 .crud-popover-panel / .crud-popover-trigger 两个类区分「浮层内部」和「触发器」。
 */
const openPopover = ref<string | null>(null);

function isPopoverOpen(key: string): boolean {
  return openPopover.value === key;
}

function togglePopover(key: string): void {
  openPopover.value = openPopover.value === key ? null : key;
}

function closePopover(): void {
  openPopover.value = null;
}

function handlePointerDown(event: PointerEvent): void {
  if (!openPopover.value) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  // 点浮层内部：保持打开（勾选、上移下移、恢复默认都走这里）。
  if (target.closest('.crud-popover-panel')) return;
  // 点触发器：交给触发器自己的 click 取反，避免先关后开变成「点不开」。
  if (target.closest('.crud-popover-trigger')) return;
  closePopover();
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closePopover();
}

onMounted(() => {
  document.addEventListener('pointerdown', handlePointerDown, true);
  document.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handlePointerDown, true);
  document.removeEventListener('keydown', handleKeydown);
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

function arrayValue(prop: string): string[] {
  const value = rawValue(prop);
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

function setValue(prop: string, value: unknown): void {
  (query as Row)[prop] = value;
}

/**
 * ElSelect 的清空值是 undefined（不像 reka-ui 需要 '__all__' 哨兵），
 * 但 schema 里的默认值通常是空字符串，所以回写时统一成 ''，保证 query 结构稳定。
 */
function selectValue(prop: string): boolean | number | string | undefined {
  const value = rawValue(prop);
  if (value === '' || value === null || value === undefined) return undefined;
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  return String(value);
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

/** 表头 / 单元格的横向对齐：element 用 align 属性，这里只处理自定义表头内容。 */
function alignClass(column: ListColumn): string {
  if (column.align === 'center') return 'crud-th--center';
  if (column.align === 'right') return 'crud-th--right';
  return '';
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

/** ListTone → el-tag 的 type（el-tag 没有 muted，用 info 弱化）。 */
function tagType(
  column: ListColumn,
  row: Row,
): 'danger' | 'info' | 'primary' | 'success' | 'warning' {
  const tone = optionOf(column.options, row[column.prop])?.tone;
  if (tone === 'danger') return 'danger';
  if (tone === 'success') return 'success';
  if (tone === 'warning') return 'warning';
  return 'info';
}

/** status 列用圆点 + 文本，圆点取 element 的语义色变量，跟随主题 / 暗色。 */
function statusColor(column: ListColumn, row: Row): string {
  const tone = optionOf(column.options, row[column.prop])?.tone ?? 'muted';
  if (tone === 'danger') return 'var(--el-color-danger)';
  if (tone === 'success') return 'var(--el-color-success)';
  if (tone === 'warning') return 'var(--el-color-warning)';
  if (tone === 'info') return 'var(--el-color-info)';
  return 'var(--el-text-color-placeholder)';
}

/** 供 e2e / 无障碍断言用的三态标记：none / asc / desc。 */
function sortState(prop: string): SortMorphState {
  const current = sort.value;
  if (!current || current.prop !== prop) return 'none';
  return current.order;
}

function sortActive(prop: string): boolean {
  return sort.value?.prop === prop;
}

/** 整个表头单元格（label 或排序图标）点击都切换排序；筛选按钮用 @click.stop 挡住。 */
function handleHeaderClick(column: ListColumn): void {
  if (!column.sortable) return;
  toggleSort(column.prop);
}

/**
 * 键盘 Enter / Space 与点击等价，但只响应表头容器本身：
 * 焦点在筛选按钮上时，回车/空格应当只操作筛选，不能顺带把排序也切了。
 */
function handleHeaderKeydown(event: KeyboardEvent, column: ListColumn): void {
  if (!column.sortable || event.target !== event.currentTarget) return;
  event.preventDefault();
  toggleSort(column.prop);
}

function filterActive(prop: string): boolean {
  return (filters.value[prop]?.length ?? 0) > 0;
}

/** el-checkbox-group 的值统一成字符串，提交前再按 options 还原原始类型。 */
function filterValues(prop: string): string[] {
  return (filters.value[prop] ?? []).map((item) => String(item));
}

function applyFilter(
  prop: string,
  options: ListOption[] | undefined,
  values: unknown[],
): void {
  setFilter(
    prop,
    values.map((item) => optionOf(options, item)?.value ?? item),
  );
}

/**
 * 行高（density）落到单元格内边距上。
 *
 * 坑：el-table 的 `cell-class-name` 只作用于 body 单元格（table-body 的
 * styles-helper），表头单元格要用 `header-cell-class-name` 单独给，
 * 否则切到紧凑后表头还是原来的高度，看起来像没生效。
 */
function cellClassName({
  columnIndex,
  rowIndex,
}: {
  columnIndex: number;
  rowIndex: number;
}): string {
  const classes = [DENSITY_CELL_CLASS[density.value]];
  // 1px 的 right + bottom 常驻，开关「边框」只切颜色（见 <style> 里的说明）：
  // 按开关切 border-width 会让单元格盒子在 1px / 0 之间变，行高列宽跟着抖。
  // 末列右边 / 末行下边只保留 transparent 的 1px，外圈交给 .crud-table 的伪元素，
  // 这样最外圈和内部线首尾相接，既不会缺一圈，也不会在边缘叠成 2px。
  if (columnIndex < totalColumnCount.value - 1)
    classes.push('crud-border-right');
  if (rowIndex < rows.value.length - 1) classes.push('crud-border-bottom');
  return classes.join(' ');
}

/**
 * 表头单元格的类名：只需要判断右边线（最后一列不画）。
 *
 * 表头的下边线同样常驻 1px（开关只切颜色），用来分隔表头与表体；
 * 关掉边框后它与 body 的线一起变成 transparent，整张表看不到任何线。
 */
function headerCellClassName({ columnIndex }: { columnIndex: number }): string {
  const classes = [DENSITY_CELL_CLASS[density.value]];
  if (columnIndex < totalColumnCount.value - 1) {
    classes.push('crud-border-right');
  }
  return classes.join(' ');
}

function rowClassName(): string {
  return `crud-row--${density.value}`;
}

function handleDensityCommand(command: string): void {
  setDensity(command as ListDensity);
}

/** 分页页码：只转发给逻辑层，越界钳制由 useListPage 负责。 */
function handlePageChange(next: number): void {
  void changePage(next);
}

/**
 * 翻页与切换每页条数分别监听。
 *
 * element-plus 2.14 的 el-pagination 在传了受控 `current-page` / `page-size` 时，
 * 必须同时给出 `update:current-page`（或 `current-change`）与 `update:page-size`
 * （或 `size-change`）监听，否则断言不通过、组件直接渲染成空注释节点（页面上看不到分页）。
 * 两者都绑也不会重复请求：changePageSize 会把页码重置为 1，元素随后钳制页码触发的
 * changePage(1) 会因为「与当前页相同」被提前返回。
 */
function handleSizeChange(nextSize: number): void {
  void changePageSize(nextSize);
}

function handleSelectionChange(selection: Row[]): void {
  emit('selection-change', selection);
}

/** el-table 的 row-click 只给 row / column / event，序号需要自己按当前页反查。 */
function handleRowClick(row: Row): void {
  emit('row-click', row, rows.value.indexOf(row));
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
    class="space-y-4"
    :class="fullscreen ? 'crud-list-page--fullscreen' : ''"
    data-slot="list-page"
  >
    <ElCard
      v-if="searchVisible && visibleFields.length > 0"
      class="crud-list-search"
      shadow="never"
      data-slot="query-panel"
    >
      <form role="search" @submit.prevent="search">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <!--
            检索字段：标签在左、控件在右，同一行垂直居中。
            标签固定宽 64px 并右对齐（4 个中文刚好放得下），控件吃掉剩余宽度；
            日期区间这类「两个输入框」的控件本身是横向的，依然保持一行。
          -->
          <div
            v-for="field in visibleFields"
            :key="field.prop"
            class="flex min-w-0 items-center gap-2"
            :class="fieldClass(field)"
          >
            <label class="crud-field-label" :for="inputId(field.prop)">
              {{ field.label }}
            </label>

            <div class="min-w-0 flex-1">
              <slot
                :name="`field-${field.prop}`"
                :field="field"
                :set-value="(value: unknown) => setValue(field.prop, value)"
                :value="rawValue(field.prop)"
              >
                <ElSwitch
                  v-if="field.type === 'switch'"
                  :id="inputId(field.prop)"
                  :model-value="boolValue(field.prop)"
                  @update:model-value="
                    (value) => setValue(field.prop, Boolean(value))
                  "
                />

                <ElSelect
                  v-else-if="field.type === 'select'"
                  :id="inputId(field.prop)"
                  :model-value="selectValue(field.prop)"
                  :placeholder="field.placeholder || $t('common.all')"
                  class="w-full"
                  clearable
                  @update:model-value="
                    (value) => setValue(field.prop, value ?? '')
                  "
                >
                  <ElOption
                    v-for="option in field.options ?? []"
                    :key="String(option.value)"
                    :disabled="option.disabled"
                    :label="option.label"
                    :value="option.value"
                  />
                </ElSelect>

                <ElDatePicker
                  v-else-if="
                    field.type === 'daterange' || field.type === 'datetimerange'
                  "
                  :id="inputId(field.prop)"
                  :model-value="arrayValue(field.prop)"
                  :type="
                    field.type === 'daterange' ? 'daterange' : 'datetimerange'
                  "
                  class="w-full"
                  end-placeholder="结束"
                  range-separator="~"
                  start-placeholder="开始"
                  unlink-panels
                  value-format="YYYY-MM-DD HH:mm:ss"
                  @update:model-value="
                    (value) => setValue(field.prop, value ?? [])
                  "
                />

                <ElDatePicker
                  v-else-if="field.type === 'date' || field.type === 'datetime'"
                  :id="inputId(field.prop)"
                  :model-value="textValue(field.prop)"
                  :placeholder="field.placeholder"
                  :type="field.type === 'date' ? 'date' : 'datetime'"
                  class="w-full"
                  value-format="YYYY-MM-DD HH:mm:ss"
                  @update:model-value="
                    (value) => setValue(field.prop, value ?? '')
                  "
                />

                <ElInput
                  v-else
                  :id="inputId(field.prop)"
                  :model-value="textValue(field.prop)"
                  :placeholder="field.placeholder"
                  :type="field.type === 'number' ? 'number' : 'text'"
                  clearable
                  @update:model-value="(value) => setValue(field.prop, value)"
                />
              </slot>
            </div>
          </div>

          <!-- 动作组固定落在检索区最后一行的右侧：重置 → 查询 → 展开/收起。 -->
          <div
            class="crud-query-actions flex flex-wrap items-center justify-end gap-2 sm:col-span-2 xl:col-span-1 xl:col-start-4"
            data-slot="query-panel-actions"
          >
            <ElButton native-type="button" @click="reset">
              {{ resetLabel }}
            </ElButton>
            <ElButton :loading="searching" native-type="submit" type="primary">
              {{ searchLabel }}
            </ElButton>
            <ElButton
              v-if="canExpand"
              link
              native-type="button"
              @click="toggleExpanded"
            >
              <QinMorphIcon
                class="size-4"
                :icon="expanded ? chevronUpIcon : chevronDownIcon"
              />
              {{ expanded ? collapseLabel : expandLabel }}
            </ElButton>
          </div>
        </div>
      </form>
    </ElCard>

    <ElAlert
      v-if="error"
      :closable="false"
      :title="error"
      class="crud-list-error"
      type="error"
    >
      <ElButton link native-type="button" type="primary" @click="refresh">
        {{ $t('common.retry') }}
      </ElButton>
    </ElAlert>

    <ElCard v-loading="loading" class="crud-list-table" shadow="never">
      <!-- 功能行：左自定义动作，右契约里的工具栏按钮（只渲染图标）。 -->
      <div
        class="mb-3 flex flex-wrap items-center justify-between gap-2"
        data-slot="table-toolbar"
      >
        <div class="flex flex-wrap items-center gap-2">
          <slot name="toolbar-left" />
        </div>

        <div class="crud-toolbar-actions flex items-center gap-1">
          <template v-for="action in toolbarActions" :key="action">
            <ElButton
              v-if="action === 'refresh'"
              :aria-label="toolbarLabel(action)"
              :title="toolbarLabel(action)"
              circle
              class="crud-toolbar-btn"
              text
              @click="refresh"
            >
              <QinIcon class="size-4" icon="lucide:rotate-cw" />
            </ElButton>

            <ElButton
              v-else-if="action === 'search'"
              :aria-label="toolbarLabel(action)"
              :aria-pressed="searchVisible"
              :class="['crud-toolbar-btn', searchVisible ? 'is-active' : '']"
              :title="toolbarLabel(action)"
              circle
              text
              @click="toggleSearchVisible"
            >
              <QinIcon class="size-4" icon="lucide:search" />
            </ElButton>

            <ElDropdown
              v-else-if="action === 'density'"
              trigger="click"
              @command="handleDensityCommand"
            >
              <ElButton
                :aria-label="toolbarLabel(action)"
                :title="toolbarLabel(action)"
                circle
                class="crud-toolbar-btn"
                text
              >
                <QinIcon class="size-4" icon="lucide:align-justify" />
              </ElButton>
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem
                    v-for="option in densityOptions"
                    :key="option.value"
                    :command="option.value"
                  >
                    <QinIcon
                      v-if="density === option.value"
                      class="mr-1 size-3.5"
                      icon="lucide:check"
                    />
                    <span v-else class="mr-1 inline-block size-3.5" />
                    {{ option.label }}
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>

            <ElButton
              v-else-if="action === 'fullscreen'"
              :aria-label="toolbarLabel(action)"
              :title="toolbarLabel(action)"
              circle
              class="crud-toolbar-btn"
              text
              @click="toggleFullscreen"
            >
              <QinMorphIcon
                class="size-4"
                :icon="fullscreen ? minimizeIcon : maximizeIcon"
              />
            </ElButton>

            <ElPopover
              v-else-if="action === 'columns' && canConfigureColumns"
              :persistent="false"
              :visible="isPopoverOpen('columns')"
              placement="bottom-end"
              trigger="click"
              :width="280"
            >
              <template #reference>
                <ElButton
                  :aria-label="toolbarLabel(action)"
                  :title="toolbarLabel(action)"
                  circle
                  class="crud-toolbar-btn crud-popover-trigger"
                  text
                  @click="togglePopover('columns')"
                >
                  <QinIcon class="size-4" icon="lucide:columns-3" />
                </ElButton>
              </template>

              <div class="crud-popover-panel" data-slot="column-settings">
                <div class="crud-popover-head">
                  <span class="text-xs font-medium">
                    {{ $t('common.columns') }}
                  </span>
                  <ElButton
                    link
                    native-type="button"
                    size="small"
                    type="primary"
                    @click="resetColumns"
                  >
                    {{ $t('common.resetColumns') }}
                  </ElButton>
                </div>

                <div class="crud-column-list" data-slot="column-settings-list">
                  <!--
                    拖拽排序：把手是视觉提示，整项都可拖（dragHandlers 已挂 draggable）。
                    上移/下移按钮保留，作为键盘可达的备用路径 —— 两条路径最终都调
                    逻辑层的 moveColumnTo / moveColumn，顺序只有一份。

                    固定列（fixed: 'right' 或 hideable: false，典型是「操作」列）也
                    在 configurableColumns 里，但排在最后且只读：用锁图标代替拖拽把手、
                    不挂 dragHandlers、勾选框禁用且恒为选中、不渲染上移/下移按钮 ——
                    逻辑层对这些列的 moveColumnTo / moveColumn 本来就是 no-op。
                  -->
                  <div
                    v-for="column in configurableColumns"
                    :key="column.prop"
                    v-bind="
                      isColumnPinned(column.prop)
                        ? {}
                        : dragHandlers(column.prop)
                    "
                    class="crud-column-item"
                    :class="[
                      isColumnPinned(column.prop)
                        ? 'crud-column-item--pinned'
                        : '',
                      dragging === column.prop
                        ? 'crud-column-item--dragging'
                        : '',
                      !isColumnPinned(column.prop) &&
                      over === column.prop &&
                      dragging !== column.prop
                        ? 'crud-column-item--over'
                        : '',
                    ]"
                    :data-column-pinned="isColumnPinned(column.prop)"
                  >
                    <QinIcon
                      :class="
                        isColumnPinned(column.prop)
                          ? 'crud-column-grip crud-column-grip--pinned'
                          : 'crud-column-grip'
                      "
                      :icon="
                        isColumnPinned(column.prop)
                          ? 'lucide:lock'
                          : 'lucide:grip-vertical'
                      "
                    />

                    <ElCheckbox
                      :disabled="isColumnPinned(column.prop)"
                      :model-value="
                        isColumnPinned(column.prop) ||
                        isColumnVisible(column.prop)
                      "
                      @update:model-value="() => toggleColumn(column.prop)"
                    >
                      {{ column.label }}
                    </ElCheckbox>

                    <div
                      v-if="!isColumnPinned(column.prop)"
                      class="flex items-center"
                    >
                      <ElButton
                        :aria-label="$t('common.moveUp')"
                        :disabled="!canMoveColumn(column.prop, -1)"
                        :title="$t('common.moveUp')"
                        circle
                        size="small"
                        text
                        @click="moveColumn(column.prop, -1)"
                      >
                        <QinIcon class="size-3.5" icon="lucide:chevron-up" />
                      </ElButton>
                      <ElButton
                        :aria-label="$t('common.moveDown')"
                        :disabled="!canMoveColumn(column.prop, 1)"
                        :title="$t('common.moveDown')"
                        circle
                        size="small"
                        text
                        @click="moveColumn(column.prop, 1)"
                      >
                        <QinIcon class="size-3.5" icon="lucide:chevron-down" />
                      </ElButton>
                    </div>
                  </div>
                </div>
              </div>
            </ElPopover>

            <ElPopover
              v-else-if="action === 'settings'"
              :persistent="false"
              :visible="isPopoverOpen('settings')"
              placement="bottom-end"
              trigger="click"
              :width="220"
            >
              <template #reference>
                <ElButton
                  :aria-label="toolbarLabel(action)"
                  :title="toolbarLabel(action)"
                  circle
                  class="crud-toolbar-btn crud-popover-trigger"
                  text
                  @click="togglePopover('settings')"
                >
                  <QinIcon class="size-4" icon="lucide:settings-2" />
                </ElButton>
              </template>

              <div class="crud-popover-panel">
                <label class="flex items-center justify-between gap-3 text-sm">
                  {{ $t('common.zebra') }}
                  <ElSwitch
                    :model-value="zebra"
                    @update:model-value="toggleZebra"
                  />
                </label>
                <label class="flex items-center justify-between gap-3 text-sm">
                  {{ $t('common.tableBorder') }}
                  <ElSwitch
                    :model-value="border"
                    @update:model-value="toggleBorder"
                  />
                </label>
                <label class="flex items-center justify-between gap-3 text-sm">
                  {{ $t('common.headerBackground') }}
                  <ElSwitch
                    :model-value="headerBackground"
                    @update:model-value="toggleHeaderBackground"
                  />
                </label>
              </div>
            </ElPopover>
          </template>
        </div>
      </div>

      <!--
        不用 el-table 的 `border` 属性：它画的是「外框 + 每格四边」，而外层 ElCard
        已经有边框，叠在一起就是顶部/底部/左右各多一条线。这里改用 cell-class-name
        自己加内部线（只加右边和下边），见 cellClassName / headerCellClassName。
      -->
      <ElTable
        :cell-class-name="cellClassName"
        :data="rows"
        :empty-text="$t('common.empty')"
        :header-cell-class-name="headerCellClassName"
        :row-class-name="rowClassName"
        :row-key="rowKey"
        :stripe="zebra"
        :class="[
          'crud-table',
          border ? 'crud-table--bordered' : '',
          headerBackground ? 'crud-table--header-bg' : '',
        ]"
        @row-click="handleRowClick"
        @selection-change="handleSelectionChange"
      >
        <!--
          勾选列用库自带的 type="selection"：element 会给单元格加
          `.el-table-column--selection .cell{display:inline-flex}`，配合 align /
          header-align="center"（th/td 上生成 .is-center{text-align:center}）
          表头和单元格才真正居中；手写 el-checkbox 反而要自己补 padding。
        -->
        <ElTableColumn
          v-if="selectable"
          align="center"
          header-align="center"
          type="selection"
          width="48"
        />
        <ElTableColumn
          v-if="index"
          align="center"
          header-align="center"
          label="#"
          width="60"
        >
          <template #default="{ $index }">
            {{ (page - 1) * pageSize + $index + 1 }}
          </template>
        </ElTableColumn>

        <ElTableColumn
          v-for="column in visibleColumns"
          :key="column.prop"
          :align="column.align"
          :fixed="column.fixed"
          :header-align="column.align"
          :label="column.label"
          :min-width="column.minWidth"
          :prop="column.prop"
          :width="column.width"
        >
          <!--
            表头不走 el-table 自带的 sortable：它的排序只在当前页做本地排序，
            而且自带 caret 无法复用契约里的三态（asc → desc → 无）。
            这里用 #header 插槽自己渲染表头内容，点击整个单元格调 toggleSort(prop)
            交给逻辑层重新取数；排序图标用 QinMorphIcon 做三态形变（none / asc / desc），
            筛选按钮同理放在图标组里，用受控 el-popover 打开，多选勾完立即 setFilter。
          -->
          <template #header>
            <!--
              整个表头单元格可点击切换排序（label 与排序图标都在容器内）：
              左侧 label 可截断、吃掉剩余宽度，右侧图标组里筛选在前、排序图标固定最右。
              筛选按钮的 @click.stop 阻止冒泡，点它只开筛选浮层、不会误触排序。
            -->
            <div
              class="crud-th"
              :class="[
                alignClass(column),
                column.sortable ? 'crud-th--sortable' : '',
              ]"
              :data-sort="column.sortable ? sortState(column.prop) : undefined"
              :tabindex="column.sortable ? 0 : undefined"
              @click="handleHeaderClick(column)"
              @keydown.enter="handleHeaderKeydown($event, column)"
              @keydown.space="handleHeaderKeydown($event, column)"
            >
              <span class="crud-th-label">{{ column.label }}</span>

              <span
                v-if="column.filterable || column.sortable"
                class="crud-th-icons"
              >
                <ElPopover
                  v-if="column.filterable"
                  :persistent="false"
                  :visible="isPopoverOpen(`filter:${column.prop}`)"
                  placement="bottom-start"
                  trigger="click"
                  :width="220"
                >
                  <template #reference>
                    <ElButton
                      :aria-label="`${column.label}${$t('common.filter')}`"
                      :class="[
                        'crud-th-filter crud-popover-trigger',
                        filterActive(column.prop) ? 'is-active' : '',
                      ]"
                      :title="$t('common.filter')"
                      circle
                      size="small"
                      text
                      @click.stop="togglePopover(`filter:${column.prop}`)"
                    >
                      <QinIcon
                        class="size-3.5"
                        :class="
                          filterActive(column.prop)
                            ? 'text-primary-text'
                            : 'text-muted-foreground'
                        "
                        icon="lucide:filter"
                      />
                    </ElButton>
                  </template>

                  <div class="crud-popover-panel" data-slot="filter-panel">
                    <p class="crud-popover-hint">
                      {{ column.label }}
                    </p>
                    <ElCheckboxGroup
                      class="crud-filter-group"
                      :model-value="filterValues(column.prop)"
                      @update:model-value="
                        (values) =>
                          applyFilter(column.prop, column.options, values)
                      "
                    >
                      <ElCheckbox
                        v-for="option in column.options ?? []"
                        :key="String(option.value)"
                        :disabled="option.disabled"
                        :value="String(option.value)"
                      >
                        {{ option.label }}
                      </ElCheckbox>
                    </ElCheckboxGroup>
                    <div class="crud-popover-footer">
                      <ElButton
                        link
                        native-type="button"
                        type="primary"
                        @click="clearFilters(column.prop)"
                      >
                        {{ $t('common.clearFilter') }}
                      </ElButton>
                    </div>
                  </div>
                </ElPopover>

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
          </template>

          <template #default="{ row, $index }">
            <slot
              :name="`cell-${column.prop}`"
              :column="column"
              :index="$index"
              :row="row"
              :value="row[column.prop]"
            >
              <slot
                v-if="column.type === 'actions'"
                name="actions"
                :index="$index"
                :row="row"
              />
              <span v-else-if="column.type === 'status'" class="crud-status">
                <span
                  class="crud-status__dot"
                  :style="{ backgroundColor: statusColor(column, row) }"
                />
                {{ cellText(column, row) }}
              </span>
              <ElTag
                v-else-if="column.type === 'tag'"
                :type="tagType(column, row)"
                disable-transitions
                size="small"
              >
                {{ cellText(column, row) }}
              </ElTag>
              <span v-else>{{ cellText(column, row) }}</span>
            </slot>
          </template>
        </ElTableColumn>

        <template #empty>
          <slot name="empty">{{ $t('common.empty') }}</slot>
        </template>
      </ElTable>

      <div
        class="mt-3 flex flex-wrap items-center gap-3"
        :class="paginationJustify"
        data-slot="pagination"
      >
        <!-- total / sizes / prev / pager / next / jumper 的顺序由 layout 决定。 -->
        <ElPagination
          v-if="paginationItems.length > 0"
          :current-page="page"
          :layout="paginationLayout"
          :page-size="pageSize"
          :page-sizes="pageSizes"
          :total="total"
          background
          @update:current-page="handlePageChange"
          @update:page-size="handleSizeChange"
        >
          <!--
            jumper 在 layout 里映射成 `slot`：el-pagination 支持把默认插槽渲染在
            布局串里 `slot` 出现的位置，这样自定义跳页框仍然遵守契约里的部件顺序。
          -->
          <span class="crud-pagination-jumper" data-slot="pagination-jumper">
            {{ $t('common.jumpTo') }}
            <ElInputNumber
              v-model="jumpPage"
              :aria-label="$t('common.jumpTo')"
              :controls="false"
              :formatter="formatJumpPage"
              :max="pageCount"
              :min="1"
              :parser="parseJumpPage"
              class="crud-jump-input"
              @change="submitJump"
              @keydown.enter.prevent="handleJumpKeydown"
            />
            <span>{{ $t('common.page') }}</span>
          </span>
        </ElPagination>
      </div>
    </ElCard>
  </div>
</template>

<style scoped>
/* 全屏：整块列表页 fixed 铺满，再点一次工具栏按钮退出。 */
.crud-list-page--fullscreen {
  position: fixed;
  inset: 0;
  z-index: 50;
  overflow: auto;
  background: var(--el-bg-color);
  padding: 16px;
}

/*
  行高（density）。
  el-table 的默认内边距是 `.el-table__cell{padding:8px 0}` + `.cell{padding:0 12px}`，
  这里把水平内边距收回到单元格上统一控制，三档才真正有高度差
  （compact 4+23、default 8+23、loose 14+23，单位 px）。
*/
:deep(.el-table .crud-cell--compact) {
  padding: 4px 8px;
}

:deep(.el-table .crud-cell--default) {
  padding: 8px 12px;
}

:deep(.el-table .crud-cell--loose) {
  padding: 14px 16px;
}

:deep(.el-table .crud-cell--compact > .cell),
:deep(.el-table .crud-cell--default > .cell),
:deep(.el-table .crud-cell--loose > .cell) {
  padding-left: 0;
  padding-right: 0;
}

/*
  自定义边框（「设置 → 边框」开关）。
  el-table 默认给每一格画一条下边线，`.el-table__inner-wrapper::before` 还会在表格
  底部补一条 1px 线；这里先全部归零，再按下面的规则重画。

  关键：1px 的 right + bottom 在所有单元格上「常驻」，开关只切颜色 ——
  关闭时 transparent、开启时 var(--el-table-border-color)。按开关切 border-width
  的话，单元格盒子会在 1px / 0 之间变，行高列宽跟着抖 1px。
  - 表头单元格：right + bottom 常驻，下边线兼作表头 / 表体的分隔；
  - body 单元格：right + bottom 常驻；
  - 末列右边 / 末行下边恒为 transparent（宽度仍保留），最外圈由 .crud-table 的
    伪元素负责，所以边缘不会叠成 2px；
  - 外圈：.crud-table 的伪元素常驻 1px 边框，关闭时 transparent、开启时灰色。
    不能给 `.el-table` 加真 border：它是 border-box，多出 2px 会把 inner-wrapper
    挤窄，列宽与固定列偏移都会跟着抖；伪元素绝对定位，不参与布局。
*/
:deep(.crud-table .el-table__inner-wrapper::before) {
  content: none;
}

:deep(.crud-table .el-table__header th.el-table__cell) {
  border-right: 1px solid transparent;
  border-bottom: 1px solid transparent;
}

:deep(.crud-table .el-table__body td.el-table__cell) {
  border-right: 1px solid transparent;
  border-bottom: 1px solid transparent;
}

/* 开启边框：内部线切灰；末列 / 末行不带类名，保持 transparent 把位置让给外圈。 */
:deep(.crud-table--bordered .el-table__header th.el-table__cell) {
  border-bottom-color: var(--el-table-border-color);
}

:deep(
  .crud-table--bordered .el-table__header th.el-table__cell.crud-border-right
),
:deep(
  .crud-table--bordered .el-table__body td.el-table__cell.crud-border-right
) {
  border-right-color: var(--el-table-border-color);
}

:deep(
  .crud-table--bordered .el-table__body td.el-table__cell.crud-border-bottom
) {
  border-bottom-color: var(--el-table-border-color);
}

/*
  外圈这一圈：末列右边 / 末行下边是 transparent 的 1px，外圈正好接在内部线的
  末端，四角各是一条 1px 的角，不会出现双线；关掉「边框」时只剩 transparent。
*/
:deep(.crud-table::after) {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 4;
  border: 1px solid transparent;
  pointer-events: none;
}

:deep(.crud-table--bordered::after) {
  border-color: var(--el-table-border-color);
}

/*
  检索字段的标签：左置、与控件同行居中、固定宽度并右对齐。
  64px 让 4 个中文（如「创建时间」）刚好放得下，flex: none 保证不被控件挤压。
*/
.crud-field-label {
  flex: none;
  width: 64px;
  font-size: 12px;
  line-height: 1.25;
  text-align: right;
  color: var(--el-text-color-secondary);
}

/*
  动作组按钮与检索控件同高。
  两者都取 --el-component-size（el-input 的默认高度也是它），所以不管主题把
  组件尺寸调成 32 / 40，按钮和输入框永远一样高。
*/
.crud-query-actions :deep(.el-button) {
  height: var(--el-component-size);
  flex: none;
}

/*
  表头背景开关。
  默认 `--el-table-header-bg-color` 就是 --el-fill-color-blank（白），
  打开时换成 --el-fill-color-light 才有肉眼可见的底色差。
*/
:deep(.crud-table--header-bg th.el-table__cell) {
  background-color: var(--el-fill-color-light);
}

/*
  功能行右侧的图标按钮组：间距只由容器的 gap 控制，统一 4px（= 与 shadcn 版
  的 `gap-1` 实测一致）。
  坑：element-plus 给 `.el-button + .el-button` 加了 `margin-left: 12px`，而这一组
  里的「布局 / 列设置 / 设置」外面各自套了一层 dropdown / popover，相邻选择器时中
  时不中，实测间距是 16 / 4 / 4 / 16 / 16，看着就像「按钮忽远忽近」。这里把组内所有
  按钮的 margin 清零（弹层内容 teleport 到 body，不会被这条规则波及）。
*/
.crud-toolbar-actions :deep(.el-button) {
  margin-left: 0;
}

/* 工具栏的纯图标按钮：只有图标，不给文字留宽度。 */
.crud-toolbar-btn {
  padding: 6px;
}

.crud-toolbar-btn.is-active {
  color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.crud-toolbar-btn.is-active:hover {
  background-color: var(--el-color-primary-light-8);
}

.crud-th {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

/* 整格可点：键盘焦点给一个可见轮廓，鼠标 hover 交给颜色变化。 */
.crud-th--sortable {
  cursor: pointer;
  user-select: none;
}

.crud-th--sortable:focus-visible {
  border-radius: 2px;
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

.crud-th--center {
  justify-content: center;
}

.crud-th--right {
  justify-content: flex-end;
}

/*
  label 吃掉剩余宽度并允许截断，图标组固定贴右：
  shadcn 版里图标组也是 `shrink-0` 贴单元格最右（排序图标是最后一个元素）。
  列对齐作用在 label 文本上；th 自身的 is-center / is-right 也会继承下来。
*/
.crud-th-label {
  flex: 1 1 0%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.crud-th--center .crud-th-label {
  text-align: center;
}

.crud-th--right .crud-th-label {
  text-align: right;
}

.crud-th-icons {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 2px;
}

.crud-th-filter {
  flex: none;
}

/* 未激活沿用 muted 文字色；图标自身也带同名工具类，这里兜住 el-button 的默认色。 */
.crud-th-filter:not(.is-active) {
  color: var(--muted-foreground);
}

.crud-th-filter.is-active {
  color: var(--el-color-primary);
}

.crud-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.crud-status__dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  flex: none;
}

/* 列设置 / 筛选 / 设置浮层：内部点击不关闭，靠这些容器类判断内外。 */
.crud-popover-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.crud-popover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.crud-popover-hint {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.crud-column-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 264px;
  /* overflow-x 会跟着 overflow-y 变成 auto，左右不留白的话拖拽落点描边会被裁掉。 */
  padding: 0 2px;
  overflow-y: auto;
}

.crud-column-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 4px;
  border-radius: 4px;
}

/* 勾选框吃掉剩余宽度，后面的「上移/下移」才贴右边。 */
.crud-column-item > :deep(.el-checkbox) {
  flex: 1 1 auto;
  min-width: 0;
}

.crud-column-item:hover {
  background-color: var(--el-fill-color-light);
}

/* 拖拽把手：只是视觉提示，真正的拖拽由 dragHandlers 挂在整项上。 */
.crud-column-grip {
  flex: none;
  color: var(--el-text-color-placeholder);
  cursor: grab;
}

/*
  固定列（「操作」列等）：只读项，不是可拖项。
  锁图标代替拖拽把手（不显示 grab 光标），整行与文字用次要色；
  勾选框本身由逻辑层的 toggleColumn 拒绝修改，这里再用 disabled 表达只读。
*/
.crud-column-item--pinned {
  cursor: default;
}

.crud-column-grip--pinned {
  color: var(--el-text-color-secondary);
  cursor: default;
  opacity: 0.6;
}

/* is-disabled 的标签色是 placeholder，这里显式提回次要色（选择器压过库默认）。 */
.crud-column-item--pinned :deep(.el-checkbox.is-disabled .el-checkbox__label) {
  color: var(--el-text-color-secondary);
  cursor: default;
}

/* 拖拽中半透明，落点项描边——落点判定来自逻辑层的 over。 */
.crud-column-item--dragging {
  opacity: 0.4;
}

.crud-column-item--over {
  outline: 1px solid var(--el-color-primary-light-5);
  outline-offset: -1px;
}

/*
  每页条数：element 默认把 .el-select 写死 128px，下拉文案（10/100条/页）一旦
  字号或主题尺寸变大就会被省略号截断。改成按内容自适应，min-width 兜住下限；
  112px 与 shadcn 版的 min-w-28 对齐。
*/
:deep(.el-pagination__sizes .el-select) {
  --el-select-width: auto;
  width: auto;
  min-width: 112px;
}

/*
  跳页输入框：ElInputNumber 默认 150px 且内部左右各留 15px，放进分页太宽。
  收窄宽度和内边距，并让悬浮 / 聚焦描边跟主题色走（原生 number 框的描边不受主题控制）。
*/
.crud-pagination-jumper {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--el-text-color-regular);
  font-size: 14px;
}

/*
  跳页输入框里的数字是用户输入的内容，要回到主文字色。
  外层 .crud-pagination-jumper 是次要文字色（「跳至 / 页」这类标签），
  而 el-input 的 .el-input__inner 自带 --el-input-text-color 回落、不跟随外层继承，
  所以必须直接覆盖内层，否则数字会一直是浅灰。
*/
.crud-pagination-jumper :deep(.el-input__inner) {
  color: var(--el-text-color-primary);
  text-align: center;
}

.crud-pagination-jumper {
  /* 跳页文案与页码都用主文字色，暗色下不会显得像禁用。 */
  color: var(--el-text-color-primary);
}

.crud-pagination-jumper :deep(.el-input-number) {
  width: 60px;
  line-height: var(--el-component-size);
}

.crud-pagination-jumper
  :deep(.el-input-number.is-without-controls .el-input__wrapper) {
  padding-left: 8px;
  padding-right: 8px;
}

.crud-pagination-jumper :deep(.el-input-number .el-input__wrapper:hover),
.crud-pagination-jumper :deep(.el-input-number .el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset;
}

.crud-filter-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 220px;
  overflow-y: auto;
}

.crud-popover-footer {
  border-top: 1px solid var(--el-border-color-lighter);
  padding-top: 8px;
}
</style>

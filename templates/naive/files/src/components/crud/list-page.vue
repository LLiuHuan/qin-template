<!--
  列表页 / naive-ui 适配层（与 shadcn、element-plus 版共用同一份 schema 契约）

  契约（页面只依赖这些，换 UI 库不改页面）：
  - props：fields?、columns、fetch、queryDefaults?、pageSize?（默认 10）、
    immediate?（默认 true）、collapsedCount?（默认 3）、storageKey?、rowKey?（默认 'id'）、
    selectable?、index?、toolbar?（ListToolbarAction[]，按数组顺序渲染右侧功能按钮）、
    table?、pagination?、searchText?、resetText?、expandText?、collapseText?
  - emits：row-click(row, index)、selection-change(rows)
  - 插槽：toolbar-left、field-<prop>（field / value / setValue）、
    cell-<prop>（row / value / column / index）、actions（row / index）、empty

  标题、描述这类页面自有内容不归 ListPage 管：页面自己写在组件上方，
  功能行左侧的自定义按钮走 toolbar-left 插槽。

  逻辑全部来自 `@/components/core/data-view` 的 useListSchema（分页、查询清洗、检索区折叠、
  排序/筛选条件、行高与视图状态持久化），本文件只做「schema → naive-ui 控件」的渲染映射。

  换算到 naive-ui 的注意点：
  1. NDataTable 的列是 `DataTableColumns` 渲染函数数组而不是模板，动态列（列显隐、列顺序）
     只能用 computed + h() 构造；单元格插槽与表头里的筛选弹层都用 useSlots()/h() 拼。
  2. naive 没有 row-click 事件，行点击通过 `:row-props` 在 tr 上挂原生 onClick 实现。
  3. 勾选列是 `{ type: 'selection' }`，checkbox 由 naive 自带；选中态受控，
     `checked-row-keys` 只回填当前页的键，翻页后旧页的键不会串到新页。
  4. NDatePicker 的值是时间戳（number / [number, number]），而 schema 里存字符串，
     要用本文件自带的 parseToTimestamp / formatDateTime 做双向转换；本组件不解释日期语义，
     区间字段取到的仍是 [开始, 结束] 字符串。
  5. NSelect 的选项值只接受 string | number，布尔值选项统一 String 化，回写时按 options 还原。
  6. 排序必须受控：naive 原生循环是「无 → 降 → 升 → 无」，契约要「升 → 降 → 无」，
     所以列上给 `sorter: true` + 受控 `sortOrder`，在 update:sorter 里只取被点击的列，
     方向交给 schema 的 toggleSort 决定（它自己会重新取数）。
  7. naive 的 onUpdate* 事件参数是交叉类型（如 string & [string, string]），
     事件处理统一写成 `(next: unknown) => ...` 再自行收窄。
  8. NPagination 没有独立的 prev / next 开关，prev + 页码 + next 一起属于 displayOrder 的
     'pages' 一段，只能整组显隐；每页条数走 show-size-picker + displayOrder 控制位置
     （它内置的 NSelect 宽度受 --n-select-width 控制、标签 ellipsis，需自己兜最小宽度）。
     页码按钮个数用 page-slot 控制（page-slot < 5 会让 naive 的窗口算法算歪，所以最小给 5）。
  9. 分页自带的快速跳页（show-quick-jumper）渲染的是 NInput，输入框类型改不了；契约要求
     数字输入框，所以关掉它，在分页条里自己渲染 NInputNumber（show-button=false），
     受控值失焦 / 回车时夹回 [1, pageCount]，翻页后 watch 同步。
 10. total 与跳页不再走 NPagination 的 prefix / suffix，而是分页条上的独立元素，
     用 flex order 按 paginationItems 的下标插在页码段前后（displayOrder 只管两段）。
-->
<script setup lang="ts">
import {
  NAlert,
  NButton,
  NCheckbox,
  NDataTable,
  NDatePicker,
  NEmpty,
  NInput,
  NInputNumber,
  NPagination,
  NPopover,
  NSelect,
  NSwitch,
  NTag,
} from 'naive-ui';
import type {
  DataTableColumns,
  DataTableRowKey,
  DataTableSortOrder,
  DataTableSortState,
  SelectOption,
  TagProps,
} from 'naive-ui';
import {
  computed,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  useSlots,
  watch,
} from 'vue';
import type { HTMLAttributes, VNodeChild } from 'vue';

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
  ListTone,
  ListToolbarAction,
} from '@/components/core/data-view';
import { $t } from '@/locales';

defineOptions({ name: 'NaiveListPage' });

/** 行数据：与 shadcn 版保持一致，页面自己声明的 interface 行类型可直接传入。 */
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
    /** 列设置 / 视图状态持久化 key；不传则不持久化。 */
    storageKey?: string;
    /** 行唯一键字段名，默认 id。 */
    rowKey?: string;
    /** 是否显示勾选列。 */
    selectable?: boolean;
    /** 是否显示序号列。 */
    index?: boolean;
    /** 表格上方功能行右侧的按钮与顺序，默认全部；数组顺序即渲染顺序。 */
    toolbar?: ListToolbarAction[];
    /** 表格外观初始值：行高、斑马线、边框、表头背景。 */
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
    /** 覆盖「查询」按钮文案。 */
    searchText?: string;
    /** 覆盖「重置」按钮文案。 */
    resetText?: string;
    /** 覆盖「展开」按钮文案。 */
    expandText?: string;
    /** 覆盖「收起」按钮文案。 */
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

// 分页、查询清洗、排序/筛选、折叠、列显隐与视图状态都归 useListSchema 管，
// 这里只解构渲染需要的那部分。
const {
  query,
  rows,
  total,
  loading,
  error,
  page,
  pageSize,
  pageCount,
  searching,
  search,
  reset,
  refresh,
  changePage,
  changePageSize,
  searchVisible,
  toggleSearchVisible,
  expanded,
  toggleExpanded,
  visibleFields,
  canExpand,
  visibleColumns,
  configurableColumns,
  isColumnPinned,
  isColumnVisible,
  toggleColumn,
  canMoveColumn,
  moveColumn,
  moveColumnTo,
  resetColumns,
  canConfigureColumns,
  sort,
  toggleSort,
  filters,
  setFilter,
  clearFilters,
  density,
  setDensity,
  zebra,
  border,
  headerBackground,
  toggleZebra,
  toggleBorder,
  toggleHeaderBackground,
  fullscreen,
  toggleFullscreen,
  toolbarActions,
  pageSizes,
  paginationAlign,
  paginationItems,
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

// 列设置的拖拽排序：顺序的唯一来源仍是 moveColumnTo（它写回 columnOrder），
// 而 configurableColumns / visibleColumns 都是 computed，所以弹层与表头会一起变。
// 这里只负责手势与拖拽过程中的视觉反馈。
const {
  dragging,
  handlers: dragHandlers,
  over,
} = useColumnDrag({
  moveTo: moveColumnTo,
});

const uid = useId();
const slots = useSlots();

const selectedKeys = ref<string[]>([]);

/**
 * 跳页输入框的受控值。
 *
 * naive 分页自带的 quick-jumper 是 NInput（输入框类型改不了），契约要求跳页是数字输入，
 * 所以关掉 show-quick-jumper，自己渲染一个 NInputNumber。
 * 输入过程中允许 null（清空），失焦 / 回车时再夹回 [1, pageCount] 并回填最终页码；
 * 翻页后由 watch 同步成当前页。
 */
const jumpPage = ref<number | null>(page.value);

watch(page, (next) => {
  jumpPage.value = next;
});

/** 同一时刻只允许一个弹层打开：列设置 / 设置 / 行高 / 表头筛选共用。 */
const openPopover = ref('');

/** 文案优先取 props，没传就落到公共 locale。 */
const searchLabel = computed(() => props.searchText || $t('common.search'));
const resetLabel = computed(() => props.resetText || $t('common.reset'));
const expandLabel = computed(() => props.expandText || $t('common.expand'));
const collapseLabel = computed(
  () => props.collapseText || $t('common.collapse'),
);

const densityOptions: Array<{ label: string; value: ListDensity }> = [
  { label: $t('common.densityCompact'), value: 'compact' },
  { label: $t('common.densityDefault'), value: 'default' },
  { label: $t('common.densityLoose'), value: 'loose' },
];

/**
 * 行高映射到 NDataTable 的 size；但 naive 的 tdPaddingLarge 与 tdPaddingMedium 都是 12px，
 * 「宽松」光靠 size 区分不出来，再由下方 scoped CSS 覆盖单元格上下 padding。
 */
const tableSize = computed<'small' | 'medium' | 'large'>(() => {
  if (density.value === 'compact') return 'small';
  if (density.value === 'loose') return 'large';
  return 'medium';
});

function rawValue(prop: string): unknown {
  return query[prop];
}

function textValue(prop: string): string {
  const value = rawValue(prop);
  return value === null || value === undefined ? '' : String(value);
}

function boolValue(prop: string): boolean {
  return Boolean(rawValue(prop));
}

/** 数字控件用 null 表示空值，这样 naive 会显示 placeholder 而不是 0。 */
function numberValue(prop: string): number | null {
  const value = rawValue(prop);
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function setValue(prop: string, value: unknown): void {
  query[prop] = value;
}

/** 时间戳解析：屏幕上的字符串条件（'2024-01-01' / ISO）转成 naive 要的毫秒数。 */
function parseToTimestamp(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || value.trim() === '') return null;

  const matched =
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(
      value.trim(),
    );

  if (!matched) {
    const fallback = new Date(value).getTime();
    return Number.isNaN(fallback) ? null : fallback;
  }

  const [
    ,
    year = '',
    month = '',
    day = '',
    hour = '0',
    minute = '0',
    second = '0',
  ] = matched;

  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  ).getTime();
}

/** 时间戳格式化：date 输出 YYYY-MM-DD，datetime 输出 YYYY-MM-DD HH:mm:ss。 */
function formatDateTime(timestamp: number, withTime: boolean): string {
  const date = new Date(timestamp);
  const pad = (input: number) => String(input).padStart(2, '0');
  const day = `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  if (!withTime) return day;
  return `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function dateValue(prop: string): number | null {
  return parseToTimestamp(rawValue(prop));
}

function rangeTimestampValue(prop: string): [number, number] | null {
  const value = rawValue(prop);
  if (!Array.isArray(value) || value.length < 2) return null;
  const start = parseToTimestamp(value[0]);
  const end = parseToTimestamp(value[1]);
  return start === null || end === null ? null : [start, end];
}

/** 单值日期：写回字符串；清空时写 ''，交给 useListSchema 的清洗逻辑剔掉。 */
function handleDateChange(field: ListSearchField, next: unknown): void {
  if (typeof next !== 'number') {
    setValue(field.prop, '');
    return;
  }
  setValue(field.prop, formatDateTime(next, field.type === 'datetime'));
}

/** 区间日期：写回 [开始, 结束] 字符串数组；清空时写 []。 */
function handleRangeChange(field: ListSearchField, next: unknown): void {
  if (!Array.isArray(next) || next.length < 2) {
    setValue(field.prop, []);
    return;
  }
  const withTime = field.type === 'datetimerange';
  setValue(field.prop, [
    formatDateTime(Number(next[0]), withTime),
    formatDateTime(Number(next[1]), withTime),
  ]);
}

/** 多选的下拉（checkbox 字段，或 attrs 里显式声明 multiple）。 */
function isMultiple(field: ListSearchField): boolean {
  return field.type === 'checkbox' || field.attrs?.multiple === true;
}

/** 选项值 String 化：NSelect 不接受布尔值，且数字/字符串混用时容易匹配不上。 */
function selectOptions(options: ListOption[] | undefined): SelectOption[] {
  return (options ?? []).map((option) => ({
    disabled: option.disabled,
    label: option.label,
    value: String(option.value),
  }));
}

function selectValue(field: ListSearchField): string | string[] | null {
  const value = rawValue(field.prop);
  if (isMultiple(field)) {
    return Array.isArray(value) ? value.map((item) => String(item)) : [];
  }
  if (value === '' || value === null || value === undefined) return null;
  return String(value);
}

/** 回写时按 options 还原原始类型（数字状态码、布尔开关等）。 */
function restoreOptionValue(
  options: ListOption[] | undefined,
  value: unknown,
): unknown {
  const text = String(value);
  const matched = options?.find((option) => String(option.value) === text);
  return matched ? matched.value : text;
}

function handleSelectChange(field: ListSearchField, next: unknown): void {
  if (Array.isArray(next)) {
    setValue(
      field.prop,
      next.map((item) => restoreOptionValue(field.options, item)),
    );
    return;
  }
  if (next === null || next === undefined || next === '') {
    setValue(field.prop, '');
    return;
  }
  setValue(field.prop, restoreOptionValue(field.options, next));
}

function inputId(prop: string): string {
  return `list-${uid}-${prop}`;
}

/** 字段 span → 栅格类；栅格固定 4 列，窄屏单列、中屏两列。 */
function fieldClass(field: ListSearchField): string {
  const span = Math.min(4, Math.max(1, field.span ?? 1));
  if (span === 4) return 'sm:col-span-2 xl:col-span-4';
  if (span === 3) return 'sm:col-span-2 xl:col-span-3';
  if (span === 2) return 'sm:col-span-2';
  return '';
}

function rowKeyOf(row: Row, position = 0): string {
  const value = row[props.rowKey];
  return value === null || value === undefined
    ? String(position)
    : String(value);
}

function optionOf(
  options: ListOption[] | undefined,
  value: unknown,
): ListOption | undefined {
  if (value === null || value === undefined || value === '') return undefined;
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

/** ListTone → naive 语义色：danger 落到 error，muted 落到默认灰。 */
const TONE_TO_TAG_TYPE: Record<ListTone, NonNullable<TagProps['type']>> = {
  danger: 'error',
  info: 'info',
  muted: 'default',
  success: 'success',
  warning: 'warning',
};

function cellAlign(column: ListColumn): 'left' | 'center' | 'right' {
  if (column.align) return column.align;
  return column.type === 'actions' ? 'right' : 'left';
}

/** 列宽转 naive 需要的数字；字符串宽度（如 '12rem'）原样透传。 */
function widthOf(column: ListColumn): string | number | undefined {
  return column.type === 'actions' && column.width === undefined
    ? 120
    : column.width;
}

/** 单元格渲染：页面插槽优先（cell-<prop> / actions），其余按列类型兜底。 */
function renderCell(
  column: ListColumn,
  row: Row,
  position: number,
): VNodeChild {
  const value = row[column.prop];
  const cellSlot = slots[`cell-${column.prop}`];

  if (cellSlot) {
    return cellSlot({ column, index: position, row, value });
  }

  if (column.type === 'actions') {
    return slots.actions ? slots.actions({ index: position, row }) : null;
  }

  if (column.type === 'tag' || column.type === 'status') {
    const tagProps: TagProps = {
      bordered: false,
      // 状态列用胶囊样式，和 shadcn 版的 Badge 观感对齐。
      round: column.type === 'status',
      size: 'small',
      type: TONE_TO_TAG_TYPE[cellTone(column, row)],
    };
    return h(NTag, tagProps, { default: () => cellText(column, row) });
  }

  return cellText(column, row);
}

/* ---------------------------------------------------------------- 排序 */

/** 表头三态取自逻辑层的 sort：升 / 降 / 未排序。 */
function sortState(prop: string): SortMorphState {
  const current = sort.value;
  if (!current || current.prop !== prop) return 'none';
  return current.order === 'asc' ? 'asc' : 'desc';
}

/** 受控 sortOrder：naive 只认 'ascend' | 'descend' | false 三种值。 */
function sortOrderOf(prop: string): DataTableSortOrder {
  const order = sortState(prop);
  if (order === 'asc') return 'ascend';
  if (order === 'desc') return 'descend';
  return false;
}

/**
 * naive 的 th 整格绑定点击，内部按自己的循环算出下一态（无 → 降 → 升 → 无）再回调。
 * 契约要的是「升 → 降 → 无」，所以这里丢掉它算的方向，只取被点的列交给 toggleSort；
 * toggleSort 内部也是 asc → desc → null，并且会自己重新取数。
 */
function handleSorterChange(
  next: DataTableSortState | DataTableSortState[] | null,
): void {
  const state = Array.isArray(next) ? next[0] : next;
  const key = state?.columnKey;
  if (key === undefined || key === null) return;
  toggleSort(String(key));
}

/* ---------------------------------------------------------------- 筛选 */

function filterValues(prop: string): unknown[] {
  return filters.value[prop] ?? [];
}

function filterActive(prop: string): boolean {
  return filterValues(prop).length > 0;
}

function isFilterChecked(prop: string, value: unknown): boolean {
  return filterValues(prop).some((item) => String(item) === String(value));
}

function toggleFilter(prop: string, value: unknown): void {
  const current = filterValues(prop);
  const checked = isFilterChecked(prop, value);
  setFilter(
    prop,
    checked
      ? current.filter((item) => String(item) !== String(value))
      : [...current, value],
  );
}

/* ---------------------------------------------------------------- 弹层 */

function isPopoverOpen(key: string): boolean {
  return openPopover.value === key;
}

function setPopoverOpen(key: string, value: boolean): void {
  if (value) {
    openPopover.value = key;
    return;
  }
  if (openPopover.value === key) openPopover.value = '';
}

function closePopovers(): void {
  openPopover.value = '';
}

/**
 * NPopover 的 Esc 关闭依赖 internalTrapFocus（默认关，且会抢焦点），
 * 这里自己监听 window 的 Escape，保证「点外部 / Esc 才关」。
 */
function handleGlobalKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && openPopover.value !== '') closePopovers();
}

onMounted(() => {
  globalThis.addEventListener('keydown', handleGlobalKeydown);
});

onBeforeUnmount(() => {
  globalThis.removeEventListener('keydown', handleGlobalKeydown);
});

/* ---------------------------------------------------------------- 表头 */

function renderFilterContent(column: ListColumn): VNodeChild {
  const options = column.options ?? [];
  return h('div', { class: 'w-52', 'data-slot': 'filter-panel' }, [
    h(
      'div',
      { class: 'text-muted-foreground px-2 pb-1 text-xs' },
      column.label,
    ),
    h(
      'div',
      { class: 'max-h-56 space-y-0.5 overflow-y-auto' },
      options.map((option) =>
        h(
          'div',
          {
            class:
              'hover:bg-muted flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs',
            onClick: () => toggleFilter(column.prop, option.value),
          },
          [
            h(NCheckbox, {
              checked: isFilterChecked(column.prop, option.value),
              size: 'small',
              'onUpdate:checked': () => toggleFilter(column.prop, option.value),
            }),
            h('span', option.label),
          ],
        ),
      ),
    ),
    // 底部用一条 border-top 与选项列表分开，和 shadcn 版一致。
    h('div', { class: 'border-border mt-2 border-t pt-2' }, [
      h(
        NButton,
        {
          block: true,
          quaternary: true,
          size: 'tiny',
          onClick: () => clearFilters(column.prop),
        },
        { default: () => $t('common.clearFilter') },
      ),
    ]),
  ]);
}

function renderFilterTrigger(column: ListColumn): VNodeChild {
  if (!column.filterable) return null;

  const key = `filter-${column.prop}`;
  const active = filterActive(column.prop);

  return h(
    NPopover,
    {
      placement: 'bottom-end',
      show: isPopoverOpen(key),
      // 手动挡：naive 的 th 整格绑了排序点击，筛选按钮必须自己 stopPropagation，
      // 否则点筛选会顺带把这一列排一次序（trigger='click' 时无法在按钮里拦住冒泡）。
      trigger: 'manual',
      'onUpdate:show': (value: boolean) => setPopoverOpen(key, value),
    },
    {
      default: () => renderFilterContent(column),
      trigger: () =>
        h(
          NButton,
          {
            'aria-label': $t('common.filter'),
            onClick: (event: MouseEvent) => {
              event.stopPropagation();
              setPopoverOpen(key, !isPopoverOpen(key));
            },
            quaternary: true,
            size: 'tiny',
            type: active ? 'primary' : 'default',
          },
          {
            icon: () =>
              h(QinIcon, {
                class: [
                  'size-3.5',
                  active ? 'text-primary-text' : 'text-muted-foreground',
                ],
                icon: 'lucide:filter',
              }),
          },
        ),
    },
  );
}

/**
 * 表头：左侧 label（截断占满剩余宽度）+ 右侧图标组（筛选在前、排序在最右）。
 * 两者都用 h() 拼，表头是列配置里的渲染函数；图标统一走 QinIcon / QinMorphIcon。
 */
function renderHeader(column: ListColumn): VNodeChild {
  const state = sortState(column.prop);
  const align = cellAlign(column);
  const showIcons = Boolean(column.filterable || column.sortable);

  return h(
    'div',
    {
      class: 'list-page-th flex w-full min-w-0 items-center gap-1',
      'data-sort-order': column.sortable ? state : undefined,
    },
    [
      h(
        'span',
        {
          class: [
            'list-page-th-label min-w-0 flex-1 truncate',
            align === 'right' ? 'text-right' : '',
            align === 'center' ? 'text-center' : '',
          ],
        },
        column.label,
      ),
      showIcons
        ? h('span', { class: 'inline-flex shrink-0 items-center gap-0.5' }, [
            renderFilterTrigger(column),
            column.sortable
              ? h(QinMorphIcon, {
                  class: [
                    'size-3.5',
                    state !== 'none'
                      ? 'text-primary-text'
                      : 'text-muted-foreground',
                  ],
                  icon: sortMorphIcon(state),
                })
              : null,
          ])
        : null,
    ],
  );
}

/**
 * naive 的列是渲染函数数组，动态列（列显隐、列顺序）只能在这里 computed 出来。
 * 勾选列放最前、序号列紧随其后，和 schema 声明的业务列顺序保持一致。
 */
const tableColumns = computed<DataTableColumns<Row>>(() => {
  const columns: DataTableColumns<Row> = [];

  if (props.selectable) {
    // checkbox 由 naive 自带，列宽固定后视觉更紧凑；居中由 td 的 text-align 完成。
    columns.push({ align: 'center', type: 'selection', width: 48 });
  }

  if (props.index) {
    columns.push({
      align: 'center',
      key: '__index',
      render: (_row, position) =>
        String((page.value - 1) * pageSize.value + position + 1),
      title: '#',
      width: 64,
    });
  }

  for (const column of visibleColumns.value) {
    const sortable = Boolean(column.sortable);
    columns.push({
      align: cellAlign(column),
      fixed: column.fixed,
      key: column.prop,
      minWidth: column.minWidth,
      render: (row, position) => renderCell(column, row, position),
      // 表头排序图标只用自绘的 QinMorphIcon 三态（和 shadcn 版同观感）：naive 自带的
      // sorter 图标在这里返回 null，DOM 里不留第二套 svg；整格点击仍由 sorter: true 提供。
      renderSorterIcon: sortable ? () => null : undefined,
      // sorter: true 时 naive 不做本地排序（getSortFunction 返回 false），只发事件；
      // sortOrder 受控，图标状态直接反映 schema 里的 sort。
      sortOrder: sortable ? sortOrderOf(column.prop) : undefined,
      sorter: sortable ? true : undefined,
      title: () => renderHeader(column),
      width: widthOf(column),
    });
  }

  return columns;
});

/** 受控勾选态：只回填当前页存在的键，翻页后旧页的键不会串到新页。 */
const checkedKeys = computed<DataTableRowKey[]>(() => {
  const picked = new Set(selectedKeys.value);
  return rows.value.reduce<DataTableRowKey[]>((keys, row, position) => {
    const key = rowKeyOf(row, position);
    if (picked.has(key)) keys.push(key);
    return keys;
  }, []);
});

/** naive 只回传勾选键，这里同步选中集合并抛出整行数据。 */
function handleCheckedRowKeys(keys: DataTableRowKey[]): void {
  selectedKeys.value = keys.map((key) => String(key));
  const picked = new Set(selectedKeys.value);
  emit(
    'selection-change',
    rows.value.filter((row, position) => picked.has(rowKeyOf(row, position))),
  );
}

/**
 * NDataTable 没有 row-click 事件，用 row-props 挂原生点击。
 * 勾选框、行内按钮/链接的点击不当作行点击，否则「点操作按钮」会连带触发行跳转。
 */
function rowPropsOf(row: Row, position: number): HTMLAttributes {
  return {
    onClick: (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('.n-checkbox, .n-button, a, button')) return;
      emit('row-click', row, position);
    },
    style: 'cursor: pointer',
  };
}

/* ---------------------------------------------------------------- 分页 */

function toolbarLabel(action: ListToolbarAction): string {
  if (action === 'refresh') return $t('common.refresh');
  if (action === 'search') return $t('common.search');
  if (action === 'density') return $t('common.density');
  if (action === 'fullscreen')
    return fullscreen.value
      ? $t('common.exitFullscreen')
      : $t('common.fullscreen');
  if (action === 'columns') return $t('common.columns');
  return $t('common.settings');
}

const showPaginationSizes = computed(() =>
  paginationItems.value.includes('sizes'),
);
const showPaginationTotal = computed(() =>
  paginationItems.value.includes('total'),
);
const showPaginationJumper = computed(() =>
  paginationItems.value.includes('jumper'),
);

/**
 * NPagination 内部只能排「每页条数 / 页码段 / 快速跳页」三段，而跳页输入框要换成
 * NInputNumber（naive 自带的 quick-jumper 是 NInput），所以它从 NPagination 里拿出来，
 * 由 items 的下标决定落在分页条哪一侧；total 同理（比页码段靠前放左边，否则放右边）。
 * prev / pager / next 属于同一段（naive 没给单独的开关），有任意一个就整段渲染。
 */
const paginationPagesIndex = computed(() =>
  paginationItems.value.findIndex((item) =>
    ['prev', 'pager', 'next'].includes(item),
  ),
);
const paginationSizesIndex = computed(() =>
  paginationItems.value.indexOf('sizes'),
);

/** 页码段与每页条数里最早出现的位置；两段都没有时是 +∞。 */
const paginationBlockStart = computed(() => {
  const indexes = [
    paginationPagesIndex.value,
    paginationSizesIndex.value,
  ].filter((index) => index >= 0);
  return indexes.length > 0 ? Math.min(...indexes) : Number.POSITIVE_INFINITY;
});

/**
 * 分页条是 flex 行：total / 跳页 / NPagination 三个部件用 flex order 按 items 下标排，
 * NPagination（页码段 + 每页条数）夹在它们之间。这样即使 total 在最后、跳页在中间也能对上。
 */
const paginationTotalOrder = computed(
  () => paginationItems.value.indexOf('total') * 2,
);
const paginationJumperOrder = computed(
  () => paginationItems.value.indexOf('jumper') * 2,
);
const paginationBlockOrder = computed(() => paginationBlockStart.value * 2 + 1);

/** 页码按钮个数：给 0 或很小的值会让窗口算法算歪，最小 5。 */
const paginationPageSlot = computed(() =>
  paginationItems.value.includes('pager') ? 7 : 5,
);

/** displayOrder 只排 NPagination 内部的两段：每页条数 / 页码段。 */
const paginationDisplayOrder = computed<Array<'pages' | 'size-picker'>>(() => {
  const groups: Array<{ key: 'pages' | 'size-picker'; index: number }> = [
    { index: paginationPagesIndex.value, key: 'pages' },
    { index: paginationSizesIndex.value, key: 'size-picker' },
  ];

  return groups
    .filter((group) => group.index >= 0)
    .toSorted((left, right) => left.index - right.index)
    .map((group) => group.key);
});

const paginationPageSizes = computed(() =>
  pageSizes.value.map((size) => ({
    label: $t('common.pageSizeOption', { size }),
    value: size,
  })),
);

const paginationJustify = computed(() => {
  if (paginationAlign.value === 'left') return 'justify-start';
  if (paginationAlign.value === 'right') return 'justify-end';
  return 'justify-center';
});

function totalPrefix(): string {
  return $t('common.totalRecords', { total: total.value });
}

function handleDensitySelect(value: ListDensity): void {
  setDensity(value);
  closePopovers();
}

function handlePageSizeChange(value: number): void {
  void changePageSize(Number(value));
}

/** 跳页输入过程中只记原值（允许清空），夹取放在提交时，避免边输边被改写。 */
function handleJumpInput(value: number | null): void {
  jumpPage.value = value;
}

/** 失焦 / 回车：夹回 [1, pageCount]，回填最终页码，真的变了才翻页。 */
function submitJump(): void {
  if (jumpPage.value === null) {
    jumpPage.value = page.value;
    return;
  }
  const next = Math.trunc(Number(jumpPage.value));
  if (!Number.isFinite(next)) {
    jumpPage.value = page.value;
    return;
  }
  const target = Math.min(Math.max(next, 1), Math.max(pageCount.value, 1));
  jumpPage.value = target;
  if (target !== page.value) void changePage(target);
}
</script>

<template>
  <div
    class="space-y-4"
    :class="[
      `list-page-density-${density}`,
      headerBackground ? 'list-page-header-bg' : 'list-page-flat-header',
      border ? 'list-page-bordered' : 'list-page-plain',
      fullscreen ? 'bg-background fixed inset-0 z-50 overflow-auto p-4' : '',
    ]"
    :data-fullscreen="fullscreen ? 'true' : 'false'"
    data-slot="list-page"
  >
    <!-- 检索区：4 列栅格（窄屏 1 列、中屏 2 列），field.span 控制跨列 -->
    <section
      v-if="searchVisible && visibleFields.length > 0"
      class="border-border bg-card rounded-xl border shadow-xs"
      data-slot="query-panel"
    >
      <form
        class="p-4"
        data-slot="query-panel-form"
        role="search"
        @submit.prevent="search"
      >
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <!-- 一行一个字段：label 固定 64px 右对齐，控件吃掉剩余宽度 -->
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
            <!-- min-h 与 naive 的 heightMedium（34px）对齐，开关行不会把行高压塌 -->
            <div class="flex min-h-[34px] min-w-0 flex-1 items-center">
              <slot
                :field="field"
                :name="`field-${field.prop}`"
                :set-value="(value: unknown) => setValue(field.prop, value)"
                :value="rawValue(field.prop)"
              >
                <NSwitch
                  v-if="field.type === 'switch'"
                  v-bind="field.attrs ?? {}"
                  :value="boolValue(field.prop)"
                  @update:value="
                    (next: unknown) => setValue(field.prop, Boolean(next))
                  "
                />
                <NSelect
                  v-else-if="
                    field.type === 'select' ||
                    field.type === 'radio' ||
                    field.type === 'checkbox'
                  "
                  v-bind="field.attrs ?? {}"
                  :id="inputId(field.prop)"
                  :multiple="isMultiple(field)"
                  :options="selectOptions(field.options)"
                  :placeholder="field.placeholder ?? $t('common.all')"
                  :value="selectValue(field)"
                  clearable
                  @update:value="
                    (next: unknown) => handleSelectChange(field, next)
                  "
                />
                <NDatePicker
                  v-else-if="
                    field.type === 'daterange' || field.type === 'datetimerange'
                  "
                  v-bind="field.attrs ?? {}"
                  :id="inputId(field.prop)"
                  :type="
                    field.type === 'daterange' ? 'daterange' : 'datetimerange'
                  "
                  :value="rangeTimestampValue(field.prop)"
                  clearable
                  @update:value="
                    (next: unknown) => handleRangeChange(field, next)
                  "
                />
                <NDatePicker
                  v-else-if="field.type === 'date' || field.type === 'datetime'"
                  v-bind="field.attrs ?? {}"
                  :id="inputId(field.prop)"
                  :placeholder="field.placeholder"
                  :type="field.type === 'date' ? 'date' : 'datetime'"
                  :value="dateValue(field.prop)"
                  clearable
                  @update:value="
                    (next: unknown) => handleDateChange(field, next)
                  "
                />
                <NInputNumber
                  v-else-if="field.type === 'number'"
                  v-bind="field.attrs ?? {}"
                  class="w-full"
                  :id="inputId(field.prop)"
                  :placeholder="field.placeholder"
                  :value="numberValue(field.prop)"
                  @update:value="
                    (next: unknown) => setValue(field.prop, next ?? '')
                  "
                />
                <NInput
                  v-else-if="field.type === 'textarea'"
                  v-bind="field.attrs ?? {}"
                  class="w-full"
                  :autosize="{ minRows: 1, maxRows: 4 }"
                  :id="inputId(field.prop)"
                  :placeholder="field.placeholder"
                  :value="textValue(field.prop)"
                  type="textarea"
                  @update:value="
                    (next: unknown) =>
                      setValue(field.prop, typeof next === 'string' ? next : '')
                  "
                />
                <!-- 其余类型（input / time / cascader / tree-select / custom）退回文本输入 -->
                <NInput
                  v-else
                  v-bind="field.attrs ?? {}"
                  class="w-full"
                  :id="inputId(field.prop)"
                  :placeholder="field.placeholder"
                  :value="textValue(field.prop)"
                  clearable
                  @update:value="
                    (next: unknown) =>
                      setValue(field.prop, typeof next === 'string' ? next : '')
                  "
                />
              </slot>
            </div>
          </div>

          <!-- 动作组：占最后一行右侧，顺序 重置 → 查询 → 展开/收起 -->
          <div
            class="flex flex-wrap items-center justify-end gap-2 sm:col-span-2 xl:col-span-1 xl:col-start-4"
            data-slot="query-panel-actions"
          >
            <NButton attr-type="button" size="medium" @click="reset">
              {{ resetLabel }}
            </NButton>
            <NButton
              attr-type="submit"
              :disabled="searching"
              size="medium"
              type="primary"
            >
              {{ searchLabel }}
            </NButton>
            <NButton
              v-if="canExpand"
              attr-type="button"
              quaternary
              size="medium"
              @click="toggleExpanded"
            >
              <template #icon>
                <QinMorphIcon
                  class="size-4"
                  :icon="expanded ? chevronUpIcon : chevronDownIcon"
                />
              </template>
              {{ expanded ? collapseLabel : expandLabel }}
            </NButton>
          </div>
        </div>
      </form>
    </section>

    <!-- 表格上方独立一行：左侧页面自定义按钮，右侧纯 icon 功能按钮 -->
    <div
      class="flex flex-wrap items-center justify-between gap-2"
      data-slot="toolbar"
    >
      <div class="flex flex-wrap items-center gap-2">
        <slot name="toolbar-left" />
      </div>
      <div class="flex items-center gap-1">
        <template v-for="action in toolbarActions" :key="action">
          <NButton
            v-if="action === 'refresh'"
            :aria-label="toolbarLabel(action)"
            :loading="loading"
            quaternary
            size="small"
            @click="refresh"
          >
            <template #icon><QinIcon icon="lucide:rotate-cw" /></template>
          </NButton>

          <NButton
            v-else-if="action === 'search'"
            :aria-label="toolbarLabel(action)"
            :aria-pressed="searchVisible"
            :data-active="searchVisible ? 'true' : 'false'"
            :type="searchVisible ? 'primary' : 'default'"
            quaternary
            size="small"
            @click="toggleSearchVisible"
          >
            <template #icon><QinIcon icon="lucide:search" /></template>
          </NButton>

          <NPopover
            v-else-if="action === 'density'"
            :placement="'bottom-end'"
            :show="isPopoverOpen('density')"
            trigger="click"
            @update:show="(value: boolean) => setPopoverOpen('density', value)"
          >
            <template #trigger>
              <NButton
                :aria-label="toolbarLabel(action)"
                quaternary
                size="small"
              >
                <template #icon
                  ><QinIcon icon="lucide:align-justify"
                /></template>
              </NButton>
            </template>
            <div class="w-36 space-y-0.5" data-slot="density-panel">
              <button
                v-for="option in densityOptions"
                :key="option.value"
                class="hover:bg-muted flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs"
                type="button"
                @click="handleDensitySelect(option.value)"
              >
                <span>{{ option.label }}</span>
                <QinIcon
                  v-if="density === option.value"
                  class="text-primary-text size-3.5"
                  icon="lucide:check"
                />
              </button>
            </div>
          </NPopover>

          <NButton
            v-else-if="action === 'fullscreen'"
            :aria-label="toolbarLabel(action)"
            quaternary
            size="small"
            @click="toggleFullscreen"
          >
            <template #icon>
              <QinMorphIcon
                class="size-4"
                :icon="fullscreen ? minimizeIcon : maximizeIcon"
              />
            </template>
          </NButton>

          <NPopover
            v-else-if="action === 'columns' && canConfigureColumns"
            :placement="'bottom-end'"
            :show="isPopoverOpen('columns')"
            trigger="click"
            @update:show="(value: boolean) => setPopoverOpen('columns', value)"
          >
            <template #trigger>
              <NButton
                :aria-label="toolbarLabel(action)"
                quaternary
                size="small"
              >
                <template #icon><QinIcon icon="lucide:columns-3" /></template>
              </NButton>
            </template>
            <div class="w-60" data-slot="column-settings">
              <div class="flex items-center justify-between gap-2 px-2 py-1">
                <span class="text-xs font-medium">{{
                  $t('common.columns')
                }}</span>
                <NButton quaternary size="tiny" @click="resetColumns">
                  {{ $t('common.resetColumns') }}
                </NButton>
              </div>
              <!--
                p-0.5：拖拽落点的 ring 画在条目盒外 1px，overflow 容器会把贴边的
                ring 左/右（以及上/下）裁掉；留 2px 内边距，四条边都露得出来。
              -->
              <div
                class="max-h-64 space-y-0.5 overflow-y-auto p-0.5"
                data-slot="column-settings-list"
              >
                <!--
                  固定列（操作列等）也列出来，但只读：锁图标代替把手、勾选框禁用、
                  不参与拖拽与上下移，位置永远在最后。
                -->
                <div
                  v-for="column in configurableColumns"
                  :key="column.prop"
                  v-bind="
                    isColumnPinned(column.prop) ? {} : dragHandlers(column.prop)
                  "
                  class="hover:bg-muted flex items-center gap-1 rounded px-2 py-1"
                  :class="[
                    dragging === column.prop ? 'opacity-40' : '',
                    over === column.prop && dragging !== column.prop
                      ? 'ring-ring/40 ring-1'
                      : '',
                  ]"
                  :data-column-pinned="isColumnPinned(column.prop)"
                >
                  <!--
                    拖拽把手 / 固定列锁图标：HTML5 拖放挂在整个列表项上，图标只做提示；
                    固定列不绑拖拽，用锁图标表示不可移动。
                  -->
                  <QinIcon
                    class="text-muted-foreground size-3.5 shrink-0"
                    :class="
                      isColumnPinned(column.prop) ? 'opacity-50' : 'cursor-grab'
                    "
                    :icon="
                      isColumnPinned(column.prop)
                        ? 'lucide:lock'
                        : 'lucide:grip-vertical'
                    "
                  />
                  <NCheckbox
                    :checked="isColumnVisible(column.prop)"
                    :disabled="isColumnPinned(column.prop)"
                    size="small"
                    @update:checked="() => toggleColumn(column.prop)"
                  />
                  <button
                    class="min-w-0 flex-1 truncate text-left text-xs"
                    :class="
                      isColumnPinned(column.prop)
                        ? 'text-muted-foreground cursor-default'
                        : ''
                    "
                    type="button"
                    @click="
                      isColumnPinned(column.prop)
                        ? undefined
                        : toggleColumn(column.prop)
                    "
                  >
                    {{ column.label }}
                  </button>
                  <template v-if="!isColumnPinned(column.prop)">
                    <NButton
                      :aria-label="$t('common.moveUp')"
                      :disabled="!canMoveColumn(column.prop, -1)"
                      quaternary
                      size="tiny"
                      @click="moveColumn(column.prop, -1)"
                    >
                      <template #icon
                        ><QinIcon icon="lucide:chevron-up"
                      /></template>
                    </NButton>
                    <NButton
                      :aria-label="$t('common.moveDown')"
                      :disabled="!canMoveColumn(column.prop, 1)"
                      quaternary
                      size="tiny"
                      @click="moveColumn(column.prop, 1)"
                    >
                      <template #icon
                        ><QinIcon icon="lucide:chevron-down"
                      /></template>
                    </NButton>
                  </template>
                </div>
              </div>
            </div>
          </NPopover>

          <NPopover
            v-else-if="action === 'settings'"
            :placement="'bottom-end'"
            :show="isPopoverOpen('settings')"
            trigger="click"
            @update:show="(value: boolean) => setPopoverOpen('settings', value)"
          >
            <template #trigger>
              <NButton
                :aria-label="toolbarLabel(action)"
                quaternary
                size="small"
              >
                <template #icon><QinIcon icon="lucide:settings-2" /></template>
              </NButton>
            </template>
            <div class="w-52 space-y-2 p-1" data-slot="table-settings">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span>{{ $t('common.zebra') }}</span>
                <NSwitch
                  :value="zebra"
                  size="small"
                  @update:value="toggleZebra"
                />
              </div>
              <div class="flex items-center justify-between gap-2 text-xs">
                <span>{{ $t('common.tableBorder') }}</span>
                <NSwitch
                  :value="border"
                  size="small"
                  @update:value="toggleBorder"
                />
              </div>
              <div class="flex items-center justify-between gap-2 text-xs">
                <span>{{ $t('common.headerBackground') }}</span>
                <NSwitch
                  :value="headerBackground"
                  size="small"
                  @update:value="toggleHeaderBackground"
                />
              </div>
            </div>
          </NPopover>
        </template>
      </div>
    </div>

    <!-- 错误态：保留上一次成功数据，顶部用 NAlert 提示并提供重试 -->
    <NAlert v-if="error" :bordered="false" type="error">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="min-w-0 break-words">{{ error }}</span>
        <NButton size="tiny" @click="refresh">{{ $t('common.retry') }}</NButton>
      </div>
    </NAlert>

    <!--
      表格 + 分页：naive 的表格没有外框，用边框容器包一层；分页条贴在同一条底边上。
      外圈这 1px 常驻（宽度不参与开关，切一次不会挤出 1px 抖动），开关只切颜色。
    -->
    <div
      :aria-label="$t('common.tableRegion')"
      class="overflow-hidden rounded-lg border"
      :class="border ? 'border-border' : 'border-transparent'"
      role="region"
    >
      <!--
        边框只画内部线：不用 bordered（它给 wrapper 加一圈外框，会和容器边框叠成 2px），
        外框交给外层容器。single-line 恒为 false —— naive 始终给 th/td 保留 1px 的
        right/bottom（末列 th--last / td--last-col、末行 td--last-row 它自己归零），
        「设置 → 边框」只切 border-color（关掉 = transparent），列宽行高全程不动。
      -->
      <NDataTable
        :bordered="false"
        :bottom-bordered="false"
        :checked-row-keys="checkedKeys"
        :columns="tableColumns"
        :data="rows"
        :loading="loading"
        :pagination="false"
        :row-key="rowKeyOf"
        :row-props="rowPropsOf"
        :single-line="false"
        :size="tableSize"
        :striped="zebra"
        @update:checked-row-keys="handleCheckedRowKeys"
        @update:sorter="handleSorterChange"
      >
        <template #empty>
          <slot name="empty">
            <NEmpty :description="$t('common.empty')" />
          </slot>
        </template>
      </NDataTable>

      <!--
        分页条：total / 跳页 / NPagination 三段用 flex order 按 items 下标排。
        跳页输入框必须是 NInputNumber（naive 自带的 quick-jumper 是 NInput），
        所以关掉 show-quick-jumper 自己渲染；顺序仍由 paginationItems 决定。
      -->
      <div
        class="list-page-pagination flex flex-wrap items-center gap-3 border-t p-3"
        :class="[
          border ? 'border-border' : 'border-transparent',
          paginationJustify,
        ]"
        data-slot="pagination"
      >
        <span
          v-if="showPaginationTotal"
          class="text-muted-foreground text-xs"
          :style="{ order: paginationTotalOrder }"
          data-slot="pagination-total"
        >
          {{ totalPrefix() }}
        </span>

        <NPagination
          :display-order="paginationDisplayOrder"
          :page="page"
          :page-count="pageCount"
          :page-size="pageSize"
          :page-sizes="paginationPageSizes"
          :page-slot="paginationPageSlot"
          :show-size-picker="showPaginationSizes"
          :size="'small'"
          :style="{ order: paginationBlockOrder }"
          @update:page="changePage"
          @update:page-size="handlePageSizeChange"
        />

        <div
          v-if="showPaginationJumper"
          class="text-foreground flex items-center gap-1 text-xs"
          :style="{ order: paginationJumperOrder }"
          data-slot="pagination-jumper"
        >
          {{ $t('common.jumpTo') }}
          <NInputNumber
            :input-props="{ 'aria-label': $t('common.jumpTo') }"
            :show-button="false"
            :value="jumpPage"
            class="jump-to-input w-14"
            size="small"
            @blur="submitJump"
            @keydown.enter.prevent="submitJump"
            @update:value="handleJumpInput"
          />
          {{ $t('common.page') }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/*
  行高：naive 的 size 只区分 small(8px) / medium(12px) / large(12px)，
  loose 与 default 拿到相同的 padding，所以这里再覆盖一档单元格上下内边距。
  只改上下，勾选列仍然靠 text-align: center 居中。
*/
.list-page-density-compact :deep(.n-data-table .n-data-table-td),
.list-page-density-compact :deep(.n-data-table .n-data-table-th) {
  padding-top: 4px !important;
  padding-bottom: 4px !important;
}

.list-page-density-loose :deep(.n-data-table .n-data-table-td),
.list-page-density-loose :deep(.n-data-table .n-data-table-th) {
  padding-top: 18px !important;
  padding-bottom: 18px !important;
}

/*
  排序图标：表头只用自绘的 QinMorphIcon 三态（列上的 renderSorterIcon 已返回 null），
  但 naive 仍会渲染一个空的 sorter 容器；把它隐藏掉，避免留下第二套图标占位。
  sortable th 默认给原生 sorter 预留了 36px 右内边距，这里收回到普通单元格的
  内边距，让最右的排序图标贴齐单元格内容右缘、和表体数据列对齐。
*/
:deep(.n-data-table .n-data-table-sorter) {
  display: none !important;
}

:deep(.n-data-table .n-data-table-th--sortable) {
  padding-right: var(--n-th-padding) !important;
}

/*
  表头背景（「设置 → 表头背景」）：真凶是 thead —— naive 在 .n-data-table-thead 上自己
  刷了一层 --n-merged-th-color(#fafafc)，所以只把 th 刷成透明时表头还是那片灰，开关看着
  完全没反应。这里先把 thead 底色按掉，让表头底色只由 th 决定；开启态用和 shadcn 版
  同一个表达式 bg-muted/40（--muted 40% 叠在表体白底上，深浅主题都跟着 token 走）。
*/
:deep(.n-data-table .n-data-table-thead) {
  background-color: transparent !important;
}

.list-page-header-bg :deep(.n-data-table .n-data-table-th) {
  background-color: color-mix(
    in oklab,
    var(--muted) 40%,
    transparent
  ) !important;
}

.list-page-flat-header :deep(.n-data-table .n-data-table-th) {
  background-color: transparent !important;
}

/*
  边框开关（「设置 → 边框」）：只切颜色、不切宽度 —— single-line 恒为 false，
  naive 的 th/td 常驻 1px right/bottom（末列/末行它自己归零），关掉时把 border-color
  刷成 transparent，所以切换前后每一格的 rect 完全一致，不会抖 1px。
*/
.list-page-plain :deep(.n-data-table .n-data-table-th),
.list-page-plain :deep(.n-data-table .n-data-table-td) {
  border-color: transparent !important;
}

/*
  首帧即终色：naive 在 th/td 上给 border-color 挂了 0.3s transition，切回开启时颜色要
  从上一帧的值插值过来。旧实现用 `border-bottom: 0` 简写把颜色重置成 currentColor
  （文字深色），插值过程就是"闪一下黑"；现在只切颜色，且把 border-color 从
  transition 列表里摘掉，第一帧就是最终灰，没有任何过渡帧。
*/
.list-page-bordered :deep(.n-data-table .n-data-table-th),
.list-page-bordered :deep(.n-data-table .n-data-table-td),
.list-page-plain :deep(.n-data-table .n-data-table-th),
.list-page-plain :deep(.n-data-table .n-data-table-td) {
  transition-property: background-color, color;
}

/*
  每页条数：NPagination 用主题变量 --n-select-width 控制内置 NSelect 的宽度（small 是
  unset → 跟着内容走），它的标签又是 ellipsis，「每页 100 条」这类长文案贴边就截断。
  这里把宽度钉成自适应 + 一个够放下最长文案的最小宽度，并且标签不换行。
*/
.list-page-pagination :deep(.n-select) {
  width: auto;
  min-width: 7.5rem;
}

.list-page-pagination :deep(.n-base-selection-label) {
  white-space: nowrap;
}

/*
  跳页输入框：数字居中（NInputNumber 内部是 text 输入，没有浏览器原生 number 箭头）；
  文字用主文字色——外层容器是 text-muted-foreground，不显式指定的话数字会继承成次要灰。
*/
.jump-to-input :deep(.n-input__input-el) {
  color: var(--foreground);
  text-align: center;
}

.jump-to-input :deep(input::-webkit-outer-spin-button),
.jump-to-input :deep(input::-webkit-inner-spin-button) {
  -webkit-appearance: none;
  margin: 0;
}
</style>

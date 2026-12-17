<!--
  列表页（ant-design-vue 适配层）

  契约与 `@/components/crud` 的 ListPage 完全一致：同一份 props / 插槽 / 事件，
  换组件库只换导入路径，页面里的 schema 不用改：

    import { ListPage } from '@/components/crud';

  逻辑全部来自 `@/components/core/data-view` 的 useListSchema（与 UI 无关）：
  查询条件清洗、分页夹回、检索区折叠、列显隐 / 顺序、行高、斑马线、边框、表头背景、
  全屏、排序与筛选条件都在那里；本文件只负责把 visibleFields / visibleColumns 渲染出来，
  不自己维护任何一份状态，否则迟早和逻辑层对不上。

  标题与描述属于页面自身的内容（页面自己写标题），本组件只渲染检索区、表格与分页。

  具名插槽：
  - toolbar-left：表格上方功能行左侧的自定义按钮（新增 / 批量删除 / 导入），默认空。
  - field-<prop>：自定义检索字段控件；参数 { field, value, setValue }。
  - cell-<prop>：自定义单元格；参数 { row, value, column, index }。
  - actions：操作列内容；参数 { row, index }，需配合 columns 里 type: 'actions'。
  - empty：空态内容。

  事件：
  - row-click(row, index)：antd 没有行点击事件，用 `:custom-row` 模拟。
  - selection-change(rows)：勾选列变化，行数据透传。

  换算到 ant-design-vue 的坑（都是这个文件里真实处理过的）：
  1. 行点击 vs 勾选列：customRow 挂在整行上，点勾选框的事件同样会冒泡到 tr，
     必须用 `target.closest('.ant-table-selection-column')` 跳过，否则点复选框会
     顺带触发行点击。勾选列本身交给 `:row-selection`，不要自己画 th / td。
  2. 表头排序：antd 的 `sorter` 会把 title 包进 `.ant-table-column-sorters` 并接管
     th 的点击，还会跟表头里的筛选按钮抢事件。这里改用 `#headerCell` 自绘表头，
     点击直接调逻辑层 toggleSort —— 排序状态只有逻辑层的 sort 一个数据源，等价于把
     antd 的 `:sortOrder` 完全受控；若改回 sorter，务必传 `:sorter` + 受控
     `:sortOrder` 并关掉 `:show-sorter-tooltip`，否则三态与图标都不受控。
  3. Popover 不会自己关：列设置 / 设置弹层用受控 open（`v-model:open`），内部点击不
     关闭；只有点外部（rc-trigger 的 outside 判定）或按 Esc（本文件自己监听 keydown）才关。
  4. 分页：a-pagination 内部顺序写死（total → prev → pager → next → options），没有
     单独关掉 prev / next 的开关，也无法把 sizes / jumper 从 options 里拆出来。所以
     total / sizes / jumper 用独立控件按 paginationItems 顺序排，prev + pager + next
     用一个 a-pagination，渲染在三者中第一个出现的位置；prev / pager / next 彼此的
     顺序仍由 antd 决定。
  5. 日期控件统一 `value-format="YYYY-MM-DD HH:mm:ss"`：v4 支持字符串绑定值，schema 里
     的日期就是字符串；空值必须是 undefined，不能是 ''。
  6. 两个汉字的按钮文案包一层 <span>，避免 antd 的 autoInsertSpace 插空格。
  7. 有 fixed 列时必须给 Table 传 `:scroll="{ x: 'max-content' }"`，否则固定列不生效。
  8. 斑马线 / 表头背景：antd 的底色画在 td / th 上，rowClassName 只到 tr，所以用
     scoped 的 :deep 覆写，选择器要比 antd 自带的 `.ant-table-tbody > tr > td` 高一级。
  9. 行高：antd Table 的 size 只有 small / middle / large，density 是业务语义，
     compact / default 分别映射成 small / middle；large 是 antd 的「默认档」，不会加
     `ant-table-large` 类名，所以宽松档由本文件挂 `crud-list-table--loose` 自己调 padding。
  10. 边框：不要用 Table 的 `bordered`（它把外框一起画出来，和外层卡片的 border 叠成
      两条线）。这里只画内部线：th / td 加 right + bottom，最后一列去 right、最后一行去
      bottom；勾选列由 row-selection 自动插到最前、序号列也在前面，所以一律用
      `:last-child` 判断，不写死列下标。另外要先清掉 antd 的默认边线 —— 非 bordered 模式
      下它用 td 的 border-top 画行分隔线、最后一行再补 border-bottom —— 否则
      「关闭边框」时仍留着线。
  11. 检索区 label 与控件同一行：label 固定 64px 右对齐、控件 flex-1 占剩余宽度；
      动作组 items-center 对齐，并把按钮高度锁成 2rem，与 antd 输入框（32px）等高。
  12. 每页条数不能写死宽度：a-select 的选中文本是省略号截断的，容器一窄就把「每页 100 条」
      截掉。这里给 .ant-select 自身 width:auto + min-width，让盒子跟着文案长。
  13. 列设置列表的拖拽高亮是 ring（画在 border-box 外面 1px），容器 overflow-y:auto 会把它
      左右裁掉。给滚动容器加 px-0.5（2px 内边距），四条高亮边才完整。
  14. 跳页用 a-input-number 并关掉 controls：原生 type=number 的上下箭头在 dark 主题下
      是系统色（hover 时一片灰），且浏览器会自行处理上下键与非法字符。受控值的类型是
      number | undefined（antd 的 ValueType 不含 null），失焦/回车后不回填空串，而是夹回合法页码。
-->
<script setup lang="ts">
import {
  Alert,
  Button,
  Checkbox,
  CheckboxGroup,
  DatePicker,
  Dropdown,
  Empty,
  Input,
  InputNumber,
  Menu,
  Pagination,
  Popover,
  Select,
  Switch,
  Table,
  Tag,
} from 'ant-design-vue';
import type { TableColumnsType } from 'ant-design-vue';
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from 'vue';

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
  ListTone,
  ListToolbarAction,
} from '@/components/core/data-view';
import { $t } from '@/locales';

defineOptions({ name: 'AntdListPage' });

type Row = Record<string, unknown>;

const props = withDefaults(
  defineProps<{
    /** 检索字段 schema。 */
    fields?: ListSearchField[];
    /** 表格列 schema。 */
    columns: ListColumn[];
    /** 取数适配器；排序、筛选条件由逻辑层追加到 params。 */
    fetch: (
      params: Record<string, unknown> & {
        page: number;
        pageSize: number;
        sort?: { prop: string; order: 'asc' | 'desc' } | null;
        filters?: Record<string, unknown[]>;
      },
    ) => Promise<{ list: object[]; total: number }>;
    /** 查询条件默认值。 */
    queryDefaults?: Record<string, unknown>;
    pageSize?: number;
    immediate?: boolean;
    collapsedCount?: number;
    storageKey?: string;
    rowKey?: string;
    selectable?: boolean;
    index?: boolean;
    /** 表格上方功能行右侧的按钮与顺序；默认全部展示。 */
    toolbar?: ListToolbarAction[];
    /** 表格外观初始值。 */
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
    /** 查询按钮文案，默认取语言包。 */
    searchText?: string;
    resetText?: string;
    expandText?: string;
    collapseText?: string;
  }>(),
  {
    collapsedCount: 3,
    expandText: '',
    collapseText: '',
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

// 检索区折叠、列显隐持久化、排序筛选、行高 / 斑马线 / 全屏全部由逻辑层负责，这里只解构使用。
const {
  query,
  rows,
  total,
  loading,
  searching,
  error,
  page,
  pageSize,
  pageCount,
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

/** 序号列的 key；它不是 schema 里的列，bodyCell 里单独分支渲染。 */
const INDEX_COLUMN_KEY = '__index__';
/** schema 找不到对应列时的空壳，避免模板里到处写非空断言。 */
const EMPTY_COLUMN: ListColumn = { label: '', prop: '' };
/** ListTone → antd Tag 预设语义色；muted 用 default 弱化。 */
const TONE_COLORS: Record<ListTone, string> = {
  danger: 'error',
  info: 'processing',
  muted: 'default',
  success: 'success',
  warning: 'warning',
};

const selectedRowKeys = ref<(string | number)[]>([]);
/**
 * 跳页输入框的受控值：a-input-number 的 value 是 string | number | undefined
 * （类型里没有 null），不能用 Input 的字符串，也不要用 null 表示空。
 */
const jumpPage = ref<number | undefined>(page.value);

watch(page, (next) => {
  jumpPage.value = next;
});
const columnsOpen = ref(false);
const settingsOpen = ref(false);
/** 每列的筛选弹层开关；受控是为了「内部点击不关闭」，antd 默认点选项也会关。 */
const filterOpen = reactive<Record<string, boolean>>({});

/**
 * 列设置拖拽排序：手势与视觉反馈由 useColumnDrag 提供，真正的顺序调整交给逻辑层的
 * moveColumnTo（改的是 columnOrder）。configurableColumns 与 visibleColumns 都从
 * columnOrder 派生，所以弹层列表与表头会一起变，本文件不另存一份顺序。
 */
const {
  dragging,
  handlers: dragHandlers,
  over,
} = useColumnDrag({ moveTo: moveColumnTo });

const searchLabel = computed(() => props.searchText || $t('common.search'));
const resetLabel = computed(() => props.resetText || $t('common.reset'));
const expandLabel = computed(() => props.expandText || $t('common.expand'));
const collapseLabel = computed(
  () => props.collapseText || $t('common.collapse'),
);

/** density 是业务语义，映射到 antd 的 size；default 用 middle 保持旧版观感。 */
const tableSize = computed<'large' | 'middle' | 'small'>(() => {
  if (density.value === 'compact') return 'small';
  if (density.value === 'loose') return 'large';
  return 'middle';
});

const densityOptions = computed<{ label: string; value: ListDensity }[]>(() => [
  { label: $t('common.densityCompact'), value: 'compact' },
  { label: $t('common.densityDefault'), value: 'default' },
  { label: $t('common.densityLoose'), value: 'loose' },
]);

/**
 * 行高菜单：ant-design-vue 4.2.6 的 Dropdown 虽然声明了 `menu` prop，但内部只渲染
 * `overlay` / `#overlay` 插槽（dropdown.js 的 renderOverlay 根本不读 props.menu），
 * 直接传 `:menu` 会得到一个空弹层，所以这里老老实实放一个 Menu 进 overlay 插槽。
 */
const densityMenuItems = computed(() =>
  densityOptions.value.map((option) => ({
    key: option.value,
    label: option.label,
  })),
);

function handleDensityClick(info: { key: string | number }): void {
  setDensity(String(info.key) as ListDensity);
}

const paginationJustify = computed(() => {
  if (paginationAlign.value === 'left') return 'justify-start';
  if (paginationAlign.value === 'right') return 'justify-end';
  return 'justify-center';
});

/**
 * prev / pager / next 必须交给同一个 a-pagination（内部顺序不可拆），
 * 所以只在三者中第一个出现的位置渲染它，其余位置跳过。
 */
const paginationGroupIndex = computed(() =>
  paginationItems.value.findIndex(
    (item) => item === 'prev' || item === 'pager' || item === 'next',
  ),
);

/** Select 只接受字符串值，文案走语言包（`每页 {size} 条`）。 */
const pageSizeOptions = computed(() =>
  pageSizes.value.map((size) => ({
    label: $t('common.pageSizeOption', { size }),
    value: String(size),
  })),
);

/** schema 列 → antd 列配置；序号列排在最前，勾选列由 row-selection 自动插到前面。 */
const tableColumns = computed<TableColumnsType>(() => {
  const result: TableColumnsType = [];

  if (props.index) {
    result.push({
      align: 'center',
      key: INDEX_COLUMN_KEY,
      title: '#',
      width: 64,
    });
  }

  for (const column of visibleColumns.value) {
    result.push({
      align: column.align,
      dataIndex: column.prop,
      // 操作列里是按钮，省略号会把按钮截断，只给文本列开启。
      ellipsis: column.type !== 'actions',
      fixed: column.fixed,
      key: column.prop,
      title: column.label,
      width: columnWidth(column),
    });
  }

  return result;
});

/** 有固定列时 antd 要求配合横向滚动，否则固定列不生效。 */
const scrollConfig = computed(() =>
  props.columns.some((column) => Boolean(column.fixed))
    ? { x: 'max-content' }
    : undefined,
);

const rowSelection = computed(() =>
  props.selectable
    ? {
        onChange: handleSelectionChange,
        selectedRowKeys: selectedRowKeys.value,
      }
    : undefined,
);

/** 列设置 / 筛选弹层的 Esc 关闭：antd 的 Popover 不认识 Esc，只能自己在 window 上监听。 */
function handleGlobalKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  columnsOpen.value = false;
  settingsOpen.value = false;
  for (const prop of Object.keys(filterOpen)) {
    filterOpen[prop] = false;
  }
}

onMounted(() => {
  globalThis.addEventListener('keydown', handleGlobalKeydown);
});

onBeforeUnmount(() => {
  globalThis.removeEventListener('keydown', handleGlobalKeydown);
});

function columnWidth(column: ListColumn): number | string | undefined {
  if (column.width !== undefined) return column.width;
  if (column.minWidth !== undefined) return column.minWidth;
  return column.fixed ? 120 : undefined;
}

/** headerCell / bodyCell 只拿到 antd 的 column，用 key（= prop）反查 schema 列。 */
function schemaOf(key: unknown): ListColumn {
  const prop = String(key ?? '');
  return (
    visibleColumns.value.find((column) => column.prop === prop) ?? EMPTY_COLUMN
  );
}

function optionOf(
  options: ListOption[] | undefined,
  value: unknown,
): ListOption | undefined {
  return options?.find((option) => String(option.value) === String(value));
}

function cellText(key: unknown, row: Row): string {
  const column = schemaOf(key);
  const value = row[column.prop];
  if (column.formatter) return column.formatter(row, value);
  const option = optionOf(column.options, value);
  if (option) return option.label;
  if (value === null || value === undefined) return '';
  return String(value);
}

function tagColor(key: unknown, row: Row): string {
  const column = schemaOf(key);
  const tone = optionOf(column.options, row[column.prop])?.tone ?? 'muted';
  return TONE_COLORS[tone];
}

function isTagColumn(key: unknown): boolean {
  const type = schemaOf(key).type;
  return type === 'status' || type === 'tag';
}

function isActionColumn(key: unknown): boolean {
  return schemaOf(key).type === 'actions';
}

/** 表头 label 对齐跟列对齐一致：右对齐列的数字表头也靠右。 */
function cellAlign(column: ListColumn): string {
  if (column.align === 'center') return 'text-center';
  if (column.align === 'right') return 'text-right';
  return 'text-left';
}

/** 排序图标三态：未排序 / 升序 / 降序，状态只从逻辑层的 sort 派生。 */
function sortState(prop: string): SortMorphState {
  const current = sort.value;
  if (!current || current.prop !== prop) return 'none';
  return current.order === 'asc' ? 'asc' : 'desc';
}

function ariaSort(prop: string): 'ascending' | 'descending' | 'none' {
  const state = sortState(prop);
  if (state === 'asc') return 'ascending';
  if (state === 'desc') return 'descending';
  return 'none';
}

function sortActive(key: unknown): boolean {
  return sort.value?.prop === schemaOf(key).prop;
}

/** 点表头：可排序列循环 asc → desc → 取消；筛选按钮自己 stop 掉冒泡。 */
function handleHeaderClick(key: unknown): void {
  const column = schemaOf(key);
  if (!column.sortable) return;
  toggleSort(column.prop);
}

function filterValue(prop: string): string[] {
  return (filters.value[prop] ?? []).map((item) => String(item));
}

function filterOptions(column: ListColumn): { label: string; value: string }[] {
  return (column.options ?? []).map((option) => ({
    label: option.label,
    value: String(option.value),
  }));
}

function filterActive(prop: string): boolean {
  return (filters.value[prop]?.length ?? 0) > 0;
}

/** 筛选值统一成字符串提交；清空时逻辑层会删掉这个键。 */
function handleFilterChange(prop: string, values: unknown[]): void {
  setFilter(prop, values);
}

/** 行点击统一走 custom-row；勾选列自己有交互，点它不应再触发行点击。 */
function customRow(record: Row, position?: number) {
  return {
    onClick: (event: MouseEvent) => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('.ant-table-selection-column')
      ) {
        return;
      }
      emit('row-click', record, position ?? 0);
    },
  };
}

function handleSelectionChange(
  keys: (string | number)[],
  selected: Row[],
): void {
  selectedRowKeys.value = keys;
  emit('selection-change', selected);
}

/**
 * 页码跳转：夹到 [1, pageCount]，无变化时不重复请求。
 *
 * 提交后把输入框设成最终页码而不是清空：清空会让「失焦后不回填」看起来像没提交成功，
 * 也丢掉了当前页信息。非法输入（空 / 非数字）一律回填当前页。
 */
function submitJump(): void {
  const parsed = Number(jumpPage.value);
  if (!Number.isFinite(parsed) || pageCount.value <= 0) {
    jumpPage.value = page.value;
    return;
  }
  const next = Math.min(pageCount.value, Math.max(1, Math.trunc(parsed)));
  jumpPage.value = next;
  if (next === page.value) return;
  void changePage(next);
}

/** a-input-number 的受控值：清空时是 undefined，其余情况统一成数字再提交。 */
function handleJumpInput(value: number | string | null): void {
  if (value === null || value === '') {
    jumpPage.value = undefined;
    return;
  }
  const numeric = Number(value);
  jumpPage.value = Number.isFinite(numeric) ? numeric : undefined;
}

function handlePageSizeChange(value: unknown): void {
  const next = Number(value);
  if (!Number.isFinite(next) || next <= 0 || next === pageSize.value) return;
  void changePageSize(next);
}

/** pager 只负责翻页（条数由独立的 sizes 控件处理），不用再按条数分流。 */
function handlePageChange(nextPage: number): void {
  void changePage(nextPage);
}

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

/** InputNumber 只接受数字，空串 / 非法值一律当成未填写。 */
function numberValue(prop: string): number | undefined {
  const value = rawValue(prop);
  if (value === '' || value === null || value === undefined) return undefined;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

/** DatePicker 绑定字符串（value-format），空值必须是 undefined 而不是 ''。 */
function dateValue(prop: string): string | undefined {
  const value = rawValue(prop);
  if (value === '' || value === null || value === undefined) return undefined;
  return String(value);
}

/** RangePicker 同理：没选时返回 undefined，否则回显 [开始, 结束]（antd 要的是二元组）。 */
function rangeValue(prop: string): [string, string] | undefined {
  const value = rawValue(prop);
  if (!Array.isArray(value) || value.length === 0) return undefined;
  return [String(value[0] ?? ''), String(value[1] ?? '')];
}

/**
 * RangePicker 的 placeholder 必须是二元组；schema 只配了一个文案时两端都用它，
 * 没配就交给 antd 的 ConfigProvider 本地化默认值（不要塞空串，否则不显示占位）。
 */
function rangePlaceholder(
  field: ListSearchField,
): [string, string] | undefined {
  return field.placeholder ? [field.placeholder, field.placeholder] : undefined;
}

/** Select 用字符串值承载选项；空值用 undefined 才能显示 placeholder / 清空图标。 */
function selectValue(prop: string): string | undefined {
  const value = rawValue(prop);
  if (value === '' || value === null || value === undefined) return undefined;
  return String(value);
}

/** 选项值统一转字符串，回写时再按 options 还原原始类型（数字状态码、布尔值等）。 */
function selectOptions(
  field: ListSearchField,
): { disabled: boolean; label: string; value: string }[] {
  return (field.options ?? []).map((option) => ({
    disabled: Boolean(option.disabled),
    label: option.label,
    value: String(option.value),
  }));
}

function setValue(prop: string, value: unknown): void {
  query[prop] = value;
}

function handleSelectChange(field: ListSearchField, value: unknown): void {
  if (value === '' || value === null || value === undefined) {
    setValue(field.prop, '');
    return;
  }
  const next = String(value);
  const matched = field.options?.find(
    (option) => String(option.value) === next,
  );
  setValue(field.prop, matched ? matched.value : next);
}

function handleDateChange(prop: string, value: unknown): void {
  setValue(prop, typeof value === 'string' ? value : '');
}

function handleRangeChange(prop: string, value: unknown): void {
  setValue(prop, Array.isArray(value) ? value.map((item) => String(item)) : []);
}

/** 字段 span → 栅格类；栅格固定 4 列，窄屏单列 / 中屏 2 列。 */
function fieldClass(field: ListSearchField): string {
  const span = Math.min(4, Math.max(1, field.span ?? 1));
  if (span === 4) return 'sm:col-span-2 xl:col-span-4';
  if (span === 3) return 'sm:col-span-2 xl:col-span-3';
  if (span === 2) return 'sm:col-span-2';
  return '';
}

/** 右侧功能按钮的无障碍名称（纯图标按钮必须可被读屏与测试定位）。 */
function toolbarLabel(action: ListToolbarAction): string {
  const labels: Record<ListToolbarAction, string> = {
    refresh: $t('common.refresh'),
    search: $t('common.search'),
    density: $t('common.density'),
    fullscreen: fullscreen.value
      ? $t('common.exitFullscreen')
      : $t('common.fullscreen'),
    columns: $t('common.columns'),
    settings: $t('common.settings'),
  };
  return labels[action];
}

/** 斑马线只染偶数行（index 从 0 开始，1 是第二行）。 */
function rowClassName(_record: Row, index?: number): string {
  return zebra.value && (index ?? 0) % 2 === 1 ? 'crud-row--zebra' : '';
}
</script>

<template>
  <div
    class="space-y-4"
    :class="fullscreen ? 'bg-card fixed inset-0 z-50 overflow-auto p-4' : ''"
    data-slot="list-page"
  >
    <!-- 检索区：4 列栅格；动作组固定放在最后一行右侧（重置 → 查询 → 展开 / 收起） -->
    <div
      v-if="searchVisible && visibleFields.length > 0"
      class="border-border bg-card rounded-lg border p-3"
      data-slot="query-panel"
    >
      <form role="search" @submit.prevent="search">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div
            v-for="field in visibleFields"
            :key="field.prop"
            class="flex min-w-0 items-center gap-2"
            :class="fieldClass(field)"
            :data-field="field.prop"
          >
            <!-- 标签在输入框前面、同一行垂直居中：固定 64px 右对齐，控件占满剩余宽度 -->
            <label
              class="text-muted-foreground w-16 shrink-0 text-right text-xs"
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
                <Switch
                  v-if="field.type === 'switch'"
                  :checked="boolValue(field.prop)"
                  @change="
                    (checked: boolean | number | string) =>
                      setValue(field.prop, Boolean(checked))
                  "
                />

                <Input.TextArea
                  v-else-if="field.type === 'textarea'"
                  :placeholder="field.placeholder"
                  :rows="2"
                  :value="textValue(field.prop)"
                  @update:value="(value: string) => setValue(field.prop, value)"
                />

                <InputNumber
                  v-else-if="field.type === 'number'"
                  :placeholder="field.placeholder"
                  :value="numberValue(field.prop)"
                  class="w-full"
                  @update:value="
                    (value: number | string | null) =>
                      setValue(field.prop, value ?? '')
                  "
                />

                <Select
                  v-else-if="field.type === 'select'"
                  :options="selectOptions(field)"
                  :placeholder="field.placeholder ?? $t('common.all')"
                  :value="selectValue(field.prop)"
                  allow-clear
                  class="w-full"
                  @update:value="
                    (value: unknown) => handleSelectChange(field, value)
                  "
                />

                <DatePicker.RangePicker
                  v-else-if="field.type === 'daterange'"
                  :placeholder="rangePlaceholder(field)"
                  :show-time="false"
                  :value="rangeValue(field.prop)"
                  class="w-full"
                  format="YYYY-MM-DD"
                  value-format="YYYY-MM-DD HH:mm:ss"
                  @update:value="
                    (value: unknown) => handleRangeChange(field.prop, value)
                  "
                />

                <DatePicker.RangePicker
                  v-else-if="field.type === 'datetimerange'"
                  :show-time="true"
                  :value="rangeValue(field.prop)"
                  class="w-full"
                  format="YYYY-MM-DD HH:mm:ss"
                  value-format="YYYY-MM-DD HH:mm:ss"
                  @update:value="
                    (value: unknown) => handleRangeChange(field.prop, value)
                  "
                />

                <DatePicker
                  v-else-if="
                    field.type === 'date' ||
                    field.type === 'datetime' ||
                    field.type === 'time'
                  "
                  :placeholder="field.placeholder"
                  :show-time="field.type === 'datetime'"
                  :value="dateValue(field.prop)"
                  class="w-full"
                  :format="
                    field.type === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm:ss'
                  "
                  value-format="YYYY-MM-DD HH:mm:ss"
                  @update:value="
                    (value: unknown) => handleDateChange(field.prop, value)
                  "
                />

                <Input
                  v-else
                  :placeholder="field.placeholder"
                  :value="textValue(field.prop)"
                  allow-clear
                  @update:value="(value: string) => setValue(field.prop, value)"
                />
              </slot>
            </div>
          </div>

          <!-- 动作组：顺序固定「重置 → 查询 → 展开 / 收起」，查询按钮不带 icon -->
          <div
            class="crud-query-actions flex flex-wrap items-center justify-end gap-2 sm:col-span-2 xl:col-span-1 xl:col-start-4"
            data-slot="query-panel-actions"
          >
            <Button @click="reset">
              <span>{{ resetLabel }}</span>
            </Button>
            <Button :loading="searching" html-type="submit" type="primary">
              <span>{{ searchLabel }}</span>
            </Button>
            <Button v-if="canExpand" @click="toggleExpanded">
              <QinMorphIcon
                class="size-4"
                :icon="expanded ? chevronUpIcon : chevronDownIcon"
              />
              <span>{{ expanded ? collapseLabel : expandLabel }}</span>
            </Button>
          </div>
        </div>
      </form>
    </div>

    <!-- 功能行：左侧是页面自定义按钮，右侧是「只有图标」的内置按钮 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <slot name="toolbar-left" />
      </div>

      <div class="flex items-center gap-1" data-slot="toolbar-icons">
        <template v-for="action in toolbarActions" :key="action">
          <Button
            v-if="action === 'refresh'"
            :aria-label="toolbarLabel('refresh')"
            :loading="loading"
            class="crud-icon-btn"
            type="text"
            @click="refresh"
          >
            <QinIcon class="size-4" icon="lucide:rotate-cw" />
          </Button>

          <Button
            v-else-if="action === 'search'"
            :aria-label="toolbarLabel('search')"
            :aria-pressed="searchVisible"
            :class="[
              'crud-icon-btn',
              searchVisible ? 'text-primary-text' : 'text-muted-foreground',
            ]"
            type="text"
            @click="toggleSearchVisible"
          >
            <QinIcon class="size-4" icon="lucide:search" />
          </Button>

          <Dropdown
            v-else-if="action === 'density'"
            :trigger="['click']"
            placement="bottomRight"
          >
            <template #overlay>
              <Menu
                :items="densityMenuItems"
                :selected-keys="[density]"
                @click="handleDensityClick"
              />
            </template>
            <Button
              :aria-label="toolbarLabel('density')"
              class="crud-icon-btn"
              type="text"
            >
              <QinIcon class="size-4" icon="lucide:align-justify" />
            </Button>
          </Dropdown>

          <Button
            v-else-if="action === 'fullscreen'"
            :aria-label="toolbarLabel('fullscreen')"
            :aria-pressed="fullscreen"
            class="crud-icon-btn"
            type="text"
            @click="toggleFullscreen"
          >
            <QinMorphIcon
              class="size-4"
              :icon="fullscreen ? minimizeIcon : maximizeIcon"
            />
          </Button>

          <Popover
            v-else-if="action === 'columns' && canConfigureColumns"
            v-model:open="columnsOpen"
            placement="bottomRight"
            trigger="click"
          >
            <template #content>
              <!-- 内部点击不关闭：受控 open 下 rc-trigger 只认外部点击 / Esc -->
              <div class="w-56" data-slot="column-settings">
                <div class="flex items-center justify-between pb-2">
                  <span class="text-xs font-medium">
                    {{ $t('common.columns') }}
                  </span>
                  <Button size="small" type="link" @click="resetColumns">
                    <span>{{ $t('common.resetColumns') }}</span>
                  </Button>
                </div>

                <!-- px-0.5 给拖拽 ring 留出左右各 2px：overflow-y:auto 会把画在 border-box 外的 1px 高亮裁掉 -->
                <div
                  class="flex max-h-64 flex-col gap-0.5 overflow-y-auto px-0.5"
                  data-slot="column-settings-list"
                >
                  <div
                    v-for="column in configurableColumns"
                    :key="column.prop"
                    v-bind="
                      isColumnPinned(column.prop)
                        ? {}
                        : dragHandlers(column.prop)
                    "
                    class="hover:bg-muted flex items-center gap-1 rounded px-1 py-0.5"
                    :class="[
                      dragging === column.prop ? 'opacity-40' : '',
                      over === column.prop && dragging !== column.prop
                        ? 'ring-primary/40 ring-1'
                        : '',
                    ]"
                    :data-column-pinned="isColumnPinned(column.prop)"
                    :data-column-setting="column.prop"
                  >
                    <!--
                      固定列（操作列等）只读：锁图标替代拖拽把手、不绑拖拽监听、
                      勾选框禁用且保持勾选、不显示上移 / 下移；位置由逻辑层固定在最后。
                      可移动列保持原样：把手 + 勾选框 + 上下移按钮。
                    -->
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
                      :checked="isColumnVisible(column.prop)"
                      :disabled="isColumnPinned(column.prop)"
                      @change="toggleColumn(column.prop)"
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
                        class="crud-icon-btn"
                        size="small"
                        type="text"
                        @click="moveColumn(column.prop, -1)"
                      >
                        <QinIcon class="size-3.5" icon="lucide:chevron-up" />
                      </Button>
                      <Button
                        :aria-label="$t('common.moveDown')"
                        :disabled="!canMoveColumn(column.prop, 1)"
                        class="crud-icon-btn"
                        size="small"
                        type="text"
                        @click="moveColumn(column.prop, 1)"
                      >
                        <QinIcon class="size-3.5" icon="lucide:chevron-down" />
                      </Button>
                    </template>
                  </div>
                </div>
              </div>
            </template>

            <Button
              :aria-label="toolbarLabel('columns')"
              class="crud-icon-btn"
              type="text"
            >
              <QinIcon class="size-4" icon="lucide:columns-3" />
            </Button>
          </Popover>

          <Popover
            v-else-if="action === 'settings'"
            v-model:open="settingsOpen"
            placement="bottomRight"
            trigger="click"
          >
            <template #content>
              <div class="w-56 space-y-2.5" data-slot="table-settings">
                <label
                  class="flex items-center justify-between gap-3 text-sm"
                  data-setting="zebra"
                >
                  <span>{{ $t('common.zebra') }}</span>
                  <Switch :checked="zebra" size="small" @change="toggleZebra" />
                </label>
                <label
                  class="flex items-center justify-between gap-3 text-sm"
                  data-setting="border"
                >
                  <span>{{ $t('common.tableBorder') }}</span>
                  <Switch
                    :checked="border"
                    size="small"
                    @change="toggleBorder"
                  />
                </label>
                <label
                  class="flex items-center justify-between gap-3 text-sm"
                  data-setting="header"
                >
                  <span>{{ $t('common.headerBackground') }}</span>
                  <Switch
                    :checked="headerBackground"
                    size="small"
                    @change="toggleHeaderBackground"
                  />
                </label>
              </div>
            </template>

            <Button
              :aria-label="toolbarLabel('settings')"
              class="crud-icon-btn"
              type="text"
            >
              <QinIcon class="size-4" icon="lucide:settings-2" />
            </Button>
          </Popover>
        </template>
      </div>
    </div>

    <Alert v-if="error" :message="error" show-icon type="error" />

    <div
      class="crud-list-table border-border bg-card overflow-hidden rounded-lg border"
      :class="{
        'crud-list-table--border': border,
        'crud-list-table--loose': density === 'loose',
        'crud-list-table--plain-header': !headerBackground,
      }"
    >
      <Table
        :columns="tableColumns"
        :custom-row="customRow"
        :data-source="rows"
        :loading="loading"
        :pagination="false"
        :row-class-name="rowClassName"
        :row-key="rowKey"
        :row-selection="rowSelection"
        :scroll="scrollConfig"
        :size="tableSize"
        data-slot="list-table"
      >
        <!-- 自绘表头：排序与筛选入口都在这里，逻辑层的 sort / filters 是唯一状态源 -->
        <template #headerCell="{ column }">
          <span v-if="column.key === INDEX_COLUMN_KEY">#</span>
          <div
            v-else
            class="flex w-full items-center gap-1"
            :class="[
              schemaOf(column.key).sortable ? 'cursor-pointer select-none' : '',
            ]"
            :aria-sort="
              schemaOf(column.key).sortable
                ? ariaSort(schemaOf(column.key).prop)
                : undefined
            "
            :data-column-header="String(column.key ?? '')"
            :tabindex="schemaOf(column.key).sortable ? 0 : undefined"
            @click="handleHeaderClick(column.key)"
            @keydown.enter.prevent="handleHeaderClick(column.key)"
            @keydown.space.prevent="handleHeaderClick(column.key)"
          >
            <span
              class="min-w-0 flex-1 truncate"
              :class="cellAlign(schemaOf(column.key))"
              >{{ schemaOf(column.key).label }}</span
            >

            <span
              v-if="
                schemaOf(column.key).filterable || schemaOf(column.key).sortable
              "
              class="inline-flex shrink-0 items-center gap-0.5"
            >
              <!-- 筛选按钮必须 @click.stop：否则会被表头排序的点击一起接走 -->
              <Popover
                v-if="schemaOf(column.key).filterable"
                :open="Boolean(filterOpen[schemaOf(column.key).prop])"
                placement="bottomLeft"
                trigger="click"
                @update:open="
                  (next: boolean) =>
                    (filterOpen[schemaOf(column.key).prop] = next)
                "
              >
                <template #content>
                  <div class="w-44" data-slot="filter-panel">
                    <CheckboxGroup
                      :options="filterOptions(schemaOf(column.key))"
                      :value="filterValue(schemaOf(column.key).prop)"
                      class="flex flex-col gap-1"
                      @update:value="
                        (values: unknown[]) =>
                          handleFilterChange(schemaOf(column.key).prop, values)
                      "
                    />
                    <div class="border-border mt-2 border-t pt-2">
                      <Button
                        block
                        size="small"
                        type="text"
                        @click="clearFilters(schemaOf(column.key).prop)"
                      >
                        <span>{{ $t('common.clearFilter') }}</span>
                      </Button>
                    </div>
                  </div>
                </template>

                <button
                  :aria-label="$t('common.filter')"
                  class="inline-flex cursor-pointer items-center border-0 bg-transparent p-0"
                  :class="
                    filterActive(schemaOf(column.key).prop)
                      ? 'text-primary-text'
                      : 'text-muted-foreground'
                  "
                  type="button"
                  @click.stop
                  @keydown.stop
                >
                  <QinIcon class="size-3.5" icon="lucide:filter" />
                </button>
              </Popover>

              <!-- 排序图标在筛选按钮之后，始终是单元格最右元素 -->
              <QinMorphIcon
                v-if="schemaOf(column.key).sortable"
                class="size-3.5"
                :class="
                  sortActive(column.key)
                    ? 'text-primary-text'
                    : 'text-muted-foreground'
                "
                :icon="sortMorphIcon(sortState(schemaOf(column.key).prop))"
              />
            </span>
          </div>
        </template>

        <template #bodyCell="{ column, index: rowIndex, record, text }">
          <span v-if="column.key === INDEX_COLUMN_KEY">
            {{ (page - 1) * pageSize + rowIndex + 1 }}
          </span>

          <slot
            v-else-if="isActionColumn(column.key)"
            name="actions"
            :index="rowIndex"
            :row="record"
          />

          <slot
            v-else
            :name="`cell-${String(column.key ?? '')}`"
            :column="schemaOf(column.key)"
            :index="rowIndex"
            :row="record"
            :value="text"
          >
            <Tag
              v-if="isTagColumn(column.key)"
              :color="tagColor(column.key, record)"
            >
              {{ cellText(column.key, record) }}
            </Tag>
            <span v-else>{{ cellText(column.key, record) }}</span>
          </slot>
        </template>

        <template #emptyText>
          <slot name="empty">
            <Empty
              :description="$t('common.empty')"
              :image="Empty.PRESENTED_IMAGE_SIMPLE"
            />
          </slot>
        </template>
      </Table>
    </div>

    <!--
      分页：a-pagination 的内部顺序不可拆（total → prev → pager → next → options），
      所以 total / sizes / jumper 按 paginationItems 顺序各自渲染，
      prev + pager + next 用同一个 a-pagination，放在三者中第一个出现的位置。
    -->
    <div
      v-if="paginationItems.length > 0"
      class="flex flex-wrap items-center gap-3"
      :class="paginationJustify"
      data-slot="pagination"
    >
      <template v-for="(item, position) in paginationItems" :key="item">
        <span
          v-if="item === 'total'"
          class="text-muted-foreground text-xs"
          data-slot="pagination-total"
        >
          {{ $t('common.totalRecords', { total }) }}
        </span>

        <Select
          v-else-if="item === 'sizes'"
          :aria-label="$t('common.pageSize')"
          :options="pageSizeOptions"
          :value="String(pageSize)"
          class="crud-page-size"
          data-slot="pagination-sizes"
          size="small"
          @update:value="handlePageSizeChange"
        />

        <Pagination
          v-else-if="
            (item === 'prev' || item === 'pager' || item === 'next') &&
            position === paginationGroupIndex
          "
          :current="page"
          :page-size="pageSize"
          :show-quick-jumper="false"
          :show-size-changer="false"
          :total="total"
          size="small"
          @change="handlePageChange"
        />

        <div
          v-else-if="item === 'jumper'"
          class="text-foreground flex items-center gap-1 text-xs"
          data-slot="pagination-jumper"
        >
          <span>{{ $t('common.jumpTo') }}</span>
          <!-- InputNumber 而不是 Input：原生 type=number 的箭头在暗色主题下是系统灰，
               且失焦会清空输入；这里 controls=false、值受控，失焦 / 回车后回填最终页码 -->
          <InputNumber
            :aria-label="$t('common.page')"
            :controls="false"
            :max="pageCount"
            :min="1"
            :placeholder="$t('common.page')"
            :value="jumpPage"
            class="crud-jump-input"
            size="small"
            @blur="submitJump"
            @press-enter="submitJump"
            @update:value="handleJumpInput"
          />
          <span>{{ $t('common.page') }}</span>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/*
  纯图标按钮：antd 只有在「没有 children」时才收窄成 icon-only 尺寸，
  QinIcon 放在默认插槽里会被当成普通内容撑成带文字按钮的宽度，所以这里显式锁死。
  特异性 .crud-icon-btn.ant-btn（0,2,0 + scoped 属性）高于 antd 的 .ant-btn（0,1,0）。
*/
.crud-icon-btn.ant-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  padding-inline: 0;
}

/*
  行高：density 映射到 antd 的 size 后，再微调单元格纵向 padding 让三档差异可辨。
  注意 antd 只给 middle / small 加 `ant-table-middle` / `ant-table-small` 类，
  large 是「默认、无类名」，所以宽松档只能由适配层自己挂 `crud-list-table--loose`。
*/
.crud-list-table :deep(.ant-table-small .ant-table-tbody > tr > td) {
  padding-block: 6px;
}

.crud-list-table--loose :deep(.ant-table-tbody > tr > td) {
  padding-block: 18px;
}

/* 斑马线：antd 的底色在 td 上，rowClassName 只到 tr，必须 :deep 覆写且多一级选择器。 */
.crud-list-table :deep(.ant-table-tbody > tr.crud-row--zebra > td) {
  background-color: var(--muted);
}

/* 「表头背景」关闭：表头底色是 th 的 background，同样只能 :deep 覆盖。 */
.crud-list-table--plain-header :deep(.ant-table-thead > tr > th) {
  background-color: transparent;
}

/*
  边框：只画单元格之间的内部线，而且「线宽常驻、只切换颜色」。
  外层卡片已经有 border，如果再用 a-table 的 `bordered`（或给单元格画四边），表格顶部 /
  底部 / 左右就会出现两条重叠的线，所以这里统一清掉默认边线，只在开关打开时把 right +
  bottom 的 1px 边线染成 --border：最后一列去 right、最后一行去 bottom，表格四周的收口
  交给外层卡片。

  为什么常驻 1px 边线、不把宽度改 0：
  1. antd 给 tbody td 写了 `transition: background .2s, border-color .2s`。关闭时若把边线
     宽度清零，border-color 会回到初始值 currentColor（当前文字色，近黑），打开开关的瞬间
     就会从黑色渐变到 --border 的灰色，也就是「先黑一下再刷新成灰」。这里顺手把过渡收敛成
     只剩 background，颜色切换即时生效。
  2. 边线宽度不随开关变化，切换时所有 th / td 的 rect 完全不变，不会出现列宽、行高抖动。

  注意 antd 在「非 bordered」模式下是用 td 的 border-top 画行分隔线的，最后一行还会
  在 `:last-child > td` 上补一条 border-bottom；这两条都要显式清掉，否则关闭边框时
  依旧能看到线。选择器带上 `.ant-table:not(.ant-table-bordered)` 是为了压过 antd 自带
  规则的特异性（它那条最后一行规则是 (0,4,3)），和上面斑马线的思路一致。
*/
.crud-list-table
  :deep(.ant-table:not(.ant-table-bordered) .ant-table-thead > tr > th),
.crud-list-table
  :deep(.ant-table:not(.ant-table-bordered) .ant-table-tbody > tr > td) {
  border-top: 0;
  border-right: 1px solid transparent;
  border-bottom: 1px solid transparent;
  transition-property: background;
}

/* 表头每格之间 antd 还画了一条 1px 的 ::before 竖线，和真实边框叠在一起会变粗，去掉。 */
.crud-list-table :deep(.ant-table-thead > tr > th::before) {
  display: none;
}

/* 打开边框：只给常驻的 1px 边线换颜色，宽度不变，所以布局不动、也不会触发颜色过渡。 */
.crud-list-table--border
  :deep(.ant-table:not(.ant-table-bordered) .ant-table-thead > tr > th),
.crud-list-table--border
  :deep(.ant-table:not(.ant-table-bordered) .ant-table-tbody > tr > td) {
  border-right-color: var(--border);
  border-bottom-color: var(--border);
}

/* 最后一列去 right：勾选列由 row-selection 插在最前、序号列也在前面，所以用 :last-child。 */
.crud-list-table--border
  :deep(
    .ant-table:not(.ant-table-bordered) .ant-table-thead > tr > th:last-child
  ),
.crud-list-table--border
  :deep(
    .ant-table:not(.ant-table-bordered) .ant-table-tbody > tr > td:last-child
  ) {
  border-right-color: transparent;
}

/* 最后一行去 bottom：底边由外层卡片的 border 收口。 */
.crud-list-table--border
  :deep(
    .ant-table:not(.ant-table-bordered) .ant-table-tbody > tr:last-child > td
  ) {
  border-bottom-color: transparent;
}

/*
  动作组按钮：antd 默认按钮和输入框都是 32px，但按钮在 flex 行里会被 content-box 的
  行高撑出半像素误差，这里显式锁成 2rem，保证查询按钮与输入框等高。
*/
.crud-query-actions :deep(.ant-btn) {
  height: 2rem;
}

/*
  每页条数：a-select 的选中文本是省略号截断的，容器宽度写死就会把「每页 100 条」裁掉。
  width:auto 让盒子跟着内容走，min-width 兜住小屏与英文文案（「100 / page」）的余量。
  双类名（.crud-page-size.ant-select）是为了压过 antd 自己的 .ant-select-single。
*/
.crud-page-size.ant-select {
  width: auto;
  min-width: 7.5rem;
}

/* 跳页输入框：与分页其它部件同宽同高（small = 24px），不跟随容器拉伸。 */
.crud-jump-input.ant-input-number {
  width: 3.5rem;
}

/*
  跳页输入框的文字色：外层分页容器用 muted 次要色（「跳至 / 页」是说明文字），
  InputNumber 内部的 input 会继承它，页码看起来像占位符灰。
  这里显式用平台主文字 token（随 .dark 切换），和表格正文保持同一档。
*/
.crud-jump-input :deep(input) {
  color: var(--foreground);
}

/*
  关掉上下控制后，部分浏览器仍会给 input[type=number] 画原生箭头（hover 时一片系统灰）。
  antd 默认用 type=text，这里再兜一层，避免换版本后又冒出箭头。
*/
.crud-jump-input :deep(input)::-webkit-inner-spin-button,
.crud-jump-input :deep(input)::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
}

.crud-jump-input :deep(input) {
  appearance: textfield;
}
</style>

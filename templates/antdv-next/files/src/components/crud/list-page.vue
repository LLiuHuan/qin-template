<!--
  列表页（antdv-next 适配层）

  与基础产物的 `@/components/crud` ListPage 保持完全相同的 props / 插槽 / 事件契约，
  换库时只替换导入路径与控件实现，页面里的 schema 不用改：

    import { ListPage } from '@/components/crud';

  逻辑全部来自 `@/components/core/data-view/schema` 的 useListSchema（与 UI 无关）：
  查询条件清洗、分页夹回、检索区展开状态、列设置的显隐/排序/持久化都在那里；本文件
  只负责用 antdv-next 把 visibleFields / visibleColumns 渲染出来，不要在这里重写逻辑。

  具名插槽（标题 / 描述属于页面自身，这里不渲染标题行）：
  - toolbar-left：表格上方功能行左侧的动作按钮（新增 / 批量删除 / 导入导出）。
  - field-<prop>：自定义检索字段控件；参数 { field, value, setValue }。
  - cell-<prop>：自定义单元格；参数 { row, value, column, index }。
  - actions：操作列内容；参数 { row, index }，需配合 columns 里 type: 'actions'。
  - empty：空态内容。

  事件：row-click（行点击）、selection-change（勾选列变化）。

  换算到 antdv-next 的注意点（它虽是 ant-design-vue 的 next 线，细节和 4.x 不同）：
  1. 组件一律从 'antdv-next' 命名导入；`TextArea` 是独立命名导出（不在 Input 上），
     区间选择器是 `const { RangePicker } = DatePicker`。产物 App.vue 已经套了
     ConfigProvider 与中文 locale，这里不要再包一层。
  2. Table 没有 row-click 事件：行点击用 `on-row` 返回原生 onClick（4.x 的 customRow
     在这个版本里叫 onRow）；勾选列由 `row-selection` 自动渲染在最前，不需要自己写
     selection 列，居中用它的 `align: 'center'`。
  3. 表头自绘走 `#headerCell`：这个插槽是**整体替换**单元格内容，拿到的 `text` 是库
     已经渲染好的标题 VNode，所以标题 / 排序图标 / 筛选按钮都得自己画；同理
     `#bodyCell` 也覆盖了勾选列的单元格，故两个插槽都要先用「是不是 schema 列」挡一层，
     否则库自带的表头全选框和每行 checkbox 会被空内容 v-if 掉。
     自绘表头而非用库内建 sorter，是因为内建 sorter 会把标题包进 .ant-table-column-sorters
     并托管 th 的点击，跟表头里的筛选按钮抢事件；排序状态只留逻辑层的 `sort` 一个来源，
     点击直接 toggleSort，等价于受控 sortOrder。若改回内建 sorter，必须传 `:sorter`
     + 受控 `:sortOrder` 并关掉 `:show-sorter-tooltip`，否则三态和图标都不受控。
  4. Popover 不会自己关：列设置 / 布局 / 设置 / 筛选四个弹层都用受控 open（`v-model:open`），
     内部点击不关闭；只有点外部（@v-c/trigger 的 outside 判定）或按 Esc（本文件自己
     监听 keydown）才关。布局是单选，选完由 handler 主动收起。
  5. 分页：antdv-next 的 Pagination 内部顺序写死（total → prev → pager → next → options），
     没有单独关掉 prev / next 的开关，也无法把 sizes / jumper 从 options 里拆出来，所以
     total / sizes / prev / pager / next / jumper 全部按 paginationItems 顺序自绘
     （只有「上一页 / 页码 / 下一页」之间跟着 items 的相对顺序走）。
  6. 日期控件统一 `value-format="YYYY-MM-DD HH:mm:ss"`：schema 里日期就是字符串；
     空值必须是 undefined，不能是 ''；RangePicker 是二元 tuple，空值回 [null, null]。
  7. Select 的 value 只吃 string | number，布尔选项按字符串下发、回写时按 options
     还原原始类型。
  8. Button 默认会给「两个汉字」的文案自动插空格，文案统一包一层 span 规避。
  9. 有 fixed 列时必须给 Table 传 `:scroll="{ x: 'max-content' }"`，否则固定列不生效。
  10. 斑马线 / 表头背景：antd 的底色画在 td / th 上，rowClassName 只到 tr，所以用
      scoped 的 :deep 覆写，选择器要比库自带的 `.ant-table-thead > tr > th` 高一级；
      本项目没开 cssVar，颜色是具体值，改 --ant-table-header-bg 变量没用。
  11. 行高：Table 的 size 只有 small / middle / large，density 是业务语义，
      default 映射成 middle；loose 用 large。
  12. noUnusedLocals 严格：只导入真正用到的组件与工具函数，解构出来的逻辑层方法也必须
      在模板/脚本里用到，否则 vue-tsc 直接报错。
  13. 每页条数选择器不能写死宽度：文案是「每页 100 条」，固定 w-28 时最长的选项被
      ellipsis 截断，必须 `width: auto` + 一个 min-width 下界，让内容自己撑开。
  14. 跳页用 InputNumber（`controls=false` + `type="text"`）而不是 Input：
      前者没有原生 type=number 的上下箭头与 hover 底色，也不用自己解析字符串；
      提交时机只有失焦 / 回车，提交后值留在最终页码上（不清空），并 watch 当前页同步。
  15. 「边框」开关不能靠改线宽实现：border-style 为 none 时 border-color 的计算值会
      回落成 currentColor（文字色），加上库自带的 border-color 0.2s transition，开启
      瞬间会从黑过渡到灰（首帧闪黑）；线宽从 0 变 1 还会让行高/列宽抖 1px。所以
      th/td 常驻 1px 的透明 right + bottom，只切颜色，并把 transition 收窄成只有
      background-color（见 style 末尾）。
-->
<script setup lang="ts">
import {
  Alert,
  Button,
  Checkbox,
  CheckboxGroup,
  DatePicker,
  Empty,
  Input,
  InputNumber,
  Popover,
  Select,
  Switch,
  Table,
  Tag,
  TextArea,
} from 'antdv-next';
import type { TableColumnsType, TableRowSelection } from 'antdv-next';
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
  ListSort,
  ListTone,
  ListToolbarAction,
} from '@/components/core/data-view';
import { $t } from '@/locales';

defineOptions({ name: 'AntdvNextListPage' });

type Row = Record<string, unknown>;

const props = withDefaults(
  defineProps<{
    /** 检索条件；超过 collapsedCount 的部分折叠。 */
    fields?: ListSearchField[];
    /** 表格列定义（含排序 / 筛选 / 操作列）。 */
    columns: ListColumn[];
    /** 取数函数；分页、排序、筛选条件都由逻辑层拼好传进来。 */
    fetch: (
      params: Row & {
        page: number;
        pageSize: number;
        sort?: ListSort | null;
        filters?: Record<string, unknown[]>;
      },
    ) => Promise<{ list: object[]; total: number }>;
    /** 检索条件默认值。 */
    queryDefaults?: Row;
    /** 每页条数，默认 10。 */
    pageSize?: number;
    /** 是否挂载即请求，默认 true。 */
    immediate?: boolean;
    /** 折叠状态下展示的字段数，默认 3。 */
    collapsedCount?: number;
    /** 视图状态（列显隐 / 顺序 / 密度等）的持久化 key。 */
    storageKey?: string;
    /** 行主键字段，默认 id。 */
    rowKey?: string;
    /** 是否显示勾选列。 */
    selectable?: boolean;
    /** 是否显示序号列。 */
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
    /** 分页配置：每页条数候选、对齐方式、部件顺序。 */
    pagination?: {
      pageSizes?: number[];
      align?: 'left' | 'center' | 'right';
      items?: ListPaginationItem[];
    };
    /** 查询按钮文案，默认 common.search。 */
    searchText?: string;
    /** 重置按钮文案，默认 common.reset。 */
    resetText?: string;
    /** 展开按钮文案，默认 common.expand。 */
    expandText?: string;
    /** 收起按钮文案，默认 common.collapse。 */
    collapseText?: string;
  }>(),
  {
    fields: () => [],
    pageSize: 10,
    immediate: true,
    collapsedCount: 3,
    storageKey: '',
    rowKey: 'id',
    selectable: false,
    index: false,
    searchText: '',
    resetText: '',
    expandText: '',
    collapseText: '',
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
  columns: props.columns,
  collapsedCount: props.collapsedCount,
  fetch: (params) =>
    props.fetch(params) as Promise<{ list: Row[]; total: number }>,
  fields: props.fields,
  immediate: props.immediate,
  pageSize: props.pageSize,
  pagination: props.pagination,
  queryDefaults: props.queryDefaults,
  storageKey: props.storageKey,
  table: props.table,
  toolbar: props.toolbar,
});

const { RangePicker } = DatePicker;

/** 序号列的 key；不会与业务列的 prop 撞名。 */
const INDEX_COLUMN_KEY = '__index__';

/** 列的 tone 到 antdv-next Tag 预设色的映射（Tag 只认这些预设名）。 */
const TONE_COLORS: Record<ListTone, string> = {
  danger: 'error',
  info: 'processing',
  muted: 'default',
  success: 'success',
  warning: 'warning',
};

/** 空态插图（静态成员挂在 Empty 上，模板里直接引用会多一层断言，这里先取出来）。 */
const emptyImage = Empty.PRESENTED_IMAGE_SIMPLE;

/** 已勾选的行 key，受控给 rowSelection。 */
const selectedRowKeys = ref<(string | number)[]>([]);

/**
 * 跳页输入框：默认显示当前页，失焦 / 回车时跳转并把值夹回 [1, pageCount]；
 * 提交后输入框留着最终页码（不清空），当前页变化时再跟着同步。
 */
const jumpPage = ref<number | null>(page.value);

/** 跳页的上界：总页数至少按 1 算，避免 0 页时 min/max 打架。 */
const lastPage = computed(() => Math.max(pageCount.value, 1));

watch(page, (next) => {
  jumpPage.value = next;
});

/** 列设置 / 布局 / 设置弹层的受控开关：内部点击不关，点外部或 Esc 才关。 */
const columnsOpen = ref(false);
const densityOpen = ref(false);
const settingsOpen = ref(false);

/** 筛选弹层的受控开关，按列 prop 记录。 */
const filterOpen = reactive<Record<string, boolean>>({});

const searchLabel = computed(() => props.searchText || $t('common.search'));
const resetLabel = computed(() => props.resetText || $t('common.reset'));
const expandLabel = computed(() => props.expandText || $t('common.expand'));
const collapseLabel = computed(
  () => props.collapseText || $t('common.collapse'),
);

/**
 * 列设置的拖拽排序：HTML5 拖放的手势统一由 useColumnDrag 提供，
 * 顺序调整交给逻辑层的 moveColumnTo，本文件不自己维护顺序数组。
 *
 * `dragging` / `over` 只用来加视觉反馈（拖拽项半透明、落点描边）。
 */
const {
  dragging,
  handlers: dragHandlers,
  over,
} = useColumnDrag({ moveTo: moveColumnTo });

/** 业务 density → antd Table 的 size。default 用 middle 保持和旧版一致的观感。 */
const tableSize = computed<'small' | 'middle' | 'large'>(() => {
  if (density.value === 'compact') return 'small';
  if (density.value === 'loose') return 'large';
  return 'middle';
});

/*
 * 布局（密度）下拉没有用 Dropdown：它的菜单项由 @v-c/menu 渲染，选中态只能靠
 * `selectable + selectedKeys` 拿到一个 `.ant-dropdown-menu-item-selected` 的浅底色，
 * 既没有勾选图标、也透传不出 aria-checked（MenuItem 只给 role="option" 补
 * aria-selected，其余 aria-* 被 pickDefined 白名单丢掉），"当前选中哪一项"看不出来。
 * 这里和 element / naive 产物保持一致，改成 Popover + 单选列表（见模板的 density 分支），
 * 面板直接渲染下面的 densityOptions。
 */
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

const pageSizeOptions = computed(() =>
  pageSizes.value.map((size) => ({
    label: $t('common.pageSizeOption', { size }),
    value: String(size),
  })),
);

/** 页码窗口：总页数少时全列，多时首尾 + 当前页邻域，中间用 … 占位。 */
const pageNumbers = computed<(number | 'gap')[]>(() => {
  const count = pageCount.value;
  if (count <= 0) return [];
  if (count <= 7) return Array.from({ length: count }, (_, index) => index + 1);
  const current = page.value;
  const list: (number | 'gap')[] = [1];
  if (current > 4) list.push('gap');
  for (
    let next = Math.max(2, current - 1);
    next <= Math.min(count - 1, current + 1);
    next += 1
  ) {
    list.push(next);
  }
  if (current < count - 3) list.push('gap');
  list.push(count);
  return list;
});

const columnWidth = (column: ListColumn): number | string | undefined =>
  column.width ?? column.minWidth ?? (column.fixed ? 120 : undefined);

const tableColumns = computed<TableColumnsType>(() => {
  const list: TableColumnsType = props.index
    ? [{ align: 'center', key: INDEX_COLUMN_KEY, title: '#', width: 64 }]
    : [];

  for (const column of visibleColumns.value) {
    list.push({
      align: column.align,
      dataIndex: column.prop,
      // 操作列里是按钮，别被 ellipsis 截断。
      ellipsis: column.type !== 'actions',
      fixed: column.fixed,
      key: column.prop,
      title: column.label,
      width: columnWidth(column),
    });
  }

  return list;
});

/** 有 fixed 列时 antd 要求给横向滚动宽度，否则固定列不生效。 */
const scrollConfig = computed(() =>
  visibleColumns.value.some((column) => column.fixed)
    ? { x: 'max-content' }
    : undefined,
);

const rowSelection = computed<TableRowSelection | undefined>(() =>
  props.selectable
    ? {
        align: 'center',
        columnWidth: 48,
        onChange: handleSelectionChange,
        selectedRowKeys: selectedRowKeys.value,
      }
    : undefined,
);

/** headerCell / bodyCell 只拿到 antd 的 column，用 key（= prop）反查 schema 列。 */
function schemaOf(key: unknown): ListColumn {
  const prop = String(key ?? '');
  if (!prop) return { label: '', prop: '' };
  return (
    visibleColumns.value.find((column) => column.prop === prop) ?? {
      label: '',
      prop: '',
    }
  );
}

/**
 * 勾选列（key 为空）的表头 / 单元格由库自己渲染，插槽里必须让位。
 * 返回 false 时插槽内容为空，库的 renderCustomContent 会回退到默认内容。
 */
function isRenderedColumn(key: unknown): boolean {
  if (key === INDEX_COLUMN_KEY) return true;
  return schemaOf(key).prop !== '';
}

function optionOf(
  options: ListOption[] | undefined,
  value: unknown,
): ListOption | undefined {
  return options?.find(
    (option) => String(option.value) === String(value ?? ''),
  );
}

function cellText(key: unknown, row: Row): string {
  const column = schemaOf(key);
  const value = row[column.prop];
  if (column.formatter) return column.formatter(row, value);
  const option = optionOf(column.options, value);
  if (option) return option.label;
  return value === null || value === undefined ? '' : String(value);
}

function isTagColumn(key: unknown): boolean {
  const type = schemaOf(key).type;
  return type === 'status' || type === 'tag';
}

function isActionColumn(key: unknown): boolean {
  return schemaOf(key).type === 'actions';
}

/** tone → Tag 预设色；没有 tone 的走 default，和 shadcn 版的 muted 一致。 */
function tagColor(key: unknown, row: Row): string {
  const column = schemaOf(key);
  const tone = optionOf(column.options, row[column.prop])?.tone ?? 'muted';
  return TONE_COLORS[tone];
}

/** 表头 label 对齐跟列对齐一致：右对齐列的数字表头也靠右，图标组仍固定在单元格最右。 */
function headerAlign(key: unknown): string {
  const align = schemaOf(key).align;
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
}

/** 逻辑层的 sort 是唯一状态源：本列当前的排序三态（未排序 / 升序 / 降序）。 */
function sortState(key: unknown): SortMorphState {
  const prop = String(key ?? '');
  if (!prop || sort.value?.prop !== prop) return 'none';
  return sort.value.order;
}

function sortAria(key: unknown): 'ascending' | 'descending' | 'none' {
  const state = sortState(key);
  if (state === 'asc') return 'ascending';
  if (state === 'desc') return 'descending';
  return 'none';
}

function handleHeaderClick(key: unknown): void {
  if (!schemaOf(key).sortable) return;
  toggleSort(String(key));
}

function filterValue(prop: string): string[] {
  return (filters.value[prop] ?? []).map((value) => String(value));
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

function handleFilterChange(prop: string, values: unknown[]): void {
  setFilter(
    prop,
    values.map((value) => value),
  );
}

/** 行点击：跳过勾选列与所有交互元素，避免点 checkbox / 按钮时误触发行事件。 */
function rowProps(
  record: Row,
  position?: number,
): { onClick: (event: MouseEvent) => void } {
  return {
    onClick: (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'button, a, input, textarea, select, [role="checkbox"], .ant-table-selection-column',
        )
      ) {
        return;
      }
      emit('row-click', record, position ?? 0);
    },
  };
}

/**
 * 行类名：斑马线 + 最后一行标记。
 *
 * `crud-row--last` 给「边框」开关用：外层卡片已经有下边框，最后一行的单元格
 * 不能再画下边框，否则底部会出现两条重叠的线。库的 tbody 里可能还有测量行，
 * 用 `tr:last-child` 不可靠，所以按数据长度打标记。
 */
function rowClassName(_record: Row, position?: number): string {
  const classes: string[] = [];
  if (zebra.value && position !== undefined && position % 2 === 1) {
    classes.push('crud-row--zebra');
  }
  if (position !== undefined && position === rows.value.length - 1) {
    classes.push('crud-row--last');
  }
  return classes.join(' ');
}

function handleSelectionChange(
  keys: (string | number)[],
  selected: Row[],
): void {
  selectedRowKeys.value = keys;
  emit('selection-change', selected);
}

/** 选中即生效并收起面板：密度是单选，选完没有必要留在面板里。 */
function handleDensitySelect(value: ListDensity): void {
  setDensity(value);
  densityOpen.value = false;
}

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

function submitJump(): void {
  const parsed = Number(jumpPage.value);
  // 清空或非法输入：回填当前页，不让输入框停在空值上。
  if (!Number.isFinite(parsed) || parsed <= 0) {
    jumpPage.value = page.value;
    return;
  }
  const next = Math.min(Math.max(Math.trunc(parsed), 1), lastPage.value);
  jumpPage.value = next;
  if (next === page.value) return;
  void changePage(next);
}

function handlePageSizeChange(value: unknown): void {
  const next = Number(value);
  if (!Number.isFinite(next) || next <= 0 || next === pageSize.value) return;
  void changePageSize(next);
}

function handlePageChange(next: number): void {
  if (next < 1 || next > pageCount.value || next === page.value) return;
  void changePage(next);
}

function handleGlobalKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  columnsOpen.value = false;
  densityOpen.value = false;
  settingsOpen.value = false;
  for (const prop of Object.keys(filterOpen)) filterOpen[prop] = false;
}

onMounted(() => globalThis.addEventListener('keydown', handleGlobalKeydown));
onBeforeUnmount(() =>
  globalThis.removeEventListener('keydown', handleGlobalKeydown),
);

/** 检索值读写：schema 里的值是 unknown，模板里只拿得到展示用形态。 */
function rawValue(prop: string): unknown {
  return query[prop];
}

function textValue(prop: string): string {
  const value = rawValue(prop);
  return value === null || value === undefined ? '' : String(value);
}

function boolValue(prop: string): boolean {
  return rawValue(prop) === true || rawValue(prop) === 'true';
}

function numberValue(prop: string): number | undefined {
  const value = rawValue(prop);
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function dateValue(prop: string): string | undefined {
  const value = rawValue(prop);
  const text = value === null || value === undefined ? '' : String(value);
  return text || undefined;
}

/** RangePicker 的 value 是二元 tuple，空值必须回 [null, null]，不能用 ''。 */
function rangeValue(prop: string): [string | null, string | null] {
  const value = rawValue(prop);
  if (!Array.isArray(value)) return [null, null];
  const toPart = (item: unknown): string | null =>
    item === null || item === undefined || item === '' ? null : String(item);
  return [toPart(value[0]), toPart(value[1])];
}

function rangePlaceholder(
  field: ListSearchField,
): [string, string] | undefined {
  return field.placeholder ? [field.placeholder, field.placeholder] : undefined;
}

/** Select 的 value 只吃 string | number，空值用 undefined 让 placeholder 生效。 */
function selectValue(prop: string): string | number | undefined {
  const value = rawValue(prop);
  if (value === null || value === undefined || value === '') return undefined;
  return String(value);
}

function selectOptions(
  field: ListSearchField,
): { disabled?: boolean; label: string; value: string }[] {
  return (field.options ?? []).map((option) => ({
    disabled: option.disabled,
    label: option.label,
    value: String(option.value),
  }));
}

function setValue(prop: string, value: unknown): void {
  query[prop] = value;
}

/** Select 回写：按 options 把字符串还原成 schema 里的原始类型（布尔 / 数字）。 */
function handleSelectChange(field: ListSearchField, value: unknown): void {
  const text = value === null || value === undefined ? '' : String(value);
  if (!text) {
    setValue(field.prop, '');
    return;
  }
  const option = optionOf(field.options, text);
  setValue(field.prop, option ? option.value : text);
}

function handleNumberChange(prop: string, value: unknown): void {
  if (value === null || value === undefined || value === '') {
    setValue(prop, '');
    return;
  }
  setValue(prop, value);
}

function handleDateChange(prop: string, value: unknown): void {
  const text = value === null || value === undefined ? '' : String(value);
  setValue(prop, text);
}

function handleRangeChange(prop: string, value: unknown): void {
  if (!Array.isArray(value)) {
    setValue(prop, []);
    return;
  }
  setValue(
    prop,
    value.map((item) =>
      item === null || item === undefined ? '' : String(item),
    ),
  );
}

/** 字段 span：1 / 2 / 3 / 4 对应 4 列栅格里的占位（中屏最多 2 列）。 */
function fieldClass(field: ListSearchField): string {
  const span = field.span ?? 1;
  if (span >= 4) return 'sm:col-span-2 xl:col-span-4';
  if (span === 3) return 'sm:col-span-2 xl:col-span-3';
  if (span === 2) return 'sm:col-span-2';
  return '';
}
</script>

<template>
  <div
    class="space-y-4"
    :class="fullscreen ? 'bg-card fixed inset-0 z-50 overflow-auto p-4' : ''"
    data-slot="list-page"
  >
    <!-- 检索区：4 列栅格（窄屏 1 列 / 中屏 2 列），字段 span 由 schema 的 span 决定 -->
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
            <!-- label 与控件同一行：固定 4rem、右对齐、垂直居中，控件吃掉剩余宽度 -->
            <label
              class="text-muted-foreground w-16 shrink-0 text-right text-xs leading-none"
            >
              {{ field.label }}
            </label>

            <div class="min-w-0 flex-1">
              <slot
                :name="`field-${field.prop}`"
                :field="field"
                :set-value="(value: unknown) => setValue(field.prop, value)"
                :value="query[field.prop]"
              >
                <!-- 开关没有输入框高度，包一层 32px 的行，和同一行的控件居中对齐 -->
                <div
                  v-if="field.type === 'switch'"
                  class="flex h-8 items-center"
                >
                  <Switch
                    :aria-label="field.label"
                    :checked="boolValue(field.prop)"
                    size="small"
                    @change="
                      (checked: unknown) =>
                        setValue(field.prop, Boolean(checked))
                    "
                  />
                </div>
                <Select
                  v-else-if="field.type === 'select'"
                  allow-clear
                  class="w-full"
                  :aria-label="field.label"
                  :options="selectOptions(field)"
                  :placeholder="field.placeholder"
                  :value="selectValue(field.prop)"
                  @update:value="
                    (value: unknown) => handleSelectChange(field, value)
                  "
                />
                <RangePicker
                  v-else-if="field.type === 'daterange'"
                  class="w-full"
                  :aria-label="field.label"
                  :placeholder="rangePlaceholder(field)"
                  :value="rangeValue(field.prop)"
                  value-format="YYYY-MM-DD HH:mm:ss"
                  @update:value="
                    (value: unknown) => handleRangeChange(field.prop, value)
                  "
                />
                <DatePicker
                  v-else-if="field.type === 'date'"
                  class="w-full"
                  :aria-label="field.label"
                  :placeholder="field.placeholder"
                  :value="dateValue(field.prop)"
                  value-format="YYYY-MM-DD HH:mm:ss"
                  @update:value="
                    (value: unknown) => handleDateChange(field.prop, value)
                  "
                />
                <InputNumber
                  v-else-if="field.type === 'number'"
                  class="w-full"
                  :aria-label="field.label"
                  :value="numberValue(field.prop)"
                  @update:value="
                    (value: unknown) => handleNumberChange(field.prop, value)
                  "
                />
                <TextArea
                  v-else-if="field.type === 'textarea'"
                  :aria-label="field.label"
                  :placeholder="field.placeholder"
                  :rows="2"
                  :value="textValue(field.prop)"
                  @update:value="
                    (value: unknown) => setValue(field.prop, value ?? '')
                  "
                />
                <Input
                  v-else
                  allow-clear
                  :aria-label="field.label"
                  :placeholder="field.placeholder"
                  :value="textValue(field.prop)"
                  @update:value="
                    (value: unknown) => setValue(field.prop, value ?? '')
                  "
                />
              </slot>
            </div>
          </div>

          <!-- 动作组：最后一行右侧，顺序固定「重置 → 查询 → 展开/收起」 -->
          <div
            class="flex flex-wrap items-end justify-end gap-2 sm:col-span-2 xl:col-span-1 xl:col-start-4"
            data-slot="query-panel-actions"
          >
            <Button data-action="reset" type="default" @click="reset">
              <span>{{ resetLabel }}</span>
            </Button>
            <!-- 查询按钮不带 icon：和 shadcn 版保持一致 -->
            <Button
              data-action="search"
              :loading="searching"
              html-type="submit"
              type="primary"
            >
              <span>{{ searchLabel }}</span>
            </Button>
            <Button
              v-if="canExpand"
              data-action="expand"
              type="text"
              @click="toggleExpanded"
            >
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

    <!-- 功能行：左侧是页面自己的 toolbar-left，右侧是纯 icon 的功能按钮 -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <slot name="toolbar-left" />
      </div>
      <div class="flex items-center gap-1" data-slot="toolbar-icons">
        <template v-for="action in toolbarActions" :key="action">
          <Button
            v-if="action === 'refresh'"
            :aria-label="toolbarLabel('refresh')"
            class="crud-icon-btn"
            :loading="loading"
            type="text"
            @click="refresh"
          >
            <QinIcon v-if="!loading" class="size-4" icon="lucide:rotate-cw" />
          </Button>

          <Button
            v-else-if="action === 'search'"
            :aria-label="toolbarLabel('search')"
            :aria-pressed="searchVisible"
            class="crud-icon-btn"
            :class="
              searchVisible ? 'text-primary-text' : 'text-muted-foreground'
            "
            type="text"
            @click="toggleSearchVisible"
          >
            <QinIcon class="size-4" icon="lucide:search" />
          </Button>

          <Popover
            v-else-if="action === 'density'"
            v-model:open="densityOpen"
            placement="bottomRight"
            :trigger="['click']"
          >
            <Button
              :aria-expanded="densityOpen"
              aria-haspopup="menu"
              :aria-label="toolbarLabel('density')"
              class="crud-icon-btn"
              type="text"
            >
              <QinIcon class="size-4" icon="lucide:align-justify" />
            </Button>
            <template #content>
              <div
                class="w-36 space-y-0.5"
                data-slot="density-panel"
                role="menu"
                :aria-label="toolbarLabel('density')"
              >
                <button
                  v-for="option in densityOptions"
                  :key="option.value"
                  :aria-checked="density === option.value"
                  class="hover:bg-muted flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs"
                  role="menuitemradio"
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
            </template>
          </Popover>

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
            :trigger="['click']"
          >
            <Button
              :aria-label="toolbarLabel('columns')"
              class="crud-icon-btn"
              type="text"
            >
              <QinIcon class="size-4" icon="lucide:columns-3" />
            </Button>
            <template #content>
              <div class="w-56" data-slot="column-settings">
                <div class="mb-2 flex items-center justify-between gap-2">
                  <span class="text-xs font-medium">{{
                    $t('common.columns')
                  }}</span>
                  <Button size="small" type="link" @click="resetColumns">
                    <span>{{ $t('common.resetColumns') }}</span>
                  </Button>
                </div>
                <!--
                  列设置的滚动容器留 2px 内边距：条目原本贴边，拖拽落点的 1px ring
                  向外扩 1px 会被 overflow-y-auto 在左右（以及首尾上下）裁掉，
                  加内边距后四条边都完整可见；padding 不能改成 margin，margin 不在
                  滚动容器里同样会被裁。
                -->
                <div
                  class="flex max-h-64 flex-col gap-0.5 overflow-y-auto p-0.5"
                >
                  <!--
                    固定列（操作列等）也列出来，但只读：锁图标替代拖拽把手、
                    勾选框禁用且恒为勾选、不绑拖拽监听、不显示上移/下移，
                    位置永远由逻辑层排在最后。
                  -->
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
                    <!-- 把手：可移动列整行可拖，图标只负责提示「可以拖」 -->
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
                        class="crud-icon-btn"
                        :disabled="!canMoveColumn(column.prop, -1)"
                        size="small"
                        type="text"
                        @click="moveColumn(column.prop, -1)"
                      >
                        <QinIcon class="size-3.5" icon="lucide:chevron-up" />
                      </Button>
                      <Button
                        :aria-label="$t('common.moveDown')"
                        class="crud-icon-btn"
                        :disabled="!canMoveColumn(column.prop, 1)"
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
          </Popover>

          <Popover
            v-else-if="action === 'settings'"
            v-model:open="settingsOpen"
            placement="bottomRight"
            :trigger="['click']"
          >
            <Button
              :aria-label="toolbarLabel('settings')"
              class="crud-icon-btn"
              type="text"
            >
              <QinIcon class="size-4" icon="lucide:settings-2" />
            </Button>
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
          </Popover>
        </template>
      </div>
    </div>

    <Alert v-if="error" :title="error" show-icon type="error" />

    <div
      class="crud-list-table border-border bg-card overflow-hidden rounded-lg border"
      :class="{
        'crud-list-table--plain-header': !headerBackground,
        'crud-list-table--bordered': border,
      }"
    >
      <!--
        不用 Table 的 bordered：它会给整个表格加外框（左/上/右/下四条边都画），
        和外层卡片的边框叠在一起，顶/底就会各多一条线。
        这里改成只画内部线（见 style 里 .crud-list-table--bordered 的注释）。
      -->
      <Table
        :columns="tableColumns"
        :data-source="rows"
        :loading="loading"
        :on-row="rowProps"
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
          <template v-if="isRenderedColumn(column.key)">
            <span
              v-if="column.key === INDEX_COLUMN_KEY"
              class="inline-flex w-full items-center justify-center"
              >#</span
            >
            <div
              v-else
              class="flex w-full items-center gap-1"
              :class="
                schemaOf(column.key).sortable
                  ? 'cursor-pointer select-none'
                  : ''
              "
              :aria-sort="
                schemaOf(column.key).sortable ? sortAria(column.key) : undefined
              "
              :data-column-header="String(column.key ?? '')"
              :data-sort="sortState(column.key)"
              :role="schemaOf(column.key).sortable ? 'button' : undefined"
              :tabindex="schemaOf(column.key).sortable ? 0 : undefined"
              @click="handleHeaderClick(column.key)"
              @keydown.enter.prevent="handleHeaderClick(column.key)"
              @keydown.space.prevent="handleHeaderClick(column.key)"
            >
              <span
                class="min-w-0 flex-1 truncate"
                :class="headerAlign(column.key)"
                >{{ schemaOf(column.key).label }}</span
              >

              <span
                v-if="
                  schemaOf(column.key).filterable ||
                  schemaOf(column.key).sortable
                "
                class="inline-flex shrink-0 items-center gap-0.5"
              >
                <!-- 筛选按钮必须 @click.stop：否则会被表头的排序点击一起接走 -->
                <Popover
                  v-if="schemaOf(column.key).filterable"
                  :open="Boolean(filterOpen[schemaOf(column.key).prop])"
                  placement="bottomLeft"
                  :trigger="['click']"
                  @update:open="
                    (next: boolean) =>
                      (filterOpen[schemaOf(column.key).prop] = next)
                  "
                >
                  <button
                    :aria-label="$t('common.filter')"
                    class="inline-flex cursor-pointer items-center border-0 bg-transparent p-0"
                    :class="
                      filterActive(schemaOf(column.key).prop)
                        ? 'text-primary-text'
                        : 'text-muted-foreground'
                    "
                    :data-filter="String(column.key ?? '')"
                    type="button"
                    @click.stop
                    @keydown.stop
                  >
                    <QinIcon class="size-3.5" icon="lucide:filter" />
                  </button>
                  <template #content>
                    <div class="w-44" data-slot="filter-panel">
                      <CheckboxGroup
                        class="flex flex-col gap-1"
                        :options="filterOptions(schemaOf(column.key))"
                        :value="filterValue(schemaOf(column.key).prop)"
                        @update:value="
                          (values: unknown[]) =>
                            handleFilterChange(
                              schemaOf(column.key).prop,
                              values,
                            )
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
                </Popover>

                <!-- 排序图标在筛选按钮之后，始终是单元格最右元素 -->
                <QinMorphIcon
                  v-if="schemaOf(column.key).sortable"
                  class="size-3.5"
                  :class="
                    sortState(column.key) === 'none'
                      ? 'text-muted-foreground'
                      : 'text-primary-text'
                  "
                  :icon="sortMorphIcon(sortState(column.key))"
                />
              </span>
            </div>
          </template>
        </template>

        <template #bodyCell="{ column, index: rowIndex, record, text }">
          <template v-if="isRenderedColumn(column.key)">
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
                :bordered="false"
              >
                {{ cellText(column.key, record) }}
              </Tag>
              <span v-else>{{ cellText(column.key, record) }}</span>
            </slot>
          </template>
        </template>

        <template #emptyText>
          <slot name="empty">
            <Empty :description="$t('common.empty')" :image="emptyImage" />
          </slot>
        </template>
      </Table>
    </div>

    <!-- 分页：Pagination 内部顺序写死，所以整条按 paginationItems 自绘 -->
    <div
      v-if="paginationItems.length > 0"
      class="flex flex-wrap items-center gap-3"
      :class="paginationJustify"
      data-slot="pagination"
    >
      <template v-for="item in paginationItems" :key="item">
        <span
          v-if="item === 'total'"
          class="text-muted-foreground text-xs"
          data-slot="pagination-total"
        >
          {{ $t('common.totalRecords', { total }) }}
        </span>

        <!--
          每页条数：宽度不能写死。文案是「每页 100 条」，写死 w-28 时最长的选项
          会被 ellipsis 截断，所以交给内容撑开，只给一个下界兜住空态。
        -->
        <div v-else-if="item === 'sizes'" data-slot="pagination-sizes">
          <Select
            :aria-label="$t('common.pageSize')"
            class="crud-page-size"
            :options="pageSizeOptions"
            size="small"
            :value="String(pageSize)"
            @update:value="handlePageSizeChange"
          />
        </div>

        <div v-else-if="item === 'prev'" data-slot="pagination-prev">
          <Button
            :aria-label="$t('common.previousPage')"
            :disabled="page <= 1"
            size="small"
            type="text"
            @click="handlePageChange(page - 1)"
          >
            <QinIcon class="size-4" icon="lucide:chevron-left" />
          </Button>
        </div>

        <div
          v-else-if="item === 'pager'"
          class="flex items-center gap-1"
          data-slot="pagination-pager"
        >
          <template v-for="entry in pageNumbers" :key="entry">
            <span
              v-if="entry === 'gap'"
              class="text-muted-foreground px-1 text-xs"
              >…</span
            >
            <Button
              v-else
              :aria-current="entry === page ? 'page' : undefined"
              :aria-label="String(entry)"
              :class="entry === page ? '' : 'text-muted-foreground'"
              :data-page="entry"
              size="small"
              :type="entry === page ? 'primary' : 'text'"
              @click="handlePageChange(Number(entry))"
            >
              {{ entry }}
            </Button>
          </template>
        </div>

        <div v-else-if="item === 'next'" data-slot="pagination-next">
          <Button
            :aria-label="$t('common.nextPage')"
            :disabled="page >= pageCount"
            size="small"
            type="text"
            @click="handlePageChange(page + 1)"
          >
            <QinIcon class="size-4" icon="lucide:chevron-right" />
          </Button>
        </div>

        <div
          v-else-if="item === 'jumper'"
          class="text-foreground flex items-center gap-1 text-xs"
          data-slot="pagination-jumper"
        >
          <span>{{ $t('common.jumpTo') }}</span>
          <!--
            跳页用 InputNumber：`controls=false` 关掉上下步进按钮，`type="text"`
            不落到原生 type=number（否则会有浏览器自带的箭头和 hover 底色）。
            失焦 / 回车才提交，提交后输入框留在最终页码上，不会被清空。
          -->
          <InputNumber
            v-model:value="jumpPage"
            :aria-label="$t('common.page')"
            class="crud-jump-input"
            :controls="false"
            :max="lastPage"
            :min="1"
            :placeholder="$t('common.page')"
            size="small"
            type="text"
            @blur="submitJump"
            @press-enter="submitJump"
          />
          <span>{{ $t('common.page') }}</span>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/*
 * antdv-next 的按钮给 icon 留了左右内边距，这里压成正方形，
 * 保证功能行排下来是 32×32 的纯图标按钮。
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
 * 跳页输入框：InputNumber 关掉 controls 之后仍然带 .ant-input-number 的默认宽度，
 * 这里跟其他分页部件对齐（分页是 small 尺寸，24px 高）：宽度固定 3.5rem、文字居中，
 * 前后「前往 / 页」不会被挤。
 *
 * 文字色必须显式提回主文字色：库的输入框文字继承外层（分页条是 muted 灰），
 * 不覆盖的话填进去的页码比按钮文字更淡。
 */
.crud-jump-input.ant-input-number {
  width: 3.5rem;
}

.crud-jump-input :deep(.ant-input-number-input) {
  color: var(--foreground);
  text-align: center;
}

/*
 * 每页条数：宽度按文案自适应（最宽的是「每页 100 条」），min-width 只是下界，
 * 写成固定 width 会让最长选项被 ellipsis 截断。
 */
.crud-page-size.ant-select {
  width: auto;
  min-width: 7.5rem;
}

/*
 * 表头背景：库把底色画在 th 上（.ant-table-thead > tr > th 的 background），
 * 内联样式走不到，只能把选择器提一级覆盖；本项目没开 cssVar，改 CSS 变量无效。
 */
.crud-list-table--plain-header :deep(.ant-table-thead > tr > th) {
  background-color: transparent;
}

/*
 * 斑马线：rowClassName 只能落到 tr，库的基础样式没给 td 设底色，
 * 所以把颜色画在 td 上（只用本文件自己的类名，不依赖库内类名）。
 */
.crud-list-table :deep(.crud-row--zebra > td) {
  background-color: var(--muted);
}

/* 行上有 row-click 事件，光标给个可点击的提示。 */
.crud-list-table :deep(.ant-table-tbody > tr.ant-table-row) {
  cursor: pointer;
}

/*
 * 「边框」开关：几何恒定，只切颜色。
 *
 * 不能靠「关闭时把线宽清零」来做——线宽一清零，每行/每列就少 1px，开关一碰表格
 * 行高与列宽就抖；更要命的是 border-style: none 时 border-color 的计算值会回落到
 * currentColor（文字色 ≈ rgba(0,0,0,.88)），开启瞬间颜色是从「黑」过渡到灰的，
 * 库又给 border-color 配了 0.2s 的 transition，首帧就会闪出一道黑线。
 *
 * 所以所有 th/td 常驻 1px 的 right + bottom（关闭时是 transparent，不画线），
 * 开启时只切 *_color；并在这条基础规则里把库的 transition 收窄成只有
 * background-color，border-color 不再过渡，开/关即时生效、首帧就是最终灰。
 *
 * 只画内部线、不画外框：库的 bordered 会把四条边都画上，跟卡片边框叠成双线。
 * - 每行最后一格右边框透明（右边就是卡片自己的边框，列数随列设置变化，用 :last-child）；
 * - 最后一行下边框透明（下边就是卡片边框，行数随筛选/分页变化，rowClassName 标了 crud-row--last）；
 * - 勾选列、序号列也都是普通 th/td，跟着同一套规则走；
 * - 消线用「透明色」而不是「0 宽」，所以开关过程中 rect 完全不变。
 */
.crud-list-table :deep(.ant-table-thead > tr > th),
.crud-list-table :deep(.ant-table-tbody > tr:not(.ant-table-measure-row) > td) {
  border-top: 0;
  border-left: 0;
  border-right: 1px solid transparent;
  border-bottom: 1px solid transparent;
  transition: background-color var(--ant-motion-duration-mid);
}

.crud-list-table--bordered :deep(.ant-table-thead > tr > th),
.crud-list-table--bordered
  :deep(.ant-table-tbody > tr:not(.ant-table-measure-row) > td) {
  border-right-color: var(--border);
  border-bottom-color: var(--border);
}

/* 最右一列不画右边框：右边就是卡片自己的边框（保留 1px 占位，只把颜色切透明） */
.crud-list-table--bordered :deep(.ant-table-thead > tr > th:last-child),
.crud-list-table--bordered
  :deep(.ant-table-tbody > tr:not(.ant-table-measure-row) > td:last-child) {
  border-right-color: transparent;
}

/* 最后一行不画下边框：下边就是卡片自己的边框 */
.crud-list-table--bordered :deep(.ant-table-tbody > tr.crud-row--last > td) {
  border-bottom-color: transparent;
}
</style>

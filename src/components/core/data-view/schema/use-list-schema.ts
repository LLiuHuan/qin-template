import { computed, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';

import { useListPage } from '@/composables/use-list-page';

import type {
  ListColumn,
  ListDensity,
  ListFetchExtra,
  ListPageData,
  ListPaginationItem,
  ListSearchField,
  ListSearchFieldType,
  ListSort,
  ListToolbarAction,
} from './types';

/**
 * 列表页 schema 逻辑层：把「检索字段 + 表格列」翻译成 use-list-page 需要的
 * 查询条件、默认值、展开状态、列显隐与视图外观，不含任何 UI 依赖。
 *
 * 各组件库的 ListPage 只负责把 visibleFields / visibleColumns / 视图状态渲染出来：
 * 逻辑（清空值、页码夹回、列设置、排序筛选、视图持久化）只在这里维护一份。
 */

/** 各类型字段的默认空值：文本类 ''、开关 false、区间/多选用 []。 */
const EMPTY_VALUE_BY_TYPE: Record<ListSearchFieldType, unknown> = {
  cascader: '',
  checkbox: [],
  custom: '',
  date: '',
  daterange: [],
  datetime: '',
  datetimerange: [],
  input: '',
  number: '',
  radio: '',
  select: '',
  switch: false,
  textarea: '',
  time: '',
  'tree-select': '',
};

/** 检索区折叠时默认保留的字段数。 */
const DEFAULT_COLLAPSED_COUNT = 3;

/** 视图状态（列显隐、列顺序、行高、斑马线等）的持久化后缀。 */
const VIEW_STORAGE_SUFFIX = ':view';

/** 旧版本只存隐藏列时用的后缀，读取时作为兜底。 */
const LEGACY_COLUMN_STORAGE_SUFFIX = ':columns';

/** 工具栏默认按钮与顺序。 */
const DEFAULT_TOOLBAR_ACTIONS: ListToolbarAction[] = [
  'refresh',
  'search',
  'density',
  'fullscreen',
  'columns',
  'settings',
];

/** 分页部件默认组成与顺序。 */
const DEFAULT_PAGINATION_ITEMS: ListPaginationItem[] = [
  'total',
  'sizes',
  'prev',
  'pager',
  'next',
  'jumper',
];

/** 每页条数默认候选。 */
const DEFAULT_PAGE_SIZES = [10, 20, 50, 100];

/** 持久化的视图状态；缺省字段按 schema 里的初始值处理。 */
interface PersistedView {
  border?: boolean;
  density?: ListDensity;
  headerBackground?: boolean;
  hidden?: string[];
  order?: string[];
  zebra?: boolean;
}

/**
 * 按字段生成查询条件默认值；hidden 字段不参与，避免带着看不见的条件去查。
 * 显式传入的 defaultValue 优先（例如 switch 默认打开、日期默认今天）。
 */
export function createSearchDefaults(
  fields: readonly ListSearchField[],
): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};

  for (const field of fields) {
    if (field.hidden) continue;
    const type = field.type ?? 'input';
    defaults[field.prop] = field.defaultValue ?? EMPTY_VALUE_BY_TYPE[type];
  }

  return defaults;
}

/**
 * 去掉空串 / 空数组 / null / undefined，保留 0 与 false。
 *
 * 0（例如「禁用」状态码）和 false 是有效条件，若一并清掉会出现
 * 「选了禁用却查全部」的问题。
 */
export function sanitizeQuery(
  query: Record<string, unknown>,
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(query)) {
    if (value === '' || value === null || value === undefined) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    cleaned[key] = value;
  }

  return cleaned;
}

/** 读取持久化的视图状态；解析失败按「用户没配置过」处理。 */
function readViewState(key: string, legacyColumnKey: string): PersistedView {
  const storage = globalThis.localStorage;
  if (!storage) return {};

  try {
    const raw = storage.getItem(key);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed as PersistedView;
    }

    // 兼容旧版本：只存了隐藏列数组。
    const legacy = legacyColumnKey ? storage.getItem(legacyColumnKey) : null;
    if (!legacy) return {};
    const hidden: unknown = JSON.parse(legacy);
    if (!Array.isArray(hidden)) return {};
    return {
      hidden: hidden.filter((item): item is string => typeof item === 'string'),
    };
  } catch {
    return {};
  }
}

function writeViewState(key: string, state: PersistedView): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(state));
  } catch {
    // 隐私模式 / 存储已满时视图状态不持久化，不影响本次浏览。
  }
}

export interface UseListSchemaOptions<
  TRow extends object,
  TQuery extends object,
> {
  /** 检索字段；只读一次默认值，后续增删字段不重建状态。 */
  fields?: readonly ListSearchField[];
  /** 表格列。 */
  columns: readonly ListColumn<TRow>[];
  /** 取数适配器，与 useListPage 的 fetch 一致，额外带上排序与筛选条件。 */
  fetch: (
    params: TQuery & { page: number; pageSize: number } & ListFetchExtra,
  ) => Promise<ListPageData<TRow>>;
  /** 覆盖字段默认值（例如从路由 query 带进来的条件）。 */
  queryDefaults?: Partial<TQuery>;
  pageSize?: number;
  immediate?: boolean;
  /** 检索区折叠时保留的字段数，默认 3。 */
  collapsedCount?: number;
  /** 列设置 / 视图状态的持久化 key；不传则不持久化（例如多实例共用的页面）。 */
  storageKey?: string;
  /** 工具栏右侧按钮与顺序，默认全部。 */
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
}

export interface UseListSchemaResult<
  TRow extends object,
  TQuery extends object,
> {
  /** use-list-page 的原始返回，页面需要额外能力时可直接用。 */
  listPage: ReturnType<typeof useListPage<TRow, TQuery>>;
  query: TQuery;
  rows: Ref<TRow[]>;
  total: Ref<number>;
  loading: Ref<boolean>;
  searching: Ref<boolean>;
  error: Ref<string | null>;
  page: Ref<number>;
  pageSize: Ref<number>;
  pageCount: ComputedRef<number>;
  search: () => Promise<void>;
  reset: () => Promise<void>;
  refresh: () => Promise<void>;
  changePage: (next: number) => Promise<void>;
  changePageSize: (next: number) => Promise<void>;
  /** 检索区是否已展开（字段级）。 */
  expanded: Ref<boolean>;
  toggleExpanded: () => void;
  /** 检索区是否显示（整块，由工具栏的「检索」按钮控制）。 */
  searchVisible: Ref<boolean>;
  toggleSearchVisible: () => void;
  /** 折叠时按 collapsedCount 截断；展开时返回全部可见字段。 */
  visibleFields: ComputedRef<ListSearchField[]>;
  /** 字段数超过折叠阈值时才有「展开/收起」。 */
  canExpand: ComputedRef<boolean>;
  /** 当前应渲染的列（已按用户顺序排列、过滤 show:false 与隐藏列）。 */
  visibleColumns: ComputedRef<ListColumn<TRow>[]>;
  /** 列设置面板要列出的列（按当前显示顺序，含固定在末尾的「操作」类列）。 */
  configurableColumns: ComputedRef<ListColumn<TRow>[]>;
  isColumnVisible: (prop: string) => boolean;
  /** 该列是否固定：`fixed: 'right'` 或 `hideable: false`，固定列永远排在最后、不可拖动。 */
  isColumnPinned: (prop: string) => boolean;
  toggleColumn: (prop: string) => void;
  /** 列排序：direction 为 -1 前移、1 后移。 */
  moveColumn: (prop: string, direction: -1 | 1) => void;
  canMoveColumn: (prop: string, direction: -1 | 1) => boolean;
  /** 把列拖到目标列的位置（拖拽排序用），targetProp 为落点列。 */
  moveColumnTo: (prop: string, targetProp: string) => void;
  /** 恢复默认的列显隐与顺序。 */
  resetColumns: () => void;
  /** 是否存在可隐藏的列，决定「列设置」入口是否渲染。 */
  canConfigureColumns: ComputedRef<boolean>;
  /** 当前排序条件。 */
  sort: Ref<ListSort | null>;
  /** 点击表头切换排序：升序 → 降序 → 取消。 */
  toggleSort: (prop: string) => void;
  /** 当前筛选条件：列 prop → 选中的值数组。 */
  filters: Ref<Record<string, unknown[]>>;
  setFilter: (prop: string, values: unknown[]) => void;
  clearFilters: (prop?: string) => void;
  /** 表格外观。 */
  density: Ref<ListDensity>;
  setDensity: (next: ListDensity) => void;
  zebra: Ref<boolean>;
  border: Ref<boolean>;
  headerBackground: Ref<boolean>;
  toggleZebra: () => void;
  toggleBorder: () => void;
  toggleHeaderBackground: () => void;
  /** 表格全屏。 */
  fullscreen: Ref<boolean>;
  toggleFullscreen: () => void;
  /** 工具栏按钮（已按配置过滤与排序）。 */
  toolbarActions: ComputedRef<ListToolbarAction[]>;
  /** 分页配置（已补全 pageSize、去重并按数值排序）。 */
  pageSizes: ComputedRef<number[]>;
  paginationAlign: ComputedRef<'left' | 'center' | 'right'>;
  paginationItems: ComputedRef<ListPaginationItem[]>;
}

export function useListSchema<
  TRow extends object = Record<string, unknown>,
  TQuery extends object = Record<string, unknown>,
>(
  options: UseListSchemaOptions<TRow, TQuery>,
): UseListSchemaResult<TRow, TQuery> {
  const fields = options.fields ?? [];
  const visibleSearchFields = fields.filter((field) => !field.hidden);
  const defaults = {
    ...createSearchDefaults(fields),
    ...options.queryDefaults,
  } as TQuery;

  const initialPageSize = options.pageSize ?? 10;
  const storageKey = options.storageKey
    ? `${options.storageKey}${VIEW_STORAGE_SUFFIX}`
    : '';
  const legacyColumnKey = options.storageKey
    ? `${options.storageKey}${LEGACY_COLUMN_STORAGE_SUFFIX}`
    : '';
  const persisted = storageKey
    ? readViewState(storageKey, legacyColumnKey)
    : {};

  /** 排序与筛选是查询条件，先声明，供 fetch 包装读取当前值。 */
  const sort = ref<ListSort | null>(null);
  const filters = ref<Record<string, unknown[]>>({});

  const listPage = useListPage<TRow, TQuery>({
    // 查询前清空值：空串参数发给后端会变成「等于空」而不是「不限」。
    fetch: (params) =>
      options.fetch({
        ...(sanitizeQuery(params) as TQuery & {
          page: number;
          pageSize: number;
        }),
        filters: filters.value,
        sort: sort.value,
      }),
    immediate: options.immediate,
    pageSize: initialPageSize,
    queryDefaults: defaults,
  });

  const expanded = ref(false);
  const collapsedCount = Math.max(
    1,
    options.collapsedCount ?? DEFAULT_COLLAPSED_COUNT,
  );

  const canExpand = computed(() => visibleSearchFields.length > collapsedCount);

  const visibleFields = computed<ListSearchField[]>(() => {
    if (expanded.value || !canExpand.value) return visibleSearchFields;
    return visibleSearchFields.slice(0, collapsedCount);
  });

  function toggleExpanded(): void {
    expanded.value = !expanded.value;
  }

  const searchVisible = ref(true);

  function toggleSearchVisible(): void {
    searchVisible.value = !searchVisible.value;
  }

  /** 列顺序：保存过的顺序优先，未记录的新列按 schema 顺序追加在后面。 */
  const columnOrder = ref<string[]>(
    (persisted.order ?? []).filter((prop) =>
      options.columns.some((column) => column.prop === prop),
    ),
  );
  const hiddenColumns = ref<string[]>(persisted.hidden ?? []);

  /**
   * 固定列：`fixed: 'right'` 或 `hideable: false`（典型是「操作」列）。
   * 固定列永远排在最后，既不参与拖拽排序，也不会被隐藏。
   */
  function isPinnedColumn(column: ListColumn<TRow>): boolean {
    return column.fixed === 'right' || column.hideable === false;
  }

  const orderedColumns = computed<ListColumn<TRow>[]>(() => {
    const pinned = options.columns.filter(isPinnedColumn);
    const movable = options.columns.filter((column) => !isPinnedColumn(column));
    if (columnOrder.value.length === 0) return [...movable, ...pinned];
    const byProp = new Map(movable.map((column) => [column.prop, column]));
    const ordered = columnOrder.value
      .map((prop) => byProp.get(prop))
      .filter((column): column is ListColumn<TRow> => Boolean(column));
    const rest = movable.filter(
      (column) => !columnOrder.value.includes(column.prop),
    );
    return [...ordered, ...rest, ...pinned];
  });

  const density = ref<ListDensity>(
    persisted.density ?? options.table?.density ?? 'default',
  );
  const zebra = ref(persisted.zebra ?? options.table?.zebra ?? false);
  const border = ref(persisted.border ?? options.table?.border ?? false);
  const headerBackground = ref(
    persisted.headerBackground ?? options.table?.headerBackground ?? true,
  );

  if (storageKey) {
    watch(
      [columnOrder, hiddenColumns, density, zebra, border, headerBackground],
      () => {
        writeViewState(storageKey, {
          border: border.value,
          density: density.value,
          headerBackground: headerBackground.value,
          hidden: hiddenColumns.value,
          order: columnOrder.value,
          zebra: zebra.value,
        });
      },
      { deep: true },
    );
  }

  /** 列设置面板列出全部列：可移动列在前，固定列（操作）作为只读项列在最后。 */
  const configurableColumns = computed(() => orderedColumns.value);
  const canConfigureColumns = computed(
    () => configurableColumns.value.length > 0,
  );

  const visibleColumns = computed<ListColumn<TRow>[]>(() =>
    orderedColumns.value.filter(
      (column) =>
        column.show !== false && !hiddenColumns.value.includes(column.prop),
    ),
  );

  function isColumnVisible(prop: string): boolean {
    return !hiddenColumns.value.includes(prop);
  }

  function toggleColumn(prop: string): void {
    const column = options.columns.find((item) => item.prop === prop);
    if (!column || column.hideable === false) return;
    hiddenColumns.value = hiddenColumns.value.includes(prop)
      ? hiddenColumns.value.filter((item) => item !== prop)
      : [...hiddenColumns.value, prop];
  }

  /** 可拖动排序的列顺序（固定列不参与）。 */
  function movableColumnProps(): string[] {
    return orderedColumns.value
      .filter((column) => !isPinnedColumn(column))
      .map((column) => column.prop);
  }

  function moveColumn(prop: string, direction: -1 | 1): void {
    const column = options.columns.find((item) => item.prop === prop);
    if (!column || isPinnedColumn(column)) return;
    const order = movableColumnProps();
    const from = order.indexOf(prop);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= order.length) return;
    const next = [...order];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    columnOrder.value = next;
  }

  /**
   * 拖拽排序：把 prop 放到 targetProp 的位置。
   * 向下拖时落在目标列之后、向上拖时落在目标列之前，与拖拽手势一致。
   * 固定列（操作列）不参与排序，落点或来源是固定列时忽略这次拖拽。
   */
  function moveColumnTo(prop: string, targetProp: string): void {
    if (prop === targetProp) return;
    const columns = new Map(
      orderedColumns.value.map((column) => [column.prop, column]),
    );
    const sourceColumn = columns.get(prop);
    const targetColumn = columns.get(targetProp);
    if (!sourceColumn || !targetColumn) return;
    if (isPinnedColumn(sourceColumn) || isPinnedColumn(targetColumn)) return;
    const order = movableColumnProps();
    const from = order.indexOf(prop);
    const to = order.indexOf(targetProp);
    if (from < 0 || to < 0) return;
    const draggingDown = from < to;
    const next = [...order];
    next.splice(from, 1);
    next.splice(next.indexOf(targetProp) + (draggingDown ? 1 : 0), 0, prop);
    columnOrder.value = next;
  }

  function canMoveColumn(prop: string, direction: -1 | 1): boolean {
    const column = options.columns.find((item) => item.prop === prop);
    if (!column || isPinnedColumn(column)) return false;
    const order = movableColumnProps();
    const from = order.indexOf(prop);
    const to = from + direction;
    return from >= 0 && to >= 0 && to < order.length;
  }

  function resetColumns(): void {
    hiddenColumns.value = [];
    columnOrder.value = [];
  }

  function toggleSort(prop: string): void {
    const column = options.columns.find((item) => item.prop === prop);
    if (!column?.sortable) return;

    const current = sort.value;
    if (!current || current.prop !== prop) {
      sort.value = { order: 'asc', prop };
    } else if (current.order === 'asc') {
      sort.value = { order: 'desc', prop };
    } else {
      sort.value = null;
    }
    // 排序是服务端条件：改完回到第 1 页重新取数。
    void listPage.search();
  }

  function setFilter(prop: string, values: unknown[]): void {
    const column = options.columns.find((item) => item.prop === prop);
    if (!column?.filterable) return;

    const next = { ...filters.value };
    if (values.length === 0) delete next[prop];
    else next[prop] = values;
    filters.value = next;
    void listPage.search();
  }

  function clearFilters(prop?: string): void {
    if (!prop) {
      filters.value = {};
    } else {
      const next = { ...filters.value };
      delete next[prop];
      filters.value = next;
    }
    void listPage.search();
  }

  function setDensity(next: ListDensity): void {
    density.value = next;
  }

  function toggleZebra(): void {
    zebra.value = !zebra.value;
  }

  function toggleBorder(): void {
    border.value = !border.value;
  }

  function toggleHeaderBackground(): void {
    headerBackground.value = !headerBackground.value;
  }

  const fullscreen = ref(false);

  function toggleFullscreen(): void {
    fullscreen.value = !fullscreen.value;
  }

  const toolbarActions = computed<ListToolbarAction[]>(() => {
    const configured = options.toolbar;
    if (!configured) return DEFAULT_TOOLBAR_ACTIONS;
    const seen = new Set<ListToolbarAction>();
    return configured.filter((action) => {
      if (seen.has(action)) return false;
      seen.add(action);
      return true;
    });
  });

  const pageSizes = computed<number[]>(() => {
    const configured = options.pagination?.pageSizes ?? DEFAULT_PAGE_SIZES;
    const sizes = new Set<number>(configured.filter((size) => size > 0));
    sizes.add(initialPageSize);
    return [...sizes].toSorted((a, b) => a - b);
  });

  const paginationAlign = computed(() => options.pagination?.align ?? 'center');

  const paginationItems = computed<ListPaginationItem[]>(() => {
    const configured = options.pagination?.items;
    if (!configured) return DEFAULT_PAGINATION_ITEMS;
    const seen = new Set<ListPaginationItem>();
    return configured.filter((item) => {
      if (seen.has(item)) return false;
      seen.add(item);
      return true;
    });
  });

  return {
    border,
    canConfigureColumns,
    canExpand,
    canMoveColumn,
    changePage: listPage.changePage,
    changePageSize: listPage.changePageSize,
    clearFilters,
    configurableColumns,
    density,
    error: listPage.error,
    expanded,
    filters,
    fullscreen,
    headerBackground,
    isColumnPinned: (prop: string) =>
      options.columns.some(
        (column) => column.prop === prop && isPinnedColumn(column),
      ),
    isColumnVisible,
    listPage,
    loading: listPage.loading,
    moveColumn,
    moveColumnTo,
    page: listPage.page,
    pageCount: listPage.pageCount,
    pageSize: listPage.pageSize,
    pageSizes,
    paginationAlign,
    paginationItems,
    query: listPage.query,
    refresh: listPage.refresh,
    reset: listPage.reset,
    resetColumns,
    rows: listPage.rows,
    search: listPage.search,
    searchVisible,
    searching: listPage.searching,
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
    total: listPage.total,
    visibleColumns,
    visibleFields,
    zebra,
  };
}

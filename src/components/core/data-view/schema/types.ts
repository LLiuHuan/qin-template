/**
 * 列表页 schema：检索字段与表格列的纯数据描述。
 *
 * 逻辑层（use-list-schema）与各 UI 库的渲染层只认这两份类型，因此同一份 schema
 * 可以在 shadcn / Element Plus / Naive UI / Ant Design / TDesign 产物里复用：
 * 换组件库时只替换「渲染层」，页面里的字段与列配置不用改。
 */

/** 检索字段支持的控件类型；渲染层负责映射成目标 UI 库的组件。 */
export type ListSearchFieldType =
  | 'input'
  | 'textarea'
  | 'number'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'switch'
  | 'date'
  | 'daterange'
  | 'datetime'
  | 'datetimerange'
  | 'time'
  | 'cascader'
  | 'tree-select'
  | 'custom';

/** 状态色板，供 status/tag 类型按值取色；各库映射到自己的 tag 类型。 */
export type ListTone = 'danger' | 'info' | 'muted' | 'success' | 'warning';

/** 下拉 / 单选 / 标签等选项的统一结构。 */
export interface ListOption {
  label: string;
  value: string | number | boolean;
  disabled?: boolean;
  /** 仅 status / tag 单元格使用：该值对应的色板。 */
  tone?: ListTone;
}

/** 检索字段配置。 */
export interface ListSearchField {
  /** 查询条件里的键名，同时作为渲染层的唯一标识。 */
  prop: string;
  label: string;
  /** 控件类型，默认 input。 */
  type?: ListSearchFieldType;
  placeholder?: string;
  /** select / radio / checkbox 的候选项。 */
  options?: ListOption[];
  /**
   * 透传给控件的额外属性（clearable、multiple 等）。
   *
   * 目前 naive-ui / TDesign 适配层会原样 `v-bind`；shadcn / element-plus / antd 适配层
   * 只用上面显式声明的配置项，传这里的键会被忽略，需要时请用 `field-<prop>` 插槽。
   */
  attrs?: Record<string, unknown>;
  /** 隐藏该字段；权限不足或本页不需要时可整体裁掉，不参与默认值。 */
  hidden?: boolean;
  /** 默认值；不传时按类型取空值（文本 ''、开关 false、区间/多选 []）。 */
  defaultValue?: unknown;
  /** 占几列（1~4），默认 1；渲染层据此换算栅格宽度。 */
  span?: number;
}

/**
 * 单元格渲染类型，渲染层负责把值渲染成文本、标签、状态点或操作按钮。
 *
 * 这四种是各 UI 库都有稳定对应物的最小集合；图片、开关、日期本地化等特殊展示
 * 用 `formatter` 或 `cell-<prop>` 插槽在页面里实现，避免每个库各写一套又不一致。
 */
export type ListColumnType = 'actions' | 'status' | 'tag' | 'text';

/** 表格列配置。 */
export interface ListColumn<TRow extends object = Record<string, unknown>> {
  /** 取值字段名；操作列可随意取名（如 actions），值不会被展示。 */
  prop: string;
  label: string;
  /** 单元格类型，默认 text。 */
  type?: ListColumnType;
  width?: number | string;
  minWidth?: number | string;
  align?: 'left' | 'center' | 'right';
  /** 固定列，仅支持左右两侧。 */
  fixed?: 'left' | 'right';
  /** 初始是否显示，默认 true；列设置里以它作为默认值。 */
  show?: boolean;
  /** 是否允许用户在列设置里隐藏，默认 true；操作列建议设 false。 */
  hideable?: boolean;
  /** 纯文本格式化；存在同名 cell-<prop> 插槽时插槽优先。 */
  formatter?: (row: TRow, value: unknown) => string;
  /** status / tag 类型的「值 → 文案/色板」映射；filterable 时同时作为筛选项。 */
  options?: ListOption[];
  /** 可排序：点表头在升序 → 降序 → 取消之间循环，条件随查询提交（见 ListFetchExtra）。 */
  sortable?: boolean;
  /** 可筛选：表头下拉多选，选项取 options，条件随查询提交（见 ListFetchExtra）。 */
  filterable?: boolean;
}

/**
 * 表格顶部工具栏上可用的功能按钮，按数组顺序展示。
 * 左侧的自定义按钮由 `toolbar-left` 插槽提供。
 */
export type ListToolbarAction =
  | 'refresh'
  | 'search'
  | 'density'
  | 'fullscreen'
  | 'columns'
  | 'settings';

/** 表格行高。 */
export type ListDensity = 'compact' | 'default' | 'loose';

/** 表格外观的初始状态；用户改动后按 storageKey 记住。 */
export interface ListTableAppearance {
  density?: ListDensity;
  /** 斑马线。 */
  zebra?: boolean;
  /** 竖向边框。 */
  border?: boolean;
  /** 表头背景色。 */
  headerBackground?: boolean;
}

/** 分页器可组合的部件。 */
export type ListPaginationItem =
  | 'total'
  | 'sizes'
  | 'prev'
  | 'pager'
  | 'next'
  | 'jumper';

/** 分页配置：每页条数候选、位置、部件与顺序。 */
export interface ListPaginationConfig {
  /** 每页条数候选，默认 [10, 20, 50, 100]；pageSize 不在其中时会自动补进去。 */
  pageSizes?: number[];
  /** 分页整体位置，默认 center。 */
  align?: 'left' | 'center' | 'right';
  /** 部件与顺序，默认 ['total', 'sizes', 'prev', 'pager', 'next', 'jumper']。 */
  items?: ListPaginationItem[];
}

/** 排序条件：列 prop + 方向。 */
export interface ListSort {
  prop: string;
  order: 'asc' | 'desc';
}

/**
 * 随查询一起提交给 fetch 的附加条件。
 *
 * 排序与筛选是「服务端条件」：切排序、改筛选都会重新请求（页码回到 1）。
 * 不需要时页面直接忽略这两个字段即可。
 */
export interface ListFetchExtra {
  /** 当前排序；未排序时为 null。 */
  sort?: ListSort | null;
  /** 当前筛选：列 prop → 选中的值数组（多选）。 */
  filters?: Record<string, unknown[]>;
}

/** 列表接口返回值：当前页数据 + 总条数（不是当前页条数）。 */
export interface ListPageData<TRow> {
  list: TRow[];
  total: number;
}

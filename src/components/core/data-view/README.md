# 列表页 CRUD 封装

面向「生成项目后直接复用」的四层结构：逻辑层、语义层、每 UI 库适配层、schema 驱动整页。

## 第一层：逻辑层 `src/composables/use-list-page.ts`

与 UI 无关的列表状态机：查询条件、分页、loading、错误、刷新，全部在 composable 里。

```ts
const {
  rows,
  total,
  loading,
  error,
  query,
  page,
  pageSize,
  pageCount,
  search,
  reset,
  refresh,
  changePage,
  changePageSize,
} = useListPage({
  fetch: (params) => BlacklistAPI.list(params), // { list, total }
  queryDefaults: { ip: '', remark: '', status: '0' },
  pageSize: 10,
});

async function save() {
  await api.save();
  await refresh();
} // 增/改/删后保页码刷新
```

- 并发保护：请求序号守卫，旧响应晚回来不会覆盖新结果；作用域销毁（组件卸载）后在途响应同样失效，不再写状态。
- 页码越界自动夹回：末页删空导致 `total` 变小、当前页超出 `pageCount` 时，自动回到最后一页并重取，避免停在空白页。
- 失败时保留上一页数据，`error` 存归一化文案（请求拦截器已统一 toast）。
- 排序等额外参数直接放进 `query`，由 `fetch` 映射成接口字段；`query` 只放可 JSON 序列化的值，`reset()` 按默认值深拷贝恢复并清理多余键。

## 第二层：语义层 `src/components/core/data-view/`

| 组件 | 用途 | 主要插槽 |
| --- | --- | --- |
| `QueryPanel` | 检索区卡片：筛选控件 + 查询/重置 + 右侧动作 + 底部提示 | `default`、`actions`、`extra`、`hint` |
| `TableToolbar` | 列表上方工具栏：标题/描述 + 左侧内容 + 右侧动作 | `default`、`actions` |
| `DataTable` | 表格容器（原生 table 封装，列与单元格由页面提供），支持空态与错误态 | `header`、默认、`empty`、`error` |
| `PaginationBar` | 分页条 | — |
| `DataPanel` / `StatusBadge` | 通用面板 / 状态徽标 | — |

查询/重置通过 `search`、`reset` 事件交回页面，页面直接绑定 `useListPage` 的方法：

```vue
<script setup lang="ts">
import { Input } from '@/components/ui/input';
</script>

<QueryPanel :loading="loading" @search="search" @reset="reset">
  <Input v-model="query.ip" />              <!-- 具体控件由页面/适配层决定 -->
  <template #extra><Button>新增</Button></template>
  <template #hint>支持 IP 与 CIDR 网段</template>
</QueryPanel>
```

`QueryPanel` 的 `extra-align` 默认 `end`（动作靠右）；需要与既有页面「动作紧跟筛选按钮」一致时传 `start`（`blacklist` 就是这样保持原像素）。

传 `#actions` 时内置的「查询/重置」按钮不再渲染，`loading` 不会自动作用到自定义按钮上，需要页面自行绑定（例如 `<Button :disabled="loading">`）。

`DataTable` 的错误态与空态互斥，优先级高于空态；`error` 传 `true` 时展示通用文案（`request.error.unknown`），传字符串时直接展示该文案，点击「重试」emit `retry`：

```vue
<DataTable
  :empty="rows.length === 0"
  :error="error ?? false"
  :loading="loading"
  @retry="refresh"
/>
```

## 第三层：每 UI 库适配层 `src/components/crud/`

第二层组件基于 shadcn-vue。每个产物都用 `src/components/crud/` 这一层做「同一契约、各库实现」，页面只 import 这一层，换库不用改页面：

```ts
import { ListPage } from '@/components/crud';
```

- 基础产物（shadcn）：`src/components/crud/{list-page.vue,index.ts}`，直接建在仓库里。
- 其它库：`templates/<ui>/files/src/components/crud/{list-page.vue,index.ts}`，生成时覆盖基础产物同名文件。
- element 产物额外提供 `query-panel.vue`、`table-toolbar.vue` 的 element-plus 版（第二层组件的同名适配）；其余库目前只覆盖 `list-page.vue`，第二层仍用核心 shadcn 版。
- 该目录在 `oxlint.config.ts` 的 `no-restricted-imports` 里被豁免，可以直接 import 目标 UI 库与 `@/components/ui`。

契约（所有实现必须一致）：props 见「第四层」的表格；插槽 `toolbar-left`、`field-<prop>`、`cell-<prop>`、`actions`、`empty`；事件 `row-click`、`selection-change`。

## 第四层：schema 驱动整页 `ListPage`

用字段/列 schema 描述整页，检索区、表格、分页、列设置、空/错态一次生成。逻辑在 `src/components/core/data-view/schema/`（`useListSchema`，不 import 任何 UI 库），渲染在第三层各库实现里。

```vue
<script setup lang="ts">
import { defineAsyncComponent } from 'vue';

import { ListPage } from '@/components/crud';
import type { ListColumn, ListSearchField } from '@/components/crud';

import BlacklistAPI from '@/api/system/blacklist';

const fields: ListSearchField[] = [
  { prop: 'ip', label: 'IP 地址', type: 'input', placeholder: '支持 CIDR' },
  {
    prop: 'status',
    label: '状态',
    type: 'select',
    options: [
      { label: '正常', value: '0' },
      { label: '封禁', value: '1', tone: 'danger' },
    ],
  },
  { prop: 'onlyEnabled', label: '仅看启用', type: 'switch' },
  { prop: 'createdRange', label: '创建时间', type: 'daterange', span: 2 },
];

const columns: ListColumn[] = [
  { prop: 'ip', label: 'IP 地址', minWidth: 160 },
  { prop: 'status', label: '状态', type: 'status', options: fields[1].options },
  { prop: 'remark', label: '备注', minWidth: 200 },
  { prop: 'createdAt', label: '创建时间', width: 180 },
  {
    prop: 'actions',
    label: '操作',
    type: 'actions',
    width: 120,
    hideable: false,
  },
];

const fetchList = (params: Record<string, unknown>) =>
  BlacklistAPI.list(params as never);
</script>

<template>
  <ListPage
    :columns="columns"
    :fetch="fetchList"
    :fields="fields"
    storage-key="system.blacklist"
  >
    <template #cell-ip="{ value }">
      <code class="text-xs">{{ value }}</code>
    </template>
    <template #actions="{ row }">
      <Button size="sm" variant="ghost" @click="remove(row)">删除</Button>
    </template>
  </ListPage>
</template>
```

`fetch` 收到的是清洗过的查询条件 + `page` / `pageSize`，需返回 `{ list, total }`。注意把返回类型写成 `Promise<{ list: object[]; total: number }>`：页面自定义的接口类型如果没有索引签名，直接当 `list` 会类型不兼容。

### 字段 schema

| 字段 | 说明 |
| --- | --- |
| `prop` / `label` | 查询参数名 / 标签 |
| `type` | `input`、`textarea`、`number`、`select`、`switch`、`date`、`daterange`、`datetime`、`datetimerange`、`time`、`cascader`、`tree-select`、`custom`；未识别的类型按 `input` 渲染 |
| `options` | `select` / `radio` / `tag` / `status` 的选项，`value` 可以是 string / number / boolean，带 `tone` 时决定标签颜色 |
| `placeholder` | 占位符 |
| `attrs` | 透传给控件的属性；目前仅 naive-ui / TDesign 适配层会绑定，其余库请用 `field-<prop>` 插槽 |
| `hidden` | 不参与渲染，也不进默认值 |
| `defaultValue` | 查询条件默认值；不传时按类型给空值（文本 `''`、开关 `false`、区间 `[]`） |
| `span` | 栅格占比 1~4（检索区固定 4 列，窄屏退化为单列） |

### 列 schema

| 字段 | 说明 |
| --- | --- |
| `prop` / `label` | 取值字段 / 表头 |
| `type` | `text`、`tag`、`status`、`actions`（图片/开关/日期本地化等特殊展示用 `formatter` 或 `cell-<prop>` 插槽） |
| `width` / `minWidth` / `align` / `fixed` | 列宽、最小宽、对齐、固定列 |
| `show` / `hideable` | 默认是否显示 / 是否允许在列设置里隐藏（`actions` 列建议 `hideable: false`，同时会被视为固定列） |
| `sortable` | 表头可排序；点击循环 升序 → 降序 → 不排序，排序条件随 `fetch` 的 `sort` 提交（服务端排序） |
| `filterable` | 表头可筛选；筛选项复用 `options`，多选后随 `fetch` 的 `filters` 提交（服务端筛选），面板底部有分割线与「清空筛选」 |
| `formatter(row, value)` | 自定义文本；`options` 命中时优先用选项 label |
| `options` | `tag` / `status` 列的颜色与文案映射，同时作为表头筛选项（与字段选项同结构） |

### 组件 props

六个产物里的 `ListPage` 共用同一份 props / 插槽 / 事件契约，换库不改页面：

| prop | 说明 |
| --- | --- |
| `fields` / `columns` | 检索字段与表格列 schema |
| `fetch` | 取数函数，参数是清洗后的查询条件 + `page` / `pageSize` + `sort` / `filters` |
| `queryDefaults` | 覆盖字段默认值（例如从路由 query 带进来的条件） |
| `pageSize` / `immediate` / `collapsedCount` | 初始每页条数、是否立即取数、折叠时保留的字段数 |
| `storageKey` | 视图状态（列显隐、列顺序、行高、斑马线、边框、表头背景）的持久化 key，不传则不持久化 |
| `rowKey` / `selectable` / `index` | 行唯一键、勾选列、序号列 |
| `toolbar` | `ListToolbarAction[]`，表格功能行的按钮与顺序，取值 `refresh` / `search` / `density` / `fullscreen` / `columns` / `settings`，默认全部 |
| `table` | 外观初值 `{ density, zebra, border, headerBackground }`，用户改动后会记住 |
| `pagination` | `{ pageSizes, align: 'left' \| 'center' \| 'right', items }`，`items` 取值 `total` / `sizes` / `prev` / `pager` / `next` / `jumper`，决定内容与顺序，默认居中 |
| `searchText` / `resetText` / `expandText` / `collapseText` | 检索区四个按钮的文案，缺省用 i18n |

### 行为约定

- 检索：提交前用 `sanitizeQuery` 去掉 `''`、`null`、`undefined`、空数组，保留 `0` 与 `false`；重置回到 `defaultValue` / 类型空值。
- 检索区：标签在控件左侧同一行（右对齐定宽，便于纵向对齐），控件占剩余宽度；
- 折叠：字段多于 `collapsedCount`（默认 3）时折叠；动作组（重置 / 查询 / 展开收起）固定在检索区最后一行的右侧，查询按钮不带图标，按钮高度与控件一致。
- 视图状态：`storageKey` 存在时统一存到 `localStorage` 的 `${storageKey}:view`（`{ border, density, headerBackground, hidden, order, zebra }`），并兼容读取旧版 `${storageKey}:columns`；「恢复默认列」回到 `columns` 的初始 `show` 与声明顺序。
- 排序 / 筛选：都是服务端条件，改动后回到第 1 页并重新取数；表头筛选面板内部点击不会关闭。
- 表头图标：可排序 / 可筛选的列在表头右侧放一组小图标——筛选按钮在前，排序图标固定在最右；两者未激活时都是 `text-muted-foreground` 灰色，激活后切到 `text-primary-text`（可读主色文本，参考 naive-ui）。**整格表头可点**切换升序 → 降序 → 不排序（键盘 Enter / Space 同样生效），筛选按钮 `stopPropagation`，点它不会改变排序。
- 形变图标：排序三态、展开 / 收起、全屏、菜单箭头、树形展开等「原地切换」的图标统一用 `QinMorphIcon`（`morphicons`），图标数据取 `@/components/core/base` 导出的 canonical 常量（`sortMorphIcon`、`chevronDownIcon`、`maximizeIcon` 等），不要用 CSS `rotate` 或直接换 lucide 图标名；`QinMorphIcon` 自己持有 `<path>`，避免 Vue 重渲染把动画帧的 `d` 覆盖回初值。
- 边框：只画单元格之间的内部线（右 + 下），最后一列与最后一行不再画线，避免与外层卡片的边框重叠成双线。
- 列设置：列设置会列出**全部列**，其中固定列（`fixed: 'right'` 或 `hideable: false`，典型是「操作」列）作为只读项排在最后——显示锁图标、勾选框禁用、不参与拖拽与上移 / 下移，`isColumnPinned(prop)` 可查询；可移动列支持拖拽排序（`useColumnDrag` + `moveColumnTo`），拖动后表头与列表顺序同步，上移 / 下移按钮保留作为键盘可达的备用路径；弹层内部点击不关闭。
- 跳页整块（「前往」/「页」文案与页码输入）都用主文字色（不要继承容器里的 muted 灰），暗色下不会被误认成禁用；失焦或回车提交后保留值。
- 分页、并发、错误、页码夹回全部由第一层 `useListPage` 负责，`ListPage` 只是接线。
- 标题、说明、面包屑等页面级内容由页面自己写，`ListPage` 只负责检索区、表格与分页。
- 需要完全自定义单元格时用 `cell-<prop>` 插槽；自定义查询控件用 `field-<prop>` 插槽（作用域参数 `field` / `value` / `setValue`）；表格功能行左侧的自定义按钮用 `toolbar-left` 插槽。
- 列设置里的可拖拽列表左右留出 2px 内边距，避免拖拽高亮环被滚动容器裁掉；每页条数选择器宽度按文案自适应；跳页用各库的数字输入组件（跟随当前页、失焦或回车提交后保留值）。

### 示例页

仓库自带一份完整示例：`src/views/demo/list-page/index.vue`。

- 模板仓库开发期入口：`/demo-list-page`（`src/router/modules/examples.ts`，生成产物时该文件会被 minimal 覆盖掉）。
- 生成产物里的入口：侧边栏「组件演示 → 通用列表页」，即 `/demo/list-page`（路由在 `templates/minimal/files/src/router/modules/demo.ts`）。
- 页面只用 Tailwind 与 `ListPage`，不引用任何 UI 库组件，因此同一份代码在六种产物里由各自的适配层渲染，可以直接照它写新的列表页。

## 下拉与过渡

- 下拉面板不做进入/退出动画，触发器也不做颜色过渡：渐显会让面板半透明期间透出页面底色（表现为「打开时闪一下底色」），底色的渐变同样会被看成闪烁。
- 适配层如需动效，优先用不改变颜色/透明度的方式（例如位移），避免逐帧插值出「半透明中间态」。
- 下拉的选中项常驻一层底色（`data-[state=checked]:bg-accent`），`focus:bg-accent-hover` 只作用于未选中项：reka-ui 打开面板时先把焦点放到选中项、随后焦点又被触发器抢回去，只靠 `:focus` 画底色会让选中项的底色闪一下再消失。

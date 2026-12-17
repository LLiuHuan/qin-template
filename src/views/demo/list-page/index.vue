<!--
  通用列表页演示（`@/components/crud` 的 ListPage）

  这一页只写 schema 与取数函数，不写任何检索控件、表格列、分页、列设置的模板：
  - 检索区、表格、分页、列设置由 ListPage 渲染，具体控件来自当前产物的组件库
    （shadcn / element-plus / naive-ui / ant-design-vue / antdv-next / TDesign）；
  - 查询条件清洗、分页夹回、检索区折叠、列显隐持久化在
    `@/components/core/data-view/schema` 的 useListSchema 里，与 UI 无关。

  所以同一份页面代码在任意组件库产物里都能跑，换库时只替换 ListPage 的实现
  （生成器用 `templates/<ui>/files/src/components/crud/` 覆盖）。

  页面本身不依赖任何 UI 库：需要完全自定义的地方用 `cell-<prop>` / `actions` 插槽，
  插槽里的内容只用 Tailwind 类，不引入具体组件库组件。
-->
<script setup lang="ts">
import { computed, ref } from 'vue';

import { ListPage } from '@/components/crud';
import type {
  ListColumn,
  ListOption,
  ListSearchField,
  ListSort,
} from '@/components/crud';

defineOptions({ name: 'DemoListPage' });

interface DemoRow {
  id: number;
  name: string;
  role: string;
  status: number;
  score: number;
  createdAt: string;
}

const roleOptions: ListOption[] = [
  { label: '管理员', value: 'admin' },
  { label: '编辑', value: 'editor', tone: 'info' },
  { label: '访客', value: 'viewer', tone: 'muted' },
];

const statusOptions: ListOption[] = [
  { label: '启用', value: 1, tone: 'success' },
  { label: '禁用', value: 0, tone: 'danger' },
];

/** 检索 schema：字段顺序即渲染顺序，span 是 4 列栅格里的占位。 */
const fields: ListSearchField[] = [
  { prop: 'keyword', label: '关键字', placeholder: '姓名或 ID' },
  { prop: 'role', label: '角色', type: 'select', options: roleOptions },
  { prop: 'status', label: '状态', type: 'select', options: statusOptions },
  { prop: 'enabledOnly', label: '只看启用', type: 'switch' },
  { prop: 'createdRange', label: '创建时间', type: 'daterange', span: 2 },
];

/**
 * 列 schema：type 决定单元格渲染方式。
 * 固定列（`fixed: 'right'` 或 `hideable: false`）在列设置里会作为只读项锁在最后，
 * 不可拖动、不可隐藏 —— 这里的「操作」列就是这种列。
 */
const columns: ListColumn[] = [
  { prop: 'id', label: 'ID', sortable: true, width: 72 },
  { prop: 'name', label: '姓名', minWidth: 160 },
  {
    prop: 'role',
    label: '角色',
    type: 'tag',
    filterable: true,
    options: roleOptions,
    width: 120,
  },
  {
    prop: 'status',
    label: '状态',
    type: 'status',
    filterable: true,
    options: statusOptions,
    width: 100,
  },
  {
    prop: 'score',
    label: '积分',
    sortable: true,
    width: 100,
    align: 'right',
    formatter: (_row, value) => Number(value ?? 0).toFixed(1),
  },
  { prop: 'createdAt', label: '创建时间', sortable: true, width: 160 },
  {
    prop: 'actions',
    label: '操作',
    type: 'actions',
    width: 140,
    hideable: false,
  },
];

const ROLES = ['admin', 'editor', 'viewer'];

const allRows: DemoRow[] = Array.from({ length: 57 }, (_, index) => {
  const id = index + 1;
  const month = String((index % 12) + 1).padStart(2, '0');
  const day = String((index % 27) + 1).padStart(2, '0');

  return {
    createdAt: `2025-${month}-${day} 10:00:00`,
    id,
    name: `用户 ${id}`,
    role: ROLES[index % ROLES.length],
    score: Math.round(((index * 37) % 1000) / 10) / 1.7,
    // 每 3 行有 1 行禁用，方便验证状态筛选
    status: index % 3 === 0 ? 0 : 1,
  };
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function toText(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

/** 日期区间统一取前 10 位比较：各库产出的值可能带时分秒或时间戳。 */
function toDay(value: unknown): string {
  if (Array.isArray(value)) return '';
  if (typeof value === 'number') {
    return new Date(value).toISOString().slice(0, 10);
  }

  return toText(value).slice(0, 10);
}

/** 按列 prop 比较：数字直接相减，其余按字符串比较。 */
function compareBy(rowA: DemoRow, rowB: DemoRow, prop: string): number {
  const left = rowA[prop as keyof DemoRow];
  const right = rowB[prop as keyof DemoRow];
  if (typeof left === 'number' && typeof right === 'number')
    return left - right;
  return String(left).localeCompare(String(right));
}

async function fetchRows(params: Record<string, unknown>) {
  await sleep(180);

  const keyword = toText(params.keyword).trim().toLowerCase();
  const role = toText(params.role);
  const status = toText(params.status);
  const enabledOnly = params.enabledOnly === true;
  const range = Array.isArray(params.createdRange) ? params.createdRange : [];
  const from = toDay(range[0]);
  const to = toDay(range[1]);

  const list = allRows.filter((row) => {
    if (
      keyword &&
      !row.name.toLowerCase().includes(keyword) &&
      !String(row.id).includes(keyword)
    ) {
      return false;
    }
    if (role && row.role !== role) return false;
    if (status !== '' && row.status !== Number(status)) return false;
    if (enabledOnly && row.status !== 1) return false;
    if (from && row.createdAt.slice(0, 10) < from) return false;
    if (to && row.createdAt.slice(0, 10) > to) return false;

    return true;
  });

  // 表头筛选：列 prop → 选中的值数组，与检索条件叠加。
  const filters = (params.filters ?? {}) as Record<string, unknown[]>;
  const filtered = list.filter((row) =>
    Object.entries(filters).every(([prop, values]) => {
      if (values.length === 0) return true;
      const value = row[prop as keyof DemoRow];
      return values.some((item) => String(item) === String(value));
    }),
  );

  // 表头排序：服务端条件，未排序时保持原始顺序。
  const sort = params.sort as ListSort | null | undefined;
  if (sort) {
    const direction = sort.order === 'asc' ? 1 : -1;
    filtered.sort((rowA, rowB) => compareBy(rowA, rowB, sort.prop) * direction);
  }

  const page = Number(params.page ?? 1);
  const pageSize = Number(params.pageSize ?? 10);
  const start = (page - 1) * pageSize;

  return {
    list: filtered.slice(start, start + pageSize),
    total: filtered.length,
  };
}

const selectedCount = ref(0);
const lastAction = ref('');

const hint = computed(() =>
  lastAction.value
    ? `已选 ${selectedCount.value} 行 · 最近操作：${lastAction.value}`
    : `已选 ${selectedCount.value} 行`,
);

function handleSelectionChange(rows: unknown[]): void {
  selectedCount.value = rows.length;
}

function edit(row: Record<string, unknown>): void {
  lastAction.value = `编辑 ${String(row.name)}`;
}

function remove(row: Record<string, unknown>): void {
  lastAction.value = `删除 ${String(row.name)}`;
}
</script>

<template>
  <div class="space-y-4">
    <!-- 标题与描述属于页面自身的内容，ListPage 只负责检索区、表格与分页。 -->
    <div class="flex flex-wrap items-end justify-between gap-2">
      <div class="space-y-1">
        <h1 class="text-lg font-semibold">通用列表页</h1>
        <p class="text-muted-foreground text-xs">
          一份 schema 同时描述检索字段与表格列；检索、分页、列设置由 ListPage
          按当前组件库渲染。
        </p>
      </div>
      <span class="text-muted-foreground text-xs">{{ hint }}</span>
    </div>

    <ListPage
      :columns="columns"
      :fetch="fetchRows"
      :fields="fields"
      index
      selectable
      storage-key="demo.list-page"
      @selection-change="handleSelectionChange"
    >
      <!-- 表格功能行左侧的自定义按钮：右侧的刷新/检索/布局/全屏/列设置/设置由 ListPage 渲染。 -->
      <template #toolbar-left>
        <!--
          这里的两个按钮是演示原生 button，必须用 important 变体（Tailwind 4 后缀 `!`）：
          antd 的 dist/reset.css 是未分层 CSS，`button { color: inherit; font-size: inherit;
          line-height: inherit }` 会压过 Tailwind 分层里的 text-* 工具类，导致主色按钮的
          文字变成继承色（亮色下近黑）、字号变大。加 `!` 后各 UI 库下表现一致。
        -->
        <button
          class="bg-primary text-primary-foreground! cursor-pointer rounded-md px-3 py-1.5 text-xs!"
          type="button"
          @click="lastAction = '新增'"
        >
          新增
        </button>
        <button
          class="border-border text-foreground! cursor-pointer rounded-md border px-3 py-1.5 text-xs!"
          type="button"
          @click="lastAction = '批量删除'"
        >
          批量删除
        </button>
      </template>

      <template #cell-name="{ row }">
        <div class="flex items-center gap-2">
          <span
            class="bg-primary/10 text-primary-text grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-medium"
          >
            {{ String(row.name).slice(-1) }}
          </span>
          <span class="truncate">{{ String(row.name) }}</span>
        </div>
      </template>

      <template #actions="{ row }">
        <div class="flex items-center gap-3">
          <button
            class="text-primary-text cursor-pointer text-xs hover:underline"
            type="button"
            @click.stop="edit(row)"
          >
            编辑
          </button>
          <button
            class="text-destructive cursor-pointer text-xs hover:underline"
            type="button"
            @click.stop="remove(row)"
          >
            删除
          </button>
        </div>
      </template>
    </ListPage>
  </div>
</template>

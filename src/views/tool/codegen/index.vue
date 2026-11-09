<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import CodegenAPI, { CodegenStatus, CodegenType } from '@/api/core/codegen';
import MenuAPI from '@/api/core/menu';
import type { MenuOptionNode } from '@/api/core/menu';
import type {
  CodegenColumn,
  CodegenFile,
  CodegenOptions,
  CodegenPlan,
  CodegenSelectOption,
  CodegenTableOption,
} from '@/api/core/codegen';
import { notify, QinIcon } from '@/components/core/base';
import { AccessControl } from '@/components/core/base/access-control';
import {
  DataPanel,
  DataTable,
  PaginationBar,
  StatusBadge,
} from '@/components/core/data-view';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { $t } from '@/locales';

defineOptions({ name: 'ToolCodegenPage' });

interface CodegenFormState {
  addonName: string;
  daoName: string;
  dbName: string;
  genTemplate: number;
  genType: number;
  id: number;
  menuPid: number;
  menuSort: number;
  runDao: boolean;
  runService: boolean;
  status: number;
  tableComment: string;
  tableName: string;
  varName: string;
}

const loading = ref(false);
const submitting = ref(false);
const previewing = ref(false);
const building = ref(false);

const rows = ref<CodegenPlan[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({
  genType: '0',
  status: '0',
  varName: '',
  tableName: '',
});

const options = ref<CodegenOptions>();
const menuOptions = ref<MenuOptionNode[]>([]);
const tables = ref<CodegenTableOption[]>([]);
const columns = ref<CodegenColumn[]>([]);

const dialogVisible = ref(false);
const form = reactive<CodegenFormState>(createEmptyForm());
const isEditing = computed(() => form.id > 0);

const previewVisible = ref(false);
const previewFiles = ref<{ content: string; path: string }[]>([]);
const activeFile = ref('');

const deleteVisible = ref(false);
const deleteTarget = ref<CodegenPlan>();

function createEmptyForm(): CodegenFormState {
  return {
    addonName: '',
    daoName: '',
    dbName: '',
    genTemplate: 0,
    genType: CodegenType.Curd,
    id: 0,
    menuPid: 0,
    menuSort: 900,
    runDao: false,
    runService: false,
    status: CodegenStatus.Wait,
    tableComment: '',
    tableName: '',
    varName: '',
  };
}

function formatTimestamp(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (input: number): string => String(input).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function typeLabel(value: number): string {
  return (
    options.value?.genType.find((item) => item.value === value)?.label ??
    String(value)
  );
}

function statusLabel(value: number): string {
  switch (value) {
    case CodegenStatus.Ok: {
      return $t('toolCodegen.statusOk');
    }
    case CodegenStatus.Fail: {
      return $t('toolCodegen.statusFail');
    }
    default: {
      return $t('toolCodegen.statusWait');
    }
  }
}

function statusTone(value: number): 'danger' | 'success' | 'warning' {
  switch (value) {
    case CodegenStatus.Ok: {
      return 'success';
    }
    case CodegenStatus.Fail: {
      return 'danger';
    }
    default: {
      return 'warning';
    }
  }
}

/** 当前生成类型下可选的模板；后端用模板下标定位配置。 */
const templateOptions = computed(
  () =>
    options.value?.genType.find((item) => item.value === form.genType)
      ?.templates ?? [],
);

/** 父级菜单选项按层级展开，缩进让树形关系在普通下拉里仍然可读。 */
const flatMenuOptions = computed(() => {
  const result: { label: string; value: number }[] = [];
  const walk = (nodes: MenuOptionNode[], depth: number): void => {
    for (const node of nodes) {
      result.push({
        label: `${'— '.repeat(depth)}${node.label}`,
        value: node.value,
      });
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(menuOptions.value, 0);
  return result;
});

const dbOptions = computed<CodegenSelectOption[]>(
  () => options.value?.db ?? [],
);

const addonOptions = computed<CodegenSelectOption[]>(
  () => options.value?.addons ?? [],
);

const formModeOptions = computed(() => options.value?.formMode ?? []);
const whereModeOptions = computed(() => options.value?.whereMode ?? []);

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const genType = Number(filters.genType);
    const status = Number(filters.status);
    const result = await CodegenAPI.getPlanListApi({
      ...(genType === 0 ? {} : { genType }),
      ...(status === 0 ? {} : { status }),
      page: page.value,
      pageSize: pageSize.value,
      tableName: filters.tableName,
      varName: filters.varName,
    });
    rows.value = result.list;
    totalCount.value = result.totalCount;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  try {
    options.value = await CodegenAPI.getOptionsApi();
  } catch {
    // 选项加载失败时页面仍可展示列表，但无法新建方案。
  }
}

/** 菜单父级选项需要额外的菜单权限；读取失败时只保留根级选项。 */
async function loadMenuOptions(): Promise<void> {
  try {
    menuOptions.value = await MenuAPI.getMenuOptionsApi();
  } catch {
    menuOptions.value = [];
  }
}

/** options 既可能是对象，也可能是历史方案里保存的 JSON 文本。 */
function readPlanOptions(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }
  return {};
}

async function loadTables(dbName: string): Promise<void> {
  if (!dbName) {
    tables.value = [];
    return;
  }
  try {
    tables.value = await CodegenAPI.getTablesApi(dbName);
  } catch {
    tables.value = [];
  }
}

async function loadColumnAttrs(): Promise<void> {
  if (!form.dbName || !form.tableName) {
    columns.value = [];
    return;
  }
  try {
    columns.value = await CodegenAPI.getColumnAttrsApi(
      form.dbName,
      form.tableName,
    );
  } catch {
    columns.value = [];
  }
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  filters.genType = '0';
  filters.status = '0';
  filters.varName = '';
  filters.tableName = '';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function applyDefaultTemplate(): void {
  const first = templateOptions.value[0];
  form.genTemplate = first ? Number(first.value) : 0;
}

async function openCreate(): Promise<void> {
  Object.assign(form, createEmptyForm(), {
    dbName: String(dbOptions.value[0]?.value ?? ''),
  });
  columns.value = [];
  applyDefaultTemplate();
  await loadTables(form.dbName);
  dialogVisible.value = true;
}

async function openEdit(row: CodegenPlan): Promise<void> {
  try {
    const detail = await CodegenAPI.getPlanDetailApi(row.id);
    Object.assign(form, {
      addonName: detail.addonName ?? '',
      daoName: detail.daoName ?? '',
      dbName: detail.dbName ?? '',
      genTemplate: detail.genTemplate ?? 0,
      genType: detail.genType ?? CodegenType.Curd,
      id: detail.id,
      status: detail.status ?? CodegenStatus.Wait,
      tableComment: detail.tableComment ?? '',
      tableName: detail.tableName ?? '',
      varName: detail.varName ?? '',
    } satisfies Omit<
      CodegenFormState,
      'menuPid' | 'menuSort' | 'runDao' | 'runService'
    >);
    const stored = readPlanOptions(detail.options);
    const storedMenu = (stored.menu ?? {}) as { pid?: number; sort?: number };
    const storedOps = Array.isArray(stored.autoOps)
      ? (stored.autoOps as string[])
      : [];
    form.menuPid = Number(storedMenu.pid ?? 0);
    form.menuSort = Number(storedMenu.sort ?? 900);
    form.runDao = storedOps.includes('runDao');
    form.runService = storedOps.includes('runService');
    columns.value = normalizeColumns(detail.masterColumns);
    await loadTables(form.dbName);
    // 已保存方案必须保留原有字段属性，只有缺失时才回表重建，避免覆盖用户配置。
    if (columns.value.length === 0) await loadColumnAttrs();
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
  }
}

/** masterColumns 既可能是数组，也可能是数据库返回的 JSON 文本。 */
function normalizeColumns(value: unknown): CodegenColumn[] {
  if (Array.isArray(value)) return value as CodegenColumn[];
  if (typeof value === 'string' && value.trim() !== '') {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? (parsed as CodegenColumn[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function onTypeChange(value: unknown): void {
  form.genType = Number(value ?? 0);
  applyDefaultTemplate();
}

async function onDbChange(value: unknown): Promise<void> {
  const dbName = String(value ?? '');
  form.dbName = dbName;
  form.tableName = '';
  form.tableComment = '';
  form.daoName = '';
  columns.value = [];
  await loadTables(dbName);
}

async function onTableChange(value: unknown): Promise<void> {
  const tableName = String(value ?? '');
  form.tableName = tableName;
  const table = tables.value.find((item) => item.value === tableName);
  if (table) {
    form.varName = table.defVarName;
    form.daoName = table.daoName;
    form.tableComment = table.defTableComment;
  }
  await loadColumnAttrs();
}

function validateForm(): boolean {
  if (!/^[a-zA-Z][a-zA-Z0-9_]{1,23}$/.test(form.varName)) {
    notify($t('toolCodegen.varNameInvalid'));
    return false;
  }
  if (!form.dbName || !form.tableName || !form.tableComment.trim()) {
    notify($t('toolCodegen.requiredHint'));
    return false;
  }
  return true;
}

function buildPayload(): Partial<CodegenPlan> {
  return {
    ...(form.id > 0 ? { id: form.id } : {}),
    addonName: form.addonName,
    daoName: form.daoName,
    dbName: form.dbName,
    genTemplate: form.genTemplate,
    genType: form.genType,
    masterColumns: columns.value,
    // 生成器用这些操作集合决定是否产出编辑/删除/详情/状态端点；
    // 不传会让生成结果退化成“只有列表”的只读模块。
    // These option sets decide whether edit/delete/detail/status endpoints exist;
    // omitting them degrades the generated module into a read-only list.
    options: {
      autoOps: [
        'genMenuPermissions',
        ...(form.runDao ? ['runDao'] : []),
        ...(form.runService ? ['runService'] : []),
      ],
      columnOps: ['check', 'edit', 'del', 'view', 'status'],
      headOps: ['add', 'batchDel', 'export'],
      menu: { pid: form.menuPid, sort: form.menuSort },
      presetStep: { formGridCols: 2 },
    },
    status: form.status,
    tableComment: form.tableComment,
    tableName: form.tableName,
    varName: form.varName,
  };
}

async function submitForm(): Promise<void> {
  if (!validateForm()) return;
  submitting.value = true;
  try {
    await CodegenAPI.savePlanApi(buildPayload());
    notify($t('toolCodegen.saved'));
    dialogVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    submitting.value = false;
  }
}

async function openPreview(row?: CodegenPlan): Promise<void> {
  previewing.value = true;
  try {
    let payload: Partial<CodegenPlan>;
    if (row) {
      const detail = await CodegenAPI.getPlanDetailApi(row.id);
      payload = {
        ...detail,
        masterColumns: normalizeColumns(detail.masterColumns),
      };
    } else {
      if (!validateForm()) return;
      payload = buildPayload();
    }
    const result = await CodegenAPI.previewApi(payload);
    const views = result?.views ?? {};
    previewFiles.value = Object.keys(views)
      .toSorted()
      .map((path) => {
        const file = views[path] as CodegenFile;
        return { content: file?.content ?? '', path: file?.path ?? path };
      });
    activeFile.value = previewFiles.value[0]?.path ?? '';
    previewVisible.value = true;
  } catch {
    // 请求拦截器已经统一提示错误；模板未配置时后端会返回可读的配置错误。
  } finally {
    previewing.value = false;
  }
}

const activeFileContent = computed(
  () =>
    previewFiles.value.find((file) => file.path === activeFile.value)
      ?.content ?? '',
);

async function buildPlan(row: CodegenPlan): Promise<void> {
  building.value = true;
  try {
    const detail = await CodegenAPI.getPlanDetailApi(row.id);
    const result = await CodegenAPI.buildApi({
      ...detail,
      masterColumns: normalizeColumns(detail.masterColumns),
    });
    notify(result?.note || $t('toolCodegen.built'));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    building.value = false;
  }
}

function requestDelete(row: CodegenPlan): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  deleteVisible.value = false;
  deleteTarget.value = undefined;
  if (!target) return;
  try {
    await CodegenAPI.deletePlanApi(target.id);
    notify($t('toolCodegen.deleted'));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

/** 只有布尔类型的生成属性可以就地切换，字符串属性走各自的下拉框。 */
type BooleanColumnKey =
  | 'isEdit'
  | 'isExport'
  | 'isList'
  | 'isQuery'
  | 'isSort'
  | 'required'
  | 'unique';

function toggleColumn(column: CodegenColumn, key: BooleanColumnKey): void {
  column[key] = !column[key];
}

onMounted(async () => {
  await Promise.all([loadOptions(), loadMenuOptions()]);
  await loadList();
});
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('toolCodegen.genType') }}
          </span>
          <Select v-model="filters.genType">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{ $t('toolCodegen.all') }}</SelectItem>
              <SelectItem
                v-for="item in options?.genType ?? []"
                :key="item.value"
                :value="String(item.value)"
              >
                {{ item.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('toolCodegen.status') }}
          </span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{ $t('toolCodegen.all') }}</SelectItem>
              <SelectItem value="1">{{
                $t('toolCodegen.statusOk')
              }}</SelectItem>
              <SelectItem value="2">
                {{ $t('toolCodegen.statusWait') }}
              </SelectItem>
              <SelectItem value="3">
                {{ $t('toolCodegen.statusFail') }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('toolCodegen.varName') }}
          </span>
          <Input v-model="filters.varName" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('toolCodegen.tableName') }}
          </span>
          <Input v-model="filters.tableName" class="h-9 w-44" />
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('toolCodegen.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('toolCodegen.reset') }}
          </Button>
        </div>
        <AccessControl :codes="['sys:codegen:edit']" class="ml-auto">
          <Button type="button" @click="openCreate">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('toolCodegen.create') }}
          </Button>
        </AccessControl>
      </form>

      <p class="text-muted-foreground px-4 pb-3 text-xs leading-5">
        {{ $t('toolCodegen.devHint') }}
      </p>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('toolCodegen.empty')"
      :loading="loading"
      min-width="64rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('toolCodegen.varName') }}</th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('toolCodegen.genType') }}
        </th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('toolCodegen.tableName') }}
        </th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('toolCodegen.tableComment') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('toolCodegen.dbName') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('toolCodegen.status') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('toolCodegen.updatedAt') }}
        </th>
        <th class="w-44 px-4 py-2.5 text-right font-medium">
          {{ $t('toolCodegen.actions') }}
        </th>
      </template>

      <tr
        v-for="row in rows"
        :key="row.id"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-2.5">
          <span class="font-mono text-xs">{{ row.varName }}</span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ typeLabel(row.genType) }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 font-mono text-xs">
          {{ row.tableName }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ row.tableComment }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5">{{ row.dbName }}</td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="statusTone(row.status)" dot>
            {{ statusLabel(row.status) }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatTimestamp(row.updatedAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:codegen:view']">
              <Button
                :aria-label="$t('toolCodegen.preview')"
                size="icon-sm"
                :title="$t('toolCodegen.preview')"
                type="button"
                variant="ghost"
                @click="openPreview(row)"
              >
                <QinIcon class="size-4" icon="lucide:eye" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:codegen:edit']">
              <Button
                :aria-label="$t('common.edit')"
                size="icon-sm"
                :title="$t('common.edit')"
                type="button"
                variant="ghost"
                @click="openEdit(row)"
              >
                <QinIcon class="size-4" icon="lucide:pencil" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:codegen:build']">
              <Button
                :aria-label="$t('toolCodegen.build')"
                :disabled="building"
                size="icon-sm"
                :title="$t('toolCodegen.build')"
                type="button"
                variant="ghost"
                @click="buildPlan(row)"
              >
                <QinIcon class="size-4" icon="lucide:hammer" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:codegen:delete']">
              <Button
                :aria-label="$t('common.delete')"
                class="text-muted-foreground hover:text-destructive"
                size="icon-sm"
                :title="$t('common.delete')"
                type="button"
                variant="ghost"
                @click="requestDelete(row)"
              >
                <QinIcon class="size-4" icon="lucide:trash-2" />
              </Button>
            </AccessControl>
          </div>
        </td>
      </tr>

      <template #footer>
        <PaginationBar
          :disabled="loading"
          :page="page"
          :page-size="pageSize"
          :summary="$t('toolCodegen.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="max-h-[90vh] overflow-y-auto sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>
            {{ isEditing ? $t('toolCodegen.edit') : $t('toolCodegen.create') }}
          </DialogTitle>
          <DialogDescription>
            {{ $t('toolCodegen.formHint') }}
          </DialogDescription>
        </DialogHeader>

        <form class="space-y-5" @submit.prevent="submitForm">
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.genType') }}
              </span>
              <Select
                :model-value="String(form.genType)"
                @update:model-value="onTypeChange"
              >
                <SelectTrigger class="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="item in options?.genType ?? []"
                    :key="item.value"
                    :value="String(item.value)"
                  >
                    {{ item.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.genTemplate') }}
              </span>
              <Select
                :model-value="String(form.genTemplate)"
                @update:model-value="
                  (value) => (form.genTemplate = Number(value))
                "
              >
                <SelectTrigger class="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="item in templateOptions"
                    :key="String(item.value)"
                    :value="String(item.value)"
                  >
                    {{ item.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.dbName') }}
              </span>
              <Select
                :model-value="form.dbName"
                @update:model-value="onDbChange"
              >
                <SelectTrigger class="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="item in dbOptions"
                    :key="String(item.value)"
                    :value="String(item.value)"
                  >
                    {{ item.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.tableName') }}
              </span>
              <Select
                :model-value="form.tableName"
                @update:model-value="onTableChange"
              >
                <SelectTrigger class="h-9">
                  <SelectValue
                    :placeholder="$t('toolCodegen.tablePlaceholder')"
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="item in tables"
                    :key="item.value"
                    :value="item.value"
                  >
                    {{ item.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.varName') }}
              </span>
              <Input
                v-model="form.varName"
                class="h-9 font-mono text-xs"
                maxlength="24"
                placeholder="SysExample"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.tableComment') }}
              </span>
              <Input v-model="form.tableComment" class="h-9" maxlength="64" />
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.daoName') }}
              </span>
              <Input
                v-model="form.daoName"
                class="h-9 font-mono text-xs"
                placeholder="q_sys_example"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.addonName') }}
              </span>
              <Select
                :model-value="form.addonName || 'none'"
                @update:model-value="
                  (value) =>
                    (form.addonName =
                      value === 'none' ? '' : String(value ?? ''))
                "
              >
                <SelectTrigger class="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    {{ $t('toolCodegen.noAddon') }}
                  </SelectItem>
                  <SelectItem
                    v-for="item in addonOptions"
                    :key="String(item.value)"
                    :value="String(item.value)"
                  >
                    {{ item.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.status') }}
              </span>
              <Select
                :model-value="String(form.status)"
                @update:model-value="(value) => (form.status = Number(value))"
              >
                <SelectTrigger class="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2">
                    {{ $t('toolCodegen.statusWait') }}
                  </SelectItem>
                  <SelectItem value="1">
                    {{ $t('toolCodegen.statusOk') }}
                  </SelectItem>
                  <SelectItem value="3">
                    {{ $t('toolCodegen.statusFail') }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.menuParent') }}
              </span>
              <Select
                :model-value="String(form.menuPid)"
                @update:model-value="
                  (value) => (form.menuPid = Number(value ?? 0))
                "
              >
                <SelectTrigger class="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">
                    {{ $t('toolCodegen.menuRoot') }}
                  </SelectItem>
                  <SelectItem
                    v-for="item in flatMenuOptions"
                    :key="item.value"
                    :value="String(item.value)"
                  >
                    {{ item.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolCodegen.menuSort') }}
              </span>
              <Input
                :model-value="String(form.menuSort)"
                class="h-9"
                type="number"
                @update:model-value="
                  (value) => (form.menuSort = Number(value) || 0)
                "
              />
            </label>

            <div
              class="flex flex-wrap items-center gap-6 text-sm sm:col-span-2 lg:col-span-4"
            >
              <label class="flex items-center gap-2">
                <Checkbox
                  :model-value="form.runDao"
                  @update:model-value="
                    (value) => (form.runDao = value === true)
                  "
                />
                <span>{{ $t('toolCodegen.runDao') }}</span>
                <span class="text-muted-foreground text-xs">
                  {{ $t('toolCodegen.runDaoHint') }}
                </span>
              </label>
              <label class="flex items-center gap-2">
                <Checkbox
                  :model-value="form.runService"
                  @update:model-value="
                    (value) => (form.runService = value === true)
                  "
                />
                <span>{{ $t('toolCodegen.runService') }}</span>
                <span class="text-muted-foreground text-xs">
                  {{ $t('toolCodegen.runServiceHint') }}
                </span>
              </label>
            </div>
          </div>

          <div>
            <div class="mb-2 flex items-center justify-between gap-3">
              <h3 class="text-sm font-semibold">
                {{ $t('toolCodegen.columns') }}
              </h3>
              <span class="text-muted-foreground text-xs">
                {{ $t('toolCodegen.columnsHint') }}
              </span>
            </div>

            <div class="border-border overflow-x-auto rounded-lg border">
              <table class="w-full text-xs" style="min-width: 72rem">
                <thead class="bg-muted/40 text-muted-foreground text-left">
                  <tr>
                    <th class="px-2 py-2 font-medium">
                      {{ $t('toolCodegen.columnName') }}
                    </th>
                    <th class="px-2 py-2 font-medium">
                      {{ $t('toolCodegen.columnDc') }}
                    </th>
                    <th class="px-2 py-2 font-medium">
                      {{ $t('toolCodegen.columnType') }}
                    </th>
                    <th class="px-2 py-2 text-center font-medium">
                      {{ $t('toolCodegen.isList') }}
                    </th>
                    <th class="px-2 py-2 text-center font-medium">
                      {{ $t('toolCodegen.isEdit') }}
                    </th>
                    <th class="px-2 py-2 text-center font-medium">
                      {{ $t('toolCodegen.isQuery') }}
                    </th>
                    <th class="px-2 py-2 text-center font-medium">
                      {{ $t('toolCodegen.isExport') }}
                    </th>
                    <th class="px-2 py-2 text-center font-medium">
                      {{ $t('toolCodegen.isSort') }}
                    </th>
                    <th class="px-2 py-2 text-center font-medium">
                      {{ $t('toolCodegen.required') }}
                    </th>
                    <th class="px-2 py-2 font-medium">
                      {{ $t('toolCodegen.queryWhere') }}
                    </th>
                    <th class="px-2 py-2 font-medium">
                      {{ $t('toolCodegen.formMode') }}
                    </th>
                    <th class="px-2 py-2 font-medium">
                      {{ $t('toolCodegen.width') }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="column in columns"
                    :key="column.name"
                    class="border-border/60 border-t"
                  >
                    <td class="px-2 py-1.5 font-mono">{{ column.name }}</td>
                    <td class="text-muted-foreground px-2 py-1.5">
                      {{ column.dc }}
                    </td>
                    <td class="text-muted-foreground px-2 py-1.5 font-mono">
                      {{ column.dataType }}
                    </td>
                    <td class="px-2 py-1.5 text-center">
                      <Checkbox
                        :model-value="column.isList"
                        @update:model-value="toggleColumn(column, 'isList')"
                      />
                    </td>
                    <td class="px-2 py-1.5 text-center">
                      <Checkbox
                        :model-value="column.isEdit"
                        @update:model-value="toggleColumn(column, 'isEdit')"
                      />
                    </td>
                    <td class="px-2 py-1.5 text-center">
                      <Checkbox
                        :model-value="column.isQuery"
                        @update:model-value="toggleColumn(column, 'isQuery')"
                      />
                    </td>
                    <td class="px-2 py-1.5 text-center">
                      <Checkbox
                        :model-value="column.isExport"
                        @update:model-value="toggleColumn(column, 'isExport')"
                      />
                    </td>
                    <td class="px-2 py-1.5 text-center">
                      <Checkbox
                        :model-value="column.isSort"
                        @update:model-value="toggleColumn(column, 'isSort')"
                      />
                    </td>
                    <td class="px-2 py-1.5 text-center">
                      <Checkbox
                        :model-value="column.required"
                        @update:model-value="toggleColumn(column, 'required')"
                      />
                    </td>
                    <td class="px-2 py-1.5">
                      <Select
                        :model-value="column.queryWhere || 'none'"
                        @update:model-value="
                          (value) =>
                            (column.queryWhere =
                              value === 'none' ? '' : String(value ?? ''))
                        "
                      >
                        <SelectTrigger class="h-7 w-28">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">—</SelectItem>
                          <SelectItem
                            v-for="item in whereModeOptions"
                            :key="String(item.value)"
                            :value="String(item.value)"
                          >
                            {{ item.label }}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td class="px-2 py-1.5">
                      <Select
                        :model-value="column.formMode || 'none'"
                        @update:model-value="
                          (value) =>
                            (column.formMode =
                              value === 'none' ? '' : String(value ?? ''))
                        "
                      >
                        <SelectTrigger class="h-7 w-28">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">—</SelectItem>
                          <SelectItem
                            v-for="item in formModeOptions"
                            :key="String(item.value)"
                            :value="String(item.value)"
                          >
                            {{ item.label }}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td class="px-2 py-1.5">
                      <Input
                        :model-value="String(column.width)"
                        class="h-7 w-16 text-xs"
                        type="number"
                        @update:model-value="
                          (value) => (column.width = Number(value) || 0)
                        "
                      />
                    </td>
                  </tr>
                  <tr v-if="columns.length === 0">
                    <td
                      class="text-muted-foreground px-3 py-6 text-center"
                      colspan="12"
                    >
                      {{ $t('toolCodegen.columnsEmpty') }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              @click="dialogVisible = false"
            >
              {{ $t('common.cancel') }}
            </Button>
            <Button
              type="button"
              variant="outline"
              :disabled="previewing"
              @click="openPreview()"
            >
              {{ $t('toolCodegen.preview') }}
            </Button>
            <Button type="submit" :disabled="submitting">
              {{ $t('common.confirm') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="previewVisible">
      <DialogContent class="max-h-[90vh] sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>{{ $t('toolCodegen.previewTitle') }}</DialogTitle>
          <DialogDescription>
            {{ $t('toolCodegen.previewHint') }}
          </DialogDescription>
        </DialogHeader>

        <div class="grid gap-3 md:grid-cols-[16rem_1fr]">
          <ul
            class="border-border max-h-96 overflow-y-auto rounded-lg border text-xs"
          >
            <li v-for="file in previewFiles" :key="file.path">
              <button
                class="hover:bg-muted/50 w-full truncate px-3 py-2 text-left font-mono"
                :class="{
                  'bg-muted/60 text-foreground': file.path === activeFile,
                  'text-muted-foreground': file.path !== activeFile,
                }"
                type="button"
                @click="activeFile = file.path"
              >
                {{ file.path }}
              </button>
            </li>
            <li
              v-if="previewFiles.length === 0"
              class="text-muted-foreground px-3 py-6 text-center"
            >
              {{ $t('toolCodegen.previewEmpty') }}
            </li>
          </ul>
          <pre
            class="border-border max-h-96 overflow-auto rounded-lg border bg-slate-950 p-3 text-xs text-slate-100"
          ><code>{{ activeFileContent }}</code></pre>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="previewVisible = false"
          >
            {{ $t('common.close') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="deleteVisible = $event">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('toolCodegen.deleteTitle', {
                name: deleteTarget?.varName ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('toolCodegen.deleteConfirm') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{{ $t('common.cancel') }}</AlertDialogCancel>
          <AlertDialogAction @click="confirmDelete">
            {{ $t('common.confirm') }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

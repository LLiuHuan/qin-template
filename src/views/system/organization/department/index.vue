<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import DeptAPI, { DeptStatus, DeptType } from '@/api/core/dept';
import type {
  DeptEditPayload,
  DeptOptionNode,
  DeptRecord,
  DeptTreeNode,
} from '@/api/core/dept';
import {
  QinIcon,
  QinMorphIcon,
  chevronDownIcon,
  chevronRightIcon,
  notify,
} from '@/components/core/base';
import { AccessControl } from '@/components/core/base/access-control';
import { DataPanel, DataTable, StatusBadge } from '@/components/core/data-view';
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
import {
  Dialog,
  DialogContent,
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
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';

defineOptions({ name: 'SystemDepartmentPage' });

interface DeptFormState {
  code: string;
  email: string;
  id: number;
  leader: string;
  mobile: string;
  name: string;
  pid: string;
  remark: string;
  sort: number;
  status: boolean;
  type: string;
}

interface FlatDeptRow {
  depth: number;
  hasChildren: boolean;
  node: DeptTreeNode;
}

const typeOptions = [
  { labelKey: 'systemDept.typeCompany', value: DeptType.Company },
  { labelKey: 'systemDept.typeTenant', value: DeptType.Tenant },
  { labelKey: 'systemDept.typeMerchant', value: DeptType.Merchant },
  { labelKey: 'systemDept.typeUser', value: DeptType.User },
] as const;

const loading = ref(false);
const submitting = ref(false);
const departments = ref<DeptRecord[]>([]);
const matchedIDs = ref<number[]>([]);
const options = ref<DeptOptionNode[]>([]);
const expanded = reactive<Record<number, boolean>>({});
const filters = reactive({ code: '', leader: '', name: '' });
const dialogVisible = ref(false);
const deleteTarget = ref<DeptTreeNode>();
const deleteVisible = ref(false);
const form = reactive<DeptFormState>(createEmptyForm());

const isEditing = computed(() => form.id > 0);

/** 后端返回树先序的扁平列表，这里按 pid 还原成树再渲染。 */
const tree = computed<DeptTreeNode[]>(() => {
  const nodes = new Map<number, DeptTreeNode>();
  for (const item of departments.value) {
    nodes.set(item.id, { ...item, children: [] });
  }
  const matched = new Set(matchedIDs.value);
  const roots: DeptTreeNode[] = [];
  for (const node of nodes.values()) {
    node.matched = matched.has(node.id);
    const parent = node.pid > 0 ? nodes.get(node.pid) : undefined;
    if (parent) parent.children?.push(node);
    else roots.push(node);
  }
  return roots;
});

const flattenedRows = computed<FlatDeptRow[]>(() => {
  const result: FlatDeptRow[] = [];
  const walk = (nodes: DeptTreeNode[], depth: number): void => {
    for (const node of nodes) {
      const children = node.children ?? [];
      result.push({ depth, hasChildren: children.length > 0, node });
      if (children.length > 0 && expanded[node.id]) walk(children, depth + 1);
    }
  };
  walk(tree.value, 0);
  return result;
});

/** 上级部门候选打平成单层，并排除当前部门自身。 */
const parentOptions = computed(() => {
  const result: { depth: number; label: string; value: string }[] = [];
  const walk = (nodes: DeptOptionNode[], depth: number): void => {
    for (const node of nodes) {
      if (node.id !== form.id) {
        result.push({ depth, label: node.name, value: String(node.id) });
      }
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(options.value, 0);
  return result;
});

function createEmptyForm(): DeptFormState {
  return {
    code: '',
    email: '',
    id: 0,
    leader: '',
    mobile: '',
    name: '',
    pid: '0',
    remark: '',
    sort: 0,
    status: true,
    type: DeptType.Company,
  };
}

function resetForm(): void {
  Object.assign(form, createEmptyForm());
}

function expandAll(nodes: DeptTreeNode[]): void {
  for (const node of nodes) {
    expanded[node.id] = true;
    if (node.children?.length) expandAll(node.children);
  }
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const result = await DeptAPI.getDeptListApi({
      code: filters.code,
      leader: filters.leader,
      name: filters.name,
    });
    departments.value = result.list;
    matchedIDs.value = result.ids;
    expandAll(tree.value);
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  try {
    options.value = await DeptAPI.getDeptTreeOptionApi();
  } catch {
    options.value = [];
  }
}

function toggleRow(node: DeptTreeNode): void {
  expanded[node.id] = !expanded[node.id];
}

async function openCreate(parent?: DeptTreeNode): Promise<void> {
  resetForm();
  form.pid = parent ? String(parent.id) : '0';
  dialogVisible.value = true;
  DeptAPI.getDeptMaxSortApi()
    .then((maxSort) => {
      if (!isEditing.value) form.sort = maxSort + 1;
    })
    .catch(() => {
      // 排序只是建议值，读不到时保持 0。
    });
}

async function openEdit(node: DeptTreeNode): Promise<void> {
  resetForm();
  try {
    const detail = await DeptAPI.getDeptDetailApi(node.id);
    Object.assign(form, {
      code: detail.code ?? '',
      email: detail.email ?? '',
      id: detail.id,
      leader: detail.leader ?? '',
      mobile: detail.mobile ?? '',
      name: detail.name ?? '',
      pid: String(detail.pid ?? 0),
      remark: detail.remark ?? '',
      sort: detail.sort ?? 0,
      status: detail.status === DeptStatus.Enabled,
      type: detail.type || DeptType.Company,
    } satisfies DeptFormState);
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭；请求拦截器已经提示具体错误。
    dialogVisible.value = false;
  }
}

function updateSort(value: string | number): void {
  const parsed = Number(value);
  form.sort = Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 0;
}

/** 由部门记录构造编辑载荷；状态切换复用同一入口。 */
function buildPayload(source: {
  code: string;
  email?: string;
  id?: number;
  leader?: string;
  mobile?: string;
  name: string;
  pid: number;
  remark?: string;
  sort?: number;
  status: number;
  type: string;
}): DeptEditPayload {
  return {
    code: source.code,
    email: source.email ?? '',
    leader: source.leader ?? '',
    mobile: source.mobile ?? '',
    name: source.name,
    pid: source.pid,
    remark: source.remark ?? '',
    sort: source.sort ?? 0,
    status: source.status,
    type: source.type,
    ...(source.id ? { id: source.id } : {}),
  };
}

async function submitForm(): Promise<void> {
  const name = form.name.trim();
  const code = form.code.trim();
  if (!name || !code) return;

  submitting.value = true;
  try {
    await DeptAPI.editDeptApi(
      buildPayload({
        code,
        email: form.email.trim(),
        id: form.id || undefined,
        leader: form.leader.trim(),
        mobile: form.mobile.trim(),
        name,
        pid: Number(form.pid),
        remark: form.remark.trim(),
        sort: form.sort,
        status: form.status ? DeptStatus.Enabled : DeptStatus.Disabled,
        type: form.type,
      }),
    );
    dialogVisible.value = false;
    notify(
      isEditing.value
        ? $t('systemDept.updated', { name })
        : $t('systemDept.created', { name }),
    );
    await Promise.all([loadList(), loadOptions()]);
  } catch {
    // 请求拦截器已经统一提示错误，保留对话框让用户修正后重试。
  } finally {
    submitting.value = false;
  }
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  // 确认按钮会先关闭弹窗，因此用独立开关承载可见性，避免目标在回调前被清空。
  deleteVisible.value = false;
  if (!target) return;
  try {
    await DeptAPI.deleteDeptApi(target.id);
    await Promise.all([loadList(), loadOptions()]);
  } catch {
    // 存在子部门或用户绑定时服务端会拒绝，错误由拦截器提示。
  } finally {
    deleteTarget.value = undefined;
  }
}

function requestDelete(row: DeptTreeNode): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

function onDeleteOpenChange(value: boolean): void {
  deleteVisible.value = value;
}

/** 部门没有独立的状态接口，因此按完整记录走编辑接口。 */
function toggleStatus(row: DeptRecord): void {
  const next =
    row.status === DeptStatus.Enabled
      ? DeptStatus.Disabled
      : DeptStatus.Enabled;
  DeptAPI.editDeptApi(buildPayload({ ...row, status: next }))
    .then(() => {
      row.status = next;
    })
    .catch(() => {
      // 请求拦截器已经统一提示错误，这里保持原状态。
    });
}

function typeLabel(value: string): string {
  switch (value) {
    case DeptType.Tenant:
      return $t('systemDept.typeTenant');
    case DeptType.Merchant:
      return $t('systemDept.typeMerchant');
    case DeptType.User:
      return $t('systemDept.typeUser');
    default:
      return $t('systemDept.typeCompany');
  }
}

function typeTone(value: string): 'info' | 'muted' | 'warning' {
  switch (value) {
    case DeptType.Tenant:
      return 'info';
    case DeptType.Merchant:
      return 'warning';
    default:
      return 'muted';
  }
}

function search(): void {
  void loadList();
}

function resetFilters(): void {
  filters.name = '';
  filters.code = '';
  filters.leader = '';
  void loadList();
}

onMounted(async () => {
  await Promise.all([loadList(), loadOptions()]);
});
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemDept.filterName')
          }}</span>
          <Input v-model="filters.name" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemDept.filterCode')
          }}</span>
          <Input v-model="filters.code" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemDept.filterLeader')
          }}</span>
          <Input v-model="filters.leader" class="h-9 w-40" />
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemDept.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemDept.reset') }}
          </Button>
        </div>
        <AccessControl :codes="['sys:dept:edit']" class="ml-auto">
          <Button type="button" @click="openCreate()">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemDept.create') }}
          </Button>
        </AccessControl>
      </form>
    </DataPanel>

    <DataTable
      :empty="flattenedRows.length === 0"
      :empty-text="$t('systemDept.empty')"
      :loading="loading"
      min-width="64rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemDept.name') }}</th>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemDept.code') }}</th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemDept.type') }}
        </th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemDept.leader') }}
        </th>
        <th class="w-16 px-4 py-2.5 font-medium">
          {{ $t('systemDept.sort') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemDept.status') }}
        </th>
        <th class="w-40 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="row in flattenedRows"
        :key="row.node.id"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-2.5">
          <span
            class="inline-flex items-center gap-2"
            :style="{ paddingLeft: `${row.depth * 16}px` }"
          >
            <button
              v-if="row.hasChildren"
              class="text-muted-foreground hover:text-foreground cursor-pointer"
              type="button"
              @click="toggleRow(row.node)"
            >
              <QinMorphIcon
                class="size-4"
                :icon="
                  expanded[row.node.id] ? chevronDownIcon : chevronRightIcon
                "
              />
            </button>
            <span v-else class="inline-block size-4" />
            <span class="font-medium">{{ row.node.name }}</span>
            <StatusBadge v-if="row.node.matched" tone="info">
              {{ $t('systemDept.matched') }}
            </StatusBadge>
          </span>
        </td>
        <td class="px-4 py-2.5">
          <code
            v-if="row.node.code"
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
          >
            {{ row.node.code }}
          </code>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="typeTone(row.node.type)">
            {{ typeLabel(row.node.type) }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ row.node.leader || '—' }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.node.sort }}
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:dept:edit']" strategy="all">
            <Switch
              :aria-label="$t('systemDept.status')"
              :model-value="row.node.status === 1"
              @update:model-value="toggleStatus(row.node)"
            />
            <template #fallback>
              <StatusBadge
                :tone="row.node.status === 1 ? 'success' : 'muted'"
                dot
              >
                {{
                  row.node.status === 1
                    ? $t('systemDept.statusEnabled')
                    : $t('systemDept.statusDisabled')
                }}
              </StatusBadge>
            </template>
          </AccessControl>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:dept:edit']">
              <Button
                :aria-label="$t('systemDept.addChild')"
                :title="$t('systemDept.addChild')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openCreate(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:corner-down-right" />
              </Button>
              <Button
                :aria-label="$t('systemDept.edit')"
                :title="$t('systemDept.edit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openEdit(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:pencil" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:dept:delete']">
              <Button
                :aria-label="$t('common.delete')"
                class="text-muted-foreground hover:text-destructive"
                size="icon-sm"
                :title="$t('common.delete')"
                type="button"
                variant="ghost"
                @click="requestDelete(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:trash-2" />
              </Button>
            </AccessControl>
          </div>
        </td>
      </tr>

      <template #footer>
        <span class="text-muted-foreground text-xs">
          {{ $t('systemDept.summary', { total: departments.length }) }}
        </span>
      </template>
    </DataTable>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {{ isEditing ? $t('systemDept.edit') : $t('systemDept.create') }}
          </DialogTitle>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDept.name')
            }}</span>
            <Input v-model="form.name" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDept.code')
            }}</span>
            <Input v-model="form.code" class="h-9 font-mono text-xs" />
            <span v-if="!isEditing" class="text-muted-foreground text-xs">
              {{ $t('systemDept.codeHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDept.parent')
            }}</span>
            <Select v-model="form.pid">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">
                  {{ $t('systemDept.parentRoot') }}
                </SelectItem>
                <SelectItem
                  v-for="option in parentOptions"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ '　'.repeat(option.depth) }}{{ option.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDept.type')
            }}</span>
            <Select v-model="form.type">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in typeOptions"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ $t(option.labelKey) }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDept.leader')
            }}</span>
            <Input v-model="form.leader" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDept.mobile')
            }}</span>
            <Input v-model="form.mobile" class="h-9" maxlength="32" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDept.email')
            }}</span>
            <Input v-model="form.email" class="h-9" type="email" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDept.sort')
            }}</span>
            <Input
              :model-value="form.sort"
              class="h-9"
              min="0"
              type="number"
              @update:model-value="updateSort"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">{{
              $t('systemDept.remark')
            }}</span>
            <Input v-model="form.remark" class="h-9" maxlength="500" />
          </label>

          <label class="flex items-center justify-between gap-2 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDept.status')
            }}</span>
            <Switch
              v-model="form.status"
              :aria-label="$t('systemDept.status')"
            />
          </label>
        </form>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="dialogVisible = false"
          >
            {{ $t('common.cancel') }}
          </Button>
          <Button type="button" :disabled="submitting" @click="submitForm">
            {{ $t('systemDept.submit') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="onDeleteOpenChange">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemDept.deleteTitle', { name: deleteTarget?.name ?? '' })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemDept.deleteConfirm') }}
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

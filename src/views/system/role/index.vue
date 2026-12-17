<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import MenuAPI, { WILDCARD_MENU_ID } from '@/api/core/menu';
import type { MenuTreeNode } from '@/api/core/menu';
import PermissionAPI from '@/api/core/permission';
import type { PermissionGroupBinding } from '@/api/core/permission';
import RoleAPI, { RoleDataScope, RoleStatus } from '@/api/core/role';
import type {
  RoleDataScopeOption,
  RoleEditPayload,
  RoleTreeNode,
} from '@/api/core/role';
import {
  QinIcon,
  QinMorphIcon,
  chevronDownIcon,
  chevronRightIcon,
  notify,
} from '@/components/core/base';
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';

defineOptions({ name: 'SystemRolePage' });

interface RoleFormState {
  code: string;
  id: number;
  name: string;
  pid: string;
  remark: string;
  sort: number;
  status: boolean;
}

interface FlatRoleRow {
  depth: number;
  hasChildren: boolean;
  node: RoleTreeNode;
}

const loading = ref(false);
const submitting = ref(false);
const rows = ref<RoleTreeNode[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const expanded = reactive<Record<number, boolean>>({});
const filters = reactive({ code: '', name: '' });
const dialogVisible = ref(false);
const deleteTarget = ref<RoleTreeNode>();
const deleteVisible = ref(false);
const form = reactive<RoleFormState>(createEmptyForm());

// 数据范围走独立端点：角色编辑不接受该字段，避免与用户编辑接口的写法混淆。
const scopeOptions = ref<RoleDataScopeOption[]>([]);
const scopeTarget = ref<RoleTreeNode>();
const scopeVisible = ref(false);
const scopeValue = ref('');
const scopeSaving = ref(false);

// 角色权限组绑定：复用权限组页面的主体绑定接口，主体类型固定为 role。
const bindingTarget = ref<RoleTreeNode>();
const bindingVisible = ref(false);
const bindingLoading = ref(false);
const bindingSaving = ref(false);
const bindingGroupIDs = ref<number[]>([]);
const bindingExpire = reactive<Record<number, number>>({});
const bindingGroups = ref<
  { id: number; groupName: string; children?: unknown[] }[]
>([]);

// 角色菜单可见性：与接口权限无关，缺省表示该角色登录后看不到任何业务菜单。
const menuTarget = ref<RoleTreeNode>();
const menuVisible = ref(false);
const menuLoading = ref(false);
const menuSaving = ref(false);
const menuWildcard = ref(false);
const menuSelected = ref<number[]>([]);
const menuTree = ref<MenuTreeNode[]>([]);

const isEditing = computed(() => form.id > 0);

const flattenedRows = computed<FlatRoleRow[]>(() => {
  const result: FlatRoleRow[] = [];
  const walk = (nodes: RoleTreeNode[], depth: number): void => {
    for (const node of nodes) {
      const children = node.children ?? [];
      result.push({ depth, hasChildren: children.length > 0, node });
      if (children.length > 0 && expanded[node.id]) walk(children, depth + 1);
    }
  };
  walk(rows.value, 0);
  return result;
});

/** 上级角色候选需要排除当前角色自身，避免形成自引用。 */
const parentOptions = computed(() => {
  const result: { depth: number; label: string; value: string }[] = [];
  const walk = (nodes: RoleTreeNode[], depth: number): void => {
    for (const node of nodes) {
      if (node.id !== form.id) {
        result.push({ depth, label: node.name, value: String(node.id) });
      }
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(rows.value, 0);
  return result;
});

function createEmptyForm(): RoleFormState {
  return {
    code: '',
    id: 0,
    name: '',
    pid: '0',
    remark: '',
    sort: 0,
    status: true,
  };
}

function resetForm(): void {
  Object.assign(form, createEmptyForm());
}

function expandAll(nodes: RoleTreeNode[]): void {
  for (const node of nodes) {
    expanded[node.id] = true;
    if (node.children?.length) expandAll(node.children);
  }
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const result = await RoleAPI.getRoleListApi({
      code: filters.code,
      name: filters.name,
      page: page.value,
      pageSize: pageSize.value,
    });
    rows.value = result.list ?? [];
    totalCount.value = result.totalCount ?? 0;
    expandAll(rows.value);
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

function toggleRow(node: RoleTreeNode): void {
  expanded[node.id] = !expanded[node.id];
}

function openCreate(parent?: RoleTreeNode): void {
  resetForm();
  form.pid = parent ? String(parent.id) : '0';
  dialogVisible.value = true;
}

async function openEdit(node: RoleTreeNode): Promise<void> {
  resetForm();
  try {
    const detail = await RoleAPI.getRoleDetailApi(node.id);
    Object.assign(form, {
      code: detail.code ?? '',
      id: detail.id,
      name: detail.name ?? '',
      pid: String(detail.pid ?? 0),
      remark: detail.remark ?? '',
      sort: detail.sort ?? 0,
      status: detail.status === RoleStatus.Enabled,
    } satisfies RoleFormState);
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

async function submitForm(): Promise<void> {
  const name = form.name.trim();
  const code = form.code.trim();
  if (!name || !code) return;

  submitting.value = true;
  try {
    const payload: RoleEditPayload = {
      code,
      name,
      pid: Number(form.pid),
      remark: form.remark.trim(),
      sort: form.sort,
      status: form.status ? RoleStatus.Enabled : RoleStatus.Disabled,
    };
    if (isEditing.value) payload.id = form.id;
    await RoleAPI.editRoleApi(payload);
    dialogVisible.value = false;
    notify(
      isEditing.value
        ? $t('systemRole.updated', { name })
        : $t('systemRole.created', { name }),
    );
    await loadList();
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
    await RoleAPI.deleteRoleApi(target.id);
    await loadList();
  } catch {
    // 存在引用时服务端会拒绝，错误由拦截器提示。
  } finally {
    deleteTarget.value = undefined;
  }
}

function requestDelete(row: RoleTreeNode): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

function onDeleteOpenChange(value: boolean): void {
  deleteVisible.value = value;
}

function toggleStatus(node: RoleTreeNode): void {
  const next =
    node.status === RoleStatus.Enabled
      ? RoleStatus.Disabled
      : RoleStatus.Enabled;
  RoleAPI.updateRoleStatusApi(node.id, next)
    .then(() => {
      node.status = next;
    })
    .catch(() => {
      // 请求拦截器已经统一提示错误，这里保持原状态，避免界面与后端不一致。
    });
}

function scopeLabel(scope: number): string {
  switch (scope) {
    case RoleDataScope.All:
      return $t('systemRole.scopeAll');
    case RoleDataScope.CurrentDept:
      return $t('systemRole.scopeCurrentDept');
    case RoleDataScope.DeptAndSub:
      return $t('systemRole.scopeDeptAndSub');
    case RoleDataScope.CustomDept:
      return $t('systemRole.scopeCustomDept');
    case RoleDataScope.Self:
      return $t('systemRole.scopeSelf');
    case RoleDataScope.SelfAndSub:
      return $t('systemRole.scopeSelfAndSub');
    case RoleDataScope.SelfAndAllSub:
      return $t('systemRole.scopeSelfAndAllSub');
    default:
      return $t('systemRole.scopeUnknown');
  }
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  filters.name = '';
  filters.code = '';
  page.value = 1;
  void loadList();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

/** 数据范围选项由后端给出；只包含当前可以真正落地过滤的范围。 */
async function loadScopeOptions(): Promise<void> {
  try {
    scopeOptions.value = await RoleAPI.getRoleDataScopeOptionsApi();
  } catch {
    scopeOptions.value = [];
  }
}

function openScope(node: RoleTreeNode): void {
  scopeTarget.value = node;
  scopeValue.value = String(node.dataScope);
  scopeVisible.value = true;
}

function onScopeOpenChange(value: boolean): void {
  scopeVisible.value = value;
}

/** 选项按组渲染：无 children 的是独立范围，有 children 的是分组。 */
const scopeGroups = computed(() =>
  scopeOptions.value.map((option) => ({
    label: option.label,
    options:
      option.children && option.children.length > 0
        ? option.children
        : [{ label: option.label, value: option.key }],
  })),
);

const scopeChanged = computed(() => {
  const target = scopeTarget.value;
  return Boolean(target) && Number(scopeValue.value) !== target?.dataScope;
});

async function saveScope(): Promise<void> {
  const target = scopeTarget.value;
  const value = Number(scopeValue.value);
  if (!target || !Number.isFinite(value) || !scopeChanged.value) return;

  scopeSaving.value = true;
  try {
    await RoleAPI.editRoleDataScopeApi(target.id, value);
    notify($t('systemRole.scopeSaved', { name: target.name }));
    scopeVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误，保留弹窗让用户修正后重试。
  } finally {
    scopeSaving.value = false;
  }
}

/** 权限组树打平成带缩进的候选列表，与权限组页面的主体绑定面板保持一致。 */
const bindingCandidates = computed(() => {
  const result: { depth: number; label: string; value: number }[] = [];
  const walk = (
    nodes: { children?: unknown[]; groupName: string; id: number }[],
    depth: number,
  ): void => {
    for (const node of nodes) {
      result.push({ depth, label: node.groupName, value: node.id });
      const children = node.children as
        | { children?: unknown[]; groupName: string; id: number }[]
        | undefined;
      if (children?.length) walk(children, depth + 1);
    }
  };
  walk(bindingGroups.value, 0);
  return result;
});

async function loadBindingGroups(): Promise<void> {
  try {
    bindingGroups.value = await PermissionAPI.getPermissionGroupsApi();
  } catch {
    bindingGroups.value = [];
  }
}

function toggleBindingGroup(groupId: number): void {
  bindingGroupIDs.value = bindingGroupIDs.value.includes(groupId)
    ? bindingGroupIDs.value.filter((item) => item !== groupId)
    : [...bindingGroupIDs.value, groupId];
}

function updateBindingExpire(groupId: number, value: string | number): void {
  const parsed = Number(value);
  bindingExpire[groupId] =
    Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 0;
}

async function openBindings(node: RoleTreeNode): Promise<void> {
  bindingTarget.value = node;
  bindingGroupIDs.value = [];
  Object.keys(bindingExpire).forEach((key) => {
    delete bindingExpire[Number(key)];
  });
  bindingVisible.value = true;
  bindingLoading.value = true;
  try {
    const result = await PermissionAPI.getPermissionGroupBindingsApi(
      'role',
      node.id,
    );
    bindingGroupIDs.value = (result.bindings ?? []).map(
      (binding) => binding.groupId,
    );
    for (const binding of result.bindings ?? []) {
      bindingExpire[binding.groupId] = binding.expireAt ?? 0;
    }
  } catch {
    // 请求拦截器已经统一提示错误，保持空选择。
  } finally {
    bindingLoading.value = false;
  }
}

function onBindingOpenChange(value: boolean): void {
  bindingVisible.value = value;
}

async function saveBindings(): Promise<void> {
  const target = bindingTarget.value;
  if (!target) return;
  bindingSaving.value = true;
  try {
    const bindings: PermissionGroupBinding[] = bindingGroupIDs.value.map(
      (groupId) => ({ expireAt: bindingExpire[groupId] ?? 0, groupId }),
    );
    await PermissionAPI.replacePermissionGroupBindingsApi(
      'role',
      target.id,
      bindings,
    );
    notify($t('systemRole.bindingsSaved', { name: target.name }));
    bindingVisible.value = false;
  } catch {
    // 完整替换失败由拦截器提示，保留弹窗让用户修正后重试。
  } finally {
    bindingSaving.value = false;
  }
}

/** 菜单树打平成带缩进的候选列表，用于角色菜单可见性勾选。 */
const menuOptions = computed(() => {
  const result: { depth: number; id: number; label: string }[] = [];
  const walk = (nodes: MenuTreeNode[], depth: number): void => {
    for (const node of nodes) {
      result.push({ depth, id: node.id, label: node.label || node.title });
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(menuTree.value, 0);
  return result;
});

async function loadMenuTree(): Promise<void> {
  try {
    const result = await MenuAPI.getMenuListApi({ page: 1, pageSize: 200 });
    menuTree.value = result.list ?? [];
  } catch {
    menuTree.value = [];
  }
}

function toggleMenu(id: number): void {
  menuSelected.value = menuSelected.value.includes(id)
    ? menuSelected.value.filter((item) => item !== id)
    : [...menuSelected.value, id];
}

async function openMenus(node: RoleTreeNode): Promise<void> {
  menuTarget.value = node;
  menuWildcard.value = false;
  menuSelected.value = [];
  menuVisible.value = true;
  menuLoading.value = true;
  try {
    const grant = await MenuAPI.getMenuVisibilityApi('role', node.id);
    // 通配授权不落库具体菜单，必须与逐项授权分开呈现。
    menuWildcard.value = grant.menuIds.includes(WILDCARD_MENU_ID);
    menuSelected.value = grant.menuIds.filter((id) => id !== WILDCARD_MENU_ID);
  } catch {
    // 请求拦截器已经统一提示错误，保持空选择。
  } finally {
    menuLoading.value = false;
  }
}

function onMenuOpenChange(value: boolean): void {
  menuVisible.value = value;
}

async function saveMenus(): Promise<void> {
  const target = menuTarget.value;
  if (!target) return;
  menuSaving.value = true;
  try {
    await MenuAPI.replaceMenuVisibilityApi(
      'role',
      target.id,
      menuWildcard.value ? [WILDCARD_MENU_ID] : [...menuSelected.value],
    );
    notify($t('systemRole.menusSaved', { name: target.name }));
    menuVisible.value = false;
  } catch {
    // 请求拦截器已经统一提示错误，保留弹窗让用户修正后重试。
  } finally {
    menuSaving.value = false;
  }
}

onMounted(async () => {
  await Promise.all([
    loadList(),
    loadScopeOptions(),
    loadBindingGroups(),
    loadMenuTree(),
  ]);
});
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemRole.filterName')
          }}</span>
          <Input v-model="filters.name" class="h-9 w-44" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemRole.filterCode')
          }}</span>
          <Input v-model="filters.code" class="h-9 w-44" />
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemRole.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemRole.reset') }}
          </Button>
        </div>
        <AccessControl :codes="['sys:role:edit']" class="ml-auto">
          <Button type="button" @click="openCreate()">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemRole.create') }}
          </Button>
        </AccessControl>
      </form>
    </DataPanel>

    <DataTable
      :empty="flattenedRows.length === 0"
      :empty-text="$t('systemRole.empty')"
      :loading="loading"
      min-width="56rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemRole.name') }}</th>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemRole.code') }}</th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemRole.dataScope') }}
        </th>
        <th class="w-16 px-4 py-2.5 font-medium">
          {{ $t('systemRole.sort') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemRole.status') }}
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
        <td class="px-4 py-3">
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
            <span>{{ row.node.name }}</span>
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
          <StatusBadge :tone="row.node.dataScope === 1 ? 'info' : 'muted'">
            {{ scopeLabel(row.node.dataScope) }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.node.sort }}
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:role:status']" strategy="all">
            <Switch
              :aria-label="$t('systemRole.status')"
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
                    ? $t('systemRole.statusEnabled')
                    : $t('systemRole.statusDisabled')
                }}
              </StatusBadge>
            </template>
          </AccessControl>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:role:edit']">
              <Button
                :aria-label="$t('systemRole.addChild')"
                :title="$t('systemRole.addChild')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openCreate(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:corner-down-right" />
              </Button>
              <Button
                :aria-label="$t('systemRole.edit')"
                :title="$t('systemRole.edit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openEdit(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:pencil" />
              </Button>
              <Button
                :aria-label="$t('systemRole.scopeEdit')"
                :title="$t('systemRole.scopeEdit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openScope(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:shield-half" />
              </Button>
              <Button
                :aria-label="$t('systemRole.bindingsEdit')"
                :title="$t('systemRole.bindingsEdit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openBindings(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:layers" />
              </Button>
              <Button
                :aria-label="$t('systemRole.menusEdit')"
                :title="$t('systemRole.menusEdit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openMenus(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:layout-list" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:role:delete']">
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
        <PaginationBar
          :disabled="loading"
          :page="page"
          :page-size="pageSize"
          :summary="$t('systemRole.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {{ isEditing ? $t('systemRole.edit') : $t('systemRole.create') }}
          </DialogTitle>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemRole.name')
            }}</span>
            <Input v-model="form.name" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemRole.code')
            }}</span>
            <Input v-model="form.code" class="h-9 font-mono text-xs" />
            <span v-if="!isEditing" class="text-muted-foreground text-xs">
              {{ $t('systemRole.codeHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemRole.parent')
            }}</span>
            <Select v-model="form.pid">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">
                  {{ $t('systemRole.parentRoot') }}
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
              $t('systemRole.sort')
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
              $t('systemRole.remark')
            }}</span>
            <Input v-model="form.remark" class="h-9" maxlength="500" />
          </label>

          <label class="flex items-center justify-between gap-2 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemRole.status')
            }}</span>
            <Switch
              v-model="form.status"
              :aria-label="$t('systemRole.status')"
            />
          </label>

          <p
            v-if="isEditing"
            class="text-muted-foreground flex items-start gap-2 text-xs sm:col-span-2"
          >
            <QinIcon class="mt-0.5 size-3.5 shrink-0" icon="lucide:info" />
            <span>{{ $t('systemRole.dataScopeHint') }}</span>
          </p>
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
            {{ $t('systemRole.submit') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog :open="menuVisible" @update:open="onMenuOpenChange">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {{ $t('systemRole.menusTitle', { name: menuTarget?.name ?? '' }) }}
          </DialogTitle>
        </DialogHeader>

        <div class="space-y-4">
          <p class="text-muted-foreground text-xs leading-5">
            {{ $t('systemRole.menusHint') }}
          </p>

          <label
            class="border-border/60 flex cursor-pointer items-center gap-3 rounded-lg border p-3"
          >
            <Checkbox
              :aria-label="$t('systemRole.menusWildcard')"
              :model-value="menuWildcard"
              @update:model-value="(value) => (menuWildcard = value === true)"
            />
            <span class="flex-1 text-sm">
              {{ $t('systemRole.menusWildcard') }}
              <span class="text-muted-foreground block text-xs leading-5">
                {{ $t('systemRole.menusWildcardHint') }}
              </span>
            </span>
          </label>

          <div
            v-if="menuOptions.length > 0"
            class="border-border/60 max-h-64 space-y-1 overflow-y-auto rounded-lg border p-3"
            :class="menuWildcard ? 'opacity-50' : ''"
          >
            <div
              v-for="option in menuOptions"
              :key="option.id"
              class="flex items-center gap-3 py-1"
              :style="{ paddingLeft: `${option.depth * 16}px` }"
            >
              <Checkbox
                :aria-label="option.label"
                :disabled="menuWildcard"
                :model-value="menuSelected.includes(option.id)"
                @update:model-value="toggleMenu(option.id)"
              />
              <span class="flex-1 text-sm">{{ option.label }}</span>
            </div>
          </div>
          <p v-else class="text-muted-foreground text-sm">
            {{ $t('systemRole.menusEmpty') }}
          </p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" @click="menuVisible = false">
            {{ $t('common.cancel') }}
          </Button>
          <AccessControl :codes="['sys:menu-visibility:edit']">
            <Button
              type="button"
              :disabled="menuSaving || menuLoading"
              @click="saveMenus"
            >
              {{ $t('systemRole.menusSave') }}
            </Button>
          </AccessControl>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog :open="bindingVisible" @update:open="onBindingOpenChange">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {{
              $t('systemRole.bindingsTitle', {
                name: bindingTarget?.name ?? '',
              })
            }}
          </DialogTitle>
        </DialogHeader>

        <div class="space-y-4">
          <p class="text-muted-foreground text-xs leading-5">
            {{ $t('systemRole.bindingsHint') }}
          </p>
          <div
            v-if="bindingCandidates.length > 0"
            class="border-border/60 max-h-64 space-y-1 overflow-y-auto rounded-lg border p-3"
          >
            <div
              v-for="candidate in bindingCandidates"
              :key="candidate.value"
              class="flex items-center gap-3 py-1"
              :style="{ paddingLeft: `${candidate.depth * 16}px` }"
            >
              <Checkbox
                :aria-label="candidate.label"
                :model-value="bindingGroupIDs.includes(candidate.value)"
                @update:model-value="toggleBindingGroup(candidate.value)"
              />
              <span class="flex-1 text-sm">{{ candidate.label }}</span>
              <Input
                v-if="bindingGroupIDs.includes(candidate.value)"
                class="h-8 w-36"
                type="number"
                :model-value="bindingExpire[candidate.value] ?? 0"
                @update:model-value="
                  (value: string | number) =>
                    updateBindingExpire(candidate.value, value)
                "
              />
            </div>
          </div>
          <p v-else class="text-muted-foreground text-sm">
            {{ $t('systemRole.bindingsEmpty') }}
          </p>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="bindingVisible = false"
          >
            {{ $t('common.cancel') }}
          </Button>
          <AccessControl :codes="['sys:permission-group-binding:edit']">
            <Button
              type="button"
              :disabled="bindingSaving || bindingLoading"
              @click="saveBindings"
            >
              {{ $t('systemRole.bindingsSave') }}
            </Button>
          </AccessControl>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog :open="scopeVisible" @update:open="onScopeOpenChange">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {{ $t('systemRole.scopeTitle', { name: scopeTarget?.name ?? '' }) }}
          </DialogTitle>
        </DialogHeader>

        <div class="space-y-4">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemRole.scope')
            }}</span>
            <Select v-model="scopeValue">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <template v-for="group in scopeGroups" :key="group.label">
                  <SelectGroup>
                    <SelectLabel>{{ group.label }}</SelectLabel>
                    <SelectItem
                      v-for="option in group.options"
                      :key="option.value"
                      :value="String(option.value)"
                    >
                      {{ option.label }}
                    </SelectItem>
                  </SelectGroup>
                </template>
              </SelectContent>
            </Select>
          </label>
          <p class="text-muted-foreground text-xs leading-5">
            {{ $t('systemRole.scopeHint') }}
          </p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" @click="scopeVisible = false">
            {{ $t('common.cancel') }}
          </Button>
          <Button
            type="button"
            :disabled="scopeSaving || !scopeChanged"
            @click="saveScope"
          >
            {{ $t('systemRole.scopeSave') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="onDeleteOpenChange">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemRole.deleteTitle', {
                name: deleteTarget?.name ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemRole.deleteConfirm') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            {{ $t('common.cancel') }}
          </AlertDialogCancel>
          <AlertDialogAction @click="confirmDelete">
            {{ $t('common.confirm') }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

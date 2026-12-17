<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import PermissionAPI from '@/api/core/permission';
import type {
  PermissionGroupBinding,
  PermissionGroupRecord,
  PermissionPoolItem,
  SubjectPermission,
  SubjectType,
} from '@/api/core/permission';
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';

defineOptions({ name: 'SystemPermissionGroupPage' });

/** 后端状态码：1 启用、2 禁用。 */
const StatusEnabled = 1;
const StatusDisabled = 2;

interface GroupFormState {
  description: string;
  groupCode: string;
  groupName: string;
  id: number;
  parentId: string;
  priority: number;
  status: boolean;
}

interface FlatGroupRow {
  depth: number;
  hasChildren: boolean;
  node: PermissionGroupRecord;
}

const subjectTypeOptions: { labelKey: string; value: SubjectType }[] = [
  { labelKey: 'systemPermissionGroup.subjectUser', value: 'user' },
  { labelKey: 'systemPermissionGroup.subjectRole', value: 'role' },
  { labelKey: 'systemPermissionGroup.subjectDept', value: 'dept' },
];

const loading = ref(false);
const submitting = ref(false);
const bindingSaving = ref(false);
const bindingLoading = ref(false);
const groups = ref<PermissionGroupRecord[]>([]);
const pool = ref<PermissionPoolItem[]>([]);
const expanded = reactive<Record<number, boolean>>({});
const keyword = ref('');
const dialogVisible = ref(false);
const deleteTarget = ref<PermissionGroupRecord>();
const deleteVisible = ref(false);
const selectedCodes = ref<string[]>([]);
const effectiveCodes = ref<string[]>([]);
const form = reactive<GroupFormState>(createEmptyForm());

const bindingSubjectType = ref<SubjectType>('user');
const bindingSubjectId = ref('');
const bindingGroupIDs = ref<number[]>([]);
const bindingExpire = reactive<Record<number, number>>({});

// 主体直接权限：DENY 在多主体组合中优先于任意 ALLOW，且保存为完整替换。
const directSubjectType = ref<SubjectType>('user');
const directSubjectId = ref('');
const directLoading = ref(false);
const directSaving = ref(false);
const directGrants = ref<SubjectPermission[]>([]);

const isEditing = computed(() => form.id > 0);
const isWildcardGroup = computed(() => selectedCodes.value.includes('**'));

/** 权限池中实际存在的权限码集合，用于区分“额外权限码”。 */
const poolCodes = computed(
  () => new Set(pool.value.map((item) => item.permission)),
);

/**
 * 可直接授予的权限码。
 *
 * 后端会校验权限码存在且处于启用状态，并且通配 `**` 刻意不在权限池中，
 * 因此候选列表只能取启用中的池内条目，避免用户提交必然被拒的授权。
 */
const assignablePool = computed(() =>
  [...pool.value]
    .filter((item) => item.status === StatusEnabled)
    .sort((left, right) => left.permission.localeCompare(right.permission)),
);

const assignableCodes = computed(
  () => new Set(assignablePool.value.map((item) => item.permission)),
);

/** 直接权限行的问题分类：权限码不可用、已过期，或没有填写权限码。 */
function directRowIssue(
  row: SubjectPermission,
): 'expired' | 'missing' | 'unavailable' | '' {
  if (!row.permission.trim()) return 'missing';
  if (!assignableCodes.value.has(row.permission)) return 'unavailable';
  if (row.expireAt !== 0 && row.expireAt <= Math.floor(Date.now() / 1000)) {
    return 'expired';
  }
  return '';
}

const directDuplicateCodes = computed(() => {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const row of directGrants.value) {
    if (seen.has(row.permission)) duplicates.add(row.permission);
    seen.add(row.permission);
  }
  return duplicates;
});

const directHasIssues = computed(
  () =>
    directDuplicateCodes.value.size > 0 ||
    directGrants.value.some((row) => directRowIssue(row) !== ''),
);

const canSaveDirect = computed(
  () => !directSaving.value && !directHasIssues.value,
);

/** 已选但不在权限池中的权限码（例如超级管理员通配符），保存时必须原样保留。 */
const extraCodes = computed(() =>
  selectedCodes.value.filter((code) => !poolCodes.value.has(code)),
);

const filteredPool = computed(() => {
  const filter = keyword.value.trim().toLowerCase();
  if (!filter) return pool.value;
  return pool.value.filter(
    (item) =>
      item.permission.toLowerCase().includes(filter) ||
      item.description.toLowerCase().includes(filter),
  );
});

const flattenedGroups = computed<FlatGroupRow[]>(() => {
  const result: FlatGroupRow[] = [];
  const walk = (nodes: PermissionGroupRecord[], depth: number): void => {
    for (const node of nodes) {
      const children = node.children ?? [];
      result.push({ depth, hasChildren: children.length > 0, node });
      if (children.length > 0 && expanded[node.id]) walk(children, depth + 1);
    }
  };
  walk(groups.value, 0);
  return result;
});

/** 父组选项打平成单层，禁止把权限组挂到自身或其后代下面。 */
const parentGroupOptions = computed(() => {
  const result: { depth: number; label: string; value: string }[] = [];
  const walk = (nodes: PermissionGroupRecord[], depth: number): void => {
    for (const node of nodes) {
      result.push({ depth, label: node.groupName, value: String(node.id) });
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(groups.value, 0);
  return result;
});

/** 绑定面板按分组顺序列出现有权限组及其选中状态。 */
const bindingCandidates = computed(() =>
  parentGroupOptions.value.map((option) => ({
    ...option,
    checked: bindingGroupIDs.value.includes(Number(option.value)),
  })),
);

function createEmptyForm(): GroupFormState {
  return {
    description: '',
    groupCode: '',
    groupName: '',
    id: 0,
    parentId: '0',
    priority: 0,
    status: true,
  };
}

function resetForm(): void {
  Object.assign(form, createEmptyForm());
}

function expandAll(nodes: PermissionGroupRecord[]): void {
  for (const node of nodes) {
    expanded[node.id] = true;
    if (node.children?.length) expandAll(node.children);
  }
}

async function loadGroups(): Promise<void> {
  loading.value = true;
  try {
    groups.value = await PermissionAPI.getPermissionGroupsApi();
    expandAll(groups.value);
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

async function loadPool(): Promise<void> {
  try {
    pool.value = await PermissionAPI.getPermissionPoolApi();
  } catch {
    pool.value = [];
  }
}

function toggleRow(node: PermissionGroupRecord): void {
  expanded[node.id] = !expanded[node.id];
}

function toggleCode(code: string): void {
  selectedCodes.value = selectedCodes.value.includes(code)
    ? selectedCodes.value.filter((item) => item !== code)
    : [...selectedCodes.value, code];
}

function removeExtraCode(code: string): void {
  selectedCodes.value = selectedCodes.value.filter((item) => item !== code);
}

async function openCreate(parent?: PermissionGroupRecord): Promise<void> {
  resetForm();
  form.parentId = parent ? String(parent.id) : '0';
  selectedCodes.value = [];
  effectiveCodes.value = [];
  keyword.value = '';
  dialogVisible.value = true;
}

async function openEdit(node: PermissionGroupRecord): Promise<void> {
  resetForm();
  try {
    const detail = await PermissionAPI.getPermissionGroupDetailApi(node.id);
    Object.assign(form, {
      description: detail.description ?? '',
      groupCode: detail.groupCode,
      groupName: detail.groupName,
      id: detail.id,
      parentId: String(detail.parentId ?? 0),
      priority: detail.priority ?? 0,
      status: detail.status === StatusEnabled,
    } satisfies GroupFormState);
    selectedCodes.value = [...(detail.directPermissions ?? [])];
    effectiveCodes.value = [...(detail.effectivePermissions ?? [])];
    keyword.value = '';
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭；请求拦截器已经提示具体错误。
    dialogVisible.value = false;
  }
}

async function submitForm(): Promise<void> {
  const groupName = form.groupName.trim();
  if (!groupName) return;
  if (!isEditing.value && !form.groupCode.trim()) return;

  submitting.value = true;
  try {
    const status = form.status ? StatusEnabled : StatusDisabled;
    if (isEditing.value) {
      await PermissionAPI.updatePermissionGroupApi({
        description: form.description.trim(),
        groupName,
        id: form.id,
        parentId: Number(form.parentId),
        permissionCodes: selectedCodes.value,
        priority: Number(form.priority) || 0,
        status,
      });
      notify($t('systemPermissionGroup.updated', { name: groupName }));
    } else {
      await PermissionAPI.createPermissionGroupApi({
        description: form.description.trim(),
        groupCode: form.groupCode.trim(),
        groupName,
        parentId: Number(form.parentId),
        permissionCodes: selectedCodes.value,
        priority: Number(form.priority) || 0,
        status,
      });
      notify($t('systemPermissionGroup.created', { name: groupName }));
    }
    dialogVisible.value = false;
    await loadGroups();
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
    await PermissionAPI.deletePermissionGroupApi(target.id);
    await loadGroups();
  } catch {
    // 存在子组或主体绑定时服务端会拒绝，错误由拦截器提示。
  } finally {
    deleteTarget.value = undefined;
  }
}

function requestDelete(row: PermissionGroupRecord): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

function onDeleteOpenChange(value: boolean): void {
  deleteVisible.value = value;
}

function updatePriority(value: string | number): void {
  const parsed = Number(value);
  form.priority = Number.isFinite(parsed) ? Math.trunc(parsed) : 0;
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

async function loadBindings(): Promise<void> {
  const subjectId = Number(bindingSubjectId.value);
  if (!Number.isFinite(subjectId) || subjectId <= 0) return;
  bindingLoading.value = true;
  try {
    const result = await PermissionAPI.getPermissionGroupBindingsApi(
      bindingSubjectType.value,
      subjectId,
    );
    bindingGroupIDs.value = (result.bindings ?? []).map(
      (binding) => binding.groupId,
    );
    for (const binding of result.bindings ?? []) {
      bindingExpire[binding.groupId] = binding.expireAt ?? 0;
    }
  } catch {
    bindingGroupIDs.value = [];
  } finally {
    bindingLoading.value = false;
  }
}

async function saveBindings(): Promise<void> {
  const subjectId = Number(bindingSubjectId.value);
  if (!Number.isFinite(subjectId) || subjectId <= 0) return;
  bindingSaving.value = true;
  try {
    const bindings: PermissionGroupBinding[] = bindingGroupIDs.value.map(
      (groupId) => ({
        expireAt: bindingExpire[groupId] ?? 0,
        groupId,
      }),
    );
    await PermissionAPI.replacePermissionGroupBindingsApi(
      bindingSubjectType.value,
      subjectId,
      bindings,
    );
    notify($t('systemPermissionGroup.bindingsSaved'));
    await loadBindings();
  } catch {
    // 绑定替换失败由拦截器提示，界面保持原值。
  } finally {
    bindingSaving.value = false;
  }
}

function addDirectGrant(): void {
  // 优先选中尚未使用且启用的权限码，避免新增行立即构成重复配置。
  const used = new Set(directGrants.value.map((row) => row.permission));
  const candidate =
    assignablePool.value.find((item) => !used.has(item.permission)) ??
    assignablePool.value[0];
  directGrants.value = [
    ...directGrants.value,
    { effect: 'allow', expireAt: 0, permission: candidate?.permission ?? '' },
  ];
}

function removeDirectGrant(index: number): void {
  directGrants.value = directGrants.value.filter(
    (_, current) => current !== index,
  );
}

function updateDirectGrant(
  index: number,
  patch: Partial<SubjectPermission>,
): void {
  directGrants.value = directGrants.value.map((row, current) =>
    current === index ? { ...row, ...patch } : row,
  );
}

function updateDirectExpire(index: number, value: string | number): void {
  const parsed = Number(value);
  updateDirectGrant(index, {
    expireAt: Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : 0,
  });
}

async function loadDirectPermissions(): Promise<void> {
  const subjectId = Number(directSubjectId.value);
  if (!Number.isFinite(subjectId) || subjectId <= 0) return;

  directLoading.value = true;
  try {
    const result = await PermissionAPI.getSubjectPermissionsApi(
      directSubjectType.value,
      subjectId,
    );
    directGrants.value = (result.permissions ?? []).map((item) => ({
      effect: item.effect,
      expireAt: item.expireAt ?? 0,
      permission: item.permission,
    }));
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    directLoading.value = false;
  }
}

async function saveDirectPermissions(): Promise<void> {
  const subjectId = Number(directSubjectId.value);
  if (!Number.isFinite(subjectId) || subjectId <= 0 || !canSaveDirect.value) {
    return;
  }

  directSaving.value = true;
  try {
    await PermissionAPI.replaceSubjectPermissionsApi(
      directSubjectType.value,
      subjectId,
      directGrants.value.map((row) => ({
        effect: row.effect,
        expireAt: row.expireAt,
        permission: row.permission,
      })),
    );
    notify($t('systemPermissionGroup.directSaved'));
    await loadDirectPermissions();
  } catch {
    // 完整替换失败由拦截器提示，界面保留当前编辑内容。
  } finally {
    directSaving.value = false;
  }
}

onMounted(async () => {
  await Promise.all([loadGroups(), loadPool()]);
});
</script>

<template>
  <div class="space-y-4">
    <DataPanel
      :description="$t('systemPermissionGroup.permissionHint')"
      :padded="false"
      :title="$t('route.permissionGroup')"
    >
      <template #actions>
        <AccessControl :codes="['sys:permission-group:edit']">
          <Button type="button" @click="openCreate()">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemPermissionGroup.create') }}
          </Button>
        </AccessControl>
      </template>
    </DataPanel>

    <DataTable
      :empty="flattenedGroups.length === 0"
      :empty-text="$t('systemPermissionGroup.empty')"
      :loading="loading"
      min-width="60rem"
    >
      <template #header>
        <th class="min-w-56 px-4 py-2.5 font-medium">
          {{ $t('systemPermissionGroup.groupName') }}
        </th>
        <th class="min-w-48 px-4 py-2.5 font-medium">
          {{ $t('systemPermissionGroup.code') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemPermissionGroup.priority') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemPermissionGroup.permissions') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemPermissionGroup.status') }}
        </th>
        <th class="w-40 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>
      <tr
        v-for="row in flattenedGroups"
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
            <span class="font-medium break-words">
              {{ row.node.groupName }}
            </span>
          </span>
        </td>
        <td class="px-4 py-2.5">
          <code
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs whitespace-nowrap"
          >
            {{ row.node.groupCode }}
          </code>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.node.priority }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 text-xs tabular-nums">
          {{
            $t('systemPermissionGroup.permissionCount', {
              direct: row.node.directPermissions?.length ?? 0,
              effective: row.node.effectivePermissions?.length ?? 0,
            })
          }}
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="row.node.status === 1 ? 'success' : 'muted'" dot>
            {{
              row.node.status === 1
                ? $t('systemPermissionGroup.statusEnabled')
                : $t('systemPermissionGroup.statusDisabled')
            }}
          </StatusBadge>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:permission-group:edit']">
              <Button
                :aria-label="$t('systemPermissionGroup.childGroup')"
                :title="$t('systemPermissionGroup.childGroup')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openCreate(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:corner-down-right" />
              </Button>
              <Button
                :aria-label="$t('systemPermissionGroup.edit')"
                :title="$t('systemPermissionGroup.edit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openEdit(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:pencil" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:permission-group:delete']">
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
    </DataTable>

    <DataPanel
      :description="$t('systemPermissionGroup.bindingsHint')"
      :title="$t('systemPermissionGroup.bindings')"
    >
      <div class="flex flex-wrap items-end gap-3">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemPermissionGroup.subjectType')
          }}</span>
          <Select v-model="bindingSubjectType">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="option in subjectTypeOptions"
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
            $t('systemPermissionGroup.subjectId')
          }}</span>
          <Input v-model="bindingSubjectId" class="h-9 w-32" type="number" />
        </label>
        <Button
          :disabled="bindingLoading"
          type="button"
          variant="outline"
          @click="loadBindings"
        >
          {{ $t('systemPermissionGroup.loadBindings') }}
        </Button>
      </div>

      <div
        v-if="bindingCandidates.length > 0"
        class="border-border/60 mt-4 max-h-64 space-y-1 overflow-y-auto rounded-lg border p-3"
      >
        <div
          v-for="candidate in bindingCandidates"
          :key="candidate.value"
          class="flex items-center gap-3 py-1"
          :style="{ paddingLeft: `${candidate.depth * 16}px` }"
        >
          <Checkbox
            :aria-label="candidate.label"
            :model-value="candidate.checked"
            @update:model-value="toggleBindingGroup(Number(candidate.value))"
          />
          <span class="flex-1 text-sm">{{ candidate.label }}</span>
          <Input
            v-if="candidate.checked"
            class="h-8 w-40"
            type="number"
            :model-value="bindingExpire[Number(candidate.value)] ?? 0"
            @update:model-value="
              (value: string | number) =>
                updateBindingExpire(Number(candidate.value), value)
            "
          />
        </div>
      </div>

      <div class="mt-4">
        <AccessControl :codes="['sys:permission-group-binding:edit']">
          <Button :disabled="bindingSaving" type="button" @click="saveBindings">
            {{ $t('systemPermissionGroup.save') }}
          </Button>
        </AccessControl>
      </div>
    </DataPanel>

    <DataPanel
      :description="$t('systemPermissionGroup.directHint')"
      :title="$t('systemPermissionGroup.directPanel')"
    >
      <div class="flex flex-wrap items-end gap-3">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemPermissionGroup.subjectType')
          }}</span>
          <Select v-model="directSubjectType">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="option in subjectTypeOptions"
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
            $t('systemPermissionGroup.subjectId')
          }}</span>
          <Input v-model="directSubjectId" class="h-9 w-32" type="number" />
        </label>
        <Button
          :disabled="directLoading"
          type="button"
          variant="outline"
          @click="loadDirectPermissions"
        >
          {{ $t('systemPermissionGroup.directLoad') }}
        </Button>
        <AccessControl :codes="['sys:subject-permission:edit']">
          <Button
            :disabled="directLoading"
            type="button"
            variant="outline"
            @click="addDirectGrant"
          >
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemPermissionGroup.directAdd') }}
          </Button>
        </AccessControl>
      </div>

      <div v-if="directGrants.length > 0" class="mt-4 space-y-2">
        <div
          v-for="(row, index) in directGrants"
          :key="`${index}-${row.permission}`"
          class="border-border/60 flex flex-wrap items-center gap-2 rounded-lg border p-2"
        >
          <Select
            :model-value="row.permission"
            @update:model-value="
              (value) => updateDirectGrant(index, { permission: String(value) })
            "
          >
            <SelectTrigger class="h-9 min-w-72 flex-1 font-mono text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent class="max-h-72">
              <SelectItem
                v-for="item in assignablePool"
                :key="item.permission"
                :value="item.permission"
              >
                {{ item.permission }}
              </SelectItem>
            </SelectContent>
          </Select>

          <Select
            :model-value="row.effect"
            @update:model-value="
              (value) =>
                updateDirectGrant(index, {
                  effect: value === 'deny' ? 'deny' : 'allow',
                })
            "
          >
            <SelectTrigger class="h-9 w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="allow">{{
                $t('systemPermissionGroup.effectAllow')
              }}</SelectItem>
              <SelectItem value="deny">{{
                $t('systemPermissionGroup.effectDeny')
              }}</SelectItem>
            </SelectContent>
          </Select>

          <Input
            class="h-9 w-40"
            min="0"
            :placeholder="$t('systemPermissionGroup.expireAtPlaceholder')"
            type="number"
            :model-value="row.expireAt"
            @update:model-value="(value) => updateDirectExpire(index, value)"
          />

          <StatusBadge
            v-if="directRowIssue(row)"
            :tone="directRowIssue(row) === 'expired' ? 'warning' : 'danger'"
          >
            {{
              directRowIssue(row) === 'expired'
                ? $t('systemPermissionGroup.directExpired')
                : directRowIssue(row) === 'missing'
                  ? $t('systemPermissionGroup.directMissing')
                  : $t('systemPermissionGroup.directUnavailable')
            }}
          </StatusBadge>

          <Button
            :aria-label="$t('common.delete')"
            class="text-muted-foreground hover:text-destructive"
            size="icon-sm"
            type="button"
            variant="ghost"
            @click="removeDirectGrant(index)"
          >
            <QinIcon class="size-4" icon="lucide:trash-2" />
          </Button>
        </div>

        <p
          v-if="directDuplicateCodes.size > 0"
          class="text-destructive text-xs"
        >
          {{ $t('systemPermissionGroup.directDuplicate') }}
        </p>
        <p v-else class="text-muted-foreground text-xs">
          {{ $t('systemPermissionGroup.directExpireHint') }}
        </p>
      </div>

      <p v-else class="text-muted-foreground mt-4 text-sm">
        {{ $t('systemPermissionGroup.directEmpty') }}
      </p>

      <div class="mt-4">
        <AccessControl :codes="['sys:subject-permission:edit']">
          <Button
            :disabled="!canSaveDirect"
            type="button"
            @click="saveDirectPermissions"
          >
            {{ $t('systemPermissionGroup.save') }}
          </Button>
        </AccessControl>
      </div>
    </DataPanel>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {{
              isEditing
                ? $t('systemPermissionGroup.edit')
                : $t('systemPermissionGroup.create')
            }}
          </DialogTitle>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemPermissionGroup.groupName')
            }}</span>
            <Input v-model="form.groupName" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemPermissionGroup.code')
            }}</span>
            <Input
              v-model="form.groupCode"
              class="h-9 font-mono text-xs"
              :disabled="isEditing"
            />
            <span v-if="!isEditing" class="text-muted-foreground text-xs">
              {{ $t('systemPermissionGroup.codeHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemPermissionGroup.parent')
            }}</span>
            <Select v-model="form.parentId">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">
                  {{ $t('systemPermissionGroup.parentRoot') }}
                </SelectItem>
                <SelectItem
                  v-for="option in parentGroupOptions"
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
              $t('systemPermissionGroup.priority')
            }}</span>
            <Input
              :model-value="form.priority"
              class="h-9"
              type="number"
              @update:model-value="updatePriority"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">{{
              $t('systemPermissionGroup.description')
            }}</span>
            <Input v-model="form.description" class="h-9" maxlength="255" />
          </label>

          <label class="flex items-center justify-between gap-2 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemPermissionGroup.status')
            }}</span>
            <Switch
              v-model="form.status"
              :aria-label="$t('systemPermissionGroup.status')"
            />
          </label>

          <div class="sm:col-span-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-muted-foreground text-sm">
                {{
                  $t('systemPermissionGroup.selectedCount', {
                    count: selectedCodes.length,
                  })
                }}
              </span>
              <Input
                v-model="keyword"
                class="h-8 w-60"
                :placeholder="$t('systemPermissionGroup.permissionSearch')"
              />
            </div>

            <div
              v-if="extraCodes.length > 0"
              class="border-border/60 bg-muted/20 mt-3 rounded-lg border p-3"
            >
              <div class="text-muted-foreground text-xs">
                {{ $t('systemPermissionGroup.permissionExtra') }}
              </div>
              <div class="mt-2 flex flex-wrap gap-2">
                <button
                  v-for="code in extraCodes"
                  :key="code"
                  class="bg-background border-border/70 hover:border-destructive/60 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs transition-colors"
                  type="button"
                  @click="removeExtraCode(code)"
                >
                  {{ code }}
                  <QinIcon class="size-3" icon="lucide:x" />
                </button>
              </div>
              <div class="text-muted-foreground mt-2 text-xs">
                {{ $t('systemPermissionGroup.permissionExtraHint') }}
              </div>
            </div>

            <div
              class="border-border/60 mt-3 max-h-72 space-y-1 overflow-y-auto rounded-lg border p-3"
            >
              <label
                v-for="item in filteredPool"
                :key="item.id"
                class="hover:bg-muted/40 flex cursor-pointer items-center gap-3 rounded-md px-2 py-1"
              >
                <Checkbox
                  :aria-label="item.permission"
                  :model-value="selectedCodes.includes(item.permission)"
                  @update:model-value="toggleCode(item.permission)"
                />
                <span class="flex-1 font-mono text-xs">{{
                  item.permission
                }}</span>
                <span class="text-muted-foreground max-w-64 truncate text-xs">
                  {{ item.description }}
                </span>
              </label>
            </div>
          </div>
        </form>

        <DialogFooter>
          <span
            v-if="isEditing && isWildcardGroup"
            class="text-muted-foreground mr-auto text-xs"
          >
            <QinIcon class="mr-1 inline size-3" icon="lucide:shield-check" />
            super-administrator
          </span>
          <Button
            type="button"
            variant="outline"
            @click="dialogVisible = false"
          >
            {{ $t('common.cancel') }}
          </Button>
          <Button type="button" :disabled="submitting" @click="submitForm">
            {{ $t('systemPermissionGroup.save') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="onDeleteOpenChange">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemPermissionGroup.deleteTitle', {
                name: deleteTarget?.groupName ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemPermissionGroup.deleteConfirm') }}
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

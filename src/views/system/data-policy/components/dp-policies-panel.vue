<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import DataPolicyAPI, {
  DataPolicyAction,
  DataPolicyEffect,
  DataPolicyScope,
} from '@/api/core/data-policy';
import type {
  DataPolicyActionType,
  DataPolicyPreviewResult,
  DataPolicyRecord,
} from '@/api/core/data-policy';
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
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';

defineOptions({ name: 'DataPolicyPoliciesPanel' });

interface PolicyFormState {
  actions: DataPolicyActionType[];
  description: string;
  effect: string;
  id: number;
  policyCode: string;
  policyName: string;
  priority: number;
  resource: string;
  scopeIds: string;
  scopeKind: string;
  status: number;
}

const scopeOptions = Object.values(DataPolicyScope);
const scopeNeedsIDs = new Set<string>([
  DataPolicyScope.Users,
  DataPolicyScope.Departments,
  DataPolicyScope.DepartmentTrees,
]);

const loading = ref(false);
const submitting = ref(false);
const rows = ref<DataPolicyRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({
  policyCode: '',
  policyName: '',
  resource: '',
  status: '0',
});

const dialogVisible = ref(false);
const form = reactive<PolicyFormState>(createEmptyForm());
const isEditing = computed(() => form.id > 0);

const deleteVisible = ref(false);
const deleteTarget = ref<DataPolicyRecord>();

const previewVisible = ref(false);
const previewForm = reactive({
  action: 'read' as string,
  resource: '',
  userId: '',
});
const previewResult = ref<DataPolicyPreviewResult>();
const previewLoading = ref(false);

function createEmptyForm(): PolicyFormState {
  return {
    actions: ['read'],
    description: '',
    effect: DataPolicyEffect.Allow,
    id: 0,
    policyCode: '',
    policyName: '',
    priority: 0,
    resource: '',
    scopeIds: '',
    scopeKind: DataPolicyScope.Self,
    status: 1,
  };
}

function scopeLabel(scope: string): string {
  switch (scope) {
    case DataPolicyScope.All:
      return $t('systemDataPolicy.scopeAll');
    case DataPolicyScope.Self:
      return $t('systemDataPolicy.scopeSelf');
    case DataPolicyScope.ActorDepartments:
      return $t('systemDataPolicy.scopeActorDepartments');
    case DataPolicyScope.ActorDepartmentTrees:
      return $t('systemDataPolicy.scopeActorDepartmentTrees');
    case DataPolicyScope.Users:
      return $t('systemDataPolicy.scopeUsers');
    case DataPolicyScope.Departments:
      return $t('systemDataPolicy.scopeDepartments');
    case DataPolicyScope.DepartmentTrees:
      return $t('systemDataPolicy.scopeDepartmentTrees');
    default:
      return scope;
  }
}

function actionLabel(action: string): string {
  return $t(
    `systemDataPolicy.action${action.charAt(0).toUpperCase()}${action.slice(1)}`,
  );
}

function toggleAction(action: DataPolicyActionType): void {
  const index = form.actions.indexOf(action);
  if (index >= 0) form.actions.splice(index, 1);
  else form.actions.push(action);
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const status = Number(filters.status);
    const result = await DataPolicyAPI.getListApi({
      page: page.value,
      pageSize: pageSize.value,
      policyCode: filters.policyCode,
      policyName: filters.policyName,
      resource: filters.resource,
      ...(status === 0 ? {} : { status }),
    });
    rows.value = result.list;
    totalCount.value = result.total;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  filters.policyCode = '';
  filters.policyName = '';
  filters.resource = '';
  filters.status = '0';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function openCreate(): void {
  Object.assign(form, createEmptyForm());
  dialogVisible.value = true;
}

async function openEdit(row: DataPolicyRecord): Promise<void> {
  try {
    const detail = await DataPolicyAPI.getDetailApi(row.id);
    Object.assign(form, {
      actions: detail.actions ?? ['read'],
      description: detail.description ?? '',
      effect: detail.effect,
      id: detail.id,
      policyCode: detail.policyCode,
      policyName: detail.policyName,
      priority: detail.priority ?? 0,
      resource: detail.resource,
      scopeIds: (detail.scopeIds ?? []).join(', '),
      scopeKind: detail.scopeKind,
      status: detail.status,
    } satisfies PolicyFormState);
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
  }
}

/** 范围 ID 只在 users/departments/department_trees 下提交。 */
function parseScopeIDs(): number[] | undefined {
  if (!scopeNeedsIDs.has(form.scopeKind)) return undefined;
  return form.scopeIds
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isInteger(item) && item > 0);
}

async function submitForm(): Promise<void> {
  submitting.value = true;
  try {
    const scopeIds = parseScopeIDs();
    const mutation = {
      actions: [...form.actions],
      description: form.description.trim(),
      effect: form.effect,
      policyName: form.policyName.trim(),
      priority: Number(form.priority) || 0,
      resource: form.resource.trim(),
      scopeKind: form.scopeKind,
      status: form.status,
      ...(scopeIds ? { scopeIds } : {}),
    };
    if (form.id > 0) {
      await DataPolicyAPI.updateApi({ ...mutation, id: form.id });
    } else {
      await DataPolicyAPI.createApi({
        ...mutation,
        policyCode: form.policyCode.trim(),
      });
    }
    notify($t('systemDataPolicy.saved'));
    dialogVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    submitting.value = false;
  }
}

function requestDelete(row: DataPolicyRecord): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  deleteVisible.value = false;
  deleteTarget.value = undefined;
  if (!target) return;
  try {
    await DataPolicyAPI.deleteApi(target.id);
    notify($t('systemDataPolicy.deleted'));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

async function toggleStatus(row: DataPolicyRecord): Promise<void> {
  const next = row.status === 1 ? 2 : 1;
  try {
    await DataPolicyAPI.updateStatusApi(row.id, next);
    row.status = next;
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

function openPreview(row?: DataPolicyRecord): void {
  previewResult.value = undefined;
  previewForm.resource = row?.resource ?? '';
  previewForm.action = 'read';
  previewForm.userId = '';
  previewVisible.value = true;
}

async function submitPreview(): Promise<void> {
  previewLoading.value = true;
  try {
    previewResult.value = await DataPolicyAPI.previewApi({
      action: previewForm.action,
      resource: previewForm.resource.trim(),
      userId: Number(previewForm.userId),
    });
  } catch {
    previewResult.value = undefined;
  } finally {
    previewLoading.value = false;
  }
}

onMounted(loadList);
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemDataPolicy.policyCode') }}
          </span>
          <Input
            v-model="filters.policyCode"
            class="h-9 w-36 font-mono text-xs"
          />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemDataPolicy.policyName') }}
          </span>
          <Input v-model="filters.policyName" class="h-9 w-36" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemDataPolicy.resource') }}
          </span>
          <Input
            v-model="filters.resource"
            class="h-9 w-40 font-mono text-xs"
          />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemDataPolicy.status') }}
          </span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">
                {{ $t('systemDataPolicy.statusAll') }}
              </SelectItem>
              <SelectItem value="1">
                {{ $t('systemDataPolicy.enabled') }}
              </SelectItem>
              <SelectItem value="2">
                {{ $t('systemDataPolicy.disabled') }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemDataPolicy.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemDataPolicy.reset') }}
          </Button>
        </div>
        <div class="ml-auto flex items-center gap-2">
          <AccessControl :codes="['sys:data-policy:preview']">
            <Button type="button" variant="outline" @click="openPreview()">
              <QinIcon class="size-4" icon="lucide:scan-eye" />
              {{ $t('systemDataPolicy.preview') }}
            </Button>
          </AccessControl>
          <AccessControl :codes="['sys:data-policy:edit']">
            <Button type="button" @click="openCreate">
              <QinIcon class="size-4" icon="lucide:plus" />
              {{ $t('systemDataPolicy.create') }}
            </Button>
          </AccessControl>
        </div>
      </form>

      <p class="text-muted-foreground px-4 pb-3 text-xs leading-5">
        {{ $t('systemDataPolicy.hint') }}
      </p>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemDataPolicy.empty')"
      :loading="loading"
      min-width="72rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.policyCode') }}
        </th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.policyName') }}
        </th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.resource') }}
        </th>
        <th class="w-20 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.effect') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.scope') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.actions') }}
        </th>
        <th class="w-16 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.priority') }}
        </th>
        <th class="w-20 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.status') }}
        </th>
        <th class="w-32 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="row in rows"
        :key="row.id"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-2.5">
          <code
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
          >
            {{ row.policyCode }}
          </code>
        </td>
        <td class="px-4 py-2.5">
          <span class="font-medium">{{ row.policyName }}</span>
          <span
            v-if="row.description"
            class="text-muted-foreground ml-2 text-xs"
          >
            {{ row.description }}
          </span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 font-mono text-xs">
          {{ row.resource }}
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="row.effect === 'deny' ? 'danger' : 'success'" dot>
            {{ row.effect }}
          </StatusBadge>
        </td>
        <td class="px-4 py-2.5">
          <span class="text-xs">{{ scopeLabel(row.scopeKind) }}</span>
          <span
            v-if="row.scopeIds?.length"
            class="text-muted-foreground ml-1 font-mono text-xs"
          >
            #{{ row.scopeIds.join(',') }}
          </span>
        </td>
        <td class="px-4 py-2.5">
          <span class="text-muted-foreground font-mono text-xs">
            {{ row.actions.join(', ') }}
          </span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.priority }}
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:data-policy:status']" strategy="all">
            <Switch
              :aria-label="$t('systemDataPolicy.status')"
              :model-value="row.status === 1"
              @update:model-value="toggleStatus(row)"
            />
            <template #fallback>
              <StatusBadge :tone="row.status === 1 ? 'success' : 'muted'" dot>
                {{
                  row.status === 1
                    ? $t('systemDataPolicy.enabled')
                    : $t('systemDataPolicy.disabled')
                }}
              </StatusBadge>
            </template>
          </AccessControl>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:data-policy:preview']">
              <Button
                :aria-label="$t('systemDataPolicy.preview')"
                size="icon-sm"
                :title="$t('systemDataPolicy.preview')"
                type="button"
                variant="ghost"
                @click="openPreview(row)"
              >
                <QinIcon class="size-4" icon="lucide:scan-eye" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:data-policy:edit']">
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
            <AccessControl :codes="['sys:data-policy:delete']">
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
          :summary="$t('systemDataPolicy.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {{
              isEditing
                ? $t('systemDataPolicy.edit')
                : $t('systemDataPolicy.create')
            }}
          </DialogTitle>
          <DialogDescription>
            {{ $t('systemDataPolicy.hint') }}
          </DialogDescription>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.policyCode') }}
            </span>
            <Input
              v-model="form.policyCode"
              class="h-9 font-mono text-xs"
              :disabled="isEditing"
              maxlength="64"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.policyName') }}
            </span>
            <Input v-model="form.policyName" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.resource') }}
            </span>
            <Input
              v-model="form.resource"
              class="h-9 font-mono text-xs"
              placeholder="sys.user"
              maxlength="64"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.effect') }}
            </span>
            <Select v-model="form.effect">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem :value="DataPolicyEffect.Allow">allow</SelectItem>
                <SelectItem :value="DataPolicyEffect.Deny">deny</SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.scope') }}
            </span>
            <Select v-model="form.scopeKind">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="scope in scopeOptions"
                  :key="scope"
                  :value="scope"
                >
                  {{ scopeLabel(scope) }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.priority') }}
            </span>
            <Input v-model.number="form.priority" class="h-9" type="number" />
          </label>

          <label
            v-if="scopeNeedsIDs.has(form.scopeKind)"
            class="flex flex-col gap-1.5 text-sm sm:col-span-2"
          >
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.scopeIds') }}
            </span>
            <Input
              v-model="form.scopeIds"
              class="h-9 font-mono text-xs"
              :placeholder="$t('systemDataPolicy.scopeIdsHint')"
            />
          </label>

          <div class="flex flex-col gap-2 text-sm sm:col-span-2">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.actions') }}
            </span>
            <div class="flex flex-wrap gap-3">
              <label
                v-for="action in DataPolicyAction"
                :key="action"
                class="flex items-center gap-2"
              >
                <input
                  class="accent-primary size-4"
                  type="checkbox"
                  :checked="form.actions.includes(action)"
                  @change="toggleAction(action)"
                />
                <span class="font-mono text-xs">{{ actionLabel(action) }}</span>
              </label>
            </div>
          </div>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.description') }}
            </span>
            <Input v-model="form.description" class="h-9" maxlength="255" />
          </label>

          <label class="flex items-center gap-3 text-sm">
            <Switch
              :model-value="form.status === 1"
              @update:model-value="(value) => (form.status = value ? 1 : 2)"
            />
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.enabled') }}
            </span>
          </label>

          <DialogFooter class="sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              @click="dialogVisible = false"
            >
              {{ $t('common.cancel') }}
            </Button>
            <Button type="submit" :disabled="submitting">
              {{ $t('common.confirm') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="previewVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{{ $t('systemDataPolicy.previewTitle') }}</DialogTitle>
          <DialogDescription>
            {{ $t('systemDataPolicy.previewHint') }}
          </DialogDescription>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-3"
          @submit.prevent="submitPreview"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.previewUser') }}
            </span>
            <Input
              v-model="previewForm.userId"
              class="h-9"
              inputmode="numeric"
            />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.resource') }}
            </span>
            <Input
              v-model="previewForm.resource"
              class="h-9 font-mono text-xs"
            />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDataPolicy.action') }}
            </span>
            <Select v-model="previewForm.action">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="action in DataPolicyAction"
                  :key="action"
                  :value="action"
                >
                  {{ actionLabel(action) }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>
          <div class="sm:col-span-3">
            <Button type="submit" :disabled="previewLoading">
              <QinIcon class="size-4" icon="lucide:play" />
              {{ $t('systemDataPolicy.runPreview') }}
            </Button>
          </div>
        </form>

        <dl
          v-if="previewResult"
          class="grid grid-cols-1 gap-3 border-t pt-3 text-sm sm:grid-cols-2"
        >
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.consumerRegistered') }}
            </dt>
            <dd>
              <StatusBadge
                :tone="previewResult.consumerRegistered ? 'success' : 'muted'"
              >
                {{ previewResult.consumerRegistered ? 'yes' : 'no' }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.enforcementEnabled') }}
            </dt>
            <dd>
              <StatusBadge
                :tone="previewResult.enforcementEnabled ? 'success' : 'warning'"
              >
                {{ previewResult.enforcementEnabled ? 'yes' : 'no' }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.ready') }}
            </dt>
            <dd>
              <StatusBadge :tone="previewResult.ready ? 'success' : 'warning'">
                {{ previewResult.ready ? 'yes' : 'no' }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.reason') }}
            </dt>
            <dd class="text-xs break-all">{{ previewResult.reason || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.subjects') }}
            </dt>
            <dd class="font-mono text-xs break-all">
              {{ (previewResult.subjects ?? []).join(', ') || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.allowedScopes') }}
            </dt>
            <dd class="text-xs">
              users: {{ (previewResult.allowedUserIds ?? []).join(',') || '—' }}
              / depts:
              {{ (previewResult.allowedDepartmentIds ?? []).join(',') || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.deniedScopes') }}
            </dt>
            <dd class="text-xs">
              users: {{ (previewResult.deniedUserIds ?? []).join(',') || '—' }}
              / depts:
              {{ (previewResult.deniedDepartmentIds ?? []).join(',') || '—' }}
            </dd>
          </div>
        </dl>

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
              $t('systemDataPolicy.deleteTitle', {
                name: deleteTarget?.policyName ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemDataPolicy.deleteConfirm') }}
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

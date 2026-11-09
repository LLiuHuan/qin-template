<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import ServeLicenseAPI, { ServeLicenseStatus } from '@/api/core/serve-license';
import type {
  ServeLicenseDetail,
  ServeLicenseListParams,
  ServeLicenseRecord,
} from '@/api/core/serve-license';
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
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';

defineOptions({ name: 'SystemServeLicensePage' });

interface ServeLicenseFormState {
  allowedIps: string;
  appid: string;
  /** datetime-local 文本，提交时转成 Unix 秒。 */
  // datetime-local text converted to Unix seconds before submit.
  endAt: string;
  group: string;
  id: number;
  name: string;
  onlineLimit: number;
  remark: string;
  /** 留空表示新增时由服务端生成、修改时保留原值。 */
  // Blank means server-generated on create and unchanged on update.
  secretKey: string;
  status: number;
}

const loading = ref(false);
const exporting = ref(false);
const rows = ref<ServeLicenseRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const selectedIds = ref<number[]>([]);
const filters = reactive({
  appid: '',
  expired: 'all',
  group: '',
  name: '',
  status: 'all',
});

const dialogVisible = ref(false);
const submitting = ref(false);
const form = reactive<ServeLicenseFormState>(createEmptyForm());
const isEditing = computed(() => form.id > 0);

const detailVisible = ref(false);
const detail = ref<ServeLicenseDetail>();
const secretVisible = ref(false);

const deleteVisible = ref(false);
const deleteTargets = ref<number[]>([]);

const routesVisible = ref(false);
const routesTarget = ref<ServeLicenseRecord>();
const routesText = ref('');

const allSelected = computed(
  () =>
    rows.value.length > 0 &&
    rows.value.every((row) => selectedIds.value.includes(row.id)),
);

function pad(input: number): string {
  return String(input).padStart(2, '0');
}

function createEmptyForm(): ServeLicenseFormState {
  // 默认给一年有效期，避免新增时面对空日期还要自己算。
  // Default to one year of validity so a new record does not start with an empty date.
  const end = new Date();
  end.setFullYear(end.getFullYear() + 1);
  return {
    allowedIps: '',
    appid: '',
    endAt: toDatetimeLocal(Math.floor(end.getTime() / 1000)),
    group: '',
    id: 0,
    name: '',
    onlineLimit: 1,
    remark: '',
    secretKey: '',
    status: ServeLicenseStatus.Enabled,
  };
}

/** 列表返回 gtime 文本，详情返回 Unix 秒，两者都要能格式化。 */
// The list returns gtime text while the detail returns Unix seconds; both must format.
function formatDateTime(value?: null | number | string): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'number' && value <= 0) return '—';
  const date =
    typeof value === 'number' ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 把 Unix 秒反解成 datetime-local 需要的本地文本。 */
// Convert Unix seconds back into the local text datetime-local expects.
function toDatetimeLocal(seconds?: null | number): string {
  if (!seconds || seconds <= 0) return '';
  const date = new Date(seconds * 1000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** 把 datetime-local 文本转成 Unix 秒；无效输入返回 0 由调用方拦截。 */
// Convert datetime-local text into Unix seconds; invalid input returns 0 for the caller to reject.
function toUnixSeconds(value: string): number {
  if (!value) return 0;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 0
    : Math.floor(parsed.getTime() / 1000);
}

function buildFilterParams(): ServeLicenseListParams {
  return {
    appid: filters.appid.trim(),
    expired:
      filters.expired === 'all' ? undefined : filters.expired === 'expired',
    group: filters.group.trim(),
    name: filters.name.trim(),
    status: filters.status === 'all' ? undefined : Number(filters.status),
  };
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const result = await ServeLicenseAPI.getListApi({
      ...buildFilterParams(),
      page: page.value,
      pageSize: pageSize.value,
    });
    rows.value = result.list;
    totalCount.value = result.totalCount;
    // 翻页或筛选后旧的选中项可能已不存在，统一清空避免误删。
    // Old selections may no longer exist after paging or filtering, so clear them to avoid deleting the wrong rows.
    selectedIds.value = [];
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
    // The interceptor already reports errors; keep the last successful result.
  } finally {
    loading.value = false;
  }
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  filters.appid = '';
  filters.expired = 'all';
  filters.group = '';
  filters.name = '';
  filters.status = 'all';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function toggleSelection(id: number): void {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((item) => item !== id)
    : [...selectedIds.value, id];
}

function toggleSelectAll(value: boolean | 'indeterminate'): void {
  selectedIds.value = value === true ? rows.value.map((row) => row.id) : [];
}

function openCreate(): void {
  Object.assign(form, createEmptyForm());
  dialogVisible.value = true;
}

async function openEdit(row: ServeLicenseRecord): Promise<void> {
  try {
    const record = await ServeLicenseAPI.getDetailApi(row.id);
    Object.assign(form, {
      allowedIps: record.allowedIps ?? '',
      appid: record.appid ?? '',
      endAt: toDatetimeLocal(record.endAt),
      group: record.group ?? '',
      id: record.id,
      name: record.name ?? '',
      onlineLimit: record.onlineLimit || 1,
      remark: record.remark ?? '',
      secretKey: '',
      status: record.status,
    } satisfies ServeLicenseFormState);
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
    // Keep the dialog closed when the detail request fails.
  }
}

async function submitForm(): Promise<void> {
  const endAt = toUnixSeconds(form.endAt);
  if (!endAt) {
    notify($t('systemServeLicense.endAtRequired'));
    return;
  }
  submitting.value = true;
  try {
    const secretKey = form.secretKey.trim();
    await ServeLicenseAPI.saveApi({
      allowedIps: form.allowedIps.trim(),
      appid: form.appid.trim(),
      endAt,
      group: form.group.trim(),
      name: form.name.trim(),
      onlineLimit: Number(form.onlineLimit) || 1,
      remark: form.remark.trim(),
      status: form.status,
      ...(secretKey ? { secretKey } : {}),
      ...(form.id > 0 ? { id: form.id } : {}),
    });
    notify($t('systemServeLicense.saved'));
    dialogVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  } finally {
    submitting.value = false;
  }
}

async function openDetail(row: ServeLicenseRecord): Promise<void> {
  try {
    detail.value = await ServeLicenseAPI.getDetailApi(row.id);
    secretVisible.value = false;
    detailVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
    // Keep the dialog closed when the detail request fails.
  }
}

async function toggleStatus(row: ServeLicenseRecord): Promise<void> {
  const next =
    row.status === ServeLicenseStatus.Enabled
      ? ServeLicenseStatus.Disabled
      : ServeLicenseStatus.Enabled;
  try {
    await ServeLicenseAPI.updateStatusApi(row.id, next);
    row.status = next;
    notify($t('systemServeLicense.statusUpdated'));
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  }
}

function requestDelete(ids: number[]): void {
  if (ids.length === 0) return;
  if (ids.length > 100) {
    notify($t('systemServeLicense.tooManyDelete'));
    return;
  }
  deleteTargets.value = [...ids];
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  // 关闭弹窗会清空 deleteTargets，必须在清空前把引用留在局部变量里。
  // Closing the dialog clears deleteTargets, so keep the reference in a local variable before clearing.
  const ids = deleteTargets.value;
  deleteVisible.value = false;
  deleteTargets.value = [];
  if (ids.length === 0) return;
  try {
    await ServeLicenseAPI.deleteApi(ids);
    notify($t('systemServeLicense.deleted', { count: ids.length }));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  }
}

function requestBulkDelete(): void {
  requestDelete(selectedIds.value);
}

function openRoutes(row: ServeLicenseRecord): void {
  routesTarget.value = row;
  routesText.value = (row.routes ?? []).join('\n');
  routesVisible.value = true;
}

async function submitRoutes(): Promise<void> {
  const target = routesTarget.value;
  if (!target) return;
  const routes = routesText.value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (routes.length > 500) {
    notify($t('systemServeLicense.routesTooMany'));
    return;
  }
  try {
    // 空清单提交 null，让后端回落到默认分组路由。
    // Submit null for an empty list so the backend falls back to the default group routes.
    await ServeLicenseAPI.assignRoutesApi(
      target.id,
      routes.length > 0 ? routes : null,
    );
    notify($t('systemServeLicense.routesSaved'));
    routesVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  }
}

async function exportList(): Promise<void> {
  exporting.value = true;
  try {
    const { blob, filename } =
      await ServeLicenseAPI.exportApi(buildFilterParams());
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    notify($t('systemServeLicense.exported'));
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  } finally {
    exporting.value = false;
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
            {{ $t('systemServeLicense.group') }}
          </span>
          <Input v-model="filters.group" class="h-9 w-36" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemServeLicense.name') }}
          </span>
          <Input v-model="filters.name" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemServeLicense.appid') }}
          </span>
          <Input v-model="filters.appid" class="h-9 w-40 font-mono text-xs" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemServeLicense.status') }}
          </span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {{ $t('systemServeLicense.statusAll') }}
              </SelectItem>
              <SelectItem value="1">
                {{ $t('systemServeLicense.statusEnabled') }}
              </SelectItem>
              <SelectItem value="2">
                {{ $t('systemServeLicense.statusDisabled') }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemServeLicense.expiredFilter') }}
          </span>
          <Select v-model="filters.expired">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {{ $t('systemServeLicense.expiredAll') }}
              </SelectItem>
              <SelectItem value="expired">
                {{ $t('systemServeLicense.expiredOnly') }}
              </SelectItem>
              <SelectItem value="valid">
                {{ $t('systemServeLicense.unexpiredOnly') }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemServeLicense.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemServeLicense.reset') }}
          </Button>
        </div>
        <div class="ml-auto flex flex-wrap items-center gap-2">
          <AccessControl :codes="['sys:serve-license:delete']">
            <Button
              v-if="selectedIds.length > 0"
              class="text-destructive"
              :disabled="selectedIds.length > 100"
              :title="
                selectedIds.length > 100
                  ? $t('systemServeLicense.tooManyDelete')
                  : ''
              "
              type="button"
              variant="outline"
              @click="requestBulkDelete"
            >
              <QinIcon class="size-4" icon="lucide:trash-2" />
              {{
                $t('systemServeLicense.deleteSelected', {
                  count: selectedIds.length,
                })
              }}
            </Button>
          </AccessControl>
          <AccessControl :codes="['sys:serve-license:export']">
            <Button
              :disabled="exporting"
              type="button"
              variant="outline"
              @click="exportList"
            >
              <QinIcon class="size-4" icon="lucide:download" />
              {{ $t('systemServeLicense.export') }}
            </Button>
          </AccessControl>
          <AccessControl :codes="['sys:serve-license:edit']">
            <Button type="button" @click="openCreate">
              <QinIcon class="size-4" icon="lucide:plus" />
              {{ $t('systemServeLicense.create') }}
            </Button>
          </AccessControl>
        </div>
      </form>

      <p class="text-muted-foreground px-4 pb-3 text-xs leading-5">
        {{ $t('systemServeLicense.listHint') }}
      </p>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemServeLicense.empty')"
      :loading="loading"
      min-width="78rem"
    >
      <template #header>
        <th class="w-10 px-4 py-2.5">
          <Checkbox
            :aria-label="$t('systemServeLicense.selectAll')"
            :model-value="allSelected"
            @update:model-value="toggleSelectAll"
          />
        </th>
        <th class="w-16 px-4 py-2.5 font-medium">
          {{ $t('systemServeLicense.id') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemServeLicense.group') }}
        </th>
        <th class="w-36 px-4 py-2.5 font-medium">
          {{ $t('systemServeLicense.name') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemServeLicense.appid') }}
        </th>
        <th class="w-20 px-4 py-2.5 font-medium">
          {{ $t('systemServeLicense.onlineLimit') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemServeLicense.allowedIps') }}
        </th>
        <th class="w-36 px-4 py-2.5 font-medium">
          {{ $t('systemServeLicense.lastLogin') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemServeLicense.endAt') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemServeLicense.status') }}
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
          <Checkbox
            :aria-label="$t('systemServeLicense.selectRow')"
            :model-value="selectedIds.includes(row.id)"
            @update:model-value="toggleSelection(row.id)"
          />
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.id }}
        </td>
        <td class="px-4 py-2.5">{{ row.group || '—' }}</td>
        <td class="px-4 py-2.5 font-medium">{{ row.name }}</td>
        <td class="px-4 py-2.5">
          <code
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs break-all"
          >
            {{ row.appid }}
          </code>
        </td>
        <td class="px-4 py-2.5 tabular-nums">{{ row.onlineLimit }}</td>
        <td class="text-muted-foreground px-4 py-2.5">
          <span
            class="block max-w-40 truncate font-mono text-xs"
            :title="row.allowedIps || $t('systemServeLicense.unlimited')"
          >
            {{ row.allowedIps || $t('systemServeLicense.unlimited') }}
          </span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatDateTime(row.lastLoginAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex flex-col items-start gap-1">
            <span
              class="tabular-nums"
              :class="row.expired ? 'text-destructive font-medium' : ''"
            >
              {{ formatDateTime(row.endAt) }}
            </span>
            <StatusBadge v-if="row.expired" tone="danger" dot>
              {{ $t('systemServeLicense.expired') }}
            </StatusBadge>
            <StatusBadge v-else tone="success" dot>
              {{ $t('systemServeLicense.unexpired') }}
            </StatusBadge>
          </div>
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:serve-license:status']" strategy="all">
            <Switch
              :aria-label="$t('systemServeLicense.status')"
              :model-value="row.status === ServeLicenseStatus.Enabled"
              @update:model-value="toggleStatus(row)"
            />
            <template #fallback>
              <StatusBadge
                :tone="
                  row.status === ServeLicenseStatus.Enabled
                    ? 'success'
                    : 'muted'
                "
                dot
              >
                {{
                  row.status === ServeLicenseStatus.Enabled
                    ? $t('systemServeLicense.statusEnabled')
                    : $t('systemServeLicense.statusDisabled')
                }}
              </StatusBadge>
            </template>
          </AccessControl>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:serve-license:view']">
              <Button
                :aria-label="$t('systemServeLicense.detail')"
                size="icon-sm"
                :title="$t('systemServeLicense.detail')"
                type="button"
                variant="ghost"
                @click="openDetail(row)"
              >
                <QinIcon class="size-4" icon="lucide:eye" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:serve-license:routes']">
              <Button
                :aria-label="$t('systemServeLicense.routes')"
                size="icon-sm"
                :title="$t('systemServeLicense.routes')"
                type="button"
                variant="ghost"
                @click="openRoutes(row)"
              >
                <QinIcon class="size-4" icon="lucide:route" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:serve-license:edit']">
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
            <AccessControl :codes="['sys:serve-license:delete']">
              <Button
                :aria-label="$t('common.delete')"
                class="text-muted-foreground hover:text-destructive"
                size="icon-sm"
                :title="$t('common.delete')"
                type="button"
                variant="ghost"
                @click="requestDelete([row.id])"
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
          :summary="
            $t('systemServeLicense.summary', {
              total: totalCount,
              selected: selectedIds.length,
            })
          "
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {{
              isEditing
                ? $t('systemServeLicense.edit')
                : $t('systemServeLicense.create')
            }}
          </DialogTitle>
          <DialogDescription>
            {{ $t('systemServeLicense.formHint') }}
          </DialogDescription>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.group') }}
            </span>
            <Input v-model="form.group" class="h-9" maxlength="64" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.name') }}
            </span>
            <Input v-model="form.name" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.appid') }}
            </span>
            <Input
              v-model="form.appid"
              class="h-9 font-mono text-xs"
              maxlength="64"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.endAt') }}
            </span>
            <Input v-model="form.endAt" class="h-9" type="datetime-local" />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.endAtHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.onlineLimit') }}
            </span>
            <Input
              v-model.number="form.onlineLimit"
              class="h-9"
              min="1"
              type="number"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.allowedIps') }}
            </span>
            <Input
              v-model="form.allowedIps"
              class="h-9 font-mono text-xs"
              maxlength="512"
            />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.allowedIpsHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.secretKey') }}
            </span>
            <Input
              v-model="form.secretKey"
              autocomplete="off"
              class="h-9 font-mono text-xs"
              maxlength="128"
              :placeholder="
                isEditing
                  ? $t('systemServeLicense.secretKeyEditPlaceholder')
                  : $t('systemServeLicense.secretKeyCreatePlaceholder')
              "
            />
            <span class="text-muted-foreground text-xs leading-5">
              {{
                isEditing
                  ? $t('systemServeLicense.secretKeyEditHint')
                  : $t('systemServeLicense.secretKeyCreateHint')
              }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.remark') }}
            </span>
            <textarea
              v-model="form.remark"
              class="border-input bg-background placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 min-h-20 w-full rounded-md border px-3 py-2 text-sm shadow-xs transition-[color,border-color] outline-none focus-visible:ring-[3px]"
              maxlength="500"
              :placeholder="$t('systemServeLicense.remarkPlaceholder')"
            ></textarea>
          </label>

          <label class="flex items-center gap-3 text-sm sm:col-span-2">
            <Switch
              :model-value="form.status === ServeLicenseStatus.Enabled"
              @update:model-value="
                (value) =>
                  (form.status = value
                    ? ServeLicenseStatus.Enabled
                    : ServeLicenseStatus.Disabled)
              "
            />
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.enableLicense') }}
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

    <Dialog v-model:open="detailVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{{ $t('systemServeLicense.detailTitle') }}</DialogTitle>
          <DialogDescription>
            {{ $t('systemServeLicense.detailHint') }}
          </DialogDescription>
        </DialogHeader>

        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.id') }}
            </dt>
            <dd class="tabular-nums">{{ detail?.id ?? '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.group') }}
            </dt>
            <dd>{{ detail?.group || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.name') }}
            </dt>
            <dd>{{ detail?.name || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.appid') }}
            </dt>
            <dd class="font-mono text-xs break-all">
              {{ detail?.appid || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.onlineLimit') }}
            </dt>
            <dd class="tabular-nums">{{ detail?.onlineLimit ?? '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.allowedIps') }}
            </dt>
            <dd class="font-mono text-xs break-all">
              {{ detail?.allowedIps || $t('systemServeLicense.unlimited') }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.lastLogin') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatDateTime(detail?.lastLoginAt) }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.endAt') }}
            </dt>
            <dd class="tabular-nums">{{ formatDateTime(detail?.endAt) }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.expiredFilter') }}
            </dt>
            <dd>
              <StatusBadge :tone="detail?.expired ? 'danger' : 'success'" dot>
                {{
                  detail?.expired
                    ? $t('systemServeLicense.expired')
                    : $t('systemServeLicense.unexpired')
                }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.status') }}
            </dt>
            <dd>
              <StatusBadge
                :tone="
                  detail?.status === ServeLicenseStatus.Enabled
                    ? 'success'
                    : 'muted'
                "
                dot
              >
                {{
                  detail?.status === ServeLicenseStatus.Enabled
                    ? $t('systemServeLicense.statusEnabled')
                    : $t('systemServeLicense.statusDisabled')
                }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.secretKey') }}
            </dt>
            <dd class="flex items-center gap-2">
              <code
                class="bg-muted/60 text-foreground/80 min-w-0 flex-1 rounded px-1.5 py-0.5 font-mono text-xs break-all"
              >
                {{
                  secretVisible
                    ? detail?.secretKey || '—'
                    : $t('systemServeLicense.secretMasked')
                }}
              </code>
              <Button
                :aria-label="
                  secretVisible
                    ? $t('systemServeLicense.hideSecret')
                    : $t('systemServeLicense.showSecret')
                "
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="secretVisible = !secretVisible"
              >
                <QinIcon
                  class="size-4"
                  :icon="secretVisible ? 'lucide:eye-off' : 'lucide:eye'"
                />
              </Button>
            </dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.routes') }}
            </dt>
            <dd class="text-muted-foreground text-xs leading-5">
              {{
                (detail?.routes ?? []).length > 0
                  ? $t('systemServeLicense.routesAssigned', {
                      count: (detail?.routes ?? []).length,
                    })
                  : $t('systemServeLicense.routesDefault')
              }}
            </dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemServeLicense.remark') }}
            </dt>
            <dd class="text-muted-foreground whitespace-pre-wrap">
              {{ detail?.remark || '—' }}
            </dd>
          </div>
        </dl>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="detailVisible = false"
          >
            {{ $t('common.close') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="routesVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemServeLicense.routesTitle') }}</DialogTitle>
          <DialogDescription>
            {{
              $t('systemServeLicense.routesTarget', {
                name: routesTarget?.name ?? '',
              })
            }}
          </DialogDescription>
        </DialogHeader>

        <form class="grid grid-cols-1 gap-4" @submit.prevent="submitRoutes">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemServeLicense.routes') }}
            </span>
            <textarea
              v-model="routesText"
              class="border-input bg-background placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 min-h-48 w-full rounded-md border px-3 py-2 font-mono text-xs shadow-xs transition-[color,border-color] outline-none focus-visible:ring-[3px]"
              :placeholder="$t('systemServeLicense.routesPlaceholder')"
              spellcheck="false"
            ></textarea>
            <span class="text-muted-foreground text-xs leading-5">
              {{ $t('systemServeLicense.routesHint') }}
            </span>
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              @click="routesVisible = false"
            >
              {{ $t('common.cancel') }}
            </Button>
            <Button type="submit">{{ $t('common.confirm') }}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="deleteVisible = $event">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemServeLicense.deleteTitle', {
                count: deleteTargets.length,
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemServeLicense.deleteConfirm') }}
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

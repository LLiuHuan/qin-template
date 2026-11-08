<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import CronAPI, { CronPolicy, CronStatus } from '@/api/core/cron';
import type {
  CronGroupTreeNode,
  CronJobEditPayload,
  CronJobRecord,
  CronRuntimeSyncRecord,
} from '@/api/core/cron';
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

import {
  createRequestKey,
  formatUnixSeconds,
  policyLabelKey,
  syncStatusMeta,
} from '../utils';

defineOptions({ name: 'SystemCronJobsPanel' });

interface JobFormState {
  count: number;
  groupId: string;
  id: number;
  name: string;
  params: string;
  pattern: string;
  policy: number;
  remark: string;
  sort: number;
  title: string;
}

const loading = ref(false);
const submitting = ref(false);
const rows = ref<CronJobRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({ groupId: '0', name: '', status: '0' });

const groupOptions = ref<CronGroupTreeNode[]>([]);
const groupTree = ref<CronGroupTreeNode[]>([]);

const dialogVisible = ref(false);
const form = reactive<JobFormState>(createEmptyForm());
const isEditing = computed(() => form.id > 0);

const deleteVisible = ref(false);
const deleteTarget = ref<CronJobRecord>();

const executeVisible = ref(false);
const executeTarget = ref<CronJobRecord>();
const executeForm = reactive({ requestKey: '', timeoutSeconds: 30 });

const syncVisible = ref(false);
const syncTarget = ref<CronJobRecord>();
const syncRecord = ref<CronRuntimeSyncRecord>();

/** 分组树压平成下拉项，保留层级缩进用于区分同名子分组。 */
const flatGroups = computed(() => {
  const result: { depth: number; label: string; value: string }[] = [];
  const walk = (nodes: CronGroupTreeNode[], depth: number): void => {
    for (const node of nodes) {
      result.push({ depth, label: node.name, value: String(node.id) });
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(groupTree.value, 0);
  return result;
});

function createEmptyForm(): JobFormState {
  return {
    count: 0,
    groupId: '0',
    id: 0,
    name: '',
    params: '',
    pattern: '',
    policy: CronPolicy.Single,
    remark: '',
    sort: 0,
    title: '',
  };
}

async function loadGroups(): Promise<void> {
  try {
    groupTree.value = await CronAPI.getGroupSelectApi();
  } catch {
    groupTree.value = [];
  }
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const status = Number(filters.status);
    const groupId = Number(filters.groupId);
    const result = await CronAPI.getJobListApi({
      name: filters.name,
      page: page.value,
      pageSize: pageSize.value,
      ...(groupId > 0 ? { groupId } : {}),
      ...(status === 0 ? {} : { status }),
    });
    rows.value = result.list;
    totalCount.value = result.totalCount;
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
  filters.name = '';
  filters.groupId = '0';
  filters.status = '0';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function defaultGroupId(): number {
  const flat = flatGroups.value;
  const preferred = groupOptions.value.find((item) => item.isDefault === 1);
  if (preferred) return preferred.id;
  return flat.length > 0 ? Number(flat[0].value) : 0;
}

async function openCreate(): Promise<void> {
  Object.assign(form, createEmptyForm());
  form.groupId = String(defaultGroupId());
  dialogVisible.value = true;
  if (Number(form.groupId) > 0) {
    CronAPI.getJobMaxSortApi(Number(form.groupId))
      .then((sort) => {
        if (!isEditing.value) form.sort = sort + 1;
      })
      .catch(() => {
        // 排序只是建议值，读不到时保持 0。
      });
  }
}

async function openEdit(row: CronJobRecord): Promise<void> {
  try {
    const detail = await CronAPI.getJobDetailApi(row.id);
    Object.assign(form, {
      count: detail.count ?? 0,
      groupId: String(detail.groupId ?? 0),
      id: detail.id,
      name: detail.name ?? '',
      params: detail.params ?? '',
      pattern: detail.pattern ?? '',
      policy: detail.policy ?? CronPolicy.Single,
      remark: detail.remark ?? '',
      sort: detail.sort ?? 0,
      title: detail.title ?? '',
    } satisfies JobFormState);
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
  }
}

async function submitForm(): Promise<void> {
  submitting.value = true;
  try {
    const payload: CronJobEditPayload = {
      count: form.policy === CronPolicy.Times ? Number(form.count) : 0,
      groupId: Number(form.groupId),
      name: form.name.trim(),
      params: form.params.trim(),
      pattern: form.pattern.trim(),
      policy: form.policy,
      remark: form.remark.trim(),
      sort: Number(form.sort) || 0,
      title: form.title.trim(),
      ...(form.id > 0 ? { id: form.id } : {}),
    };
    await CronAPI.editJobApi(payload);
    notify($t('systemCron.saved'));
    dialogVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    submitting.value = false;
  }
}

function requestDelete(row: CronJobRecord): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  deleteVisible.value = false;
  deleteTarget.value = undefined;
  if (!target) return;
  try {
    await CronAPI.deleteJobApi(target.id);
    notify($t('systemCron.deleted'));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

async function toggleStatus(row: CronJobRecord): Promise<void> {
  const next =
    row.status === CronStatus.Enabled
      ? CronStatus.Disabled
      : CronStatus.Enabled;
  try {
    const record = await CronAPI.updateJobStatusApi(row.id, next);
    row.status = next;
    const sync = syncStatusMeta(record?.status ?? 0);
    notify($t('systemCron.statusSynced', { status: $t(sync.key) }));
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

function openExecute(row: CronJobRecord): void {
  executeTarget.value = row;
  executeForm.requestKey = createRequestKey();
  executeForm.timeoutSeconds = 30;
  executeVisible.value = true;
}

async function submitExecute(): Promise<void> {
  const target = executeTarget.value;
  if (!target) return;
  submitting.value = true;
  try {
    await CronAPI.executeJobApi({
      requestKey: executeForm.requestKey.trim(),
      taskId: target.id,
      timeoutSeconds: Number(executeForm.timeoutSeconds),
    });
    notify($t('systemCron.executed'));
    executeVisible.value = false;
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    submitting.value = false;
  }
}

async function openSync(row: CronJobRecord): Promise<void> {
  syncTarget.value = row;
  syncRecord.value = undefined;
  syncVisible.value = true;
  try {
    syncRecord.value = await CronAPI.getJobRuntimeSyncApi(row.id);
  } catch {
    // 没有同步记录时后端返回错误，按空状态展示。
  }
}

async function retrySync(): Promise<void> {
  const record = syncRecord.value;
  if (!record) return;
  try {
    syncRecord.value = await CronAPI.retryRuntimeSyncApi(record.id);
    notify($t('systemCron.syncRetried'));
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

onMounted(async () => {
  await loadGroups();
  await loadList();
});
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{ $t('systemCron.name') }}</span>
          <Input v-model="filters.name" class="h-9 w-44" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemCron.group')
          }}</span>
          <Select v-model="filters.groupId">
            <SelectTrigger class="h-9 w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{ $t('systemCron.groupAll') }}</SelectItem>
              <SelectItem
                v-for="option in flatGroups"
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
            $t('systemCron.status')
          }}</span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{
                $t('systemCron.statusAll')
              }}</SelectItem>
              <SelectItem value="1">{{ $t('systemCron.enabled') }}</SelectItem>
              <SelectItem value="2">{{ $t('systemCron.disabled') }}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemCron.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemCron.reset') }}
          </Button>
        </div>
        <AccessControl :codes="['sys:cron:edit']" class="ml-auto">
          <Button
            type="button"
            :disabled="flatGroups.length === 0"
            @click="openCreate"
          >
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemCron.create') }}
          </Button>
        </AccessControl>
      </form>

      <p class="text-muted-foreground px-4 pb-3 text-xs leading-5">
        {{ $t('systemCron.draftHint') }}
      </p>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemCron.empty')"
      :loading="loading"
      min-width="64rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemCron.name') }}</th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemCron.group') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemCron.pattern') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemCron.policy') }}
        </th>
        <th class="w-16 px-4 py-2.5 font-medium">
          {{ $t('systemCron.sort') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemCron.status') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemCron.updatedAt') }}
        </th>
        <th class="w-44 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="row in rows"
        :key="row.id"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-2.5">
          <div class="flex flex-col">
            <span class="font-medium">{{ row.title }}</span>
            <code class="text-muted-foreground/70 font-mono text-xs">
              {{ row.name }}
            </code>
          </div>
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ row.groupName || '—' }}
        </td>
        <td class="px-4 py-2.5">
          <code
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
          >
            {{ row.pattern }}
          </code>
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ $t(policyLabelKey(row.policy)) }}
          <span v-if="row.policy === 4" class="tabular-nums">
            ×{{ row.count }}
          </span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.sort }}
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:cron:status']" strategy="all">
            <Switch
              :aria-label="$t('systemCron.status')"
              :model-value="row.status === 1"
              @update:model-value="toggleStatus(row)"
            />
            <template #fallback>
              <StatusBadge :tone="row.status === 1 ? 'success' : 'muted'" dot>
                {{
                  row.status === 1
                    ? $t('systemCron.enabled')
                    : $t('systemCron.disabled')
                }}
              </StatusBadge>
            </template>
          </AccessControl>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatUnixSeconds(row.updatedAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:cron:execute']">
              <Button
                :aria-label="$t('systemCron.execute')"
                size="icon-sm"
                :title="$t('systemCron.execute')"
                type="button"
                variant="ghost"
                @click="openExecute(row)"
              >
                <QinIcon class="size-4" icon="lucide:play" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:cron:sync:view']">
              <Button
                :aria-label="$t('systemCron.sync')"
                size="icon-sm"
                :title="$t('systemCron.sync')"
                type="button"
                variant="ghost"
                @click="openSync(row)"
              >
                <QinIcon class="size-4" icon="lucide:refresh-cw" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:cron:edit']">
              <Button
                :aria-label="$t('common.edit')"
                :disabled="row.status !== 2"
                size="icon-sm"
                :title="
                  row.status === 2
                    ? $t('common.edit')
                    : $t('systemCron.editBlocked')
                "
                type="button"
                variant="ghost"
                @click="openEdit(row)"
              >
                <QinIcon class="size-4" icon="lucide:pencil" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:cron:delete']">
              <Button
                :aria-label="$t('common.delete')"
                class="text-muted-foreground hover:text-destructive"
                :disabled="row.status !== 2"
                size="icon-sm"
                :title="
                  row.status === 2
                    ? $t('common.delete')
                    : $t('systemCron.deleteBlocked')
                "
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
          :summary="$t('systemCron.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {{ isEditing ? $t('systemCron.edit') : $t('systemCron.create') }}
          </DialogTitle>
          <DialogDescription>
            {{ $t('systemCron.draftHint') }}
          </DialogDescription>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.titleLabel') }}
            </span>
            <Input v-model="form.title" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.implementation') }}
            </span>
            <Input
              v-model="form.name"
              class="h-9 font-mono text-xs"
              maxlength="128"
            />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemCron.implementationHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.group') }}
            </span>
            <Select v-model="form.groupId">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in flatGroups"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ '　'.repeat(option.depth) }}{{ option.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.pattern') }}
            </span>
            <Input
              v-model="form.pattern"
              class="h-9 font-mono text-xs"
              maxlength="128"
              placeholder="0 */5 * * * *"
            />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemCron.patternHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.policy') }}
            </span>
            <Select v-model.number="form.policy">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem :value="CronPolicy.Same">
                  {{ $t('systemCron.policySame') }}
                </SelectItem>
                <SelectItem :value="CronPolicy.Single">
                  {{ $t('systemCron.policySingle') }}
                </SelectItem>
                <SelectItem :value="CronPolicy.Once">
                  {{ $t('systemCron.policyOnce') }}
                </SelectItem>
                <SelectItem :value="CronPolicy.Times">
                  {{ $t('systemCron.policyTimes') }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label
            v-if="form.policy === CronPolicy.Times"
            class="flex flex-col gap-1.5 text-sm"
          >
            <span class="text-muted-foreground">
              {{ $t('systemCron.count') }}
            </span>
            <Input
              v-model.number="form.count"
              class="h-9"
              max="1000000"
              min="1"
              type="number"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.sort') }}
            </span>
            <Input
              v-model.number="form.sort"
              class="h-9"
              min="0"
              type="number"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">
              {{ $t('systemCron.params') }}
            </span>
            <Input
              v-model="form.params"
              class="h-9 font-mono text-xs"
              maxlength="2000"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">
              {{ $t('systemCron.remark') }}
            </span>
            <Input v-model="form.remark" class="h-9" maxlength="500" />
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

    <Dialog v-model:open="executeVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemCron.executeTitle') }}</DialogTitle>
          <DialogDescription>
            {{
              $t('systemCron.executeHint', {
                title: executeTarget?.title ?? '',
              })
            }}
          </DialogDescription>
        </DialogHeader>

        <form class="grid grid-cols-1 gap-4" @submit.prevent="submitExecute">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.requestKey') }}
            </span>
            <Input
              v-model="executeForm.requestKey"
              class="h-9 font-mono text-xs"
              maxlength="64"
            />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemCron.requestKeyHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.timeout') }}
            </span>
            <Input
              v-model.number="executeForm.timeoutSeconds"
              class="h-9"
              max="300"
              min="1"
              type="number"
            />
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              @click="executeVisible = false"
            >
              {{ $t('common.cancel') }}
            </Button>
            <Button type="submit" :disabled="submitting">
              {{ $t('systemCron.execute') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="syncVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemCron.syncTitle') }}</DialogTitle>
          <DialogDescription>
            {{ syncTarget?.title ?? '' }}
          </DialogDescription>
        </DialogHeader>

        <div v-if="!syncRecord" class="text-muted-foreground text-sm">
          {{ $t('systemCron.syncEmpty') }}
        </div>
        <dl v-else class="grid grid-cols-2 gap-3 text-sm">
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.syncVersion') }}
            </dt>
            <dd class="tabular-nums">{{ syncRecord.version }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.syncDesired') }}
            </dt>
            <dd>
              {{
                syncRecord.desiredStatus === 1
                  ? $t('systemCron.enabled')
                  : $t('systemCron.disabled')
              }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.syncStatus') }}
            </dt>
            <dd>
              <StatusBadge :tone="syncStatusMeta(syncRecord.status).tone" dot>
                {{ $t(syncStatusMeta(syncRecord.status).key) }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.syncAttempts') }}
            </dt>
            <dd class="tabular-nums">{{ syncRecord.attempts }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.syncCreatedAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatUnixSeconds(syncRecord.createdAt) }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.syncAppliedAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatUnixSeconds(syncRecord.appliedAt) }}
            </dd>
          </div>
          <div
            v-if="syncRecord.lastError"
            class="col-span-2 flex flex-col gap-1"
          >
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.syncLastError') }}
            </dt>
            <dd class="text-destructive text-xs break-all">
              {{ syncRecord.lastError }}
            </dd>
          </div>
        </dl>

        <DialogFooter>
          <AccessControl
            v-if="syncRecord && syncRecord.status === 4"
            :codes="['sys:cron:sync:retry']"
          >
            <Button type="button" variant="outline" @click="retrySync">
              {{ $t('systemCron.syncRetry') }}
            </Button>
          </AccessControl>
          <Button type="button" variant="outline" @click="syncVisible = false">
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
              $t('systemCron.deleteTitle', {
                title: deleteTarget?.title ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemCron.deleteConfirm') }}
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

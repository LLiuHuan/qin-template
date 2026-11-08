<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import CronAPI, { CronStatus } from '@/api/core/cron';
import type {
  CronGroupEditPayload,
  CronGroupRecord,
  CronGroupTreeNode,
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

import { formatUnixSeconds } from '../utils';

defineOptions({ name: 'SystemCronGroupsPanel' });

interface GroupFormState {
  id: number;
  isDefault: number;
  name: string;
  pid: string;
  remark: string;
  sort: number;
  status: number;
}

const loading = ref(false);
const submitting = ref(false);
const rows = ref<CronGroupRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({ name: '', status: '0' });

const tree = ref<CronGroupTreeNode[]>([]);
const dialogVisible = ref(false);
const form = reactive<GroupFormState>(createEmptyForm());
const isEditing = computed(() => form.id > 0);

const deleteVisible = ref(false);
const deleteTarget = ref<CronGroupRecord>();

/** 上级分组候选排除自身，避免后端循环校验失败。 */
const parentOptions = computed(() => {
  const result: { depth: number; label: string; value: string }[] = [];
  const walk = (nodes: CronGroupTreeNode[], depth: number): void => {
    for (const node of nodes) {
      if (node.id !== form.id) {
        result.push({ depth, label: node.name, value: String(node.id) });
      }
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(tree.value, 0);
  return result;
});

function createEmptyForm(): GroupFormState {
  return {
    id: 0,
    isDefault: 0,
    name: '',
    pid: '0',
    remark: '',
    sort: 0,
    status: CronStatus.Enabled,
  };
}

async function loadTree(): Promise<void> {
  try {
    tree.value = await CronAPI.getGroupSelectApi();
  } catch {
    tree.value = [];
  }
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const status = Number(filters.status);
    const result = await CronAPI.getGroupListApi({
      name: filters.name,
      page: page.value,
      pageSize: pageSize.value,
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
  CronAPI.getGroupMaxSortApi(0)
    .then((sort) => {
      if (!isEditing.value) form.sort = sort + 1;
    })
    .catch(() => {
      // 排序只是建议值，读不到时保持 0。
    });
}

async function openEdit(row: CronGroupRecord): Promise<void> {
  try {
    const detail = await CronAPI.getGroupDetailApi(row.id);
    Object.assign(form, {
      id: detail.id,
      isDefault: detail.isDefault ?? 0,
      name: detail.name ?? '',
      pid: String(detail.pid ?? 0),
      remark: detail.remark ?? '',
      sort: detail.sort ?? 0,
      status: detail.status,
    } satisfies GroupFormState);
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
  }
}

async function submitForm(): Promise<void> {
  submitting.value = true;
  try {
    const payload: CronGroupEditPayload = {
      id: form.id > 0 ? form.id : undefined,
      isDefault: form.isDefault,
      name: form.name.trim(),
      pid: Number(form.pid) || 0,
      remark: form.remark.trim(),
      sort: Number(form.sort) || 0,
      status: form.status,
    } as CronGroupEditPayload;
    await CronAPI.editGroupApi(payload);
    notify($t('systemCron.groupSaved'));
    dialogVisible.value = false;
    await Promise.all([loadTree(), loadList()]);
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    submitting.value = false;
  }
}

function requestDelete(row: CronGroupRecord): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  deleteVisible.value = false;
  deleteTarget.value = undefined;
  if (!target) return;
  try {
    await CronAPI.deleteGroupApi(target.id);
    notify($t('systemCron.groupDeleted'));
    await Promise.all([loadTree(), loadList()]);
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

async function toggleStatus(row: CronGroupRecord): Promise<void> {
  const next =
    row.status === CronStatus.Enabled
      ? CronStatus.Disabled
      : CronStatus.Enabled;
  try {
    await CronAPI.updateGroupStatusApi(row.id, next);
    row.status = next;
    await loadTree();
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

onMounted(async () => {
  await loadTree();
  await loadList();
});
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemCron.groupName')
          }}</span>
          <Input v-model="filters.name" class="h-9 w-44" />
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
        <AccessControl :codes="['sys:cron-group:edit']" class="ml-auto">
          <Button type="button" @click="openCreate">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemCron.groupCreate') }}
          </Button>
        </AccessControl>
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemCron.groupEmpty')"
      :loading="loading"
      min-width="56rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemCron.groupName') }}
        </th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemCron.groupParent') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemCron.groupDefault') }}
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
        <th class="w-28 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="row in rows"
        :key="row.id"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-2.5">
          <span class="font-medium">{{ row.name }}</span>
          <span v-if="row.remark" class="text-muted-foreground ml-2 text-xs">
            {{ row.remark }}
          </span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ row.supName || '—' }}
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge v-if="row.isDefault === 1" tone="info">
            {{ $t('systemCron.groupDefault') }}
          </StatusBadge>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.sort }}
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:cron-group:status']" strategy="all">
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
            <AccessControl :codes="['sys:cron-group:edit']">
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
            <AccessControl :codes="['sys:cron-group:delete']">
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
          :summary="$t('systemCron.groupSummary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {{
              isEditing
                ? $t('systemCron.groupEdit')
                : $t('systemCron.groupCreate')
            }}
          </DialogTitle>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.groupName') }}
            </span>
            <Input v-model="form.name" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemCron.groupParent') }}
            </span>
            <Select v-model="form.pid">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">
                  {{ $t('systemCron.groupRoot') }}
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
              {{ $t('systemCron.remark') }}
            </span>
            <Input v-model="form.remark" class="h-9" maxlength="500" />
          </label>

          <label class="flex items-center gap-3 text-sm">
            <Switch
              :model-value="form.status === 1"
              @update:model-value="(value) => (form.status = value ? 1 : 2)"
            />
            <span class="text-muted-foreground">
              {{ $t('systemCron.enabled') }}
            </span>
          </label>

          <label class="flex items-center gap-3 text-sm">
            <Switch
              :model-value="form.isDefault === 1"
              @update:model-value="(value) => (form.isDefault = value ? 1 : 0)"
            />
            <span class="text-muted-foreground">
              {{ $t('systemCron.groupDefault') }}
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

    <AlertDialog :open="deleteVisible" @update:open="deleteVisible = $event">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemCron.groupDeleteTitle', {
                name: deleteTarget?.name ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemCron.groupDeleteConfirm') }}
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

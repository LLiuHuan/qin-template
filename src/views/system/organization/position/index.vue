<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import PostAPI, { PostStatus } from '@/api/core/post';
import type { PostEditPayload, PostRecord } from '@/api/core/post';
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

defineOptions({ name: 'SystemPositionPage' });

interface PostFormState {
  code: string;
  id: number;
  name: string;
  remark: string;
  sort: number;
  status: boolean;
}

const loading = ref(false);
const submitting = ref(false);
const rows = ref<PostRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({ code: '', name: '', status: '0' });
const dialogVisible = ref(false);
const deleteTarget = ref<PostRecord>();
const deleteVisible = ref(false);
const form = reactive<PostFormState>(createEmptyForm());

const isEditing = computed(() => form.id > 0);

function createEmptyForm(): PostFormState {
  return {
    code: '',
    id: 0,
    name: '',
    remark: '',
    sort: 0,
    status: true,
  };
}

function resetForm(): void {
  Object.assign(form, createEmptyForm());
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const result = await PostAPI.getPostListApi({
      code: filters.code,
      name: filters.name,
      page: page.value,
      pageSize: pageSize.value,
      status: Number(filters.status),
    });
    rows.value = result.list ?? [];
    totalCount.value = result.totalCount ?? 0;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  resetForm();
  dialogVisible.value = true;
  // 新增时给出建议排序，失败不影响表单使用。
  PostAPI.getPostMaxSortApi()
    .then((maxSort) => {
      if (!isEditing.value) form.sort = maxSort + 1;
    })
    .catch(() => {
      // 排序只是建议值，读不到时保持 0。
    });
}

async function openEdit(row: PostRecord): Promise<void> {
  resetForm();
  try {
    const detail = await PostAPI.getPostDetailApi(row.id);
    Object.assign(form, {
      code: detail.code ?? '',
      id: detail.id,
      name: detail.name ?? '',
      remark: detail.remark ?? '',
      sort: detail.sort ?? 0,
      status: detail.status === PostStatus.Enabled,
    } satisfies PostFormState);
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
    const payload: PostEditPayload = {
      code,
      name,
      remark: form.remark.trim(),
      sort: form.sort,
      status: form.status ? PostStatus.Enabled : PostStatus.Disabled,
    };
    if (isEditing.value) payload.id = form.id;
    await PostAPI.editPostApi(payload);
    dialogVisible.value = false;
    notify(
      isEditing.value
        ? $t('systemPost.updated', { name })
        : $t('systemPost.created', { name }),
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
    await PostAPI.deletePostApi(target.id);
    await loadList();
  } catch {
    // 仍被用户引用时服务端会拒绝，错误由拦截器提示。
  } finally {
    deleteTarget.value = undefined;
  }
}

function requestDelete(row: PostRecord): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

function onDeleteOpenChange(value: boolean): void {
  deleteVisible.value = value;
}

function toggleStatus(row: PostRecord): void {
  const next =
    row.status === PostStatus.Enabled
      ? PostStatus.Disabled
      : PostStatus.Enabled;
  PostAPI.updatePostStatusApi(row.id, next)
    .then(() => {
      row.status = next;
    })
    .catch(() => {
      // 请求拦截器已经统一提示错误，这里保持原状态。
    });
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  filters.name = '';
  filters.code = '';
  filters.status = '0';
  page.value = 1;
  void loadList();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

onMounted(loadList);
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemPost.filterName')
          }}</span>
          <Input v-model="filters.name" class="h-9 w-44" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemPost.filterCode')
          }}</span>
          <Input v-model="filters.code" class="h-9 w-44" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemPost.status')
          }}</span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{
                $t('systemPost.statusAll')
              }}</SelectItem>
              <SelectItem value="1">{{
                $t('systemPost.statusEnabled')
              }}</SelectItem>
              <SelectItem value="2">{{
                $t('systemPost.statusDisabled')
              }}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemPost.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemPost.reset') }}
          </Button>
        </div>
        <AccessControl :codes="['sys:post:edit']" class="ml-auto">
          <Button type="button" @click="openCreate">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemPost.create') }}
          </Button>
        </AccessControl>
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemPost.empty')"
      :loading="loading"
      min-width="52rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemPost.name') }}</th>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemPost.code') }}</th>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemPost.remark') }}</th>
        <th class="w-16 px-4 py-2.5 font-medium">
          {{ $t('systemPost.sort') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemPost.status') }}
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
          <span class="font-medium">{{ row.name }}</span>
        </td>
        <td class="px-4 py-2.5">
          <code
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
          >
            {{ row.code }}
          </code>
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          <span v-if="row.remark">{{ row.remark }}</span>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.sort }}
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:post:status']" strategy="all">
            <Switch
              :aria-label="$t('systemPost.status')"
              :model-value="row.status === 1"
              @update:model-value="toggleStatus(row)"
            />
            <template #fallback>
              <StatusBadge :tone="row.status === 1 ? 'success' : 'muted'" dot>
                {{
                  row.status === 1
                    ? $t('systemPost.statusEnabled')
                    : $t('systemPost.statusDisabled')
                }}
              </StatusBadge>
            </template>
          </AccessControl>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:post:edit']">
              <Button
                :aria-label="$t('systemPost.edit')"
                :title="$t('systemPost.edit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openEdit(row)"
              >
                <QinIcon class="size-4" icon="lucide:pencil" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:post:delete']">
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
          :summary="$t('systemPost.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {{ isEditing ? $t('systemPost.edit') : $t('systemPost.create') }}
          </DialogTitle>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemPost.name')
            }}</span>
            <Input v-model="form.name" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemPost.code')
            }}</span>
            <Input v-model="form.code" class="h-9 font-mono text-xs" />
            <span v-if="!isEditing" class="text-muted-foreground text-xs">
              {{ $t('systemPost.codeHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemPost.sort')
            }}</span>
            <Input
              :model-value="form.sort"
              class="h-9"
              min="0"
              type="number"
              @update:model-value="updateSort"
            />
          </label>

          <label class="flex items-center justify-between gap-2 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemPost.status')
            }}</span>
            <Switch
              v-model="form.status"
              :aria-label="$t('systemPost.status')"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">{{
              $t('systemPost.remark')
            }}</span>
            <Input v-model="form.remark" class="h-9" maxlength="500" />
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
            {{ $t('systemPost.submit') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="onDeleteOpenChange">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemPost.deleteTitle', { name: deleteTarget?.name ?? '' })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemPost.deleteConfirm') }}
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

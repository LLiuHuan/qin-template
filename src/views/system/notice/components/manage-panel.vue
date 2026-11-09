<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import NoticeAPI, { NoticeKind, NoticeStatus } from '@/api/core/notice';
import type {
  NoticeDetail,
  NoticeEditPayload,
  NoticeRecord,
} from '@/api/core/notice';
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

defineOptions({ name: 'SystemNoticeManagePanel' });

interface ManageFormState {
  content: string;
  id: number;
  /** 逗号分隔的用户 ID 文本；提交前解析成 number[]。 / Comma-separated user IDs parsed into number[] before submit. */
  receiver: string;
  remark: string;
  sort: number;
  status: number;
  tag: number;
  title: string;
  type: number;
}

type TypeTone = 'info' | 'muted' | 'warning';

const loading = ref(false);
const submitting = ref(false);
const rows = ref<NoticeRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
/** 筛选值保持字符串，`all` 表示不传该参数。 / Filters stay strings; `all` means the parameter is omitted. */
const filters = reactive({ status: 'all', title: '', type: '0' });

const dialogVisible = ref(false);
const form = reactive<ManageFormState>(createEmptyForm());
const isEditing = computed(() => form.id > 0);

const detailVisible = ref(false);
const detail = ref<NoticeDetail>();

const deleteVisible = ref(false);
const deleteTarget = ref<NoticeRecord>();

function createEmptyForm(): ManageFormState {
  return {
    content: '',
    id: 0,
    receiver: '',
    remark: '',
    sort: 0,
    status: NoticeStatus.Enabled,
    tag: 0,
    title: '',
    type: NoticeKind.Notify,
  };
}

/** 通知公告类型的中英文文案由语言包提供。 / Type labels come from the locale bundle. */
function typeLabel(type: number): string {
  switch (type) {
    case NoticeKind.Notice: {
      return $t('systemNotice.typeNotice');
    }
    case NoticeKind.Letter: {
      return $t('systemNotice.typeLetter');
    }
    default: {
      return $t('systemNotice.typeNotify');
    }
  }
}

function typeTone(type: number): TypeTone {
  switch (type) {
    case NoticeKind.Notice: {
      return 'warning';
    }
    case NoticeKind.Letter: {
      return 'info';
    }
    default: {
      return 'muted';
    }
  }
}

/** 公告没有接收者列表，0 表示全站可见。 / Announcements have no recipient list; 0 means everyone. */
function receiverText(row: NoticeRecord): string {
  return row.type === NoticeKind.Notice
    ? $t('systemNotice.receiverAll')
    : String(row.receiverNum);
}

function formatTimestamp(value?: string): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const pad = (input: number): string => String(input).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(
    parsed.getDate(),
  )} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

/**
 * 把逗号分隔的输入解析成用户 ID 数组。
 *
 * Parse the comma-separated input into user IDs. An empty list is valid (no receiver) while
 * any token that is not a positive integer returns undefined so the caller can reject it.
 */
function parseReceiver(raw: string): number[] | undefined {
  const tokens = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (tokens.length === 0) return [];
  const ids = tokens.map((item) => Number(item));
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) return undefined;
  return ids;
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const status =
      filters.status === 'all' ? undefined : Number(filters.status);
    const type = Number(filters.type);
    const result = await NoticeAPI.getListApi({
      page: page.value,
      pageSize: pageSize.value,
      title: filters.title.trim(),
      // 状态 0 是合法筛选值，只有 `all` 才省略该参数。
      // Status 0 is a real filter value, so the parameter is omitted only for `all`.
      ...(status === undefined ? {} : { status }),
      ...(type === 0 ? {} : { type }),
    });
    rows.value = result.list;
    totalCount.value = result.totalCount;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
    // The request interceptor already reports the error, so keep the last successful page.
  } finally {
    loading.value = false;
  }
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  filters.title = '';
  filters.type = '0';
  filters.status = 'all';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

async function openCreate(): Promise<void> {
  Object.assign(form, createEmptyForm());
  dialogVisible.value = true;
  try {
    // 新建时回填后端建议的排序值，减少手动排序的冲突。
    // Fill the backend suggestion so new rows do not collide with existing sort values.
    form.sort = await NoticeAPI.getMaxSortApi();
  } catch {
    // 回填失败时保留 0，不影响继续提交。
    // Keep 0 when the suggestion fails; the form stays submittable.
  }
}

async function openEdit(row: NoticeRecord): Promise<void> {
  try {
    const record = await NoticeAPI.getDetailApi(row.id);
    Object.assign(form, {
      content: record.content ?? '',
      id: record.id,
      receiver: (record.receiver ?? []).join(', '),
      remark: record.remark ?? '',
      sort: record.sort,
      status: record.status,
      tag: record.tag,
      title: record.title,
      type: record.type,
    } satisfies ManageFormState);
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
    // Keep the dialog closed when the detail request fails.
  }
}

async function submitForm(): Promise<void> {
  const receiver = parseReceiver(form.receiver);
  if (receiver === undefined) {
    notify($t('systemNotice.receiverInvalid'));
    return;
  }
  const payload: NoticeEditPayload = {
    content: form.content,
    remark: form.remark.trim(),
    sort: Number(form.sort),
    status: form.status,
    tag: Number(form.tag),
    title: form.title.trim(),
    type: form.type,
    ...(form.id > 0 ? { id: form.id } : {}),
    // 公告忽略接收者；空数组不传，后端会把修改视为「清空接收者」。
    // Announcements ignore recipients; an empty list is omitted and the update clears the stored list.
    ...(form.type !== NoticeKind.Notice && receiver.length > 0
      ? { receiver }
      : {}),
  };
  submitting.value = true;
  try {
    await NoticeAPI.editApi(payload);
    notify($t('systemNotice.saved'));
    dialogVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The request interceptor already reports the error.
  } finally {
    submitting.value = false;
  }
}

async function openDetail(row: NoticeRecord): Promise<void> {
  try {
    detail.value = await NoticeAPI.getDetailApi(row.id);
    detailVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
    // Keep the dialog closed when the detail request fails.
  }
}

function requestDelete(row: NoticeRecord): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  // 先取到目标再关闭弹窗，避免关闭动画期间目标引用被清空。
  // Grab the target before closing so the closing animation cannot clear the reference.
  deleteVisible.value = false;
  deleteTarget.value = undefined;
  if (!target) return;
  try {
    await NoticeAPI.deleteApi(target.id);
    notify($t('systemNotice.deleted'));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The request interceptor already reports the error.
  }
}

async function toggleStatus(row: NoticeRecord, value: boolean): Promise<void> {
  const next = value ? NoticeStatus.Enabled : NoticeStatus.Disabled;
  try {
    await NoticeAPI.updateStatusApi(row.id, next);
    row.status = next;
    notify($t('systemNotice.statusUpdated'));
  } catch {
    // 请求拦截器已经统一提示错误。
    // The request interceptor already reports the error.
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
            {{ $t('systemNotice.filterTitle') }}
          </span>
          <Input v-model="filters.title" class="h-9 w-44" maxlength="64" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemNotice.filterType') }}
          </span>
          <Select v-model="filters.type">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{
                $t('systemNotice.typeAll')
              }}</SelectItem>
              <SelectItem value="1">{{
                $t('systemNotice.typeNotify')
              }}</SelectItem>
              <SelectItem value="2">{{
                $t('systemNotice.typeNotice')
              }}</SelectItem>
              <SelectItem value="3">{{
                $t('systemNotice.typeLetter')
              }}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemNotice.status') }}
          </span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{{
                $t('systemNotice.statusAll')
              }}</SelectItem>
              <SelectItem value="1">{{
                $t('systemNotice.statusEnabled')
              }}</SelectItem>
              <SelectItem value="0">{{
                $t('systemNotice.statusDisabled')
              }}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemNotice.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemNotice.reset') }}
          </Button>
        </div>
        <AccessControl :codes="['sys:notice:edit']" class="ml-auto">
          <Button type="button" @click="openCreate">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemNotice.create') }}
          </Button>
        </AccessControl>
      </form>

      <p class="text-muted-foreground px-4 pb-3 text-xs leading-5">
        {{ $t('systemNotice.formHint') }}
      </p>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemNotice.empty')"
      :loading="loading"
      min-width="68rem"
    >
      <template #header>
        <th class="w-16 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.id') }}
        </th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemNotice.title') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.filterType') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.status') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.receiverNum') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.readCount') }}
        </th>
        <th class="w-20 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.sort') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.createdAt') }}
        </th>
        <th class="w-36 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="row in rows"
        :key="row.id"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.id }}
        </td>
        <td class="px-4 py-2.5">
          <span
            class="block max-w-[28rem] truncate font-medium"
            :title="row.title"
          >
            {{ row.title }}
          </span>
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="typeTone(row.type)">
            {{ typeLabel(row.type) }}
          </StatusBadge>
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:notice:status']">
            <Switch
              :aria-label="$t('systemNotice.status')"
              :model-value="row.status === 1"
              @update:model-value="(value) => toggleStatus(row, Boolean(value))"
            />
            <template #fallback>
              <StatusBadge :tone="row.status === 1 ? 'success' : 'muted'" dot>
                {{
                  row.status === 1
                    ? $t('systemNotice.statusEnabled')
                    : $t('systemNotice.statusDisabled')
                }}
              </StatusBadge>
            </template>
          </AccessControl>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ receiverText(row) }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.readCount }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.sort }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatTimestamp(row.createdAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:notice:view']">
              <Button
                :aria-label="$t('systemNotice.detail')"
                :title="$t('systemNotice.detail')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openDetail(row)"
              >
                <QinIcon class="size-4" icon="lucide:eye" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:notice:edit']">
              <Button
                :aria-label="$t('common.edit')"
                :title="$t('common.edit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openEdit(row)"
              >
                <QinIcon class="size-4" icon="lucide:pencil" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:notice:delete']">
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
          :summary="$t('systemNotice.summary', { total: totalCount })"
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
              isEditing ? $t('systemNotice.edit') : $t('systemNotice.create')
            }}
          </DialogTitle>
          <DialogDescription>
            {{ $t('systemNotice.formHint') }}
          </DialogDescription>
        </DialogHeader>

        <form class="grid grid-cols-1 gap-4" @submit.prevent="submitForm">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('systemNotice.filterType') }}
              </span>
              <Select
                :model-value="form.type"
                @update:model-value="(value) => (form.type = Number(value))"
              >
                <SelectTrigger class="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem :value="NoticeKind.Notify">
                    {{ $t('systemNotice.typeNotify') }}
                  </SelectItem>
                  <SelectItem :value="NoticeKind.Notice">
                    {{ $t('systemNotice.typeNotice') }}
                  </SelectItem>
                  <SelectItem :value="NoticeKind.Letter">
                    {{ $t('systemNotice.typeLetter') }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('systemNotice.status') }}
              </span>
              <div class="flex h-9 items-center gap-3">
                <Switch
                  :aria-label="$t('systemNotice.status')"
                  :model-value="form.status === NoticeStatus.Enabled"
                  @update:model-value="
                    (value) =>
                      (form.status = value
                        ? NoticeStatus.Enabled
                        : NoticeStatus.Disabled)
                  "
                />
                <span class="text-muted-foreground text-xs">
                  {{
                    form.status === NoticeStatus.Enabled
                      ? $t('systemNotice.statusEnabled')
                      : $t('systemNotice.statusDisabled')
                  }}
                </span>
              </div>
            </label>
          </div>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemNotice.title') }}
            </span>
            <Input v-model="form.title" class="h-9" maxlength="64" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemNotice.content') }}
            </span>
            <!-- 项目没有 textarea 组件，这里沿用输入框的视觉规格。 -->
            <!-- The project has no textarea component, so reuse the input visual spec. -->
            <textarea
              v-model="form.content"
              class="border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 min-h-32 w-full rounded-md border bg-transparent px-3 py-2 text-sm transition-[color,box-shadow] outline-none focus-visible:ring-[3px]"
              :placeholder="$t('systemNotice.contentPlaceholder')"
            ></textarea>
          </label>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('systemNotice.tag') }}
              </span>
              <Input v-model.number="form.tag" class="h-9" type="number" />
            </label>
            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('systemNotice.sort') }}
              </span>
              <Input v-model.number="form.sort" class="h-9" type="number" />
            </label>
          </div>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemNotice.receiver') }}
            </span>
            <Input
              v-model="form.receiver"
              class="h-9"
              :disabled="form.type === NoticeKind.Notice"
              :placeholder="$t('systemNotice.receiverPlaceholder')"
            />
            <span class="text-muted-foreground text-xs leading-5">
              {{
                form.type === NoticeKind.Notice
                  ? $t('systemNotice.receiverIgnoredHint')
                  : $t('systemNotice.receiverHint')
              }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemNotice.remark') }}
            </span>
            <Input v-model="form.remark" class="h-9" maxlength="255" />
          </label>

          <DialogFooter>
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
          <DialogTitle>{{ $t('systemNotice.detailTitle') }}</DialogTitle>
          <DialogDescription>{{ detail?.title ?? '' }}</DialogDescription>
        </DialogHeader>

        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.filterType') }}
            </dt>
            <dd>{{ typeLabel(detail?.type ?? NoticeKind.Notify) }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.status') }}
            </dt>
            <dd>
              {{
                detail?.status === NoticeStatus.Enabled
                  ? $t('systemNotice.statusEnabled')
                  : $t('systemNotice.statusDisabled')
              }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.receiverNum') }}
            </dt>
            <dd class="tabular-nums">
              {{
                detail?.type === NoticeKind.Notice
                  ? $t('systemNotice.receiverAll')
                  : (detail?.receiverNum ?? 0)
              }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.readCount') }}
            </dt>
            <dd class="tabular-nums">{{ detail?.readCount ?? 0 }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.readRate') }}
            </dt>
            <dd class="tabular-nums">
              {{ (detail?.readRate ?? 0).toFixed(1) }}%
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.sender') }}
            </dt>
            <dd class="tabular-nums">{{ detail?.createdBy ?? '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.sort') }}
            </dt>
            <dd class="tabular-nums">{{ detail?.sort ?? 0 }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.createdAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatTimestamp(detail?.createdAt) }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.tag') }}
            </dt>
            <dd class="tabular-nums">{{ detail?.tag ?? 0 }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemNotice.remark') }}
            </dt>
            <dd class="break-words">{{ detail?.remark || '—' }}</dd>
          </div>
        </dl>

        <div class="space-y-1">
          <p class="text-muted-foreground text-xs">
            {{ $t('systemNotice.content') }}
          </p>
          <pre
            class="bg-muted/30 max-h-72 overflow-auto rounded-md p-3 text-sm leading-6 whitespace-pre-wrap"
            >{{ detail?.content ?? '' }}</pre
          >
        </div>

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

    <AlertDialog :open="deleteVisible" @update:open="deleteVisible = $event">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemNotice.deleteTitle', {
                title: deleteTarget?.title ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemNotice.deleteConfirm') }}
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

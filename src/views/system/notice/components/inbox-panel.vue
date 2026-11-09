<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';

import NoticeAPI, { NoticeKind } from '@/api/core/notice';
import type { MyNoticeRecord } from '@/api/core/notice';
import { notify, QinIcon } from '@/components/core/base';
import {
  DataPanel,
  DataTable,
  PaginationBar,
  StatusBadge,
} from '@/components/core/data-view';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';

defineOptions({ name: 'SystemNoticeInboxPanel' });

/** 已读状态变化时通知父级刷新未读角标。 / Ask the parent to refresh the unread badge after a read change. */
const emit = defineEmits<{ 'unread-changed': [] }>();

const loading = ref(false);
const readingAll = ref(false);
const rows = ref<MyNoticeRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({ onlyUnread: false, type: '0' });

const detailVisible = ref(false);
const active = ref<MyNoticeRecord>();

/** 消息类型文案；收件箱与管理端共用同一组语言键。 / Kind labels shared with the admin panel. */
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

function formatTimestamp(value?: string): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const pad = (input: number): string => String(input).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(
    parsed.getDate(),
  )} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const type = Number(filters.type);
    const result = await NoticeAPI.getMyListApi({
      page: page.value,
      pageSize: pageSize.value,
      ...(type === 0 ? {} : { type }),
      ...(filters.onlyUnread ? { onlyUnread: true } : {}),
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
  filters.onlyUnread = false;
  filters.type = '0';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function toggleOnlyUnread(value: boolean): void {
  filters.onlyUnread = value;
  search();
}

/**
 * 打开消息并标记已读；标记接口幂等，重复点开不会重复累计。
 *
 * Open a message and mark it read; the endpoint is idempotent, so reopening is harmless.
 */
async function openMessage(row: MyNoticeRecord): Promise<void> {
  active.value = row;
  detailVisible.value = true;
  if (row.isRead) return;
  try {
    await NoticeAPI.markReadApi(row.id);
    row.isRead = true;
    emit('unread-changed');
    // 只看未读时，标记后该行应立刻从列表消失。
    // While filtering unread only, the row must disappear right after it is marked.
    if (filters.onlyUnread) await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The request interceptor already reports the error.
  }
}

/**
 * 按当前类型筛选批量标记已读，0 表示全部类型。
 *
 * Mark the current kind as read in bulk; 0 means every kind.
 */
async function markAllRead(): Promise<void> {
  const type = Number(filters.type);
  readingAll.value = true;
  try {
    const result = await NoticeAPI.markAllReadApi(type);
    notify($t('systemNotice.inboxReadAllDone', { count: result.affected }));
    await loadList();
    emit('unread-changed');
  } catch {
    // 请求拦截器已经统一提示错误。
    // The request interceptor already reports the error.
  } finally {
    readingAll.value = false;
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

        <div class="flex h-9 items-center gap-2 text-sm">
          <Switch
            :aria-label="$t('systemNotice.onlyUnread')"
            :model-value="filters.onlyUnread"
            @update:model-value="(value) => toggleOnlyUnread(Boolean(value))"
          />
          <span class="text-muted-foreground">
            {{ $t('systemNotice.onlyUnread') }}
          </span>
        </div>

        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemNotice.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemNotice.reset') }}
          </Button>
        </div>

        <div class="ml-auto flex items-center gap-2">
          <Button
            :title="$t('systemNotice.inboxReadAllHint')"
            :disabled="readingAll || loading"
            type="button"
            variant="outline"
            @click="markAllRead"
          >
            <QinIcon class="size-4" icon="lucide:check-check" />
            {{ $t('systemNotice.inboxReadAll') }}
          </Button>
        </div>
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemNotice.inboxEmpty')"
      :loading="loading"
      min-width="52rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemNotice.title') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.filterType') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.readStatus') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemNotice.publishedAt') }}
        </th>
        <th class="w-24 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="row in rows"
        :key="row.id"
        class="border-border/60 hover:bg-muted/30 cursor-pointer border-t transition-colors"
        @click="openMessage(row)"
      >
        <td class="px-4 py-2.5">
          <span
            class="block max-w-[24rem] truncate font-medium"
            :title="row.title"
          >
            {{ row.title }}
          </span>
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge
            :tone="row.type === NoticeKind.Notice ? 'warning' : 'muted'"
          >
            {{ typeLabel(row.type) }}
          </StatusBadge>
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="row.isRead ? 'success' : 'info'" dot>
            {{
              row.isRead
                ? $t('systemNotice.inboxRead')
                : $t('systemNotice.inboxUnread')
            }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatTimestamp(row.createdAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <Button
              :aria-label="$t('systemNotice.view')"
              :title="$t('systemNotice.view')"
              size="icon-sm"
              type="button"
              variant="ghost"
              @click.stop="openMessage(row)"
            >
              <QinIcon class="size-4" icon="lucide:eye" />
            </Button>
          </div>
        </td>
      </tr>

      <template #footer>
        <PaginationBar
          :disabled="loading"
          :page="page"
          :page-size="pageSize"
          :summary="$t('systemNotice.inboxSummary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="detailVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{{ active?.title ?? '' }}</DialogTitle>
          <DialogDescription>
            {{ typeLabel(active?.type ?? NoticeKind.Notify) }}
            ·
            {{ formatTimestamp(active?.createdAt) }}
          </DialogDescription>
        </DialogHeader>

        <pre
          class="bg-muted/30 max-h-96 overflow-auto rounded-md p-3 text-sm leading-6 whitespace-pre-wrap"
          >{{ active?.content ?? '' }}</pre
        >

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
  </div>
</template>

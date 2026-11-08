<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import CronAPI from '@/api/core/cron';
import type {
  CronExecutionLog,
  CronExecutionRecord,
  CronRunLog,
  CronRunRecord,
} from '@/api/core/cron';
import { QinIcon } from '@/components/core/base';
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
import { $t } from '@/locales';

import {
  executionStatusMeta,
  formatDuration,
  formatUnixMs,
  formatUnixSeconds,
  runStatusMeta,
} from '../utils';

defineOptions({ name: 'SystemCronRunsPanel' });

const props = defineProps<{ kind: 'execution' | 'run' }>();

const isExecution = computed(() => props.kind === 'execution');

/** 两类记录字段基本一致，但状态枚举和端点不同，列表按公共字段渲染。 */
interface HistoryRow {
  createdAt?: number;
  durationMs?: number;
  finishedAtMs?: number;
  id: number;
  lastError?: string;
  startedAtMs?: number;
  status: number;
  taskId: number;
  taskName: string;
  taskTitle: string;
}

const statusOptions = computed(() =>
  isExecution.value
    ? [1, 2, 3, 4, 5, 6, 7].map((value) => ({
        key: executionStatusMeta(value).key,
        value,
      }))
    : [1, 2, 3, 4].map((value) => ({
        key: runStatusMeta(value).key,
        value,
      })),
);

const loading = ref(false);
const rows = ref<HistoryRow[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({ status: '0', taskId: '' });

const detailVisible = ref(false);
const detail = ref<HistoryRow>();
const logVisible = ref(false);
const logLoading = ref(false);
const logText = ref('');
const logMeta = ref<{
  capturedBytes?: number;
  encodingReplaced?: boolean;
  sourceBytes?: number;
  truncated?: boolean;
}>();

function statusMeta(status: number): {
  key: string;
  tone: 'danger' | 'info' | 'muted' | 'success' | 'warning';
} {
  return isExecution.value
    ? executionStatusMeta(status)
    : runStatusMeta(status);
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    // taskId 为空表示不筛选；后端用 0 表示全部，负数会被拒绝。
    const taskId = Number(filters.taskId);
    const status = Number(filters.status);
    const params = {
      page: page.value,
      pageSize: pageSize.value,
      ...(Number.isFinite(taskId) && taskId > 0 ? { taskId } : {}),
      ...(status === 0 ? {} : { status }),
    };
    const result = isExecution.value
      ? await CronAPI.getExecutionListApi(params)
      : await CronAPI.getRunListApi(params);
    rows.value = result.list as HistoryRow[];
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
  filters.status = '0';
  filters.taskId = '';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

async function openDetail(row: HistoryRow): Promise<void> {
  try {
    detail.value = isExecution.value
      ? ((await CronAPI.getExecutionDetailApi(row.id)) as CronExecutionRecord)
      : ((await CronAPI.getRunDetailApi(row.id)) as CronRunRecord);
    detailVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
  }
}

async function openLog(row: HistoryRow): Promise<void> {
  logVisible.value = true;
  logLoading.value = true;
  logText.value = '';
  logMeta.value = undefined;
  try {
    const record = isExecution.value
      ? ((await CronAPI.getExecutionLogApi(row.id)) as CronExecutionLog)
      : ((await CronAPI.getRunLogApi(row.id)) as CronRunLog);
    logText.value = record.content ?? '';
    logMeta.value = {
      capturedBytes: record.capturedBytes,
      encodingReplaced: record.encodingReplaced,
      sourceBytes: record.sourceBytes,
      truncated: record.truncated,
    };
  } catch {
    logText.value = '';
  } finally {
    logLoading.value = false;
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
            {{ $t('systemCron.taskId') }}
          </span>
          <Input
            v-model="filters.taskId"
            class="h-9 w-32 font-mono text-xs"
            inputmode="numeric"
            :placeholder="$t('systemCron.taskIdHint')"
          />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemCron.status')
          }}</span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{
                $t('systemCron.statusAll')
              }}</SelectItem>
              <SelectItem
                v-for="option in statusOptions"
                :key="option.value"
                :value="String(option.value)"
              >
                {{ $t(option.key) }}
              </SelectItem>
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
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="
        isExecution
          ? $t('systemCron.executionEmpty')
          : $t('systemCron.runEmpty')
      "
      :loading="loading"
      min-width="64rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemCron.task') }}</th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemCron.status') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemCron.duration') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemCron.startedAt') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemCron.createdAt') }}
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
          <div class="flex flex-col">
            <span class="font-medium">
              {{ row.taskTitle || row.taskName || '—' }}
            </span>
            <code class="text-muted-foreground/70 font-mono text-xs">
              #{{ row.taskId }}
            </code>
          </div>
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="statusMeta(row.status).tone" dot>
            {{ $t(statusMeta(row.status).key) }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatDuration(row.durationMs) }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatUnixMs(row.startedAtMs) }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatUnixSeconds(row.createdAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <Button
              :aria-label="$t('systemCron.detail')"
              size="icon-sm"
              :title="$t('systemCron.detail')"
              type="button"
              variant="ghost"
              @click="openDetail(row)"
            >
              <QinIcon class="size-4" icon="lucide:eye" />
            </Button>
            <Button
              :aria-label="$t('systemCron.viewLog')"
              size="icon-sm"
              :title="$t('systemCron.viewLog')"
              type="button"
              variant="ghost"
              @click="openLog(row)"
            >
              <QinIcon class="size-4" icon="lucide:file-text" />
            </Button>
          </div>
        </td>
      </tr>

      <template #footer>
        <PaginationBar
          :disabled="loading"
          :page="page"
          :page-size="pageSize"
          :summary="
            $t(
              isExecution
                ? 'systemCron.executionSummary'
                : 'systemCron.runSummary',
              { total: totalCount },
            )
          "
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="detailVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemCron.detail') }}</DialogTitle>
        </DialogHeader>

        <dl v-if="detail" class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.task') }}
            </dt>
            <dd>{{ detail.taskTitle || detail.taskName || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.taskId') }}
            </dt>
            <dd class="font-mono text-xs">#{{ detail.taskId }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.status') }}
            </dt>
            <dd>
              <StatusBadge :tone="statusMeta(detail.status).tone" dot>
                {{ $t(statusMeta(detail.status).key) }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.duration') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatDuration(detail.durationMs) }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.startedAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatUnixMs(detail.startedAtMs) }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.finishedAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatUnixMs(detail.finishedAtMs) }}
            </dd>
          </div>
          <div
            v-if="detail.lastError"
            class="flex flex-col gap-1 sm:col-span-2"
          >
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemCron.lastError') }}
            </dt>
            <dd class="text-destructive text-xs break-all">
              {{ detail.lastError }}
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

    <Dialog v-model:open="logVisible">
      <DialogContent class="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{{ $t('systemCron.logTitle') }}</DialogTitle>
        </DialogHeader>

        <div v-if="logLoading" class="text-muted-foreground text-sm">
          {{ $t('common.loading') }}
        </div>
        <template v-else>
          <div class="text-muted-foreground flex flex-wrap gap-3 text-xs">
            <span>
              {{
                $t('systemCron.logCaptured', {
                  bytes: logMeta?.capturedBytes ?? 0,
                })
              }}
            </span>
            <StatusBadge v-if="logMeta?.truncated" tone="warning">
              {{ $t('systemCron.logTruncated') }}
            </StatusBadge>
            <StatusBadge v-if="logMeta?.encodingReplaced" tone="info">
              {{ $t('systemCron.logEncodingReplaced') }}
            </StatusBadge>
          </div>
          <pre
            class="bg-muted/30 mt-2 max-h-[55vh] overflow-auto rounded-md p-3 font-mono text-xs leading-5 whitespace-pre-wrap"
            >{{ logText || $t('systemCron.logEmpty') }}</pre
          >
        </template>

        <DialogFooter>
          <Button type="button" variant="outline" @click="logVisible = false">
            {{ $t('common.close') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

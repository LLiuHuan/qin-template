<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import AuditLogAPI, { LogKind } from '@/api/core/audit-log';
import type { LogKindType, LogRecord } from '@/api/core/audit-log';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { $t } from '@/locales';

defineOptions({ name: 'SystemLogCenterPage' });

type ColumnKind =
  | 'authStatus'
  | 'httpStatus'
  | 'mono'
  | 'number'
  | 'text'
  | 'timeIso'
  | 'timeSec'
  | 'truncate';

interface ColumnDef {
  key: string;
  kind?: ColumnKind;
  labelKey: string;
  width?: string;
}

interface FilterDef {
  key: string;
  kind: 'number' | 'select' | 'text';
  labelKey: string;
  options?: { labelKey: string; value: string }[];
  width?: string;
}

const columns: Record<LogKindType, ColumnDef[]> = {
  requests: [
    {
      key: 'method',
      kind: 'mono',
      labelKey: 'systemLog.method',
      width: 'w-20',
    },
    { key: 'url', kind: 'mono', labelKey: 'systemLog.path' },
    { key: 'ip', kind: 'mono', labelKey: 'systemLog.ip', width: 'w-32' },
    {
      key: 'userId',
      kind: 'number',
      labelKey: 'systemLog.userId',
      width: 'w-20',
    },
    {
      key: 'errorCode',
      kind: 'number',
      labelKey: 'systemLog.errorCode',
      width: 'w-20',
    },
    {
      key: 'status',
      kind: 'httpStatus',
      labelKey: 'systemLog.httpStatus',
      width: 'w-20',
    },
    {
      key: 'durationMs',
      kind: 'number',
      labelKey: 'systemLog.duration',
      width: 'w-20',
    },
    {
      key: 'createdAt',
      kind: 'timeIso',
      labelKey: 'systemLog.time',
      width: 'w-40',
    },
  ],
  auth: [
    { key: 'username', labelKey: 'systemLog.username', width: 'w-32' },
    { key: 'nickname', labelKey: 'systemLog.nickname', width: 'w-32' },
    { key: 'loginIp', kind: 'mono', labelKey: 'systemLog.ip', width: 'w-32' },
    { key: 'loginType', labelKey: 'systemLog.loginType', width: 'w-24' },
    {
      key: 'status',
      kind: 'authStatus',
      labelKey: 'systemLog.authStatus',
      width: 'w-24',
    },
    { key: 'message', kind: 'truncate', labelKey: 'systemLog.message' },
    {
      key: 'loginTime',
      kind: 'timeSec',
      labelKey: 'systemLog.time',
      width: 'w-40',
    },
  ],
  services: [
    { key: 'level', kind: 'mono', labelKey: 'systemLog.level', width: 'w-20' },
    { key: 'content', kind: 'truncate', labelKey: 'systemLog.content' },
    {
      key: 'traceId',
      kind: 'mono',
      labelKey: 'systemLog.traceId',
      width: 'w-40',
    },
    { key: 'line', kind: 'mono', labelKey: 'systemLog.line', width: 'w-40' },
    {
      key: 'status',
      kind: 'number',
      labelKey: 'systemLog.status',
      width: 'w-20',
    },
    {
      key: 'createdAt',
      kind: 'timeIso',
      labelKey: 'systemLog.time',
      width: 'w-40',
    },
  ],
  operations: [
    {
      key: 'action',
      kind: 'mono',
      labelKey: 'systemLog.action',
      width: 'w-24',
    },
    { key: 'module', labelKey: 'systemLog.module', width: 'w-28' },
    { key: 'username', labelKey: 'systemLog.username', width: 'w-28' },
    {
      key: 'method',
      kind: 'mono',
      labelKey: 'systemLog.method',
      width: 'w-20',
    },
    { key: 'path', kind: 'mono', labelKey: 'systemLog.path' },
    { key: 'ip', kind: 'mono', labelKey: 'systemLog.ip', width: 'w-32' },
    { key: 'targetName', labelKey: 'systemLog.target', width: 'w-32' },
    {
      key: 'createdAt',
      kind: 'timeIso',
      labelKey: 'systemLog.time',
      width: 'w-40',
    },
  ],
};

const statusAllOption = { labelKey: 'systemLog.statusAll', value: '' };
const authStatusOptions = [
  statusAllOption,
  { labelKey: 'systemLog.statusSuccess', value: '1' },
  { labelKey: 'systemLog.statusFailure', value: '0' },
];
const methodOptions = [
  statusAllOption,
  'GET',
  'POST',
  'PUT',
  'DELETE',
  'PATCH',
].map((item) =>
  typeof item === 'string' ? { labelKey: '', value: item } : item,
);

const filtersByKind: Record<LogKindType, FilterDef[]> = {
  requests: [
    { key: 'requestId', kind: 'text', labelKey: 'systemLog.requestId' },
    { key: 'url', kind: 'text', labelKey: 'systemLog.path' },
    { key: 'ip', kind: 'text', labelKey: 'systemLog.ip' },
    {
      key: 'userId',
      kind: 'number',
      labelKey: 'systemLog.userId',
      width: 'w-28',
    },
    {
      key: 'method',
      kind: 'select',
      labelKey: 'systemLog.method',
      options: methodOptions,
      width: 'w-28',
    },
  ],
  auth: [
    { key: 'username', kind: 'text', labelKey: 'systemLog.username' },
    { key: 'loginIp', kind: 'text', labelKey: 'systemLog.ip' },
    { key: 'loginType', kind: 'text', labelKey: 'systemLog.loginType' },
    {
      key: 'status',
      kind: 'select',
      labelKey: 'systemLog.authStatus',
      options: authStatusOptions,
      width: 'w-28',
    },
  ],
  services: [
    { key: 'traceId', kind: 'text', labelKey: 'systemLog.traceId' },
    { key: 'level', kind: 'text', labelKey: 'systemLog.level' },
    { key: 'keyword', kind: 'text', labelKey: 'systemLog.keyword' },
    {
      key: 'status',
      kind: 'number',
      labelKey: 'systemLog.status',
      width: 'w-24',
    },
  ],
  operations: [
    { key: 'username', kind: 'text', labelKey: 'systemLog.username' },
    { key: 'module', kind: 'text', labelKey: 'systemLog.module' },
    { key: 'path', kind: 'text', labelKey: 'systemLog.path' },
    {
      key: 'method',
      kind: 'select',
      labelKey: 'systemLog.method',
      options: methodOptions,
      width: 'w-28',
    },
  ],
};

/** 权限码家族名与 URL 段不同，单独映射避免拼错。 */
const permissionFamily: Record<LogKindType, string> = {
  auth: 'auth',
  operations: 'operation',
  requests: 'request',
  services: 'service',
};

const activeKind = ref<LogKindType>(LogKind.Requests);
const loading = ref(false);
const rows = ref<LogRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive<Record<string, string>>({});
const timeFrom = ref('');
const timeTo = ref('');

const detailVisible = ref(false);
const detail = ref<LogRecord>();

const deleteVisible = ref(false);
const deleteTarget = ref<LogRecord>();

const cleanupVisible = ref(false);
const cleanupForm = reactive({ before: '', limit: 1000 });

const exportVisible = ref(false);
const exportForm = reactive({ limit: 1000 });

const currentColumns = computed(() => columns[activeKind.value]);
const currentFilters = computed(() => filtersByKind[activeKind.value]);
const permissionPrefix = computed(
  () => `sys:log:${permissionFamily[activeKind.value]}`,
);

/** 详情里的结构化载荷单独渲染，避免和普通字段挤在同一张表里。 */
const structuredKeys = new Set([
  'body',
  'errorDetails',
  'headers',
  'query',
  'stack',
]);

const detailEntries = computed(() =>
  Object.entries(detail.value ?? {}).filter(
    ([key]) => !structuredKeys.has(key),
  ),
);

const detailPayloads = computed(() =>
  Object.entries(detail.value ?? {})
    .filter(([key]) => structuredKeys.has(key))
    .map(([key, value]) => ({
      key,
      text:
        typeof value === 'string'
          ? value
          : JSON.stringify(value ?? null, null, 2),
    })),
);

function pad(input: number): string {
  return String(input).padStart(2, '0');
}

function formatIso(value: unknown): string {
  if (typeof value !== 'string' || !value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds(),
  )}`;
}

function formatUnixSeconds(value: unknown): string {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const date = new Date(seconds * 1000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds(),
  )}`;
}

function toUnixSeconds(value: string): number {
  if (!value) return 0;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 0
    : Math.floor(parsed.getTime() / 1000);
}

/** 时间范围只有在起止都填写时才提交，后端只接受 0 或恰好 2 个值。 */
function timeRangeParams(): number[] | undefined {
  const from = toUnixSeconds(timeFrom.value);
  const to = toUnixSeconds(timeTo.value);
  if (!from || !to) return undefined;
  return from <= to ? [from, to] : [to, from];
}

function buildParams(
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const params: Record<string, unknown> = { ...extra };
  for (const def of currentFilters.value) {
    const raw = filters[def.key];
    if (raw === undefined || raw === '') continue;
    params[def.key] = def.kind === 'number' ? Number(raw) : raw;
  }
  const range = timeRangeParams();
  if (range) params.timeRange = range;
  return params;
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const result = await AuditLogAPI.getLogListApi(
      activeKind.value,
      buildParams({ page: page.value, pageSize: pageSize.value }),
    );
    rows.value = result.list;
    totalCount.value = result.totalCount;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

function switchKind(value: string | number): void {
  const next = String(value) as LogKindType;
  if (next === activeKind.value) return;
  activeKind.value = next;
  page.value = 1;
  for (const key of Object.keys(filters)) delete filters[key];
  void loadList();
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  for (const key of Object.keys(filters)) delete filters[key];
  timeFrom.value = '';
  timeTo.value = '';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function cellText(row: LogRecord, column: ColumnDef): string {
  const value = row[column.key];
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

async function openDetail(row: LogRecord): Promise<void> {
  try {
    detail.value = await AuditLogAPI.getLogDetailApi(
      activeKind.value,
      Number(row.id),
    );
    detailVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
  }
}

function requestDelete(row: LogRecord): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  deleteVisible.value = false;
  deleteTarget.value = undefined;
  if (!target) return;
  try {
    await AuditLogAPI.deleteLogApi(activeKind.value, [Number(target.id)]);
    notify($t('systemLog.deleted'));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

function openCleanup(): void {
  const before = new Date();
  before.setDate(before.getDate() - 30);
  cleanupForm.before = `${before.getFullYear()}-${pad(
    before.getMonth() + 1,
  )}-${pad(before.getDate())}T${pad(before.getHours())}:${pad(
    before.getMinutes(),
  )}`;
  cleanupForm.limit = 1000;
  cleanupVisible.value = true;
}

async function submitCleanup(): Promise<void> {
  const before = toUnixSeconds(cleanupForm.before);
  if (!before) {
    notify($t('systemLog.cleanupRequired'));
    return;
  }
  try {
    const result = await AuditLogAPI.cleanupLogApi(
      activeKind.value,
      before,
      Number(cleanupForm.limit),
    );
    notify(
      $t('systemLog.cleanupDone', {
        count: result.deleted,
        more: result.hasMore ? $t('systemLog.cleanupHasMore') : '',
      }),
    );
    cleanupVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

function openExport(): void {
  exportForm.limit = 1000;
  exportVisible.value = true;
}

async function submitExport(): Promise<void> {
  try {
    const { blob, filename } = await AuditLogAPI.exportLogApi(
      activeKind.value,
      buildParams(),
      Number(exportForm.limit),
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    exportVisible.value = false;
    notify($t('systemLog.exported'));
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

onMounted(loadList);
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <div class="px-4 pt-4">
        <Tabs :model-value="activeKind" @update:model-value="switchKind">
          <TabsList>
            <TabsTrigger :value="LogKind.Requests">
              {{ $t('systemLog.tabRequests') }}
            </TabsTrigger>
            <TabsTrigger :value="LogKind.Auth">
              {{ $t('systemLog.tabAuth') }}
            </TabsTrigger>
            <TabsTrigger :value="LogKind.Services">
              {{ $t('systemLog.tabServices') }}
            </TabsTrigger>
            <TabsTrigger :value="LogKind.Operations">
              {{ $t('systemLog.tabOperations') }}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label
          v-for="def in currentFilters"
          :key="def.key"
          class="flex flex-col gap-1.5 text-sm"
        >
          <span class="text-muted-foreground">{{ $t(def.labelKey) }}</span>
          <Select v-if="def.kind === 'select'" v-model="filters[def.key]">
            <SelectTrigger class="h-9" :class="def.width ?? 'w-32'">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="option in def.options ?? []"
                :key="option.value || 'all'"
                :value="option.value"
              >
                {{ option.labelKey ? $t(option.labelKey) : option.value }}
              </SelectItem>
            </SelectContent>
          </Select>
          <Input
            v-else
            v-model="filters[def.key]"
            class="h-9"
            :class="def.width ?? 'w-40'"
            :inputmode="def.kind === 'number' ? 'numeric' : 'text'"
          />
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{ $t('systemLog.from') }}</span>
          <Input v-model="timeFrom" class="h-9 w-52" type="datetime-local" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{ $t('systemLog.to') }}</span>
          <Input v-model="timeTo" class="h-9 w-52" type="datetime-local" />
        </label>

        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemLog.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemLog.reset') }}
          </Button>
        </div>

        <div class="ml-auto flex items-center gap-2">
          <AccessControl :codes="[`${permissionPrefix}:cleanup`]">
            <Button type="button" variant="outline" @click="openCleanup">
              <QinIcon class="size-4" icon="lucide:eraser" />
              {{ $t('systemLog.cleanup') }}
            </Button>
          </AccessControl>
          <AccessControl :codes="[`${permissionPrefix}:export`]">
            <Button type="button" variant="outline" @click="openExport">
              <QinIcon class="size-4" icon="lucide:download" />
              {{ $t('systemLog.export') }}
            </Button>
          </AccessControl>
        </div>
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemLog.empty')"
      :loading="loading"
      min-width="64rem"
    >
      <template #header>
        <th
          v-for="column in currentColumns"
          :key="column.key"
          class="px-4 py-2.5 font-medium"
          :class="column.width"
        >
          {{ $t(column.labelKey) }}
        </th>
        <th class="w-24 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="row in rows"
        :key="row.id"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td
          v-for="column in currentColumns"
          :key="column.key"
          class="px-4 py-2.5"
          :class="column.kind === 'number' ? 'tabular-nums' : ''"
        >
          <StatusBadge
            v-if="column.kind === 'httpStatus'"
            :tone="Number(row[column.key]) >= 400 ? 'danger' : 'success'"
            dot
          >
            {{ cellText(row, column) }}
          </StatusBadge>
          <StatusBadge
            v-else-if="column.kind === 'authStatus'"
            :tone="Number(row[column.key]) === 1 ? 'success' : 'danger'"
            dot
          >
            {{
              Number(row[column.key]) === 1
                ? $t('systemLog.statusSuccess')
                : $t('systemLog.statusFailure')
            }}
          </StatusBadge>
          <code
            v-else-if="column.kind === 'mono'"
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs break-all"
          >
            {{ cellText(row, column) }}
          </code>
          <span
            v-else-if="column.kind === 'truncate'"
            class="block max-w-[28rem] truncate"
            :title="cellText(row, column)"
          >
            {{ cellText(row, column) }}
          </span>
          <span
            v-else-if="column.kind === 'timeIso'"
            class="text-muted-foreground tabular-nums"
          >
            {{ formatIso(row[column.key]) }}
          </span>
          <span
            v-else-if="column.kind === 'timeSec'"
            class="text-muted-foreground tabular-nums"
          >
            {{ formatUnixSeconds(row[column.key]) }}
          </span>
          <span v-else class="text-muted-foreground">
            {{ cellText(row, column) }}
          </span>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="[`${permissionPrefix}:view`]">
              <Button
                :aria-label="$t('systemLog.detail')"
                size="icon-sm"
                :title="$t('systemLog.detail')"
                type="button"
                variant="ghost"
                @click="openDetail(row)"
              >
                <QinIcon class="size-4" icon="lucide:eye" />
              </Button>
            </AccessControl>
            <AccessControl :codes="[`${permissionPrefix}:delete`]">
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
          :summary="$t('systemLog.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="detailVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{{ $t('systemLog.detailTitle') }}</DialogTitle>
        </DialogHeader>

        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div
            v-for="[key, value] in detailEntries"
            :key="key"
            class="flex flex-col gap-1"
          >
            <dt class="text-muted-foreground font-mono text-xs">{{ key }}</dt>
            <dd class="break-all">{{ String(value ?? '—') }}</dd>
          </div>
        </dl>

        <div
          v-for="payload in detailPayloads"
          :key="payload.key"
          class="mt-3 space-y-1"
        >
          <p class="text-muted-foreground font-mono text-xs">
            {{ payload.key }}
          </p>
          <pre
            class="bg-muted/30 max-h-52 overflow-auto rounded-md p-3 font-mono text-xs leading-5 whitespace-pre-wrap"
            >{{ payload.text }}</pre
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

    <Dialog v-model:open="cleanupVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemLog.cleanupTitle') }}</DialogTitle>
          <DialogDescription>
            {{ $t('systemLog.cleanupHint') }}
          </DialogDescription>
        </DialogHeader>

        <form class="grid grid-cols-1 gap-4" @submit.prevent="submitCleanup">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemLog.cleanupBefore') }}
            </span>
            <Input
              v-model="cleanupForm.before"
              class="h-9"
              type="datetime-local"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemLog.cleanupLimit') }}
            </span>
            <Input
              v-model.number="cleanupForm.limit"
              class="h-9"
              max="5000"
              min="1"
              type="number"
            />
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              @click="cleanupVisible = false"
            >
              {{ $t('common.cancel') }}
            </Button>
            <Button type="submit">{{ $t('systemLog.cleanup') }}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="exportVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemLog.exportTitle') }}</DialogTitle>
          <DialogDescription>
            {{ $t('systemLog.exportHint') }}
          </DialogDescription>
        </DialogHeader>

        <form class="grid grid-cols-1 gap-4" @submit.prevent="submitExport">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemLog.exportLimit') }}
            </span>
            <Input
              v-model.number="exportForm.limit"
              class="h-9"
              max="5000"
              min="1"
              type="number"
            />
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              @click="exportVisible = false"
            >
              {{ $t('common.cancel') }}
            </Button>
            <Button type="submit">{{ $t('systemLog.export') }}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="deleteVisible = $event">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{ $t('systemLog.deleteTitle', { id: deleteTarget?.id ?? '' }) }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemLog.deleteConfirm') }}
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

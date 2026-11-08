<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';

import DataPolicyAPI from '@/api/core/data-policy';
import type { DataPolicyAudit } from '@/api/core/data-policy';
import { QinIcon } from '@/components/core/base';
import {
  DataPanel,
  DataTable,
  PaginationBar,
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

defineOptions({ name: 'DataPolicyAuditsPanel' });

const targetTypes = [
  { labelKey: 'systemDataPolicy.targetAll', value: '' },
  { labelKey: 'systemDataPolicy.targetPolicy', value: 'data_policy' },
  {
    labelKey: 'systemDataPolicy.targetBindings',
    value: 'subject_bindings',
  },
] as const;

const loading = ref(false);
const rows = ref<DataPolicyAudit[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({
  actor: '',
  subject: '',
  targetId: '',
  targetType: '',
});

const detailVisible = ref(false);
const detail = ref<DataPolicyAudit>();

function pad(input: number): string {
  return String(input).padStart(2, '0');
}

function formatUnixSeconds(value?: number): string {
  if (!value) return '—';
  const date = new Date(value * 1000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds(),
  )}`;
}

function pretty(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  return JSON.stringify(value, null, 2);
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const targetId = Number(filters.targetId);
    const result = await DataPolicyAPI.getAuditListApi({
      page: page.value,
      pageSize: pageSize.value,
      actor: filters.actor,
      subject: filters.subject,
      targetType: filters.targetType,
      ...(Number.isInteger(targetId) && targetId > 0 ? { targetId } : {}),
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
  filters.actor = '';
  filters.subject = '';
  filters.targetId = '';
  filters.targetType = '';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

async function openDetail(row: DataPolicyAudit): Promise<void> {
  try {
    detail.value = await DataPolicyAPI.getAuditDetailApi(row.id);
    detailVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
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
            {{ $t('systemDataPolicy.targetType') }}
          </span>
          <Select v-model="filters.targetType">
            <SelectTrigger class="h-9 w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="option in targetTypes"
                :key="option.value"
                :value="option.value"
              >
                {{ $t(option.labelKey) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemDataPolicy.targetId') }}
          </span>
          <Input
            v-model="filters.targetId"
            class="h-9 w-28 font-mono text-xs"
            inputmode="numeric"
          />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemDataPolicy.subject') }}
          </span>
          <Input v-model="filters.subject" class="h-9 w-44 font-mono text-xs" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemDataPolicy.actor') }}
          </span>
          <Input v-model="filters.actor" class="h-9 w-32" />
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
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemDataPolicy.auditEmpty')"
      :loading="loading"
      min-width="60rem"
    >
      <template #header>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.operation') }}
        </th>
        <th class="w-36 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.targetType') }}
        </th>
        <th class="w-20 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.targetId') }}
        </th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.subject') }}
        </th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.actor') }}
        </th>
        <th class="w-44 px-4 py-2.5 font-medium">
          {{ $t('systemDataPolicy.createdAt') }}
        </th>
        <th class="w-20 px-4 py-2.5 text-right font-medium">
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
            {{ row.operation }}
          </code>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 font-mono text-xs">
          {{ row.targetType }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.targetId || '—' }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 font-mono text-xs">
          {{ row.subject || '—' }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ row.actor || '—' }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatUnixSeconds(row.createdAt) }}
        </td>
        <td class="px-4 py-2.5 text-right">
          <Button
            :aria-label="$t('systemDataPolicy.auditDetail')"
            size="icon-sm"
            :title="$t('systemDataPolicy.auditDetail')"
            type="button"
            variant="ghost"
            @click="openDetail(row)"
          >
            <QinIcon class="size-4" icon="lucide:eye" />
          </Button>
        </td>
      </tr>

      <template #footer>
        <PaginationBar
          :disabled="loading"
          :page="page"
          :page-size="pageSize"
          :summary="$t('systemDataPolicy.auditSummary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="detailVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {{ $t('systemDataPolicy.auditDetail') }}
          </DialogTitle>
        </DialogHeader>

        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.operation') }}
            </dt>
            <dd class="font-mono text-xs">{{ detail?.operation || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.actor') }}
            </dt>
            <dd>{{ detail?.actor || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.subject') }}
            </dt>
            <dd class="font-mono text-xs">{{ detail?.subject || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemDataPolicy.createdAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatUnixSeconds(detail?.createdAt) }}
            </dd>
          </div>
        </dl>

        <div class="mt-3 space-y-1">
          <p class="text-muted-foreground font-mono text-xs">before</p>
          <pre
            class="bg-muted/30 max-h-48 overflow-auto rounded-md p-3 font-mono text-xs leading-5 whitespace-pre-wrap"
            >{{ pretty(detail?.beforeSnapshot) }}</pre
          >
        </div>
        <div class="mt-3 space-y-1">
          <p class="text-muted-foreground font-mono text-xs">after</p>
          <pre
            class="bg-muted/30 max-h-48 overflow-auto rounded-md p-3 font-mono text-xs leading-5 whitespace-pre-wrap"
            >{{ pretty(detail?.afterSnapshot) }}</pre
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
  </div>
</template>

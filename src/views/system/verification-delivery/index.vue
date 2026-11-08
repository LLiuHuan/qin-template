<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import VerificationDeliveryAPI, {
  DeliveryChannel,
  DeliveryState,
} from '@/api/core/verification-delivery';
import type {
  DeliveryDetail,
  DeliveryRecord,
  DeliveryResolvePayload,
} from '@/api/core/verification-delivery';
import { notify, QinIcon } from '@/components/core/base';
import { AccessControl } from '@/components/core/base/access-control';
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

defineOptions({ name: 'SystemVerificationDeliveryPage' });

type BadgeTone = 'danger' | 'info' | 'muted' | 'success' | 'warning';

const loading = ref(false);
const rows = ref<DeliveryRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({
  channel: '',
  provider: '',
  purpose: '',
  staleOnly: false,
  status: '',
});
const timeFrom = ref('');
const timeTo = ref('');

const detailVisible = ref(false);
const detail = ref<DeliveryDetail>();

const resolveVisible = ref(false);
const resolveTarget = ref<DeliveryRecord>();
const resolveForm = reactive({
  decision: DeliveryState.Sent as 'failed' | 'sent',
  evidenceReference: '',
  providerRequestId: '',
});
const resolving = ref(false);

const cleanupVisible = ref(false);
const cleanupForm = reactive({ limit: 200 });
const cleaning = ref(false);
const cleanupResult = ref<{
  challengesDeleted: number;
  deliveriesDeleted: number;
  hasMore: boolean;
  replayed: boolean;
}>();

const reasonCode = computed(() =>
  resolveForm.decision === DeliveryState.Sent
    ? 'provider-confirmed-sent'
    : 'provider-confirmed-failed',
);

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

function toUnixSeconds(value: string): number {
  if (!value) return 0;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 0
    : Math.floor(parsed.getTime() / 1000);
}

function statusMeta(status: string): { key: string; tone: BadgeTone } {
  switch (status) {
    case DeliveryState.Sent:
      return { key: 'systemVerification.sent', tone: 'success' };
    case DeliveryState.Failed:
      return { key: 'systemVerification.failed', tone: 'danger' };
    default:
      return { key: 'systemVerification.pending', tone: 'warning' };
  }
}

/** 只有起止时间都填写时才提交，后端只接受完整区间。 */
function timeRangeParams(): number[] | undefined {
  const from = toUnixSeconds(timeFrom.value);
  const to = toUnixSeconds(timeTo.value);
  if (!from || !to) return undefined;
  return from <= to ? [from, to] : [to, from];
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const range = timeRangeParams();
    const result = await VerificationDeliveryAPI.getListApi({
      page: page.value,
      pageSize: pageSize.value,
      ...(filters.channel ? { channel: filters.channel } : {}),
      ...(filters.provider ? { provider: filters.provider } : {}),
      ...(filters.purpose ? { purpose: filters.purpose } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.staleOnly ? { staleOnly: true } : {}),
      ...(range ? { timeRange: range } : {}),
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
  filters.channel = '';
  filters.provider = '';
  filters.purpose = '';
  filters.staleOnly = false;
  filters.status = '';
  timeFrom.value = '';
  timeTo.value = '';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

async function openDetail(row: DeliveryRecord): Promise<void> {
  try {
    detail.value = await VerificationDeliveryAPI.getDetailApi(row.id);
    detailVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
  }
}

function openResolve(row: DeliveryRecord): void {
  resolveTarget.value = row;
  resolveForm.decision = DeliveryState.Sent;
  resolveForm.evidenceReference = '';
  resolveForm.providerRequestId = '';
  resolveVisible.value = true;
}

async function submitResolve(): Promise<void> {
  const target = resolveTarget.value;
  if (!target) return;
  resolving.value = true;
  try {
    const payload: DeliveryResolvePayload = {
      decision: resolveForm.decision,
      evidenceReference: resolveForm.evidenceReference.trim(),
      id: target.id,
      reasonCode: reasonCode.value,
      ...(resolveForm.decision === DeliveryState.Sent
        ? { providerRequestId: resolveForm.providerRequestId.trim() }
        : {}),
    };
    await VerificationDeliveryAPI.resolveApi(payload);
    notify($t('systemVerification.resolved'));
    resolveVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    resolving.value = false;
  }
}

function openCleanup(): void {
  cleanupForm.limit = 200;
  cleanupResult.value = undefined;
  cleanupVisible.value = true;
}

/** 幂等键满足后端 8–64 位字母数字与 `._:-` 约束。 */
function createCleanupKey(): string {
  return `cleanup-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function submitCleanup(): Promise<void> {
  cleaning.value = true;
  try {
    const result = await VerificationDeliveryAPI.cleanupApi(
      Number(cleanupForm.limit),
      createCleanupKey(),
    );
    cleanupResult.value = {
      challengesDeleted: result.challengesDeleted,
      deliveriesDeleted: result.deliveriesDeleted,
      hasMore: result.hasMore,
      replayed: result.replayed,
    };
    notify($t('systemVerification.cleaned'));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    cleaning.value = false;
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
            {{ $t('systemVerification.status') }}
          </span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">
                {{ $t('systemVerification.statusAll') }}
              </SelectItem>
              <SelectItem :value="DeliveryState.Pending">
                {{ $t('systemVerification.pending') }}
              </SelectItem>
              <SelectItem :value="DeliveryState.Sent">
                {{ $t('systemVerification.sent') }}
              </SelectItem>
              <SelectItem :value="DeliveryState.Failed">
                {{ $t('systemVerification.failed') }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemVerification.channel') }}
          </span>
          <Select v-model="filters.channel">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">
                {{ $t('systemVerification.channelAll') }}
              </SelectItem>
              <SelectItem :value="DeliveryChannel.Email">
                {{ $t('systemVerification.channelEmail') }}
              </SelectItem>
              <SelectItem :value="DeliveryChannel.Sms">
                {{ $t('systemVerification.channelSms') }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemVerification.provider') }}
          </span>
          <Input
            v-model="filters.provider"
            class="h-9 w-32 font-mono text-xs"
          />
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemVerification.purpose') }}
          </span>
          <Input v-model="filters.purpose" class="h-9 w-32 font-mono text-xs" />
        </label>

        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemVerification.from') }}
          </span>
          <Input v-model="timeFrom" class="h-9 w-52" type="datetime-local" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemVerification.to') }}
          </span>
          <Input v-model="timeTo" class="h-9 w-52" type="datetime-local" />
        </label>

        <label class="flex items-center gap-2 pb-2 text-sm">
          <Switch v-model="filters.staleOnly" />
          <span class="text-muted-foreground">
            {{ $t('systemVerification.staleOnly') }}
          </span>
        </label>

        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemVerification.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemVerification.reset') }}
          </Button>
        </div>

        <AccessControl
          :codes="['sys:verification-delivery:cleanup']"
          class="ml-auto"
        >
          <Button type="button" variant="outline" @click="openCleanup">
            <QinIcon class="size-4" icon="lucide:eraser" />
            {{ $t('systemVerification.cleanup') }}
          </Button>
        </AccessControl>
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemVerification.empty')"
      :loading="loading"
      min-width="66rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemVerification.recipient') }}
        </th>
        <th class="w-20 px-4 py-2.5 font-medium">
          {{ $t('systemVerification.channel') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemVerification.purpose') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemVerification.provider') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemVerification.status') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemVerification.challengeStatus') }}
        </th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemVerification.reconciliation') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemVerification.createdAt') }}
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
        <td class="px-4 py-2.5 font-mono text-xs">
          {{ row.maskedRecipient || '—' }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5">{{ row.channel }}</td>
        <td class="text-muted-foreground px-4 py-2.5">{{ row.purpose }}</td>
        <td class="text-muted-foreground px-4 py-2.5 font-mono text-xs">
          {{ row.provider || '—' }}
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="statusMeta(row.status).tone" dot>
            {{ $t(statusMeta(row.status).key) }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 text-xs">
          {{ row.challengeStatus || '—' }}
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge v-if="row.needsReconciliation" tone="warning">
            {{ $t('systemVerification.needsReconciliation') }}
          </StatusBadge>
          <StatusBadge v-else-if="!row.stateConsistent" tone="danger">
            {{ $t('systemVerification.inconsistent') }}
          </StatusBadge>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatUnixSeconds(row.createdAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:verification-delivery:view']">
              <Button
                :aria-label="$t('systemVerification.detail')"
                size="icon-sm"
                :title="$t('systemVerification.detail')"
                type="button"
                variant="ghost"
                @click="openDetail(row)"
              >
                <QinIcon class="size-4" icon="lucide:eye" />
              </Button>
            </AccessControl>
            <AccessControl
              v-if="row.status === DeliveryState.Pending"
              :codes="['sys:verification-delivery:resolve']"
            >
              <Button
                :aria-label="$t('systemVerification.resolve')"
                size="icon-sm"
                :title="$t('systemVerification.resolve')"
                type="button"
                variant="ghost"
                @click="openResolve(row)"
              >
                <QinIcon class="size-4" icon="lucide:gavel" />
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
          :summary="$t('systemVerification.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="detailVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{{ $t('systemVerification.detail') }}</DialogTitle>
        </DialogHeader>

        <dl v-if="detail" class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.recipient') }}
            </dt>
            <dd class="font-mono text-xs">
              {{ detail.maskedRecipient || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.challenge') }}
            </dt>
            <dd class="font-mono text-xs">#{{ detail.challengeId }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.template') }}
            </dt>
            <dd class="font-mono text-xs">{{ detail.templateKey || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.attempts') }}
            </dt>
            <dd class="tabular-nums">
              {{ detail.attempts }} / {{ detail.maxAttempts }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.providerRequestId') }}
            </dt>
            <dd class="font-mono text-xs break-all">
              {{ detail.providerRequestId || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.createdAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatUnixSeconds(detail.createdAt) }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.finishedAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatUnixSeconds(detail.finishedAt) }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.expiresAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatUnixSeconds(detail.expiresAt) }}
            </dd>
          </div>
          <div
            v-if="detail.failureKind || detail.safeError"
            class="flex flex-col gap-1 sm:col-span-2"
          >
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.failure') }}
            </dt>
            <dd class="text-destructive text-xs break-all">
              {{ detail.failureKind || '' }}
              {{ detail.safeError || '' }}
            </dd>
          </div>
          <div
            v-if="detail.resolution"
            class="border-border/60 flex flex-col gap-1 rounded-md border p-2 sm:col-span-2"
          >
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemVerification.resolution') }}
            </dt>
            <dd class="text-xs leading-5">
              {{ detail.resolution.decision }} /
              {{ detail.resolution.reasonCode }} /
              {{ detail.resolution.operator }} /
              {{ formatUnixSeconds(detail.resolution.resolvedAt) }}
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

    <Dialog v-model:open="resolveVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemVerification.resolveTitle') }}</DialogTitle>
          <DialogDescription>
            {{ $t('systemVerification.resolveHint') }}
          </DialogDescription>
        </DialogHeader>

        <form class="grid grid-cols-1 gap-4" @submit.prevent="submitResolve">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemVerification.decision') }}
            </span>
            <Select v-model="resolveForm.decision">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem :value="DeliveryState.Sent">
                  {{ $t('systemVerification.sent') }}
                </SelectItem>
                <SelectItem :value="DeliveryState.Failed">
                  {{ $t('systemVerification.failed') }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemVerification.reasonCode') }}
            </span>
            <Input
              :model-value="reasonCode"
              class="h-9 font-mono text-xs"
              readonly
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemVerification.evidence') }}
            </span>
            <Input
              v-model="resolveForm.evidenceReference"
              class="h-9 font-mono text-xs"
              maxlength="128"
              :placeholder="$t('systemVerification.evidenceHint')"
            />
          </label>

          <label
            v-if="resolveForm.decision === DeliveryState.Sent"
            class="flex flex-col gap-1.5 text-sm"
          >
            <span class="text-muted-foreground">
              {{ $t('systemVerification.providerRequestId') }}
            </span>
            <Input
              v-model="resolveForm.providerRequestId"
              class="h-9 font-mono text-xs"
              maxlength="128"
            />
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              @click="resolveVisible = false"
            >
              {{ $t('common.cancel') }}
            </Button>
            <Button type="submit" :disabled="resolving">
              {{ $t('systemVerification.resolve') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="cleanupVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemVerification.cleanupTitle') }}</DialogTitle>
          <DialogDescription>
            {{ $t('systemVerification.cleanupHint') }}
          </DialogDescription>
        </DialogHeader>

        <form class="grid grid-cols-1 gap-4" @submit.prevent="submitCleanup">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemVerification.cleanupLimit') }}
            </span>
            <Input
              v-model.number="cleanupForm.limit"
              class="h-9"
              max="1000"
              min="1"
              type="number"
            />
          </label>

          <div
            v-if="cleanupResult"
            class="bg-muted/30 rounded-md p-3 text-xs leading-5"
          >
            <p>
              {{
                $t('systemVerification.cleanupDeliveries', {
                  count: cleanupResult.deliveriesDeleted,
                })
              }}
            </p>
            <p>
              {{
                $t('systemVerification.cleanupChallenges', {
                  count: cleanupResult.challengesDeleted,
                })
              }}
            </p>
            <p v-if="cleanupResult.hasMore">
              {{ $t('systemVerification.cleanupHasMore') }}
            </p>
            <p v-if="cleanupResult.replayed">
              {{ $t('systemVerification.cleanupReplayed') }}
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              @click="cleanupVisible = false"
            >
              {{ $t('common.close') }}
            </Button>
            <Button type="submit" :disabled="cleaning">
              {{ $t('systemVerification.cleanup') }}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import ChannelAPI from '@/api/core/channel';
import type { ChannelProbeItem } from '@/api/core/channel';
import MessageLogAPI, {
  DeliveryStatus,
  MessageChannel,
} from '@/api/core/message-log';
import type {
  DeliveryLogDetail,
  DeliveryLogRecord,
  MessageChannelType,
} from '@/api/core/message-log';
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

defineOptions({ name: 'SystemMessageLogPage' });

const channel = ref<MessageChannelType>(MessageChannel.Email);
const loading = ref(false);
const rows = ref<DeliveryLogRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({ event: '', ip: '', recipient: '', status: '0' });
const detail = ref<DeliveryLogDetail>();
const detailVisible = ref(false);
const deleteTarget = ref<DeliveryLogRecord>();
const deleteVisible = ref(false);

// 通道自检与发送记录解耦：探针只读配置，测试投递必须显式指定收件人。
// Channel self-checks are separate from delivery records: the probe is read-only and test delivery requires an explicit recipient.
const channelVisible = ref(false);
const channelLoading = ref(false);
const channelItems = ref<ChannelProbeItem[]>([]);
const testEmail = ref('');
const testMobile = ref('');
const sendingTest = ref(false);
const testResult = ref('');

/** 两个渠道是独立端点，因此只在切换渠道时重新拉取而不是前端过滤。 */
const recipientLabel = computed(() =>
  channel.value === MessageChannel.Email
    ? $t('systemMessageLog.email')
    : $t('systemMessageLog.mobile'),
);

function resetFilters(): void {
  filters.event = '';
  filters.ip = '';
  filters.recipient = '';
  filters.status = '0';
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    // 发送记录的状态是「1 未验证 / 2 已验证」，后端用指针字段 + 范围校验，
    // 传 0 会被直接拒绝（其它列表把 0 当作不筛选），因此「全部状态」必须省略该参数。
    const status = Number(filters.status);
    const result = await MessageLogAPI.getDeliveryLogsApi(channel.value, {
      event: filters.event,
      ip: filters.ip,
      page: page.value,
      pageSize: pageSize.value,
      recipient: filters.recipient,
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

function changeChannel(value: string | number): void {
  const next = String(value) as MessageChannelType;
  if (next === channel.value) return;
  channel.value = next;
  page.value = 1;
  resetFilters();
  void loadList();
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetAndSearch(): void {
  resetFilters();
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function statusLabel(status: number): string {
  return status === DeliveryStatus.Verified
    ? $t('systemMessageLog.statusVerified')
    : $t('systemMessageLog.statusUnverified');
}

function statusTone(status: number): 'success' | 'warning' {
  return status === DeliveryStatus.Verified ? 'success' : 'warning';
}

/** 后端返回 gtime，页面统一显示本地可读时间。 */
function formatTimestamp(value?: string): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const pad = (input: number): string => String(input).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(
    parsed.getDate(),
  )} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

async function openDetail(row: DeliveryLogRecord): Promise<void> {
  try {
    detail.value = await MessageLogAPI.getDeliveryLogDetailApi(
      channel.value,
      row.id,
    );
    detailVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭；请求拦截器已经提示具体错误。
  }
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  deleteVisible.value = false;
  if (!target) return;
  try {
    await MessageLogAPI.deleteDeliveryLogApi(channel.value, target.id);
    notify($t('systemMessageLog.deleted'));
    await loadList();
  } catch {
    // 删除失败由请求拦截器提示。
  } finally {
    deleteTarget.value = undefined;
  }
}

async function openChannelCheck(): Promise<void> {
  channelVisible.value = true;
  testResult.value = '';
  channelLoading.value = true;
  try {
    channelItems.value = await ChannelAPI.probeApi();
  } catch {
    // 探针失败由请求拦截器提示，界面保留空列表。
  } finally {
    channelLoading.value = false;
  }
}

/** 测试投递只在用户显式填写收件人后执行，绝不回退到当前登录账号。 */
async function sendTest(kind: 'email' | 'sms'): Promise<void> {
  if (sendingTest.value) return;
  sendingTest.value = true;
  testResult.value = '';
  try {
    if (kind === 'email') {
      const result = await ChannelAPI.sendTestEmailApi(testEmail.value.trim());
      testResult.value = $t('systemMessageLog.testEmailSent', {
        recipient: result.maskedRecipient,
        time: formatUnixSeconds(result.deliveredAt),
      });
    } else {
      const result = await ChannelAPI.sendTestSmsApi(testMobile.value.trim());
      testResult.value = $t('systemMessageLog.testSmsSent', {
        accepted: result.accepted
          ? $t('systemMessageLog.accepted')
          : $t('systemMessageLog.rejected'),
        recipient: result.maskedRecipient,
        time: formatUnixSeconds(result.deliveredAt),
      });
    }
    notify(testResult.value);
  } catch {
    // 投递失败由请求拦截器提示具体原因。
  } finally {
    sendingTest.value = false;
  }
}

/** 通道接口返回 Unix 秒；0 表示没有真实投递，应显示占位符。 */
function formatUnixSeconds(value?: number): string {
  if (!value) return '—';
  return formatTimestamp(new Date(value * 1000).toISOString());
}

function channelName(value: string): string {
  return value === 'EMAIL'
    ? $t('systemMessageLog.email')
    : $t('systemMessageLog.mobile');
}

onMounted(loadList);
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <div class="px-4 pt-4">
        <Tabs :model-value="channel" @update:model-value="changeChannel">
          <TabsList>
            <TabsTrigger :value="MessageChannel.Email">
              {{ $t('systemMessageLog.emailLog') }}
            </TabsTrigger>
            <TabsTrigger :value="MessageChannel.Sms">
              {{ $t('systemMessageLog.smsLog') }}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{ recipientLabel }}</span>
          <Input v-model="filters.recipient" class="h-9 w-44" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemMessageLog.event')
          }}</span>
          <Input v-model="filters.event" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemMessageLog.ip')
          }}</span>
          <Input v-model="filters.ip" class="h-9 w-36" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemMessageLog.status')
          }}</span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{
                $t('systemMessageLog.statusAll')
              }}</SelectItem>
              <SelectItem value="1">{{
                $t('systemMessageLog.statusUnverified')
              }}</SelectItem>
              <SelectItem value="2">{{
                $t('systemMessageLog.statusVerified')
              }}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemMessageLog.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetAndSearch">
            {{ $t('systemMessageLog.reset') }}
          </Button>
          <AccessControl :codes="['sys:channel:probe']">
            <Button type="button" variant="outline" @click="openChannelCheck">
              <QinIcon class="size-4" icon="lucide:plug-zap" />
              {{ $t('systemMessageLog.channelCheck') }}
            </Button>
          </AccessControl>
        </div>
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemMessageLog.empty')"
      :loading="loading"
      min-width="56rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ recipientLabel }}</th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemMessageLog.event') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemMessageLog.attempts') }}
        </th>
        <th class="w-36 px-4 py-2.5 font-medium">
          {{ $t('systemMessageLog.ip') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('systemMessageLog.status') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemMessageLog.createdAt') }}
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
        <td class="px-4 py-2.5">
          <span class="font-medium">{{ row.recipient || '—' }}</span>
        </td>
        <td class="px-4 py-2.5">
          <code
            v-if="row.event"
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
          >
            {{ row.event }}
          </code>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.attempts }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 font-mono text-xs">
          {{ row.ip || '—' }}
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="statusTone(row.status)" dot>
            {{ statusLabel(row.status) }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatTimestamp(row.createdAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl
              :codes="[
                channel === MessageChannel.Email
                  ? 'sys:message-log:email:view'
                  : 'sys:message-log:sms:view',
              ]"
            >
              <Button
                :aria-label="$t('systemMessageLog.detail')"
                :title="$t('systemMessageLog.detail')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openDetail(row)"
              >
                <QinIcon class="size-4" icon="lucide:eye" />
              </Button>
            </AccessControl>
            <AccessControl
              :codes="[
                channel === MessageChannel.Email
                  ? 'sys:message-log:email:delete'
                  : 'sys:message-log:sms:delete',
              ]"
            >
              <Button
                :aria-label="$t('common.delete')"
                class="text-muted-foreground hover:text-destructive"
                size="icon-sm"
                :title="$t('common.delete')"
                type="button"
                variant="ghost"
                @click="
                  deleteTarget = row;
                  deleteVisible = true;
                "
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
          :summary="$t('systemMessageLog.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="detailVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemMessageLog.detail') }}</DialogTitle>
        </DialogHeader>

        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">{{ recipientLabel }}</dt>
            <dd class="break-all">{{ detail?.recipient || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemMessageLog.event') }}
            </dt>
            <dd class="font-mono text-xs break-all">
              {{ detail?.event || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemMessageLog.attempts') }}
            </dt>
            <dd>{{ detail?.attempts ?? '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemMessageLog.ip') }}
            </dt>
            <dd class="font-mono text-xs break-all">{{ detail?.ip || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemMessageLog.status') }}
            </dt>
            <dd>
              <StatusBadge v-if="detail" :tone="statusTone(detail.status)" dot>
                {{ statusLabel(detail.status) }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemMessageLog.createdAt') }}
            </dt>
            <dd>{{ formatTimestamp(detail?.createdAt) }}</dd>
          </div>

          <div
            v-if="channel === MessageChannel.Email"
            class="flex flex-col gap-1 sm:col-span-2"
          >
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemMessageLog.content') }}
            </dt>
            <dd
              class="bg-muted/30 max-h-48 overflow-y-auto rounded-md p-2 text-xs leading-5 break-words whitespace-pre-wrap"
            >
              {{ detail?.content || '—' }}
            </dd>
          </div>
          <p
            v-else
            class="text-muted-foreground text-xs leading-5 sm:col-span-2"
          >
            {{ $t('systemMessageLog.smsContentHint') }}
          </p>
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

    <AlertDialog :open="deleteVisible" @update:open="deleteVisible = $event">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemMessageLog.deleteTitle', {
                recipient: deleteTarget?.recipient ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemMessageLog.deleteConfirm') }}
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

    <Dialog v-model:open="channelVisible">
      <DialogContent class="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{{
            $t('systemMessageLog.channelCheckTitle')
          }}</DialogTitle>
          <DialogDescription>
            {{ $t('systemMessageLog.channelCheckHint') }}
          </DialogDescription>
        </DialogHeader>

        <div class="space-y-4">
          <div class="grid gap-3 sm:grid-cols-2">
            <div
              v-for="item in channelItems"
              :key="item.channel"
              class="border-border rounded-lg border p-3"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-medium">
                  {{ channelName(item.channel) }}
                </span>
                <StatusBadge :tone="item.ready ? 'success' : 'danger'" dot>
                  {{
                    item.ready
                      ? $t('systemMessageLog.channelReady')
                      : $t('systemMessageLog.channelNotReady')
                  }}
                </StatusBadge>
              </div>
              <p class="text-muted-foreground mt-1 text-xs">
                {{
                  $t('systemMessageLog.channelDriver', {
                    driver: item.driver || '—',
                  })
                }}
              </p>
              <ul
                v-if="item.problems.length > 0"
                class="text-destructive mt-2 space-y-1 text-xs"
              >
                <li v-for="problem in item.problems" :key="problem">
                  · {{ problem }}
                </li>
              </ul>
              <p v-else class="text-muted-foreground mt-2 text-xs">
                {{ $t('systemMessageLog.channelNoProblems') }}
              </p>
            </div>
            <p
              v-if="channelLoading"
              class="text-muted-foreground text-sm sm:col-span-2"
            >
              {{ $t('systemMessageLog.channelLoading') }}
            </p>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            <div class="border-border rounded-lg border p-3">
              <p class="text-sm font-medium">
                {{ $t('systemMessageLog.testEmailTitle') }}
              </p>
              <Input
                v-model="testEmail"
                class="mt-2 h-9"
                :placeholder="$t('systemMessageLog.testEmailPlaceholder')"
                type="email"
              />
              <AccessControl :codes="['sys:channel:test']">
                <Button
                  class="mt-2 w-full"
                  :disabled="sendingTest || !testEmail.trim()"
                  type="button"
                  variant="outline"
                  @click="sendTest('email')"
                >
                  {{ $t('systemMessageLog.sendTest') }}
                </Button>
              </AccessControl>
            </div>

            <div class="border-border rounded-lg border p-3">
              <p class="text-sm font-medium">
                {{ $t('systemMessageLog.testSmsTitle') }}
              </p>
              <Input
                v-model="testMobile"
                class="mt-2 h-9"
                :placeholder="$t('systemMessageLog.testSmsPlaceholder')"
                type="tel"
              />
              <AccessControl :codes="['sys:channel:test']">
                <Button
                  class="mt-2 w-full"
                  :disabled="sendingTest || !testMobile.trim()"
                  type="button"
                  variant="outline"
                  @click="sendTest('sms')"
                >
                  {{ $t('systemMessageLog.sendTest') }}
                </Button>
              </AccessControl>
            </div>
          </div>

          <p v-if="testResult" class="text-muted-foreground text-xs">
            {{ testResult }}
          </p>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="channelVisible = false"
          >
            {{ $t('common.close') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
// 列表状态统一走 useListPage，检索区走 QueryPanel；本页沿用原设计不渲染 TableToolbar（带标题的列表页可用它）。新增列表页建议照此结构。
import { computed, reactive, ref } from 'vue';

import BlacklistAPI, { BlacklistStatus } from '@/api/core/blacklist';
import type { BlacklistRecord } from '@/api/core/blacklist';
import { notify, QinIcon } from '@/components/core/base';
import { AccessControl } from '@/components/core/base/access-control';
import {
  DataTable,
  PaginationBar,
  QueryPanel,
  StatusBadge,
} from '@/components/core/data-view';
import {
  AlertDialog,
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
import { useListPage } from '@/composables/use-list-page';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
defineOptions({ name: 'SystemBlacklistPage' });

interface BlacklistFormState {
  id: number;
  ip: string;
  remark: string;
  status: number;
}

/** 检索条件用字符串承载下拉框值，避免「全部」与数字 0 混淆。 */
interface BlacklistQuery {
  ip: string;
  remark: string;
  status: string;
}

/** 逻辑层的 fetch 适配器：把 query 映射成 BlacklistAPI 参数，并统一取数出参。 */
async function fetchBlacklist(
  params: BlacklistQuery & { page: number; pageSize: number },
): Promise<{ list: BlacklistRecord[]; total: number }> {
  const status = Number(params.status);
  const result = await BlacklistAPI.getListApi({
    ip: params.ip,
    page: params.page,
    pageSize: params.pageSize,
    remark: params.remark,
    ...(status === 0 ? {} : { status }),
  });
  return { list: result.list, total: result.totalCount };
}

const {
  changePage,
  error,
  loading,
  page,
  pageSize,
  query,
  refresh,
  reset,
  rows,
  search,
  total,
} = useListPage<BlacklistRecord, BlacklistQuery>({
  fetch: fetchBlacklist,
  pageSize: 10,
  queryDefaults: { ip: '', remark: '', status: '0' },
});

const submitting = ref(false);

const dialogVisible = ref(false);
const form = reactive<BlacklistFormState>(createEmptyForm());
const isEditing = computed(() => form.id > 0);

// 详情请求序号：连续点 A、B 两行时只让最后一次点击的响应写回表单。
// 没有它的话，先点的 A 晚回来会覆盖 B，弹窗展示错误行，保存还会写到 B 的 id 上。
let detailSeq = 0;
/** 正在读取详情的行 id：用于编辑按钮的 loading 态，并拦住同一行的重复点击。 */
const detailLoadingIds = reactive(new Set<number>());
/** 当前表单对应的编辑行 id：提交前用它校验表单没有被并发响应串数据。 */
const editingRowId = ref<number>();

const deleteVisible = ref(false);
const deleteTarget = ref<BlacklistRecord>();
const deleting = ref(false);

// 状态切换的行级在途集合：同一行上一次请求返回前忽略新的点击，
// 避免两次点击都基于旧状态算出同一个方向，导致界面与用户意图相反。
const pendingStatusIds = reactive(new Set<number>());

function createEmptyForm(): BlacklistFormState {
  return { id: 0, ip: '', remark: '', status: BlacklistStatus.Banned };
}

/**
 * 列表时间按偏好时区展示。
 *
 * 接口字段是字符串，但部分部署（以及 e2e mock）直接下发 Unix 秒；数字一律按秒
 * 换算，否则按毫秒解释会显示成 1970 年。
 */
function formatTimestamp(value?: string | number): string {
  if (value === undefined || value === null || value === '') return '—';
  const normalized = typeof value === 'number' ? value * 1000 : value;
  return formatDateTime(normalized, { fallback: String(value) });
}

function openCreate(): void {
  // 让在途的详情响应失效，否则详情晚到会把「新增」弹窗覆盖成编辑态。
  detailSeq += 1;
  editingRowId.value = undefined;
  Object.assign(form, createEmptyForm());
  dialogVisible.value = true;
}

async function openEdit(row: BlacklistRecord): Promise<void> {
  // 同一行的详情还在请求中时忽略重复点击，避免发出无意义的并发请求。
  if (detailLoadingIds.has(row.id)) return;
  const seq = ++detailSeq;
  detailLoadingIds.add(row.id);
  try {
    const detail = await BlacklistAPI.getDetailApi(row.id);
    // 只认最新一次点击：旧请求晚回来时直接丢弃，弹窗、表单和编辑行 id 都不动。
    if (seq !== detailSeq) return;
    Object.assign(form, {
      id: detail.id,
      ip: detail.ip ?? '',
      remark: detail.remark ?? '',
      status: detail.status,
    } satisfies BlacklistFormState);
    // 记录用户实际点击的行，提交时与 form.id 比对，作为串数据的最后一道保险。
    editingRowId.value = row.id;
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭；错误提示由请求拦截器统一给出。
  } finally {
    detailLoadingIds.delete(row.id);
  }
}

async function submitForm(): Promise<void> {
  // 顺序校验：表单 id 必须仍是当前编辑行，否则说明并发响应把数据串了。
  // 直接放弃提交，避免把 A 行的内容写到 B 行的 id 上。
  if (editingRowId.value !== undefined && form.id !== editingRowId.value) {
    return;
  }
  submitting.value = true;
  try {
    await BlacklistAPI.editApi({
      ip: form.ip.trim(),
      remark: form.remark.trim(),
      status: form.status,
      ...(form.id > 0 ? { id: form.id } : {}),
    });
    notify($t('systemBlacklist.saved'));
    dialogVisible.value = false;
    // 保持当前页码与检索条件刷新，避免新增/编辑后跳回第一页。
    await refresh();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    submitting.value = false;
  }
}

function requestDelete(row: BlacklistRecord): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  // deleting 用于确认按钮的禁用，避免连点发出多次删除请求。
  if (deleting.value) return;
  const target = deleteTarget.value;
  if (!target) return;
  deleting.value = true;
  try {
    await BlacklistAPI.deleteApi(target.id);
    // 删除成功后才关弹窗、清 target；失败时两者都保留，用户可以在原地重试。
    deleteVisible.value = false;
    deleteTarget.value = undefined;
    notify($t('systemBlacklist.deleted'));
    await refresh();
  } catch {
    // 请求拦截器已经统一提示错误，这里只保留弹窗与 target 供重试。
  } finally {
    deleting.value = false;
  }
}

async function toggleStatus(row: BlacklistRecord): Promise<void> {
  // 同一行已有状态请求在途时忽略本次点击，否则两次点击都基于旧状态算出同一方向，
  // 界面最终会与用户最后一次意图相反。
  if (pendingStatusIds.has(row.id)) return;
  const next =
    row.status === BlacklistStatus.Banned
      ? BlacklistStatus.Released
      : BlacklistStatus.Banned;
  pendingStatusIds.add(row.id);
  try {
    await BlacklistAPI.updateStatusApi(row.id, next);
    row.status = next;
    notify($t('systemBlacklist.statusUpdated'));
  } catch {
    // 请求失败时保持原状态（只有 await 成功才写回），错误提示由拦截器统一给出。
  } finally {
    pendingStatusIds.delete(row.id);
  }
}
</script>

<template>
  <div class="space-y-4">
    <QueryPanel
      extra-align="start"
      :loading="loading"
      :reset-text="$t('systemBlacklist.reset')"
      :search-text="$t('systemBlacklist.search')"
      @reset="reset"
      @search="search"
    >
      <label class="flex flex-col gap-1.5 text-sm">
        <span class="text-muted-foreground">{{
          $t('systemBlacklist.ip')
        }}</span>
        <Input v-model="query.ip" class="h-9 w-44 font-mono text-xs" />
      </label>
      <label class="flex flex-col gap-1.5 text-sm">
        <span class="text-muted-foreground">
          {{ $t('systemBlacklist.remark') }}
        </span>
        <Input v-model="query.remark" class="h-9 w-44" />
      </label>
      <label class="flex flex-col gap-1.5 text-sm">
        <span class="text-muted-foreground">
          {{ $t('systemBlacklist.status') }}
        </span>
        <Select v-model="query.status">
          <SelectTrigger class="h-9 w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">
              {{ $t('systemBlacklist.statusAll') }}
            </SelectItem>
            <SelectItem value="1">
              {{ $t('systemBlacklist.statusBanned') }}
            </SelectItem>
            <SelectItem value="2">
              {{ $t('systemBlacklist.statusReleased') }}
            </SelectItem>
          </SelectContent>
        </Select>
      </label>

      <template #extra>
        <!-- AccessControl 是 fragment 根节点，原本挂在它上面的 class="ml-auto" 不会生效，
             因此「新增规则」一直紧跟「重置」。这里显式 extra-align="start" 保持与原页面一致。 -->
        <AccessControl :codes="['sys:blacklist:edit']">
          <Button type="button" @click="openCreate">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemBlacklist.create') }}
          </Button>
        </AccessControl>
      </template>

      <template #hint>
        {{ $t('systemBlacklist.ruleHint') }}
      </template>
    </QueryPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemBlacklist.empty')"
      :error="error ?? false"
      :loading="loading"
      min-width="48rem"
      @retry="refresh"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemBlacklist.ip') }}</th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemBlacklist.remark') }}
        </th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemBlacklist.status') }}
        </th>
        <th class="w-44 px-4 py-2.5 font-medium">
          {{ $t('systemBlacklist.createdAt') }}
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
          <code
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs break-all"
          >
            {{ row.ip }}
          </code>
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ row.remark || '—' }}
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:blacklist:status']" strategy="all">
            <Switch
              :aria-label="$t('systemBlacklist.status')"
              :disabled="pendingStatusIds.has(row.id)"
              :model-value="row.status === 1"
              @update:model-value="toggleStatus(row)"
            />
            <template #fallback>
              <StatusBadge :tone="row.status === 1 ? 'danger' : 'success'" dot>
                {{
                  row.status === 1
                    ? $t('systemBlacklist.statusBanned')
                    : $t('systemBlacklist.statusReleased')
                }}
              </StatusBadge>
            </template>
          </AccessControl>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatTimestamp(row.createdAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:blacklist:edit']">
              <Button
                :aria-busy="detailLoadingIds.has(row.id)"
                :aria-label="$t('common.edit')"
                :disabled="detailLoadingIds.has(row.id)"
                size="icon-sm"
                :title="$t('common.edit')"
                type="button"
                variant="ghost"
                @click="openEdit(row)"
              >
                <!-- 请求期间只把当前行的图标换成转圈，其它行仍可点击，配合序号丢弃过期响应。 -->
                <QinIcon
                  class="size-4"
                  :class="{ 'animate-spin': detailLoadingIds.has(row.id) }"
                  :icon="
                    detailLoadingIds.has(row.id)
                      ? 'lucide:loader-circle'
                      : 'lucide:pencil'
                  "
                />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:blacklist:delete']">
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
          :summary="$t('systemBlacklist.summary', { total })"
          :total-count="total"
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
                ? $t('systemBlacklist.edit')
                : $t('systemBlacklist.create')
            }}
          </DialogTitle>
          <DialogDescription>
            {{ $t('systemBlacklist.ruleHint') }}
          </DialogDescription>
        </DialogHeader>

        <form class="grid grid-cols-1 gap-4" @submit.prevent="submitForm">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemBlacklist.ip') }}
            </span>
            <Input
              v-model="form.ip"
              class="h-9 font-mono text-xs"
              maxlength="512"
              placeholder="192.168.1.10 / 10.0.0.0/8 / *"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemBlacklist.remark') }}
            </span>
            <Input v-model="form.remark" class="h-9" maxlength="255" />
          </label>

          <label class="flex items-center gap-3 text-sm">
            <Switch
              :model-value="form.status === 1"
              @update:model-value="(value) => (form.status = value ? 1 : 2)"
            />
            <span class="text-muted-foreground">
              {{ $t('systemBlacklist.statusBanned') }}
            </span>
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

    <AlertDialog :open="deleteVisible" @update:open="deleteVisible = $event">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemBlacklist.deleteTitle', {
                ip: deleteTarget?.ip ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemBlacklist.deleteConfirm') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{{ $t('common.cancel') }}</AlertDialogCancel>
          <!-- 不用 AlertDialogAction：它点击后无条件关闭弹窗，删除失败时连 target 一起丢失、
               无法原地重试。换成普通按钮后由 confirmDelete 在请求成功时才关闭。 -->
          <Button :disabled="deleting" type="button" @click="confirmDelete">
            <QinIcon
              v-if="deleting"
              class="size-4 animate-spin"
              icon="lucide:loader-circle"
            />
            {{ $t('common.confirm') }}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

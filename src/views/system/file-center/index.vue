<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import FileAPI, { FileDrive, FileKind, FileStatus } from '@/api/core/file';
import type { FileDetail, FileSummary } from '@/api/core/file';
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
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import { resolveSafeHref } from '@/utils/common/url';

defineOptions({ name: 'SystemFileCenterPage' });

const kindOptions = [
  { labelKey: 'systemFile.kindImage', value: FileKind.Image },
  { labelKey: 'systemFile.kindDoc', value: FileKind.Doc },
  { labelKey: 'systemFile.kindAudio', value: FileKind.Audio },
  { labelKey: 'systemFile.kindVideo', value: FileKind.Video },
  { labelKey: 'systemFile.kindZip', value: FileKind.Zip },
  { labelKey: 'systemFile.kindOther', value: FileKind.Other },
] as const;

const driveOptions = [
  { label: FileDrive.Local, value: FileDrive.Local },
  { label: FileDrive.Oss, value: FileDrive.Oss },
  { label: FileDrive.Cos, value: FileDrive.Cos },
  { label: FileDrive.QiNiu, value: FileDrive.QiNiu },
  { label: FileDrive.Minio, value: FileDrive.Minio },
  { label: FileDrive.UCloud, value: FileDrive.UCloud },
] as const;

const loading = ref(false);
const uploading = ref(false);
const cleaning = ref(false);
const rows = ref<FileSummary[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({
  appId: '',
  drive: '0',
  kind: '0',
  name: '',
});
const uploadVisible = ref(false);
const uploadFile = ref<File>();
const uploadKind = ref<string>(FileKind.Other);

// 远程转存与上传共用同一套分类约束，区别只在数据源是 URL 而不是本地文件。
// Remote transfer shares the upload kind constraints; only the source differs (URL instead of a local file).
const transferVisible = ref(false);
const transferUrl = ref('');
const transferKind = ref<string>(FileKind.Image);
const transferring = ref(false);
const detail = ref<FileDetail>();
const detailVisible = ref(false);
const deleteTarget = ref<FileSummary>();
const deleteVisible = ref(false);
const cleanupVisible = ref(false);
const cleanupForm = reactive({ before: '', kind: FileKind.Other, limit: 100 });

const uploadName = computed(() => uploadFile.value?.name ?? '');
const canUpload = computed(() => Boolean(uploadFile.value) && !uploading.value);

/**
 * 详情与转存链接都可能来自后端或用户输入，统一用 `resolveSafeHref` 只放行
 * http(s) 绝对地址，避免 `javascript:` 被渲染成可点击链接或提交给后端。
 */
const detailHref = computed(() => resolveSafeHref(detail.value?.url));
const transferHref = computed(() => resolveSafeHref(transferUrl.value.trim()));
const transferUrlInvalid = computed(
  () => Boolean(transferUrl.value.trim()) && !transferHref.value,
);

function createEmptyCleanup(): void {
  cleanupForm.before = '';
  cleanupForm.kind = FileKind.Other;
  cleanupForm.limit = 100;
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const result = await FileAPI.getFileListApi({
      appId: filters.appId,
      drive: filters.drive === '0' ? undefined : filters.drive,
      kind: filters.kind === '0' ? undefined : filters.kind,
      name: filters.name,
      page: page.value,
      pageSize: pageSize.value,
    });
    rows.value = result.list;
    totalCount.value = result.totalCount;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

function kindLabel(kind: string): string {
  switch (kind) {
    case FileKind.Image: {
      return $t('systemFile.kindImage');
    }
    case FileKind.Doc: {
      return $t('systemFile.kindDoc');
    }
    case FileKind.Audio: {
      return $t('systemFile.kindAudio');
    }
    case FileKind.Video: {
      return $t('systemFile.kindVideo');
    }
    case FileKind.Zip: {
      return $t('systemFile.kindZip');
    }
    default: {
      return $t('systemFile.kindOther');
    }
  }
}

/** 分类用色调区分，避免整列看起来完全一样。 */
function kindTone(kind: string): 'info' | 'muted' | 'success' | 'warning' {
  switch (kind) {
    case FileKind.Image:
      return 'success';
    case FileKind.Video:
      return 'info';
    case FileKind.Zip:
      return 'warning';
    default:
      return 'muted';
  }
}

/** 后端返回 gtime，页面统一按偏好时区显示可读时间。 */
function formatTimestamp(value?: string): string {
  if (!value) return '—';
  return formatDateTime(value, { fallback: value });
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  filters.appId = '';
  filters.drive = '0';
  filters.kind = '0';
  filters.name = '';
  page.value = 1;
  void loadList();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function openTransfer(): void {
  transferUrl.value = '';
  transferKind.value = FileKind.Image;
  transferVisible.value = true;
}

async function submitTransfer(): Promise<void> {
  // 提交前再校验一次协议，防止通过开发者工具绕过按钮禁用后把非法链接发给后端。
  const url = transferHref.value;
  if (!url || transferring.value) {
    if (transferUrl.value.trim()) notify($t('systemFile.invalidUrl'));
    return;
  }
  transferring.value = true;
  try {
    const result = await FileAPI.transferFileApi(url, transferKind.value);
    notify($t('systemFile.transferred', { name: result.name }));
    transferVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    transferring.value = false;
  }
}

function openUpload(): void {
  uploadFile.value = undefined;
  uploadKind.value = FileKind.Other;
  uploadVisible.value = true;
}

function onFileChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  uploadFile.value = input.files?.[0];
}

async function submitUpload(): Promise<void> {
  const file = uploadFile.value;
  if (!file || !canUpload.value) return;

  uploading.value = true;
  try {
    await FileAPI.uploadFileApi(file, uploadKind.value);
    notify($t('systemFile.uploaded', { name: file.name }));
    uploadVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误，保留对话框让用户重试。
  } finally {
    uploading.value = false;
  }
}

async function openDetail(row: FileSummary): Promise<void> {
  try {
    detail.value = await FileAPI.getFileDetailApi(row.id);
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
    await FileAPI.deleteFilesApi([target.id]);
    notify($t('systemFile.deleted', { name: target.name }));
    await loadList();
  } catch {
    // 删除失败由请求拦截器提示。
  } finally {
    deleteTarget.value = undefined;
  }
}

/** 清理需要「分类 + 过去时间」，因此先把本地时间转成 Unix 秒提交。 */
async function submitCleanup(): Promise<void> {
  const before = Math.floor(new Date(cleanupForm.before).getTime() / 1000);
  if (!Number.isFinite(before) || before <= 0) return;

  cleaning.value = true;
  try {
    const result = await FileAPI.cleanupFilesApi({
      before,
      kind: cleanupForm.kind,
      limit: cleanupForm.limit,
    });
    notify(
      $t('systemFile.cleaned', {
        count: result.deletedMetadata,
        more: result.hasMore ? $t('systemFile.cleanedMore') : '',
      }),
    );
    cleanupVisible.value = false;
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误，保留对话框让用户修正后重试。
  } finally {
    cleaning.value = false;
  }
}

const canCleanup = computed(() => {
  if (cleaning.value) return false;
  if (!cleanupForm.before) return false;
  const before = Math.floor(new Date(cleanupForm.before).getTime() / 1000);
  return Number.isFinite(before) && before > 0 && before < Date.now() / 1000;
});

onMounted(loadList);
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemFile.filterName')
          }}</span>
          <Input v-model="filters.name" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemFile.filterAppId')
          }}</span>
          <Input v-model="filters.appId" class="h-9 w-36" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{ $t('systemFile.kind') }}</span>
          <Select v-model="filters.kind">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{ $t('systemFile.kindAll') }}</SelectItem>
              <SelectItem
                v-for="option in kindOptions"
                :key="option.value"
                :value="option.value"
              >
                {{ $t(option.labelKey) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemFile.drive')
          }}</span>
          <Select v-model="filters.drive">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{ $t('systemFile.driveAll') }}</SelectItem>
              <SelectItem
                v-for="option in driveOptions"
                :key="option.value"
                :value="option.value"
              >
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemFile.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemFile.reset') }}
          </Button>
        </div>
        <div class="ml-auto flex items-center gap-2">
          <AccessControl :codes="['sys:file:cleanup']">
            <Button
              type="button"
              variant="outline"
              @click="
                createEmptyCleanup();
                cleanupVisible = true;
              "
            >
              <QinIcon class="size-4" icon="lucide:eraser" />
              {{ $t('systemFile.cleanup') }}
            </Button>
          </AccessControl>
          <AccessControl :codes="['sys:file:upload']">
            <Button type="button" variant="outline" @click="openTransfer">
              <QinIcon class="size-4" icon="lucide:link" />
              {{ $t('systemFile.transfer') }}
            </Button>
          </AccessControl>
          <AccessControl :codes="['sys:file:upload']">
            <Button type="button" @click="openUpload">
              <QinIcon class="size-4" icon="lucide:upload" />
              {{ $t('systemFile.upload') }}
            </Button>
          </AccessControl>
        </div>
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemFile.empty')"
      :loading="loading"
      min-width="64rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemFile.name') }}</th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemFile.kind') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemFile.size') }}
        </th>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemFile.mimeType') }}</th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemFile.drive') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemFile.status') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemFile.createdAt') }}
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
          <span class="font-medium">{{ row.name }}</span>
          <span class="text-muted-foreground/60 block font-mono text-xs">
            #{{ row.id }}
          </span>
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="kindTone(row.kind)">
            {{ kindLabel(row.kind) }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.sizeText || row.size }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 font-mono text-xs">
          {{ row.mimeType || '—' }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 text-xs">
          {{ row.drive || '—' }}
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge
            :tone="row.status === FileStatus.Enabled ? 'success' : 'muted'"
            dot
          >
            {{
              row.status === FileStatus.Enabled
                ? $t('systemFile.statusEnabled')
                : $t('systemFile.statusOther')
            }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatTimestamp(row.createdAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:file:view']">
              <Button
                :aria-label="$t('systemFile.detail')"
                :title="$t('systemFile.detail')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openDetail(row)"
              >
                <QinIcon class="size-4" icon="lucide:eye" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:file:delete']">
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
          :summary="$t('systemFile.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="uploadVisible">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{{ $t('systemFile.upload') }}</DialogTitle>
        </DialogHeader>

        <div class="space-y-4">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemFile.pickFile')
            }}</span>
            <input
              class="border-border/70 file:bg-muted/60 h-9 w-full cursor-pointer rounded-md border text-sm file:mr-3 file:h-9 file:border-0 file:px-3 file:text-sm"
              type="file"
              @change="onFileChange"
            />
          </label>
          <p v-if="uploadName" class="text-muted-foreground text-xs">
            {{ uploadName }}
          </p>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemFile.kind')
            }}</span>
            <Select v-model="uploadKind">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in kindOptions"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ $t(option.labelKey) }}
                </SelectItem>
              </SelectContent>
            </Select>
            <span class="text-muted-foreground text-xs">
              {{ $t('systemFile.kindHint') }}
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="uploadVisible = false"
          >
            {{ $t('common.cancel') }}
          </Button>
          <Button type="button" :disabled="!canUpload" @click="submitUpload">
            {{ $t('systemFile.uploadSubmit') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="transferVisible">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{{ $t('systemFile.transferTitle') }}</DialogTitle>
        </DialogHeader>

        <div class="space-y-4">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemFile.transferUrl') }}
            </span>
            <Input
              v-model="transferUrl"
              class="h-9 font-mono text-xs"
              :placeholder="$t('systemFile.transferPlaceholder')"
            />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemFile.transferHint') }}
            </span>
            <span v-if="transferUrlInvalid" class="text-destructive text-xs">
              {{ $t('systemFile.invalidUrl') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemFile.kind')
            }}</span>
            <Select v-model="transferKind">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in kindOptions"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ $t(option.labelKey) }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="transferVisible = false"
          >
            {{ $t('common.cancel') }}
          </Button>
          <Button
            type="button"
            :disabled="transferring || !transferHref"
            @click="submitTransfer"
          >
            {{ $t('systemFile.transferSubmit') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="detailVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{{ $t('systemFile.detail') }}</DialogTitle>
        </DialogHeader>

        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.name') }}
            </dt>
            <dd class="break-all">{{ detail?.name || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.size') }}
            </dt>
            <dd>{{ detail?.sizeText || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.mimeType') }}
            </dt>
            <dd class="font-mono text-xs break-all">
              {{ detail?.mimeType || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.extension') }}
            </dt>
            <dd>{{ detail?.extension || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.drive') }}
            </dt>
            <dd>{{ detail?.drive || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.owner') }}
            </dt>
            <dd>{{ detail?.ownerId ?? '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.appId') }}
            </dt>
            <dd class="break-all">{{ detail?.appId || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.createdAt') }}
            </dt>
            <dd>{{ formatTimestamp(detail?.createdAt) }}</dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.checksum') }}
            </dt>
            <dd class="font-mono text-xs break-all">
              {{ detail?.checksum || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('systemFile.url') }}
            </dt>
            <dd class="break-all">
              <a
                v-if="detailHref"
                class="text-primary-text underline-offset-4 hover:underline"
                :href="detailHref"
                rel="noopener noreferrer"
                target="_blank"
              >
                {{ detail?.url }}
              </a>
              <span v-else-if="detail?.url" class="text-destructive">
                {{ detail.url }} · {{ $t('systemFile.invalidUrl') }}
              </span>
              <span v-else>—</span>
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

    <Dialog v-model:open="cleanupVisible">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{{ $t('systemFile.cleanup') }}</DialogTitle>
        </DialogHeader>

        <div class="space-y-4">
          <p class="text-muted-foreground text-xs leading-5">
            {{ $t('systemFile.cleanupHint') }}
          </p>
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemFile.kind')
            }}</span>
            <Select v-model="cleanupForm.kind">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in kindOptions"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ $t(option.labelKey) }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemFile.cleanupBefore')
            }}</span>
            <Input
              v-model="cleanupForm.before"
              class="h-9"
              type="datetime-local"
            />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemFile.cleanupLimit')
            }}</span>
            <Input
              v-model="cleanupForm.limit"
              class="h-9"
              max="500"
              min="1"
              type="number"
            />
          </label>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="cleanupVisible = false"
          >
            {{ $t('common.cancel') }}
          </Button>
          <Button type="button" :disabled="!canCleanup" @click="submitCleanup">
            {{ $t('systemFile.cleanupSubmit') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="deleteVisible = $event">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemFile.deleteTitle', { name: deleteTarget?.name ?? '' })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemFile.deleteConfirm') }}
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

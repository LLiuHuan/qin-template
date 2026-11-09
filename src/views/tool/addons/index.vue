<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import AddonsAPI, {
  AddonConfigStatus,
  AddonConfigTypeOptions,
  AddonGroup,
  AddonInstallStatus,
} from '@/api/core/addons';
import type {
  AddonConfigRecord,
  AddonDetail,
  AddonListParams,
  AddonRecord,
} from '@/api/core/addons';
import { notify, QinIcon } from '@/components/core/base';
import { AccessControl } from '@/components/core/base/access-control';
import {
  DataPanel,
  DataTable,
  PaginationBar,
  StatusBadge,
} from '@/components/core/data-view';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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

defineOptions({ name: 'ToolAddonsPage' });

interface AddonConfigFormState {
  addonName: string;
  defaultValue: string;
  group: string;
  id: number;
  key: string;
  name: string;
  sort: number;
  status: number;
  tip: string;
  type: string;
  value: string;
}

const addonGroups = [
  AddonGroup.Plug,
  AddonGroup.Business,
  AddonGroup.ThirdParty,
  AddonGroup.MiniApp,
];

const loading = ref(false);
const rows = ref<AddonRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const actioning = ref('');
const filters = reactive({
  group: 'all',
  name: '',
  onlyRegistered: false,
  status: 'all',
});

const detailVisible = ref(false);
const detail = ref<AddonDetail>();

const uninstallVisible = ref(false);
const uninstallTarget = ref<AddonRecord>();
const dropData = ref(false);

const configVisible = ref(false);
const configAddon = ref<AddonRecord>();
const configs = ref<AddonConfigRecord[]>([]);
const configLoading = ref(false);
const configSaving = ref(false);
const configFormVisible = ref(false);
const configForm = reactive<AddonConfigFormState>(createEmptyConfigForm());
const configPendingDelete = ref<AddonConfigRecord>();

const canWriteConfigs = computed(() => configAddon.value?.registered === true);

function pad(input: number): string {
  return String(input).padStart(2, '0');
}

function createEmptyConfigForm(): AddonConfigFormState {
  return {
    addonName: '',
    defaultValue: '',
    group: 'basic',
    id: 0,
    key: '',
    name: '',
    sort: 0,
    status: AddonConfigStatus.Enabled,
    tip: '',
    type: 'string',
    value: '',
  };
}

function formatDateTime(value?: null | string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function groupLabel(group: number): string {
  switch (group) {
    case AddonGroup.Business: {
      return $t('toolAddons.groupBusiness');
    }
    case AddonGroup.MiniApp: {
      return $t('toolAddons.groupMiniApp');
    }
    case AddonGroup.Plug: {
      return $t('toolAddons.groupPlug');
    }
    case AddonGroup.ThirdParty: {
      return $t('toolAddons.groupThirdParty');
    }
    default: {
      return '—';
    }
  }
}

function installStatusLabel(status: number): string {
  switch (status) {
    case AddonInstallStatus.Installed: {
      return $t('toolAddons.statusInstalled');
    }
    case AddonInstallStatus.Uninstalled: {
      return $t('toolAddons.statusUninstalled');
    }
    default: {
      return $t('toolAddons.statusNotInstalled');
    }
  }
}

function installStatusTone(
  status: number,
): 'danger' | 'muted' | 'success' | 'warning' {
  switch (status) {
    case AddonInstallStatus.Installed: {
      return 'success';
    }
    case AddonInstallStatus.Uninstalled: {
      return 'warning';
    }
    default: {
      return 'muted';
    }
  }
}

function configTypeLabel(type: string): string {
  switch (type) {
    case 'bool': {
      return $t('toolAddons.typeBool');
    }
    case 'date': {
      return $t('toolAddons.typeDate');
    }
    case 'datetime': {
      return $t('toolAddons.typeDatetime');
    }
    case 'float': {
      return $t('toolAddons.typeFloat');
    }
    case 'int': {
      return $t('toolAddons.typeInt');
    }
    case 'uint': {
      return $t('toolAddons.typeUint');
    }
    default: {
      return $t('toolAddons.typeString');
    }
  }
}

function buildFilterParams(): AddonListParams {
  return {
    group: filters.group === 'all' ? undefined : Number(filters.group),
    name: filters.name.trim(),
    onlyRegistered: filters.onlyRegistered || undefined,
    status: filters.status === 'all' ? undefined : Number(filters.status),
  };
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const result = await AddonsAPI.getListApi({
      ...buildFilterParams(),
      page: page.value,
      pageSize: pageSize.value,
    });
    rows.value = result.list;
    totalCount.value = result.totalCount;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
    // The interceptor already reports errors; keep the last successful result.
  } finally {
    loading.value = false;
  }
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  filters.group = 'all';
  filters.name = '';
  filters.onlyRegistered = false;
  filters.status = 'all';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

async function installAddon(row: AddonRecord): Promise<void> {
  if (!row.registered) return;
  actioning.value = row.name;
  try {
    await AddonsAPI.installApi(row.name);
    notify($t('toolAddons.installed', { name: row.name }));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  } finally {
    actioning.value = '';
  }
}

async function upgradeAddon(row: AddonRecord): Promise<void> {
  if (!row.registered) return;
  actioning.value = row.name;
  try {
    await AddonsAPI.upgradeApi(row.name);
    notify($t('toolAddons.upgraded', { name: row.name }));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  } finally {
    actioning.value = '';
  }
}

function openUninstall(row: AddonRecord): void {
  if (!row.registered) return;
  uninstallTarget.value = row;
  dropData.value = false;
  uninstallVisible.value = true;
}

async function confirmUninstall(): Promise<void> {
  // 关闭弹窗会清空目标与勾选状态，先把它们取到局部变量再关闭。
  // Closing the dialog clears the target and checkbox, so capture them before closing.
  const target = uninstallTarget.value;
  const shouldDropData = dropData.value;
  uninstallVisible.value = false;
  uninstallTarget.value = undefined;
  dropData.value = false;
  if (!target) return;
  actioning.value = target.name;
  try {
    await AddonsAPI.uninstallApi(target.name, shouldDropData);
    notify($t('toolAddons.uninstalled', { name: target.name }));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  } finally {
    actioning.value = '';
  }
}

async function openDetail(row: AddonRecord): Promise<void> {
  try {
    detail.value = await AddonsAPI.getDetailApi(row.name);
    detailVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭。
    // Keep the dialog closed when the detail request fails.
  }
}

async function loadConfigs(): Promise<void> {
  const addon = configAddon.value;
  if (!addon) return;
  configLoading.value = true;
  try {
    configs.value = await AddonsAPI.getConfigListApi(addon.name);
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  } finally {
    configLoading.value = false;
  }
}

async function openConfig(row: AddonRecord): Promise<void> {
  configAddon.value = row;
  // 先清空上一个插件的配置，避免切换插件时短暂显示旧列表。
  // Clear the previous addon configuration so switching addons never shows a stale list.
  configs.value = [];
  configFormVisible.value = false;
  configPendingDelete.value = undefined;
  Object.assign(configForm, createEmptyConfigForm());
  configVisible.value = true;
  await loadConfigs();
}

function openConfigCreate(): void {
  if (!canWriteConfigs.value) return;
  configPendingDelete.value = undefined;
  Object.assign(configForm, createEmptyConfigForm());
  configFormVisible.value = true;
}

function openConfigEdit(record: AddonConfigRecord): void {
  if (!canWriteConfigs.value) return;
  configPendingDelete.value = undefined;
  Object.assign(configForm, {
    addonName: record.addonName,
    defaultValue: record.defaultValue ?? '',
    group: record.group || 'basic',
    id: record.id,
    key: record.key,
    name: record.name ?? '',
    sort: record.sort ?? 0,
    status: record.status,
    tip: record.tip ?? '',
    type: record.type,
    value: record.value ?? '',
  } satisfies AddonConfigFormState);
  configFormVisible.value = true;
}

async function submitConfig(): Promise<void> {
  const addon = configAddon.value;
  if (!addon || !canWriteConfigs.value) return;
  if (!configForm.key.trim()) {
    notify($t('toolAddons.configKeyRequired'));
    return;
  }
  configSaving.value = true;
  try {
    await AddonsAPI.saveConfigApi({
      addonName: addon.name,
      defaultValue: configForm.defaultValue,
      group: configForm.group.trim() || 'basic',
      key: configForm.key.trim(),
      name: configForm.name.trim(),
      sort: Number(configForm.sort) || 0,
      status: configForm.status,
      tip: configForm.tip.trim(),
      type: configForm.type,
      value: configForm.value,
      ...(configForm.id > 0 ? { id: configForm.id } : {}),
    });
    notify($t('toolAddons.configSaved'));
    configFormVisible.value = false;
    await loadConfigs();
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
  } finally {
    configSaving.value = false;
  }
}

function requestConfigDelete(record: AddonConfigRecord): void {
  if (!canWriteConfigs.value) return;
  configPendingDelete.value = record;
}

async function confirmConfigDelete(): Promise<void> {
  const target = configPendingDelete.value;
  configPendingDelete.value = undefined;
  if (!target) return;
  try {
    await AddonsAPI.deleteConfigApi(target.id);
    notify($t('toolAddons.configDeleted'));
    await loadConfigs();
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
    // The interceptor already reports errors.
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
            {{ $t('toolAddons.name') }}
          </span>
          <Input v-model="filters.name" class="h-9 w-44" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('toolAddons.status') }}
          </span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {{ $t('toolAddons.statusAll') }}
              </SelectItem>
              <SelectItem :value="String(AddonInstallStatus.Installed)">
                {{ $t('toolAddons.statusInstalled') }}
              </SelectItem>
              <SelectItem :value="String(AddonInstallStatus.NotInstalled)">
                {{ $t('toolAddons.statusNotInstalled') }}
              </SelectItem>
              <SelectItem :value="String(AddonInstallStatus.Uninstalled)">
                {{ $t('toolAddons.statusUninstalled') }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('toolAddons.group') }}
          </span>
          <Select v-model="filters.group">
            <SelectTrigger class="h-9 w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {{ $t('toolAddons.groupAll') }}
              </SelectItem>
              <SelectItem
                v-for="group in addonGroups"
                :key="group"
                :value="String(group)"
              >
                {{ groupLabel(group) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>

        <div class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('toolAddons.onlyRegistered') }}
          </span>
          <div class="flex h-9 items-center gap-2">
            <Checkbox
              :aria-label="$t('toolAddons.onlyRegistered')"
              :model-value="filters.onlyRegistered"
              @update:model-value="
                (value) => (filters.onlyRegistered = value === true)
              "
            />
            <span class="text-muted-foreground text-xs">
              {{ $t('toolAddons.onlyRegisteredHint') }}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('toolAddons.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('toolAddons.reset') }}
          </Button>
        </div>
      </form>

      <p class="text-muted-foreground px-4 pb-3 text-xs leading-5">
        {{ $t('toolAddons.listHint') }}
      </p>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('toolAddons.empty')"
      :loading="loading"
      min-width="84rem"
    >
      <template #header>
        <th class="w-48 px-4 py-2.5 font-medium">
          {{ $t('toolAddons.name') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('toolAddons.version') }}
        </th>
        <th class="w-28 px-4 py-2.5 font-medium">
          {{ $t('toolAddons.installedVersion') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('toolAddons.status') }}
        </th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('toolAddons.registered') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('toolAddons.upgradable') }}
        </th>
        <th class="w-36 px-4 py-2.5 font-medium">
          {{ $t('toolAddons.installedAt') }}
        </th>
        <th class="w-72 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="row in rows"
        :key="row.name"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-2.5">
          <div class="flex flex-col gap-0.5">
            <code
              class="bg-muted/60 text-foreground/80 w-fit rounded px-1.5 py-0.5 font-mono text-xs break-all"
            >
              {{ row.name }}
            </code>
            <span class="font-medium">{{ row.label || '—' }}</span>
            <span class="text-muted-foreground text-[11px] leading-4">
              {{ groupLabel(row.group) }}
            </span>
          </div>
        </td>
        <td class="px-4 py-2.5">
          <code class="font-mono text-xs">{{ row.version || '—' }}</code>
        </td>
        <td class="px-4 py-2.5">
          <code class="font-mono text-xs">
            {{ row.installedVersion || '—' }}
          </code>
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="installStatusTone(row.status)" dot>
            {{ installStatusLabel(row.status) }}
          </StatusBadge>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex flex-col items-start gap-1">
            <StatusBadge :tone="row.registered ? 'success' : 'warning'" dot>
              {{
                row.registered
                  ? $t('toolAddons.registered')
                  : $t('toolAddons.unregistered')
              }}
            </StatusBadge>
            <span
              v-if="!row.registered"
              class="text-muted-foreground text-[11px] leading-4"
            >
              {{ $t('toolAddons.unregisteredShort') }}
            </span>
          </div>
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge v-if="row.upgradable" tone="info" dot>
            {{ $t('toolAddons.upgradableYes') }}
          </StatusBadge>
          <StatusBadge
            v-else-if="row.status === AddonInstallStatus.Installed"
            tone="muted"
          >
            {{ $t('toolAddons.upgradableNo') }}
          </StatusBadge>
          <span v-else class="text-muted-foreground">—</span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatDateTime(row.installedAt) }}
        </td>
        <td class="px-4 py-2.5">
          <div class="flex flex-wrap items-center justify-end gap-1">
            <AccessControl
              v-if="row.status !== AddonInstallStatus.Installed"
              :codes="['sys:addons:install']"
            >
              <span
                :title="row.registered ? '' : $t('toolAddons.unregisteredHint')"
              >
                <Button
                  :disabled="!row.registered || actioning === row.name"
                  size="sm"
                  type="button"
                  variant="outline"
                  @click="installAddon(row)"
                >
                  <QinIcon class="size-3.5" icon="lucide:download" />
                  {{ $t('toolAddons.install') }}
                </Button>
              </span>
            </AccessControl>
            <AccessControl
              v-if="row.upgradable"
              :codes="['sys:addons:upgrade']"
            >
              <span
                :title="row.registered ? '' : $t('toolAddons.unregisteredHint')"
              >
                <Button
                  :disabled="!row.registered || actioning === row.name"
                  size="sm"
                  type="button"
                  variant="outline"
                  @click="upgradeAddon(row)"
                >
                  <QinIcon class="size-3.5" icon="lucide:arrow-up-circle" />
                  {{ $t('toolAddons.upgrade') }}
                </Button>
              </span>
            </AccessControl>
            <AccessControl
              v-if="row.status === AddonInstallStatus.Installed"
              :codes="['sys:addons:uninstall']"
            >
              <span
                :title="row.registered ? '' : $t('toolAddons.unregisteredHint')"
              >
                <Button
                  :disabled="!row.registered || actioning === row.name"
                  size="sm"
                  type="button"
                  variant="outline"
                  @click="openUninstall(row)"
                >
                  <QinIcon class="size-3.5" icon="lucide:package-minus" />
                  {{ $t('toolAddons.uninstall') }}
                </Button>
              </span>
            </AccessControl>
            <AccessControl :codes="['sys:addons:config:list']">
              <Button
                size="sm"
                type="button"
                variant="ghost"
                @click="openConfig(row)"
              >
                <QinIcon class="size-3.5" icon="lucide:settings-2" />
                {{ $t('toolAddons.config') }}
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:addons:view']">
              <Button
                :aria-label="$t('toolAddons.detail')"
                size="icon-sm"
                :title="$t('toolAddons.detail')"
                type="button"
                variant="ghost"
                @click="openDetail(row)"
              >
                <QinIcon class="size-4" icon="lucide:eye" />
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
          :summary="$t('toolAddons.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="uninstallVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {{
              $t('toolAddons.uninstallTitle', {
                name: uninstallTarget?.name ?? '',
              })
            }}
          </DialogTitle>
          <DialogDescription>
            {{ $t('toolAddons.uninstallHint') }}
          </DialogDescription>
        </DialogHeader>

        <div class="flex items-start gap-3">
          <Checkbox
            :aria-label="$t('toolAddons.dropData')"
            :model-value="dropData"
            @update:model-value="(value) => (dropData = value === true)"
          />
          <div class="space-y-1">
            <p class="text-sm font-medium">{{ $t('toolAddons.dropData') }}</p>
            <p class="text-muted-foreground text-xs leading-5">
              {{ $t('toolAddons.dropDataHint') }}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="uninstallVisible = false"
          >
            {{ $t('common.cancel') }}
          </Button>
          <Button
            :disabled="actioning === uninstallTarget?.name"
            type="button"
            variant="destructive"
            @click="confirmUninstall"
          >
            {{ $t('toolAddons.uninstall') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog v-model:open="detailVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{{ $t('toolAddons.detailTitle') }}</DialogTitle>
          <DialogDescription>
            {{ detail?.name ?? '' }}
          </DialogDescription>
        </DialogHeader>

        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.name') }}
            </dt>
            <dd class="font-mono text-xs break-all">{{ detail?.name }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.label') }}
            </dt>
            <dd>{{ detail?.label || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.version') }}
            </dt>
            <dd class="font-mono text-xs">{{ detail?.version || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.installedVersion') }}
            </dt>
            <dd class="font-mono text-xs">
              {{ detail?.installedVersion || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.group') }}
            </dt>
            <dd>{{ detail ? groupLabel(detail.group) : '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.status') }}
            </dt>
            <dd>
              <StatusBadge
                v-if="detail"
                :tone="installStatusTone(detail.status)"
                dot
              >
                {{ installStatusLabel(detail.status) }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.registered') }}
            </dt>
            <dd>
              <StatusBadge
                v-if="detail"
                :tone="detail.registered ? 'success' : 'warning'"
                dot
              >
                {{
                  detail.registered
                    ? $t('toolAddons.registered')
                    : $t('toolAddons.unregistered')
                }}
              </StatusBadge>
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.author') }}
            </dt>
            <dd>{{ detail?.author || '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.rootPath') }}
            </dt>
            <dd class="font-mono text-xs break-all">
              {{ detail?.rootPath || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.installedAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatDateTime(detail?.installedAt) }}
            </dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.configCount') }}
            </dt>
            <dd class="tabular-nums">{{ detail?.configCount ?? '—' }}</dd>
          </div>
          <div class="flex flex-col gap-1">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.updatedAt') }}
            </dt>
            <dd class="tabular-nums">
              {{ formatDateTime(detail?.updatedAt) }}
            </dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.brief') }}
            </dt>
            <dd class="text-muted-foreground whitespace-pre-wrap">
              {{ detail?.brief || '—' }}
            </dd>
          </div>
          <div class="flex flex-col gap-1 sm:col-span-2">
            <dt class="text-muted-foreground text-xs">
              {{ $t('toolAddons.description') }}
            </dt>
            <dd class="text-muted-foreground whitespace-pre-wrap">
              {{ detail?.description || '—' }}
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

    <Dialog v-model:open="configVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {{ $t('toolAddons.configTitle') }}
            —
            {{ configAddon?.label || configAddon?.name || '' }}
          </DialogTitle>
          <DialogDescription>
            {{ $t('toolAddons.configHint') }}
          </DialogDescription>
        </DialogHeader>

        <div
          v-if="!canWriteConfigs"
          class="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-5 text-amber-700 dark:text-amber-400"
        >
          {{ $t('toolAddons.configReadonly') }}
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-muted-foreground text-xs">
            {{ $t('toolAddons.configCountValue', { count: configs.length }) }}
          </span>
          <AccessControl :codes="['sys:addons:config:edit']">
            <span
              :title="canWriteConfigs ? '' : $t('toolAddons.unregisteredHint')"
            >
              <Button
                :disabled="!canWriteConfigs"
                size="sm"
                type="button"
                @click="openConfigCreate"
              >
                <QinIcon class="size-4" icon="lucide:plus" />
                {{ $t('toolAddons.configAdd') }}
              </Button>
            </span>
          </AccessControl>
        </div>

        <DataTable
          :empty="configs.length === 0"
          :empty-text="$t('toolAddons.configEmpty')"
          :loading="configLoading"
          min-width="52rem"
        >
          <template #header>
            <th class="w-40 px-4 py-2.5 font-medium">
              {{ $t('toolAddons.configKey') }}
            </th>
            <th class="w-32 px-4 py-2.5 font-medium">
              {{ $t('toolAddons.configName') }}
            </th>
            <th class="w-24 px-4 py-2.5 font-medium">
              {{ $t('toolAddons.configType') }}
            </th>
            <th class="px-4 py-2.5 font-medium">
              {{ $t('toolAddons.configValue') }}
            </th>
            <th class="w-24 px-4 py-2.5 font-medium">
              {{ $t('toolAddons.configSort') }}
            </th>
            <th class="w-24 px-4 py-2.5 font-medium">
              {{ $t('toolAddons.configStatus') }}
            </th>
            <th class="w-24 px-4 py-2.5 text-right font-medium">
              {{ $t('common.actions') }}
            </th>
          </template>

          <tr
            v-for="config in configs"
            :key="config.id"
            class="border-border/60 hover:bg-muted/30 border-t transition-colors"
          >
            <td class="px-4 py-2.5">
              <code
                class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs break-all"
              >
                {{ config.key }}
              </code>
            </td>
            <td class="px-4 py-2.5">{{ config.name || '—' }}</td>
            <td class="px-4 py-2.5 text-xs">
              {{ configTypeLabel(config.type) }}
            </td>
            <td class="text-muted-foreground px-4 py-2.5">
              <span
                class="block max-w-64 truncate font-mono text-xs"
                :title="config.value || config.defaultValue || ''"
              >
                {{ config.value || config.defaultValue || '—' }}
              </span>
            </td>
            <td class="px-4 py-2.5 tabular-nums">{{ config.sort ?? 0 }}</td>
            <td class="px-4 py-2.5">
              <StatusBadge
                :tone="
                  config.status === AddonConfigStatus.Enabled
                    ? 'success'
                    : 'muted'
                "
                dot
              >
                {{
                  config.status === AddonConfigStatus.Enabled
                    ? $t('toolAddons.configStatusEnabled')
                    : $t('toolAddons.configStatusDisabled')
                }}
              </StatusBadge>
            </td>
            <td class="px-4 py-2.5">
              <div class="flex items-center justify-end gap-0.5">
                <AccessControl :codes="['sys:addons:config:edit']">
                  <span
                    :title="
                      canWriteConfigs ? '' : $t('toolAddons.unregisteredHint')
                    "
                  >
                    <Button
                      :aria-label="$t('common.edit')"
                      :disabled="!canWriteConfigs"
                      size="icon-sm"
                      :title="
                        canWriteConfigs
                          ? $t('common.edit')
                          : $t('toolAddons.unregisteredHint')
                      "
                      type="button"
                      variant="ghost"
                      @click="openConfigEdit(config)"
                    >
                      <QinIcon class="size-4" icon="lucide:pencil" />
                    </Button>
                  </span>
                </AccessControl>
                <AccessControl :codes="['sys:addons:config:delete']">
                  <Button
                    :aria-label="$t('common.delete')"
                    class="text-muted-foreground hover:text-destructive"
                    :disabled="!canWriteConfigs"
                    size="icon-sm"
                    :title="
                      canWriteConfigs
                        ? $t('common.delete')
                        : $t('toolAddons.unregisteredHint')
                    "
                    type="button"
                    variant="ghost"
                    @click="requestConfigDelete(config)"
                  >
                    <QinIcon class="size-4" icon="lucide:trash-2" />
                  </Button>
                </AccessControl>
              </div>
            </td>
          </tr>
        </DataTable>

        <div
          v-if="configFormVisible"
          class="border-border/70 bg-muted/20 rounded-xl border p-4"
        >
          <p class="mb-3 text-sm font-medium">
            {{
              configForm.id > 0
                ? $t('toolAddons.configEdit')
                : $t('toolAddons.configAdd')
            }}
          </p>

          <form
            class="grid grid-cols-1 gap-3 sm:grid-cols-2"
            @submit.prevent="submitConfig"
          >
            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolAddons.configKey') }}
              </span>
              <Input
                v-model="configForm.key"
                class="h-9 font-mono text-xs"
                maxlength="128"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolAddons.configName') }}
              </span>
              <Input v-model="configForm.name" class="h-9" maxlength="128" />
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolAddons.configGroup') }}
              </span>
              <Input v-model="configForm.group" class="h-9" maxlength="64" />
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolAddons.configType') }}
              </span>
              <Select v-model="configForm.type">
                <SelectTrigger class="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="option in AddonConfigTypeOptions"
                    :key="option"
                    :value="option"
                  >
                    {{ configTypeLabel(option) }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolAddons.configValue') }}
              </span>
              <Input v-model="configForm.value" class="h-9 font-mono text-xs" />
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolAddons.configDefaultValue') }}
              </span>
              <Input
                v-model="configForm.defaultValue"
                class="h-9 font-mono text-xs"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">
                {{ $t('toolAddons.configSort') }}
              </span>
              <Input
                v-model.number="configForm.sort"
                class="h-9"
                type="number"
              />
            </label>

            <label class="flex items-center gap-3 text-sm">
              <Switch
                :model-value="configForm.status === AddonConfigStatus.Enabled"
                @update:model-value="
                  (value) =>
                    (configForm.status = value
                      ? AddonConfigStatus.Enabled
                      : AddonConfigStatus.Disabled)
                "
              />
              <span class="text-muted-foreground">
                {{ $t('toolAddons.configStatusEnabled') }}
              </span>
            </label>

            <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
              <span class="text-muted-foreground">
                {{ $t('toolAddons.configTip') }}
              </span>
              <textarea
                v-model="configForm.tip"
                class="border-input bg-background placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 min-h-20 w-full rounded-md border px-3 py-2 text-sm shadow-xs transition-[color,border-color] outline-none focus-visible:ring-[3px]"
                maxlength="255"
                :placeholder="$t('toolAddons.configTipPlaceholder')"
              ></textarea>
            </label>

            <div class="flex items-center justify-end gap-2 sm:col-span-2">
              <Button
                type="button"
                variant="outline"
                @click="configFormVisible = false"
              >
                {{ $t('common.cancel') }}
              </Button>
              <Button type="submit" :disabled="configSaving">
                {{ $t('common.confirm') }}
              </Button>
            </div>
          </form>
        </div>

        <div
          v-if="configPendingDelete"
          class="border-destructive/40 bg-destructive/5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
        >
          <span class="text-destructive text-xs leading-5">
            {{
              $t('toolAddons.configDeleteConfirm', {
                key: configPendingDelete.key,
              })
            }}
          </span>
          <div class="flex items-center gap-2">
            <Button
              size="sm"
              type="button"
              variant="outline"
              @click="configPendingDelete = undefined"
            >
              {{ $t('common.cancel') }}
            </Button>
            <Button
              size="sm"
              type="button"
              variant="destructive"
              @click="confirmConfigDelete"
            >
              {{ $t('common.delete') }}
            </Button>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="configVisible = false"
          >
            {{ $t('common.close') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

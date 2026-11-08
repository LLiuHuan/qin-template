<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import DictAPI, { DictStatus } from '@/api/core/dict';
import type {
  DictItemRecord,
  DictTypeEditPayload,
  DictTypeNode,
} from '@/api/core/dict';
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
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';

defineOptions({ name: 'SystemDictPage' });

interface FlatTypeRow {
  depth: number;
  hasChildren: boolean;
  node: DictTypeNode;
}

interface TypeFormState {
  code: string;
  id: number;
  name: string;
  pid: string;
  remark: string;
  status: number;
}

interface ItemFormState {
  css: string;
  id: number;
  isDefault: number;
  label: string;
  remark: string;
  sort: number;
  status: number;
  tag: string;
  value: string;
}

const typeLoading = ref(false);
const itemLoading = ref(false);
const submitting = ref(false);
const types = ref<DictTypeNode[]>([]);
const expanded = reactive<Record<number, boolean>>({});
const selectedType = ref<DictTypeNode>();
const items = ref<DictItemRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const itemFilters = reactive({ label: '', status: '0', value: '' });

const typeDialogVisible = ref(false);
const itemDialogVisible = ref(false);
const typeForm = reactive<TypeFormState>(createEmptyTypeForm());
const itemForm = reactive<ItemFormState>(createEmptyItemForm());

const deleteVisible = ref(false);
const deleteTarget = ref<{
  id: number;
  kind: 'item' | 'type';
  label: string;
}>();

const isEditingType = computed(() => typeForm.id > 0);
const isEditingItem = computed(() => itemForm.id > 0);

/** 后端返回带 children 的树，这里压平成可渲染的行并遵守展开状态。 */
const flatTypes = computed<FlatTypeRow[]>(() => {
  const result: FlatTypeRow[] = [];
  const walk = (nodes: DictTypeNode[], depth: number): void => {
    for (const node of nodes) {
      const children = node.children ?? [];
      result.push({ depth, hasChildren: children.length > 0, node });
      if (children.length > 0 && expanded[node.id]) walk(children, depth + 1);
    }
  };
  walk(types.value, 0);
  return result;
});

/**
 * 上级类型候选排除自身与内置类型：内置字典 ID 为负数且由代码注册，
 * 不能作为数据库字典的父级，否则会写入一个运行时无法解释的层级。
 */
const parentOptions = computed(() => {
  const result: { depth: number; label: string; value: string }[] = [];
  const walk = (nodes: DictTypeNode[], depth: number): void => {
    for (const node of nodes) {
      if (!node.builtin && node.id !== typeForm.id) {
        result.push({ depth, label: node.name, value: String(node.id) });
      }
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(types.value, 0);
  return result;
});

function createEmptyTypeForm(): TypeFormState {
  return {
    code: '',
    id: 0,
    name: '',
    pid: '0',
    remark: '',
    status: DictStatus.Enabled,
  };
}

function createEmptyItemForm(): ItemFormState {
  return {
    css: '',
    id: 0,
    isDefault: 0,
    label: '',
    remark: '',
    sort: 0,
    status: DictStatus.Enabled,
    tag: '',
    value: '',
  };
}

function expandAll(nodes: DictTypeNode[]): void {
  for (const node of nodes) {
    expanded[node.id] = true;
    if (node.children?.length) expandAll(node.children);
  }
}

function toggleType(node: DictTypeNode): void {
  expanded[node.id] = !expanded[node.id];
}

async function loadTypes(): Promise<void> {
  typeLoading.value = true;
  try {
    types.value = await DictAPI.getDictTreeApi();
    expandAll(types.value);
    // 首次加载或当前选中项被删除后，自动落到第一个可用类型，避免右侧空转。
    if (!selectedType.value && types.value.length > 0) {
      const first = types.value[0];
      await selectType(first);
    }
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    typeLoading.value = false;
  }
}

async function selectType(node: DictTypeNode): Promise<void> {
  if (node.builtin) {
    // 内置字典没有数据库类型 ID，字典项接口按 typeId 过滤，无法安全查询。
    selectedType.value = node;
    items.value = [];
    totalCount.value = 0;
    return;
  }
  selectedType.value = node;
  page.value = 1;
  itemFilters.label = '';
  itemFilters.status = '0';
  itemFilters.value = '';
  await loadItems();
}

async function loadItems(): Promise<void> {
  const target = selectedType.value;
  if (!target || target.builtin) return;
  itemLoading.value = true;
  try {
    const status = Number(itemFilters.status);
    const result = await DictAPI.getDictItemListApi({
      label: itemFilters.label,
      page: page.value,
      pageSize: pageSize.value,
      type: target.code,
      typeId: target.id,
      value: itemFilters.value,
      ...(status === 0 ? {} : { status }),
    });
    items.value = result.list;
    totalCount.value = result.totalCount;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    itemLoading.value = false;
  }
}

function search(): void {
  page.value = 1;
  void loadItems();
}

function resetFilters(): void {
  itemFilters.label = '';
  itemFilters.status = '0';
  itemFilters.value = '';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadItems();
}

function openCreateType(parent?: DictTypeNode): void {
  Object.assign(typeForm, createEmptyTypeForm());
  typeForm.pid = parent ? String(parent.id) : '0';
  typeDialogVisible.value = true;
}

function openEditType(node: DictTypeNode): void {
  if (node.builtin) return;
  Object.assign(typeForm, {
    code: node.code,
    id: node.id,
    name: node.name,
    pid: String(node.pid ?? 0),
    remark: node.remark ?? '',
    status: node.status,
  } satisfies TypeFormState);
  typeDialogVisible.value = true;
}

async function submitType(): Promise<void> {
  submitting.value = true;
  try {
    const payload: DictTypeEditPayload = {
      code: typeForm.code.trim(),
      name: typeForm.name.trim(),
      pid: Number(typeForm.pid) || 0,
      remark: typeForm.remark.trim(),
      status: typeForm.status,
      ...(typeForm.id > 0 ? { id: typeForm.id } : {}),
    };
    await DictAPI.editDictTypeApi(payload);
    notify($t('systemDict.typeSaved'));
    typeDialogVisible.value = false;
    await loadTypes();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    submitting.value = false;
  }
}

function openCreateItem(): void {
  if (!selectedType.value || selectedType.value.builtin) return;
  Object.assign(itemForm, createEmptyItemForm());
  itemDialogVisible.value = true;
}

function openEditItem(row: DictItemRecord): void {
  Object.assign(itemForm, {
    css: row.css ?? '',
    id: row.id,
    isDefault: row.isDefault,
    label: row.label,
    remark: row.remark ?? '',
    sort: row.sort ?? 0,
    status: row.status,
    tag: row.tag ?? '',
    value: row.value,
  } satisfies ItemFormState);
  itemDialogVisible.value = true;
}

async function submitItem(): Promise<void> {
  const target = selectedType.value;
  if (!target) return;
  submitting.value = true;
  try {
    await DictAPI.editDictItemApi({
      css: itemForm.css.trim(),
      isDefault: itemForm.isDefault,
      label: itemForm.label.trim(),
      remark: itemForm.remark.trim(),
      sort: Number(itemForm.sort) || 0,
      status: itemForm.status,
      tag: itemForm.tag,
      typeId: target.id,
      value: itemForm.value.trim(),
      ...(itemForm.id > 0 ? { id: itemForm.id } : {}),
    });
    notify($t('systemDict.itemSaved'));
    itemDialogVisible.value = false;
    await loadItems();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    submitting.value = false;
  }
}

function requestDeleteType(node: DictTypeNode): void {
  if (node.builtin) return;
  deleteTarget.value = { id: node.id, kind: 'type', label: node.name };
  deleteVisible.value = true;
}

function requestDeleteItem(row: DictItemRecord): void {
  deleteTarget.value = { id: row.id, kind: 'item', label: row.label };
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  deleteVisible.value = false;
  deleteTarget.value = undefined;
  if (!target) return;
  try {
    if (target.kind === 'type') {
      await DictAPI.deleteDictTypeApi(target.id);
      if (selectedType.value?.id === target.id) selectedType.value = undefined;
      await loadTypes();
    } else {
      await DictAPI.deleteDictItemApi(target.id);
      await loadItems();
    }
    notify($t('systemDict.deleted'));
  } catch {
    // 请求拦截器已经统一提示错误。
  }
}

onMounted(loadTypes);
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-[19rem_1fr]">
    <DataPanel :padded="false" class="self-start">
      <div class="flex items-center justify-between px-4 pt-4">
        <h2 class="text-sm font-medium">{{ $t('systemDict.types') }}</h2>
        <AccessControl :codes="['sys:dict:edit']">
          <Button
            size="icon-sm"
            type="button"
            variant="ghost"
            @click="openCreateType()"
          >
            <QinIcon class="size-4" icon="lucide:plus" />
          </Button>
        </AccessControl>
      </div>

      <div v-if="typeLoading" class="text-muted-foreground p-4 text-sm">
        {{ $t('common.loading') }}
      </div>
      <p
        v-else-if="flatTypes.length === 0"
        class="text-muted-foreground p-4 text-sm"
      >
        {{ $t('systemDict.emptyTypes') }}
      </p>
      <ul v-else class="max-h-[calc(100vh-16rem)] overflow-y-auto p-2">
        <li
          v-for="row in flatTypes"
          :key="row.node.id"
          class="group flex items-center gap-1 rounded-md pr-1"
          :class="
            selectedType?.id === row.node.id
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:bg-muted/60'
          "
          :style="{ paddingLeft: `${row.depth * 14 + 4}px` }"
        >
          <button
            v-if="row.hasChildren"
            class="hover:text-foreground cursor-pointer p-1"
            type="button"
            @click="toggleType(row.node)"
          >
            <QinIcon
              class="size-3.5"
              :icon="
                expanded[row.node.id]
                  ? 'lucide:chevron-down'
                  : 'lucide:chevron-right'
              "
            />
          </button>
          <span v-else class="inline-block size-5" />

          <button
            class="min-w-0 flex-1 cursor-pointer truncate py-1.5 text-left text-sm"
            type="button"
            @click="selectType(row.node)"
          >
            {{ row.node.name }}
            <code class="text-muted-foreground/70 ml-1 font-mono text-xs">
              {{ row.node.code }}
            </code>
          </button>

          <StatusBadge v-if="row.node.builtin" tone="info">
            {{ $t('systemDict.builtin') }}
          </StatusBadge>
          <StatusBadge v-else-if="row.node.status !== 1" tone="muted">
            {{ $t('systemDict.statusDisabled') }}
          </StatusBadge>

          <span
            v-if="!row.node.builtin"
            class="hidden items-center gap-0.5 group-hover:flex"
          >
            <AccessControl :codes="['sys:dict:edit']">
              <Button
                :aria-label="$t('systemDict.addChildType')"
                size="icon-sm"
                :title="$t('systemDict.addChildType')"
                type="button"
                variant="ghost"
                @click="openCreateType(row.node)"
              >
                <QinIcon class="size-3.5" icon="lucide:corner-down-right" />
              </Button>
              <Button
                :aria-label="$t('common.edit')"
                size="icon-sm"
                :title="$t('common.edit')"
                type="button"
                variant="ghost"
                @click="openEditType(row.node)"
              >
                <QinIcon class="size-3.5" icon="lucide:pencil" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:dict:delete']">
              <Button
                :aria-label="$t('common.delete')"
                class="hover:text-destructive"
                size="icon-sm"
                :title="$t('common.delete')"
                type="button"
                variant="ghost"
                @click="requestDeleteType(row.node)"
              >
                <QinIcon class="size-3.5" icon="lucide:trash-2" />
              </Button>
            </AccessControl>
          </span>
        </li>
      </ul>
    </DataPanel>

    <div class="space-y-4">
      <DataPanel>
        <form class="flex flex-wrap items-end gap-3" @submit.prevent="search">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDict.label') }}
            </span>
            <Input v-model="itemFilters.label" class="h-9 w-40" />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDict.value') }}
            </span>
            <Input v-model="itemFilters.value" class="h-9 w-40" />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDict.status') }}
            </span>
            <Select v-model="itemFilters.status">
              <SelectTrigger class="h-9 w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">
                  {{ $t('systemDict.statusAll') }}
                </SelectItem>
                <SelectItem value="1">
                  {{ $t('systemDict.statusEnabled') }}
                </SelectItem>
                <SelectItem value="2">
                  {{ $t('systemDict.statusDisabled') }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>
          <div class="flex items-center gap-2">
            <Button type="submit" :disabled="itemLoading">
              <QinIcon class="size-4" icon="lucide:search" />
              {{ $t('systemDict.search') }}
            </Button>
            <Button type="button" variant="outline" @click="resetFilters">
              {{ $t('systemDict.reset') }}
            </Button>
          </div>
          <AccessControl :codes="['sys:dict-item:edit']" class="ml-auto">
            <Button
              type="button"
              :disabled="!selectedType || selectedType.builtin"
              @click="openCreateItem"
            >
              <QinIcon class="size-4" icon="lucide:plus" />
              {{ $t('systemDict.createItem') }}
            </Button>
          </AccessControl>
        </form>

        <p
          v-if="selectedType?.builtin"
          class="text-muted-foreground mt-3 text-xs"
        >
          {{ $t('systemDict.builtinHint') }}
        </p>
      </DataPanel>

      <DataTable
        :empty="items.length === 0"
        :empty-text="
          selectedType ? $t('systemDict.emptyItems') : $t('systemDict.pickType')
        "
        :loading="itemLoading"
        min-width="56rem"
      >
        <template #header>
          <th class="px-4 py-2.5 font-medium">
            {{ $t('systemDict.label') }}
          </th>
          <th class="px-4 py-2.5 font-medium">
            {{ $t('systemDict.value') }}
          </th>
          <th class="w-24 px-4 py-2.5 font-medium">
            {{ $t('systemDict.tag') }}
          </th>
          <th class="w-20 px-4 py-2.5 font-medium">
            {{ $t('systemDict.sort') }}
          </th>
          <th class="w-24 px-4 py-2.5 font-medium">
            {{ $t('systemDict.isDefault') }}
          </th>
          <th class="w-24 px-4 py-2.5 font-medium">
            {{ $t('systemDict.status') }}
          </th>
          <th class="w-24 px-4 py-2.5 text-right font-medium">
            {{ $t('common.actions') }}
          </th>
        </template>

        <tr
          v-for="row in items"
          :key="row.id"
          class="border-border/60 hover:bg-muted/30 border-t transition-colors"
        >
          <td class="px-4 py-2.5 font-medium">{{ row.label }}</td>
          <td class="px-4 py-2.5">
            <code
              class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
            >
              {{ row.value }}
            </code>
          </td>
          <td class="px-4 py-2.5">
            <StatusBadge v-if="row.tag" tone="info">{{ row.tag }}</StatusBadge>
            <span v-else class="text-muted-foreground/50">—</span>
          </td>
          <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
            {{ row.sort }}
          </td>
          <td class="px-4 py-2.5">
            <StatusBadge v-if="row.isDefault === 1" tone="success">
              {{ $t('systemDict.yes') }}
            </StatusBadge>
            <span v-else class="text-muted-foreground/50">—</span>
          </td>
          <td class="px-4 py-2.5">
            <StatusBadge :tone="row.status === 1 ? 'success' : 'muted'" dot>
              {{
                row.status === 1
                  ? $t('systemDict.statusEnabled')
                  : $t('systemDict.statusDisabled')
              }}
            </StatusBadge>
          </td>
          <td class="px-4 py-2.5">
            <div class="flex items-center justify-end gap-0.5">
              <AccessControl :codes="['sys:dict-item:edit']">
                <Button
                  :aria-label="$t('common.edit')"
                  size="icon-sm"
                  :title="$t('common.edit')"
                  type="button"
                  variant="ghost"
                  @click="openEditItem(row)"
                >
                  <QinIcon class="size-4" icon="lucide:pencil" />
                </Button>
              </AccessControl>
              <AccessControl :codes="['sys:dict-item:delete']">
                <Button
                  :aria-label="$t('common.delete')"
                  class="text-muted-foreground hover:text-destructive"
                  size="icon-sm"
                  :title="$t('common.delete')"
                  type="button"
                  variant="ghost"
                  @click="requestDeleteItem(row)"
                >
                  <QinIcon class="size-4" icon="lucide:trash-2" />
                </Button>
              </AccessControl>
            </div>
          </td>
        </tr>

        <template #footer>
          <PaginationBar
            :disabled="itemLoading || !selectedType"
            :page="page"
            :page-size="pageSize"
            :summary="$t('systemDict.summary', { total: totalCount })"
            :total-count="totalCount"
            @update:page="changePage"
          />
        </template>
      </DataTable>
    </div>

    <Dialog v-model:open="typeDialogVisible">
      <DialogContent class="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {{
              isEditingType
                ? $t('systemDict.editType')
                : $t('systemDict.createType')
            }}
          </DialogTitle>
        </DialogHeader>

        <form class="grid grid-cols-1 gap-4" @submit.prevent="submitType">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDict.name')
            }}</span>
            <Input v-model="typeForm.name" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDict.code')
            }}</span>
            <Input
              v-model="typeForm.code"
              class="h-9 font-mono text-xs"
              maxlength="128"
            />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemDict.codeHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDict.parentType') }}
            </span>
            <Select v-model="typeForm.pid">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">{{
                  $t('systemDict.rootType')
                }}</SelectItem>
                <SelectItem
                  v-for="option in parentOptions"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ '　'.repeat(option.depth) }}{{ option.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label class="flex items-center gap-3 text-sm">
            <Switch
              :model-value="typeForm.status === 1"
              @update:model-value="(value) => (typeForm.status = value ? 1 : 2)"
            />
            <span class="text-muted-foreground">
              {{ $t('systemDict.statusEnabled') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDict.remark') }}
            </span>
            <Input v-model="typeForm.remark" class="h-9" maxlength="500" />
          </label>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              @click="typeDialogVisible = false"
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

    <Dialog v-model:open="itemDialogVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {{
              isEditingItem
                ? $t('systemDict.editItem')
                : $t('systemDict.createItem')
            }}
          </DialogTitle>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitItem"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDict.label') }}
            </span>
            <Input v-model="itemForm.label" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">
              {{ $t('systemDict.value') }}
            </span>
            <Input
              v-model="itemForm.value"
              class="h-9 font-mono text-xs"
              maxlength="255"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDict.tag')
            }}</span>
            <Select v-model="itemForm.tag">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{{ $t('systemDict.tagNone') }}</SelectItem>
                <SelectItem value="success">success</SelectItem>
                <SelectItem value="warning">warning</SelectItem>
                <SelectItem value="danger">danger</SelectItem>
                <SelectItem value="info">info</SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemDict.sort')
            }}</span>
            <Input
              v-model.number="itemForm.sort"
              class="h-9"
              min="0"
              type="number"
            />
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">{{
              $t('systemDict.css')
            }}</span>
            <Input
              v-model="itemForm.css"
              class="h-9 font-mono text-xs"
              maxlength="128"
            />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemDict.cssHint') }}
            </span>
          </label>

          <label class="flex items-center gap-3 text-sm">
            <Switch
              :model-value="itemForm.status === 1"
              @update:model-value="(value) => (itemForm.status = value ? 1 : 2)"
            />
            <span class="text-muted-foreground">
              {{ $t('systemDict.statusEnabled') }}
            </span>
          </label>

          <label class="flex items-center gap-3 text-sm">
            <Switch
              :model-value="itemForm.isDefault === 1"
              @update:model-value="
                (value) => (itemForm.isDefault = value ? 1 : 0)
              "
            />
            <span class="text-muted-foreground">
              {{ $t('systemDict.isDefault') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">
              {{ $t('systemDict.remark') }}
            </span>
            <Input v-model="itemForm.remark" class="h-9" maxlength="500" />
          </label>

          <DialogFooter class="sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              @click="itemDialogVisible = false"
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
              deleteTarget?.kind === 'type'
                ? $t('systemDict.deleteTypeTitle', {
                    name: deleteTarget?.label ?? '',
                  })
                : $t('systemDict.deleteItemTitle', {
                    name: deleteTarget?.label ?? '',
                  })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{
              deleteTarget?.kind === 'type'
                ? $t('systemDict.deleteTypeConfirm')
                : $t('systemDict.deleteItemConfirm')
            }}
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

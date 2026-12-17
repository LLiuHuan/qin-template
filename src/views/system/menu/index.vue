<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import MenuAPI, { MenuType, WILDCARD_MENU_ID } from '@/api/core/menu';
import type {
  MenuEditPayload,
  MenuOptionNode,
  MenuTreeNode,
} from '@/api/core/menu';
import type { SubjectType } from '@/api/core/permission';
import {
  QinIcon,
  QinMorphIcon,
  chevronDownIcon,
  chevronRightIcon,
  notify,
} from '@/components/core/base';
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
import { Checkbox } from '@/components/ui/checkbox';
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
import { resolveSafeHref } from '@/utils/common/url';

defineOptions({ name: 'SystemMenuPage' });

/** 表单状态使用布尔值，提交时再转换为后端约定的 0/1。 */
interface MenuFormState {
  activePath: string;
  alwaysShow: boolean;
  component: string;
  fixedTab: boolean;
  icon: string;
  id: number;
  isFullPage: boolean;
  isHide: boolean;
  isHideTab: boolean;
  isIframe: boolean;
  keepAlive: boolean;
  link: string;
  params: string;
  permission: string;
  pid: string;
  redirect: string;
  routeName: string;
  routePath: string;
  showBadge: boolean;
  showTextBadge: string;
  sort: number;
  status: boolean;
  title: string;
  type: string;
}

/** 扁平化后的表格行，携带缩进层级以渲染树形列表。 */
interface FlatMenuRow {
  depth: number;
  hasChildren: boolean;
  node: MenuTreeNode;
}

/** 菜单可见性面板里的单层选项。 */
interface VisibilityOption {
  depth: number;
  id: number;
  label: string;
}

/** 菜单可见性授权的主体类型，与后端保持一致。 */
const subjectTypeOptions: { labelKey: string; value: SubjectType }[] = [
  { labelKey: 'systemMenu.subjectUser', value: 'user' },
  { labelKey: 'systemMenu.subjectRole', value: 'role' },
  { labelKey: 'systemMenu.subjectDept', value: 'dept' },
];

const typeOptions = [
  { labelKey: 'systemMenu.typeDirectory', value: String(MenuType.Directory) },
  { labelKey: 'systemMenu.typePage', value: String(MenuType.Page) },
  { labelKey: 'systemMenu.typeExternal', value: String(MenuType.External) },
  { labelKey: 'systemMenu.typeButton', value: String(MenuType.Button) },
] as const;

/**
 * 后端状态码是 1 启用、2 禁用，不是 0/1 布尔；写错会被服务端直接拒绝。
 * 列表筛选用 0 表示不筛选。
 */
const MenuStatus = {
  Disabled: 2,
  Enabled: 1,
} as const;

const loading = ref(false);
const submitting = ref(false);
const deleting = ref(false);
const rows = ref<MenuTreeNode[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const expanded = reactive<Record<number, boolean>>({});
const filters = reactive({
  routeName: '',
  status: '0',
  title: '',
  type: '0',
});

const dialogVisible = ref(false);
const deleteTarget = ref<MenuTreeNode>();
const deleteVisible = ref(false);
const menuOptions = ref<MenuOptionNode[]>([]);
const form = reactive<MenuFormState>(createEmptyForm());

// 菜单可见性独立于接口权限：这里决定主体登录后能看到哪些菜单。
const visibilityMenus = ref<MenuTreeNode[]>([]);
const visibilitySubjectType = ref<SubjectType>('role');
const visibilitySubjectId = ref('');
const visibilitySelected = ref<number[]>([]);
const visibilityWildcard = ref(false);
const visibilityLoaded = ref(false);
const visibilityLoading = ref(false);
const visibilitySaving = ref(false);

const isEditing = computed(() => form.id > 0);
const isButton = computed(() => form.type === String(MenuType.Button));
const isExternal = computed(() => form.type === String(MenuType.External));
const showRouteFields = computed(() => !isButton.value);

const flattenedRows = computed<FlatMenuRow[]>(() => {
  const result: FlatMenuRow[] = [];
  const walk = (nodes: MenuTreeNode[], depth: number): void => {
    for (const node of nodes) {
      const children = node.children ?? [];
      result.push({ depth, hasChildren: children.length > 0, node });
      if (children.length > 0 && expanded[node.id]) walk(children, depth + 1);
    }
  };
  walk(rows.value, 0);
  return result;
});

/** 父节点选项打平成单层，附带缩进前缀以便在下拉里表达层级。 */
const parentOptions = computed(() => {
  const result: { label: string; value: string }[] = [
    { label: $t('systemMenu.typeRoot'), value: '0' },
  ];
  const walk = (nodes: MenuOptionNode[], depth: number): void => {
    for (const node of nodes) {
      result.push({
        label: `${'　'.repeat(depth)}${node.label}`,
        value: String(node.value),
      });
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(menuOptions.value, 0);
  return result;
});

/** 菜单可见性候选打平成单层，保留缩进以表达层级。 */
const visibilityOptions = computed<VisibilityOption[]>(() => {
  const result: VisibilityOption[] = [];
  const walk = (nodes: MenuTreeNode[], depth: number): void => {
    for (const node of nodes) {
      result.push({ depth, id: node.id, label: node.label || node.title });
      if (node.children?.length) walk(node.children, depth + 1);
    }
  };
  walk(visibilityMenus.value, 0);
  return result;
});

function createEmptyForm(): MenuFormState {
  return {
    activePath: '',
    alwaysShow: false,
    component: '',
    fixedTab: false,
    icon: '',
    id: 0,
    isFullPage: false,
    isHide: false,
    isHideTab: false,
    isIframe: false,
    keepAlive: false,
    link: '',
    params: '',
    permission: '',
    pid: '0',
    redirect: '',
    routeName: '',
    routePath: '',
    showBadge: false,
    showTextBadge: '',
    sort: 0,
    status: true,
    title: '',
    type: String(MenuType.Page),
  };
}

function resetForm(): void {
  Object.assign(form, createEmptyForm());
}

function flag(value: boolean): number {
  return value ? 1 : 0;
}

/** 默认展开全部已加载节点，让分页返回的树首次进入即可读。 */
function expandAll(nodes: MenuTreeNode[]): void {
  for (const node of nodes) {
    expanded[node.id] = true;
    if (node.children?.length) expandAll(node.children);
  }
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const result = await MenuAPI.getMenuListApi({
      page: page.value,
      pageSize: pageSize.value,
      routeName: filters.routeName,
      status: Number(filters.status),
      title: filters.title,
      type: Number(filters.type),
    });
    rows.value = result.list ?? [];
    totalCount.value = result.totalCount ?? 0;
    expandAll(rows.value);
  } catch {
    // 请求拦截器已经统一提示错误，列表保持上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  try {
    menuOptions.value = await MenuAPI.getMenuOptionsApi();
  } catch {
    // 选项加载失败不阻塞列表使用，父节点选择保持仅顶级可选。
    menuOptions.value = [];
  }
}

function toggleRow(node: MenuTreeNode): void {
  expanded[node.id] = !expanded[node.id];
}

function openCreate(parent?: MenuTreeNode): void {
  resetForm();
  form.pid = parent ? String(parent.id) : '0';
  form.type = parent ? String(MenuType.Page) : String(MenuType.Directory);
  dialogVisible.value = true;
}

async function openEdit(node: MenuTreeNode): Promise<void> {
  resetForm();
  try {
    const detail = await MenuAPI.getMenuDetailApi(node.id);
    Object.assign(form, {
      activePath: detail.activePath ?? '',
      alwaysShow: detail.alwaysShow === 1,
      component: detail.component ?? '',
      fixedTab: detail.fixedTab === 1,
      icon: detail.icon ?? '',
      id: detail.id,
      isFullPage: detail.isFullPage === 1,
      isHide: detail.isHide === 1,
      isHideTab: detail.isHideTab === 1,
      isIframe: detail.isIframe === 1,
      keepAlive: detail.keepAlive === 1,
      link: detail.link ?? '',
      params: detail.params ?? '',
      permission: detail.permission ?? '',
      pid: String(detail.pid ?? 0),
      redirect: detail.redirect ?? '',
      routeName: detail.routeName ?? '',
      routePath: detail.routePath ?? '',
      showBadge: detail.showBadge === 1,
      showTextBadge: detail.showTextBadge ?? '',
      sort: detail.sort ?? 0,
      status: detail.status === 1,
      title: detail.title ?? '',
      type: String(detail.type),
    } satisfies MenuFormState);
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭；请求拦截器已经提示具体错误。
    dialogVisible.value = false;
  }
}

function buildPayload(): MenuEditPayload | undefined {
  const title = form.title.trim();
  if (!title) {
    notify($t('systemMenu.title'), { description: $t('auth.required') });
    return undefined;
  }
  if (isButton.value) {
    if (!form.permission.trim()) {
      notify($t('systemMenu.permission'), {
        description: $t('systemMenu.permissionHint'),
      });
      return undefined;
    }
  } else if (!form.routeName.trim() || !form.routePath.trim()) {
    notify($t('systemMenu.routeName'), { description: $t('auth.required') });
    return undefined;
  }

  // 外链最终会写进菜单 meta.href 并在前端做 http(s) 校验；这里提前拦截，
  // 避免把 javascript:/data: 之类的地址存进后端。空值允许，便于先建目录占位。
  const link = form.link.trim();
  if (isExternal.value && link && !resolveSafeHref(link)) {
    notify($t('systemMenu.link'), {
      description: $t('systemMenu.linkInvalid'),
    });
    return undefined;
  }

  return {
    activePath: form.activePath.trim(),
    alwaysShow: flag(form.alwaysShow),
    component: form.component.trim(),
    fixedTab: flag(form.fixedTab),
    icon: form.icon.trim(),
    id: form.id,
    isFullPage: flag(form.isFullPage),
    isHide: flag(form.isHide),
    isHideTab: flag(form.isHideTab),
    isIframe: flag(form.isIframe),
    keepAlive: flag(form.keepAlive),
    link: form.link.trim(),
    params: form.params.trim(),
    permission: form.permission.trim(),
    pid: Number(form.pid),
    redirect: form.redirect.trim(),
    routeName: form.routeName.trim(),
    routePath: form.routePath.trim(),
    showBadge: flag(form.showBadge),
    showTextBadge: form.showTextBadge.trim(),
    sort: Number.isFinite(form.sort) ? form.sort : 0,
    status: form.status ? MenuStatus.Enabled : MenuStatus.Disabled,
    title,
    type: Number(form.type),
  };
}

async function submitForm(): Promise<void> {
  const payload = buildPayload();
  if (!payload) return;
  submitting.value = true;
  try {
    await MenuAPI.editMenuApi(payload);
    dialogVisible.value = false;
    notify(
      isEditing.value
        ? $t('systemMenu.updated', { title: payload.title })
        : $t('systemMenu.created', { title: payload.title }),
    );
    await Promise.all([loadList(), loadOptions()]);
  } catch {
    // 请求拦截器已经统一提示错误，保留对话框让用户修正后重试。
  } finally {
    submitting.value = false;
  }
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  // 确认按钮会先关闭弹窗，因此用独立开关承载可见性，避免目标在回调前被清空。
  deleteVisible.value = false;
  if (!target) return;
  deleting.value = true;
  try {
    await MenuAPI.deleteMenuApi(target.id);
    await Promise.all([loadList(), loadOptions()]);
  } catch {
    // 叶子校验失败等业务错误由拦截器提示，列表保持原样。
  } finally {
    deleting.value = false;
    // 无论成功失败都关闭确认框，避免目标已被删除后残留旧引用。
    deleteTarget.value = undefined;
  }
}

function toggleStatus(node: MenuTreeNode): void {
  const next =
    node.status === MenuStatus.Enabled
      ? MenuStatus.Disabled
      : MenuStatus.Enabled;
  MenuAPI.updateMenuStatusApi(node.id, next)
    .then(() => {
      node.status = next;
    })
    .catch(() => {
      // 请求拦截器已经统一提示错误，这里保持原状态，避免界面与后端不一致。
    });
}

/** 排序输入框回传字符串，这里统一转换为非负整数。 */
function updateSort(value: string | number): void {
  const parsed = Number(value);
  form.sort = Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 0;
}

/** 删除确认框关闭时清理目标，避免残留上一次的选择。 */
function requestDelete(row: MenuTreeNode): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

function onDeleteOpenChange(value: boolean): void {
  deleteVisible.value = value;
}

function resetFilters(): void {
  filters.title = '';
  filters.routeName = '';
  filters.type = '0';
  filters.status = '0';
  page.value = 1;
  void loadList();
}

function search(): void {
  page.value = 1;
  void loadList();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function typeLabel(value: number): string {
  switch (value) {
    case MenuType.Directory:
      return $t('systemMenu.typeDirectory');
    case MenuType.External:
      return $t('systemMenu.typeExternal');
    case MenuType.Button:
      return $t('systemMenu.typeButton');
    default:
      return $t('systemMenu.typePage');
  }
}

/** 目录、外链与普通菜单用不同色调区分，避免所有类型看起来完全一样。 */
function typeTone(value: number): 'info' | 'muted' | 'warning' {
  switch (value) {
    case MenuType.Directory:
      return 'info';
    case MenuType.External:
      return 'warning';
    default:
      return 'muted';
  }
}

/** 可见性候选需要完整菜单树，因此单独用大分页读取根节点，不复用表格分页结果。 */
async function loadVisibilityMenus(): Promise<void> {
  try {
    const result = await MenuAPI.getMenuListApi({ page: 1, pageSize: 200 });
    visibilityMenus.value = result.list ?? [];
  } catch {
    visibilityMenus.value = [];
  }
}

function toggleVisibilityMenu(id: number, checked: boolean): void {
  const index = visibilitySelected.value.indexOf(id);
  if (checked && index === -1) visibilitySelected.value.push(id);
  else if (!checked && index >= 0) visibilitySelected.value.splice(index, 1);
}

async function loadVisibility(): Promise<void> {
  const subjectId = Number(visibilitySubjectId.value);
  if (!Number.isFinite(subjectId) || subjectId <= 0) return;

  visibilityLoading.value = true;
  try {
    const grant = await MenuAPI.getMenuVisibilityApi(
      visibilitySubjectType.value,
      subjectId,
    );
    // 通配授权不落库具体菜单，因此要与逐项授权分开呈现，避免保存时被写成具体 ID。
    visibilityWildcard.value = grant.menuIds.includes(WILDCARD_MENU_ID);
    visibilitySelected.value = grant.menuIds.filter(
      (id) => id !== WILDCARD_MENU_ID,
    );
    visibilityLoaded.value = true;
    notify(
      $t('systemMenu.visibilityLoaded', {
        id: subjectId,
        type: $t(
          subjectTypeOptions.find(
            (option) => option.value === visibilitySubjectType.value,
          )?.labelKey ?? 'systemMenu.subjectRole',
        ),
      }),
    );
  } catch {
    // 请求拦截器已经统一提示错误，保持上一次成功的结果。
    visibilityLoaded.value = false;
  } finally {
    visibilityLoading.value = false;
  }
}

async function saveVisibility(): Promise<void> {
  const subjectId = Number(visibilitySubjectId.value);
  if (!Number.isFinite(subjectId) || subjectId <= 0) return;

  visibilitySaving.value = true;
  try {
    // 后端只接受大于 0 的菜单 ID，通配（0）只能由引导流程写入；
    // 这里提交逐项选择，也就意味着保存会替换掉已有的通配授权。
    const menuIds = [...visibilitySelected.value];
    await MenuAPI.replaceMenuVisibilityApi(
      visibilitySubjectType.value,
      subjectId,
      menuIds,
    );
    visibilityWildcard.value = false;
    notify($t('systemMenu.visibilitySaved'));
  } catch {
    // 请求拦截器已经统一提示错误，保留当前选择让用户修正后重试。
  } finally {
    visibilitySaving.value = false;
  }
}

onMounted(async () => {
  await Promise.all([loadList(), loadOptions(), loadVisibilityMenus()]);
});
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemMenu.filterTitle')
          }}</span>
          <Input v-model="filters.title" class="h-9 w-44" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemMenu.filterRouteName')
          }}</span>
          <Input v-model="filters.routeName" class="h-9 w-44" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemMenu.filterType')
          }}</span>
          <Select v-model="filters.type">
            <SelectTrigger class="h-9 w-36">
              <SelectValue :placeholder="$t('systemMenu.typeAll')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{ $t('systemMenu.typeAll') }}</SelectItem>
              <SelectItem
                v-for="option in typeOptions"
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
            $t('systemMenu.status')
          }}</span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{
                $t('systemMenu.statusAll')
              }}</SelectItem>
              <SelectItem value="1">{{
                $t('systemMenu.statusEnabled')
              }}</SelectItem>
              <SelectItem value="2">{{
                $t('systemMenu.statusDisabled')
              }}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemMenu.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemMenu.reset') }}
          </Button>
        </div>
        <AccessControl :codes="['sys:menu:edit']" class="ml-auto">
          <Button type="button" @click="openCreate()">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemMenu.create') }}
          </Button>
        </AccessControl>
      </form>
    </DataPanel>

    <DataTable
      :empty="flattenedRows.length === 0"
      :empty-text="$t('systemMenu.empty')"
      :loading="loading"
      min-width="64rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemMenu.title') }}</th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemMenu.routeName') }}
        </th>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemMenu.permission') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemMenu.type') }}
        </th>
        <th class="w-16 px-4 py-2.5 font-medium">
          {{ $t('systemMenu.sort') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemMenu.status') }}
        </th>
        <th class="w-56 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>
      <tr
        v-for="row in flattenedRows"
        :key="row.node.id"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-3">
          <span
            class="inline-flex items-center gap-2"
            :style="{ paddingLeft: `${row.depth * 16}px` }"
          >
            <button
              v-if="row.hasChildren"
              class="text-muted-foreground hover:text-foreground cursor-pointer"
              type="button"
              @click="toggleRow(row.node)"
            >
              <QinMorphIcon
                class="size-4"
                :icon="
                  expanded[row.node.id] ? chevronDownIcon : chevronRightIcon
                "
              />
            </button>
            <span v-else class="inline-block size-4" />
            <QinIcon
              v-if="row.node.icon"
              class="text-muted-foreground size-4"
              :icon="row.node.icon"
            />
            <span>{{ row.node.title }}</span>
          </span>
        </td>
        <td class="px-4 py-2.5">
          <code
            v-if="row.node.routeName"
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
          >
            {{ row.node.routeName }}
          </code>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="px-4 py-2.5">
          <code
            v-if="row.node.permission"
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
          >
            {{ row.node.permission }}
          </code>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="px-4 py-2.5">
          <StatusBadge :tone="typeTone(row.node.type)">
            {{ typeLabel(row.node.type) }}
          </StatusBadge>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.node.sort }}
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:menu:status']" strategy="all">
            <Switch
              :aria-label="$t('systemMenu.status')"
              :model-value="row.node.status === 1"
              @update:model-value="toggleStatus(row.node)"
            />
            <template #fallback>
              <StatusBadge
                :tone="row.node.status === 1 ? 'success' : 'muted'"
                dot
              >
                {{
                  row.node.status === 1
                    ? $t('systemMenu.statusEnabled')
                    : $t('systemMenu.statusDisabled')
                }}
              </StatusBadge>
            </template>
          </AccessControl>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end gap-0.5">
            <AccessControl :codes="['sys:menu:edit']">
              <Button
                :aria-label="$t('systemMenu.addChild')"
                :title="$t('systemMenu.addChild')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openCreate(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:corner-down-right" />
              </Button>
              <Button
                :aria-label="$t('systemMenu.edit')"
                :title="$t('systemMenu.edit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openEdit(row.node)"
              >
                <QinIcon class="size-4" icon="lucide:pencil" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:menu:delete']">
              <Button
                :aria-label="$t('common.delete')"
                class="text-muted-foreground hover:text-destructive"
                size="icon-sm"
                :title="$t('common.delete')"
                type="button"
                variant="ghost"
                @click="requestDelete(row.node)"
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
          :summary="$t('systemMenu.pageSummary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <DataPanel
      :description="$t('systemMenu.visibilityHint')"
      :title="$t('systemMenu.visibility')"
    >
      <div class="flex flex-wrap items-end gap-3">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemMenu.subjectType')
          }}</span>
          <Select v-model="visibilitySubjectType">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="option in subjectTypeOptions"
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
            $t('systemMenu.subjectId')
          }}</span>
          <Input
            v-model="visibilitySubjectId"
            class="h-9 w-32"
            type="number"
            @keyup.enter="loadVisibility"
          />
        </label>
        <Button
          :disabled="visibilityLoading"
          type="button"
          variant="outline"
          @click="loadVisibility"
        >
          {{ $t('systemMenu.visibilityLoad') }}
        </Button>
      </div>

      <div
        v-if="visibilityWildcard"
        class="border-border/60 bg-muted/20 mt-4 flex flex-col gap-1 rounded-lg border p-3"
      >
        <StatusBadge class="self-start" tone="info" dot>
          {{ $t('systemMenu.visibilityWildcard') }}
        </StatusBadge>
        <span class="text-muted-foreground text-xs leading-5">
          {{ $t('systemMenu.visibilityWildcardHint') }}
        </span>
      </div>

      <div
        v-if="visibilityOptions.length > 0"
        class="border-border/60 mt-4 max-h-64 space-y-1 overflow-y-auto rounded-lg border p-3"
      >
        <div
          v-for="option in visibilityOptions"
          :key="option.id"
          class="flex items-center gap-3 py-1"
          :style="{ paddingLeft: `${option.depth * 16}px` }"
        >
          <Checkbox
            :aria-label="option.label"
            :model-value="visibilitySelected.includes(option.id)"
            @update:model-value="
              (value) => toggleVisibilityMenu(option.id, value === true)
            "
          />
          <span class="flex-1 text-sm">{{ option.label }}</span>
        </div>
      </div>

      <p v-else class="text-muted-foreground mt-4 text-sm">
        {{ $t('systemMenu.visibilityEmpty') }}
      </p>

      <div class="mt-4 flex items-center gap-3">
        <AccessControl :codes="['sys:menu-visibility:edit']">
          <Button
            :disabled="visibilitySaving"
            type="button"
            @click="saveVisibility"
          >
            {{ $t('systemMenu.visibilitySave') }}
          </Button>
        </AccessControl>
        <span v-if="visibilityLoaded" class="text-muted-foreground text-xs">
          {{
            $t('systemMenu.visibilitySummary', {
              count: visibilitySelected.length,
            })
          }}
        </span>
      </div>
    </DataPanel>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {{ isEditing ? $t('systemMenu.edit') : $t('systemMenu.create') }}
          </DialogTitle>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemMenu.pid')
            }}</span>
            <Select v-model="form.pid">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in parentOptions"
                  :key="option.value"
                  :value="option.value"
                >
                  {{ option.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemMenu.type')
            }}</span>
            <Select v-model="form.type">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in typeOptions"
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
              $t('systemMenu.title')
            }}</span>
            <Input v-model="form.title" class="h-9" maxlength="128" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemMenu.icon')
            }}</span>
            <Input
              v-model="form.icon"
              class="h-9"
              placeholder="lucide:settings"
            />
          </label>

          <template v-if="showRouteFields">
            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">{{
                $t('systemMenu.routeName')
              }}</span>
              <Input v-model="form.routeName" class="h-9" />
            </label>
            <label class="flex flex-col gap-1.5 text-sm">
              <span class="text-muted-foreground">{{
                $t('systemMenu.routePath')
              }}</span>
              <Input
                v-model="form.routePath"
                class="h-9"
                placeholder="/system/user"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
              <span class="text-muted-foreground">{{
                $t('systemMenu.component')
              }}</span>
              <Input
                v-model="form.component"
                class="h-9"
                placeholder="system/user/index"
              />
              <span class="text-muted-foreground text-xs">
                {{ $t('systemMenu.componentHint') }}
              </span>
            </label>
          </template>

          <label
            v-if="isExternal"
            class="flex flex-col gap-1.5 text-sm sm:col-span-2"
          >
            <span class="text-muted-foreground">{{
              $t('systemMenu.link')
            }}</span>
            <Input v-model="form.link" class="h-9" placeholder="https://" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">{{
              $t('systemMenu.permission')
            }}</span>
            <Input v-model="form.permission" class="h-9" />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemMenu.permissionHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemMenu.sort')
            }}</span>
            <Input
              :model-value="form.sort"
              class="h-9"
              min="0"
              type="number"
              @update:model-value="updateSort"
            />
          </label>

          <label class="flex items-center justify-between gap-2 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemMenu.status')
            }}</span>
            <Switch
              v-model="form.status"
              :aria-label="$t('systemMenu.status')"
            />
          </label>
        </form>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="dialogVisible = false"
          >
            {{ $t('common.cancel') }}
          </Button>
          <Button type="button" :disabled="submitting" @click="submitForm">
            {{ $t('systemMenu.submit') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="onDeleteOpenChange">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemMenu.deleteTitle', { title: deleteTarget?.title ?? '' })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemMenu.deleteConfirm') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel :disabled="deleting">
            {{ $t('common.cancel') }}
          </AlertDialogCancel>
          <AlertDialogAction :disabled="deleting" @click="confirmDelete">
            {{ $t('common.confirm') }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

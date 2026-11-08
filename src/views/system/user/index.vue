<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';

import DeptAPI from '@/api/core/dept';
import type { DeptOptionNode } from '@/api/core/dept';
import RoleAPI from '@/api/core/role';
import type { RoleTreeNode } from '@/api/core/role';
import { UserGender, UserManageAPI, UserStatus } from '@/api/core/user';
import type { UserEditPayload, UserRecord } from '@/api/core/user';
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

defineOptions({ name: 'SystemUserPage' });

interface UserFormState {
  address: string;
  deptIds: number[];
  email: string;
  gender: string;
  id: number;
  mobile: string;
  nickName: string;
  password: string;
  remark: string;
  roleIds: number[];
  status: boolean;
  username: string;
}

interface ResetFormState {
  confirm: string;
  password: string;
}

interface FlatOption {
  depth: number;
  id: number;
  name: string;
}

interface OptionNode {
  children?: unknown[];
  id: number;
  name: string;
}

const genderOptions = [
  { labelKey: 'systemUser.genderUnknown', value: String(UserGender.Unknown) },
  { labelKey: 'systemUser.genderMale', value: String(UserGender.Male) },
  { labelKey: 'systemUser.genderFemale', value: String(UserGender.Female) },
] as const;

const loading = ref(false);
const submitting = ref(false);
const resetting = ref(false);
const rows = ref<UserRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({
  deptId: '0',
  mobile: '',
  nickName: '',
  roleId: '0',
  status: '0',
  username: '',
});
const dialogVisible = ref(false);
const deleteTarget = ref<UserRecord>();
const deleteVisible = ref(false);
const resetTarget = ref<UserRecord>();
const roleTree = ref<RoleTreeNode[]>([]);
const deptTree = ref<DeptOptionNode[]>([]);
const form = reactive<UserFormState>(createEmptyForm());
const resetForm = reactive<ResetFormState>({ confirm: '', password: '' });

const isEditing = computed(() => form.id > 0);
const roleOptions = computed(() => flattenOptions(roleTree.value));
const deptOptions = computed(() => flattenOptions(deptTree.value));

/**
 * 密码按字节计长，和后端 `len([]byte(...))` 的校验口径保持一致。
 * 后端明确规定：已有用户的密码只能走重置接口，因此编辑态不校验密码。
 */
const canSubmit = computed(() => {
  if (!form.username.trim() || !form.nickName.trim()) return false;
  if (isEditing.value) return true;
  return isPasswordLengthValid(form.password);
});

const canReset = computed(
  () =>
    isPasswordLengthValid(resetForm.password) &&
    resetForm.password === resetForm.confirm,
);

const resetMismatch = computed(
  () => resetForm.confirm !== '' && resetForm.password !== resetForm.confirm,
);

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function isPasswordLengthValid(value: string): boolean {
  const length = byteLength(value);
  return length >= 6 && length <= 72;
}

function createEmptyForm(): UserFormState {
  return {
    address: '',
    deptIds: [],
    email: '',
    gender: String(UserGender.Unknown),
    id: 0,
    mobile: '',
    nickName: '',
    password: '',
    remark: '',
    roleIds: [],
    status: true,
    username: '',
  };
}

function resetFormState(): void {
  Object.assign(form, createEmptyForm());
}

/** 把角色/部门的树形选项打平成带缩进的单层列表，供选择器与筛选框复用。 */
function flattenOptions(nodes: OptionNode[], depth = 0): FlatOption[] {
  const result: FlatOption[] = [];
  for (const node of nodes) {
    result.push({ depth, id: node.id, name: node.name });
    const children = node.children as OptionNode[] | undefined;
    if (children?.length) result.push(...flattenOptions(children, depth + 1));
  }
  return result;
}

function toggleSelection(list: number[], id: number, checked: boolean): void {
  const index = list.indexOf(id);
  if (checked && index === -1) list.push(id);
  else if (!checked && index >= 0) list.splice(index, 1);
}

/** 后端返回 Unix 秒，这里按本地时区输出稳定的 `YYYY-MM-DD HH:mm`。 */
function formatTimestamp(seconds: number): string {
  if (!seconds) return '—';
  const date = new Date(seconds * 1000);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    const result = await UserManageAPI.getUserListApi({
      deptId: Number(filters.deptId),
      mobile: filters.mobile,
      nickName: filters.nickName,
      page: page.value,
      pageSize: pageSize.value,
      roleId: Number(filters.roleId),
      status: Number(filters.status),
      username: filters.username,
    });
    rows.value = result.list;
    totalCount.value = result.totalCount;
  } catch {
    // 请求拦截器已经统一提示错误，保留上一次成功的结果。
  } finally {
    loading.value = false;
  }
}

/** 角色与部门选项只影响下拉内容，任一失败都不应阻塞用户列表。 */
async function loadOptions(): Promise<void> {
  const [roles, departments] = await Promise.allSettled([
    RoleAPI.getRoleOptionsApi(),
    DeptAPI.getDeptTreeOptionApi(),
  ]);
  roleTree.value = roles.status === 'fulfilled' ? roles.value : [];
  deptTree.value = departments.status === 'fulfilled' ? departments.value : [];
}

function openCreate(): void {
  resetFormState();
  dialogVisible.value = true;
}

async function openEdit(row: UserRecord): Promise<void> {
  resetFormState();
  try {
    const detail = await UserManageAPI.getUserDetailApi(row.id);
    Object.assign(form, {
      address: detail.address ?? '',
      deptIds: [...(detail.deptIds ?? [])],
      email: detail.email ?? '',
      gender: String(detail.gender ?? UserGender.Unknown),
      id: detail.id,
      mobile: detail.mobile ?? '',
      nickName: detail.nickName ?? '',
      password: '',
      remark: detail.remark ?? '',
      roleIds: [...(detail.roleIds ?? [])],
      status: detail.status === UserStatus.Enabled,
      username: detail.userName ?? '',
    } satisfies UserFormState);
    dialogVisible.value = true;
  } catch {
    // 详情读取失败时保持对话框关闭；请求拦截器已经提示具体错误。
    dialogVisible.value = false;
  }
}

function openReset(row: UserRecord): void {
  resetTarget.value = row;
  resetForm.password = '';
  resetForm.confirm = '';
}

async function submitForm(): Promise<void> {
  if (!canSubmit.value) return;
  const username = form.username.trim();
  const nickName = form.nickName.trim();

  submitting.value = true;
  try {
    const payload: UserEditPayload = {
      address: form.address.trim(),
      deptIds: [...form.deptIds],
      email: form.email.trim(),
      gender: Number(form.gender),
      mobile: form.mobile.trim(),
      nickName,
      remark: form.remark.trim(),
      roleIds: [...form.roleIds],
      status: form.status ? UserStatus.Enabled : UserStatus.Disabled,
      username,
    };
    if (isEditing.value) {
      // 后端要求编辑已有用户时 status 必须与当前值一致，变更只能走状态接口。
      payload.id = form.id;
    } else {
      payload.password = form.password;
    }
    await UserManageAPI.editUserApi(payload);
    dialogVisible.value = false;
    notify(
      isEditing.value
        ? $t('systemUser.updated', { name: nickName })
        : $t('systemUser.created', { name: nickName }),
    );
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误，保留对话框让用户修正后重试。
  } finally {
    submitting.value = false;
  }
}

async function submitReset(): Promise<void> {
  const target = resetTarget.value;
  if (!target || !canReset.value) return;

  resetting.value = true;
  try {
    await UserManageAPI.resetUserPasswordApi(target.id, resetForm.password);
    notify(
      $t('systemUser.resetPasswordDone', {
        name: target.nickName || target.userName,
      }),
    );
    resetTarget.value = undefined;
  } catch {
    // 请求拦截器已经统一提示错误，保留对话框让用户修正后重试。
  } finally {
    resetting.value = false;
  }
}

function requestDelete(row: UserRecord): void {
  deleteTarget.value = row;
  deleteVisible.value = true;
}

async function confirmDelete(): Promise<void> {
  const target = deleteTarget.value;
  // 确认按钮会先关闭弹窗，因此用独立开关承载可见性，避免目标在回调前被清空。
  deleteVisible.value = false;
  if (!target) return;
  try {
    await UserManageAPI.deleteUserApi(target.id);
    await loadList();
  } catch {
    // 服务端可能拒绝删除受保护账号，错误由拦截器提示。
  } finally {
    deleteTarget.value = undefined;
  }
}

function onDeleteOpenChange(value: boolean): void {
  deleteVisible.value = value;
}

function onResetOpenChange(value: boolean): void {
  if (!value) resetTarget.value = undefined;
}

function toggleStatus(row: UserRecord): void {
  const next =
    row.status === UserStatus.Enabled
      ? UserStatus.Disabled
      : UserStatus.Enabled;
  UserManageAPI.updateUserStatusApi(row.id, next)
    .then(() => {
      row.status = next;
    })
    .catch(() => {
      // 请求拦截器已经统一提示错误，这里保持原状态。
    });
}

function search(): void {
  page.value = 1;
  void loadList();
}

function resetFilters(): void {
  filters.deptId = '0';
  filters.mobile = '';
  filters.nickName = '';
  filters.roleId = '0';
  filters.status = '0';
  filters.username = '';
  page.value = 1;
  void loadList();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

onMounted(async () => {
  await Promise.all([loadList(), loadOptions()]);
});
</script>

<template>
  <div class="space-y-4">
    <DataPanel :padded="false">
      <form class="flex flex-wrap items-end gap-3 p-4" @submit.prevent="search">
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemUser.filterAccount')
          }}</span>
          <Input v-model="filters.username" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemUser.filterNickName')
          }}</span>
          <Input v-model="filters.nickName" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemUser.filterMobile')
          }}</span>
          <Input v-model="filters.mobile" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemUser.filterRole')
          }}</span>
          <Select v-model="filters.roleId">
            <SelectTrigger class="h-9 w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{
                $t('systemUser.statusAll')
              }}</SelectItem>
              <SelectItem
                v-for="option in roleOptions"
                :key="option.id"
                :value="String(option.id)"
              >
                {{ option.name }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemUser.filterDept')
          }}</span>
          <Select v-model="filters.deptId">
            <SelectTrigger class="h-9 w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{
                $t('systemUser.statusAll')
              }}</SelectItem>
              <SelectItem
                v-for="option in deptOptions"
                :key="option.id"
                :value="String(option.id)"
              >
                {{ option.name }}
              </SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">{{
            $t('systemUser.status')
          }}</span>
          <Select v-model="filters.status">
            <SelectTrigger class="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">{{
                $t('systemUser.statusAll')
              }}</SelectItem>
              <SelectItem value="1">{{
                $t('systemUser.statusEnabled')
              }}</SelectItem>
              <SelectItem value="2">{{
                $t('systemUser.statusDisabled')
              }}</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemUser.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemUser.reset') }}
          </Button>
        </div>
        <AccessControl :codes="['sys:user:edit']" class="ml-auto">
          <Button type="button" @click="openCreate">
            <QinIcon class="size-4" icon="lucide:plus" />
            {{ $t('systemUser.create') }}
          </Button>
        </AccessControl>
      </form>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemUser.empty')"
      :loading="loading"
      min-width="60rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemUser.account') }}</th>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemUser.nickName') }}</th>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemUser.roles') }}</th>
        <th class="px-4 py-2.5 font-medium">{{ $t('systemUser.depts') }}</th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemUser.mobile') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemUser.status') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemUser.createdAt') }}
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
          <span class="font-medium">{{ row.userName }}</span>
        </td>
        <td class="px-4 py-2.5">
          <span v-if="row.nickName">{{ row.nickName }}</span>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="px-4 py-2.5">
          <div v-if="row.roleNames.length" class="flex flex-wrap gap-1">
            <StatusBadge v-for="name in row.roleNames" :key="name" tone="info">
              {{ name }}
            </StatusBadge>
          </div>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="px-4 py-2.5">
          <div v-if="row.deptNames.length" class="flex flex-wrap gap-1">
            <StatusBadge v-for="name in row.deptNames" :key="name" tone="muted">
              {{ name }}
            </StatusBadge>
          </div>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          <span v-if="row.mobile">{{ row.mobile }}</span>
          <span v-else class="text-muted-foreground/50">—</span>
        </td>
        <td class="px-4 py-2.5">
          <AccessControl :codes="['sys:user:status']" strategy="all">
            <Switch
              :aria-label="$t('systemUser.status')"
              :model-value="row.status === UserStatus.Enabled"
              @update:model-value="toggleStatus(row)"
            />
            <template #fallback>
              <StatusBadge
                :tone="row.status === UserStatus.Enabled ? 'success' : 'muted'"
                dot
              >
                {{
                  row.status === UserStatus.Enabled
                    ? $t('systemUser.statusEnabled')
                    : $t('systemUser.statusDisabled')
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
            <AccessControl :codes="['sys:user:edit']">
              <Button
                :aria-label="$t('systemUser.edit')"
                :title="$t('systemUser.edit')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openEdit(row)"
              >
                <QinIcon class="size-4" icon="lucide:pencil" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:user:reset-password']">
              <Button
                :aria-label="$t('systemUser.resetPassword')"
                :title="$t('systemUser.resetPassword')"
                size="icon-sm"
                type="button"
                variant="ghost"
                @click="openReset(row)"
              >
                <QinIcon class="size-4" icon="lucide:key-round" />
              </Button>
            </AccessControl>
            <AccessControl :codes="['sys:user:delete']">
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
          :summary="$t('systemUser.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <Dialog v-model:open="dialogVisible">
      <DialogContent class="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {{ isEditing ? $t('systemUser.edit') : $t('systemUser.create') }}
          </DialogTitle>
        </DialogHeader>

        <form
          class="grid grid-cols-1 gap-4 sm:grid-cols-2"
          @submit.prevent="submitForm"
        >
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.account')
            }}</span>
            <Input
              v-model="form.username"
              class="h-9 font-mono text-xs"
              :disabled="isEditing"
              maxlength="64"
            />
            <span v-if="!isEditing" class="text-muted-foreground text-xs">
              {{ $t('systemUser.accountHint') }}
            </span>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.nickName')
            }}</span>
            <Input v-model="form.nickName" class="h-9" maxlength="128" />
          </label>

          <label v-if="!isEditing" class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.password')
            }}</span>
            <Input v-model="form.password" class="h-9" type="password" />
            <span class="text-muted-foreground text-xs">
              {{ $t('systemUser.passwordHint') }}
            </span>
          </label>

          <div v-else class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.password')
            }}</span>
            <p class="text-muted-foreground text-xs leading-5">
              {{ $t('systemUser.passwordResetHint') }}
            </p>
          </div>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.gender')
            }}</span>
            <Select v-model="form.gender">
              <SelectTrigger class="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  v-for="option in genderOptions"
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
              $t('systemUser.mobile')
            }}</span>
            <Input v-model="form.mobile" class="h-9" maxlength="32" />
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.email')
            }}</span>
            <Input v-model="form.email" class="h-9" />
          </label>

          <label
            v-if="!isEditing"
            class="flex items-center justify-between gap-2 text-sm"
          >
            <span class="text-muted-foreground">{{
              $t('systemUser.status')
            }}</span>
            <Switch
              v-model="form.status"
              :aria-label="$t('systemUser.status')"
            />
          </label>

          <div v-else class="flex flex-col gap-1.5 text-sm">
            <div class="flex items-center justify-between gap-2">
              <span class="text-muted-foreground">{{
                $t('systemUser.status')
              }}</span>
              <StatusBadge :tone="form.status ? 'success' : 'muted'" dot>
                {{
                  form.status
                    ? $t('systemUser.statusEnabled')
                    : $t('systemUser.statusDisabled')
                }}
              </StatusBadge>
            </div>
            <span class="text-muted-foreground text-xs leading-5">
              {{ $t('systemUser.statusEditHint') }}
            </span>
          </div>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">{{
              $t('systemUser.address')
            }}</span>
            <Input v-model="form.address" class="h-9" maxlength="500" />
          </label>

          <div class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.roles')
            }}</span>
            <div
              class="border-border/70 bg-muted/20 max-h-40 space-y-1.5 overflow-y-auto rounded-lg border p-2"
            >
              <p
                v-if="roleOptions.length === 0"
                class="text-muted-foreground/60 px-1 py-0.5 text-xs"
              >
                —
              </p>
              <label
                v-for="option in roleOptions"
                :key="option.id"
                class="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm"
                :style="{ paddingLeft: `${option.depth * 16 + 4}px` }"
              >
                <Checkbox
                  :model-value="form.roleIds.includes(option.id)"
                  @update:model-value="
                    (value) =>
                      toggleSelection(form.roleIds, option.id, value === true)
                  "
                />
                <span>{{ option.name }}</span>
              </label>
            </div>
          </div>

          <div class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.depts')
            }}</span>
            <div
              class="border-border/70 bg-muted/20 max-h-40 space-y-1.5 overflow-y-auto rounded-lg border p-2"
            >
              <p
                v-if="deptOptions.length === 0"
                class="text-muted-foreground/60 px-1 py-0.5 text-xs"
              >
                —
              </p>
              <label
                v-for="option in deptOptions"
                :key="option.id"
                class="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-sm"
                :style="{ paddingLeft: `${option.depth * 16 + 4}px` }"
              >
                <Checkbox
                  :model-value="form.deptIds.includes(option.id)"
                  @update:model-value="
                    (value) =>
                      toggleSelection(form.deptIds, option.id, value === true)
                  "
                />
                <span>{{ option.name }}</span>
              </label>
            </div>
          </div>

          <p class="text-muted-foreground text-xs sm:col-span-2">
            {{ $t('systemUser.bindingsHint') }}
          </p>

          <p class="text-muted-foreground text-xs leading-5 sm:col-span-2">
            {{ $t('systemUser.menusHint') }}
          </p>

          <label class="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span class="text-muted-foreground">{{
              $t('systemUser.remark')
            }}</span>
            <Input v-model="form.remark" class="h-9" maxlength="500" />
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
          <Button
            type="button"
            :disabled="submitting || !canSubmit"
            @click="submitForm"
          >
            {{ $t('systemUser.submit') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog :open="Boolean(resetTarget)" @update:open="onResetOpenChange">
      <DialogContent class="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {{
              $t('systemUser.resetPasswordTitle', {
                name: resetTarget?.nickName || resetTarget?.userName || '',
              })
            }}
          </DialogTitle>
        </DialogHeader>

        <form class="space-y-4" @submit.prevent="submitReset">
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.password')
            }}</span>
            <Input v-model="resetForm.password" class="h-9" type="password" />
          </label>
          <label class="flex flex-col gap-1.5 text-sm">
            <span class="text-muted-foreground">{{
              $t('systemUser.confirmPassword')
            }}</span>
            <Input
              v-model="resetForm.confirm"
              class="h-9"
              type="password"
              @keyup.enter="submitReset"
            />
            <span v-if="resetMismatch" class="text-destructive text-xs">
              {{ $t('systemUser.resetPasswordMismatch') }}
            </span>
            <span v-else class="text-muted-foreground text-xs">
              {{ $t('systemUser.resetPasswordHint') }}
            </span>
          </label>
        </form>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            @click="resetTarget = undefined"
          >
            {{ $t('common.cancel') }}
          </Button>
          <Button
            type="button"
            :disabled="resetting || !canReset"
            @click="submitReset"
          >
            {{ $t('systemUser.resetPassword') }}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AlertDialog :open="deleteVisible" @update:open="onDeleteOpenChange">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemUser.deleteTitle', {
                name: deleteTarget?.nickName || deleteTarget?.userName || '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemUser.deleteConfirm') }}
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

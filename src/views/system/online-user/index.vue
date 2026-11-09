<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';

import MonitorAPI from '@/api/core/monitor';
import type { OnlineSessionRecord } from '@/api/core/monitor';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { $t } from '@/locales';

defineOptions({ name: 'SystemOnlineUserPage' });

const EMPTY = '—';

const loading = ref(false);
const rows = ref<OnlineSessionRecord[]>([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(10);
const filters = reactive({ ip: '', userId: '', username: '' });

const kicking = ref(false);
const kickVisible = ref(false);
const kickTarget = ref<OnlineSessionRecord>();

function pad(input: number): string {
  return String(input).padStart(2, '0');
}

/** 登录与过期时间都是 Unix 秒，按浏览器本地时区展示。 */
function formatUnixSeconds(value?: number): string {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return EMPTY;
  const date = new Date(seconds * 1000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds(),
  )}`;
}

/** 会话键只暴露前 8 位，完整值仅用于 title 与下线请求。 */
function truncateTokenKey(value?: string): string {
  if (!value) return EMPTY;
  return value.length <= 8 ? value : `${value.slice(0, 8)}…`;
}

function userInitials(row: OnlineSessionRecord): string {
  const name = row.realName || row.username;
  return name ? name.slice(0, 2).toUpperCase() : '?';
}

function deviceLabel(device?: string): string {
  if (device === 'desktop') return $t('systemOnlineUser.deviceDesktop');
  if (device === 'mobile') return $t('systemOnlineUser.deviceMobile');
  return $t('systemOnlineUser.deviceOther');
}

function deviceTone(device?: string): 'info' | 'muted' | 'success' {
  if (device === 'desktop') return 'success';
  if (device === 'mobile') return 'info';
  return 'muted';
}

/** 系统与浏览器信息都可能为空，拼接时过滤空段避免留下多余分隔符。 */
function clientSummary(row: OnlineSessionRecord): string {
  const parts = [row.os, row.browser].filter((part) => Boolean(part));
  return parts.length > 0 ? parts.join(' · ') : EMPTY;
}

async function loadList(): Promise<void> {
  loading.value = true;
  try {
    // 用户 ID 可能是超出安全整数范围的雪花 ID，因此按原始数字串提交，避免精度丢失。
    const userId = filters.userId.trim();
    const hasUserId = /^\d+$/.test(userId) && Number(userId) > 0;
    const result = await MonitorAPI.getOnlineSessionListApi({
      ip: filters.ip.trim(),
      page: page.value,
      pageSize: pageSize.value,
      username: filters.username.trim(),
      ...(hasUserId ? { userId } : {}),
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
  filters.ip = '';
  filters.userId = '';
  filters.username = '';
  search();
}

function changePage(next: number): void {
  if (next < 1) return;
  page.value = next;
  void loadList();
}

function openKick(row: OnlineSessionRecord): void {
  kickTarget.value = row;
  kickVisible.value = true;
}

async function confirmKick(): Promise<void> {
  const target = kickTarget.value;
  kickVisible.value = false;
  kickTarget.value = undefined;
  // 下线请求在途时忽略重复确认，避免同一会话被重复撤销并弹出两次错误提示。
  if (!target || kicking.value) return;
  kicking.value = true;
  try {
    await MonitorAPI.kickOnlineSessionApi(target.tokenKey);
    notify($t('systemOnlineUser.kicked'));
    await loadList();
  } catch {
    // 请求拦截器已经统一提示错误。
  } finally {
    kicking.value = false;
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
            {{ $t('systemOnlineUser.userId') }}
          </span>
          <Input
            v-model="filters.userId"
            class="h-9 w-28"
            inputmode="numeric"
          />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemOnlineUser.username') }}
          </span>
          <Input v-model="filters.username" class="h-9 w-40" />
        </label>
        <label class="flex flex-col gap-1.5 text-sm">
          <span class="text-muted-foreground">
            {{ $t('systemOnlineUser.ip') }}
          </span>
          <Input v-model="filters.ip" class="h-9 w-40 font-mono text-xs" />
        </label>
        <div class="flex items-center gap-2">
          <Button type="submit" :disabled="loading">
            <QinIcon class="size-4" icon="lucide:search" />
            {{ $t('systemOnlineUser.search') }}
          </Button>
          <Button type="button" variant="outline" @click="resetFilters">
            {{ $t('systemOnlineUser.reset') }}
          </Button>
        </div>
      </form>

      <p class="text-muted-foreground px-4 pb-3 text-xs leading-5">
        {{ $t('systemOnlineUser.hint') }}
      </p>
    </DataPanel>

    <DataTable
      :empty="rows.length === 0"
      :empty-text="$t('systemOnlineUser.empty')"
      :loading="loading"
      min-width="72rem"
    >
      <template #header>
        <th class="px-4 py-2.5 font-medium">
          {{ $t('systemOnlineUser.user') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemOnlineUser.deptId') }}
        </th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemOnlineUser.app') }}
        </th>
        <th class="w-32 px-4 py-2.5 font-medium">
          {{ $t('systemOnlineUser.ip') }}
        </th>
        <th class="w-52 px-4 py-2.5 font-medium">
          {{ $t('systemOnlineUser.client') }}
        </th>
        <th class="w-44 px-4 py-2.5 font-medium">
          {{ $t('systemOnlineUser.loginAt') }}
        </th>
        <th class="w-44 px-4 py-2.5 font-medium">
          {{ $t('systemOnlineUser.expireAt') }}
        </th>
        <th class="w-24 px-4 py-2.5 font-medium">
          {{ $t('systemOnlineUser.refreshCount') }}
        </th>
        <th class="w-40 px-4 py-2.5 font-medium">
          {{ $t('systemOnlineUser.tokenKey') }}
        </th>
        <th class="w-24 px-4 py-2.5 text-right font-medium">
          {{ $t('common.actions') }}
        </th>
      </template>

      <tr
        v-for="row in rows"
        :key="row.tokenKey"
        class="border-border/60 hover:bg-muted/30 border-t transition-colors"
      >
        <td class="px-4 py-2.5">
          <div class="flex items-center gap-2.5">
            <Avatar class="size-8">
              <AvatarImage
                v-if="row.avatar"
                :alt="row.realName || row.username"
                :src="row.avatar"
              />
              <AvatarFallback
                class="bg-primary/12 text-primary text-xs font-semibold"
              >
                {{ userInitials(row) }}
              </AvatarFallback>
            </Avatar>
            <div class="min-w-0">
              <p class="truncate font-medium">{{ row.username || EMPTY }}</p>
              <p class="text-muted-foreground truncate text-xs">
                {{ row.realName || EMPTY }}
              </p>
            </div>
          </div>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.deptId || EMPTY }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5">
          {{ row.app || EMPTY }}
        </td>
        <td class="px-4 py-2.5">
          <code
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs break-all"
          >
            {{ row.ip || EMPTY }}
          </code>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center gap-2">
            <span class="text-muted-foreground text-xs">
              {{ clientSummary(row) }}
            </span>
            <StatusBadge :tone="deviceTone(row.device)" dot>
              {{ deviceLabel(row.device) }}
            </StatusBadge>
          </div>
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatUnixSeconds(row.loginAt) }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ formatUnixSeconds(row.expireAt) }}
        </td>
        <td class="text-muted-foreground px-4 py-2.5 tabular-nums">
          {{ row.refreshCount }}
        </td>
        <td class="px-4 py-2.5">
          <code
            class="bg-muted/60 text-foreground/80 rounded px-1.5 py-0.5 font-mono text-xs"
            :title="row.tokenKey"
          >
            {{ truncateTokenKey(row.tokenKey) }}
          </code>
        </td>
        <td class="px-4 py-2.5">
          <div class="flex items-center justify-end">
            <AccessControl :codes="['sys:online-session:kick']">
              <Button
                :aria-label="$t('systemOnlineUser.kick')"
                class="text-muted-foreground hover:text-destructive"
                :disabled="kicking"
                size="icon-sm"
                :title="$t('systemOnlineUser.kick')"
                type="button"
                variant="ghost"
                @click="openKick(row)"
              >
                <QinIcon class="size-4" icon="lucide:log-out" />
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
          :summary="$t('systemOnlineUser.summary', { total: totalCount })"
          :total-count="totalCount"
          @update:page="changePage"
        />
      </template>
    </DataTable>

    <AlertDialog :open="kickVisible" @update:open="kickVisible = $event">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              $t('systemOnlineUser.kickTitle', {
                name: kickTarget?.username ?? '',
              })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ $t('systemOnlineUser.kickConfirm') }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{{ $t('common.cancel') }}</AlertDialogCancel>
          <AlertDialogAction @click="confirmKick">
            {{ $t('systemOnlineUser.kick') }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

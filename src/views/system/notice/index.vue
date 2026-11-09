<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import NoticeAPI from '@/api/core/notice';
import type { MyNoticeUnread } from '@/api/core/notice';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { $t } from '@/locales';

import NoticeInboxPanel from './components/inbox-panel.vue';
import NoticeManagePanel from './components/manage-panel.vue';

defineOptions({ name: 'SystemNoticePage' });

type NoticeTab = 'inbox' | 'manage';

const activeTab = ref<NoticeTab>('manage');
const unread = ref<MyNoticeUnread>();
const unreadTotal = computed(() => unread.value?.total ?? 0);

/** 拉取未读汇总，供收件箱页签角标使用。 / Load the unread summary used by the inbox tab badge. */
async function loadUnread(): Promise<void> {
  try {
    unread.value = await NoticeAPI.getMyUnreadApi();
  } catch {
    // 未读角标失败不阻塞页面，请求拦截器已经统一提示错误。
    // A failed badge request must not block the page; the request interceptor already reports it.
  }
}

function switchTab(value: string | number): void {
  const next: NoticeTab = String(value) === 'inbox' ? 'inbox' : 'manage';
  if (next === activeTab.value) return;
  activeTab.value = next;
  // 切到收件箱时重新拉取未读数，避免角标停留在旧值。
  // Refresh the unread count when the inbox opens so the badge never shows a stale value.
  if (next === 'inbox') void loadUnread();
}

onMounted(loadUnread);
</script>

<template>
  <div class="space-y-4">
    <Tabs :model-value="activeTab" @update:model-value="switchTab">
      <TabsList>
        <TabsTrigger value="manage">
          {{ $t('systemNotice.tabManage') }}
        </TabsTrigger>
        <TabsTrigger value="inbox">
          {{ $t('systemNotice.tabInbox') }}
          <span
            v-if="unreadTotal > 0"
            class="bg-primary text-primary-foreground inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none tabular-nums"
          >
            {{ unreadTotal > 99 ? '99+' : unreadTotal }}
          </span>
        </TabsTrigger>
      </TabsList>
    </Tabs>

    <NoticeManagePanel v-if="activeTab === 'manage'" />
    <NoticeInboxPanel v-else @unread-changed="loadUnread" />
  </div>
</template>

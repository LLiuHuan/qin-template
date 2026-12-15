<script setup lang="ts">
import { onBeforeUnmount } from 'vue';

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
import {
  resetPageLeaveState,
  usePageLeaveConfirmationState,
} from '@/composables/use-page-leave-guard';

defineOptions({ name: 'LayoutPageLeaveConfirmation' });

const { pendingConfirmation, resolvePageLeaveConfirmation } =
  usePageLeaveConfirmationState();

// 本组件是确认弹窗的唯一宿主，只随 BasicLayout 卸载（会话过期、跨标签退出登录等）。
// 布局卸载时弹窗已不可点击，必须在这里结算挂起的确认并重置队列，否则导航会永久挂起。
onBeforeUnmount(resetPageLeaveState);
</script>

<template>
  <AlertDialog :open="Boolean(pendingConfirmation)">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ $t('pageLeave.title') }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ pendingConfirmation?.message || $t('pageLeave.description') }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel @click="resolvePageLeaveConfirmation(false)">
          {{ $t('pageLeave.stay') }}
        </AlertDialogCancel>
        <AlertDialogAction @click="resolvePageLeaveConfirmation(true)">
          {{ $t('pageLeave.leave') }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

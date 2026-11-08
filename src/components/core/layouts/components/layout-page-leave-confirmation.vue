<script setup lang="ts">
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
import { usePageLeaveConfirmationState } from '@/composables/use-page-leave-guard';

defineOptions({ name: 'LayoutPageLeaveConfirmation' });

const { pendingConfirmation, resolvePageLeaveConfirmation } =
  usePageLeaveConfirmationState();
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

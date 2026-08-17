<script setup lang="ts">
import { computed, ref } from 'vue';
import { useFullscreen } from '@vueuse/core';

import type { FrameworkMenu } from '../menu';
import type { FrameworkNotification } from './layout-notification';
import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { $t } from '@/locales';
import LayoutGlobalSearch from './layout-global-search.vue';
import LayoutHeaderActionButton from './layout-header-action-button.vue';
import LayoutNotification from './layout-notification.vue';
import LayoutHeaderSelectMenu from './layout-header-select-menu.vue';
import LayoutUserMenu from './layout-user-menu.vue';

defineOptions({ name: 'LayoutHeaderActions' });

withDefaults(
  defineProps<{
    menus?: FrameworkMenu[];
    dark?: boolean;
    enableSearchShortcut?: boolean;
    locale?: string;
    notifications?: FrameworkNotification[];
    showFullscreen?: boolean;
    showGlobalSearch?: boolean;
    showLanguageToggle?: boolean;
    showLockScreen?: boolean;
    showNotification?: boolean;
    showRefresh?: boolean;
    showThemeToggle?: boolean;
    showTimezone?: boolean;
    timezone?: string;
    userAvatar?: string;
    userDescription?: string;
    userName?: string;
  }>(),
  {
    menus: () => [],
    dark: false,
    enableSearchShortcut: true,
    locale: 'zh-CN',
    notifications: () => [],
    showFullscreen: true,
    showGlobalSearch: true,
    showLanguageToggle: true,
    showLockScreen: true,
    showNotification: true,
    showRefresh: true,
    showThemeToggle: true,
    showTimezone: true,
    timezone: 'Asia/Shanghai',
    userAvatar: undefined,
    userDescription: undefined,
    userName: undefined,
  },
);

const emit = defineEmits<{
  localeChange: [locale: string];
  lock: [];
  logout: [];
  menuSelect: [path: string];
  notificationSelect: [notification: FrameworkNotification];
  notificationsRead: [];
  refresh: [];
  themeToggle: [event: MouseEvent];
  timezoneChange: [timezone: string];
}>();

const searchOpen = ref(false);
const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();
const localeOptions = computed(() => [
  { label: '简体中文', value: 'zh-CN' },
  { label: 'English', value: 'en-US' },
]);
const timezoneOptions = computed(() => [
  { label: $t('timezone.shanghai'), value: 'Asia/Shanghai' },
  { label: $t('timezone.tokyo'), value: 'Asia/Tokyo' },
  { label: $t('timezone.london'), value: 'Europe/London' },
  { label: $t('timezone.newYork'), value: 'America/New_York' },
]);
</script>

<template>
  <div class="flex items-center gap-0.5">
    <Button
      v-if="showGlobalSearch"
      :aria-label="$t('header.globalSearch')"
      class="border-border bg-background text-muted-foreground hover:text-foreground mr-1 hidden h-8 w-36 justify-between rounded-lg border px-2.5 font-normal shadow-none xl:flex"
      variant="outline"
      @click="searchOpen = true"
    >
      <span class="flex items-center gap-1.5 text-xs">
        <QinIcon class="size-4" icon="lucide:search" />
        {{ $t('header.search') }}
      </span>
      <kbd class="bg-muted rounded px-1.5 py-0.5 text-[10px]">⌘ K</kbd>
    </Button>
    <span v-if="showGlobalSearch" class="xl:hidden">
      <LayoutHeaderActionButton
        icon="lucide:search"
        :label="$t('header.globalSearch')"
        @click="searchOpen = true"
      />
    </span>
    <span v-if="showRefresh" class="hidden sm:inline-flex">
      <LayoutHeaderActionButton
        icon="lucide:refresh-cw"
        :label="$t('header.refresh')"
        @click="emit('refresh')"
      />
    </span>
    <span v-if="showFullscreen" class="hidden md:inline-flex">
      <LayoutHeaderActionButton
        :active="isFullscreen"
        :icon="isFullscreen ? 'lucide:minimize' : 'lucide:scan-line'"
        :label="
          isFullscreen
            ? $t('header.exitFullscreen')
            : $t('header.enterFullscreen')
        "
        @click="toggleFullscreen"
      />
    </span>
    <span v-if="showLanguageToggle" class="hidden sm:inline-flex">
      <LayoutHeaderSelectMenu
        icon="lucide:languages"
        :label="$t('header.language')"
        :model-value="locale"
        :options="localeOptions"
        @update:model-value="emit('localeChange', $event)"
      />
    </span>
    <span v-if="showTimezone" class="hidden xl:inline-flex">
      <LayoutHeaderSelectMenu
        icon="lucide:clock-3"
        :label="$t('header.timezone')"
        :model-value="timezone"
        :options="timezoneOptions"
        @update:model-value="emit('timezoneChange', $event)"
      />
    </span>
    <span v-if="showNotification" class="hidden sm:inline-flex">
      <LayoutNotification
        :notifications="notifications"
        @mark-all-read="emit('notificationsRead')"
        @select="emit('notificationSelect', $event)"
      />
    </span>
    <span v-if="showLockScreen" class="hidden sm:inline-flex">
      <LayoutHeaderActionButton
        icon="lucide:lock-keyhole"
        :label="$t('header.lockScreen')"
        @click="emit('lock')"
      />
    </span>
    <LayoutHeaderActionButton
      v-if="showThemeToggle"
      :icon="dark ? 'lucide:sun' : 'lucide:moon'"
      :label="dark ? $t('header.themeLight') : $t('header.themeDark')"
      @click="emit('themeToggle', $event)"
    />
    <LayoutUserMenu
      v-if="userName"
      :avatar="userAvatar"
      :description="userDescription"
      :name="userName"
      @logout="emit('logout')"
    />
  </div>

  <LayoutGlobalSearch
    v-model:open="searchOpen"
    :menus="menus"
    :shortcut-enabled="enableSearchShortcut"
    @select="emit('menuSelect', $event)"
  />
</template>

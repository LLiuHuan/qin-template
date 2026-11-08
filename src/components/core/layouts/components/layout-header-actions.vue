<script setup lang="ts">
import { computed, ref } from 'vue';
import { useFullscreen } from '@vueuse/core';
import { Minimize, Moon, ScanLine, Sun } from 'lucide';

import type { FrameworkMenu } from '../menu';
import type { FrameworkNotification } from './layout-notification';
import { QinIcon, QinMorphIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { $t } from '@/locales';
import { isSupportedLocale, localeOptions } from '@/locales/constants';
import { getShortcutModifierLabels, timezoneOptions } from '@/utils/common';
import LayoutGlobalSearch from './layout-global-search.vue';
import LayoutHeaderActionButton from './layout-header-action-button.vue';
import LayoutNotification from './layout-notification.vue';
import LayoutHeaderSelectMenu from './layout-header-select-menu.vue';
import LayoutUserMenu from './layout-user-menu.vue';

defineOptions({ name: 'LayoutHeaderActions' });

const props = withDefaults(
  defineProps<{
    menus?: FrameworkMenu[];
    dark?: boolean;
    enableLockShortcut?: boolean;
    enableLogoutShortcut?: boolean;
    enableSearchShortcut?: boolean;
    locale?: App.I18n.LangType;
    notifications?: FrameworkNotification[];
    showFullscreen?: boolean;
    showGlobalSearch?: boolean;
    showLanguageToggle?: boolean;
    showLockScreen?: boolean;
    showNotification?: boolean;
    showPreferences?: boolean;
    showRefresh?: boolean;
    showThemeToggle?: boolean;
    showTimezone?: boolean;
    timezone?: string;
    userAccount?: string;
    userAvatar?: string;
    userDescription?: string;
    userEmail?: string;
    userName?: string;
  }>(),
  {
    menus: () => [],
    dark: false,
    enableLockShortcut: true,
    enableLogoutShortcut: true,
    enableSearchShortcut: true,
    locale: 'zh-CN',
    notifications: () => [],
    showFullscreen: true,
    showGlobalSearch: true,
    showLanguageToggle: true,
    showLockScreen: true,
    showNotification: true,
    showPreferences: false,
    showRefresh: true,
    showThemeToggle: true,
    showTimezone: true,
    timezone: 'Asia/Shanghai',
    userAccount: undefined,
    userAvatar: undefined,
    userDescription: undefined,
    userEmail: undefined,
    userName: undefined,
  },
);

const emit = defineEmits<{
  localeChange: [locale: App.I18n.LangType];
  lock: [];
  logout: [];
  menuSelect: [path: string];
  notificationSelect: [notification: FrameworkNotification];
  notificationsRead: [];
  preferences: [];
  profile: [];
  refresh: [];
  themeToggle: [event: MouseEvent];
  timezoneChange: [timezone: string];
}>();

const searchOpen = ref(false);
const { isFullscreen, toggle: toggleFullscreen } = useFullscreen();
const shortcutLabels = getShortcutModifierLabels();
const localizedTimezoneOptions = computed(() =>
  timezoneOptions.map(({ labelKey, value }) => ({
    label: $t(labelKey),
    value,
  })),
);

function handleLocaleSelect(value: string): void {
  if (isSupportedLocale(value)) {
    emit('localeChange', value);
  }
}
</script>

<template>
  <div class="flex items-center gap-0.5">
    <Button
      v-if="showGlobalSearch"
      :aria-keyshortcuts="enableSearchShortcut ? 'Meta+K Control+K' : undefined"
      :aria-label="$t('header.globalSearch')"
      class="border-header-border! bg-header! text-header-muted-foreground hover:bg-header-accent! hover:text-header-foreground mr-1 hidden h-8 w-36 justify-between rounded-lg border px-2.5 font-normal shadow-none xl:flex"
      variant="outline"
      @click="searchOpen = true"
    >
      <span class="flex items-center gap-1.5 text-xs">
        <QinIcon class="size-4" icon="lucide:search" />
        {{ $t('header.search') }}
      </span>
      <KbdGroup v-if="enableSearchShortcut">
        <Kbd class="bg-header-accent text-header-muted-foreground">
          {{ shortcutLabels.primary }}
        </Kbd>
        <Kbd class="bg-header-accent text-header-muted-foreground">K</Kbd>
      </KbdGroup>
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
        :label="
          isFullscreen
            ? $t('header.exitFullscreen')
            : $t('header.enterFullscreen')
        "
        @click="toggleFullscreen"
      >
        <template #icon>
          <QinMorphIcon
            class="size-4.5"
            :icon="isFullscreen ? Minimize : ScanLine"
          />
        </template>
      </LayoutHeaderActionButton>
    </span>
    <span v-if="showLanguageToggle" class="hidden sm:inline-flex">
      <LayoutHeaderSelectMenu
        icon="lucide:languages"
        :label="$t('header.language')"
        :model-value="props.locale"
        :options="localeOptions"
        @update:model-value="handleLocaleSelect"
      />
    </span>
    <span v-if="showTimezone" class="hidden xl:inline-flex">
      <LayoutHeaderSelectMenu
        icon="lucide:clock-3"
        :label="$t('header.timezone')"
        :model-value="props.timezone"
        :options="localizedTimezoneOptions"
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
    <LayoutHeaderActionButton
      v-if="showPreferences"
      icon="lucide:settings"
      :label="$t('preferences.open')"
      @click="emit('preferences')"
    />
    <LayoutHeaderActionButton
      v-if="showThemeToggle"
      :label="dark ? $t('header.themeLight') : $t('header.themeDark')"
      @click="emit('themeToggle', $event)"
    >
      <template #icon>
        <QinMorphIcon class="size-[18px]" :icon="dark ? Sun : Moon" />
      </template>
    </LayoutHeaderActionButton>
    <LayoutUserMenu
      v-if="userName"
      :account="userAccount"
      :avatar="userAvatar"
      :description="userDescription"
      :email="userEmail"
      :lock-shortcut="
        enableLockShortcut ? `${shortcutLabels.alternate} L` : undefined
      "
      :logout-shortcut="
        enableLogoutShortcut ? `${shortcutLabels.alternate} Q` : undefined
      "
      :name="userName"
      :show-lock="showLockScreen"
      @lock="emit('lock')"
      @logout="emit('logout')"
      @profile="emit('profile')"
    />
  </div>

  <LayoutGlobalSearch
    v-model:open="searchOpen"
    :menus="menus"
    :shortcut-enabled="enableSearchShortcut"
    @select="emit('menuSelect', $event)"
  />
</template>

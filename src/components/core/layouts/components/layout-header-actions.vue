<script setup lang="ts">
import { computed, ref } from 'vue';
import { useFullscreen } from '@vueuse/core';
import { Minimize, Moon, ScanLine, Sun } from 'lucide';

import type { FrameworkMenu } from '../menu';
import type {
  WidgetKey,
  WidgetUserMenuKey,
} from '@/utils/preference/widget-layout';
import type { FrameworkNotification } from './layout-notification';
import { QinIcon, QinMorphIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { $t } from '@/locales';
import { isSupportedLocale, localeOptions } from '@/locales/constants';
import { getShortcutModifierLabels, timezoneOptions } from '@/utils/common';
import {
  WIDGET_USER_MENU_KEYS,
  normalizeWidgetOrder,
  normalizeWidgetUserMenu,
} from '@/utils/preference/widget-layout';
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
    order?: string[];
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
    userMenu?: string[];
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
    order: () => [],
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
    userMenu: () => [],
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

/** 布尔开关只控制是否启用，置为 false 的部件等价于完全隐藏。 */
function isWidgetEnabled(key: WidgetKey): boolean {
  switch (key) {
    case 'fullscreen': {
      return props.showFullscreen;
    }
    case 'globalSearch': {
      return props.showGlobalSearch;
    }
    case 'languageToggle': {
      return props.showLanguageToggle;
    }
    case 'notification': {
      return props.showNotification;
    }
    case 'preferences': {
      return props.showPreferences;
    }
    case 'refresh': {
      return props.showRefresh;
    }
    case 'themeToggle': {
      return props.showThemeToggle;
    }
    case 'timezone': {
      return props.showTimezone;
    }
  }
}

/** 只有可转移的部件才允许出现在用户下拉菜单里。 */
function isUserMenuWidget(key: WidgetKey): key is WidgetUserMenuKey {
  return WIDGET_USER_MENU_KEYS.some((item) => item === key);
}

/** 规范化后的渲染顺序：过滤未知 key、去重并按默认顺序补齐缺失项。 */
const orderedWidgets = computed(() => normalizeWidgetOrder(props.order));
/** 规范化后的用户菜单归属，未启用/不可转移的 key 会被忽略。 */
const userMenuKeys = computed(() => normalizeWidgetUserMenu(props.userMenu));
/** 实际可见的部件（先按 show 开关过滤，再按归属拆分）。 */
const visibleWidgets = computed(() =>
  orderedWidgets.value.filter((key) => isWidgetEnabled(key)),
);
/** 顶栏实际渲染顺序。 */
const headerWidgets = computed(() =>
  visibleWidgets.value.filter(
    (key) => !userMenuKeys.value.some((item) => item === key),
  ),
);
/** 收进用户下拉菜单的部件，顺序沿用顶栏顺序。 */
const userMenuWidgets = computed(() =>
  visibleWidgets.value.filter(
    (key): key is WidgetUserMenuKey =>
      isUserMenuWidget(key) && userMenuKeys.value.includes(key),
  ),
);

const userMenuWidgetIcons: Record<WidgetUserMenuKey, string> = {
  // fullscreen 与 themeToggle 使用 QinMorphIcon 渲染 lucide 图标，这里保留占位名称。
  fullscreen: 'lucide:maximize',
  globalSearch: 'lucide:search',
  preferences: 'lucide:settings',
  refresh: 'lucide:refresh-cw',
  themeToggle: 'lucide:sun',
};

const userMenuWidgetLabels = computed<Record<WidgetUserMenuKey, string>>(
  () => ({
    fullscreen: isFullscreen.value
      ? $t('header.exitFullscreen')
      : $t('header.enterFullscreen'),
    globalSearch: $t('header.globalSearch'),
    preferences: $t('preferences.open'),
    refresh: $t('header.refresh'),
    themeToggle: props.dark ? $t('header.themeLight') : $t('header.themeDark'),
  }),
);

/**
 * 用户菜单项的 select 事件只抛出无坐标的自定义事件，
 * 主题切换的圆形扩散过渡需要视口坐标，这里回退到视口中心。
 */
function toThemeToggleEvent(event: Event): MouseEvent {
  if (event instanceof MouseEvent) return event;
  return new MouseEvent('click', {
    clientX: Math.round(globalThis.innerWidth / 2),
    clientY: Math.round(globalThis.innerHeight / 2),
  });
}

function handleUserMenuWidget(key: WidgetUserMenuKey, event: Event): void {
  switch (key) {
    case 'fullscreen': {
      void toggleFullscreen();
      break;
    }
    case 'globalSearch': {
      searchOpen.value = true;
      break;
    }
    case 'preferences': {
      emit('preferences');
      break;
    }
    case 'refresh': {
      emit('refresh');
      break;
    }
    case 'themeToggle': {
      emit('themeToggle', toThemeToggleEvent(event));
      break;
    }
  }
}

function handleLocaleSelect(value: string): void {
  if (isSupportedLocale(value)) {
    emit('localeChange', value);
  }
}
</script>

<template>
  <div class="flex items-center gap-0.5">
    <template v-for="key in headerWidgets" :key="key">
      <Button
        v-if="key === 'globalSearch'"
        :aria-keyshortcuts="
          enableSearchShortcut ? 'Meta+K Control+K' : undefined
        "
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
      <span v-if="key === 'globalSearch'" class="xl:hidden">
        <LayoutHeaderActionButton
          icon="lucide:search"
          :label="$t('header.globalSearch')"
          @click="searchOpen = true"
        />
      </span>
      <span v-if="key === 'refresh'" class="hidden sm:inline-flex">
        <LayoutHeaderActionButton
          icon="lucide:refresh-cw"
          :label="$t('header.refresh')"
          @click="emit('refresh')"
        />
      </span>
      <span v-if="key === 'fullscreen'" class="hidden md:inline-flex">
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
      <span v-if="key === 'languageToggle'" class="hidden sm:inline-flex">
        <LayoutHeaderSelectMenu
          icon="lucide:languages"
          :label="$t('header.language')"
          :model-value="props.locale"
          :options="localeOptions"
          @update:model-value="handleLocaleSelect"
        />
      </span>
      <span v-if="key === 'timezone'" class="hidden xl:inline-flex">
        <LayoutHeaderSelectMenu
          icon="lucide:clock-3"
          :label="$t('header.timezone')"
          :model-value="props.timezone"
          :options="localizedTimezoneOptions"
          @update:model-value="emit('timezoneChange', $event)"
        />
      </span>
      <span v-if="key === 'notification'" class="hidden sm:inline-flex">
        <LayoutNotification
          :notifications="notifications"
          @mark-all-read="emit('notificationsRead')"
          @select="emit('notificationSelect', $event)"
        />
      </span>
      <LayoutHeaderActionButton
        v-if="key === 'preferences'"
        icon="lucide:settings"
        :label="$t('preferences.open')"
        @click="emit('preferences')"
      />
      <LayoutHeaderActionButton
        v-if="key === 'themeToggle'"
        :label="dark ? $t('header.themeLight') : $t('header.themeDark')"
        @click="emit('themeToggle', $event)"
      >
        <template #icon>
          <QinMorphIcon class="size-[18px]" :icon="dark ? Sun : Moon" />
        </template>
      </LayoutHeaderActionButton>
    </template>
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
    >
      <template v-if="userMenuWidgets.length > 0" #widgets>
        <DropdownMenuItem
          v-for="key in userMenuWidgets"
          :key="key"
          class="mb-3 rounded-md px-2 py-2 last:mb-0"
          @select="handleUserMenuWidget(key, $event)"
        >
          <QinMorphIcon
            v-if="key === 'fullscreen'"
            class="mr-0.5 size-4"
            :icon="isFullscreen ? Minimize : ScanLine"
          />
          <QinMorphIcon
            v-else-if="key === 'themeToggle'"
            class="mr-0.5 size-4"
            :icon="dark ? Sun : Moon"
          />
          <QinIcon
            v-else
            class="mr-0.5 size-4"
            :icon="userMenuWidgetIcons[key]"
          />
          {{ userMenuWidgetLabels[key] }}
        </DropdownMenuItem>
      </template>
    </LayoutUserMenu>
  </div>

  <LayoutGlobalSearch
    v-model:open="searchOpen"
    :menus="menus"
    :shortcut-enabled="enableSearchShortcut"
    @select="emit('menuSelect', $event)"
  />
</template>

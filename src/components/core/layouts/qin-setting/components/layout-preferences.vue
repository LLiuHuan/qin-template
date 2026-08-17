<script setup lang="ts">
import { computed } from 'vue';

import { Button } from '@/components/ui/button';
import { $t } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import {
  ContentCompactOptions,
  HeaderModeOptions,
  LayoutOptions,
  NavigationStyleOptions,
} from '@/utils/preference';
import LayoutPreview from './layout-preview.vue';
import SettingNumber from './setting-number.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';
import SettingToggle from './setting-toggle.vue';

defineOptions({ name: 'LayoutPreferences' });

const preferences = useSettingStore().preferences;
const contentPadding = computed({
  get: () => preferences.content.padding,
  set: (value: number) => {
    preferences.content.padding = value;
    preferences.content.paddingBottom = value;
    preferences.content.paddingLeft = value;
    preferences.content.paddingRight = value;
    preferences.content.paddingTop = value;
  },
});
const isFullContent = computed(
  () => preferences.layout.layout === LayoutOptions.Full,
);
const breadcrumbLayouts = new Set<string>([
  LayoutOptions.Left,
  LayoutOptions.LeftDual,
  LayoutOptions.TopLeft,
]);
const breadcrumbAvailable = computed(
  () =>
    preferences.header.enable &&
    breadcrumbLayouts.has(preferences.layout.layout),
);
const layouts = computed(
  () =>
    [
      {
        label: $t('setting.layoutVertical'),
        preview: 'sidebar',
        value: LayoutOptions.Left,
      },
      {
        label: $t('setting.layoutDual'),
        preview: 'sidebar-mixed',
        value: LayoutOptions.LeftDual,
      },
      {
        label: $t('setting.layoutHorizontal'),
        preview: 'header',
        value: LayoutOptions.Top,
      },
      {
        label: $t('setting.layoutSidebar'),
        preview: 'header-sidebar',
        value: LayoutOptions.TopLeft,
      },
      {
        label: $t('setting.layoutMixed'),
        preview: 'mixed',
        value: LayoutOptions.MixTopLeft,
      },
      {
        label: $t('setting.layoutMixedDual'),
        preview: 'header-mixed',
        value: LayoutOptions.MixTopLeftDual,
      },
      {
        label: $t('setting.contentFullscreen'),
        preview: 'full',
        value: LayoutOptions.Full,
      },
    ] as const,
);
const headerModes = computed(() => [
  { label: $t('setting.staticMode'), value: HeaderModeOptions.Static },
  { label: $t('setting.fixed'), value: HeaderModeOptions.Fixed },
  { label: $t('setting.autoMode'), value: HeaderModeOptions.Auto },
  { label: $t('setting.scrollMode'), value: HeaderModeOptions.AutoScroll },
]);
</script>

<template>
  <SettingSection :title="$t('setting.layout')">
    <div class="grid grid-cols-3 gap-x-3 gap-y-4 px-2">
      <Button
        v-for="item in layouts"
        :key="item.value"
        :aria-pressed="preferences.layout.layout === item.value"
        class="group h-auto flex-col items-stretch gap-0 rounded-md p-0 text-left font-normal whitespace-normal hover:bg-transparent"
        type="button"
        variant="ghost"
        @click="preferences.layout.layout = item.value"
      >
        <LayoutPreview
          :active="preferences.layout.layout === item.value"
          :type="item.preview"
        />
        <span
          :class="{
            'text-primary': preferences.layout.layout === item.value,
          }"
          class="mt-1.5 block text-center text-xs"
        >
          {{ item.label }}
        </span>
      </Button>
    </div>
  </SettingSection>

  <SettingSection :title="$t('setting.content')">
    <div class="grid grid-cols-2 gap-3 px-2">
      <Button
        v-for="item in [
          {
            label: $t('setting.wide'),
            preview: 'wide',
            value: ContentCompactOptions.Wide,
          },
          {
            label: $t('setting.compact'),
            preview: 'compact',
            value: ContentCompactOptions.Compact,
          },
        ]"
        :key="item.value"
        :aria-pressed="preferences.content.compact === item.value"
        class="group h-auto flex-col items-stretch gap-0 rounded-md p-0 font-normal whitespace-normal hover:bg-transparent"
        type="button"
        variant="ghost"
        @click="preferences.content.compact = item.value"
      >
        <LayoutPreview
          :active="preferences.content.compact === item.value"
          :type="item.preview as 'compact' | 'wide'"
        />
        <span class="mt-1.5 block text-center text-xs">{{ item.label }}</span>
      </Button>
    </div>
    <SettingNumber
      v-model="preferences.content.compactWidth"
      :disabled="preferences.content.compact !== ContentCompactOptions.Compact"
      :label="$t('setting.compactWidth')"
      :max="1600"
      :min="960"
      :step="20"
      unit="px"
    />
    <SettingNumber
      v-model="contentPadding"
      :label="$t('setting.contentPadding')"
      :max="40"
      :min="0"
      :step="4"
      unit="px"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.layoutSidebar')">
    <SettingSwitch
      v-model="preferences.sidebar.enable"
      :disabled="isFullContent"
      :label="$t('setting.showSidebar')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.draggable"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.draggableSidebar')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.collapsed"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.defaultCollapsed')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.mixedCollapse"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.mixedPrimaryCollapsed')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.extraFixed"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.fixedDualMenu')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.expandOnHover"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.hoverExpandSidebar')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.collapsedShowTitle"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.showSidebarTitle')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.autoActivateChild"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.autoActivateChild')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.collapsedButton"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.showCollapsedButton')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.fixedButton"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.showSidebarFixedButton')"
    />
    <SettingNumber
      v-model="preferences.sidebar.width"
      :disabled="isFullContent || !preferences.sidebar.enable"
      :label="$t('setting.sidebarWidth')"
      :max="320"
      :min="180"
      :step="4"
      unit="px"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.header')">
    <SettingSwitch
      v-model="preferences.header.enable"
      :disabled="isFullContent"
      :label="$t('setting.showHeader')"
    />
    <SettingToggle
      v-model="preferences.header.mode"
      :disabled="isFullContent"
      :label="$t('setting.headerMode')"
      :options="headerModes"
    />
    <SettingToggle
      v-model="preferences.header.menuAlign"
      :disabled="isFullContent"
      :label="$t('setting.headerPosition')"
      :options="[
        { label: $t('setting.left'), value: 'start' },
        { label: $t('setting.center'), value: 'center' },
        { label: $t('setting.right'), value: 'end' },
      ]"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.navigation')">
    <SettingToggle
      v-model="preferences.navigation.styleType"
      :disabled="isFullContent"
      :label="$t('setting.menuStyle')"
      :options="[
        {
          label: $t('setting.menuRounded'),
          value: NavigationStyleOptions.Rounded,
        },
        { label: $t('setting.plain'), value: NavigationStyleOptions.Plain },
      ]"
    />
    <SettingSwitch
      v-model="preferences.navigation.split"
      :disabled="isFullContent"
      :label="$t('setting.menuSplit')"
    />
    <SettingSwitch
      v-model="preferences.navigation.accordion"
      :disabled="isFullContent"
      :label="$t('setting.menuAccordion')"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.breadcrumb')">
    <SettingSwitch
      v-model="preferences.breadcrumb.enable"
      :disabled="!breadcrumbAvailable"
      :label="$t('setting.showBreadcrumb')"
    />
    <SettingToggle
      v-model="preferences.breadcrumb.styleType"
      :disabled="!breadcrumbAvailable || !preferences.breadcrumb.enable"
      :label="$t('setting.breadcrumbStyle')"
      :options="[
        { label: $t('setting.normal'), value: 'normal' },
        { label: $t('setting.background'), value: 'background' },
      ]"
    />
    <SettingSwitch
      v-model="preferences.breadcrumb.showIcon"
      :disabled="!breadcrumbAvailable || !preferences.breadcrumb.enable"
      :label="$t('setting.showIcon')"
    />
    <SettingSwitch
      v-model="preferences.breadcrumb.showHome"
      :disabled="!breadcrumbAvailable || !preferences.breadcrumb.enable"
      :label="$t('setting.showHome')"
    />
    <SettingSwitch
      v-model="preferences.breadcrumb.hideOnlyOne"
      :disabled="!breadcrumbAvailable || !preferences.breadcrumb.enable"
      :label="$t('setting.hideSingleBreadcrumb')"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.tabbar')">
    <SettingSwitch
      v-model="preferences.tabbar.enable"
      :disabled="isFullContent"
      :label="$t('setting.showTabbar')"
    />
    <SettingToggle
      v-model="preferences.tabbar.styleType"
      :disabled="isFullContent"
      :label="$t('setting.tabStyle')"
      :options="[
        { label: $t('setting.chrome'), value: 'chrome' },
        { label: $t('setting.card'), value: 'card' },
        { label: $t('setting.brisk'), value: 'brisk' },
        { label: $t('setting.plain'), value: 'plain' },
      ]"
    />
    <SettingSwitch
      v-model="preferences.tabbar.draggable"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.draggableTabs')"
    />
    <SettingSwitch
      v-model="preferences.tabbar.persist"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.persistTabs')"
    />
    <SettingSwitch
      v-model="preferences.tabbar.keepAlive"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.keepAlive')"
    />
    <SettingSwitch
      v-model="preferences.tabbar.visitHistory"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.visitHistory')"
    />
    <SettingNumber
      v-model="preferences.tabbar.maxCount"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.maxTabs')"
      :max="30"
      :min="0"
      :step="5"
    />
    <SettingSwitch
      v-model="preferences.tabbar.showIcon"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.showIcon')"
    />
    <SettingSwitch
      v-model="preferences.tabbar.showMaximize"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.showMaximize')"
    />
    <SettingSwitch
      v-model="preferences.tabbar.showRefresh"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.showRefresh')"
    />
    <SettingSwitch
      v-model="preferences.tabbar.showMore"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.moreMenu')"
    />
    <SettingSwitch
      v-model="preferences.tabbar.wheelable"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.wheelTabs')"
    />
    <SettingSwitch
      v-model="preferences.tabbar.middleClickToClose"
      :disabled="isFullContent || !preferences.tabbar.enable"
      :label="$t('setting.middleClickClose')"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.globalComponents')">
    <SettingSwitch
      v-model="preferences.widget.sidebarToggle"
      :label="$t('setting.sidebarToggle')"
    />
    <SettingSwitch
      v-model="preferences.widget.globalSearch"
      :label="$t('setting.globalSearch')"
    />
    <SettingSwitch
      v-model="preferences.widget.themeToggle"
      :label="$t('setting.themeButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.languageToggle"
      :label="$t('setting.languageButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.timezone"
      :label="$t('setting.timezoneButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.fullscreen"
      :label="$t('setting.fullScreenButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.refresh"
      :label="$t('setting.refreshButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.notification"
      :label="$t('setting.notificationButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.lockScreen"
      :label="$t('setting.lockScreenButton')"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.footer')">
    <SettingSwitch
      v-model="preferences.footer.enable"
      :disabled="isFullContent"
      :label="$t('setting.showFooter')"
    />
    <SettingSwitch
      v-model="preferences.footer.fixed"
      :disabled="isFullContent || !preferences.footer.enable"
      :label="$t('setting.fixedFooter')"
    />
  </SettingSection>

  <SettingSection
    v-if="preferences.copyright.settingShow"
    :title="$t('setting.copyright')"
  >
    <SettingSwitch
      v-model="preferences.copyright.enable"
      :label="$t('setting.showCopyright')"
    />
  </SettingSection>
</template>

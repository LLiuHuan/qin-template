<script setup lang="ts">
import { computed } from 'vue';

import { $t } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import {
  HeaderModeOptions,
  LayoutOptions,
  NavigationStyleOptions,
} from '@/utils/preference';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';
import SettingToggle from './setting-toggle.vue';

defineOptions({ name: 'HeaderNavigationSettings' });

const preferences = useSettingStore().preferences;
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
const headerModes = computed(() => [
  { label: $t('setting.staticMode'), value: HeaderModeOptions.Static },
  { label: $t('setting.fixed'), value: HeaderModeOptions.Fixed },
  { label: $t('setting.autoMode'), value: HeaderModeOptions.Auto },
  { label: $t('setting.scrollMode'), value: HeaderModeOptions.AutoScroll },
]);
</script>

<template>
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
</template>

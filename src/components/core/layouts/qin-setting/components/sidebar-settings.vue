<script setup lang="ts">
import { computed } from 'vue';

import { useSettingStore } from '@/store/modules/setting';
import SettingNumber from './setting-number.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';
import { useLayoutCapabilities } from './use-layout-capabilities';

defineOptions({ name: 'SidebarSettings' });

const preferences = useSettingStore().preferences;
const { hasDualSidebar, hasSidebar, hasStandardSidebar } =
  useLayoutCapabilities(() => preferences.layout.layout);
const sidebarAvailable = computed(
  () => hasSidebar.value && preferences.sidebar.enable,
);
</script>

<template>
  <SettingSection :title="$t('setting.layoutSidebar')">
    <SettingSwitch
      v-model="preferences.sidebar.enable"
      :disabled="!hasSidebar"
      :label="$t('setting.showSidebar')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.draggable"
      :disabled="!sidebarAvailable"
      :label="$t('setting.draggableSidebar')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.collapsed"
      :disabled="!sidebarAvailable || !hasStandardSidebar"
      :label="$t('setting.defaultCollapsed')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.mixedCollapse"
      :disabled="!sidebarAvailable || !hasDualSidebar"
      :label="$t('setting.mixedPrimaryCollapsed')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.extraFixed"
      :disabled="!sidebarAvailable || !hasDualSidebar"
      :label="$t('setting.fixedDualMenu')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.expandOnHover"
      :disabled="!sidebarAvailable || !hasStandardSidebar"
      :label="$t('setting.hoverExpandSidebar')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.collapsedShowTitle"
      :disabled="!sidebarAvailable || !hasStandardSidebar"
      :label="$t('setting.showSidebarTitle')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.autoActivateChild"
      :disabled="!sidebarAvailable"
      :label="$t('setting.autoActivateChild')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.collapsedButton"
      :disabled="!sidebarAvailable"
      :label="$t('setting.showCollapsedButton')"
    />
    <SettingSwitch
      v-model="preferences.sidebar.fixedButton"
      :disabled="!sidebarAvailable || !hasDualSidebar"
      :label="$t('setting.showSidebarFixedButton')"
    />
    <SettingNumber
      v-model="preferences.sidebar.width"
      :disabled="!sidebarAvailable"
      :label="$t('setting.sidebarWidth')"
      :max="320"
      :min="180"
      :step="4"
    />
  </SettingSection>
</template>

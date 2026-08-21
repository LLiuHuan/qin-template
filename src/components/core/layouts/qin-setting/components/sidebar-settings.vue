<script setup lang="ts">
import { computed } from 'vue';

import { useSettingStore } from '@/store/modules/setting';
import { LayoutOptions } from '@/utils/preference';
import SettingNumber from './setting-number.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';

defineOptions({ name: 'SidebarSettings' });

const preferences = useSettingStore().preferences;
const isFullContent = computed(
  () => preferences.layout.layout === LayoutOptions.Full,
);
</script>

<template>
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
    />
  </SettingSection>
</template>

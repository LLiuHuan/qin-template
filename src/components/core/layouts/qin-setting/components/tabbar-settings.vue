<script setup lang="ts">
import { computed } from 'vue';

import { useSettingStore } from '@/store/modules/setting';
import SettingNumber from './setting-number.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';
import SettingToggle from './setting-toggle.vue';
import { useLayoutCapabilities } from './use-layout-capabilities';

defineOptions({ name: 'TabbarSettings' });

const preferences = useSettingStore().preferences;
const { isFullContent } = useLayoutCapabilities(
  () => preferences.layout.layout,
);
const tabbarAvailable = computed(
  () => !isFullContent.value && preferences.tabbar.enable,
);
</script>

<template>
  <SettingSection :title="$t('setting.tabbar')">
    <SettingSwitch
      v-model="preferences.tabbar.enable"
      :disabled="isFullContent"
      :label="$t('setting.showTabbar')"
    />
    <SettingToggle
      v-model="preferences.tabbar.styleType"
      :disabled="!tabbarAvailable"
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
</template>

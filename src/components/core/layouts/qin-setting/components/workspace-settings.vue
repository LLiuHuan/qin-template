<script setup lang="ts">
import { computed } from 'vue';

import { useSettingStore } from '@/store/modules/setting';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';
import SettingToggle from './setting-toggle.vue';
import { useLayoutCapabilities } from './use-layout-capabilities';

defineOptions({ name: 'WorkspaceSettings' });

const preferences = useSettingStore().preferences;
const { hasStandardSidebar, isFullContent } = useLayoutCapabilities(
  () => preferences.layout.layout,
);
const headerWidgetsAvailable = computed(
  () => !isFullContent.value && preferences.header.enable,
);
const sidebarToggleAvailable = computed(
  () =>
    headerWidgetsAvailable.value &&
    hasStandardSidebar.value &&
    preferences.sidebar.enable &&
    preferences.sidebar.collapsedButton,
);
</script>

<template>
  <SettingSection :title="$t('setting.globalComponents')">
    <SettingToggle
      v-model="preferences.app.preferencesButtonPosition"
      :label="$t('setting.preferencesEntry')"
      :options="[
        {
          label: $t('setting.preferencesEntryFloating'),
          value: 'floating',
        },
        {
          label: $t('setting.preferencesEntryHeader'),
          value: 'header',
        },
      ]"
    />
    <SettingSwitch
      v-model="preferences.widget.sidebarToggle"
      :disabled="!sidebarToggleAvailable"
      :label="$t('setting.sidebarToggle')"
    />
    <SettingSwitch
      v-model="preferences.widget.globalSearch"
      :disabled="!headerWidgetsAvailable"
      :label="$t('setting.globalSearch')"
    />
    <SettingSwitch
      v-model="preferences.widget.themeToggle"
      :disabled="!headerWidgetsAvailable"
      :label="$t('setting.themeButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.languageToggle"
      :disabled="!headerWidgetsAvailable"
      :label="$t('setting.languageButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.timezone"
      :disabled="!headerWidgetsAvailable"
      :label="$t('setting.timezoneButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.fullscreen"
      :disabled="!headerWidgetsAvailable"
      :label="$t('setting.fullScreenButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.refresh"
      :disabled="!headerWidgetsAvailable"
      :label="$t('setting.refreshButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.notification"
      :disabled="!headerWidgetsAvailable"
      :label="$t('setting.notificationButton')"
    />
    <SettingSwitch
      v-model="preferences.widget.lockScreen"
      :disabled="!headerWidgetsAvailable"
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

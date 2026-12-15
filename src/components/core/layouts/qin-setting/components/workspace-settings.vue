<script setup lang="ts">
import { computed } from 'vue';

import { useSettingStore } from '@/store/modules/setting';
import { Input } from '@/components/ui/input';
import SettingItem from './setting-item.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';
import SettingToggle from './setting-toggle.vue';
import { useLayoutCapabilities } from './use-layout-capabilities';
import WidgetOrderList from './widget-order-list.vue';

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

  <SettingSection :title="$t('setting.widgetLayout')">
    <WidgetOrderList
      v-model:order="preferences.widget.order"
      v-model:user-menu="preferences.widget.userMenu"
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
    <!-- 公司、年份、备案号都在同一区块内维护，页脚按字段是否填写决定渲染内容。 -->
    <SettingItem
      v-if="preferences.copyright.enable"
      :label="$t('setting.copyrightCompanyName')"
    >
      <Input
        v-model="preferences.copyright.companyName"
        :aria-label="$t('setting.copyrightCompanyName')"
        class="h-8 w-40 text-xs"
        maxlength="40"
      />
    </SettingItem>
    <SettingItem
      v-if="preferences.copyright.enable"
      :label="$t('setting.copyrightDate')"
    >
      <Input
        v-model="preferences.copyright.date"
        :aria-label="$t('setting.copyrightDate')"
        class="h-8 w-40 text-xs"
        maxlength="20"
      />
    </SettingItem>
    <SettingItem
      v-if="preferences.copyright.enable"
      :label="$t('setting.copyrightCompanySiteLink')"
    >
      <Input
        v-model="preferences.copyright.companySiteLink"
        :aria-label="$t('setting.copyrightCompanySiteLink')"
        class="h-8 w-40 text-xs"
        placeholder="https://"
      />
    </SettingItem>
    <SettingItem
      v-if="preferences.copyright.enable"
      :label="$t('setting.copyrightIcp')"
    >
      <Input
        v-model="preferences.copyright.icp"
        :aria-label="$t('setting.copyrightIcp')"
        class="h-8 w-40 text-xs"
        maxlength="60"
        :placeholder="$t('setting.copyrightIcpPlaceholder')"
      />
    </SettingItem>
    <SettingItem
      v-if="preferences.copyright.enable"
      :label="$t('setting.copyrightIcpLink')"
    >
      <Input
        v-model="preferences.copyright.icpLink"
        :aria-label="$t('setting.copyrightIcpLink')"
        class="h-8 w-40 text-xs"
        placeholder="https://beian.miit.gov.cn/"
      />
    </SettingItem>
  </SettingSection>
</template>

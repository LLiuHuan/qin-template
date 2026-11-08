<script setup lang="ts">
import { computed } from 'vue';

import { useSettingStore } from '@/store/modules/setting';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';
import { getShortcutModifierLabels } from '@/utils/common';
import SettingItem from './setting-item.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';

defineOptions({ name: 'ShortcutSettings' });

const preferences = useSettingStore().preferences;
const shortcutLabels = getShortcutModifierLabels();
const shortcutItems = computed(() => [
  {
    key: 'globalSearch' as const,
    keys: [shortcutLabels.primary, 'K'],
    label: $t('setting.globalSearch'),
  },
  {
    key: 'globalPreferences' as const,
    keys: [shortcutLabels.primary, ','],
    label: $t('setting.shortcutPreferences'),
  },
  {
    key: 'globalLogout' as const,
    keys: [shortcutLabels.alternate, 'Q'],
    label: $t('setting.shortcutLogout'),
  },
  {
    key: 'globalLockScreen' as const,
    keys: [shortcutLabels.alternate, 'L'],
    label: $t('header.lockScreen'),
  },
  {
    key: 'globalEscape' as const,
    keys: ['Esc'],
    label: $t('setting.shortcutClose'),
  },
]);
</script>

<template>
  <SettingSection :title="$t('setting.shortcuts')">
    <SettingSwitch
      v-model="preferences.shortcutKeys.enable"
      :label="$t('setting.enableShortcuts')"
    />
    <SettingItem
      v-for="item in shortcutItems"
      :key="item.key"
      :disabled="!preferences.shortcutKeys.enable"
      :label="item.label"
    >
      <div class="flex items-center gap-2">
        <KbdGroup>
          <Kbd v-for="key in item.keys" :key="key">{{ key }}</Kbd>
        </KbdGroup>
        <Switch
          v-model="preferences.shortcutKeys[item.key]"
          :disabled="!preferences.shortcutKeys.enable"
          :aria-label="item.label"
        />
      </div>
    </SettingItem>
  </SettingSection>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useSettingStore } from '@/store/modules/setting';
import { Switch } from '@/components/ui/switch';
import { $t } from '@/locales';
import SettingItem from './setting-item.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';

defineOptions({ name: 'ShortcutSettings' });

const preferences = useSettingStore().preferences;
const shortcutItems = computed(() => [
  {
    key: 'globalSearch' as const,
    keys: ['⌘', 'K'],
    label: $t('setting.globalSearch'),
  },
  {
    key: 'globalPreferences' as const,
    keys: ['⌘', ','],
    label: $t('setting.shortcutPreferences'),
  },
  {
    key: 'globalLogout' as const,
    keys: ['⌥', 'Q'],
    label: $t('setting.shortcutLogout'),
  },
  {
    key: 'globalLockScreen' as const,
    keys: ['⌥', 'L'],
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
      <div class="flex items-center gap-1">
        <kbd
          v-for="key in item.keys"
          :key="key"
          class="border-border bg-muted min-w-6 rounded border px-1.5 py-0.5 text-center text-[11px] shadow-xs"
        >
          {{ key }}
        </kbd>
        <Switch
          v-model="preferences.shortcutKeys[item.key]"
          :disabled="!preferences.shortcutKeys.enable"
          :aria-label="item.label"
        />
      </div>
    </SettingItem>
  </SettingSection>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { $t } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { ThemeColorPresets, ThemeModeOptions } from '@/utils/preference';
import SettingNumber from './setting-number.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';
import SettingToggle from './setting-toggle.vue';

defineOptions({ name: 'AppearanceSettings' });

const settingStore = useSettingStore();
const preferences = settingStore.preferences;
const modes = computed(() => [
  {
    icon: 'lucide:sun',
    label: $t('setting.light'),
    value: ThemeModeOptions.Light,
  },
  {
    icon: 'lucide:moon',
    label: $t('setting.dark'),
    value: ThemeModeOptions.Dark,
  },
  {
    icon: 'lucide:monitor',
    label: $t('setting.autoMode'),
    value: ThemeModeOptions.Auto,
  },
]);
const radiusOptions = [
  { label: '0', value: '0' },
  { label: '0.25', value: '0.25' },
  { label: '0.5', value: '0.5' },
  { label: '0.75', value: '0.75' },
  { label: '1', value: '1' },
];
</script>

<template>
  <SettingSection :title="$t('setting.theme')">
    <div class="grid grid-cols-3 gap-3 px-2">
      <Button
        v-for="mode in modes"
        :key="mode.value"
        :class="
          preferences.theme.mode === mode.value
            ? 'border-primary bg-primary/5 text-primary shadow-sm'
            : 'border-border hover:border-primary/50 hover:bg-accent-hover/55'
        "
        :aria-pressed="preferences.theme.mode === mode.value"
        class="group h-20 flex-col gap-2 whitespace-normal transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out hover:shadow-md active:scale-[0.98]"
        type="button"
        variant="outline"
        @click="preferences.theme.mode = mode.value"
      >
        <QinIcon :icon="mode.icon" class="size-5" />
        <span class="text-xs">{{ mode.label }}</span>
      </Button>
    </div>
    <div class="mt-2">
      <SettingSwitch
        v-model="preferences.theme.semiDarkSidebar"
        :label="$t('setting.darkSidebar')"
      />
      <SettingSwitch
        v-model="preferences.theme.semiDarkSidebarSub"
        :label="$t('setting.darkSubSidebar')"
      />
      <SettingSwitch
        v-model="preferences.theme.semiDarkHeader"
        :label="$t('setting.darkHeader')"
      />
    </div>
  </SettingSection>

  <SettingSection :title="$t('setting.inbuiltTheme')">
    <div class="grid grid-cols-2 gap-3 px-2">
      <Button
        v-for="color in ThemeColorPresets"
        :key="color.value"
        :class="
          preferences.theme.primaryColor === color.value
            ? 'border-primary bg-primary/5 ring-primary/15 ring-2'
            : 'border-border hover:border-primary/50 hover:bg-accent-hover/55'
        "
        :aria-pressed="preferences.theme.primaryColor === color.value"
        class="group h-10 justify-start gap-2 px-3 text-left text-xs font-normal transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out hover:shadow-sm active:scale-[0.99]"
        type="button"
        variant="outline"
        @click="preferences.theme.primaryColor = color.value"
      >
        <span
          :style="{ backgroundColor: color.value }"
          class="size-4 rounded-sm shadow-sm transition-transform duration-200 group-hover:scale-110"
        />
        <span class="min-w-0 flex-1 truncate">{{ $t(color.label) }}</span>
        <QinIcon
          :class="
            preferences.theme.primaryColor === color.value
              ? 'scale-100 opacity-100'
              : 'scale-75 opacity-0'
          "
          class="text-primary size-3.5 shrink-0 transition-[opacity,transform] duration-150"
          icon="lucide:check"
        />
      </Button>
    </div>
    <label
      class="hover:bg-accent-hover/55 mx-2 mt-3 flex cursor-pointer items-center justify-between rounded-md px-2 py-2.5 text-sm transition-colors duration-200"
    >
      {{ $t('setting.customColor') }}
      <Input
        v-model="preferences.theme.primaryColor"
        :aria-label="$t('setting.customThemeColor')"
        class="size-7 cursor-pointer border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
        type="color"
      />
    </label>
  </SettingSection>

  <SettingSection :title="$t('setting.borderRadius')">
    <SettingToggle
      v-model="preferences.theme.radius"
      :options="radiusOptions"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.fontSize')">
    <SettingNumber
      v-model="preferences.theme.fontSize"
      :label="$t('setting.rootFontSize')"
      :max="22"
      :min="15"
      unit="px"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.other')">
    <SettingSwitch
      v-model="preferences.theme.simpleMode"
      :label="$t('setting.simpleMode')"
    />
    <SettingSwitch
      v-model="preferences.accessibility.colorWeakMode"
      :label="$t('setting.colorWeak')"
    />
    <SettingSwitch
      v-model="preferences.accessibility.colorGrayMode"
      :label="$t('setting.colorGray')"
    />
  </SettingSection>
</template>

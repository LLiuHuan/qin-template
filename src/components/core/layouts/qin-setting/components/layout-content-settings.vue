<script setup lang="ts">
import { computed } from 'vue';

import { Button } from '@/components/ui/button';
import { $t } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { ContentCompactOptions, LayoutOptions } from '@/utils/preference';
import LayoutPreview from './layout-preview.vue';
import SettingNumber from './setting-number.vue';
import SettingSection from './setting-section.vue';

defineOptions({ name: 'LayoutContentSettings' });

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
            'text-primary-text': preferences.layout.layout === item.value,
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
    />
    <SettingNumber
      v-model="contentPadding"
      :label="$t('setting.contentPadding')"
      :max="40"
      :min="0"
      :step="4"
    />
  </SettingSection>
</template>

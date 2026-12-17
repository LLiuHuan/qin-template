<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { $t } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { pickContrastForeground, resolveAccessibleColor } from '@/utils/common';
import { ThemeColorPresets, ThemeModeOptions } from '@/utils/preference';
import SettingNumber from './setting-number.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';
import SettingToggle from './setting-toggle.vue';
import { useLayoutCapabilities } from './use-layout-capabilities';

defineOptions({ name: 'AppearanceSettings' });

const settingStore = useSettingStore();
const preferences = settingStore.preferences;
const { hasDualSidebar, hasSidebar, isFullContent } = useLayoutCapabilities(
  () => preferences.layout.layout,
);
const customColor = ref<string>(preferences.theme.primaryColor);
let colorPreviewFrame: number | undefined;
let colorPreviewCleanupFrame: number | undefined;

function isHexColor(value: string): value is `#${string}` {
  return /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value);
}

/**
 * 主色预览要把「填充、前景、主色文本、聚焦环」一起写进 DOM，才算完整的一帧预览。
 * 这四个值的派生规则与 setting store 的 applyStaticAppearance / resolveRingColor 一致，
 * 只是预览绕过 Pinia、直接写 CSS 变量；漏写前景或主色文本，拖动过程中浅色主色上的
 * 文字与图标就会短暂沿用旧值。
 */
function applyPrimaryColorVariables(value: string): void {
  const root = document.documentElement;
  const background = settingStore.isDark ? '#161618' : '#ffffff';
  const foreground = pickContrastForeground(value);
  root.style.setProperty('--primary', value);
  root.style.setProperty('--primary-foreground', foreground);
  root.style.setProperty(
    '--primary-text',
    resolveAccessibleColor(value, background, 4.5),
  );
  root.style.setProperty('--sidebar-primary', value);
  root.style.setProperty('--sidebar-primary-foreground', foreground);
  root.style.setProperty('--ring', resolveAccessibleColor(value, background));
}

/**
 * 颜色拖动只在浏览器绘制帧内更新 CSS 变量，不直接写 Pinia。
 * 这样既能保持实时预览，也不会在每个 pointermove 上序列化全部偏好设置。
 */
function previewCustomColor(value: string): void {
  if (!isHexColor(value)) return;
  const root = document.documentElement;
  root.classList.add('theme-color-previewing');
  if (colorPreviewFrame) cancelAnimationFrame(colorPreviewFrame);
  colorPreviewFrame = requestAnimationFrame(() => {
    applyPrimaryColorVariables(value);
  });
}

/** 交互结束后才持久化最终颜色，并在下一帧恢复正常过渡。 */
function commitCustomColor(value: string): void {
  if (!isHexColor(value)) return;
  customColor.value = value;
  if (preferences.theme.primaryColor !== value) {
    preferences.theme.primaryColor = value;
  }
  if (colorPreviewCleanupFrame) cancelAnimationFrame(colorPreviewCleanupFrame);
  colorPreviewCleanupFrame = requestAnimationFrame(() => {
    document.documentElement.classList.remove('theme-color-previewing');
  });
}

watch(customColor, (value) => {
  /* 预设色已由 Store 同步到 DOM，无需进入拖动预览状态。 */
  if (value === preferences.theme.primaryColor) return;
  previewCustomColor(value);
});
watch(
  () => preferences.theme.primaryColor,
  (value) => {
    customColor.value = value;
  },
);

onBeforeUnmount(() => {
  if (colorPreviewFrame) cancelAnimationFrame(colorPreviewFrame);
  if (colorPreviewCleanupFrame) cancelAnimationFrame(colorPreviewCleanupFrame);
  const root = document.documentElement;
  root.classList.remove('theme-color-previewing');
  applyPrimaryColorVariables(preferences.theme.primaryColor);
});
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
            ? 'border-primary bg-primary/5 text-primary-text'
            : 'border-border hover:border-primary/40'
        "
        :aria-pressed="preferences.theme.mode === mode.value"
        class="hover:bg-background h-20 flex-col gap-2 whitespace-normal transition-colors duration-200"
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
        :disabled="!hasSidebar || !preferences.sidebar.enable"
        :label="$t('setting.darkSidebar')"
      />
      <SettingSwitch
        v-model="preferences.theme.semiDarkSidebarSub"
        :disabled="!hasDualSidebar || !preferences.sidebar.enable"
        :label="$t('setting.darkSubSidebar')"
      />
      <SettingSwitch
        v-model="preferences.theme.semiDarkHeader"
        :disabled="isFullContent || !preferences.header.enable"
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
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/40'
        "
        :aria-pressed="preferences.theme.primaryColor === color.value"
        class="hover:bg-background h-10 justify-start gap-2 px-3 text-left text-xs font-normal transition-colors duration-200"
        type="button"
        variant="outline"
        @click="preferences.theme.primaryColor = color.value"
      >
        <span
          :style="{ backgroundColor: color.value }"
          class="size-4 rounded-sm"
        />
        <span class="min-w-0 flex-1 truncate">{{ $t(color.label) }}</span>
        <QinIcon
          :class="
            preferences.theme.primaryColor === color.value
              ? 'scale-100 opacity-100'
              : 'scale-75 opacity-0'
          "
          class="text-primary-text size-3.5 shrink-0 transition-[opacity,transform] duration-150"
          icon="lucide:check"
        />
      </Button>
    </div>
    <div
      class="hover:bg-accent-hover/55 mx-2 mt-3 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 text-sm transition-colors duration-200"
    >
      <span>{{ $t('setting.customColor') }}</span>
      <ColorPicker
        v-model="customColor"
        :label="$t('setting.customThemeColor')"
        @value-commit="commitCustomColor"
      />
    </div>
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

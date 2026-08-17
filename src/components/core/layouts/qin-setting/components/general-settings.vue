<script setup lang="ts">
import { useSettingStore } from '@/store/modules/setting';
import { TransitionPresets } from '@/utils/preference';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import SettingItem from './setting-item.vue';
import SettingNumber from './setting-number.vue';
import SettingSection from './setting-section.vue';
import SettingSwitch from './setting-switch.vue';
import SettingToggle from './setting-toggle.vue';

defineOptions({ name: 'GeneralSettings' });

const preferences = useSettingStore().preferences;
const localeOptions = [
  { label: '简体中文', value: 'zh-CN' },
  { label: 'English', value: 'en-US' },
] as const;
const timezoneOptions = [
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Europe/London',
  'America/New_York',
] as const;
</script>

<template>
  <SettingSection :title="$t('setting.global')">
    <SettingItem :label="$t('setting.language')">
      <Select v-model="preferences.app.locale">
        <SelectTrigger
          :aria-label="$t('setting.language')"
          class="w-36 text-xs"
          size="sm"
        >
          <SelectValue :placeholder="$t('setting.selectLanguage')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="option in localeOptions"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </SelectItem>
        </SelectContent>
      </Select>
    </SettingItem>
    <SettingItem :label="$t('setting.timezone')">
      <Select v-model="preferences.app.timezone">
        <SelectTrigger
          :aria-label="$t('setting.timezone')"
          class="w-40 text-xs"
          size="sm"
        >
          <SelectValue :placeholder="$t('setting.selectTimezone')" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem
            v-for="timezone in timezoneOptions"
            :key="timezone"
            :value="timezone"
          >
            {{ timezone }}
          </SelectItem>
        </SelectContent>
      </Select>
    </SettingItem>
    <SettingSwitch
      v-model="preferences.app.dynamicTitle"
      :label="$t('setting.dynamicTitle')"
    />
    <SettingSwitch
      v-model="preferences.app.watermark"
      :label="$t('setting.watermark')"
    />
    <SettingItem
      v-if="preferences.app.watermark"
      :label="$t('setting.watermarkContent')"
    >
      <Input
        v-model="preferences.app.watermarkContent"
        :aria-label="$t('setting.watermarkContent')"
        class="h-8 w-36 text-xs"
        maxlength="30"
      />
    </SettingItem>
    <SettingSwitch
      v-model="preferences.app.enableCheckUpdates"
      :label="$t('setting.checkUpdates')"
    />
    <SettingNumber
      v-model="preferences.app.checkUpdatesInterval"
      :disabled="!preferences.app.enableCheckUpdates"
      :label="$t('setting.updateInterval')"
      :max="60"
      :min="1"
      :unit="$t('setting.minutes')"
    />
    <SettingSwitch
      v-model="preferences.app.enableCopyPreferences"
      :label="$t('setting.copyPreferences')"
    />
  </SettingSection>

  <SettingSection :title="$t('setting.animation')">
    <SettingSwitch
      v-model="preferences.transition.progress"
      :label="$t('setting.pageProgress')"
    />
    <SettingSwitch
      v-model="preferences.transition.loading"
      :label="$t('setting.pageLoading')"
    />
    <SettingSwitch
      v-model="preferences.transition.enable"
      :label="$t('setting.pageTransition')"
    />
    <SettingToggle
      v-model="preferences.transition.name"
      :label="$t('setting.animationEffect')"
      :options="[
        { label: $t('setting.fadeSlide'), value: TransitionPresets.FadeSlide },
        { label: $t('setting.fade'), value: TransitionPresets.Fade },
        { label: $t('setting.fadeDown'), value: TransitionPresets.FadeDown },
        { label: $t('setting.fadeScale'), value: TransitionPresets.FadeScale },
      ]"
    />
  </SettingSection>
</template>

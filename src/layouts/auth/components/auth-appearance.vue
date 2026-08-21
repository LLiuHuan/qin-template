<script setup lang="ts">
import { computed } from 'vue';

import { QinIcon } from '@/components/core/base';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { $t } from '@/locales';
import { useSettingStore } from '@/store/modules/setting';
import { ThemeColorPresets, ThemeModeOptions } from '@/utils/preference';
import { runThemeTransition } from '@/utils/ui/theme-transition';

defineOptions({ name: 'AuthAppearance' });

const settingStore = useSettingStore();
const preferences = settingStore.preferences;
const currentColor = computed(() => preferences.theme.primaryColor);
const currentLocale = computed(() => preferences.app.locale);
const currentAuthLayout = computed(() => preferences.app.authPageLayout);
const localeOptions = [
  { label: '简体中文', value: 'zh-CN' },
  { label: 'English', value: 'en-US' },
] as const;
const authLayoutOptions = computed(
  () =>
    [
      {
        icon: 'lucide:panel-left',
        label: $t('auth.layoutLeft'),
        value: 'panel-left',
      },
      {
        icon: 'lucide:panel-top',
        label: $t('auth.layoutCenter'),
        value: 'panel-center',
      },
      {
        icon: 'lucide:panel-right',
        label: $t('auth.layoutRight'),
        value: 'panel-right',
      },
    ] as const,
);

function selectAuthLayout(value: unknown): void {
  if (
    typeof value !== 'string' ||
    !['panel-left', 'panel-center', 'panel-right'].includes(value)
  )
    return;
  settingStore.patchPreferences({
    app: {
      authPageLayout: value as typeof preferences.app.authPageLayout,
    },
  });
}

function selectThemeColor(color: string): void {
  settingStore.patchPreferences({
    theme: { primaryColor: `#${color.replace('#', '')}` },
  });
}

function selectLocale(locale: (typeof localeOptions)[number]['value']): void {
  settingStore.patchPreferences({ app: { locale } });
}

/** 登录页沿用框架的圆形扩散动画，切换结果会同步保存到偏好设置。 */
function toggleTheme(event: MouseEvent): void {
  const targetDark = !settingStore.isDark;
  void runThemeTransition(event, targetDark, () => {
    settingStore.patchPreferences({
      theme: {
        mode: targetDark ? ThemeModeOptions.Dark : ThemeModeOptions.Light,
      },
    });
  });
}
</script>

<template>
  <div class="auth-appearance-bar flex items-center gap-1">
    <div class="auth-color-picker group relative hidden size-8 sm:flex">
      <div
        class="auth-color-options absolute right-0 z-0 flex items-center gap-1 rounded-full py-1 pr-9 pl-1"
      >
        <button
          v-for="(preset, index) in ThemeColorPresets"
          :key="preset.value"
          :aria-label="$t(preset.label)"
          :aria-pressed="currentColor === preset.value"
          class="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full"
          :style="{ '--auth-color-index': index }"
          type="button"
          @click="selectThemeColor(preset.value)"
        >
          <span
            class="grid size-5 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.35)] transition-transform hover:scale-110"
            :style="{ backgroundColor: preset.value }"
          >
            <QinIcon
              v-if="currentColor === preset.value"
              class="size-3 text-white"
              icon="lucide:check"
            />
          </span>
        </button>
      </div>

      <Button
        :aria-label="$t('auth.themeColor')"
        class="auth-palette-trigger text-muted-foreground hover:bg-accent hover:text-primary relative z-10 size-8 rounded-full shadow-none"
        size="icon"
        variant="ghost"
      >
        <QinIcon class="size-4.5" icon="ri:palette-line" />
      </Button>
    </div>

    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button
          :aria-label="$t('auth.layout')"
          class="text-muted-foreground hover:bg-accent hover:text-foreground hidden size-8 rounded-full shadow-none md:inline-flex"
          size="icon"
          variant="ghost"
        >
          <QinIcon
            class="size-4.5"
            :icon="
              currentAuthLayout === 'panel-left'
                ? 'lucide:panel-left'
                : currentAuthLayout === 'panel-center'
                  ? 'lucide:panel-top'
                  : 'lucide:panel-right'
            "
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="min-w-44" :side-offset="8">
        <DropdownMenuLabel>{{ $t('auth.layout') }}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          :model-value="currentAuthLayout"
          @update:model-value="selectAuthLayout"
        >
          <DropdownMenuRadioItem
            v-for="option in authLayoutOptions"
            :key="option.value"
            :value="option.value"
          >
            <QinIcon class="size-4" :icon="option.icon" />
            {{ option.label }}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>

    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button
          :aria-label="$t('header.language')"
          class="text-muted-foreground hover:bg-accent hover:text-foreground size-8 rounded-full shadow-none"
          size="icon"
          variant="ghost"
        >
          <QinIcon class="size-4.5" icon="lucide:languages" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="min-w-44" :side-offset="8">
        <DropdownMenuLabel>{{ $t('header.language') }}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          v-for="option in localeOptions"
          :key="option.value"
          class="justify-between"
          @select="selectLocale(option.value)"
        >
          <span>{{ option.label }}</span>
          <QinIcon
            v-if="currentLocale === option.value"
            class="text-primary size-4"
            icon="lucide:check"
          />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>

    <Button
      :aria-label="
        settingStore.isDark ? $t('header.themeLight') : $t('header.themeDark')
      "
      class="auth-theme-toggle text-muted-foreground hover:bg-accent hover:text-foreground size-8 rounded-full shadow-none"
      :data-dark="settingStore.isDark"
      size="icon"
      variant="ghost"
      @click="toggleTheme"
    >
      <span class="auth-theme-icon">
        <QinIcon
          class="size-4.5"
          :icon="settingStore.isDark ? 'ri:sun-fill' : 'ri:moon-line'"
        />
      </span>
    </Button>
  </div>
</template>

<style scoped>
.auth-color-options {
  pointer-events: none;
  border: 1px solid color-mix(in srgb, var(--border) 72%, transparent);
  background: color-mix(in srgb, var(--background) 78%, transparent);
  box-shadow: 0 8px 24px rgb(15 23 42 / 10%);
  opacity: 0;
  backdrop-filter: blur(14px) saturate(1.18);
  transform: translateX(10px);
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}

:global(.dark) .auth-color-options {
  border-color: color-mix(in srgb, white 8%, transparent);
  background: color-mix(in srgb, var(--accent) 82%, transparent);
  box-shadow: 0 10px 28px rgb(0 0 0 / 24%);
}

.auth-color-options > button {
  opacity: 0;
  transform: translateX(18px) scale(0.82);
  transition:
    opacity 0.25s ease,
    transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  transition-delay: calc(var(--auth-color-index, 0) * 35ms);
}

.auth-color-picker:hover .auth-color-options,
.auth-color-picker:focus-within .auth-color-options {
  pointer-events: auto;
  opacity: 1;
  transform: translateX(0);
}

.auth-color-picker:hover .auth-color-options > button,
.auth-color-picker:focus-within .auth-color-options > button {
  opacity: 1;
  transform: translateX(0) scale(1);
}

.auth-color-picker:hover .auth-palette-trigger,
.auth-color-picker:focus-within .auth-palette-trigger {
  color: var(--primary);
}

.auth-theme-icon {
  display: grid;
  width: 22px;
  height: 22px;
  place-items: center;
  border-radius: 50%;
  transition: transform 0.22s ease;
}

.auth-theme-toggle:hover .auth-theme-icon {
  transform: rotate(12deg) scale(1.06);
}

.auth-theme-toggle[data-dark='true']:hover .auth-theme-icon {
  transform: rotate(-20deg) scale(1.06);
}

@media (prefers-reduced-motion: reduce) {
  .auth-theme-icon {
    transition: none;
  }
}
</style>

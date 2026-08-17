import { computed, onScopeDispose, reactive, ref, watch } from 'vue';
import { defineStore } from 'pinia';

import type { PreferenceType } from '@/utils/preference';
import { storagePrefix } from '@/utils/storage';
import { PreferenceDefaults, ThemeModeOptions } from '@/utils/preference';

type PreferenceSection = keyof PreferenceType;
type PreferencePatch = {
  [K in PreferenceSection]?: Partial<PreferenceType[K]>;
};

/** 深拷贝默认值，避免重置时修改默认配置对象本身。 */
function createDefaultPreferences(): PreferenceType {
  return structuredClone(PreferenceDefaults);
}

export const useSettingStore = defineStore(
  'settingStore',
  () => {
    const preferences = reactive<PreferenceType>(createDefaultPreferences());
    const resolvedDark = ref(false);
    let initialized = false;
    let mediaQuery: MediaQueryList | undefined;
    let appearanceFrame: number | undefined;

    /** Web Storage 被浏览器策略禁用时，迁移逻辑应静默跳过而不是阻断应用启动。 */
    function readMigrationFlag(key: string): string | null {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    }

    function writeMigrationFlag(currentKey: string, legacyKey: string): void {
      try {
        localStorage.setItem(currentKey, '1');
        localStorage.removeItem(legacyKey);
      } catch {
        // 偏好仍可在当前会话使用，仅无法保存迁移状态。
      }
    }

    const isDark = computed(() => resolvedDark.value);
    const hasChanged = computed(
      () => JSON.stringify(preferences) !== JSON.stringify(PreferenceDefaults),
    );

    /**
     * 合并某一组或多组偏好设置。
     *
     * 保留各分组对象引用，组件中的响应式读取不会因为整体替换而失效。
     */
    function patchPreferences(patch: PreferencePatch): void {
      for (const section of Object.keys(patch) as PreferenceSection[]) {
        Object.assign(preferences[section], patch[section]);
      }
    }

    /** 恢复所有框架默认设置。 */
    function resetPreferences(): void {
      const defaults = createDefaultPreferences();
      for (const section of Object.keys(defaults) as PreferenceSection[]) {
        Object.assign(preferences[section], defaults[section]);
      }
    }

    /**
     * 初始化全局外观同步。
     *
     * Store 生命周期与应用一致，因此监听器只注册一次。持久化数据恢复后，
     * watch 会自动重新应用主题和辅助显示设置。
     */
    function initializePreferences(): void {
      if (initialized) return;
      initialized = true;

      /*
       * 持久化配置可能来自旧版本。仅补齐缺失字段，不覆盖用户已经保存的值，
       * 这样模板后续新增偏好项时无需为每个字段单独编写迁移。
       */
      const defaults = createDefaultPreferences();
      for (const section of Object.keys(defaults) as PreferenceSection[]) {
        const target = preferences[section] as unknown as Record<
          string,
          unknown
        >;
        const sectionDefaults = defaults[section] as unknown as Record<
          string,
          unknown
        >;
        for (const [key, value] of Object.entries(sectionDefaults)) {
          if (target[key] === undefined) target[key] = value;
        }
      }

      /*
       * 旧版本默认开启整栏悬停展开。升级后改为折叠菜单弹出子菜单，
       * 通过一次性迁移避免已有本地配置继续沿用旧默认值。
       */
      const legacySidebarHoverMigrationKey = 'qin-sidebar-hover-popup-v1';
      const sidebarHoverMigrationKey = `${storagePrefix}migration:sidebar-hover-popup-v1`;
      if (
        !readMigrationFlag(sidebarHoverMigrationKey) &&
        !readMigrationFlag(legacySidebarHoverMigrationKey)
      ) {
        preferences.sidebar.expandOnHover = false;
      }
      writeMigrationFlag(
        sidebarHoverMigrationKey,
        legacySidebarHoverMigrationKey,
      );

      /*
       * 旧版本只使用统一 padding，四方向字段虽然存在但没有参与渲染。
       * 首次升级时用统一值初始化，确保接入独立边距后页面视觉保持不变。
       */
      const legacyContentPaddingMigrationKey =
        'qin-content-directional-padding-v1';
      const contentPaddingMigrationKey = `${storagePrefix}migration:content-directional-padding-v1`;
      if (
        !readMigrationFlag(contentPaddingMigrationKey) &&
        !readMigrationFlag(legacyContentPaddingMigrationKey)
      ) {
        const padding = preferences.content.padding;
        preferences.content.paddingBottom = padding;
        preferences.content.paddingLeft = padding;
        preferences.content.paddingRight = padding;
        preferences.content.paddingTop = padding;
      }
      writeMigrationFlag(
        contentPaddingMigrationKey,
        legacyContentPaddingMigrationKey,
      );

      mediaQuery = globalThis.matchMedia('(prefers-color-scheme: dark)');
      mediaQuery.addEventListener('change', applyAppearance);

      watch(
        () => [
          preferences.theme.mode,
          preferences.theme.primaryColor,
          preferences.theme.radius,
          preferences.theme.fontSize,
          preferences.theme.simpleMode,
          preferences.accessibility.colorGrayMode,
          preferences.accessibility.colorWeakMode,
        ],
        applyAppearance,
        { immediate: true },
      );
    }

    /** 将当前偏好设置序列化，便于复制到项目默认配置。 */
    function serializePreferences(): string {
      return JSON.stringify(preferences, undefined, 2);
    }

    /** 将偏好设置复制到剪贴板，失败时由调用方展示提示。 */
    async function copyPreferences(): Promise<boolean> {
      try {
        await globalThis.navigator.clipboard.writeText(serializePreferences());
        return true;
      } catch {
        return false;
      }
    }

    function applyAppearance(): void {
      const dark =
        preferences.theme.mode === ThemeModeOptions.Dark ||
        (preferences.theme.mode === ThemeModeOptions.Auto &&
          Boolean(mediaQuery?.matches));
      const root = globalThis.document.documentElement;

      // 主题变量需要立即切换，避免组件自身的 transition-colors 产生拖影或闪空。
      root.classList.add('theme-changing');
      if (appearanceFrame) cancelAnimationFrame(appearanceFrame);

      resolvedDark.value = dark;
      root.classList.toggle('dark', dark);
      root.classList.toggle(
        'color-gray',
        preferences.accessibility.colorGrayMode,
      );
      root.classList.toggle('simple-mode', preferences.theme.simpleMode);
      root.classList.toggle(
        'color-weak',
        preferences.accessibility.colorWeakMode,
      );
      root.style.colorScheme = dark ? 'dark' : 'light';
      root.style.setProperty('--primary', preferences.theme.primaryColor);
      root.style.setProperty(
        '--sidebar-primary',
        preferences.theme.primaryColor,
      );
      root.style.setProperty('--ring', preferences.theme.primaryColor);
      root.style.setProperty('--radius', `${preferences.theme.radius}rem`);
      root.style.fontSize = `${preferences.theme.fontSize}px`;

      appearanceFrame = requestAnimationFrame(() => {
        appearanceFrame = requestAnimationFrame(() => {
          root.classList.remove('theme-changing');
        });
      });
    }

    onScopeDispose(() => {
      mediaQuery?.removeEventListener('change', applyAppearance);
      if (appearanceFrame) cancelAnimationFrame(appearanceFrame);
      document.documentElement.classList.remove('theme-changing');
      document.documentElement.classList.remove('simple-mode');
    });

    return {
      preferences,
      hasChanged,
      isDark,
      copyPreferences,
      initializePreferences,
      patchPreferences,
      resetPreferences,
      serializePreferences,
    };
  },
  { persist: true },
);

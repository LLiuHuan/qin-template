import { computed, onScopeDispose, reactive, ref, watch } from 'vue';
import { useClipboard, usePreferredDark } from '@vueuse/core';
import { defineStore } from 'pinia';

import type { PreferenceType } from '@/utils/preference';
import { overridesPreferences } from '@/preferences';
import { generateStorageKey, storagePrefix } from '@/utils/storage';
import {
  isTransitionPreset,
  mergePreferences,
  PreferenceDefaults,
  ThemeModeOptions,
} from '@/utils/preference';

type PreferenceSection = keyof PreferenceType;
type PreferencePatch = {
  [K in PreferenceSection]?: Partial<PreferenceType[K]>;
};

const InitialPreferences = mergePreferences(
  PreferenceDefaults,
  overridesPreferences,
);

/** 深拷贝初始值，避免重置时修改默认配置对象本身。 */
function createInitialPreferences(): PreferenceType {
  return structuredClone(InitialPreferences);
}

/** 配置内容变化时生成稳定标识，用于识别代码配置和浏览器缓存是否一致。 */
function createPreferenceFingerprint(value: PreferenceType): string {
  const source = JSON.stringify(value);
  let hash = 2_166_136_261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0).toString(36);
}

const InitialPreferenceFingerprint =
  createPreferenceFingerprint(InitialPreferences);

function isPreferenceSection(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 兼容引入配置指纹前保存的 Pinia 数据；旧缓存必须重新建立配置基线。 */
function hasPersistedPreferenceFingerprint(): boolean {
  try {
    const raw = localStorage.getItem(generateStorageKey('settingStore'));
    if (!raw) return true;
    const value: unknown = JSON.parse(raw);
    return (
      isPreferenceSection(value) &&
      typeof value.preferenceConfigFingerprint === 'string'
    );
  } catch {
    return false;
  }
}

/**
 * 判断持久化字段能否沿用。
 *
 * 当前偏好模型只包含基础值；同类型的自定义颜色、名称等配置应继续保留，类型
 * 不匹配或非法数值则回退到默认值，防止损坏缓存进入渲染层。
 */
function isCompatiblePreferenceValue(
  value: unknown,
  defaultValue: unknown,
): boolean {
  if (typeof value !== typeof defaultValue) return false;
  return typeof value !== 'number' || Number.isFinite(value);
}

export const useSettingStore = defineStore(
  'settingStore',
  () => {
    const preferences = reactive<PreferenceType>(createInitialPreferences());
    const preferenceConfigFingerprint = ref(InitialPreferenceFingerprint);
    const preferredDark = usePreferredDark();
    const { copy: copyText } = useClipboard();
    let initialized = false;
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

    const isDark = computed(
      () =>
        preferences.theme.mode === ThemeModeOptions.Dark ||
        (preferences.theme.mode === ThemeModeOptions.Auto &&
          preferredDark.value),
    );
    const hasChanged = computed(
      () => JSON.stringify(preferences) !== JSON.stringify(InitialPreferences),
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
      const defaults = createInitialPreferences();
      for (const section of Object.keys(defaults) as PreferenceSection[]) {
        const target = preferences[section] as unknown as Record<
          string,
          unknown
        >;
        const source = defaults[section] as unknown as Record<string, unknown>;
        for (const key of Object.keys(target)) {
          if (!(key in source)) delete target[key];
        }
        Object.assign(target, source);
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
       * 项目覆盖配置发生变化时，以新的代码配置作为基线。这样把复制结果粘贴
       * 到 src/preferences.ts 后，旧的持久化 Store 不会继续覆盖新配置。
       */
      if (
        !hasPersistedPreferenceFingerprint() ||
        preferenceConfigFingerprint.value !== InitialPreferenceFingerprint
      ) {
        resetPreferences();
        preferenceConfigFingerprint.value = InitialPreferenceFingerprint;
      }

      /*
       * 持久化配置可能来自旧版本。补齐新增字段、清理已经移除的字段，同时不
       * 覆盖用户仍然有效的设置，避免每次调整偏好结构都编写独立迁移。
       */
      const defaults = createInitialPreferences();
      const preferenceRecord = preferences as unknown as Record<
        PreferenceSection,
        unknown
      >;
      for (const section of Object.keys(defaults) as PreferenceSection[]) {
        const sectionDefaults = defaults[section] as unknown as Record<
          string,
          unknown
        >;
        const persistedSection = preferenceRecord[section];
        if (!isPreferenceSection(persistedSection)) {
          preferenceRecord[section] = sectionDefaults;
          continue;
        }
        const target = persistedSection;
        for (const [key, value] of Object.entries(sectionDefaults)) {
          if (!isCompatiblePreferenceValue(target[key], value)) {
            target[key] = value;
          }
        }
        /* 删除默认配置中已经移除的历史字段，避免重置后仍被判定为有改动。 */
        for (const key of Object.keys(target)) {
          if (!(key in sectionDefaults)) delete target[key];
        }
      }

      // 清理旧版 fade-scale 或其它无效动画名，避免偏好面板没有选中项。
      if (!isTransitionPreset(preferences.transition.name)) {
        preferences.transition.name = defaults.transition.name;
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

      watch(
        () => [preferences.theme.mode, preferredDark.value],
        applyThemeMode,
        {
          flush: 'sync',
          immediate: true,
        },
      );

      watch(
        () => [
          preferences.theme.primaryColor,
          preferences.theme.radius,
          preferences.theme.fontSize,
          preferences.theme.simpleMode,
          preferences.accessibility.colorGrayMode,
          preferences.accessibility.colorWeakMode,
        ],
        applyStaticAppearance,
        { flush: 'sync', immediate: true },
      );
    }

    /**
     * 复制相对框架默认值的完整项目配置。
     *
     * 即使 src/preferences.ts 已有覆盖项，再次复制后也可以整体替换函数参数，
     * 不会因为只复制本次改动而丢失之前的项目配置。
     */
    function serializePreferences(): string {
      const diff: Record<string, Record<string, unknown>> = {};
      for (const section of Object.keys(
        PreferenceDefaults,
      ) as PreferenceSection[]) {
        const currentSection = preferences[section] as unknown as Record<
          string,
          unknown
        >;
        const defaultSection = PreferenceDefaults[section] as unknown as Record<
          string,
          unknown
        >;
        const sectionDiff = Object.fromEntries(
          Object.entries(currentSection).filter(
            ([key, value]) =>
              JSON.stringify(value) !== JSON.stringify(defaultSection[key]),
          ),
        );
        if (Object.keys(sectionDiff).length) diff[section] = sectionDiff;
      }
      return JSON.stringify(diff, undefined, 2);
    }

    /** 将偏好设置复制到剪贴板，失败时由调用方展示提示。 */
    async function copyPreferences(): Promise<boolean> {
      try {
        await copyText(serializePreferences());
        return true;
      } catch {
        return false;
      }
    }

    /** 临时关闭组件自己的颜色过渡，避免与整页主题快照动画互相叠加。 */
    function suspendAppearanceTransitions(root: HTMLElement): void {
      root.classList.add('theme-changing');
      if (appearanceFrame) cancelAnimationFrame(appearanceFrame);
      appearanceFrame = requestAnimationFrame(() => {
        appearanceFrame = requestAnimationFrame(() => {
          root.classList.remove('theme-changing');
        });
      });
    }

    /** 明暗模式同步写入 DOM，让 View Transition 不必等待异步 watch。 */
    function applyThemeMode(): void {
      const dark = isDark.value;
      const root = globalThis.document.documentElement;

      suspendAppearanceTransitions(root);
      root.classList.toggle('dark', dark);
      root.style.colorScheme = dark ? 'dark' : 'light';
    }

    /** 只在对应偏好变化时更新静态外观变量，避免明暗切换重复触发全局样式写入。 */
    function applyStaticAppearance(): void {
      const root = globalThis.document.documentElement;
      suspendAppearanceTransitions(root);
      root.classList.toggle(
        'color-gray',
        preferences.accessibility.colorGrayMode,
      );
      root.classList.toggle('simple-mode', preferences.theme.simpleMode);
      root.classList.toggle(
        'color-weak',
        preferences.accessibility.colorWeakMode,
      );
      root.style.setProperty('--primary', preferences.theme.primaryColor);
      root.style.setProperty(
        '--sidebar-primary',
        preferences.theme.primaryColor,
      );
      root.style.setProperty('--ring', preferences.theme.primaryColor);
      root.style.setProperty('--radius', `${preferences.theme.radius}rem`);
      root.style.fontSize = `${preferences.theme.fontSize}px`;
    }

    onScopeDispose(() => {
      if (appearanceFrame) cancelAnimationFrame(appearanceFrame);
      document.documentElement.classList.remove('theme-changing');
      document.documentElement.classList.remove('simple-mode');
    });

    return {
      preferences,
      preferenceConfigFingerprint,
      hasChanged,
      isDark,
      copyPreferences,
      initializePreferences,
      patchPreferences,
      resetPreferences,
      serializePreferences,
    };
  },
  {
    persist: {
      pick: ['preferenceConfigFingerprint', 'preferences'],
    },
  },
);

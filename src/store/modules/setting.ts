import { computed, onScopeDispose, reactive, ref, watch } from 'vue';
import { useClipboard, usePreferredDark } from '@vueuse/core';
import { defineStore } from 'pinia';

import type { DeepPartial, PreferenceType } from '@/utils/preference';
import preferenceDefaults from '@/preferences.json';
import { pickContrastForeground, resolveAccessibleColor } from '@/utils/common';
import { generateStorageKey, storagePrefix } from '@/utils/storage';
import {
  createPreferenceDefaultsSignature,
  defineOverridesPreferences,
  mergePreferences,
  normalizePreferenceSnapshot,
  PreferenceDefaults,
  shouldApplyPreferenceDefaults,
  shouldResetPreferenceStorage,
  ThemeModeOptions,
} from '@/utils/preference';

type PreferenceSection = keyof PreferenceType;
type PreferencePatch = {
  [K in PreferenceSection]?: Partial<PreferenceType[K]>;
};

/** 仅供框架内部处理不兼容的持久化结构迁移，不暴露给项目偏好配置。 */
const PREFERENCE_STORAGE_VERSION = 1;
const overridesPreferences = defineOverridesPreferences(
  preferenceDefaults as DeepPartial<PreferenceType>,
);
const InitialPreferences = normalizePreferenceSnapshot(
  PreferenceDefaults,
  mergePreferences(PreferenceDefaults, overridesPreferences),
);
const InitialPreferenceDefaultsSignature =
  createPreferenceDefaultsSignature(overridesPreferences);

/** 深拷贝初始值，避免重置时修改默认配置对象本身。 */
function createInitialPreferences(): PreferenceType {
  return structuredClone(InitialPreferences);
}

function isPreferenceSection(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

interface PersistedPreferenceMetadata {
  defaultsSignature?: unknown;
  exists: boolean;
  version?: unknown;
}

/** 读取原始缓存元数据，避免使用已经被 Pinia 水合后的默认字段误判。 */
function readPersistedPreferenceMetadata(): PersistedPreferenceMetadata {
  try {
    const raw = localStorage.getItem(generateStorageKey('settingStore'));
    if (!raw) return { exists: false };
    const value: unknown = JSON.parse(raw);
    if (!isPreferenceSection(value)) return { exists: true };
    return {
      defaultsSignature: value.preferenceDefaultsSignature,
      exists: true,
      version: value.preferenceConfigVersion,
    };
  } catch {
    return { exists: false };
  }
}

export const useSettingStore = defineStore(
  'settingStore',
  () => {
    const preferences = reactive<PreferenceType>(createInitialPreferences());
    const preferenceConfigVersion = ref(PREFERENCE_STORAGE_VERSION);
    const preferenceDefaultsSignature = ref(InitialPreferenceDefaultsSignature);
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

    /** 完整替换偏好快照，同时保持各分组对象的响应式引用。 */
    function replacePreferences(snapshot: PreferenceType): void {
      for (const section of Object.keys(snapshot) as PreferenceSection[]) {
        const target = preferences[section] as unknown as Record<
          string,
          unknown
        >;
        const source = snapshot[section] as unknown as Record<string, unknown>;
        for (const key of Object.keys(target)) {
          if (!(key in source)) delete target[key];
        }
        Object.assign(target, source);
      }
    }

    /** 恢复所有框架默认设置。 */
    function resetPreferences(): void {
      replacePreferences(createInitialPreferences());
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

      const persistedMetadata = readPersistedPreferenceMetadata();
      if (
        persistedMetadata.exists &&
        (shouldResetPreferenceStorage(
          persistedMetadata.version,
          PREFERENCE_STORAGE_VERSION,
        ) ||
          shouldApplyPreferenceDefaults(
            persistedMetadata.defaultsSignature,
            InitialPreferenceDefaultsSignature,
          ))
      ) {
        resetPreferences();
      }
      preferenceConfigVersion.value = PREFERENCE_STORAGE_VERSION;
      preferenceDefaultsSignature.value = InitialPreferenceDefaultsSignature;

      /*
       * 持久化配置可能来自旧版本。补齐新增字段、清理已经移除的字段，同时不
       * 覆盖用户仍然有效的设置，避免每次调整偏好结构都编写独立迁移。
       */
      const defaults = createInitialPreferences();
      const normalized = normalizePreferenceSnapshot(defaults, preferences);
      replacePreferences(normalized);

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
       * 旧模板的菜单来源默认是 `frontend`，而当时的偏好面板并没有暴露这个开关，
       * 用户不可能主动选择它；该值一旦写进本地缓存，后端下发的菜单就永远不生效
       * （表现为「系统管理」等业务菜单消失）。这里一次性纠正为当前默认值，
       * 之后用户仍可自行改回其它模式。
       * Older templates defaulted the menu source to `frontend` without exposing the switch,
       * so a persisted value silently disabled every backend-provided menu. Repair it once;
       * users can still pick another mode afterwards.
       */
      const accessModeMigrationKey = `${storagePrefix}migration:access-mode-mixed-v1`;
      if (!readMigrationFlag(accessModeMigrationKey)) {
        preferences.app.accessMode = PreferenceDefaults.app.accessMode;
      }
      writeMigrationFlag(accessModeMigrationKey, 'qin-access-mode-mixed-v1');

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
     * 即使 preferences.json 已有覆盖项，再次复制后也可以整体替换 JSON 内容，
     * 不会因为只复制本次改动而丢失之前的项目默认配置。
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

    /**
     * 计算对当前主题背景达到 3:1 的聚焦环颜色。
     *
     * 聚焦环是「非文本对比度」：直接复用品牌色时，浅色品牌色对白底不足 3:1，
     * 键盘焦点几乎不可见。浅色背景向黑混合、暗色背景向白混合，品牌色本身不变。
     */
    function resolveRingColor(): string {
      return resolveAccessibleColor(
        preferences.theme.primaryColor,
        isDark.value ? '#161618' : '#ffffff',
      );
    }

    /**
     * 计算主色作为**文本/图标色**时对当前背景的可读变体（4.5:1，正文 AA 要求）。
     *
     * 主色直接当文字用时，橙黄、柠檬绿、淡黄这类浅主色在浅背景上对比度不足；
     * 填充/描边（`--primary`）仍保持品牌原色，只有文字用途换成这个派生色。
     * 亮底往黑混、暗底往白混，所以明暗切换后也要重算。
     */
    function resolvePrimaryTextColor(): string {
      return resolveAccessibleColor(
        preferences.theme.primaryColor,
        isDark.value ? '#161618' : '#ffffff',
        4.5,
      );
    }

    /**
     * 计算「深底表面」上的主色文本变体（始终按 #161618 深底取 4.5:1）。
     *
     * 半深色顶栏/侧栏在亮色全局主题下也是深底，而 --primary-text 是按全局明暗
     * 派生的（亮色时偏深），直接给深底菜单用会偏暗。顶栏/侧栏内的菜单改读这个变量。
     */
    function resolvePrimaryTextOnDark(): string {
      return resolveAccessibleColor(
        preferences.theme.primaryColor,
        '#161618',
        4.5,
      );
    }

    /** 明暗模式同步写入 DOM，让 View Transition 不必等待异步 watch。 */
    function applyThemeMode(): void {
      const dark = isDark.value;
      const root = globalThis.document.documentElement;

      suspendAppearanceTransitions(root);
      root.classList.toggle('dark', dark);
      root.style.colorScheme = dark ? 'dark' : 'light';
      // 环色按背景亮度派生，明暗切换后必须重算，否则回到另一主题时焦点环对比度不足。
      root.style.setProperty('--ring', resolveRingColor());
      // 主色文本同理：同一个品牌色在亮底要往黑混、暗底要往白混，切换主题后需重算。
      root.style.setProperty('--primary-text', resolvePrimaryTextColor());
      // 半深色顶栏/侧栏在亮色全局主题下仍按深底取色，主题切换不影响它，但要随主色更新。
      root.style.setProperty(
        '--primary-text-on-dark',
        resolvePrimaryTextOnDark(),
      );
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
      const primaryColor = preferences.theme.primaryColor;
      /*
       * 主色可任意自定义：极浅色（如淡黄、淡粉）上白字几乎看不清，要换成深灰；
       * 中等亮度的品牌色（如橙黄、柠檬绿）若按最大对比度翻成深灰又显得发黑突兀，
       * 所以白字对比度还能达到 2:1 时优先保留白字，只有不够 2:1 才退回深灰。
       * 具体规则见 pickContrastForeground，非法色回退白字。
       */
      const primaryForeground = pickContrastForeground(primaryColor);
      root.style.setProperty('--primary', primaryColor);
      root.style.setProperty('--primary-foreground', primaryForeground);
      // 主色文本可读变体：浅主色下不能直接把品牌色当文字，填充面仍用 --primary。
      root.style.setProperty('--primary-text', resolvePrimaryTextColor());
      root.style.setProperty(
        '--primary-text-on-dark',
        resolvePrimaryTextOnDark(),
      );
      root.style.setProperty('--sidebar-primary', primaryColor);
      root.style.setProperty('--sidebar-primary-foreground', primaryForeground);
      root.style.setProperty('--ring', resolveRingColor());
      root.style.setProperty('--radius', `${preferences.theme.radius}rem`);
      // 字号有两处消费方：根字号驱动外壳的 rem，`--font-size-base` 供 src/theme 读取。
      // 库侧不再直接采用该值，而是按"库默认值 + 相对框架默认值(16)的增减量"换算，
      // 所以默认 16 时 element 仍是自己的 14，调到 17 时才是 15。
      root.style.setProperty(
        '--font-size-base',
        `${preferences.theme.fontSize}px`,
      );
      root.style.fontSize = `${preferences.theme.fontSize}px`;
    }

    onScopeDispose(() => {
      if (appearanceFrame) cancelAnimationFrame(appearanceFrame);
      document.documentElement.classList.remove('theme-changing');
      document.documentElement.classList.remove('simple-mode');
    });

    return {
      preferences,
      preferenceConfigVersion,
      preferenceDefaultsSignature,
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
      pick: [
        'preferenceConfigVersion',
        'preferenceDefaultsSignature',
        'preferences',
      ],
    },
  },
);

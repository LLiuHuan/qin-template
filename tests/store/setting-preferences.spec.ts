import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSettingStore } from '@/store/modules/setting';
import { PreferenceDefaults } from '@/utils/preference';

/**
 * 最小 DOM / Web Storage 桩，让 setting store 的偏好初始化能在 Node 环境运行。
 * 只实现 initializePreferences 实际用到的 API，避免引入 jsdom 依赖。
 */
function createDocumentStub() {
  const classes = new Set<string>();
  const cssVariables = new Map<string, string>();

  const documentStub = {
    documentElement: {
      classList: {
        add: (name: string) => {
          classes.add(name);
        },
        remove: (name: string) => {
          classes.delete(name);
        },
        toggle: (name: string, force?: boolean) => {
          const enabled = force ?? !classes.has(name);
          if (enabled) classes.add(name);
          else classes.delete(name);
          return enabled;
        },
      },
      style: {
        colorScheme: '',
        fontSize: '',
        setProperty: (name: string, value: string) => {
          cssVariables.set(name, value);
        },
      },
    },
  };

  return { classes, cssVariables, documentStub };
}

/** 记录写入次数的 localStorage 桩，用于确认一次性迁移只执行一次。 */
function createLocalStorageStub() {
  const values = new Map<string, string>();
  const setCalls: string[] = [];

  const storage = {
    clear: () => {
      values.clear();
    },
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    setItem: (key: string, value: string) => {
      setCalls.push(key);
      values.set(key, value);
    },
  };

  return { setCalls, storage };
}

describe('setting store 偏好初始化', () => {
  let classes: Set<string>;
  let cssVariables: Map<string, string>;
  let setCalls: string[];

  beforeEach(() => {
    let frameId = 0;
    const documentStub = createDocumentStub();
    const localStorageStub = createLocalStorageStub();
    classes = documentStub.classes;
    cssVariables = documentStub.cssVariables;
    setCalls = localStorageStub.setCalls;

    vi.stubGlobal('document', documentStub.documentStub);
    vi.stubGlobal('localStorage', localStorageStub.storage);
    vi.stubGlobal('requestAnimationFrame', () => {
      frameId += 1;
      return frameId;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('初始化后按主色写入可读的前景色变量', () => {
    const store = useSettingStore();
    store.initializePreferences();

    // 默认主色 #006be6 属于深色，白字对比度更高。
    expect(cssVariables.get('--primary')).toBe('#006be6');
    expect(cssVariables.get('--primary-foreground')).toBe('#ffffff');
    expect(cssVariables.get('--sidebar-primary-foreground')).toBe('#ffffff');

    store.patchPreferences({ theme: { primaryColor: '#f59e0b' } });

    // 浅色主色必须切换成深色前景，否则白字对比度不足 2:1。
    expect(cssVariables.get('--primary-foreground')).toBe('#111111');
    expect(cssVariables.get('--sidebar-primary-foreground')).toBe('#111111');
  });

  it('重复调用只初始化一次，不重复迁移或覆盖运行态修改', () => {
    const store = useSettingStore();
    // 模拟持久化插件水合出的旧值：一次性迁移应把它纠正为当前默认值。
    store.patchPreferences({ app: { accessMode: 'frontend' } });

    store.initializePreferences();
    // 纠正目标取「当前生效的默认值」而不是写死 'mixed'：项目可以由
    // preferences.json / 最小模板层覆盖 menu source，测试必须跟随实际默认值。
    expect(store.preferences.app.accessMode).toBe(
      PreferenceDefaults.app.accessMode,
    );
    expect(classes.has('simple-mode')).toBe(false);

    store.patchPreferences({ app: { accessMode: 'backend' } });
    store.initializePreferences();

    // 第二次调用直接返回：运行态修改保留，迁移标记也不会被重复写入。
    expect(store.preferences.app.accessMode).toBe('backend');
    expect(
      setCalls.filter((key) => key.endsWith('migration:access-mode-mixed-v1')),
    ).toHaveLength(1);
  });
});

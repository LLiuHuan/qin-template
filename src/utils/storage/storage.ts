import localforage from 'localforage';
import type {
  LocalStorageSchema,
  SessionStorageSchema,
} from './storage-config';
import { STORAGE_CONFIG, storagePrefix } from './storage-config';

// ====================== 类型定义 ======================
/** 原生存储类型 */
export type WebStorageType = 'local' | 'session';

/** localforage 驱动类型；不再暴露已废弃的 WebSQL。 */
export type LocalforageDriver = 'local' | 'indexedDB';

/** 带过期的存储结构体 */
type StorageItem<T> = {
  value: T;
  expiry?: number;
};

/** 安全枚举 Storage 中的键，兼容隐私模式和禁用存储的浏览器环境。 */
function getStorageKeys(storage: Storage): string[] {
  try {
    return Array.from({ length: storage.length }, (_, index) =>
      storage.key(index),
    ).filter((key): key is string => key !== null);
  } catch {
    return [];
  }
}

function getWebStorage(type: WebStorageType) {
  if (typeof globalThis === 'undefined' || !globalThis.window) {
    return null;
  }

  try {
    return type === 'session'
      ? globalThis.sessionStorage
      : globalThis.localStorage;
  } catch {
    return null;
  }
}

function isStorageItem<T>(value: unknown): value is StorageItem<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.prototype.hasOwnProperty.call(value, 'value')
  );
}

function readStorageValue(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageValue(
  storage: Storage,
  key: string,
  value: string,
): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    // 隐私模式、存储配额不足或浏览器策略禁用时，调用方仍可继续使用内存状态。
    return false;
  }
}

function removeStorageValue(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // 删除缓存失败不应阻断应用主流程。
  }
}

// ====================== 原生 Storage 工厂（强类型 + 完整能力） ======================
export function createStorage<T extends object>(
  type: WebStorageType,
  storagePrefix = '',
  migrateUnprefixed = false,
) {
  const stg = getWebStorage(type);
  const withPrefix = (key: string | keyof T) =>
    `${storagePrefix}${String(key)}`;

  /** 获取当前前缀下所有纯净 key（去除前缀） */
  const rawKeys = (): string[] => {
    if (!stg) return [];
    return getStorageKeys(stg)
      .filter((key) => key.startsWith(storagePrefix))
      .map((key) => key.slice(storagePrefix.length));
  };

  /*
   * 同一命名空间还包含 Pinia 和锁屏等框架缓存，运行时无法保证每个键都属于
   * T，因此这里返回 string[]，避免把未知键错误断言成 keyof T。
   */
  const keys = (): string[] => rawKeys();

  /** 清理当前前缀下所有过期项 */
  const clearExpiredItems = () => {
    if (!stg) return;
    const now = Date.now();

    rawKeys().forEach((key) => {
      const fullKey = withPrefix(key);
      const json = readStorageValue(stg, fullKey);
      if (!json) {
        removeStorageValue(stg, fullKey);
        return;
      }

      try {
        const item: unknown = JSON.parse(json);
        // 同一应用命名空间还会保存 Pinia 等第三方库的原始 JSON。
        // 这里只清理本工具创建的带 expiry 包装项，不能把其他合法数据当作脏数据删除。
        if (!isStorageItem(item)) {
          return;
        }

        if (item.expiry && now > item.expiry) {
          removeStorageValue(stg, fullKey);
        }
      } catch {
        // 非 JSON 字符串可能是迁移标记等应用数据，不属于 TTL 存储的清理范围。
      }
    });
  };

  const getString = (key: string) => {
    if (!stg) return null;
    const currentKey = withPrefix(key);
    const currentValue = readStorageValue(stg, currentKey);
    if (currentValue !== null || !migrateUnprefixed || !storagePrefix) {
      return currentValue;
    }

    // 兼容命名空间引入前的同名数据；迁移成功后删除旧键，避免重复读取。
    const legacyValue = readStorageValue(stg, key);
    if (legacyValue !== null) {
      if (writeStorageValue(stg, currentKey, legacyValue)) {
        removeStorageValue(stg, key);
      }
    }
    return legacyValue;
  };

  const setString = (key: string, value: string) => {
    if (!stg) return;
    writeStorageValue(stg, withPrefix(key), value);
  };

  const removeString = (key: string) => {
    if (!stg) return;
    removeStorageValue(stg, withPrefix(key));
  };

  const hasString = (key: string) => getString(key) !== null;

  const clearString = (matcher?: (key: string) => boolean) => {
    if (!stg) return;
    rawKeys().forEach((key) => {
      if (matcher && !matcher(key)) return;
      removeStorageValue(stg, withPrefix(key));
    });
  };

  return {
    /** 设置存储，支持 TTL 过期时间（毫秒） */
    set<K extends keyof T>(key: K, value: T[K], ttl?: number) {
      if (!stg) return;
      const fullKey = withPrefix(key);
      const data: StorageItem<T[K]> = { value };
      if (typeof ttl === 'number' && ttl > 0) {
        data.expiry = Date.now() + ttl;
      }
      try {
        writeStorageValue(stg, fullKey, JSON.stringify(data));
      } catch {
        // 循环引用、BigInt 等不可序列化值不应影响调用方继续运行。
      }
    },

    /** 获取存储，自动校验过期、容错解析、清理脏数据 */
    get<K extends keyof T>(key: K): T[K] | null {
      if (!stg) return null;
      const fullKey = withPrefix(key);
      const json = getString(String(key));

      if (!json) return null;

      // 解析容错
      let storageData: StorageItem<T[K]> | null = null;
      try {
        storageData = JSON.parse(json);
      } catch {
        removeStorageValue(stg, fullKey);
        return null;
      }

      if (
        !isStorageItem<T[K]>(storageData) ||
        storageData.value === undefined
      ) {
        removeStorageValue(stg, fullKey);
        return null;
      }

      // 过期校验
      if (storageData.expiry && Date.now() > storageData.expiry) {
        removeStorageValue(stg, fullKey);
        return null;
      }

      // 兼容 false/0/'' 等合法假值
      return storageData.value !== null ? storageData.value : null;
    },

    /** 删除指定存储项 */
    remove(key: keyof T) {
      if (!stg) return;
      removeStorageValue(stg, withPrefix(key));
    },

    /** 清空当前前缀下所有存储 */
    clear() {
      if (!stg) return;
      // 仅清空当前前缀数据，不全局清空
      rawKeys().forEach((key) => removeStorageValue(stg, withPrefix(key)));
    },

    /** 获取当前前缀下所有存储 key（已去除前缀） */
    keys,

    /** 获取当前前缀下所有原始存储 key（已去除前缀） */
    rawKeys,

    /** 读取字符串缓存值，由 storage.ts 统一拼接前缀 */
    getString,

    /** 写入字符串缓存值，由 storage.ts 统一拼接前缀 */
    setString,

    /** 删除字符串缓存值，由 storage.ts 统一拼接前缀 */
    removeString,

    /** 检查字符串缓存是否存在 */
    hasString,

    /** 按匹配条件清理字符串缓存 */
    clearString,

    /** 清理当前前缀下所有过期存储项 */
    clearExpiredItems,
  };
}

// ====================== Localforage 强类型封装 ======================
type LocalForage<T extends object> = Omit<
  typeof localforage,
  'getItem' | 'setItem' | 'removeItem'
> & {
  getItem<K extends keyof T>(
    key: K,
    callback?: (error: Error | null, value: T[K] | null) => void,
  ): Promise<T[K] | null>;
  setItem<K extends keyof T>(
    key: K,
    value: T[K],
    callback?: (error: Error | null, value: T[K]) => void,
  ): Promise<T[K]>;
  removeItem(
    key: keyof T,
    callback?: (error: Error | null) => void,
  ): Promise<void>;
};

/**
 * 创建 localforage 实例（支持 IndexedDB/localStorage 驱动）
 * @param driver 存储驱动
 */
export function createLocalforage<T extends object>(driver: LocalforageDriver) {
  const driverMap: Record<LocalforageDriver, string> = {
    local: localforage.LOCALSTORAGE,
    indexedDB: localforage.INDEXEDDB,
  };

  return localforage.createInstance({
    name: STORAGE_CONFIG.databaseName,
    driver: driverMap[driver],
    storeName: 'application_cache',
  }) as LocalForage<T>;
}

export const localStg = createStorage<LocalStorageSchema>(
  'local',
  storagePrefix,
  true,
);

export const sessionStg = createStorage<SessionStorageSchema>(
  'session',
  storagePrefix,
  true,
);

/**
 * 清理旧版未纳入命名空间的已知缓存。
 *
 * 只删"写得够具体、能确认是本应用的"键：带 `qin-` 品牌前缀的、以及早期版本
 * 用 `{版本}-settingStore` 形式生成的（`storagePrefix` 为空时代的产物）。
 * 像 `setting` 这种通用名不能碰——同域的其它系统也可能用同名键，删掉就是替
 * 别人清缓存。残留的旧键不会被任何逻辑读取，留着只是几个 KB。
 */
function clearLegacyApplicationStorage(): void {
  const legacyKeys = [
    'qin-content-directional-padding-v1',
    'qin-sidebar-hover-popup-v1',
  ];
  const localStorage = getWebStorage('local');
  const sessionStorage = getWebStorage('session');

  if (localStorage) {
    for (const key of getStorageKeys(localStorage)) {
      if (
        legacyKeys.includes(key) ||
        /^\d+(?:\.\d+)*-(?:settingStore|tabbarStore)$/u.test(key)
      ) {
        removeStorageValue(localStorage, key);
      }
    }
  }
  if (sessionStorage) {
    removeStorageValue(sessionStorage, `${storagePrefix}lock-screen`);
    // 早期版本把锁屏状态写死在默认前缀下，改名前留下的键也要清。
    if (storagePrefix !== 'qin-admin:') {
      removeStorageValue(sessionStorage, 'qin-admin:lock-screen');
    }
  }
}

/**
 * 只清理当前应用命名空间下的缓存，不影响同域部署的其他系统。
 * IndexedDB 使用独立数据库，因此可以安全地与 Web Storage 一并清理。
 */
export async function clearApplicationStorage() {
  localStg.clear();
  sessionStg.clear();
  try {
    clearLegacyApplicationStorage();
  } catch {
    // 浏览器禁用 Web Storage 时继续清理其他驱动，不阻断退出流程。
  }
  try {
    await localforage.dropInstance({ name: STORAGE_CONFIG.databaseName });
  } catch {
    // IndexedDB 不可用或数据库尚未创建时无需阻断退出流程。
  }
}

export { storagePrefix } from './storage-config';

export const piniaLocalStorage = {
  // StorageKeyManager 已生成完整命名空间键，此处不能再次拼接前缀。
  getItem(key: string) {
    const storage = getWebStorage('local');
    if (!storage) return null;
    const value = readStorageValue(storage, key);
    if (value === null) return null;

    try {
      const state: unknown = JSON.parse(value);
      if (typeof state !== 'object' || state === null || Array.isArray(state)) {
        throw new TypeError('Pinia state must be an object');
      }
      return value;
    } catch {
      // Pinia 状态必须是 JSON 对象；清理损坏项后使用 Store 默认状态启动。
      removeStorageValue(storage, key);
      return null;
    }
  },
  setItem(key: string, value: string) {
    try {
      getWebStorage('local')?.setItem(key, value);
    } catch {
      // 存储配额不足或被浏览器策略禁用时，Store 仍保持内存态可用。
    }
  },
};

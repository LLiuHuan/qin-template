/**
 * 存储配置管理模块
 *
 * 提供统一的本地存储配置、类型和工具方法。
 */

/**
 * 存储键前缀。
 *
 * 默认值必须非空，避免模板与同域部署的其他应用互相读取或清理缓存。
 * 宿主项目仍可通过环境变量替换为自己的命名空间。
 */
const storagePrefix =
  import.meta.env.VITE_STORAGE_PREFIX?.trim() || 'qin-admin:';

const storageConfig = {
  /** 当前应用版本 */
  currentVersion: __APP_VERSION__,
  /** IndexedDB 使用独立数据库名，避免与同域应用共享默认实例。 */
  databaseName: `${storagePrefix.replace(/[^a-zA-Z0-9_-]/gu, '_')}cache`,
} as const;

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

const escapedStoragePrefix = escapeRegExp(storagePrefix);

function createStorageKeys<const T extends Record<string, unknown>>(schema: T) {
  return Object.freeze(
    Object.keys(schema).reduce(
      (acc, key) => {
        acc[key as keyof T] = key as keyof T;
        return acc;
      },
      {} as { [K in keyof T]: K },
    ),
  );
}

const localStorageSchema = {
  /** 国际化配置 */
  lang: '' as App.I18n.LangType,
  /** token */
  token: '',
  /** 版本号 */
  version: '',
  /** 主题 */
  theme: '',
  /** 上次登录用户 ID */
  lastUserId: '',
  /** 响应式布局切换时暂存桌面端菜单类型 */
  responsiveMenuType: '',
  /** 偏好设置浮动按钮的位置 */
  preferencesFloatingButtonPosition: {
    side: 'right' as 'left' | 'right',
    top: 0,
  },
};

const sessionStorageSchema = {
  /** 仅当前浏览器会话有效的 token */
  token: '',
  /** 主题色 */
  themeColor: '',
};

export type LocalStorageSchema = typeof localStorageSchema;
export type SessionStorageSchema = typeof sessionStorageSchema;

export const storageLocalKeys = createStorageKeys(localStorageSchema);
export const storageSessionKeys = createStorageKeys(sessionStorageSchema);

export const STORAGE_CONFIG = storageConfig;
export { storagePrefix };

/**
 * 生成版本化的存储键名
 * 存储键格式：sys-v{version}-{storeId}
 */
export function generateStorageKey(
  storeId: string,
  version: string = STORAGE_CONFIG.currentVersion,
): string {
  return `${storagePrefix}${version}-${storeId}`;
}

/**
 * 生成旧版本的存储键名（不带分隔 storeId）
 */
export function generateLegacyKey(
  version: string = STORAGE_CONFIG.currentVersion,
): string {
  return `${storagePrefix}${version}`;
}

/**
 * 创建存储键匹配的正则表达式
 */
export function createKeyPattern(storeId: string): RegExp {
  return new RegExp(
    `^${escapedStoragePrefix}.+-${escapeRegExp(storeId)}$`,
    'u',
  );
}

/**
 * 创建当前版本存储键匹配的正则表达式
 */
export function createCurrentVersionPattern(): RegExp {
  return new RegExp(
    `^${escapedStoragePrefix}${escapeRegExp(STORAGE_CONFIG.currentVersion)}-`,
    'u',
  );
}

/**
 * 创建任意版本存储键匹配的正则表达式
 */
export function createVersionPattern(): RegExp {
  return new RegExp(`^${escapedStoragePrefix}`, 'u');
}

/**
 * 检查是否为当前版本的键
 */
export function isCurrentVersionKey(key: string): boolean {
  return key.startsWith(`${storagePrefix}${STORAGE_CONFIG.currentVersion}-`);
}

/**
 * 检查是否为版本化的键
 */
export function isVersionedKey(key: string): boolean {
  return key.startsWith(storagePrefix);
}

/**
 * 从存储键中提取版本号
 */
export function extractVersionFromKey(key: string): string | null {
  const match = key.match(new RegExp(`^${escapedStoragePrefix}([^-]+)`, 'u'));
  return match ? match[1] : null;
}

/**
 * 从存储键中提取存储 ID
 */
export function extractStoreIdFromKey(key: string): string | null {
  const match = key.match(
    new RegExp(`^${escapedStoragePrefix}[^-]+-(.+)$`, 'u'),
  );
  return match ? match[1] : null;
}

/**
 * 存储键名管理器模块
 *
 * 提供智能的版本化存储键管理和数据迁移功能
 *
 * @module utils/storage/storage-key-manager
 */
import { createKeyPattern, generateStorageKey } from './storage-config';

const legacyStoreAliases: Record<string, string[]> = {
  /** 旧版设置 Store 曾绕过全局持久化配置，直接使用 setting。 */
  settingStore: ['setting'],
};

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}

/**
 * 存储键名管理器
 * 负责处理版本化的存储键名生成和数据迁移
 */
export class StorageKeyManager {
  /**
   * 获取当前版本的存储键名
   */
  private getCurrentVersionKey(storeId: string): string {
    return generateStorageKey(storeId);
  }

  /**
   * 检查当前版本的数据是否存在
   */
  private hasCurrentVersionData(key: string): boolean {
    try {
      return localStorage.getItem(key) !== null;
    } catch {
      return false;
    }
  }

  /**
   * 查找其他版本的同名存储键
   */
  private findExistingKey(storeId: string): string | null {
    try {
      const storageKeys = Object.keys(localStorage);
      const pattern = createKeyPattern(storeId);
      const legacyVersionPattern = new RegExp(
        `^\\d+(?:\\.\\d+)*-${escapeRegExp(storeId)}$`,
        'u',
      );
      const aliases = legacyStoreAliases[storeId] ?? [];

      return (
        storageKeys.find(
          (key) => pattern.test(key) && localStorage.getItem(key),
        ) ??
        storageKeys.find(
          (key) =>
            (legacyVersionPattern.test(key) || aliases.includes(key)) &&
            localStorage.getItem(key),
        ) ??
        null
      );
    } catch {
      return null;
    }
  }

  /**
   * 将数据从旧版本迁移到当前版本
   */
  private migrateData(fromKey: string, toKey: string): void {
    try {
      const existingData = localStorage.getItem(fromKey);
      if (existingData) {
        localStorage.setItem(toKey, existingData);
        localStorage.removeItem(fromKey);
      }
    } catch {
      // 存储被禁用或旧数据损坏时继续使用默认配置，不阻断应用启动。
    }
  }

  /**
   * 获取持久化存储的键名（支持自动数据迁移）
   */
  getStorageKey(storeId: string): string {
    const currentKey = this.getCurrentVersionKey(storeId);

    // 优先使用当前版本的数据
    if (this.hasCurrentVersionData(currentKey)) {
      return currentKey;
    }

    // 查找并迁移其他版本的数据
    const existingKey = this.findExistingKey(storeId);
    if (existingKey) {
      this.migrateData(existingKey, currentKey);
    }

    return currentKey;
  }
}

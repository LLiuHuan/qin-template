import { defineOverridesPreferences } from '@/utils/preference';

/**
 * 项目级默认偏好配置。
 *
 * 可在偏好面板调整后点击“复制配置”，再用复制出的对象替换这里的 `{}`。
 * 配置变化会在应用初始化时同步到 Setting Store，无需手动清理旧偏好缓存。
 */
const overridesPreferences = defineOverridesPreferences({});

export { overridesPreferences };

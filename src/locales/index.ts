import { createI18n, useI18n } from 'vue-i18n';
import type { Locale } from 'vue-i18n';
import { unref } from 'vue';
import type { App } from 'vue';
import type { ImportLocaleFn, LanguagesType, LocaleMessages } from './typing';
import { localStg, storageLocalKeys } from '@/utils/storage';

const DEFAULT_LOCALE: LanguagesType = 'zh-CN';
const FALLBACK_LOCALE: LanguagesType = 'en-US';
const SUPPORT_LOCALES = [DEFAULT_LOCALE, FALLBACK_LOCALE] as const;

function isSupportLocale(locale: unknown): locale is LanguagesType {
  return SUPPORT_LOCALES.includes(locale as LanguagesType);
}

const initialLocale = localStg.get(storageLocalKeys.lang);

const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: isSupportLocale(initialLocale) ? initialLocale : DEFAULT_LOCALE,
  fallbackLocale: FALLBACK_LOCALE,
  messages: {},
});

const $t = i18n.global.t.bind(i18n.global);
const $te = i18n.global.te.bind(i18n.global);

// 公共语言包在所有页面可用，页面语言包只补充或覆写所属业务文案。
const baseModules = import.meta.glob<{ default: LocaleMessages }>(
  './langs/*.ts',
);
const viewsModules = import.meta.glob<{ default: LocaleMessages }>(
  '../views/**/langs/*.ts',
);

function isLocaleMessageTree(value: unknown): value is LocaleMessages {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 递归合并语言包，避免页面只覆写 `route.foo` 时把整个公共 `route` 分组替换掉。
 * 合并结果写入独立对象，不修改 Vite 缓存的模块导出，确保不同语言加载互不影响。
 */
function mergeLocaleMessages(
  target: LocaleMessages,
  source: LocaleMessages,
): LocaleMessages {
  for (const [key, value] of Object.entries(source)) {
    const targetValue = target[key];
    target[key] =
      isLocaleMessageTree(targetValue) && isLocaleMessageTree(value)
        ? mergeLocaleMessages({ ...targetValue }, value)
        : isLocaleMessageTree(value)
          ? mergeLocaleMessages({}, value)
          : value;
  }
  return target;
}

function loadLocalesMapFromDir() {
  const localesMap: Record<Locale, ImportLocaleFn> = {};

  for (const lang of SUPPORT_LOCALES) {
    localesMap[lang] = async () => {
      let messages: LocaleMessages = {};
      const baseKey = `./langs/${lang}.ts`;

      if (baseModules[baseKey]) {
        const baseRes = await baseModules[baseKey]();
        messages = mergeLocaleMessages(messages, baseRes.default);
      }

      // Promise.all 保留输入顺序，因此页面包的覆盖顺序不会受网络或磁盘速度影响。
      const viewLoaders = Object.entries(viewsModules).filter(([path]) =>
        path.endsWith(`/${lang}.ts`),
      );
      viewLoaders.sort(([leftPath], [rightPath]) =>
        leftPath.localeCompare(rightPath),
      );
      const viewResults = await Promise.all(
        viewLoaders.map(([, loader]) => loader()),
      );
      for (const viewResult of viewResults) {
        messages = mergeLocaleMessages(messages, viewResult.default);
      }

      return { default: messages };
    };
  }

  return localesMap;
}

const localesMap = loadLocalesMapFromDir();
const loadedLocales = new Set<LanguagesType>();
const loadingLocales = new Map<LanguagesType, Promise<void>>();
let requestedLocale = unref(i18n.global.locale) as LanguagesType;

function setI18nLanguage(locale: LanguagesType) {
  i18n.global.locale.value = locale;
  localStg.set(storageLocalKeys.lang, locale);
  globalThis.document?.documentElement.setAttribute('lang', locale);
}

export async function loadLocaleMessages(lang: LanguagesType) {
  if (!isSupportLocale(lang)) {
    return;
  }

  requestedLocale = lang;

  if (!loadedLocales.has(lang)) {
    const loader = localesMap[lang];

    if (!loader) {
      return;
    }

    // 同一语言并发请求复用加载任务，避免重复解析和注册同一份语言包。
    let loading = loadingLocales.get(lang);
    if (!loading) {
      loading = loader()
        .then((res) => {
          i18n.global.setLocaleMessage(lang, res.default);
          loadedLocales.add(lang);
        })
        .finally(() => loadingLocales.delete(lang));
      loadingLocales.set(lang, loading);
    }
    await loading;
  }

  // 仅最后一次切换请求可以生效，防止较慢的旧请求覆盖用户的新选择。
  if (requestedLocale !== lang) {
    return;
  }

  if (unref(i18n.global.locale) !== lang) {
    setI18nLanguage(lang);
  } else {
    globalThis.document?.documentElement.setAttribute('lang', lang);
  }
}

export async function setupI18n(app: App) {
  await loadLocaleMessages(unref(i18n.global.locale) as LanguagesType);
  app.use(i18n);
}

export { $t, $te, i18n, useI18n };
export type { Locale };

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

const $t = i18n.global.t;
const $te = i18n.global.te;

// 1. 公共语言包
const baseModules = import.meta.glob<{ default: LocaleMessages }>(
  './langs/*.ts',
);
// 2. 页面语言包
const viewsModules = import.meta.glob<{ default: LocaleMessages }>(
  '../views/**/langs/*.ts',
);

function loadLocalesMapFromDir() {
  const localesMap: Record<Locale, ImportLocaleFn> = {};

  for (const lang of SUPPORT_LOCALES) {
    localesMap[lang] = async () => {
      let messages: LocaleMessages = {};
      const baseKey = `./langs/${lang}.ts`;

      // 加载公共语言
      if (baseModules[baseKey]) {
        const baseRes = await baseModules[baseKey]();
        messages = { ...baseRes.default };
      }

      // 页面语言包并行加载；按 glob 的稳定顺序合并，页面配置覆盖公共配置。
      const viewLoaders = Object.entries(viewsModules).filter(([path]) =>
        path.endsWith(`/${lang}.ts`),
      );
      const viewResults = await Promise.all(
        viewLoaders.map(([, loader]) => loader()),
      );
      for (const viewResult of viewResults) {
        Object.assign(messages, viewResult.default);
      }

      return { default: messages };
    };
  }

  return localesMap;
}

const localesMap = loadLocalesMapFromDir();
const loadedLocales = new Set<LanguagesType>();

function setI18nLanguage(locale: LanguagesType) {
  i18n.global.locale.value = locale;
  localStg.set(storageLocalKeys.lang, locale);
  globalThis.document?.documentElement.setAttribute('lang', locale);
}

export async function loadLocaleMessages(lang: LanguagesType) {
  if (!isSupportLocale(lang)) {
    return;
  }

  if (!loadedLocales.has(lang)) {
    const loader = localesMap[lang];

    if (!loader) {
      return;
    }

    const res = await loader();
    i18n.global.setLocaleMessage(lang, res.default);
    loadedLocales.add(lang);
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

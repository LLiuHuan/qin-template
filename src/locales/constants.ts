/** 语言名称使用各自语言的原生写法，切换前后都能稳定识别。 */
export const localeOptions = [
  { label: '简体中文', value: 'zh-CN' },
  { label: 'English', value: 'en-US' },
] as const;

export type SupportedLocale = (typeof localeOptions)[number]['value'];

export const supportedLocales = localeOptions.map(({ value }) => value);
const supportedLocaleSet = new Set<string>(supportedLocales);

export function isSupportedLocale(locale: unknown): locale is SupportedLocale {
  return typeof locale === 'string' && supportedLocaleSet.has(locale);
}

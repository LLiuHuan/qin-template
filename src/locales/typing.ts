export type LanguagesType = 'en-US' | 'zh-CN';

export interface LocaleMessages {
  [key: string]: LocaleMessages | string;
}

export type ImportLocaleFn = () => Promise<{ default: LocaleMessages }>;

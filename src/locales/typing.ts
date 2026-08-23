import type { SupportedLocale } from './constants';

export type LanguagesType = SupportedLocale;

export interface LocaleMessages {
  [key: string]: LocaleMessages | string;
}

/** 将默认语言包的键结构转换为其他语言必须遵循的字符串结构。 */
export type LocaleSchema<T> = {
  [Key in keyof T]: T[Key] extends string ? string : LocaleSchema<T[Key]>;
};

export type ImportLocaleFn = () => Promise<{ default: LocaleMessages }>;

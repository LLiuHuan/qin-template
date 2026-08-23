import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    organizationDepartment: 'Departments',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;

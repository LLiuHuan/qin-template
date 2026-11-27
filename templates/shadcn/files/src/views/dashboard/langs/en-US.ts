import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    workspace: 'Workspace',
  },
  dashboard: {
    welcome: 'Welcome back, {name}',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;

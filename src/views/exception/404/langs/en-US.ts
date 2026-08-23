import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    notFound: 'Page not found',
  },
  exception: {
    backWorkspace: 'Back to workspace',
    notFoundDescription:
      'This address may be invalid, or you may not have access to the page.',
    notFoundTitle: 'Page not found',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;

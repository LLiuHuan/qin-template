import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    permission: 'Permissions',
  },
  systemPermission: {
    code: 'Permission code',
    description: 'Description',
    empty: 'No matching permission codes',
    readOnlyNotice:
      'The permission pool is maintained by database migrations and backend route metadata, so this page is read-only; permission groups pick codes from it.',
    refresh: 'Refresh',
    reset: 'Reset',
    search: 'Search code or description',
    status: 'Status',
    statusDisabled: 'Disabled',
    statusEnabled: 'Enabled',
    summary: '{total} codes in total, {enabled} enabled',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;

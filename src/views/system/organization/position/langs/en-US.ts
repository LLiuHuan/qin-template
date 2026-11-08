import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    organizationPosition: 'Positions',
  },
  systemPost: {
    code: 'Position code',
    codeHint:
      'Starts with a letter or digit; may contain letters, digits, dot, underscore, colon and hyphen, e.g. ops_engineer',
    create: 'New position',
    created: 'Position "{name}" was created',
    deleteConfirm:
      'Deletion cannot be undone; a position still referenced by users is rejected by the server.',
    deleteTitle: 'Delete position "{name}"?',
    edit: 'Edit position',
    empty: 'No matching positions',
    filterCode: 'Position code',
    filterName: 'Position name',
    name: 'Position name',
    remark: 'Remark',
    reset: 'Reset',
    search: 'Search',
    sort: 'Order',
    status: 'Status',
    statusAll: 'All statuses',
    statusDisabled: 'Disabled',
    statusEnabled: 'Enabled',
    submit: 'Save',
    summary: '{total} positions',
    updated: 'Position "{name}" was saved',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;

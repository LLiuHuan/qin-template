import type { LocaleMessages } from '@/locales/typing';

export default {
  route: {
    blacklist: 'Blacklist',
  },
  systemBlacklist: {
    createdAt: 'Created at',
    create: 'New rule',
    deleted: 'Blacklist rule deleted',
    deleteConfirm:
      'The rule stops blocking requests immediately after deletion and cannot be restored.',
    deleteTitle: 'Delete rule "{ip}"?',
    edit: 'Edit rule',
    empty: 'No matching blacklist rules',
    ip: 'IP rule',
    remark: 'Remark',
    reset: 'Reset',
    ruleHint:
      'Accepts a single IP, a CIDR block (for example 10.0.0.0/8), a comma-separated list, or `*`; rules are validated before saving.',
    saved: 'Blacklist rule saved',
    search: 'Search',
    status: 'Status',
    statusAll: 'All statuses',
    statusBanned: 'Blocked',
    statusReleased: 'Released',
    statusUpdated: 'Blacklist status updated',
    summary: '{total} rules',
  },
} satisfies LocaleMessages;

import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    messageLog: 'Message logs',
  },
  systemMessageLog: {
    attempts: 'Attempts',
    content: 'Email body (redacted)',
    createdAt: 'Sent at',
    deleteConfirm:
      'After deletion this delivery record can no longer be reviewed and cannot be restored.',
    deleteTitle: 'Delete the record sent to "{recipient}"?',
    deleted: 'Delivery record was deleted',
    detail: 'Record detail',
    email: 'Recipient email',
    emailLog: 'Email records',
    empty: 'No matching delivery records',
    event: 'Event',
    ip: 'Request IP',
    mobile: 'Mobile',
    reset: 'Reset',
    search: 'Search',
    smsContentHint:
      'The SMS detail returns only a masked summary without the message body or verification code, so this page cannot be used to bypass verification.',
    smsLog: 'SMS records',
    status: 'Verification status',
    statusAll: 'All statuses',
    statusUnverified: 'Unverified',
    statusVerified: 'Verified',
    summary: '{total} records',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;

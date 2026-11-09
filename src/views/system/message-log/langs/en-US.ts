import type { LocaleSchema } from '@/locales/typing';

type DefaultLocaleMessages = typeof import('./zh-CN').default;

export default {
  route: {
    messageLog: 'Message logs',
  },
  systemMessageLog: {
    accepted: 'Accepted by provider',
    attempts: 'Attempts',
    channelCheck: 'Channel check',
    channelCheckHint:
      'The probe only verifies configuration completeness and never echoes secrets; test delivery goes only to the recipient typed below.',
    channelCheckTitle: 'Email and SMS channel check',
    channelDriver: 'Driver: {driver}',
    channelLoading: 'Checking channel configuration…',
    channelNoProblems: 'No configuration gaps found',
    channelNotReady: 'Not ready',
    channelReady: 'Ready',
    rejected: 'Rejected by provider',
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
    sendTest: 'Send test',
    smsLog: 'SMS records',
    status: 'Verification status',
    statusAll: 'All statuses',
    statusUnverified: 'Unverified',
    statusVerified: 'Verified',
    summary: '{total} records',
    testEmailPlaceholder: 'Test recipient email',
    testEmailSent: 'Test email sent to {recipient} ({time})',
    testEmailTitle: 'Test email',
    testSmsPlaceholder: 'Test mobile number',
    testSmsSent: 'Test SMS sent to {recipient}: {accepted} ({time})',
    testSmsTitle: 'Test SMS',
  },
} satisfies LocaleSchema<DefaultLocaleMessages>;
